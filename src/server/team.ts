// Super Admin team management: invite, suspend and change the role of staff and Sri Lanka operations
// accounts. Invitees set their own password and authenticator through a single-use link; the owner
// never sees or sets their password.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { encryptMfa, decryptMfa, passwordHash } from "../../backend/auth";
import { audit, base32, matchTotp, appKeyFor, type Role, type User } from "./auth";
import { CatalogueError } from "./catalogue";
import { db, tx } from "./db";
import { getSettings } from "./settings";
import {
  ALL_PERMISSIONS,
  JOB_TITLES,
  OPS_PERMISSIONS,
  ROLE_DEFAULTS,
  baseRoleFor,
  can,
  type Permission,
} from "../lib/permissions";

export const TEAM_ROLES = [
  "staff",
  "warehouse",
  "finance",
  "uk_staff",
  "sl_head",
  "sl_officer",
] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];
export const ROLE_LABELS: Record<string, string> = {
  owner: "Owner (UK Super Admin)",
  staff: "UK staff",
  warehouse: "UK warehouse",
  finance: "UK finance",
  uk_staff: "UK team member",
  sl_head: "Sri Lanka Head of Operations",
  sl_officer: "Sri Lanka Operations Officer",
};

const sha = (v: string) => createHash("sha256").update(v).digest();
class TeamError extends CatalogueError {}
const fail = (m: string): never => {
  throw new TeamError(m);
};
const requireOwner = (u: User) => {
  if (u.role !== "owner") fail("Only the owner can manage the team.");
};
/** The owner manages everyone; the Head of Sri Lanka Operations manages local officers only. */
const requireTeamManager = (u: User) => {
  if (u.role !== "owner" && !(u.role === "sl_head" && can(u, "ops.manage")))
    fail("You do not have permission to manage the team.");
};
const HEAD_GRANTABLE = OPS_PERMISSIONS.filter((p) => p !== "ops.manage");
function checkScope(
  user: User,
  targetRole: string,
  titles: readonly string[],
  perms: readonly string[],
) {
  if (user.role === "owner") return;
  if (targetRole !== "sl_officer")
    fail("The Head of Operations can only manage Sri Lanka operations officers.");
  if (titles.some((t) => JOB_TITLES[t]?.region !== "lk" || t === "sl-head"))
    fail("Choose Sri Lanka officer job titles only.");
  if (perms.some((p) => !(HEAD_GRANTABLE as string[]).includes(p)))
    fail("Only the UK owner can grant those permissions.");
}
function cleanTitles(titles: readonly string[]): string[] {
  const t = [...new Set(titles)].filter((x) => x in JOB_TITLES);
  if (!t.length) fail("Choose at least one job title.");
  return t;
}
function cleanPerms(perms: readonly string[]): Permission[] {
  return [...new Set(perms)].filter((p): p is Permission =>
    (ALL_PERMISSIONS as string[]).includes(p),
  );
}

async function platformOrgId(): Promise<string> {
  const [o] = await db().rows<{ id: string }>(
    "SELECT id FROM organisations WHERE kind = 'platform' ORDER BY created_at LIMIT 1",
  );
  return o?.id ?? fail("The platform organisation is missing.");
}

export async function listTeam(user: User) {
  requireTeamManager(user);
  const rows = await db().rows<{
    id: string;
    email: string;
    status: string;
    role_code: string;
    mfa: number;
    created_at: Date;
  }>(
    `SELECT a.id, a.email, a.status, m.role_code, a.created_at,
            EXISTS(SELECT 1 FROM mfa_credentials c WHERE c.account_id = a.id AND c.verified_at IS NOT NULL AND c.revoked_at IS NULL) AS mfa
       FROM accounts a JOIN memberships m ON m.account_id = a.id
       JOIN organisations o ON o.id = m.organisation_id AND o.kind = 'platform'
      ORDER BY m.role_code = 'owner' DESC, a.created_at`,
  );
  const titles = await db().rows<{ account_id: string; title: string }>(
    "SELECT account_id, title FROM staff_job_titles",
  );
  const grants = await db().rows<{ account_id: string; permission: string }>(
    "SELECT account_id, permission FROM staff_permissions",
  );
  return rows
    .filter((r) => user.role === "owner" || r.role_code === "sl_officer" || r.id === user.id)
    .map((r) => {
      const own = grants.filter((g) => g.account_id === r.id).map((g) => g.permission);
      return {
        id: r.id,
        email: r.email,
        status: r.status,
        role: r.role_code,
        roleLabel: ROLE_LABELS[r.role_code] ?? r.role_code,
        titles: titles.filter((t) => t.account_id === r.id).map((t) => t.title),
        permissions:
          r.role_code === "owner"
            ? [...ALL_PERMISSIONS]
            : own.length
              ? own
              : [...(ROLE_DEFAULTS[r.role_code] ?? [])],
        customised: own.length > 0,
        mfa: !!Number(r.mfa),
        created: new Date(r.created_at).toISOString(),
      };
    });
}

