// Sri Lanka operations: assisted artisan onboarding (NIC-based accounts, email optional), identity
// verification, activation and recovery codes, goods collection and local inspection, local
// inventory, consolidated export shipments, export documents and local expenses.
// Operations staff never see UK margins, retail price controls, customers or UK finance.
import { createHash, randomBytes, randomUUID, randomInt } from "node:crypto";
import { passwordHash } from "../../backend/auth";
import { maskNic, nicMatchesBirthDate, parseNic } from "../lib/nic";
import { audit, nicLookup, openPii, sealPii, throttle, type User } from "./auth";
import { OPS_PERMISSIONS, can, canAny, type Permission } from "../lib/permissions";
import { CatalogueError } from "./catalogue";
import { db, tx, type Db, type Param } from "./db";
import { getSettings } from "./settings";

export class OpsError extends CatalogueError {}
const fail = (m: string): never => {
  throw new OpsError(m);
};
const sha = (v: string) => createHash("sha256").update(v).digest();
/** Any Sri Lanka operations permission (or the owner); pass specific permissions to narrow it. */
export function requireOpsUser(user: User | null, ...perms: Permission[]): User {
  if (!user || !canAny(user, perms.length ? perms : OPS_PERMISSIONS))
    fail("You do not have permission to do that.");
  return user!;
}
const requireHeadOrOwner = (user: User) => {
  if (!can(user, "ops.manage")) fail("Only the Head of Operations or the UK owner can do that.");
};
const txt = (v: unknown, label: string, max: number, required = true): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) fail(`${label} is required.`);
  if (s.length > max) fail(`${label} is too long.`);
  return s;
};
const PROVINCES = [
  "Western",
  "Central",
  "Southern",
  "Northern",
  "Eastern",
  "North Western",
  "North Central",
  "Uva",
  "Sabaragamuwa",
];

/** Codes people can read aloud and type: no 0/O, 1/I/L. Groups of four. */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function humanCode(groups: number): string {
  return Array.from({ length: groups }, () =>
    Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(""),
  ).join("-");
}
const normCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "");
const codeHash = (c: string) => sha("code:" + normCode(c));

/** Acting as a supplier for reused supplier functions; the staff member stays the recorded actor. */
export function actingFor(staff: User, artisanOrg: string, orgName = ""): User {
  return { ...staff, role: "supplier", organisationId: artisanOrg, organisationName: orgName };
}

/** A password must not contain the NIC or the date of birth. */
export function checkNewPassword(password: string, nicCanonical: string, dob: string) {
  if (password.length < 10 || password.length > 200)
    fail("Choose a password of at least 10 characters.");
  const digits = password.replace(/\D/g, "");
  const old = nicCanonical.slice(2, 7) + nicCanonical.slice(8);
  const dobDigits = dob.replace(/\D/g, "");
  if (
    [nicCanonical, old, dobDigits, dobDigits.slice(2)].some(
      (x) => x.length >= 6 && digits.includes(x),
    )
  )
    fail("Your password must not contain your NIC number or date of birth.");
}

// ---------------------------------------------------------------- registration
export type AssistedInput = {
  fullName: string;
  nic: string;
  dob: string;
  mobile: string;
  email: string;
  address: string;
  district: string;
  province: string;
  businessName: string;
  businessReg: string;
  crafts: string;
  language: string;
};

/** Operations officer registers an artisan. The account stays pending until identity, consent and activation. */
export async function registerArtisanAssisted(user: User, input: AssistedInput): Promise<string> {
  requireOpsUser(user, "ops.artisans");
  const fullName = txt(input.fullName, "Full name", 180);
  const nic = parseNic(input.nic) ?? fail("Enter a valid NIC number (old or new format).");
  const dob = txt(input.dob, "Date of birth", 10);
  if (!nicMatchesBirthDate(nic, dob))
    fail("The date of birth does not match the NIC number. Please check both.");
  const mobile = txt(input.mobile, "Mobile number", 40, false);
  if (mobile && !/^\+?[\d\s-]{9,20}$/.test(mobile)) fail("Enter a valid mobile number.");
  const email = txt(input.email, "Email", 254, false).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    fail("Enter a valid email address or leave it empty.");
  const address = txt(input.address, "Residential address", 500);
  const district = txt(input.district, "District", 100);
  const province = txt(input.province, "Province", 60);
  if (!PROVINCES.includes(province)) fail("Choose a province.");
  const businessName = txt(input.businessName, "Business name", 180, false);
  const businessReg = txt(input.businessReg, "Business registration number", 120, false);
  const crafts = txt(input.crafts, "Craft categories", 400);
  const language = ["en", "si", "ta"].includes(input.language) ? input.language : "si";
  const lookup = nicLookup(nic.canonical);
  const org = randomUUID(),
    account = randomUUID();
  await tx(async (d) => {
    const [dup] = await d.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM artisan_identities WHERE nic_lookup = ?",
      [lookup],
    );
    if (Number(dup?.n))
      fail("An artisan account already exists for this NIC number. Search for it instead.");
    if (email) {
      const [taken] = await d.rows<{ n: number }>(
        "SELECT COUNT(*) AS n FROM accounts WHERE email = ?",
        [email],
      );
      if (Number(taken?.n)) fail("That email address is already used by another account.");
    }
    const display = businessName || fullName;
    await d.exec(
      "INSERT INTO organisations (id, kind, name, status, mode) VALUES (?, 'artisan', ?, 'pending', 'verified')",
      [org, display],
    );
    await d.exec("INSERT INTO accounts (id, email, status, locale) VALUES (?,?, 'pending', ?)", [
      account,
      email || null,
      language,
    ]);
    await d.exec(
      "INSERT INTO memberships (account_id, organisation_id, role_code, status) VALUES (?,?, 'supplier', 'active')",
      [account, org],
    );
    await d.exec(
      `INSERT INTO artisan_profiles (organisation_id, display_name, country, verification_status, legal_name, trading_name, district,
         preferred_language, private_contact, business_registration_ref, craft, capabilities)
       VALUES (?,?, 'LK', 'unverified', ?,?,?,?,?,?,?,?)`,
      [
        org,
        display,
        fullName,
        businessName || null,
        district,
        language,
        JSON.stringify({ phone: mobile }),
        businessReg || null,
        crafts.slice(0, 180),
        crafts,
      ],
    );
    await (await import("./suppliers")).ensurePublicRef(d, org);
    await d.exec(
      "INSERT INTO supplier_applications (id, artisan_id, revision, status, application_snapshot) VALUES (?,?,1,'draft',?)",
      [
        randomUUID(),
        org,
        JSON.stringify({ channel: "assisted", district, province, crafts, businessName }),
      ],
    );
    await d.exec(
      `INSERT INTO artisan_identities (account_id, organisation_id, nic_lookup, nic_enc, nic_hint, dob_enc, full_name, mobile,
         address_enc, district, province, registration_channel, registered_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?, 'assisted', ?)`,
      [
        account,
        org,
        lookup,
        sealPii(nic.canonical),
        nic.canonical.slice(-3),
        sealPii(dob),
        fullName,
        mobile || null,
        sealPii(address),
        district,
        province,
        user.id,
      ],
    );
    await audit(d, user.id, org, "ops.artisan-registered", "organisation", org, "success", {
      channel: "assisted",
    });
  });
  return account;
}

/** Independent registration may add NIC sign-in; the same duplicate rules apply. */
export async function attachSelfIdentity(
  d: Db,
  account: string,
  org: string,
  nicInput: string,
  dob: string,
  fullName: string,
) {
  const nic = parseNic(nicInput) ?? fail("Enter a valid NIC number (old or new format).");
  if (!nicMatchesBirthDate(nic, dob))
    fail("The date of birth does not match the NIC number. Please check both.");
  const lookup = nicLookup(nic.canonical);
  const [dup] = await d.rows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM artisan_identities WHERE nic_lookup = ?",
    [lookup],
  );
  if (Number(dup?.n))
    fail("We could not create that account. If you already registered, please sign in.");
  await d.exec(
    `INSERT INTO artisan_identities (account_id, organisation_id, nic_lookup, nic_enc, nic_hint, dob_enc, full_name, registration_channel, consent_at, consent_method, consent_version)
     VALUES (?,?,?,?,?,?,?, 'self', UTC_TIMESTAMP(6), 'self', 'supplier-registration-v1')`,
    [
      account,
      org,
      lookup,
      sealPii(nic.canonical),
      nic.canonical.slice(-3),
      sealPii(dob),
      fullName.slice(0, 180),
    ],
  );
}

// ---------------------------------------------------------------- lists and detail (masked)
export async function listArtisans(user: User, query: string) {
  requireOpsUser(user, "ops.artisans", "ops.products", "ops.receiving");
  const q = query.trim();
  const nic = q ? parseNic(q) : null;
  const where = nic
    ? "WHERE ai.nic_lookup = ?"
    : q
      ? "WHERE (o.name LIKE ? OR ai.full_name LIKE ? OR ai.district LIKE ?)"
      : "";
  const params = nic ? [nicLookup(nic.canonical)] : q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [];
  const rows = await db().rows<{
    account_id: string;
    organisation_id: string;
    full_name: string;
    org_name: string;
    org_status: string;
    district: string | null;
    identity_status: string;
    account_status: string;
    has_password: number;
    has_email: number;
    nic_hint: string;
    consent: Date | null;
    application: string | null;
    registration_channel: string;
  }>(
    `SELECT ai.account_id, ai.organisation_id, ai.full_name, o.name AS org_name, o.status AS org_status, ai.district, ai.identity_status,
            a.status AS account_status, a.password_hash IS NOT NULL AS has_password, a.email IS NOT NULL AS has_email, ai.nic_hint,
            ai.consent_at AS consent, ai.registration_channel,
            (SELECT sa.status FROM supplier_applications sa WHERE sa.artisan_id = ai.organisation_id ORDER BY sa.revision DESC LIMIT 1) AS application
       FROM artisan_identities ai JOIN accounts a ON a.id = ai.account_id JOIN organisations o ON o.id = ai.organisation_id
       ${where} ORDER BY ai.registered_at DESC LIMIT 200`,
    params,
  );
  return rows.map((r) => ({
    accountId: r.account_id,
    orgId: r.organisation_id,
    name: r.full_name,
    business: r.org_name,
    district: r.district,
    nic: maskNic(r.nic_hint),
    identity: r.identity_status,
    consent: !!r.consent,
    account:
      r.account_status === "active"
        ? "active"
        : r.has_password
          ? r.account_status
          : "awaiting activation",
    hasEmail: !!Number(r.has_email),
    supplier: r.org_status,
    application: r.application ?? "draft",
    channel: r.registration_channel,
  }));
}

