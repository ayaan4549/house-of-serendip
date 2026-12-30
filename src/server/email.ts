// Transactional email through Resend. Sending never blocks or breaks the business action that
// triggered it: every attempt is recorded in email_outbox (sent / failed / skipped) for Super Admin.
// Resend sends only; info@houseofserendip.com on Hostinger keeps receiving replies.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { passwordHash } from "../../backend/auth";
import { audit, type User } from "./auth";
import { db, tx, type Db } from "./db";
import { getSettings, type Settings } from "./settings";
import {
  EMAIL_TEMPLATES,
  fill,
  toHtml,
  type EmailCategory,
  type TemplateKey,
} from "../modules/email/templates";

const RESEND_URL = "https://api.resend.com/emails";
/** Resend's free plan allows 100 emails a day; stay just under it. */
const DAILY_CAP = Number(process.env["HOS_EMAIL_DAILY_CAP"] ?? 95);
const PER_RECIPIENT_HOURLY = 5;

/**
 * On private staging, only send to addresses on HOS_EMAIL_ALLOWLIST (comma-separated full addresses
 * or "@domain" entries; default "@houseofserendip.com"), so test runs never reach real people.
 */
export function stagingRecipientAllowed(
  to: string,
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env["HOS_STAGING"] !== "1") return true;
  const list = (env["HOS_EMAIL_ALLOWLIST"] ?? "@houseofserendip.com")
    .split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  const addr = to.trim().toLowerCase();
  return list.some((entry) => (entry.startsWith("@") ? addr.endsWith(entry) : addr === entry));
}

