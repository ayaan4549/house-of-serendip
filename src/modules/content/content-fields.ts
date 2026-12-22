import { WEBSITE_COPY } from "./website-copy";

export type ContentKey = keyof typeof WEBSITE_COPY;
export type FieldKind = "text" | "long" | "image" | "email" | "phone";
export type Field = { label: string; kind: FieldKind; optional?: boolean; help?: string };

export const CONTENT_GROUPS: { title: string; fields: Partial<Record<ContentKey, Field>> }[] = [
  {
    title: "Homepage",
    fields: {
      banner: { label: "Message bar at the top of every page", kind: "text" },
      homeEyebrow: { label: "Small line above the heading", kind: "text" },
      homeTitle: { label: "Heading (line 1)", kind: "text" },
      homeTitleSecond: { label: "Heading (line 2)", kind: "text" },
      homeIntro: { label: "Introduction", kind: "long" },
      homeCta: { label: "Main button text", kind: "text" },
      homeHeroImage: { label: "Main picture", kind: "image", optional: true },
      homeImageNote: {
        label: "Note under the main picture",
        kind: "text",
        optional: true,
        help: "Hidden automatically once you publish your own main picture.",
      },
      homePurposeHeading: { label: "Purpose heading", kind: "text" },
      homePurpose: { label: "Purpose text", kind: "long" },
      homePurposeImage: { label: "Purpose picture", kind: "image", optional: true },
      homeProductsEyebrow: { label: "Featured products: small line", kind: "text" },
      homeProductsHeading: { label: "Featured products: heading", kind: "text" },
      homeMakersHeading: { label: "Makers section heading", kind: "text" },
      homeMakersNote: { label: "Makers section note", kind: "long", optional: true },
      homeClosingHeading: { label: "Closing heading", kind: "text" },
      homeClosingText: { label: "Closing text", kind: "text" },
    },
  },
  {
    title: "Our story",
    fields: {
      title: { label: "Heading", kind: "text" },
      intro: { label: "Introduction", kind: "long" },
      aboutImage: { label: "Main picture", kind: "image", optional: true },
      founder: { label: "Founder", kind: "long" },
      opportunity: { label: "Artisan opportunity", kind: "long" },
      craft: { label: "Craft and culture", kind: "long" },
      nameHistory: { label: "Meaning of Serendip", kind: "long" },
      namePurpose: { label: "Meaning to our brand", kind: "long" },
      mission: { label: "Mission", kind: "long" },
      vision: { label: "Vision", kind: "long" },
      business: { label: "Business model", kind: "long" },
      consignment: { label: "Consignment", kind: "long" },
      launch: { label: "Where we sell", kind: "long" },
      impact: { label: "Social impact", kind: "long" },
    },
  },
  {
    title: "Wholesale & partnerships",
    fields: {
      wholesaleTitle: { label: "Wholesale heading (new line allowed)", kind: "long" },
      wholesaleIntro: { label: "Wholesale introduction", kind: "long" },
      wholesaleImage: { label: "Wholesale picture", kind: "image", optional: true },
      wholesaleHow: { label: "How trade accounts work", kind: "long" },
      wholesaleTerms: {
        label: "Trade terms (minimum order, payment, delivery)",
        kind: "long",
        optional: true,
      },
      wholesaleMarkets: { label: "Where we supply", kind: "long" },
      partnershipsIntro: { label: "Partnerships introduction", kind: "long" },
      partnershipsNotice: { label: "Partnerships notice", kind: "long" },
    },
  },
  {
    title: "Help & contact",
    fields: {
      helpIntro: { label: "Help centre introduction", kind: "text" },
      helpFaq: {
        label: "Questions and answers",
        kind: "long",
        help: "Question on the first line, answer below it. Leave a blank line between questions.",
      },
      contactIntro: { label: "Contact page introduction", kind: "text" },
      contactEmail: { label: "Contact email", kind: "email", optional: true },
      contactPhone: { label: "Contact phone", kind: "phone", optional: true },
      contactAddress: { label: "Where we are based", kind: "long", optional: true },
      contactHours: { label: "Opening or reply hours", kind: "text", optional: true },
    },
  },
  {
    title: "Footer & company details",
    fields: {
      footerTagline: { label: "Footer description", kind: "long" },
      footerNotice: { label: "Footer notice line", kind: "text", optional: true },
      companyName: {
        label: "Registered company name (pending confirmation)",
        kind: "text",
        optional: true,
        help: "UK companies must show their registered name, number and office on their website.",
      },
      companyNumber: { label: "Company number", kind: "text", optional: true },
      companyAddress: { label: "Registered office address", kind: "long", optional: true },
    },
  },
  {
    title: "Policies",
    fields: {
      policyDelivery: { label: "Delivery policy", kind: "long", optional: true },
      policyReturns: { label: "Returns and refunds policy", kind: "long", optional: true },
      policyPrivacy: { label: "Privacy notice", kind: "long", optional: true },
      policyTerms: { label: "Terms and conditions", kind: "long", optional: true },
      policyCookies: { label: "Cookie notice", kind: "long", optional: true },
    },
  },
  {
    title: "Search engines & link previews",
    fields: {
      seoSiteTitle: { label: "Website name", kind: "text" },
      seoSiteDescription: { label: "Website description", kind: "long" },
      seoShareImage: {
        label: "Picture shown when the site is shared",
        kind: "image",
        optional: true,
      },
      seoHomeTitle: { label: "Homepage title", kind: "text" },
      seoShopTitle: { label: "Collections title", kind: "text" },
      seoShopDescription: { label: "Collections description", kind: "long" },
      seoAboutTitle: { label: "Our story title", kind: "text" },
      seoAboutDescription: { label: "Our story description", kind: "long" },
      seoArtisansTitle: { label: "Artisans title", kind: "text" },
      seoArtisansDescription: { label: "Artisans description", kind: "long" },
      seoWholesaleTitle: { label: "Wholesale title", kind: "text" },
      seoWholesaleDescription: { label: "Wholesale description", kind: "long" },
    },
  },
];

export const FIELDS: Partial<Record<ContentKey, Field>> = Object.assign(
  {},
  ...CONTENT_GROUPS.map((g) => g.fields),
);

export const POLICIES = [
  { slug: "delivery", key: "policyDelivery", title: "Delivery" },
  { slug: "returns", key: "policyReturns", title: "Returns and refunds" },
  { slug: "privacy", key: "policyPrivacy", title: "Privacy notice" },
  { slug: "terms", key: "policyTerms", title: "Terms and conditions" },
  { slug: "cookies", key: "policyCookies", title: "Cookie notice" },
] as const satisfies readonly { slug: string; key: ContentKey; title: string }[];

/** Checks a value for its field type; returns the cleaned value or throws a plain-English error. */
export function cleanFieldValue(key: ContentKey, raw: string): string {
  const field = FIELDS[key];
  const text = raw.replace(/\r\n/g, "\n").trim();
  if (!text && !field?.optional) throw new Error("Text cannot be empty");
  if (text.length > 20000) throw new Error("Text is too long (maximum 20,000 characters)");
  if (!text) return "";
  if (field?.kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text))
    throw new Error("Enter a valid email address.");
  if (field?.kind === "phone" && !/^[+()\d\s-]{7,24}$/.test(text))
    throw new Error("Enter a valid phone number.");
  if (field?.kind === "image" && !/^\/media\/[0-9a-f-]{36}$/.test(text))
    throw new Error("Upload a picture using the button.");
  return text;
}