async function identityRow(accountId: string) {
  const [r] = await db().rows<{
    account_id: string;
    organisation_id: string;
    full_name: string;
    nic_enc: string;
    dob_enc: string;
    nic_hint: string;
    identity_status: string;
    registered_by: string | null;
    verified_by: string | null;
    consent_at: Date | null;
    account_status: string;
    has_password: number;
    email: string | null;
    org_name: string;
    org_status: string;
  }>(
    `SELECT ai.*, a.status AS account_status, a.password_hash IS NOT NULL AS has_password, a.email, o.name AS org_name, o.status AS org_status
       FROM artisan_identities ai JOIN accounts a ON a.id = ai.account_id JOIN organisations o ON o.id = ai.organisation_id
      WHERE ai.account_id = ?`,
    [accountId],
  );
  return r ?? fail("Artisan not found.");
}

export async function artisanDetail(user: User, accountId: string) {
  requireOpsUser(user, "ops.artisans", "ops.products");
  const r = await identityRow(accountId);
  const people = await db().rows<{ id: string; email: string | null }>(
    "SELECT id, email FROM accounts WHERE id IN (?, ?, ?)",
    [
      r.registered_by ?? "",
      r.verified_by ?? "",
      (r as unknown as { consent_witness: string | null }).consent_witness ?? "",
    ],
  );
  const who = (id: string | null) =>
    id ? (people.find((p) => p.id === id)?.email ?? "staff") : null;
  const agreements = await db().rows<{
    id: string;
    version_number: number;
    arrangement: string;
    currency: string;
    signed_at: Date | null;
    supplier_accepted: number;
  }>(
    `SELECT a.id, a.version_number, a.arrangement, a.currency, a.signed_at,
            (SELECT COUNT(*) FROM agreement_acceptances x WHERE x.agreement_id = a.id AND x.side = 'supplier') AS supplier_accepted
       FROM agreement_versions a WHERE a.artisan_id = ? ORDER BY a.version_number DESC`,
    [r.organisation_id],
  );
  const products = await db().rows<{
    id: string;
    title: string;
    status: string;
    agreed: number | null;
    currency: string | null;
  }>(
    `SELECT p.id, t.title, p.status,
            (SELECT spa.unit_minor FROM supplier_price_agreements spa JOIN variants v ON v.id = spa.variant_id WHERE v.product_id = p.id AND spa.effective_until IS NULL LIMIT 1) AS agreed,
            (SELECT spa.currency FROM supplier_price_agreements spa JOIN variants v ON v.id = spa.variant_id WHERE v.product_id = p.id AND spa.effective_until IS NULL LIMIT 1) AS currency
       FROM products p JOIN product_translations t ON t.product_id = p.id AND t.locale = 'en'
      WHERE p.artisan_id = ? ORDER BY p.created_at DESC`,
    [r.organisation_id],
  );
  const recoveries = await db().rows<{
    id: string;
    status: string;
    created_at: Date;
    requested_by: string;
  }>(
    "SELECT id, status, created_at, requested_by FROM assisted_recoveries WHERE account_id = ? ORDER BY created_at DESC LIMIT 10",
    [accountId],
  );
  return {
    accountId,
    orgId: r.organisation_id,
    name: r.full_name,
    business: r.org_name,
    supplierStatus: r.org_status,
    nic: maskNic(r.nic_hint),
    identity: r.identity_status,
    registeredBy: who(r.registered_by),
    verifiedBy: who(r.verified_by),
    consent: r.consent_at ? new Date(r.consent_at).toISOString() : null,
    account:
      r.account_status === "active"
        ? "active"
        : r.has_password
          ? r.account_status
          : "awaiting activation",
    hasEmail: !!r.email,
    agreements: agreements.map((a) => ({
      id: a.id,
      version: a.version_number,
      arrangement: a.arrangement,
      currency: a.currency,
      signed: !!a.signed_at,
      supplierAccepted: !!Number(a.supplier_accepted),
    })),
    products: products.map((p) => ({ ...p, agreed: p.agreed === null ? null : Number(p.agreed) })),
    recoveries: recoveries.map((x) => ({
      id: x.id,
      status: x.status,
      created: new Date(x.created_at).toISOString(),
      mine: x.requested_by === user.id,
    })),
  };
}

/** Full NIC and date of birth: Head of Operations or owner only, and every view is audited. */
export async function revealIdentity(user: User, accountId: string) {
  requireOpsUser(user, "ops.manage");
  requireHeadOrOwner(user);
  const r = await identityRow(accountId);
  await tx((d) =>
    audit(d, user.id, r.organisation_id, "ops.identity-revealed", "account", accountId, "success"),
  );
  return { nic: openPii(r.nic_enc), dob: openPii(r.dob_enc) };
}

// ---------------------------------------------------------------- verification, consent, activation
export async function verifyIdentity(
  user: User,
  accountId: string,
  decision: "verified" | "rejected",
  method: string,
  note: string,
) {
  requireOpsUser(user, "ops.artisans");
  const how = txt(method, "How the identity was checked", 60);
  const n = txt(note, "Note", 500, false);
  await tx(async (d) => {
    const [r] = await d.rows<{ organisation_id: string; identity_status: string }>(
      "SELECT organisation_id, identity_status FROM artisan_identities WHERE account_id = ? FOR UPDATE",
      [accountId],
    );
    if (!r) fail("Artisan not found.");
    await d.exec(
      "UPDATE artisan_identities SET identity_status = ?, verified_by = ?, verified_at = UTC_TIMESTAMP(6), verification_method = ?, verification_note = ? WHERE account_id = ?",
      [decision, user.id, how, n || null, accountId],
    );
    await d.exec("UPDATE artisan_profiles SET verification_status = ? WHERE organisation_id = ?", [
      decision === "verified" ? "verified" : "rejected",
      r!.organisation_id,
    ]);
    await audit(
      d,
      user.id,
      r!.organisation_id,
      `ops.identity-${decision}`,
      "account",
      accountId,
      "success",
      { method: how },
    );
  });
}

export async function recordConsent(user: User, accountId: string, version: string) {
  requireOpsUser(user, "ops.artisans");
  const v = txt(version, "Consent version", 40);
  await tx(async (d) => {
    const r = await d.exec(
      "UPDATE artisan_identities SET consent_at = UTC_TIMESTAMP(6), consent_method = 'assisted', consent_witness = ?, consent_version = ? WHERE account_id = ?",
      [user.id, v, accountId],
    );
    if (r.affectedRows !== 1) fail("Artisan not found.");
    await audit(d, user.id, null, "ops.consent-recorded", "account", accountId, "success", {
      version: v,
    });
  });
}

/** Single-use, 48-hour activation code for a verified artisan without a password. Shown once. */
export async function issueActivationCode(user: User, accountId: string): Promise<string> {
  requireOpsUser(user, "ops.artisans");
  const r = await identityRow(accountId);
  if (r.identity_status !== "verified") fail("Verify the artisan's identity first.");
  if (!r.consent_at) fail("Record the artisan's consent first.");
  if (r.has_password)
    fail("This artisan has already activated their account. Use account recovery instead.");
  const code = humanCode(3);
  await tx(async (d) => {
    await d.exec(
      "UPDATE auth_challenges SET used_at = UTC_TIMESTAMP(6) WHERE account_id = ? AND purpose = 'activate' AND used_at IS NULL",
      [accountId],
    );
    await d.exec(
      "INSERT INTO auth_challenges (token_hash, account_id, purpose, expires_at) VALUES (?,?, 'activate', DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 48 HOUR))",
      [codeHash(code), accountId],
    );
    await audit(
      d,
      user.id,
      r.organisation_id,
      "ops.activation-code-issued",
      "account",
      accountId,
      "success",
    );
  });
  return code;
}

async function newRecoveryCodes(d: Db, accountId: string): Promise<string[]> {
  await d.exec(
    "UPDATE artisan_recovery_codes SET used_at = UTC_TIMESTAMP(6) WHERE account_id = ? AND used_at IS NULL",
    [accountId],
  );
  const batch = randomUUID();
  const codes = Array.from({ length: 8 }, () => humanCode(2));
  for (const c of codes)
    await d.exec(
      "INSERT INTO artisan_recovery_codes (id, account_id, code_hash, batch_id) VALUES (?,?,?,?)",
      [randomUUID(), accountId, codeHash(c), batch],
    );
  return codes;
}

const GENERIC =
  "These details did not work. Check the NIC number and code, or ask House of Serendip for help.";

/**
 * Public: NIC + single-use code + new password. The code may be an activation code, a printed
 * recovery code, or an approved assisted-recovery code. Returns fresh printable recovery codes.
 */