const apiKey = () => (process.env["RESEND_API_KEY"] ?? "").trim().replace(/^["']|["']$/g, "");
export const emailKeyPresent = () => apiKey().startsWith("re_");

/** True when the owner has switched email on and the Resend key is set in Hostinger. */
export async function emailReady(s?: Settings): Promise<boolean> {
  const settings = s ?? (await getSettings());
  return settings["email.enabled"] === "true" && emailKeyPresent();
}

async function templateFor(key: TemplateKey): Promise<{ subject: string; body: string }> {
  const def = EMAIL_TEMPLATES[key];
  try {
    const [row] = await db().rows<{ subject: string; body: string }>(
      "SELECT subject, body FROM email_templates WHERE template_key = ?",
      [key],
    );
    if (row) return row;
  } catch {
    /* table missing: default */
  }
  return { subject: def.subject, body: def.body };
}

async function record(row: {
  category: EmailCategory;
  template: string;
  to: string;
  subject: string;
  status: "sent" | "failed" | "skipped";
  providerId?: string | null;
  error?: string | null;
  related?: { type: string; id: string } | null | undefined;
}): Promise<void> {
  try {
    await db().exec(
      `INSERT INTO email_outbox (id, category, template_key, recipient, subject, status, provider_id, error, related_type, related_id)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [
        randomUUID(),
        row.category,
        row.template,
        row.to.slice(0, 254),
        row.subject.slice(0, 300),
        row.status,
        row.providerId ?? null,
        row.error?.slice(0, 500) ?? null,
        row.related?.type ?? null,
        row.related?.id ?? null,
      ],
    );
  } catch (e) {
    console.error("[hos] email history not recorded:", (e as Error).message);
  }
}

/** Sends one templated email. Never throws. */
export async function sendEmail(
  template: TemplateKey,
  to: string,
  vars: Record<string, string>,
  related?: { type: string; id: string },
): Promise<void> {
  const def = EMAIL_TEMPLATES[template];
  let subject: string = def.subject;
  try {
    const settings = await getSettings();
    const t = await templateFor(template);
    subject = fill(t.subject, vars).replace(/\s+/g, " ");
    const text = fill(t.body, vars);
    const base = { category: def.category, template, to, subject, related };
    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to))
      return record({ ...base, status: "skipped", error: "No valid recipient address." });
    if (!stagingRecipientAllowed(to))
      return record({
        ...base,
        status: "skipped",
        error:
          "Staging: recipient is not on HOS_EMAIL_ALLOWLIST (no emails to real customers or suppliers).",
      });
    if (settings["email.enabled"] !== "true")
      return record({
        ...base,
        status: "skipped",
        error: "Email sending is switched off in Super Admin.",
      });
    if (!emailKeyPresent())
      return record({
        ...base,
        status: "skipped",
        error: "RESEND_API_KEY is not set in Hostinger.",
      });
    const [today] = await db().rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM email_outbox WHERE status = 'sent' AND created_at >= UTC_DATE()",
    );
    if (Number(today?.n) >= DAILY_CAP)
      return record({
        ...base,
        status: "skipped",
        error: `Daily limit of ${DAILY_CAP} emails reached.`,
      });
    const [recent] = await db().rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM email_outbox WHERE recipient = ? AND template_key = ? AND created_at > DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 1 HOUR)",
      [to, template],
    );
    if (Number(recent?.n) >= PER_RECIPIENT_HOURLY)
      return record({
        ...base,
        status: "skipped",
        error: "Too many of these emails to this address in the last hour.",
      });

    const name = settings[`email.name.${def.category}` as keyof Settings];
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey()}`,
        "Content-Type": "application/json",
        "Idempotency-Key": randomUUID(),
      },
      body: JSON.stringify({
        from: `${name} <${settings["email.from"]}>`,
        to: [to],
        reply_to: settings["email.replyTo"],
        subject,
        text,
        html: toHtml(text, settings["site.url"]),
        tags: [{ name: "category", value: def.category }],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
      name?: string;
    };
    if (res.ok && body.id) return record({ ...base, status: "sent", providerId: body.id });
    return record({
      ...base,
      status: "failed",
      error: `Resend ${res.status}: ${body.message ?? body.name ?? "unknown error"}`,
    });
  } catch (e) {
    return record({
      category: def.category,
      template,
      to,
      subject,
      status: "failed",
      error: (e as Error).message,
      related,
    });
  }
}

/** Staff notification to the admin address in settings. */
export async function notifyAdmin(
  template: TemplateKey,
  vars: Record<string, string>,
  related?: { type: string; id: string },
) {
  const s = await getSettings();
  await sendEmail(template, s["email.adminTo"], vars, related);
}

// ---------------- verification and password reset ----------------
const sha = (v: string) => createHash("sha256").update(v).digest();
const token = () => randomBytes(32).toString("base64url");

/** Emails a link to confirm the address. Skips silently if already verified. */
export async function sendVerification(accountId: string): Promise<void> {
  const [a] = await db().rows<{ email: string; verified: Date | null; name: string | null }>(
    `SELECT a.email, a.email_verified_at AS verified,
            (SELECT o.name FROM memberships m JOIN organisations o ON o.id = m.organisation_id WHERE m.account_id = a.id LIMIT 1) AS name
       FROM accounts a WHERE a.id = ?`,
    [accountId],
  );
  if (!a || a.verified) return;
  const t = token();
  await db().exec(
    "INSERT INTO auth_challenges (token_hash, account_id, purpose, expires_at) VALUES (?,?, 'verify-email', DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 48 HOUR))",
    [sha(t), accountId],
  );
  const site = (await getSettings())["site.url"];
  await sendEmail(
    "account.verify",
    a.email,
    { name: a.name ?? "there", link: `${site}/verify?token=${t}` },
    {
      type: "account",
      id: accountId,
    },
  );
}

export async function confirmEmail(raw: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(raw)) throw new Error("This confirmation link is not valid.");
  await tx(async (d) => {
    const [c] = await d.rows<{ account_id: string }>(
      "SELECT account_id FROM auth_challenges WHERE token_hash = ? AND purpose = 'verify-email' AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(6) FOR UPDATE",
      [sha(raw)],
    );
    if (!c)
      throw new Error(
        "This confirmation link has expired or was already used. Sign in to request a new one.",
      );
    await d.exec("UPDATE auth_challenges SET used_at = UTC_TIMESTAMP(6) WHERE token_hash = ?", [
      sha(raw),
    ]);
    await d.exec(
      "UPDATE accounts SET email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP(6)) WHERE id = ?",
      [c.account_id],
    );
    await audit(
      d,
      c.account_id,
      null,
      "account.email-verified",
      "account",
      c.account_id,
      "success",
    );
  });
}

/** Blocks ordering and supplier applications until the email is confirmed, once email is switched on. */
export async function requireVerifiedEmail(d: Db, accountId: string): Promise<void> {
  if (!(await emailReady())) return;
  const [a] = await d.rows<{ v: Date | null; email: string | null }>(
    "SELECT email_verified_at AS v, email FROM accounts WHERE id = ?",
    [accountId],
  );
  // Artisans registered without email have no address to confirm; their identity is checked in person.
  if (a && a.email === null) return;
  if (!a?.v)
    throw new Error(
      "Please confirm your email address first. We sent you a link; you can request a new one from your account page.",
    );
}

export async function isEmailVerified(accountId: string): Promise<boolean> {
  const [a] = await db().rows<{ v: Date | null; email: string | null }>(
    "SELECT email_verified_at AS v, email FROM accounts WHERE id = ?",
    [accountId],
  );
  return !!a?.v || (!!a && a.email === null);
}

/** Always behaves the same whether or not the address has an account. */
export async function requestPasswordReset(emailInput: string): Promise<void> {
  const email = emailInput.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return;
  const [a] = await db().rows<{ id: string }>(
    "SELECT id FROM accounts WHERE email = ? AND status = 'active' LIMIT 1",
    [email],
  );
  if (!a) return;
  const [recent] = await db().rows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM auth_challenges WHERE account_id = ? AND purpose = 'reset-password' AND created_at > DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 1 HOUR)",
    [a.id],
  );
  if (Number(recent?.n) >= 3) return;
  const t = token();
  await db().exec(
    "INSERT INTO auth_challenges (token_hash, account_id, purpose, expires_at) VALUES (?,?, 'reset-password', DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 1 HOUR))",
    [sha(t), a.id],
  );
  const site = (await getSettings())["site.url"];
  await sendEmail(
    "account.passwordReset",
    email,
    { link: `${site}/reset-password?token=${t}` },
    {
      type: "account",
      id: a.id,
    },
  );
}

