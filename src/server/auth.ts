// Database-backed authentication: scrypt passwords, hashed session tokens, TOTP MFA for
// staff roles, per-account and per-source throttling, and audited sign-in events.
import { cleanSecret } from "../lib/staging-gate";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { parseNic } from "../lib/nic";
import { decryptMfa, encryptMfa, passwordHash, totp, verifyPassword } from "../../backend/auth";
import { db, tx, type Db } from "./db";
import { ALL_PERMISSIONS, ROLE_DEFAULTS, can, type Permission } from "../lib/permissions";

export type Role =
  | "owner"
  | "staff"
  | "warehouse"
  | "finance"
  | "supplier"
  | "retail"
  | "wholesale"
  | "sl_head"
  | "sl_officer"
  | "uk_staff";
/** UK Super Admin roles. */
export const STAFF_ROLES: readonly Role[] = ["owner", "staff", "warehouse", "finance", "uk_staff"];
/** Sri Lanka operations roles (the /operations dashboard). */
export const OPS_ROLES: readonly Role[] = ["sl_head", "sl_officer"];
/** Every privileged role signs in with password + authenticator code. */
export const MFA_ROLES: readonly Role[] = [...STAFF_ROLES, ...OPS_ROLES];
export type User = {
  id: string;
  email: string;
  role: Role;
  organisationId: string;
  organisationName: string;
  locale: "en" | "si" | "ta";
  /** Effective staff permissions (empty for customers and suppliers). */
  permissions?: Permission[];
};

export const SESSION_COOKIE = "__Host-hos_session";
const IDLE_MS = 30 * 60_000;
const ABSOLUTE_MS = 8 * 60 * 60_000;
export class AuthError extends Error {
  constructor(message = "Sign-in failed. Check your details and try again.") {
    super(message);
  }
}

const sha = (v: string | Buffer) => createHash("sha256").update(v).digest();
const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

function appKey(purpose: string): Buffer {
  const secret = cleanSecret(process.env["HOS_APP_SECRET"]);
  if (secret.length < 20) throw new Error("HOS_APP_SECRET must be set (at least 20 characters)");
  return Buffer.from(hkdfSync("sha256", secret, "house-of-serendip", purpose, 32));
}

/** Purpose-specific key derived from HOS_APP_SECRET (for modules outside this file). */
export const appKeyFor = (purpose: string): Buffer => appKey(purpose);

/** Keyed lookup for NIC sign-in: the NIC itself is never stored in plain text. */
export function nicLookup(canonical: string): Buffer {
  return createHmac("sha256", appKey("nic-lookup")).update(canonical).digest();
}