export async function redeemCode(
  nicInput: string,
  code: string,
  password: string,
  source: string,
): Promise<string[]> {
  const nic = parseNic(nicInput);
  await tx(async (d) => {
    await throttle(d, "nic-code-source:" + source, 20);
    await throttle(d, "nic-code:" + (nic?.canonical ?? "invalid"), 6);
  });
  if (!nic || !/^[A-Za-z0-9-\s]{8,20}$/.test(code)) fail(GENERIC);
  const [idn] = await db().rows<{ account_id: string; organisation_id: string; dob_enc: string }>(
    "SELECT ai.account_id, ai.organisation_id, ai.dob_enc FROM artisan_identities ai WHERE ai.nic_lookup = ?",
    [nicLookup(nic!.canonical)],
  );
  if (!idn) fail(GENERIC);
  checkNewPassword(password, nic!.canonical, openPii(idn!.dob_enc));
  const hash = await passwordHash(password);
  const h = codeHash(code);
  return tx(async (d) => {
    const [challenge] = await d.rows<{ purpose: string }>(
      "SELECT purpose FROM auth_challenges WHERE token_hash = ? AND account_id = ? AND purpose IN ('activate','assisted-recovery') AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(6) FOR UPDATE",
      [h, idn!.account_id],
    );
    const [printed] = challenge
      ? [undefined]
      : await d.rows<{ id: string }>(
          "SELECT id FROM artisan_recovery_codes WHERE code_hash = ? AND account_id = ? AND used_at IS NULL FOR UPDATE",
          [h, idn!.account_id],
        );
    if (!challenge && !printed) fail(GENERIC);
    if (challenge) {
      await d.exec("UPDATE auth_challenges SET used_at = UTC_TIMESTAMP(6) WHERE token_hash = ?", [
        h,
      ]);
      if (challenge.purpose === "assisted-recovery")
        await d.exec(
          "UPDATE assisted_recoveries SET status = 'completed' WHERE account_id = ? AND status = 'approved'",
          [idn!.account_id],
        );
    } else {
      await d.exec("UPDATE artisan_recovery_codes SET used_at = UTC_TIMESTAMP(6) WHERE id = ?", [
        printed!.id,
      ]);
    }
    await d.exec(
      "UPDATE accounts SET password_hash = ?, status = 'active', auth_version = auth_version + 1 WHERE id = ? AND status <> 'suspended'",
      [hash, idn!.account_id],
    );
    await d.exec(
      "UPDATE sessions SET revoked_at = UTC_TIMESTAMP(6) WHERE account_id = ? AND revoked_at IS NULL",
      [idn!.account_id],
    );
    await audit(
      d,
      idn!.account_id,
      idn!.organisation_id,
      "artisan.password-set",
      "account",
      idn!.account_id,
      "success",
      {
        via: challenge?.purpose ?? "printed-recovery-code",
      },
    );
    if (challenge?.purpose !== "activate") {
      const { notify } = await import("./suppliers");
      await notify(d, idn!.organisation_id, "account.password-changed");
    }
    return newRecoveryCodes(d, idn!.account_id);
  });
}

/**
 * Public: NIC + date of birth only START recovery; they never reset a password by themselves.
 * If the artisan has a confirmed email, a reset link is sent. The answer is always the same.
 */
export async function startArtisanRecovery(
  nicInput: string,
  dob: string,
  source: string,
): Promise<void> {
  const nic = parseNic(nicInput);
  await tx(async (d) => {
    await throttle(d, "nic-recover-source:" + source, 20);
    await throttle(d, "nic-recover:" + (nic?.canonical ?? "invalid"), 5);
  });
  if (!nic) return;
  const [idn] = await db().rows<{ dob_enc: string; email: string | null; verified: Date | null }>(
    `SELECT ai.dob_enc, a.email, a.email_verified_at AS verified FROM artisan_identities ai JOIN accounts a ON a.id = ai.account_id
      WHERE ai.nic_lookup = ? AND a.status = 'active'`,
    [nicLookup(nic.canonical)],
  );
  if (!idn || openPii(idn.dob_enc) !== dob.trim() || !idn.email || !idn.verified) return;
  const { requestPasswordReset } = await import("./email");
  await requestPasswordReset(idn.email);
}

// ---------------------------------------------------------------- assisted recovery (two people)
export async function requestAssistedRecovery(
  user: User,
  accountId: string,
  identityCheck: string,
  note: string,
) {
  requireOpsUser(user, "ops.artisans");
  const check = txt(identityCheck, "How the identity was checked", 120);
  const n = txt(note, "Note", 500, false);
  const r = await identityRow(accountId);
  if (r.identity_status !== "verified") fail("This artisan's identity has not been verified.");
  await tx(async (d) => {
    const [open] = await d.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM assisted_recoveries WHERE account_id = ? AND status IN ('pending','approved')",
      [accountId],
    );
    if (Number(open?.n)) fail("A recovery request for this artisan is already waiting.");
    const id = randomUUID();
    await d.exec(
      "INSERT INTO assisted_recoveries (id, account_id, requested_by, identity_check, request_note) VALUES (?,?,?,?,?)",
      [id, accountId, user.id, check, n || null],
    );
    await audit(
      d,
      user.id,
      r.organisation_id,
      "ops.recovery-requested",
      "assisted_recovery",
      id,
      "success",
    );
  });
}

