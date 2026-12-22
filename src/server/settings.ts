// Owner-managed settings (email senders, site address, reservation period). Stored in app_settings;
// anything not saved falls back to these defaults.
import { audit, type User } from "./auth";
import { db, tx } from "./db";
import { parseTariff } from "../lib/delivery";

export const SETTING_DEFAULTS = {
  "email.enabled": "false",
  "email.from": "info@houseofserendip.com",
  "email.replyTo": "info@houseofserendip.com",
  "email.adminTo": "info@houseofserendip.com",
  "email.name.orders": "House of Serendip Orders",
  "email.name.artisan": "House of Serendip Artisan Support",
  "email.name.accounts": "House of Serendip Accounts",
  "email.name.security": "House of Serendip Security",
  "email.name.admin": "House of Serendip Notifications",
  "site.url": "https://houseofserendip.com",
  "orders.reservationHours": "72",
  "ops.delegate.supplierApproval": "false",
  "ops.delegate.expenseApproval": "false",
  // Launch controls: each service also needs the policies published (see launch.ts).
  "launch.artisanRegistration": "false",
  "launch.customerRegistration": "false",
  "launch.wholesaleApplications": "false",
  "launch.retailOrdering": "false",
  "launch.wholesaleOrdering": "false",
  "launch.onlinePayments": "false",
  // Delivery and trade minimum: placeholders until the courier and trade terms are confirmed.
  "delivery.tariff": "[]",
  "wholesale.minimumMinor": "15000",
  "wholesale.minimumIncludesDelivery": "false",
  "wholesale.minimumIncludesVat": "false",
} as const;
export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = Record<SettingKey, string>;

/** Only addresses on the domain verified with Resend may be used as the sender. */
export const SENDING_DOMAIN = (
  process.env["HOS_EMAIL_DOMAIN"] ?? "houseofserendip.com"
).toLowerCase();

let cache: { at: number; value: Settings } | undefined;

export async function getSettings(): Promise<Settings> {
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  const value = { ...SETTING_DEFAULTS } as Settings;
  try {
    const rows = await db().rows<{ setting_key: string; value: string }>(
      "SELECT setting_key, value FROM app_settings",
    );
    for (const r of rows) if (r.setting_key in value) value[r.setting_key as SettingKey] = r.value;
  } catch {
    /* table not installed yet: defaults */
  }
  cache = { at: Date.now(), value };
  return value;
}

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

/** Validates one setting; returns the cleaned value or throws a plain-English error. */
export function cleanSetting(key: SettingKey, raw: string): string {
  const v = raw.trim();
  switch (key) {
    case "email.enabled":
    case "ops.delegate.supplierApproval":
    case "ops.delegate.expenseApproval":
    case "launch.artisanRegistration":
    case "launch.customerRegistration":
    case "launch.wholesaleApplications":
    case "launch.retailOrdering":
    case "launch.wholesaleOrdering":
    case "wholesale.minimumIncludesDelivery":
    case "wholesale.minimumIncludesVat":
      if (v !== "true" && v !== "false") throw new Error("Choose on or off.");
      return v;
    case "launch.onlinePayments":
      if (v !== "false")
        throw new Error(
          "Online payments need a separate approval and a connected payment provider, so they cannot be switched on here yet.",
        );
      return v;
    case "email.from":
      if (!EMAIL.test(v) || !v.toLowerCase().endsWith("@" + SENDING_DOMAIN))
        throw new Error(
          `The sender must be an address at ${SENDING_DOMAIN} (the domain verified with Resend).`,
        );
      return v.toLowerCase();
    case "email.replyTo":
    case "email.adminTo":
      if (!EMAIL.test(v)) throw new Error("Enter a valid email address.");
      return v.toLowerCase();
    case "site.url":
      if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(v.replace(/\/$/, "")))
        throw new Error("Enter the website address starting with https://, without a path.");
      return v.replace(/\/$/, "");
    case "delivery.tariff":
      return JSON.stringify(parseTariff(v));
    case "wholesale.minimumMinor": {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 10_000_000)
        throw new Error("Enter the trade minimum in pence, for example 15000 for £150.");
      return String(n);
    }
    case "orders.reservationHours": {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 720)
        throw new Error("Enter a whole number of hours between 1 and 720 (30 days).");
      return String(n);
    }
    default:
      if (!v || v.length > 80 || /[<>"\r\n]/.test(v))
        throw new Error("Enter a display name of up to 80 characters, without < > or quotes.");
      return v;
  }
}

export async function saveSettings(
  user: User,
  input: Partial<Record<string, string>>,
): Promise<void> {
  if (user.role !== "owner") throw new Error("Only the owner can change these settings.");
  const changes: [SettingKey, string][] = [];
  for (const [k, raw] of Object.entries(input)) {
    if (!(k in SETTING_DEFAULTS)) throw new Error("Unknown setting.");
    changes.push([k as SettingKey, cleanSetting(k as SettingKey, String(raw ?? ""))]);
  }
  await tx(async (d) => {
    for (const [k, v] of changes)
      await d.exec(
        "INSERT INTO app_settings (setting_key, value, updated_by) VALUES (?,?,?) ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by), updated_at = UTC_TIMESTAMP(6)",
        [k, v, user.id],
      );
    await audit(
      d,
      user.id,
      user.organisationId,
      "settings.update",
      "app_settings",
      null,
      "success",
      {
        keys: changes.map(([k]) => k),
      },
    );
  });
  cache = undefined;
}
