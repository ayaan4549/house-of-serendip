// Customer-facing wording for each service that is not open yet. Shared by the server (errors) and pages.
export type LaunchService =
  | "artisanRegistration"
  | "customerRegistration"
  | "wholesaleApplications"
  | "retailOrdering"
  | "wholesaleOrdering"
  | "onlinePayments";

const NAME: Record<LaunchService, string> = {
  artisanRegistration: "Artisan registration",
  customerRegistration: "New customer accounts",
  wholesaleApplications: "Trade account applications",
  retailOrdering: "Online ordering",
  wholesaleOrdering: "Trade ordering",
  onlinePayments: "Online payment",
};

/** Said when the owner has not switched the service on yet. */
const NOT_YET: Record<LaunchService, string> = {
  artisanRegistration:
    "Artisan registration is not open yet. Existing suppliers can sign in, and our Sri Lanka team can help artisans when it opens.",
  customerRegistration:
    "New customer accounts are not open yet. You are welcome to browse the collections.",
  wholesaleApplications:
    "Trade account applications are not open yet. Please email info@houseofserendip.com to register your interest.",
  retailOrdering:
    "Online ordering is not open yet. You can still browse and keep pieces in your basket.",
  wholesaleOrdering:
    "Trade ordering is not open yet. Approved trade customers can sign in and see trade prices; we will email you when ordering opens.",
  onlinePayments: "Online payment is not available yet.",
};

/** Public wording for each launch requirement (both trading-information items read as one). */
export const PUBLIC_REQUIREMENT: Record<string, string> = {
  policyPrivacy: "privacy notice",
  policyTerms: "terms and conditions",
  policyDelivery: "delivery policy",
  policyReturns: "returns policy",
  policyCookies: "cookie policy",
  companyName: "trading information",
  companyAddress: "trading information",
};

/** The message for a closed service: what is still to be published, or that it is not switched on yet. */
export function launchMessage(service: LaunchService, missing: readonly string[] = []): string {
  if (!missing.length) return NOT_YET[service];
  const list = [...new Set(missing)];
  const joined =
    list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0];
  return `${NAME[service]} will open once our ${joined} ${list.length > 1 ? "are" : "is"} published.`;
}