/** Head of Operations or owner, never the person who asked. Approval returns a 24-hour single-use code. */
export async function decideAssistedRecovery(
  user: User,
  id: string,
  approve: boolean,
  note: string,
): Promise<string | null> {
  requireOpsUser(user, "ops.manage");
  requireHeadOrOwner(user);
  const n = txt(note, "Note", 500, false);
  const code = approve ? humanCode(3) : null;
  await tx(async (d) => {
    const [r] = await d.rows<{ account_id: string; requested_by: string; status: string }>(
      "SELECT account_id, requested_by, status FROM assisted_recoveries WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!r || r.status !== "pending") fail("This request is no longer waiting for a decision.");
    if (r!.requested_by === user.id)
      fail("Someone other than the person who asked must approve this.");
    await d.exec(
      "UPDATE assisted_recoveries SET status = ?, decided_by = ?, decided_at = UTC_TIMESTAMP(6), decision_note = ? WHERE id = ?",
      [approve ? "approved" : "rejected", user.id, n || null, id],
    );
    if (code) {
      await d.exec(
        "UPDATE auth_challenges SET used_at = UTC_TIMESTAMP(6) WHERE account_id = ? AND purpose = 'assisted-recovery' AND used_at IS NULL",
        [r!.account_id],
      );
      await d.exec(
        "INSERT INTO auth_challenges (token_hash, account_id, purpose, expires_at) VALUES (?,?, 'assisted-recovery', DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 24 HOUR))",
        [codeHash(code), r!.account_id],
      );
    }
    await audit(
      d,
      user.id,
      null,
      approve ? "ops.recovery-approved" : "ops.recovery-rejected",
      "assisted_recovery",
      id,
      "success",
    );
  });
  return code;
}

export async function pendingRecoveries(user: User) {
  requireOpsUser(user, "ops.artisans", "ops.manage");
  const rows = await db().rows<{
    id: string;
    account_id: string;
    full_name: string;
    requested_by: string;
    requester: string | null;
    identity_check: string;
    created_at: Date;
  }>(
    `SELECT r.id, r.account_id, ai.full_name, r.requested_by, a.email AS requester, r.identity_check, r.created_at
       FROM assisted_recoveries r JOIN artisan_identities ai ON ai.account_id = r.account_id JOIN accounts a ON a.id = r.requested_by
      WHERE r.status = 'pending' ORDER BY r.created_at`,
  );
  return rows.map((r) => ({
    id: r.id,
    accountId: r.account_id,
    name: r.full_name,
    requester: r.requester,
    check: r.identity_check,
    created: new Date(r.created_at).toISOString(),
    canDecide: can(user, "ops.manage") && r.requested_by !== user.id,
  }));
}

// ---------------------------------------------------------------- collection centres (existing locations table)
export type LocationInput = {
  code: string;
  name: string;
  address: string;
  contact: string;
  hours: string;
  instructions: string;
  active: boolean;
};
export async function saveCollectionLocation(user: User, input: LocationInput) {
  const { code, name, address, active } = input;
  requireOpsUser(user, "ops.manage");
  requireHeadOrOwner(user);
  const c = txt(code, "Code", 40)
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");
  const n = txt(name, "Name", 120);
  const extra = [
    txt(input.contact, "Contact person", 160, false) || null,
    txt(input.hours, "Opening hours", 200, false) || null,
    txt(input.instructions, "Collection instructions", 1000, false) || null,
  ];
  await tx(async (d) => {
    const [existing] = await d.rows<{ id: string; country: string }>(
      "SELECT id, country FROM locations WHERE code = ?",
      [`LK-${c}`],
    );
    if (existing)
      await d.exec(
        "UPDATE locations SET name = ?, address = ?, active = ?, contact_name = ?, opening_hours = ?, instructions = ? WHERE id = ? AND country = 'LK'",
        [n, txt(address, "Address", 300, false) || null, active ? 1 : 0, ...extra, existing.id],
      );
    else
      await d.exec(
        "INSERT INTO locations (id, code, name, country, address, active, contact_name, opening_hours, instructions) VALUES (?,?,?, 'LK', ?, ?, ?, ?, ?)",
        [
          randomUUID(),
          `LK-${c}`,
          n,
          txt(address, "Address", 300, false) || null,
          active ? 1 : 0,
          ...extra,
        ],
      );
    await audit(d, user.id, null, "ops.location-saved", "location", null, "success", {
      code: `LK-${c}`,
    });
  });
}

// ---------------------------------------------------------------- goods receiving, inspection and labels
export async function recordCollection(
  user: User,
  input: {
    orgId: string;
    locationId: string;
    importId: string;
    date: string;
    note: string;
    /** Generated once per form; a repeated submission returns the first receipt instead of a duplicate. */
    operationId?: string;
    documentBase64?: string;
    lines: {
      productId: string;
      expected: number;
      received: number;
      damaged: number;
      bin?: string;
    }[];
  },
): Promise<string> {
  requireOpsUser(user, "ops.receiving");
  const opId =
    input.operationId && /^[0-9a-f-]{36}$/i.test(input.operationId) ? input.operationId : null;
  if (opId) {
    const [done] = await db().rows<{ id: string }>(
      "SELECT id FROM goods_collections WHERE operation_id = ?",
      [opId],
    );
    if (done) return done.id;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) fail("Enter the date the goods were received.");
  if (!input.lines.length || input.lines.length > 50) fail("Add at least one product.");
  const id = randomUUID();
  await tx(async (d) => {
    const [org] = await d.rows<{ status: string }>(
      "SELECT status FROM organisations WHERE id = ? AND kind = 'artisan'",
      [input.orgId],
    );
    if (!org || org.status !== "approved")
      fail("Goods can only be received from approved suppliers.");
    const [loc] = await d.rows<{ id: string }>(
      "SELECT id FROM locations WHERE id = ? AND country = 'LK' AND active = 1",
      [input.locationId],
    );
    if (!loc) fail("Choose a Sri Lanka collection centre.");
    const docId = input.documentBase64
      ? await storePrivate(d, input.orgId, Buffer.from(input.documentBase64, "base64"))
      : null;
    if (input.importId) {
      const [imp] = await d.rows<{ status: string }>(
        "SELECT status FROM import_shipments WHERE id = ?",
        [input.importId],
      );
      if (!imp || imp.status !== "draft") fail("That shipment is no longer open for goods.");
    }
    await d.exec(
      "INSERT INTO goods_collections (id, artisan_id, location_id, import_id, collected_by, collected_on, note, operation_id, document_media_id) VALUES (?,?,?,?,?,?,?,?,?)",
      [
        id,
        input.orgId,
        input.locationId,
        input.importId || null,
        user.id,
        input.date,
        txt(input.note, "Note", 500, false) || null,
        opId,
        docId,
      ],
    );
    for (const l of input.lines) {
      for (const [v, label] of [
        [l.expected, "Expected"],
        [l.received, "Received"],
        [l.damaged, "Damaged"],
      ] as const)
        if (!Number.isSafeInteger(v) || v < 0 || v > 100000)
          fail(`${label} quantity must be a whole number.`);
      if (l.expected < 1) fail("Expected quantity must be at least 1.");
      if (l.received > l.expected)
        fail("More received than expected: increase the expected quantity first.");
      if (l.damaged > l.received) fail("Damaged cannot be more than received.");
      const [v] = await d.rows<{ id: string }>(
        `SELECT v.id FROM variants v JOIN products p ON p.id = v.product_id
          WHERE p.id = ? AND p.artisan_id = ? AND p.status IN ('approved','published') LIMIT 1`,
        [l.productId, input.orgId],
      );
      if (!v) fail("Only this supplier's approved products can be received.");
      await d.exec(
        "INSERT INTO goods_collection_lines (id, collection_id, variant_id, label_code, expected_qty, quantity, damaged_qty, storage_bin) VALUES (?,?,?,?,?,?,?,?)",
        [
          randomUUID(),
          id,
          v!.id,
          `LK-${humanCode(2)}`,
          l.expected,
          l.received,
          l.damaged,
          txt(l.bin ?? "", "Storage location", 60, false) || null,
        ],
      );
    }
    const { notify } = await import("./suppliers");
    await notify(d, input.orgId, "goods.received", { date: input.date });
    await audit(d, user.id, input.orgId, "ops.goods-received", "goods_collection", id, "success");
  });
  return id;
}

export async function inspectCollectionLine(
  user: User,
  lineId: string,
  passed: number,
  failed: number,
  note: string,
) {
  requireOpsUser(user, "ops.inspection");
  await tx(async (d) => {
    const [l] = await d.rows<{ quantity: number; damaged_qty: number; passed_qty: number | null }>(
      "SELECT quantity, damaged_qty, passed_qty FROM goods_collection_lines WHERE id = ? FOR UPDATE",
      [lineId],
    );
    if (!l) fail("Line not found.");
    if (l!.passed_qty !== null) fail("This line has already been inspected.");
    const toInspect = Number(l!.quantity) - Number(l!.damaged_qty);
    if (
      !Number.isSafeInteger(passed) ||
      !Number.isSafeInteger(failed) ||
      passed < 0 ||
      failed < 0 ||
      passed + failed !== toInspect
    )
      fail(`Passed and failed must add up to ${toInspect} (received in good condition).`);
    await d.exec(
      "UPDATE goods_collection_lines SET passed_qty = ?, failed_qty = ?, inspected_by = ?, inspected_at = UTC_TIMESTAMP(6), inspection_note = ? WHERE id = ?",
      [passed, failed, user.id, txt(note, "Note", 500, false) || null, lineId],
    );
    await audit(
      d,
      user.id,
      null,
      "ops.goods-inspected",
      "goods_collection_line",
      lineId,
      "success",
      { passed, failed },
    );
  });
}

/** Goods received acknowledgement (printable): one collection, no prices. */
export async function goodsReceivedNote(user: User, collectionId: string) {
  requireOpsUser(user, "ops.receiving", "ops.inspection", "ops.artisans");
  const [c] = await db().rows<{
    artisan: string;
    location: string;
    collected_on: string;
    staff: string | null;
    note: string | null;
  }>(
    `SELECT o.name AS artisan, l.name AS location, DATE_FORMAT(gc.collected_on, '%Y-%m-%d') AS collected_on, a.email AS staff, gc.note
       FROM goods_collections gc JOIN organisations o ON o.id = gc.artisan_id JOIN locations l ON l.id = gc.location_id
       JOIN accounts a ON a.id = gc.collected_by WHERE gc.id = ?`,
    [collectionId],
  );
  if (!c) fail("Record not found.");
  const lines = await db().rows<{
    label_code: string;
    title: string;
    expected_qty: number;
    quantity: number;
    damaged_qty: number;
    passed_qty: number | null;
    failed_qty: number | null;
  }>(
    `SELECT gl.label_code, t.title, gl.expected_qty, gl.quantity, gl.damaged_qty, gl.passed_qty, gl.failed_qty
       FROM goods_collection_lines gl JOIN variants v ON v.id = gl.variant_id
       JOIN product_translations t ON t.product_id = v.product_id AND t.locale = 'en' WHERE gl.collection_id = ? ORDER BY t.title`,
    [collectionId],
  );
  return {
    reference: `GRN-${collectionId.slice(0, 8).toUpperCase()}`,
    ...c!,
    lines: lines.map((l) => ({
      label: l.label_code,
      title: l.title,
      expected: Number(l.expected_qty),
      received: Number(l.quantity),
      damaged: Number(l.damaged_qty),
      missing: Number(l.expected_qty) - Number(l.quantity),
      passed: l.passed_qty === null ? null : Number(l.passed_qty),
      failed: l.failed_qty === null ? null : Number(l.failed_qty),
    })),
  };
}

/** Goods in Sri Lanka that passed inspection and are not yet allocated to a shipment. Never UK storefront stock. */
async function localStock(where = "", params: Param[] = []) {
  return db().rows<{
    artisan_id: string;
    artisan: string;
    product_id: string;
    title: string;
    ready: number;
  }>(
    `SELECT gc.artisan_id, o.name AS artisan, p.id AS product_id, t.title, SUM(gl.passed_qty - gl.shipped_qty) AS ready
       FROM goods_collection_lines gl JOIN goods_collections gc ON gc.id = gl.collection_id
       JOIN variants v ON v.id = gl.variant_id JOIN products p ON p.id = v.product_id
       JOIN product_translations t ON t.product_id = p.id AND t.locale = 'en' JOIN organisations o ON o.id = gc.artisan_id
      WHERE gl.passed_qty IS NOT NULL ${where}
      GROUP BY gc.artisan_id, o.name, p.id, t.title HAVING ready > 0 ORDER BY o.name, t.title`,
    params,
  );
}

// ---------------------------------------------------------------- monthly shipments (= UK import shipments)
export type ScheduleInput = {
  reference: string;
  mode: string;
  deadline: string;
  plannedDispatch: string;
  eta: string;
  forwarder: string;
  cartons: number;
  grossWeightG: number;
  packingNote: string;
  tracking: string;
  cycle?: string;
  locationId?: string;
  instructions?: string;
};
const optDate = (v: string, label: string) => {
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) fail(`${label} must be a date.`);
  return v;
};

export async function createShipmentSchedule(user: User, input: ScheduleInput): Promise<string> {
  requireOpsUser(user, "ops.shipments");
  const { createImport } = await import("./operations");
  const id = await createImport(user, input.reference, input.tracking);
  await updateShipmentSchedule(user, id, input, true);
  return id;
}

