// Confirmed business details used on printed documents. Do not add a company number, VAT number or ICO number
// here until each is confirmed: House of Serendip UK Ltd is not yet incorporated.
export const BUSINESS = {
  brand: "House of Serendip",
  address: "1/2, 165 Earl Street, Glasgow, G14 0DB, Scotland, United Kingdom",
  email: "info@houseofserendip.com",
  website: "houseofserendip.com",
  /** Filled in only once incorporation is confirmed, e.g. "House of Serendip UK Ltd · Company no. SC…". */
  companyLine: "",
} as const;

/** The Sri Lankan operations partner. The agreement is a draft pending signature; not independently verified. */
export const SRI_LANKA_PARTNER = {
  name: "Lakshan Expo Ceylon International (Pvt) Ltd",
  registration: "PV00344273",
  address: "No. 6A 1/1, Pirivena Mawatha, Mount Lavinia, 10370, Sri Lanka",
} as const;