/** Creates a pending account and returns a single-use invitation link (also emailed when email is on). */
export async function inviteTeamMember(
  user: User,
  emailInput: string,
  titleInput: readonly string[],
): Promise<string> {
  requireTeamManager(user);
  const titles = cleanTitles(titleInput);
  const role = baseRoleFor(titles);
  const perms = cleanPerms(titles.flatMap((t) => JOB_TITLES[t]!.permissions));
  checkScope(user, role, titles, perms);
  const email = emailInput.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    fail("Enter a valid email address.");
  const org = await platformOrgId();
  const token = randomBytes(32).toString("base64url");
  await tx(async (d) => {
    const [existing] = await d.rows<{ id: string }>("SELECT id FROM accounts WHERE email = ?", [
      email,
    ]);
    if (existing) fail("An account with that email already exists.");
    const id = randomUUID();
    await d.exec("INSERT INTO accounts (id, email, status) VALUES (?,?, 'pending')", [id, email]);
    await d.exec(
      "INSERT INTO memberships (account_id, organisation_id, role_code, status) VALUES (?,?,?, 'active')",
      [id, org, role],
    );
    await d.exec(
      "INSERT INTO auth_challenges (token_hash, account_id, purpose, expires_at) VALUES (?,?, 'staff-invite', DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 72 HOUR))",
      [sha(token), id],
    );
    for (const t of titles)
      await d.exec("INSERT INTO staff_job_titles (account_id, title) VALUES (?,?)", [id, t]);
    for (const p of perms)
      await d.exec(
        "INSERT INTO staff_permissions (account_id, permission, granted_by) VALUES (?,?,?)",
        [id, p, user.id],
      );
    await audit(d, user.id, user.organisationId, "team.invite", "account", id, "success", {
      role,
      titles,
    });
  });
  const site = (await getSettings())["site.url"];
  const link = `${site}/staff-activate?token=${token}`;
  const { sendEmail } = await import("./email");
  await sendEmail("account.staffInvite", email, {
    role: titles.map((t) => JOB_TITLES[t]!.label).join(", "),
    link,
  });
  return link;
}

async function inviteFor(token: string) {
  if (!/^[\w-]{43}$/.test(token)) fail("This invitation link is not valid.");
  const [row] = await db().rows<{
    account_id: string;
    email: string;
    status: string;
    role_code: string;
  }>(
    `SELECT c.account_id, a.email, a.status, m.role_code FROM auth_challenges c
       JOIN accounts a ON a.id = c.account_id JOIN memberships m ON m.account_id = a.id
      WHERE c.token_hash = ? AND c.purpose = 'staff-invite' AND c.used_at IS NULL AND c.expires_at > UTC_TIMESTAMP(6)`,
    [sha(token)],
  );
  if (!row || row.status !== "pending")
    fail("This invitation has expired or was already used. Ask the owner for a new one.");
  return row!;
}

/** Step 1: the invitee chooses a password and receives a new authenticator secret to scan. */
export async function startInvitation(token: string, password: string) {
  const inv = await inviteFor(token);
  if (password.length < 12 || password.length > 200)
    fail("Choose a password of at least 12 characters.");
  const hash = await passwordHash(password);
  const secret = randomBytes(20);
  const encrypted = Buffer.from(encryptMfa(secret, appKeyFor("mfa")));
  await tx(async (d) => {
    await d.exec("UPDATE accounts SET password_hash = ? WHERE id = ? AND status = 'pending'", [
      hash,
      inv.account_id,
    ]);
    await d.exec(
      "UPDATE mfa_credentials SET revoked_at = UTC_TIMESTAMP(6) WHERE account_id = ? AND verified_at IS NULL AND revoked_at IS NULL",
      [inv.account_id],
    );
    await d.exec(
      "INSERT INTO mfa_credentials (id, account_id, credential_kind, encrypted_secret) VALUES (?,?, 'totp', ?)",
      [randomUUID(), inv.account_id, encrypted],
    );
  });
  const b32 = base32(secret);
  secret.fill(0);
  return {
    email: inv.email,
    role: ROLE_LABELS[inv.role_code] ?? inv.role_code,
    secret: b32,
    uri: `otpauth://totp/House%20of%20Serendip:${encodeURIComponent(inv.email)}?secret=${b32}&issuer=House%20of%20Serendip`,
  };
}

/** Step 2: the invitee confirms a code from the authenticator app; the account becomes active. */
export async function confirmInvitation(token: string, code: string): Promise<void> {
  const inv = await inviteFor(token);
  const [cred] = await db().rows<{ id: string; encrypted_secret: Buffer }>(
    "SELECT id, encrypted_secret FROM mfa_credentials WHERE account_id = ? AND verified_at IS NULL AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1",
    [inv.account_id],
  );
  if (!cred) fail("Please choose your password first.");
  const secret = decryptMfa(cred!.encrypted_secret.toString(), appKeyFor("mfa"));
  const step = matchTotp(secret, code.trim(), null);
  secret.fill(0);
  if (step === null)
    fail("That code did not match. Check the time on your phone and try the newest code.");
  await tx(async (d) => {
    await d.exec(
      "UPDATE mfa_credentials SET verified_at = UTC_TIMESTAMP(6), last_accepted_step = ? WHERE id = ?",
      [step, cred!.id],
    );
    await d.exec(
      "UPDATE accounts SET status = 'active', email_verified_at = UTC_TIMESTAMP(6) WHERE id = ?",
      [inv.account_id],
    );
    await d.exec("UPDATE auth_challenges SET used_at = UTC_TIMESTAMP(6) WHERE token_hash = ?", [
      sha(token),
    ]);
    await audit(d, inv.account_id, null, "team.activated", "account", inv.account_id, "success");
  });
}