export async function updateShipmentSchedule(
  user: User,
  importId: string,
  input: ScheduleInput,
  fresh = false,
) {
  requireOpsUser(user, "ops.shipments");
  if (input.mode && !["air", "sea"].includes(input.mode)) fail("Choose air or sea freight.");
  await tx(async (d) => {
    const [imp] = await d.rows<{ status: string; origin: string }>(
      "SELECT status, origin FROM import_shipments WHERE id = ? FOR UPDATE",
      [importId],
    );
    if (!imp) fail("Shipment not found.");
    if (!fresh && !["draft", "dispatched", "in-transit"].includes(imp!.status))
      fail("This shipment has arrived; the UK team now manages it.");
    await d.exec(
      `UPDATE import_shipments SET origin = 'sri-lanka-operations', transport_mode = ?, collection_deadline = ?, planned_dispatch = ?, eta = ?,
              forwarder = ?, cartons = ?, gross_weight_g = ?, packing_note = ?, tracking_ref = COALESCE(NULLIF(?, ''), tracking_ref),
              cycle_label = ?, collection_location_id = ?, instructions = ?
        WHERE id = ?`,
      [
        input.mode || null,
        optDate(input.deadline, "Collection deadline"),
        optDate(input.plannedDispatch, "Dispatch date"),
        optDate(input.eta, "Estimated arrival"),
        txt(input.forwarder, "Freight forwarder", 160, false) || null,
        Number.isSafeInteger(input.cartons) && input.cartons > 0 ? input.cartons : null,
        Number.isSafeInteger(input.grossWeightG) && input.grossWeightG > 0
          ? input.grossWeightG
          : null,
        txt(input.packingNote, "Packing details", 500, false) || null,
        txt(input.tracking, "Tracking", 160, false),
        txt(input.cycle ?? "", "Shipment cycle", 60, false) || null,
        input.locationId || null,
        txt(input.instructions ?? "", "Shipment instructions", 1000, false) || null,
        importId,
      ],
    );
    await audit(
      d,
      user.id,
      null,
      fresh ? "ops.shipment-created" : "ops.shipment-updated",
      "import_shipment",
      importId,
      "success",
    );
  });
}

/** Dispatch: records the date and moves the UK import shipment to "dispatched". */
export async function dispatchShipment(user: User, importId: string, date: string) {
  requireOpsUser(user, "ops.shipments");
  const when = optDate(date, "Dispatch date") ?? fail("Enter the dispatch date.");
  const { setImportStatus } = await import("./operations");
  await setImportStatus(user, importId, "dispatched");
  await tx(async (d) => {
    await d.exec("UPDATE import_shipments SET departure_at = ? WHERE id = ?", [
      `${when} 12:00:00`,
      importId,
    ]);
    await notifyShipmentSuppliers(d, importId, "shipment.dispatched");
  });
}

/** In-app note to every supplier with goods in the shipment. */
export async function notifyShipmentSuppliers(d: Db, importId: string, key: string) {
  const orgs = await d.rows<{ artisan_id: string; reference: string }>(
    "SELECT DISTINCT l.artisan_id, i.reference FROM import_shipment_lines l JOIN import_shipments i ON i.id = l.import_id WHERE l.import_id = ?",
    [importId],
  );
  const { notify } = await import("./suppliers");
  for (const o of orgs) await notify(d, o.artisan_id, key, { reference: o.reference });
}

/** In-app notification for every chosen artisan (and email where they have one). */
export async function notifyShipmentArtisans(user: User, importId: string, orgIds: string[]) {
  requireOpsUser(user, "ops.shipments");
  if (!orgIds.length || orgIds.length > 200) fail("Choose the artisans to notify.");
  const [imp] = await db().rows<{ reference: string; deadline: string | null }>(
    "SELECT reference, DATE_FORMAT(collection_deadline, '%Y-%m-%d') AS deadline FROM import_shipments WHERE id = ?",
    [importId],
  );
  if (!imp || !imp.deadline) fail("Set the collection deadline first.");
  await tx(async (d) => {
    for (const org of orgIds) {
      const [ok] = await d.rows<{ n: number }>(
        "SELECT COUNT(*) AS n FROM organisations WHERE id = ? AND kind = 'artisan' AND status = 'approved'",
        [org],
      );
      if (!Number(ok?.n)) continue;
      await d.exec(
        "INSERT INTO notifications (id, organisation_id, message_key, safe_parameters) VALUES (?,?, 'shipment.collection', ?)",
        [randomUUID(), org, JSON.stringify({ reference: imp!.reference, deadline: imp!.deadline })],
      );
    }
    await audit(d, user.id, null, "ops.shipment-notified", "import_shipment", importId, "success", {
      artisans: orgIds.length,
    });
  });
  const { notifyShipmentByEmail } = await import("./notifications");
  for (const org of orgIds) await notifyShipmentByEmail(org, imp!.reference, imp!.deadline!);
}

export async function addToExportShipment(
  user: User,
  importId: string,
  productId: string,
  quantity: number,
  weightG: number,
  hsCode: string,
) {
  requireOpsUser(user, "ops.shipments");
  if (!Number.isSafeInteger(quantity) || quantity < 1)
    fail("Quantity must be a whole number above zero.");
  const [ready] = await localStock("AND p.id = ?", [productId]);
  if (!ready || Number(ready.ready) < quantity)
    fail("Not enough inspected stock of this product in Sri Lanka.");
  const { addImportLine } = await import("./operations");
  await addImportLine(user, importId, productId, quantity, weightG, hsCode);
  // Take the allocated quantity from the oldest inspected goods first.
  await tx(async (d) => {
    let left = quantity;
    const lines = await d.rows<{ id: string; free: number }>(
      `SELECT gl.id, gl.passed_qty - gl.shipped_qty AS free FROM goods_collection_lines gl JOIN goods_collections gc ON gc.id = gl.collection_id
         JOIN variants v ON v.id = gl.variant_id WHERE v.product_id = ? AND gl.passed_qty > gl.shipped_qty ORDER BY gc.collected_on, gl.id FOR UPDATE`,
      [productId],
    );
    for (const l of lines) {
      if (left <= 0) break;
      const take = Math.min(left, Number(l.free));
      await d.exec("UPDATE goods_collection_lines SET shipped_qty = shipped_qty + ? WHERE id = ?", [
        take,
        l.id,
      ]);
      left -= take;
    }
    if (left > 0) fail("Not enough inspected stock of this product in Sri Lanka.");
  });
}

const DOC_KINDS = [
  "packing-list",
  "commercial-invoice",
  "certificate-of-origin",
  "freight-quotation",
  "export-licence",
  "bill-of-lading",
  "airway-bill",
  "other",
];
export function sniffDocument(bytes: Buffer): string {
  const head = bytes.subarray(0, 8).toString("latin1");
  if (head.startsWith("%PDF")) return "application/pdf";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (head.startsWith("\x89PNG")) return "image/png";
  return fail("Upload a PDF, JPEG or PNG file.");
}
export async function storePrivate(d: Db, orgId: string, bytes: Buffer): Promise<string> {
  if (!bytes.length || bytes.length > 4 * 1024 * 1024) fail("Files must be smaller than 4 MB.");
  const mime = sniffDocument(bytes);
  const media = randomUUID();
  await d.exec(
    "INSERT INTO media_assets (id, organisation_id, storage_key, mime_type, sha256, byte_size, status) VALUES (?,?,?,?,?,?, 'private')",
    [
      media,
      orgId,
      `db:${media}`,
      mime,
      createHash("sha256").update(bytes).digest("hex"),
      bytes.length,
    ],
  );
  await d.exec("INSERT INTO media_blobs (media_id, bytes) VALUES (?, ?)", [media, bytes]);
  return media;
}
export const platformOrg = async (d: Db) =>
  (
    await d.rows<{ id: string }>(
      "SELECT id FROM organisations WHERE kind = 'platform' ORDER BY created_at LIMIT 1",
    )
  )[0]?.id ?? fail("Platform organisation missing.");

export async function uploadExportDocument(
  user: User,
  importId: string,
  kind: string,
  reference: string,
  base64: string,
) {
  requireOpsUser(user, "ops.shipments");
  if (!DOC_KINDS.includes(kind)) fail("Choose the document type.");
  await tx(async (d) => {
    const [imp] = await d.rows<{ id: string }>("SELECT id FROM import_shipments WHERE id = ?", [
      importId,
    ]);
    if (!imp) fail("Shipment not found.");
    const media = await storePrivate(d, await platformOrg(d), Buffer.from(base64, "base64"));
    await d.exec(
      "INSERT INTO import_documents (id, import_id, media_id, kind, reference) VALUES (?,?,?,?,?)",
      [randomUUID(), importId, media, kind, txt(reference, "Reference", 100, false) || null],
    );
    await audit(d, user.id, null, "ops.export-document", "import_shipment", importId, "success", {
      kind,
    });
  });
}

export async function exportShipments(user: User) {
  requireOpsUser(user, "ops.shipments", "ops.receiving", "ops.expenses", "ops.manage");
  const imports = await db().rows<{
    id: string;
    reference: string;
    status: string;
    tracking_ref: string | null;
    transport_mode: string | null;
    deadline: string | null;
    planned: string | null;
    dispatched: string | null;
    eta: string | null;
    forwarder: string | null;
    cartons: number | null;
    gross_weight_g: number | null;
    packing_note: string | null;
    origin: string;
    cycle_label: string | null;
    collection_location_id: string | null;
    instructions: string | null;
  }>(
    `SELECT id, reference, status, tracking_ref, transport_mode, DATE_FORMAT(collection_deadline, '%Y-%m-%d') AS deadline,
            DATE_FORMAT(planned_dispatch, '%Y-%m-%d') AS planned, DATE_FORMAT(departure_at, '%Y-%m-%d') AS dispatched,
            DATE_FORMAT(eta, '%Y-%m-%d') AS eta, forwarder, cartons, gross_weight_g, packing_note, origin,
            cycle_label, collection_location_id, instructions
       FROM import_shipments WHERE origin = 'sri-lanka-operations' OR status = 'draft' ORDER BY created_at DESC LIMIT 50`,
  );
  const lines = await db().rows<{
    import_id: string;
    artisan: string;
    title: string;
    declared_quantity: number;
    weight_g: number | null;
  }>(
    `SELECT l.import_id, o.name AS artisan, t.title, l.declared_quantity, l.weight_g FROM import_shipment_lines l
       JOIN organisations o ON o.id = l.artisan_id JOIN variants v ON v.id = l.variant_id
       JOIN product_translations t ON t.product_id = v.product_id AND t.locale = 'en'`,
  );
  const docs = await db().rows<{
    import_id: string;
    kind: string;
    reference: string | null;
    media_id: string;
  }>("SELECT import_id, kind, reference, media_id FROM import_documents");
  return imports.map((i) => ({
    ...i,
    cartons: i.cartons === null ? null : Number(i.cartons),
    gross_weight_g: i.gross_weight_g === null ? null : Number(i.gross_weight_g),
    lines: lines
      .filter((l) => l.import_id === i.id)
      .map((l) => ({
        artisan: l.artisan,
        title: l.title,
        quantity: Number(l.declared_quantity),
        weightG: l.weight_g === null ? null : Number(l.weight_g),
      })),
    documents: docs
      .filter((x) => x.import_id === i.id)
      .map((x) => ({ kind: x.kind, reference: x.reference, mediaId: x.media_id })),
  }));
}