/** Encrypts personal identity data (NIC, date of birth, address) with AES-256-GCM. */
export function sealPii(text: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", appKey("pii"), iv);
  return Buffer.concat([iv, c.update(text, "utf8"), c.final(), c.getAuthTag()]).toString(
    "base64url",
  );
}
export function openPii(blob: string): string {
  const b = Buffer.from(blob, "base64url");
  const d = createDecipheriv("aes-256-gcm", appKey("pii"), b.subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString("utf8");
}

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(buf: Buffer): string {
  let bits = 0,
    value = 0,
    out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

/** Accepts the code for the current 30-second step or one step either side, never reusing a step. */
export function matchTotp(
  secret: Buffer,
  code: string,
  lastStep: number | null,
  now = Date.now(),
): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = Math.floor(now / 30_000);
  for (const step of [current - 1, current, current + 1]) {
    if (step > (lastStep ?? -1) && same(totp(secret, step), code)) return step;
  }
  return null;
}

export async function throttle(d: Db, key: string, limit: number): Promise<void> {
  const keyHash = sha("throttle:" + key);
  const [row] = await d.rows<{
    attempt_count: number;
    window_start: Date;
    blocked_until: Date | null;
  }>(
    "SELECT attempt_count, window_start, blocked_until FROM auth_throttles WHERE key_hash = ? FOR UPDATE",
    [keyHash],
  );
  const now = Date.now();
  if (row?.blocked_until && row.blocked_until.getTime() > now)
    throw new AuthError("Too many attempts. Please wait 15 minutes and try again.");
  if (!row || now - row.window_start.getTime() > 15 * 60_000) {
    await d.exec(
      "REPLACE INTO auth_throttles (key_hash, attempt_count, window_start, blocked_until) VALUES (?, 1, ?, NULL)",
      [keyHash, new Date(now)],
    );
    return;
  }
  const count = Number(row.attempt_count) + 1;
  await d.exec(
    "UPDATE auth_throttles SET attempt_count = ?, blocked_until = ? WHERE key_hash = ?",
    [count, count >= limit ? new Date(now + 15 * 60_000) : null, keyHash],
  );
}

async function audit(
  d: Db,
  actor: string | null,
  org: string | null,
  action: string,
  objectType: string,
  objectId: string | null,
  outcome: string,
  details?: unknown,
) {
  await d.exec(
    "INSERT INTO audit_events (id, actor_id, organisation_id, action, object_type, object_id, outcome, correlation_id, details) VALUES (?,?,?,?,?,?,?,?,?)",
    [
      randomUUID(),
      actor,
      org,
      action,
      objectType,
      objectId,
      outcome,
      randomUUID(),
      details === undefined ? null : JSON.stringify(details),
    ],
  );
}
export { audit };

type AccountRow = {
  id: string;
  email: string | null;
  password_hash: string | null;
  status: string;
  locale: User["locale"];
  auth_version: number;
  role_code: Role;
  organisation_id: string;
  organisation_name: string;
  org_status: string;
};
const ACCOUNT_SQL = `SELECT a.id, a.email, a.password_hash, a.status, a.locale, a.auth_version, m.role_code, m.organisation_id, o.name AS organisation_name, o.status AS org_status
  FROM accounts a JOIN memberships m ON m.account_id = a.id AND m.status = 'active' JOIN organisations o ON o.id = m.organisation_id`;

// Constant-cost dummy hash so unknown emails take as long as known ones.
let dummyHash: Promise<string> | undefined;

export async function login(
  emailInput: string,
  password: string,
  code: string,
  source: string,
): Promise<{ token: string; user: User }> {
  if (
    typeof emailInput !== "string" ||
    typeof password !== "string" ||
    emailInput.length > 254 ||
    Buffer.byteLength(password) > 256
  )
    throw new AuthError();
  // Artisans may sign in with their NIC number instead of an email address.
  const nic = emailInput.includes("@") ? null : parseNic(emailInput);
  const email = nic ? `nic:${nic.canonical}` : emailInput.trim().toLowerCase();
  await tx(async (d) => {
    await throttle(d, "source:" + source, 30);
    await throttle(d, "account:" + email, 6);
  });
  const [account] = nic
    ? await db().rows<AccountRow>(
        ACCOUNT_SQL +
          " JOIN artisan_identities ai ON ai.account_id = a.id WHERE ai.nic_lookup = ? AND ai.identity_status = 'verified' AND m.role_code = 'supplier' LIMIT 1",
        [nicLookup(nic.canonical)],
      )
    : await db().rows<AccountRow>(ACCOUNT_SQL + " WHERE a.email = ? LIMIT 1", [email]);
  dummyHash ??= passwordHash(randomBytes(24).toString("hex"));
  const ok = await verifyPassword(password, account?.password_hash ?? (await dummyHash));
  if (!ok || !account || account.status !== "active" || account.org_status === "suspended") {
    await tx((d) =>
      audit(
        d,
        account?.id ?? null,
        account?.organisation_id ?? null,
        "auth.login",
        "account",
        account?.id ?? null,
        "denied",
      ),
    );
    throw new AuthError();
  }
  let mfaVerified: Date | null = null;
  if (MFA_ROLES.includes(account.role_code)) {
    const [cred] = await db().rows<{
      id: string;
      encrypted_secret: Buffer;
      last_accepted_step: string | null;
    }>(
      "SELECT id, encrypted_secret, last_accepted_step FROM mfa_credentials WHERE account_id = ? AND credential_kind = 'totp' AND verified_at IS NOT NULL AND revoked_at IS NULL LIMIT 1",
      [account.id],
    );
    if (!cred) throw new AuthError();
    const secret = decryptMfa(cred.encrypted_secret.toString(), appKey("mfa"));
    const step = matchTotp(
      secret,
      String(code ?? "").trim(),
      cred.last_accepted_step === null ? null : Number(cred.last_accepted_step),
    );
    secret.fill(0);
    if (step === null) {
      await tx((d) =>
        audit(d, account.id, account.organisation_id, "auth.mfa", "account", account.id, "denied"),
      );
      throw new AuthError();
    }
    const r = await db().exec(
      "UPDATE mfa_credentials SET last_accepted_step = ? WHERE id = ? AND (last_accepted_step IS NULL OR last_accepted_step < ?)",
      [step, cred.id, step],
    );
    if (r.affectedRows !== 1) throw new AuthError();
    mfaVerified = new Date();
  }
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  await tx(async (d) => {
    await d.exec(
      `INSERT INTO sessions (token_hash, account_id, auth_version, idle_expires_at, absolute_expires_at, csrf_hash, mfa_verified_at, membership_organisation_id)
      VALUES (?,?,?,?,?,?,?,?)`,
      [
        sha(token),
        account.id,
        account.auth_version,
        new Date(now + IDLE_MS),
        new Date(now + ABSOLUTE_MS),
        sha(randomBytes(32)),
        mfaVerified,
        account.organisation_id,
      ],
    );
    await audit(
      d,
      account.id,
      account.organisation_id,
      "auth.login",
      "account",
      account.id,
      "success",
    );
    await d.exec("DELETE FROM auth_throttles WHERE key_hash = ?", [
      sha("throttle:account:" + email),
    ]);
  });
  return {
    token,
    user: toUser(account, await effectivePermissions(account.id, account.role_code)),
  };
}

const toUser = (a: AccountRow, permissions: Permission[] = []): User => ({
  id: a.id,
  email: a.email ?? "",
  role: a.role_code,
  organisationId: a.organisation_id,
  organisationName: a.organisation_name,
  locale: a.locale,
  permissions,
});

/** Owner: everything. Other staff: the owner's explicit grants if any, otherwise the role's defaults. */
export async function effectivePermissions(accountId: string, role: Role): Promise<Permission[]> {
  if (role === "owner") return [...ALL_PERMISSIONS];
  if (!MFA_ROLES.includes(role)) return [];
  let grants: { permission: string }[] = [];
  try {
    grants = await db().rows<{ permission: string }>(
      "SELECT permission FROM staff_permissions WHERE account_id = ?",
      [accountId],
    );
  } catch {
    grants = []; // before database update 012 is installed
  }
  const valid = grants
    .map((g) => g.permission)
    .filter((p): p is Permission => (ALL_PERMISSIONS as string[]).includes(p));
  return grants.length ? valid : [...(ROLE_DEFAULTS[role] ?? [])];
}

/** Throws unless the user holds at least one of the permissions. */
export function requirePermission(user: User | null, ...perms: Permission[]): User {
  if (!user || !perms.some((p) => can(user, p)))
    throw new AuthError("You do not have permission to do that.");
  return user;
}

export async function userFromSession(token: string | undefined): Promise<User | null> {
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  const [row] = await db().rows<AccountRow & { s_version: number; mfa_verified_at: Date | null }>(
    `SELECT s.auth_version AS s_version, s.mfa_verified_at, a.id, a.email, a.password_hash, a.status, a.locale, a.auth_version,
            m.role_code, m.organisation_id, o.name AS organisation_name, o.status AS org_status
       FROM sessions s
       JOIN accounts a ON a.id = s.account_id
       JOIN memberships m ON m.account_id = a.id AND m.organisation_id = s.membership_organisation_id AND m.status = 'active'
       JOIN organisations o ON o.id = m.organisation_id
      WHERE s.token_hash = ? AND s.revoked_at IS NULL
        AND s.idle_expires_at > UTC_TIMESTAMP(6) AND s.absolute_expires_at > UTC_TIMESTAMP(6)
      LIMIT 1`,
    [sha(token)],
  );
  if (
    !row ||
    row.status !== "active" ||
    row.org_status === "suspended" ||
    Number(row.s_version) !== Number(row.auth_version)
  )
    return null;
  if (MFA_ROLES.includes(row.role_code) && !row.mfa_verified_at) return null;
  await db().exec(
    "UPDATE sessions SET idle_expires_at = LEAST(absolute_expires_at, ?) WHERE token_hash = ?",
    [new Date(Date.now() + IDLE_MS), sha(token)],
  );
  return toUser(row, await effectivePermissions(row.id, row.role_code));
}

export async function logout(token: string | undefined): Promise<void> {
  if (token && /^[\w-]{43}$/.test(token))
    await db().exec(
      "UPDATE sessions SET revoked_at = UTC_TIMESTAMP(6) WHERE token_hash = ? AND revoked_at IS NULL",
      [sha(token)],
    );
}

/** Throws unless the user holds one of the roles. Every sensitive server function calls this. */
export function requireRole(user: User | null, roles: readonly Role[]): User {
  if (!user || !roles.includes(user.role))
    throw new AuthError("You do not have permission to do that.");
  return user;
}

// ---- First-owner setup -------------------------------------------------------------
export function setupCodeMatches(code: string): boolean {
  const expected = cleanSecret(process.env["HOS_SETUP_CODE"]);
  return (
    expected.length >= 16 &&
    typeof code === "string" &&
    same(sha(code).toString("hex"), sha(expected).toString("hex"))
  );
}

export async function accountCount(): Promise<number> {
  const [r] = await db().rows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM accounts WHERE status <> 'pending'",
  );
  return Number(r?.n ?? 0);
}

