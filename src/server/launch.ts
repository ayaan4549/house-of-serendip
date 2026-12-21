// Launch lock: on the live site, new customer/supplier registration and ordering stay closed until
// the privacy notice, trading information and commercial policies are published in Website content.
// Private staging (HOS_STAGING=1) is exempt so the flows can be tested there.
import { stagingActive } from "../lib/staging-gate";
import { publishedCopy } from "./content";

export const LAUNCH_REQUIREMENTS = [
  ["policyPrivacy", "Privacy notice"],
  ["policyTerms", "Terms and conditions"],
  ["policyDelivery", "Delivery policy"],
  ["policyReturns", "Returns and refunds policy"],
  ["companyName", "Trading information: registered or trading name"],
  ["companyAddress", "Trading information: registered or business address"],
] as const;

export async function launchStatus(): Promise<{
  open: boolean;
  missing: string[];
  staging: boolean;
}> {
  const staging = stagingActive();
  const copy = await publishedCopy().catch(() => null);
  const missing = LAUNCH_REQUIREMENTS.filter(([k]) => !copy || !copy[k]?.trim()).map(
    ([, label]) => label,
  );
  return { open: staging || missing.length === 0, missing, staging };
}

export async function requireLaunchOpen(what: string): Promise<void> {
  const s = await launchStatus();
  if (!s.open)
    throw new Error(
      `Please check back soon: ${what} opens once our policies and trading information are published.`,
    );
}
