// Delivery charges by parcel weight and size, and the trade minimum order. Shared by the server (the authority)
// and the browser (display only). Tariffs and the minimum's basis are owner settings until confirmed.

export type DeliveryBand = {
  /** Shown to customers, e.g. "Small parcel". */
  name: string;
  /** Heaviest total parcel weight this band takes, in grams. */
  maxWeightG: number;
  /** Longest single item this band takes, in centimetres. */
  maxLengthCm: number;
  /** Charge in pence. */
  priceMinor: number;
};

export type ParcelItem = {
  quantity: number;
  weightG: number | null;
  lengthMm: number | null;
  widthMm: number | null;
  heightMm: number | null;
};

export type DeliveryQuote =
  | { ok: true; band: string; priceMinor: number; weightG: number; longestCm: number }
  | { ok: false; problem: string };

/** Parses and checks a tariff. Throws a plain-English error for anything invalid. */
export function parseTariff(raw: string): DeliveryBand[] {
  let data: unknown;
  try {
    data = JSON.parse(raw || "[]");
  } catch {
    throw new Error("The delivery tariff could not be read.");
  }
  if (!Array.isArray(data) || data.length > 20) throw new Error("Enter up to 20 delivery bands.");
  return data.map((b, i) => {
    const o = (b ?? {}) as Record<string, unknown>;
    const name = typeof o["name"] === "string" ? o["name"].trim() : "";
    const n = (k: string) => Number(o[k]);
    const band = {
      name,
      maxWeightG: n("maxWeightG"),
      maxLengthCm: n("maxLengthCm"),
      priceMinor: n("priceMinor"),
    };
    if (!name || name.length > 60)
      throw new Error(`Band ${i + 1}: enter a name of up to 60 characters.`);
    if (!Number.isInteger(band.maxWeightG) || band.maxWeightG < 1 || band.maxWeightG > 1_000_000)
      throw new Error(`Band ${i + 1}: enter the maximum weight in grams.`);
    if (!Number.isInteger(band.maxLengthCm) || band.maxLengthCm < 1 || band.maxLengthCm > 1000)
      throw new Error(`Band ${i + 1}: enter the maximum length in whole centimetres.`);
    if (!Number.isInteger(band.priceMinor) || band.priceMinor < 0 || band.priceMinor > 100_000)
      throw new Error(`Band ${i + 1}: enter the price.`);
    return band;
  });
}

/** The cheapest band that takes the whole order as one parcel. */
export function deliveryFor(tariff: DeliveryBand[], items: ParcelItem[]): DeliveryQuote {
  if (!tariff.length)
    return {
      ok: false,
      problem: "Delivery charges are not set up yet, so online orders cannot be placed.",
    };
  let weightG = 0;
  let longestMm = 0;
  for (const it of items) {
    if (!it.weightG || !it.lengthMm || !it.widthMm || !it.heightMm)
      return {
        ok: false,
        problem: "We cannot calculate delivery for an item in your basket yet. Please contact us.",
      };
    weightG += it.weightG * it.quantity;
    longestMm = Math.max(longestMm, it.lengthMm, it.widthMm, it.heightMm);
  }
  const longestCm = Math.ceil(longestMm / 10);
  const fits = tariff
    .filter((b) => weightG <= b.maxWeightG && longestCm <= b.maxLengthCm)
    .sort((a, b) => a.priceMinor - b.priceMinor);
  const band = fits[0];
  if (!band)
    return {
      ok: false,
      problem:
        "This order is too large or heavy for our standard delivery. Please contact us for a quote.",
    };
  return { ok: true, band: band.name, priceMinor: band.priceMinor, weightG, longestCm };
}

export type MinimumRule = { minimumMinor: number; includesDelivery: boolean; includesVat: boolean };

/** Counts the order towards the trade minimum on the basis the owner has set. */
export function tradeMinimum(
  rule: MinimumRule,
  goodsMinor: number,
  deliveryMinor: number,
  vatMinor: number,
): { requiredMinor: number; countedMinor: number; met: boolean } {
  const counted =
    goodsMinor + (rule.includesDelivery ? deliveryMinor : 0) + (rule.includesVat ? vatMinor : 0);
  return {
    requiredMinor: rule.minimumMinor,
    countedMinor: counted,
    met: counted >= rule.minimumMinor,
  };
}

/** Delivery is Great Britain only: Northern Ireland, the Channel Islands and the Isle of Man are excluded. */
export function isGreatBritainPostcode(postcode: string): boolean {
  return !/^(BT|GY|JE|IM)\d/i.test(postcode.trim());
}