/** Creates the first owner (pending until their authenticator is confirmed). */
export async function createFirstOwner(
  emailInput: string,
  password: string,
): Promise<{ secret: string; uri: string }> {
  const email = String(emailInput ?? "")
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    throw new AuthError("Enter a valid email address.");
  if (typeof password !== "string" || password.length < 12)
    throw new AuthError("Use a password of at least 12 characters.");
  const hash = await passwordHash(password);
  const secret = randomBytes(20);
  const encrypted = Buffer.from(encryptMfa(secret, appKey("mfa")));
  await tx(async (d) => {
    const accounts = await d.rows<{ id: string; status: string }>(
      "SELECT id, status FROM accounts FOR UPDATE",
    );
    if (accounts.length > 1 || (accounts.length === 1 && accounts[0]!.status !== "pending")) {
      throw new AuthError("An owner account already exists.");
    }
    if (accounts.length === 1) {
      // Setup was started but never confirmed: refresh that unfinished owner instead of adding another.
      const pendingId = accounts[0]!.id;
      await d.exec(
        "UPDATE accounts SET email = ?, password_hash = ?, auth_version = auth_version + 1 WHERE id = ? AND status = 'pending'",
        [email, hash, pendingId],
      );
      const r = await d.exec(
        "UPDATE mfa_credentials SET encrypted_secret = ?, last_accepted_step = NULL WHERE account_id = ? AND verified_at IS NULL AND revoked_at IS NULL",
        [encrypted, pendingId],
      );
      if (r.affectedRows !== 1) throw new AuthError("An owner account already exists.");
      await audit(d, pendingId, null, "setup.owner_restarted", "account", pendingId, "success");
      return;
    }
    const org = randomUUID(),
      id = randomUUID();
    await d.exec(
      "INSERT INTO organisations (id, kind, name, status, mode) VALUES (?, 'platform', 'House of Serendip', 'approved', 'verified')",
      [org],
    );
    await d.exec(
      "INSERT INTO accounts (id, email, password_hash, email_verified_at, status) VALUES (?,?,?,UTC_TIMESTAMP(6),'pending')",
      [id, email, hash],
    );
    await d.exec(
      "INSERT INTO memberships (account_id, organisation_id, role_code, status) VALUES (?,?,'owner','active')",
      [id, org],
    );
    await d.exec(
      "INSERT INTO mfa_credentials (id, account_id, credential_kind, encrypted_secret) VALUES (?,?, 'totp', ?)",
      [randomUUID(), id, encrypted],
    );
    await audit(d, id, org, "setup.owner_created", "account", id, "success");
  });
  const b32 = base32(secret);
  secret.fill(0);
  return {
    secret: b32,
    uri: `otpauth://totp/House%20of%20Serendip:${encodeURIComponent(email)}?secret=${b32}&issuer=House%20of%20Serendip`,
  };
}

