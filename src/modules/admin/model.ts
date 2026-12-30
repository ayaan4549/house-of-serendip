import { heroMedia, type MediaAsset } from "@/modules/media/types";
import {
  applyOperation,
  approvedSellingPrices,
  supplierStockProjection,
  supplierShipmentProjection,
  type Operations,
  type OperationCommand,
} from "./operations";
import type { CollectionLocale, CollectionStatus } from "@/modules/catalogue/collections";
import type { Currency, Money } from "@/modules/commerce/model";

export type StaffRole =
  "admin" | "supplier-review" | "operations" | "warehouse" | "finance" | "content" | "supplier";
export type SupplierStatus = "pending" | "approved" | "rejected" | "suspended";
export type Supplier = {
  id: string;
  name: string;
  brand: string;
  email: string;
  phone: string;
  district: string;
  locale: CollectionLocale;
  status: SupplierStatus;
};
export type Agreement = {
  id: string;
  supplierId: string;
  version: number;
  terms: "consignment" | "purchase";
  status: "draft" | "approved";
  effectiveDate: string;
};
export type Submission = {
  id: string;
  supplierId: string;
  name: string;
  collection: string;
  quantity: number;
  minimum: Money;
  agreed?: Money;
  agreedAgreementId?: string;
  retail?: Money;
  wholesale?: Money;
  status: "review" | "approved" | "rejected" | "published";
  consent: boolean;
  media?: MediaAsset[];
  source?: "supplier" | "admin-assisted";
};
export type CollectionRecord = {
  id: string;
  title: string;
  description: string;
  order: number;
  status: CollectionStatus;
  translations: Partial<Record<CollectionLocale, string>>;
};
export type ContentRecord = {
  id: string;
  title: string;
  type: "page" | "media";
  status: "draft" | "review";
  note: string;
};
export type Audit = {
  id: number;
  actor: StaffRole | "trade-buyer";
  action: string;
  target: string;
  at: string;
};
export type Workspace = {
  suppliers: Supplier[];
  agreements: Agreement[];
  submissions: Submission[];
  collections: CollectionRecord[];
  content: ContentRecord[];
  audit: Audit[];
  operations: Operations;
};
export type Command =
  | { type: "operation"; command: OperationCommand }
  | { type: "register"; supplier: Omit<Supplier, "id" | "status"> }
  | { type: "verify"; id: string; status: SupplierStatus }
  | { type: "agreement"; id: string; terms: Agreement["terms"]; effectiveDate: string }
  | { type: "approveAgreement"; id: string }
  | {
      type: "submit";
      product: Omit<
        Submission,
        "id" | "status" | "agreed" | "agreedAgreementId" | "retail" | "wholesale"
      >;
    }
  | { type: "review"; id: string; decision: "approved" | "rejected" }
  | { type: "supplierPrice"; id: string; amount: Money }
  | { type: "sellingPrice"; id: string; retail: Money; wholesale: Money }
  | { type: "publish"; id: string }
  | { type: "unpublish"; id: string }
  | { type: "collection"; record: CollectionRecord }
  | { type: "content"; record: ContentRecord };

const clean = (value: string) => value.trim();
const nextId = (prefix: string, records: { id: string }[]) =>
  prefix +
  "-" +
  String(Math.max(0, ...records.map((r) => Number(r.id.split("-").at(-1)) || 0)) + 1).padStart(
    4,
    "0",
  );
const validMoney = (m: Money, currency?: Currency) =>
  Number.isSafeInteger(m.minor) &&
  m.minor > 0 &&
  ["GBP", "LKR", "EUR", "USD"].includes(m.currency) &&
  (!currency || currency === m.currency);
