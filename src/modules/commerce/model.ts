// Shared domain contracts. No storage, authorisation or commercial mutation is implemented here.
// All identifiers and financial calculations must be validated by the future server repository.
export type Id = string;
export type Currency = "GBP" | "EUR" | "LKR" | "USD";
export type Money = Readonly<{ currency: Currency; minor: number }>;
export type RecordMode = "demo" | "verified";
export type Role =
  "customer" | "trade-buyer" | "artisan" | "warehouse" | "operations" | "finance" | "admin";
export type Account = {
  id: Id;
  role: Role;
  organisationId?: Id;
  status: "pending" | "active" | "suspended";
};
export type Artisan = {
  id: Id;
  accountId: Id;
  displayName: string;
  locale: "en" | "si" | "ta";
  verification: "pending" | "approved" | "rejected";
  mode: RecordMode;
};
export type Category = { id: Id; slug: string; name: string };
export type Product = {
  id: Id;
  artisanId: Id;
  categoryId: Id;
  slug: string;
  name: string;
  mode: RecordMode;
  status: "draft" | "review" | "published" | "archived";
};
export type Variant = { id: Id; productId: Id; sku: string; attributes: Record<string, string> };
export type Price = {
  id: Id;
  variantId: Id;
  channel: "retail" | "wholesale";
  amount: Money;
  minQuantity: number;
  validFrom: string;
  validUntil?: string;
  tradeListId?: Id;
};
export type Consignment = {
  id: Id;
  artisanId: Id;
  agreementVersionId: Id;
  status: "draft" | "in-transit" | "received" | "closed";
  mode: RecordMode;
};
export type InventoryLot = {
  id: Id;
  consignmentId: Id;
  variantId: Id;
  ownerArtisanId: Id;
  locationId: Id;
  qc: "pending" | "accepted" | "rejected";
  mode: RecordMode;
};
export type InventoryMovement = {
  id: Id;
  lotId: Id;
  quantity: number;
  from: "external" | "available" | "reserved" | "sold" | "damaged" | "returned";
  to: InventoryMovement["from"];
  operationId: Id;
  occurredAt: string;
};
export type Reservation = {
  id: Id;
  lotId: Id;
  basketId: Id;
  quantity: number;
  expiresAt: string;
  status: "held" | "released" | "consumed";
};
export type Order = {
  id: Id;
  buyerId: Id;
  channel: "retail" | "wholesale";
  status: "draft" | "confirmed" | "fulfilled" | "cancelled";
  mode: RecordMode;
  currency: Currency;
};
export type OrderLine = {
  id: Id;
  orderId: Id;
  variantId: Id;
  quantity: number;
  titleSnapshot: string;
  unitPrice: Money;
  discount: Money;
  tax: Money;
};
export type SaleAllocation = {
  id: Id;
  orderLineId: Id;
  lotId: Id;
  quantity: number;
  gross: Money;
  commission: Money;
  termsVersionId: Id;
};
export type SettlementEntry = {
  id: Id;
  artisanId: Id;
  allocationId?: Id;
  kind: "sale" | "commission" | "deduction" | "reversal";
  signedAmount: Money;
  operationId: Id;
};
export type SettlementBatch = {
  id: Id;
  artisanId: Id;
  periodStart: string;
  periodEnd: string;
  currency: Currency;
  status: "draft" | "review" | "approved" | "reconciled";
  mode: RecordMode;
};
export interface PublicCatalogueRepository<T> {
  list(): Promise<readonly T[]>;
  bySlug(slug: string): Promise<T | undefined>;
}
// Deliberately fail closed; no checkout, order, payout or shipping adapter exists in Stage 3.
export const COMMERCIAL_CAPABILITIES = Object.freeze({
  orders: false,
  payments: false,
  payouts: false,
  stockMutations: false,
  applications: false,
} as const);
export function makeMoney(currency: Currency, minor: number): Money {
  if (!Number.isSafeInteger(minor)) throw new Error("Money requires integer minor units");
  return { currency, minor };
}

// Artwork-specific catalogue extension (future verified records, no stock writes).
export type ArtworkEdition =
  | { kind: "original-one-of-one"; editionSize: 1 }
  | { kind: "limited-edition"; editionSize: number; editionNumber: number };
export type ArtworkDetails = {
  productId: Id;
  artistId: Id;
  medium: string;
  support: "canvas" | "paper" | "board" | "other";
  dimensionsMm: { width: number; height: number; depth?: number };
  framing: "unframed" | "framed";
  framedDimensionsMm?: { width: number; height: number; depth?: number };
  edition: ArtworkEdition;
  authenticityCertificate?: {
    reference: string;
    verification: "pending" | "verified";
    privateDocumentId?: Id;
  };
};