/** Confirms the owner's authenticator code and activates the account. */
export async function confirmFirstOwner(
  emailInput: string,
  password: string,
  code: string,
): Promise<void> {
  const email = String(emailInput ?? "")
    .trim()
    .toLowerCase();
  const [a] = await db().rows<{
    id: string;
    password_hash: string;
    status: string;
    cred_id: string;
    encrypted_secret: Buffer;
  }>(
    `SELECT a.id, a.password_hash, a.status, c.id AS cred_id, c.encrypted_secret FROM accounts a
     JOIN mfa_credentials c ON c.account_id = a.id AND c.verified_at IS NULL AND c.revoked_at IS NULL WHERE a.email = ? LIMIT 1`,
    [email],
  );
  if (!a || a.status !== "pending" || !(await verifyPassword(password, a.password_hash)))
    throw new AuthError();
  const secret = decryptMfa(a.encrypted_secret.toString(), appKey("mfa"));
  const step = matchTotp(secret, String(code ?? "").trim(), null);
  secret.fill(0);
  if (step === null)
    throw new AuthError(
      "That code did not match. Check the time on your phone and try the newest code.",
    );
  await tx(async (d) => {
    await d.exec(
      "UPDATE mfa_credentials SET verified_at = UTC_TIMESTAMP(6), last_accepted_step = ? WHERE id = ?",
      [step, a.cred_id],
    );
    await d.exec("UPDATE accounts SET status = 'active' WHERE id = ? AND status = 'pending'", [
      a.id,
    ]);
    await audit(d, a.id, null, "setup.owner_activated", "account", a.id, "success");
  });
}