export async function resetPassword(raw: string, password: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(raw)) throw new Error("This reset link is not valid.");
  if (password.length < 12 || password.length > 200)
    throw new Error("Choose a password of at least 12 characters.");
  const hash = await passwordHash(password);
  const email = await tx(async (d) => {
    const [c] = await d.rows<{ account_id: string; email: string }>(
      `SELECT c.account_id, a.email FROM auth_challenges c JOIN accounts a ON a.id = c.account_id
        WHERE c.token_hash = ? AND c.purpose = 'reset-password' AND c.used_at IS NULL AND c.expires_at > UTC_TIMESTAMP(6) AND a.status = 'active' FOR UPDATE`,
      [sha(raw)],
    );
    if (!c)
      throw new Error("This reset link has expired or was already used. Please request a new one.");
    await d.exec(
      "UPDATE auth_challenges SET used_at = UTC_TIMESTAMP(6) WHERE account_id = ? AND purpose = 'reset-password' AND used_at IS NULL",
      [c.account_id],
    );
    // A reset link proves the address too.
    await d.exec(
      "UPDATE accounts SET password_hash = ?, auth_version = auth_version + 1, email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP(6)) WHERE id = ?",
      [hash, c.account_id],
    );
    await d.exec(
      "UPDATE sessions SET revoked_at = UTC_TIMESTAMP(6) WHERE account_id = ? AND revoked_at IS NULL",
      [c.account_id],
    );
    await audit(
      d,
      c.account_id,
      null,
      "account.password-reset",
      "account",
      c.account_id,
      "success",
    );
    return c.email;
  });
  await sendEmail("account.passwordChanged", email, {
    when: new Date().toLocaleString("en-GB", {
      timeZone: "Europe/London",
      dateStyle: "long",
      timeStyle: "short",
    }),
  });
}