// ---------------------------------------------------------------- local expenses (approve once, post once)
const EXPENSE_CATEGORIES = [
  "Domestic transport",
  "Collection centre",
  "Packaging",
  "Local handling",
  "Approved travel",
  "Freight-related",
  "Other approved",
];
const SHIPMENT_KIND: Record<string, string> = {
  Packaging: "packaging",
  "Local handling": "handling",
  "Freight-related": "freight",
  "Domestic transport": "other",
  "Collection centre": "other",
  "Approved travel": "other",
  "Other approved": "other",
};

export async function addOpsExpense(
  user: User,
  input: {
    category: string;
    description: string;
    amountMinor: number;
    currency: string;
    date: string;
    receipt: string;
    importId: string;
    receiptBase64: string;
  },
) {
  requireOpsUser(user, "ops.expenses");
  if (!EXPENSE_CATEGORIES.includes(input.category)) fail("Choose a category.");
  if (!["LKR", "GBP"].includes(input.currency)) fail("Choose LKR or GBP.");
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) fail("Enter the amount.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) fail("Enter the date.");
  const id = randomUUID();
  await tx(async (d) => {
    let fxId: string | null = null,
      gbp: number | null = input.currency === "GBP" ? input.amountMinor : null;
    if (input.currency === "LKR") {
      const [fx] = await d.rows<{ id: string; rate: string }>(
        "SELECT id, rate FROM fx_rate_snapshots WHERE source_currency = 'LKR' AND target_currency = 'GBP' AND effective_at <= ? ORDER BY effective_at DESC LIMIT 1",
        [`${input.date} 23:59:59`],
      );
      if (fx) {
        fxId = fx.id;
        gbp = Math.round(input.amountMinor * Number(fx.rate));
      }
    }
    if (input.importId) {
      const [imp] = await d.rows<{ id: string }>("SELECT id FROM import_shipments WHERE id = ?", [
        input.importId,
      ]);
      if (!imp) fail("Shipment not found.");
    }
    const receiptMedia = input.receiptBase64
      ? await storePrivate(d, await platformOrg(d), Buffer.from(input.receiptBase64, "base64"))
      : null;
    await d.exec(
      `INSERT INTO ops_expenses (id, category, description, amount_minor, currency, gbp_minor, fx_rate_id, incurred_on, receipt_ref, receipt_media_id, import_id, recorded_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        input.category,
        txt(input.description, "Description", 300),
        input.amountMinor,
        input.currency,
        gbp,
        fxId,
        input.date,
        txt(input.receipt, "Receipt reference", 120, false) || null,
        receiptMedia,
        input.importId || null,
        user.id,
      ],
    );
    await audit(d, user.id, null, "ops.expense-recorded", "ops_expense", id, "success");
  });
}

/**
 * Approval by someone other than the recorder: the UK owner or finance, or the Head of Operations when the owner
 * has delegated it. On approval the expense is posted exactly once: to the linked shipment's open landed-cost
 * version, or otherwise to business expenses in GBP.
 */
export async function decideOpsExpense(user: User, id: string, approve: boolean, note: string) {
  const settings = await getSettings();
  const allowed =
    can(user, "finance") ||
    (user.role === "sl_head" && settings["ops.delegate.expenseApproval"] === "true");
  if (!allowed) fail("Expense approval belongs to the UK team unless it has been delegated.");
  const [e] = await db().rows<{
    category: string;
    description: string;
    amount_minor: number;
    currency: string;
    gbp_minor: number | null;
    incurred_on: string;
    import_id: string | null;
    status: string;
    recorded_by: string;
    receipt_ref: string | null;
  }>(
    "SELECT category, description, amount_minor, currency, gbp_minor, DATE_FORMAT(incurred_on, '%Y-%m-%d') AS incurred_on, import_id, status, recorded_by, receipt_ref FROM ops_expenses WHERE id = ?",
    [id],
  );
  if (!e || e.status !== "submitted") fail("This expense is no longer waiting for approval.");
  if (e!.recorded_by === user.id)
    fail("Someone other than the person who recorded it must approve this expense.");
  if (!approve) {
    await tx(async (d) => {
      await d.exec(
        "UPDATE ops_expenses SET status = 'rejected', approved_by = ?, approved_at = UTC_TIMESTAMP(6), decision_note = ? WHERE id = ? AND status = 'submitted'",
        [user.id, txt(note, "Note", 300, false) || null, id],
      );
      await audit(d, user.id, null, "ops.expense-rejected", "ops_expense", id, "success");
    });
    return;
  }
  const postedTo: "shipment" | "finance" = e!.import_id ? "shipment" : "finance";
  const postedRef = randomUUID();
  let versionId: string | null = null;
  if (postedTo === "shipment") {
    const [v] = await db().rows<{ id: string }>(
      "SELECT id FROM import_cost_versions WHERE import_id = ? AND status <> 'approved' ORDER BY version_no DESC LIMIT 1",
      [e!.import_id],
    );
    if (!v)
      fail(
        "Open a landed-cost version for that shipment first (UK Imports & stock), or remove the shipment link.",
      );
    versionId = v!.id;
  } else if (e!.gbp_minor === null)
    fail("Add an LKR exchange rate for that date (UK Imports & stock) before approving.");
  // 1. Claim the expense atomically: a second approval can never post it again.
  await tx(async (d) => {
    const r = await d.exec(
      "UPDATE ops_expenses SET status = 'approved', approved_by = ?, approved_at = UTC_TIMESTAMP(6), decision_note = ?, posted_to = ?, posted_ref = ? WHERE id = ? AND status = 'submitted' AND posted_ref IS NULL",
      [user.id, txt(note, "Note", 300, false) || null, postedTo, postedRef, id],
    );
    if (r.affectedRows !== 1) fail("This expense was already decided.");
    if (postedTo === "finance")
      await d.exec(
        "INSERT INTO business_expenses (id, category, description, currency, amount_minor, incurred_on, recorded_by) VALUES (?, 'Sri Lanka operations', ?, 'GBP', ?, ?, ?)",
        [
          postedRef,
          `${e!.category}: ${e!.description} (OPS-${id.slice(0, 8)}, ${e!.currency} ${(Number(e!.amount_minor) / 100).toFixed(2)})`.slice(
            0,
            500,
          ),
          Number(e!.gbp_minor),
          e!.incurred_on,
          user.id,
        ],
      );
    await audit(d, user.id, null, "ops.expense-approved", "ops_expense", id, "success", {
      postedTo,
    });
  });
  // 2. Shipment costs: post into the open landed-cost version; undo the claim if that fails.
  if (postedTo === "shipment") {
    try {
      const { addExpense } = await import("./operations");
      // The approval above is the authority; posting itself only needs the landed-cost permission.
      const poster: User = { ...user, permissions: [...(user.permissions ?? []), "costs"] };
      await addExpense(poster, e!.import_id!, versionId!, {
        kind: SHIPMENT_KIND[e!.category] ?? "other",
        currency: e!.currency,
        amountMinor: Number(e!.amount_minor),
        recoverableMinor: 0,
        method: "quantity",
        evidenceRef: `OPS-${id.slice(0, 8)}${e!.receipt_ref ? ` ${e!.receipt_ref}` : ""}`.slice(
          0,
          100,
        ),
      });
    } catch (err) {
      await db().exec(
        "UPDATE ops_expenses SET status = 'submitted', approved_by = NULL, approved_at = NULL, posted_to = NULL, posted_ref = NULL WHERE id = ? AND posted_ref = ?",
        [id, postedRef],
      );
      throw err;
    }
  }
}

export async function listOpsExpenses(user: User) {
  requireOpsUser(user, "ops.expenses", "ops.manage");
  const rows = await db().rows<{
    id: string;
    category: string;
    description: string;
    amount_minor: number;
    currency: string;
    gbp_minor: number | null;
    incurred_on: string;
    status: string;
    posted_to: string | null;
    recorded_by: string;
    recorder: string | null;
    reference: string | null;
    receipt_media_id: string | null;
  }>(
    `SELECT e.id, e.category, e.description, e.amount_minor, e.currency, e.gbp_minor, DATE_FORMAT(e.incurred_on, '%Y-%m-%d') AS incurred_on,
            e.status, e.posted_to, e.recorded_by, a.email AS recorder, i.reference, e.receipt_media_id
       FROM ops_expenses e JOIN accounts a ON a.id = e.recorded_by LEFT JOIN import_shipments i ON i.id = e.import_id
      ORDER BY e.incurred_on DESC, e.created_at DESC LIMIT 200`,
  );
  return rows.map((r) => ({
    ...r,
    amount_minor: Number(r.amount_minor),
    gbp_minor: r.gbp_minor === null ? null : Number(r.gbp_minor),
    mine: r.recorded_by === user.id,
  }));
}

// ---------------------------------------------------------------- partner remuneration (UK owner only)
const REMUNERATION_KINDS = [
  "management-fee",
  "shipment-coordination",
  "approved-expense-reimbursement",
  "other",
];
export async function recordRemuneration(
  user: User,
  input: {
    kind: string;
    description: string;
    amountMinor: number;
    currency: string;
    period: string;
    importId: string;
  },
) {
  if (user.role !== "owner") fail("Only the owner can record partner remuneration.");
  if (!REMUNERATION_KINDS.includes(input.kind)) fail("Choose the type.");
  if (!["GBP", "LKR"].includes(input.currency)) fail("Choose GBP or LKR.");
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) fail("Enter the amount.");
  const id = randomUUID();
  await tx(async (d) => {
    await d.exec(
      "INSERT INTO partner_remuneration (id, kind, description, amount_minor, currency, period_label, import_id, recorded_by) VALUES (?,?,?,?,?,?,?,?)",
      [
        id,
        input.kind,
        txt(input.description, "Description", 300),
        input.amountMinor,
        input.currency,
        txt(input.period, "Period", 40, false) || null,
        input.importId || null,
        user.id,
      ],
    );
    await audit(
      d,
      user.id,
      null,
      "partner.remuneration-recorded",
      "partner_remuneration",
      id,
      "success",
    );
  });
}
/**
 * Records a paid partner fee in the business expenses (profit and loss), once. Expense reimbursements are
 * skipped: the underlying Sri Lanka expenses were already recorded when they were approved.
 */
export async function postPartnerFeeExpense(d: Db, remunerationId: string, userId: string) {
  const [r] = await d.rows<{
    kind: string;
    description: string;
    amount_minor: string;
    currency: string;
  }>("SELECT kind, description, amount_minor, currency FROM partner_remuneration WHERE id = ?", [
    remunerationId,
  ]);
  if (!r || r.kind === "approved-expense-reimbursement" || r.currency !== "GBP") return;
  const tag = `[partner-fee ${remunerationId}]`;
  const [done] = await d.rows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM business_expenses WHERE description LIKE ?",
    [`%${tag}`],
  );
  if (Number(done?.n)) return;
  await d.exec(
    "INSERT INTO business_expenses (id, category, description, currency, amount_minor, incurred_on, recorded_by) VALUES (?, 'Sri Lanka partner fees', ?, 'GBP', ?, UTC_DATE(), ?)",
    [
      randomUUID(),
      `${r.kind.replace(/-/g, " ")}: ${r.description}`.slice(0, 450) + ` ${tag}`,
      Number(r.amount_minor),
      userId,
    ],
  );
}

export async function progressRemuneration(
  user: User,
  id: string,
  action: "approve" | "paid",
  reference: string,
) {
  if (user.role !== "owner") fail("Only the owner can approve or record partner payments.");
  await tx(async (d) => {
    const r =
      action === "approve"
        ? await d.exec(
            "UPDATE partner_remuneration SET status = 'approved', approved_by = ?, approved_at = UTC_TIMESTAMP(6) WHERE id = ? AND status = 'recorded'",
            [user.id, id],
          )
        : await d.exec(
            "UPDATE partner_remuneration SET status = 'paid', payment_ref = ?, paid_at = UTC_TIMESTAMP(6) WHERE id = ? AND status = 'approved'",
            [txt(reference, "Payment reference", 120), id],
          );
    if (r.affectedRows !== 1) fail("That entry cannot move to this step.");
    if (action === "paid") await postPartnerFeeExpense(d, id, user.id);
    await audit(
      d,
      user.id,
      null,
      `partner.remuneration-${action}`,
      "partner_remuneration",
      id,
      "success",
    );
  });
}
export async function listRemuneration(user: User) {
  if (!["owner", "sl_head"].includes(user.role)) fail("You do not have permission to view this.");
  const rows = await db().rows<{
    id: string;
    kind: string;
    description: string;
    amount_minor: number;
    currency: string;
    period_label: string | null;
    status: string;
    payment_ref: string | null;
    created_at: Date;
  }>(
    "SELECT id, kind, description, amount_minor, currency, period_label, status, payment_ref, created_at FROM partner_remuneration ORDER BY created_at DESC LIMIT 200",
  );
  return rows.map((r) => ({
    ...r,
    amount_minor: Number(r.amount_minor),
    created_at: new Date(r.created_at).toISOString(),
  }));
}

// ---------------------------------------------------------------- dashboard
export async function operationsDashboard(user: User) {
  requireOpsUser(user);
  const settings = await getSettings();
  const n = async (sql: string, p: Param[] = []) =>
    Number((await db().rows<{ n: number }>(sql, p))[0]?.n ?? 0);
  const real = "o.kind = 'artisan' AND o.mode = 'verified'";
  const counts = {
    artisans: await n(`SELECT COUNT(*) AS n FROM organisations o WHERE ${real}`),
    pendingVerification: await n(
      "SELECT COUNT(*) AS n FROM artisan_identities WHERE identity_status = 'unverified'",
    ),
    awaitingActivation: await n(
      "SELECT COUNT(*) AS n FROM artisan_identities ai JOIN accounts a ON a.id = ai.account_id WHERE a.password_hash IS NULL AND ai.identity_status = 'verified'",
    ),
    approvedArtisans: await n(
      `SELECT COUNT(*) AS n FROM organisations o WHERE ${real} AND o.status = 'approved'`,
    ),
    applicationsWaiting: await n(
      `SELECT COUNT(*) AS n FROM supplier_applications sa JOIN organisations o ON o.id = sa.artisan_id WHERE ${real} AND sa.status IN ('submitted','under-review')`,
    ),
    pendingProducts: await n(
      `SELECT COUNT(*) AS n FROM products p JOIN organisations o ON o.id = p.artisan_id WHERE ${real} AND p.status = 'submitted'`,
    ),
    approvedProducts: await n(
      `SELECT COUNT(*) AS n FROM products p JOIN organisations o ON o.id = p.artisan_id WHERE ${real} AND p.status IN ('approved','published')`,
    ),
    localStock: (await localStock()).reduce((t, r) => t + Number(r.ready), 0),
    awaitingInspection: await n(
      "SELECT COUNT(*) AS n FROM goods_collection_lines WHERE passed_qty IS NULL",
    ),
    currentShipments: await n(
      "SELECT COUNT(*) AS n FROM import_shipments WHERE status IN ('draft','dispatched','in-transit')",
    ),
    plannedShipments: await n(
      "SELECT COUNT(*) AS n FROM import_shipments WHERE origin = 'sri-lanka-operations' AND status = 'draft'",
    ),
    inTransit: await n(
      "SELECT COUNT(*) AS n FROM import_shipments WHERE origin = 'sri-lanka-operations' AND status IN ('dispatched','in-transit','customs')",
    ),
    recoveriesWaiting: await n(
      "SELECT COUNT(*) AS n FROM assisted_recoveries WHERE status = 'pending'",
    ),
    expensesWaiting: await n("SELECT COUNT(*) AS n FROM ops_expenses WHERE status = 'submitted'"),
    expensesThisMonthLkrMinor: await n(
      "SELECT COALESCE(SUM(amount_minor),0) AS n FROM ops_expenses WHERE currency = 'LKR' AND status <> 'rejected' AND incurred_on >= DATE_FORMAT(UTC_DATE(), '%Y-%m-01')",
    ),
    expensesThisMonthGbpMinor: await n(
      "SELECT COALESCE(SUM(gbp_minor),0) AS n FROM ops_expenses WHERE status <> 'rejected' AND incurred_on >= DATE_FORMAT(UTC_DATE(), '%Y-%m-01')",
    ),
  };
  const deadlines = await db().rows<{
    id: string;
    reference: string;
    deadline: string;
    planned: string | null;
    mode: string | null;
  }>(
    `SELECT id, reference, DATE_FORMAT(collection_deadline, '%Y-%m-%d') AS deadline, DATE_FORMAT(planned_dispatch, '%Y-%m-%d') AS planned, transport_mode AS mode
       FROM import_shipments WHERE status = 'draft' AND collection_deadline IS NOT NULL ORDER BY collection_deadline LIMIT 12`,
  );
  const receipts = await db().rows<{
    collection_id: string;
    line_id: string;
    label_code: string;
    collected_on: string;
    artisan: string;
    location: string;
    title: string;
    expected_qty: number;
    quantity: number;
    damaged_qty: number;
    passed: number | null;
    failed: number | null;
    shipped: number;
  }>(
    `SELECT gc.id AS collection_id, gl.id AS line_id, gl.label_code, DATE_FORMAT(gc.collected_on, '%Y-%m-%d') AS collected_on, o.name AS artisan,
            l.name AS location, t.title, gl.expected_qty, gl.quantity, gl.damaged_qty, gl.passed_qty AS passed, gl.failed_qty AS failed, gl.shipped_qty AS shipped
       FROM goods_collection_lines gl JOIN goods_collections gc ON gc.id = gl.collection_id JOIN organisations o ON o.id = gc.artisan_id
       JOIN locations l ON l.id = gc.location_id JOIN variants v ON v.id = gl.variant_id
       JOIN product_translations t ON t.product_id = v.product_id AND t.locale = 'en'
      ORDER BY gc.collected_on DESC, gc.created_at DESC LIMIT 150`,
  );
  const tasks: string[] = [];
  if (counts.pendingVerification)
    tasks.push(`${counts.pendingVerification} artisan(s) waiting for identity verification`);
  if (counts.awaitingActivation)
    tasks.push(`${counts.awaitingActivation} verified artisan(s) still need an activation code`);
  if (counts.awaitingInspection)
    tasks.push(`${counts.awaitingInspection} received item line(s) waiting for inspection`);
  if (counts.recoveriesWaiting)
    tasks.push(`${counts.recoveriesWaiting} account recovery request(s) waiting for approval`);
  if (counts.expensesWaiting)
    tasks.push(`${counts.expensesWaiting} expense(s) waiting for approval`);
  for (const dl of deadlines)
    if (new Date(dl.deadline).getTime() - Date.now() < 7 * 86_400_000)
      tasks.push(`Collection deadline for ${dl.reference}: ${dl.deadline}`);
  return {
    role: user.role,
    permissions: OPS_PERMISSIONS.filter((p) => can(user, p)),
    delegation: {
      supplierApproval: settings["ops.delegate.supplierApproval"] === "true",
      expenseApproval: settings["ops.delegate.expenseApproval"] === "true",
    },
    counts,
    tasks,
    deadlines,
    receipts: receipts.map((r) => ({
      ...r,
      expected_qty: Number(r.expected_qty),
      quantity: Number(r.quantity),
      damaged_qty: Number(r.damaged_qty),
      shipped: Number(r.shipped),
      passed: r.passed === null ? null : Number(r.passed),
      failed: r.failed === null ? null : Number(r.failed),
    })),
    localStock: (await localStock()).map((r) => ({
      artisanId: r.artisan_id,
      artisan: r.artisan,
      productId: r.product_id,
      title: r.title,
      ready: Number(r.ready),
    })),
    locations: await db().rows<{
      id: string;
      code: string;
      name: string;
      address: string | null;
      active: number;
      contact_name: string | null;
      opening_hours: string | null;
      instructions: string | null;
    }>(
      "SELECT id, code, name, address, active, contact_name, opening_hours, instructions FROM locations WHERE country = 'LK' ORDER BY name",
    ),
    approvedArtisans: await db().rows<{ id: string; name: string }>(
      `SELECT o.id, o.name FROM organisations o WHERE ${real} AND o.status = 'approved' ORDER BY o.name`,
    ),
    artisanProducts: await db().rows<{ artisan_id: string; id: string; title: string }>(
      `SELECT p.artisan_id, p.id, t.title FROM products p JOIN product_translations t ON t.product_id = p.id AND t.locale = 'en'
         JOIN organisations o ON o.id = p.artisan_id WHERE ${real} AND p.status IN ('approved','published') ORDER BY t.title`,
    ),
    collections: await db().rows<{ slug: string; title: string }>(
      "SELECT c.slug, t.title FROM collections c JOIN collection_translations t ON t.collection_id = c.id AND t.locale = 'en' ORDER BY c.sort_order",
    ),
    recoveries: await pendingRecoveries(user),
  };
}

export { PROVINCES, EXPENSE_CATEGORIES, DOC_KINDS, REMUNERATION_KINDS };

// ---------------------------------------------------------------- stock lifecycle (read-only view)
export const LIFECYCLE_STAGES = [
  ["atArtisan", "At artisan premises (declared, not yet delivered)"],
  ["awaitingLocalInspection", "Received in Sri Lanka, awaiting inspection"],
  ["approvedForExport", "Approved for export (Sri Lanka stock)"],
  ["allocated", "Allocated to a shipment"],
  ["dispatched", "Dispatched from Sri Lanka"],
  ["inTransit", "In international transit / customs"],
  ["ukInspection", "Received in the UK, awaiting inspection"],
  ["available", "Available UK stock"],
  ["reserved", "Reserved for customer orders"],
  ["picked", "Picked and packed"],
  ["sold", "Sold or dispatched to customers"],
  ["adjusted", "Returned, damaged, rejected, missing or withdrawn"],
] as const;
export type LifecycleRow = {
  productId: string;
  title: string;
  artisanId: string;
  artisan: string;
} & Record<(typeof LIFECYCLE_STAGES)[number][0], number>;

/**
 * Every stage is read from the record that already owns it (submissions, collection lines, import
 * lines, UK lot balances), so there is no second stock balance to drift. Only UK "available" is sellable.
 */
export async function stockLifecycle(artisanId: string | null): Promise<LifecycleRow[]> {
  const rows = await db().rows<Record<string, string | number | null>>(
    `SELECT p.id AS productId, t.title, p.artisan_id AS artisanId, o.name AS artisan,
       GREATEST(0, COALESCE((SELECT s.declared_quantity FROM supplier_product_submissions s WHERE s.product_id = p.id AND s.status = 'approved' ORDER BY s.revision DESC LIMIT 1), 0)
         - COALESCE((SELECT SUM(gl.quantity) FROM goods_collection_lines gl JOIN variants v ON v.id = gl.variant_id WHERE v.product_id = p.id), 0)
         - COALESCE((SELECT SUM(il.declared_quantity) FROM import_shipment_lines il JOIN import_shipments i ON i.id = il.import_id JOIN variants v ON v.id = il.variant_id WHERE v.product_id = p.id AND i.origin = 'uk'), 0)) AS atArtisan,
       COALESCE((SELECT SUM(gl.quantity - gl.damaged_qty) FROM goods_collection_lines gl JOIN variants v ON v.id = gl.variant_id WHERE v.product_id = p.id AND gl.passed_qty IS NULL), 0) AS awaitingLocalInspection,
       COALESCE((SELECT SUM(gl.passed_qty - gl.shipped_qty) FROM goods_collection_lines gl JOIN variants v ON v.id = gl.variant_id WHERE v.product_id = p.id AND gl.passed_qty IS NOT NULL), 0) AS approvedForExport,
       COALESCE((SELECT SUM(il.declared_quantity) FROM import_shipment_lines il JOIN import_shipments i ON i.id = il.import_id JOIN variants v ON v.id = il.variant_id WHERE v.product_id = p.id AND i.status = 'draft'), 0) AS allocated,
       COALESCE((SELECT SUM(il.declared_quantity) FROM import_shipment_lines il JOIN import_shipments i ON i.id = il.import_id JOIN variants v ON v.id = il.variant_id WHERE v.product_id = p.id AND i.status = 'dispatched'), 0) AS dispatched,
       COALESCE((SELECT SUM(il.declared_quantity) FROM import_shipment_lines il JOIN import_shipments i ON i.id = il.import_id JOIN variants v ON v.id = il.variant_id WHERE v.product_id = p.id AND i.status IN ('in-transit','customs')), 0) AS inTransit,
       COALESCE(SUM(b.inspection_qty), 0) AS ukInspection, COALESCE(SUM(b.available_qty), 0) AS available,
       COALESCE(SUM(b.reserved_qty), 0) AS reserved, COALESCE(SUM(b.allocated_qty), 0) AS picked, COALESCE(SUM(b.sold_qty), 0) AS sold,
       COALESCE(SUM(b.damaged_qty + b.returned_qty + b.missing_qty + b.withdrawn_qty), 0)
         + COALESCE((SELECT SUM(gl.damaged_qty + COALESCE(gl.failed_qty, 0)) FROM goods_collection_lines gl JOIN variants v ON v.id = gl.variant_id WHERE v.product_id = p.id), 0) AS adjusted
     FROM products p JOIN product_translations t ON t.product_id = p.id AND t.locale = 'en'
     JOIN organisations o ON o.id = p.artisan_id
     LEFT JOIN variants v ON v.product_id = p.id LEFT JOIN inventory_lots l ON l.variant_id = v.id LEFT JOIN lot_balances b ON b.lot_id = l.id
     WHERE (? IS NULL OR p.artisan_id = ?) AND p.status IN ('approved','published','unpublished')
     GROUP BY p.id, t.title, p.artisan_id, o.name ORDER BY o.name, t.title LIMIT 500`,
    [artisanId, artisanId],
  );
  return rows.map((r) => {
    const out: Record<string, string | number> = {
      productId: String(r["productId"]),
      title: String(r["title"]),
      artisanId: String(r["artisanId"]),
      artisan: String(r["artisan"]),
    };
    for (const [k] of LIFECYCLE_STAGES) out[k] = Number(r[k] ?? 0);
    return out as LifecycleRow;
  });
}

export async function lifecycleForStaff(user: User) {
  if (!canAny(user, ["imports", "warehouse", "finance", "catalogue", ...OPS_PERMISSIONS]))
    fail("You do not have permission to view this.");
  return stockLifecycle(null);
}

/**
 * An existing email-based artisan adds their NIC so they can later sign in with it. Their supplier
 * records are untouched (same account and organisation); NIC sign-in starts once operations verify it.
 */
export async function addOwnNic(
  user: User,
  nicInput: string,
  dob: string,
  fullName: string,
  password: string,
) {
  if (user.role !== "supplier") fail("Please sign in with your supplier account.");
  const name = txt(fullName, "Full name", 180);
  const { verifyPassword } = await import("../../backend/auth");
  const [acc] = await db().rows<{ password_hash: string | null }>(
    "SELECT password_hash FROM accounts WHERE id = ?",
    [user.id],
  );
  await tx((d) => throttle(d, "nic-add:" + user.id, 5));
  if (!acc?.password_hash || !(await verifyPassword(password, acc.password_hash)))
    fail("Your current password is not correct.");
  await tx(async (d) => {
    const [has] = await d.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM artisan_identities WHERE account_id = ?",
      [user.id],
    );
    if (Number(has?.n))
      fail("Your account already has an NIC number. Contact House of Serendip to change it.");
    await attachSelfIdentity(d, user.id, user.organisationId, nicInput, dob, name);
    await audit(
      d,
      user.id,
      user.organisationId,
      "artisan.nic-added",
      "account",
      user.id,
      "success",
    );
  });
}
