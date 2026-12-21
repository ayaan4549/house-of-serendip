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

export const LAUNCH_SERVICES = {
  artisanRegistration: {
    setting: "launch.artisanRegistration",
    label: "Artisan registration (self and assisted)",
  },
  customerRegistration: { setting: "launch.customerRegistration", label: "Customer registration" },
  wholesaleApplications: {
    setting: "launch.wholesaleApplications",
    label: "Wholesale (trade) applications",
  },
  retailOrdering: { setting: "launch.retailOrdering", label: "Retail ordering" },
  wholesaleOrdering: { setting: "launch.wholesaleOrdering", label: "Wholesale ordering" },
  onlinePayments: { setting: "launch.onlinePayments", label: "Online payments" },
} as const satisfies Record<string, { setting: SettingKey; label: string }>;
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
}> {
  const staging = stagingActive();
  const copy = await publishedCopy().catch(() => null);
  const missing = LAUNCH_REQUIREMENTS.filter(([k]) => !copy || !copy[k]?.trim()).map(
    ([, label]) => label,
  );
  const settings = await getSettings();
  const open = staging || missing.length === 0;
  const switches = {} as Record<LaunchService, boolean>;
  const services = {} as Record<LaunchService, boolean>;
  for (const [k, v] of Object.entries(LAUNCH_SERVICES) as [
    LaunchService,
    (typeof LAUNCH_SERVICES)[LaunchService],
  ][]) {
    switches[k] = settings[v.setting] === "true";
    services[k] = k === "onlinePayments" ? false : staging || (open && switches[k]);
  }
  return { open, missing, staging, services, switches };
}

export async function requireService(service: LaunchService): Promise<void> {
  const s = await launchStatus();
  if (s.services[service]) return;
  const what = LAUNCH_SERVICES[service].label.toLowerCase();
  throw new Error(
    s.open
      ? `Please check back soon: ${what} is not open yet.`
      : `Please check back soon: ${what} opens once our policies and trading information are published.`,
  );
}