// ---------------- Super Admin ----------------
export async function emailOverview() {
  const settings = await getSettings();
  const overrides = await db().rows<{
    template_key: string;
    subject: string;
    body: string;
    updated_at: Date;
  }>("SELECT template_key, subject, body, updated_at FROM email_templates");
  const byKey = new Map(overrides.map((o) => [o.template_key, o]));
  const history = await db().rows<{
    id: string;
    category: string;
    template_key: string;
    recipient: string;
    subject: string;
    status: string;
    error: string | null;
    created_at: Date;
  }>(
    "SELECT id, category, template_key, recipient, subject, status, error, created_at FROM email_outbox ORDER BY created_at DESC LIMIT 200",
  );
  const [today] = await db().rows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM email_outbox WHERE status = 'sent' AND created_at >= UTC_DATE()",
  );
  return {
    settings,
    keyPresent: emailKeyPresent(),
    sentToday: Number(today?.n ?? 0),
    dailyCap: DAILY_CAP,
    templates: (Object.keys(EMAIL_TEMPLATES) as TemplateKey[]).map((key) => {
      const def = EMAIL_TEMPLATES[key];
      const o = byKey.get(key);
      return {
        key,
        label: def.label,
        category: def.category,
        placeholders: [...def.placeholders] as string[],
        subject: o?.subject ?? def.subject,
        body: o?.body ?? def.body,
        customised: !!o,
      };
    }),
    history: history.map((h) => ({ ...h, created_at: h.created_at.toISOString() })),
  };
}

export async function saveTemplate(
  user: User,
  key: string,
  subject: string,
  body: string,
  reset: boolean,
) {
  if (user.role !== "owner") throw new Error("Only the owner can change email templates.");
  if (!(key in EMAIL_TEMPLATES)) throw new Error("Unknown template.");
  await tx(async (d) => {
    if (reset) await d.exec("DELETE FROM email_templates WHERE template_key = ?", [key]);
    else {
      const s = subject.trim(),
        b = body.replace(/\r\n/g, "\n").trim();
      if (!s || s.length > 200) throw new Error("Enter a subject of up to 200 characters.");
      if (!b || b.length > 20000) throw new Error("Enter the email text.");
      await d.exec(
        "INSERT INTO email_templates (template_key, subject, body, updated_by) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE subject = VALUES(subject), body = VALUES(body), updated_by = VALUES(updated_by), updated_at = UTC_TIMESTAMP(6)",
        [key, s, b, user.id],
      );
    }
    await audit(
      d,
      user.id,
      user.organisationId,
      reset ? "email.template-reset" : "email.template-save",
      "email_template",
      null,
      "success",
      { key },
    );
  });
}

/** Owner test message to check the Resend setup. */
export async function sendTestEmail(user: User): Promise<string> {
  if (user.role !== "owner") throw new Error("Only the owner can send a test email.");
  const s = await getSettings();
  await sendEmail("admin.supplierApplication", s["email.adminTo"], {
    subject: "Test email from Super Admin",
    name: `Sent by ${user.email}. If you can read this, Resend is working.`,
  });
  const [last] = await db().rows<{ status: string; error: string | null }>(
    "SELECT status, error FROM email_outbox ORDER BY created_at DESC LIMIT 1",
  );
  if (last?.status === "sent") return `Test email sent to ${s["email.adminTo"]}.`;
  throw new Error(`Test email not sent: ${last?.error ?? "unknown reason"}`);
}