const requireRule: (condition: unknown, message: string) => asserts condition = (
  condition,
  message,
) => {
  if (!condition) throw new Error(message);
};
// Demo policy only: the real implementation must derive principal and permissions from a server-side verified session.
export function canManage(role: StaffRole, command: Command["type"]) {
  return (
    role === "admin" ||
    (role === "supplier-review" && command === "submit") ||
    (role === "content" && command === "content")
  );
}
export function applyCommand(
  state: Workspace,
  role: StaffRole,
  cmd: Command,
  at: string,
): Workspace {
  if (!canManage(role, cmd.type)) throw new Error("Permission denied.");
  const next = structuredClone(state);
  let target = "";
  switch (cmd.type) {
    case "operation": {
      target = applyOperation(next, role, cmd.command, at);
      break;
    }
    case "register": {
      const s = cmd.supplier;
      requireRule(
        clean(s.name) &&
          clean(s.brand) &&
          clean(s.district) &&
          clean(s.phone) &&
          /^[^\s@]+@example\.invalid$/i.test(s.email),
        "Use complete synthetic details and an @example.invalid email.",
      );
      requireRule(
        !next.suppliers.some((x) => x.email.toLowerCase() === s.email.toLowerCase()),
        "Duplicate supplier email.",
      );
      target = nextId("SUP", next.suppliers);
      next.suppliers.push({ ...s, id: target, status: "pending" });
      break;
    }
    case "verify": {
      const s = next.suppliers.find((x) => x.id === cmd.id);
      requireRule(
        s && s.status !== cmd.status && cmd.status !== "pending",
        "Invalid verification transition.",
      );
      s.status = cmd.status;
      if (cmd.status !== "approved")
        next.submissions
          .filter((p) => p.supplierId === s.id && p.status === "published")
          .forEach((p) => (p.status = "approved"));
      target = s.id;
      break;
    }
    case "agreement": {
      const s = next.suppliers.find((x) => x.id === cmd.id);
      requireRule(
        s?.status === "approved" &&
          /^\d{4}-\d{2}-\d{2}$/.test(cmd.effectiveDate) &&
          !Number.isNaN(Date.parse(cmd.effectiveDate)),
        "Approved supplier and valid effective date required.",
      );
      target = nextId("AGR", next.agreements);
      next.agreements.push({
        id: target,
        supplierId: s.id,
        version:
          Math.max(
            0,
            ...next.agreements.filter((a) => a.supplierId === s.id).map((a) => a.version),
          ) + 1,
        terms: cmd.terms,
        status: "draft",
        effectiveDate: cmd.effectiveDate,
      });
      break;
    }
    case "approveAgreement": {
      const a = next.agreements.find((x) => x.id === cmd.id);
      requireRule(
        a?.status === "draft" &&
          next.suppliers.some((s) => s.id === a.supplierId && s.status === "approved"),
        "Only a draft agreement for an approved supplier can be approved.",
      );
      a.status = "approved";
      target = a.id;
      break;
    }
    case "submit": {
      const p = cmd.product;
      requireRule(
        next.suppliers.some(
          (s) => s.id === p.supplierId && ["pending", "approved"].includes(s.status),
        ) &&
          next.collections.some((c) => c.id === p.collection) &&
          clean(p.name) &&
          Number.isSafeInteger(p.quantity) &&
          p.quantity > 0 &&
          validMoney(p.minimum),
        "Valid supplier, collection, quantity and minimum price required.",
      );
      target = nextId("PRD", next.submissions);
      next.submissions.push({
        id: target,
        status: "review",
        supplierId: p.supplierId,
        name: p.name,
        collection: p.collection,
        quantity: p.quantity,
        minimum: { currency: p.minimum.currency, minor: p.minimum.minor },
        consent: p.consent === true,
      });
      break;
    }
    case "review": {
      const p = next.submissions.find((x) => x.id === cmd.id);
      requireRule(
        p?.status === "review" &&
          (cmd.decision === "rejected" ||
            next.suppliers.some((s) => s.id === p.supplierId && s.status === "approved")),
        "Approval requires an approved supplier and pending review.",
      );
      p.status = cmd.decision;
      target = p.id;
      break;
    }
    case "supplierPrice": {
      const p = next.submissions.find((x) => x.id === cmd.id);
      requireRule(
        p?.status === "approved" &&
          !p.agreed &&
          validMoney(cmd.amount, p.minimum.currency) &&
          cmd.amount.minor >= p.minimum.minor,
        "Approved product and rate at or above minimum required; approved rates are immutable in this preview.",
      );
      const agreement = next.agreements
        .filter(
          (a) =>
            a.supplierId === p.supplierId &&
            a.status === "approved" &&
            a.effectiveDate <= at.slice(0, 10),
        )
        .sort((a, b) => b.version - a.version)[0];
      requireRule(
        agreement && next.suppliers.some((s) => s.id === p.supplierId && s.status === "approved"),
        "Effective approved supplier agreement required.",
      );
      p.agreed = { currency: cmd.amount.currency, minor: cmd.amount.minor };
      p.agreedAgreementId = agreement.id;
      target = p.id;
      break;
    }
    case "sellingPrice": {
      const p = next.submissions.find((x) => x.id === cmd.id);
      requireRule(
        p?.status === "approved" &&
          p.agreed &&
          validMoney(cmd.retail, "GBP") &&
          validMoney(cmd.wholesale, "GBP") &&
          cmd.wholesale.minor <= cmd.retail.minor,
        "Approved product, agreed supplier price and valid GBP retail/wholesale prices required.",
      );
      // Legacy proposed prices only; publication reads approved cost-linked versions.
      p.retail = cmd.retail;
      p.wholesale = cmd.wholesale;
      target = p.id;
      break;
    }
    case "publish": {
      const approved = approvedSellingPrices(next.operations, cmd.id);
      requireRule(
        approved,
        "Approved final-cost retail and wholesale prices and available stock required.",
      );
      const p = next.submissions.find((x) => x.id === cmd.id);
      requireRule(
        p?.status === "approved" &&
          p.agreed &&
          p.consent &&
          (p.media === undefined || Boolean(heroMedia(p.media))) &&
          next.suppliers.some((s) => s.id === p.supplierId && s.status === "approved") &&
          next.collections.some((c) => c.id === p.collection && c.status === "published"),
        "Approval, consent, approved main image (for media submissions), prices, verified supplier and published collection are required.",
      );
      p.retail = { currency: "GBP", minor: approved.retail.promoGrossMinor };
      p.wholesale = { currency: "GBP", minor: approved.wholesale.promoGrossMinor };
      p.status = "published";
      target = p.id;
      break;
    }
    case "unpublish": {
      const p = next.submissions.find((x) => x.id === cmd.id);
      requireRule(p?.status === "published", "Only published products may be withdrawn.");
      p.status = "approved";
      target = p.id;
      break;
    }
    case "collection": {
      const c = next.collections.find((x) => x.id === cmd.record.id);
      requireRule(
        c &&
          clean(cmd.record.title) &&
          clean(cmd.record.description) &&
          Number.isSafeInteger(cmd.record.order) &&
          cmd.record.order >= 0,
        "Valid collection content and order required.",
      );
      Object.assign(c, cmd.record);
      target = c.id;
      break;
    }
    case "content": {
      const c = next.content.find((x) => x.id === cmd.record.id);
      requireRule(
        c && clean(cmd.record.title) && clean(cmd.record.note),
        "Title and moderation note required.",
      );
      Object.assign(c, cmd.record);
      target = c.id;
      break;
    }
  }
  next.audit.push({
    id: next.audit.length + 1,
    actor: role,
    action: cmd.type === "operation" ? cmd.command.kind : cmd.type,
    target,
    at,
  });
  return next;
}
// Explicit allowlist projection; no spread of private commercial or customer records.
export function supplierProjection(state: Workspace, ownId: string) {
  const s = state.suppliers.find((x) => x.id === ownId);
  if (!s || s.status === "suspended" || s.status === "rejected")
    throw new Error("Supplier access denied.");
  return {
    profile: { id: s.id, brand: s.brand, status: s.status, locale: s.locale },
    products: state.submissions
      .filter((p) => p.supplierId === s.id)
      .map((p) => ({
        id: p.id,
        name: p.name,
        status: p.status,
        quantity: p.quantity,
        minimum: { ...p.minimum },
        agreed: p.agreed ? { ...p.agreed } : undefined,
      })),
    inventory: supplierStockProjection(state.operations, ownId),
    shipments: supplierShipmentProjection(state.operations, ownId),
    agreements: state.agreements
      .filter((a) => a.supplierId === s.id)
      .map((a) => ({
        id: a.id,
        version: a.version,
        terms: a.terms,
        status: a.status,
        effectiveDate: a.effectiveDate,
      })),
  };
}