export async function setTeamMemberStatus(
  user: User,
  accountId: string,
  action: "suspend" | "reactivate",
) {
  requireTeamManager(user);
  if (accountId === user.id) fail("You cannot suspend your own account.");
  await tx(async (d) => {
    const [m] = await d.rows<{ role_code: Role; status: string }>(
      `SELECT m.role_code, a.status FROM memberships m JOIN accounts a ON a.id = m.account_id
         JOIN organisations o ON o.id = m.organisation_id AND o.kind = 'platform' WHERE m.account_id = ? FOR UPDATE`,
      [accountId],
    );
    if (!m || m.role_code === "owner") fail("That account cannot be changed here.");
    checkScope(user, m!.role_code, [], []);
    if (action === "suspend") {
      await d.exec(
        "UPDATE accounts SET status = 'suspended', auth_version = auth_version + 1 WHERE id = ?",
        [accountId],
      );
      await d.exec(
        "UPDATE sessions SET revoked_at = UTC_TIMESTAMP(6) WHERE account_id = ? AND revoked_at IS NULL",
        [accountId],
      );
    } else {
      if (m!.status !== "suspended") fail("Only suspended accounts can be reactivated.");
      await d.exec("UPDATE accounts SET status = 'active' WHERE id = ?", [accountId]);
    }
    await audit(d, user.id, user.organisationId, `team.${action}`, "account", accountId, "success");
  });
}

export async function changeTeamRole(user: User, accountId: string, role: string) {
  requireOwner(user);
  if (!(TEAM_ROLES as readonly string[]).includes(role)) fail("Choose a role.");
  if (accountId === user.id) fail("You cannot change your own role.");
  await tx(async (d) => {
    const r = await d.exec(
      `UPDATE memberships m JOIN organisations o ON o.id = m.organisation_id AND o.kind = 'platform'
          SET m.role_code = ? WHERE m.account_id = ? AND m.role_code <> 'owner'`,
      [role, accountId],
    );
    if (r.affectedRows !== 1) fail("That account cannot be changed here.");
    // Sign the person out so the new permissions apply immediately.
    await d.exec("UPDATE accounts SET auth_version = auth_version + 1 WHERE id = ?", [accountId]);
    await audit(d, user.id, user.organisationId, "team.role", "account", accountId, "success", {
      role,
    });
  });
}

/**
 * Sets an account's job titles and exact permissions. The owner may also move the account to the
 * role its titles imply (which signs the person out); the Head of Operations manages local officers only.
 */
export async function setStaffAccess(
  user: User,
  accountId: string,
  titleInput: readonly string[],
  permInput: readonly string[],
) {
  requireTeamManager(user);
  if (accountId === user.id) fail("You cannot change your own access.");
  const titles = cleanTitles(titleInput);
  const perms = cleanPerms(permInput);
  if (!perms.length) fail("Choose at least one permission, or suspend the account instead.");
  await tx(async (d) => {
    const [m] = await d.rows<{ role_code: string }>(
      `SELECT m.role_code FROM memberships m JOIN organisations o ON o.id = m.organisation_id AND o.kind = 'platform' WHERE m.account_id = ? FOR UPDATE`,
      [accountId],
    );
    if (!m || m.role_code === "owner") fail("That account cannot be changed here.");
    checkScope(user, m!.role_code, titles, perms);
    const role = user.role === "owner" ? baseRoleFor(titles) : m!.role_code;
    await d.exec("DELETE FROM staff_job_titles WHERE account_id = ?", [accountId]);
    await d.exec("DELETE FROM staff_permissions WHERE account_id = ?", [accountId]);
    for (const t of titles)
      await d.exec("INSERT INTO staff_job_titles (account_id, title) VALUES (?,?)", [accountId, t]);
    for (const p of perms)
      await d.exec(
        "INSERT INTO staff_permissions (account_id, permission, granted_by) VALUES (?,?,?)",
        [accountId, p, user.id],
      );
    if (role !== m!.role_code) {
      await d.exec(
        "UPDATE memberships m JOIN organisations o ON o.id = m.organisation_id AND o.kind = 'platform' SET m.role_code = ? WHERE m.account_id = ?",
        [role, accountId],
      );
      await d.exec("UPDATE accounts SET auth_version = auth_version + 1 WHERE id = ?", [accountId]);
    }
    await audit(d, user.id, user.organisationId, "team.access", "account", accountId, "success", {
      titles,
      permissions: perms,
      role,
    });
  });
}

export { TeamError };
