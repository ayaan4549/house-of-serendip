// Launch controls. On the live site each commercial service needs BOTH:
//   1. the policy prerequisite: privacy, terms, delivery, returns and cookie policies plus trading
//      information published in Website content; and
//   2. the owner's explicit switch for that service in Super Admin → System → Launch controls.
// Publishing policies never opens anything by itself. Online payments cannot be switched on: no
// payment provider is connected, and that needs a separate approval.
// Private staging (HOS_STAGING=1) is exempt so the flows can be tested there.
import { stagingActive } from "../lib/staging-gate";
import { publishedCopy } from "./content";
import { getSettings, type SettingKey } from "./settings";

export const LAUNCH_REQUIREMENTS = [
  ["policyPrivacy", "Privacy notice"],
  ["policyTerms", "Terms and conditions"],
  ["policyDelivery", "Delivery policy"],
  ["policyReturns", "Returns and refunds policy"],
  ["policyCookies", "Cookie policy"],
  ["companyName", "Trading information: registered or trading name"],
  ["companyAddress", "Trading information: registered or business address"],
] as const;

type Requirement = (typeof LAUNCH_REQUIREMENTS)[number][0];
const ALL: readonly Requirement[] = LAUNCH_REQUIREMENTS.map(([k]) => k);
/** Applying for a trade account collects contact and business details only: it needs the privacy notice and
 * trading information. Buying (and the trade terms that go with it) still needs every policy. */
const PRIVACY_AND_TRADING: readonly Requirement[] = [
  "policyPrivacy",
  "companyName",
  "companyAddress",
];

export const LAUNCH_SERVICES = {
  artisanRegistration: {
    setting: "launch.artisanRegistration",
    label: "Artisan registration (self and assisted)",
    requires: ALL,
  },
  customerRegistration: {
    setting: "launch.customerRegistration",
    label: "Customer registration",
    requires: ALL,
  },
  wholesaleApplications: {
    setting: "launch.wholesaleApplications",
    label: "Wholesale (trade) applications",
    requires: PRIVACY_AND_TRADING,
  },
  retailOrdering: { setting: "launch.retailOrdering", label: "Retail ordering", requires: ALL },
  wholesaleOrdering: {
    setting: "launch.wholesaleOrdering",
    label: "Wholesale ordering",
    requires: ALL,
  },
  onlinePayments: { setting: "launch.onlinePayments", label: "Online payments", requires: ALL },
} as const satisfies Record<
  string,
  { setting: SettingKey; label: string; requires: readonly Requirement[] }
>;
export type LaunchService = keyof typeof LAUNCH_SERVICES;

export async function launchStatus(): Promise<{
  /** All policy prerequisites are published (or this is staging). */
  open: boolean;
  missing: string[];
  staging: boolean;
  /** What is actually open right now, per service. */
  services: Record<LaunchService, boolean>;
  /** The owner's switch per service, regardless of policies. */
  switches: Record<LaunchService, boolean>;
  /** Unpublished requirements per service. */
  missingFor: Record<LaunchService, string[]>;
}> {
  const staging = stagingActive();
  const copy = await publishedCopy().catch(() => null);
  const absent = new Set<string>(
    LAUNCH_REQUIREMENTS.filter(([k]) => !copy || !copy[k]?.trim()).map(([k]) => k),
  );
  const missing = LAUNCH_REQUIREMENTS.filter(([k]) => absent.has(k)).map(([, label]) => label);
  const settings = await getSettings();
  const open = staging || missing.length === 0;
  const switches = {} as Record<LaunchService, boolean>;
  const services = {} as Record<LaunchService, boolean>;
  const missingFor = {} as Record<LaunchService, string[]>;
  for (const [k, v] of Object.entries(LAUNCH_SERVICES) as [
    LaunchService,
    (typeof LAUNCH_SERVICES)[LaunchService],
  ][]) {
    switches[k] = settings[v.setting] === "true";
    missingFor[k] = LAUNCH_REQUIREMENTS.filter(
      ([r]) => (v.requires as readonly string[]).includes(r) && absent.has(r),
    ).map(([, label]) => label);
    const ready = staging || missingFor[k].length === 0;
    services[k] = k === "onlinePayments" ? false : ready && switches[k];
  }
  return { open, missing, staging, services, switches, missingFor };
}

export async function requireService(service: LaunchService): Promise<void> {
  const s = await launchStatus();
  if (s.services[service]) return;
  const what = LAUNCH_SERVICES[service].label.toLowerCase();
  throw new Error(
    s.staging || s.missingFor[service].length === 0
      ? `Please check back soon: ${what} is not open yet.`
      : `Please check back soon: ${what} opens once our policies and trading information are published.`,
  );
}
