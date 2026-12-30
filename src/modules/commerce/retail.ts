import { emptyFinance, type FinanceData } from "@/modules/finance/types";
import { costSlots } from "@/modules/finance/cost-snapshot";
import { recordOrderFinance, syncFinance } from "@/modules/finance/finance";
import { sessionProduct } from "@/modules/media/catalogue";
// Synthetic, in-memory retail domain. No payment, PII, persistence or authentication.
import { getProduct, type Product } from "@/data/products";
import { getMaker } from "@/data/makers";
import { applyCommand, type Workspace, type Command, type StaffRole } from "@/modules/admin/model";
import { demoWorkspace } from "@/modules/admin/fixtures";
import { approvedSellingPrices, allocateMinor, type StockState } from "@/modules/admin/operations";
import type { Money } from "./model";
import type { PortalData } from "@/modules/artisan/portal";
import type { TradeData } from "@/modules/trade/trade";

const check: (v: unknown, m: string) => asserts v = (v, m) => {
  if (!v) throw new Error(m);
};
const isQty = (n: number) => Number.isSafeInteger(n) && n > 0 && n <= 100;
const sum = (nums: number[]) => nums.reduce((a, b) => a + b, 0);
const vat = (gross: number, bps: number) => Math.round((gross * bps) / (10000 + bps));
export const DEMO_ADDRESSES = [
  { id: "glasgow", label: "Demo Glasgow address", address: "Illustrative address A · Glasgow, UK" },
  { id: "london", label: "Demo London address", address: "Illustrative address B · London, UK" },
] as const;
export const SHIPPING = {
  standard: { label: "Standard · 2–3 working days", minor: 395 },
  express: { label: "Express · 1–2 working days", minor: 695 },
} as const;
export type Shipping = keyof typeof SHIPPING;
export type OrderStatus =
  "pending" | "confirmed" | "processing" | "dispatched" | "delivered" | "cancelled" | "returned";
export type CartItem = { slug: string; quantity: number };
export type DemoAccount = { id: string; name: string; email: string; addresses: string[] };
export type RetailLine = {
  id: string;
  slug: string;
  title: string;
  productId: string;
  supplierId: string;
  lotId: string;
  agreementId: string;
  sku: string;
  location: string;
  terms: "consignment" | "purchase";
  agreed: Money;
  priceId: string;
  quantity: number;
  unitGross: number;
  vatBps: number;
  discount: number;
  gross: number;
  tax: number;
  dispatched: number;
  cancelled: number;
  returned: number;
  refunded: number;
  requested: number;
  refundableUnits: number[];
  landedUnitMinor?: number; // indicative price quote cost per unit
  costId: string;
  costSlots: number[];
  costUnits: number[]; // exact historical distributed cost in order currency
};
export type RetailOrder = {
  id: string;
  trade?: {
    quoteId: string;
    currency: "GBP" | "EUR";
    po: string;
    terms: number;
    country: string;
    fxBps: number;
  };
  requestId: string;
  customerId: string;
  status: OrderStatus;
  date: string;
  addressId: string;
  shipping: Shipping;
  shippingMinor: number;
  shippingTax: number;
  discount: number;
  gross: number;
  tax: number;
  tracking: string[];
  lines: RetailLine[];
  events: { at: string; summary: string }[];
};
export type RetailState = {
  workspace: Workspace;
  catalog: Record<string, string>;
  basket: CartItem[];
  wishlist: string[];
  orders: RetailOrder[];
  accounts: DemoAccount[];
  accountId: string;
  revision: number;
  portal: PortalData;
  trade: TradeData;
  finance: FinanceData;
};
export function initialRetail(workspace = demoWorkspace()): RetailState {
  return {
    workspace,
    catalog: {},
    basket: [],
    wishlist: [],
    orders: [],
    accounts: [
      {
        id: "DEMO-CUSTOMER-1",
        name: "Demo Customer",
        email: "customer@example.invalid",
        addresses: ["glasgow", "london"],
      },
    ],
    accountId: "",
    revision: 0,
    trade: { buyers: [], quotes: [], policies: {}, rules: {} },
    finance: emptyFinance(),
    portal: { applications: {}, details: {}, acceptances: [], messages: [], sampleLoaded: false },
  };
}
export const isUnique = (p: Product) =>
  Boolean(p.unique) || p.slug.includes("wall-art") || p.slug.includes("wall-hanging");
// Generate controlled fixture stock through the existing approval/import/receipt/pricing commands.
// Never turn a public showcase item into genuine inventory.
export function seedProduct(state: RetailState, slug: string, at: string): RetailState {
  if (state.catalog[slug]) return state;
  const p = getProduct(slug);
  check(p, "Unknown demonstration product.");
  let workspace = state.workspace;
  const run = (cmd: Command) => {
    workspace = applyCommand(workspace, "admin", cmd, at);
  };
  const key = p.makerId;
  const email = "retail-" + key + "@example.invalid";
  let supplier = workspace.suppliers.find((x) => x.email === email);
  if (!supplier) {
    run({
      type: "register",
      supplier: {
        name: "Synthetic " + key,
        brand: "Demo " + (getMaker(key)?.craft ?? "Craft") + " studio",
        email,
        phone: "DEMO-RETAIL",
        district: "Illustrative Sri Lankan region",
        locale: "en",
      },
    });
    supplier = workspace.suppliers.at(-1)!;
    run({ type: "verify", id: supplier.id, status: "approved" });
    run({
      type: "agreement",
      id: supplier.id,
      terms: p.category === "pottery" || p.category === "woodcraft" ? "purchase" : "consignment",
      effectiveDate: "2026-01-01",
    });
    run({ type: "approveAgreement", id: workspace.agreements.at(-1)!.id });
  }
  const quantity = isUnique(p) ? 1 : 6;
  const net = Math.round(p.pricePence / 1.2);
  const agreed = { currency: "GBP" as const, minor: Math.max(1, Math.floor(net * 0.45)) };
  run({
    type: "submit",
    product: {
      supplierId: supplier.id,
      name: p.name,
      collection: p.category,
      quantity,
      minimum: agreed,
      consent: true,
    },
  });
  const productId = workspace.submissions.at(-1)!.id;
  run({ type: "review", id: productId, decision: "approved" });
  run({ type: "supplierPrice", id: productId, amount: agreed });
  workspace = prepareDemoStock(workspace, productId, quantity, net, isUnique(p), at);
  run({ type: "publish", id: productId });
  return { ...state, workspace, catalog: { ...state.catalog, [slug]: productId } };
}
// Used only by controlled, labelled demonstration examples; not a production receiving path.
export function prepareDemoStock(
  workspace: Workspace,
  productId: string,
  quantity: number,
  net: number,
  unique: boolean,
  at: string,
): Workspace {
  const run = (cmd: Command) => {
    workspace = applyCommand(workspace, "admin", cmd, at);
  };
  run({
    type: "operation",
    command: {
      kind: "shipment",
      reference: "DEMO-RETAIL-" + productId,
      agent: "Demo shipping agent",
      tracking: "DEMO-IMPORT-" + productId,
      eta: at.slice(0, 10),
    },
  });
  const shipmentId = workspace.operations.shipments.at(-1)!.id;
  run({
    type: "operation",
    command: {
      kind: "line",
      shipmentId,
      productId,
      quantity,
      weight: quantity * 500,
      volume: quantity * 1000,
      commodityCode: "DEMO",
      unique,
    },
  });
  const lineId = workspace.operations.shipments.at(-1)!.lines[0]!.id;
  for (const kind of ["Commercial invoice", "Packing list", "Customs declaration"] as const) {
    run({
      type: "operation",
      command: {
        kind: "document",
        shipmentId,
        document: { kind, reference: "DEMO-" + kind + "-" + productId },
      },
    });
  }
  for (const status of ["dispatched", "in-transit", "customs", "arrived"] as const)
    run({ type: "operation", command: { kind: "advance", shipmentId, status } });
  run({
    type: "operation",
    command: {
      kind: "receipt",
      shipmentId,
      lineId,
      reference: "DEMO-RECEIPT-" + productId,
      received: quantity,
      shortage: 0,
      barcode: "DEMO-BARCODE-" + productId,
      location: "Glasgow demo shelf",
    },
  });
  const lotId = workspace.operations.lots.at(-1)!.id;
  run({
    type: "operation",
    command: {
      kind: "move",
      lotId,
      from: "inspection",
      to: "available",
      quantity,
      reason: "Synthetic retail inspection passed",
    },
  });
  run({ type: "operation", command: { kind: "advance", shipmentId, status: "closed" } });
  run({
    type: "operation",
    command: { kind: "cost", shipmentId, costKind: "final", fx: [], expenses: [] },
  });
  const costId = workspace.operations.costs.at(-1)!.id;
  for (const channel of ["retail", "wholesale"] as const) {
    run({
      type: "operation",
      command: {
        kind: "price",
        input: {
          productId,
          costId,
          lineId,
          channel,
          method: "manual",
          value: channel === "retail" ? net : Math.round(net * 0.8),
          vatBps: 2000,
          promoBps: 0,
          minimumMarginBps: 1000,
        },
      },
    });
    run({
      type: "operation",
      command: {
        kind: "approvePrice",
        priceId: workspace.operations.prices.at(-1)!.id,
        reason: "Synthetic demonstration price",
      },
    });
  }
  return workspace;
}
export function offer(state: RetailState, slug: string) {
  const product = sessionProduct(state, slug);
  if (!product) return undefined;
  const productId = state.catalog[slug];
  if (!productId)
    return { available: isUnique(product) ? 1 : 6, unitGross: product.pricePence, seeded: false };
  const p = state.workspace.submissions.find((p) => p.id === productId);
  const prices = approvedSellingPrices(state.workspace.operations, productId);
  if (
    !p ||
    p.status !== "published" ||
    !prices ||
    !state.workspace.suppliers.some((s) => s.id === p.supplierId && s.status === "approved") ||
    !state.workspace.collections.some((c) => c.id === p.collection && c.status === "published")
  )
    return { available: 0, unitGross: p?.retail?.minor ?? product.pricePence, seeded: true };
  return {
    available: sum(
      state.workspace.operations.lots
        .filter((l) => l.lineId === prices.retail.lineId && l.productId === productId)
        .map((l) => l.balances.available),
    ),
    unitGross: prices.retail.promoGrossMinor,
    seeded: true,
    price: prices.retail,
  };
}
export function setBasket(
  state: RetailState,
  slug: string,
  quantity: number,
  at: string,
): RetailState {
  check(Number.isInteger(quantity) && quantity >= 0 && quantity <= 100, "Invalid basket quantity.");
  if (quantity === 0)
    return {
      ...state,
      basket: state.basket.filter((l) => l.slug !== slug),
      revision: state.revision + 1,
    };
  const next = seedProduct(state, slug, at);
  const current = offer(next, slug);
  check(current && quantity <= current.available, "Not enough demonstration stock.");
  return {
    ...next,
    basket: [...next.basket.filter((l) => l.slug !== slug), { slug, quantity }],
    revision: next.revision + 1,
  };
}
export function quote(state: RetailState, code: string, shipping: Shipping) {
  check(Object.hasOwn(SHIPPING, shipping), "Invalid delivery option.");
  const normalized = code.trim().toUpperCase();
  check(!normalized || normalized === "DEMO10", "Unknown demonstration discount code.");
  const lines = state.basket.map((b) => {
    const o = offer(state, b.slug);
    check(
      o?.price && isQty(b.quantity) && b.quantity <= o.available,
      "Stock or approved price has changed.",
    );
    return {
      ...b,
      unitGross: o.unitGross,
      priceId: o.price.id,
      vatBps: o.price.vatBps,
      base: b.quantity * o.unitGross,
    };
  });
  check(lines.length, "Basket is empty.");
  const subtotal = sum(lines.map((l) => l.base));
  const discount = normalized ? Math.round(subtotal / 10) : 0;
  const allocated = allocateMinor(
    discount,
    lines.map((l) => l.base),
  );
  const quoted = lines.map((l, i) => ({
    ...l,
    discount: allocated[i]!,
    gross: l.base - allocated[i]!,
    tax: vat(l.base - allocated[i]!, l.vatBps),
  }));
  const shippingMinor = SHIPPING[shipping].minor;
  const tax = sum(quoted.map((l) => l.tax)) + vat(shippingMinor, 2000);
  const gross = subtotal - discount + shippingMinor;
  return {
    lines: quoted,
    subtotal,
    discount,
    shippingMinor,
    tax,
    gross,
    signature: JSON.stringify({ lines: quoted, shipping, normalized, gross }),
  };
}
function move(
  workspace: Workspace,
  lotId: string,
  from: StockState,
  to: StockState,
  quantity: number,
  reason: string,
  at: string,
) {
  return applyCommand(
    workspace,
    "admin",
    { type: "operation", command: { kind: "move", lotId, from, to, quantity, reason } },
    at,
  );
}
function audit(workspace: Workspace, action: string, target: string, at: string): Workspace {
  return {
    ...workspace,
    audit: [
      ...workspace.audit,
      { id: workspace.audit.length + 1, actor: "admin", action, target, at },
    ],
  };
}
export function placeOrder(
  state: RetailState,
  input: {
    requestId: string;
    signature: string;
    code: string;
    shipping: Shipping;
    addressId: string;
  },
  at: string,
): RetailState {
  const prior = state.orders.find((o) => o.requestId === input.requestId);
  if (prior) return state; // idempotent within this isolated demo session
  check(input.requestId === "DEMO-CHECKOUT-" + state.revision, "Checkout session expired.");
  check(
    DEMO_ADDRESSES.some((a) => a.id === input.addressId),
    "Choose a synthetic UK address.",
  );
  if (state.accountId)
    check(
      state.accounts.find((a) => a.id === state.accountId)?.addresses.includes(input.addressId),
      "Address is not in the demo account.",
    );
  const q = quote(state, input.code, input.shipping);
  check(q.signature === input.signature, "Price or basket changed; review the current quote.");
  const next = reserveQuotedOrder(
    state,
    {
      ...q,
      requestId: input.requestId,
      customerId: state.accountId || "DEMO-GUEST",
      addressId: input.addressId,
      shipping: input.shipping,
      shippingTax: vat(q.shippingMinor, 2000),
    },
    at,
  );
  return { ...next, basket: [] };
}
// Internal shared reservation engine: input is derived from validated retail or trade quote,
// never a direct browser/API payload. Stage 4B must add transactional locking.
export type ReservationInput = Pick<
  RetailOrder,
  | "requestId"
  | "customerId"
  | "addressId"
  | "shipping"
  | "shippingMinor"
  | "shippingTax"
  | "discount"
  | "gross"
  | "tax"
  | "trade"
> & {
  lines: {
    slug: string;
    quantity: number;
    priceId: string;
    unitGross: number;
    vatBps: number;
    discount: number;
    gross: number;
    tax: number;
    landedUnitMinor?: number;
  }[];
};
export function reserveQuotedOrder(
  state: RetailState,
  input: ReservationInput,
  at: string,
): RetailState {
  if (state.orders.some((o) => o.requestId === input.requestId)) return state;
  check(input.lines.length && input.lines.every((l) => isQty(l.quantity)), "Invalid allocation.");
  let workspace = state.workspace;
  const id = "HOS-DEMO-" + String(state.orders.length + 1).padStart(5, "0");
  const lines: RetailLine[] = [];
  for (const item of input.lines) {
    const pid = state.catalog[item.slug]!;
    const product = workspace.submissions.find((p) => p.id === pid);
    const currentPrice = approvedSellingPrices(workspace.operations, pid)?.[
      input.trade ? "wholesale" : "retail"
    ];
    check(
      product?.status === "published" &&
        workspace.suppliers.some((s) => s.id === product.supplierId && s.status === "approved") &&
        workspace.collections.some(
          (c) => c.id === product.collection && c.status === "published",
        ) &&
        currentPrice?.id === item.priceId,
      "Approved price changed or stock unavailable.",
    );
    const lots = workspace.operations.lots.filter(
      (l) => l.productId === pid && l.lineId === currentPrice!.lineId && l.balances.available > 0,
    );
    let remaining = item.quantity;
    const allocations = lots.flatMap((l) => {
      const quantity = Math.min(remaining, l.balances.available);
      remaining -= quantity;
      return quantity ? [{ lot: l, quantity }] : [];
    });
    check(remaining === 0, "Insufficient stock.");
    const discounts = allocateMinor(
      item.discount,
      allocations.map((a) => a.quantity),
    );
    const taxes = allocateMinor(
      item.tax,
      allocations.map((a, i) => a.quantity * item.unitGross - discounts[i]!),
    );
    allocations.forEach(({ lot, quantity }, i) => {
      const gross = quantity * item.unitGross - discounts[i]!;
      const refundableUnits = allocateMinor(gross, Array(quantity).fill(1));
      const line: RetailLine = {
        id: id + "-" + (lines.length + 1),
        slug: item.slug,
        title: product.name,
        productId: pid,
        supplierId: lot.supplierId,
        lotId: lot.id,
        agreementId: lot.agreementId,
        sku: lot.sku,
        location: lot.location,
        terms: lot.terms,
        agreed: { ...lot.agreed },
        priceId: item.priceId,
        quantity,
        unitGross: item.unitGross,
        vatBps: item.vatBps,
        discount: discounts[i]!,
        gross,
        tax: taxes[i]!,
        dispatched: 0,
        cancelled: 0,
        returned: 0,
        refunded: 0,
        requested: 0,
        refundableUnits,
        ...costSlots(
          state,
          workspace.operations,
          lot,
          currentPrice!,
          quantity,
          input.trade?.fxBps ?? 10000,
          lines.filter((l) => l.lotId === lot.id).flatMap((l) => l.costSlots),
        ),
        ...(item.landedUnitMinor === undefined ? {} : { landedUnitMinor: item.landedUnitMinor }),
      };
      workspace = move(workspace, lot.id, "available", "reserved", quantity, "Order " + id, at);
      lines.push(line);
    });
  }
  const order: RetailOrder = {
    id,
    requestId: input.requestId,
    customerId: input.customerId,
    ...(input.trade ? { trade: { ...input.trade } } : {}),
    status: "pending",
    date: at,
    addressId: input.addressId,
    shipping: input.shipping,
    shippingMinor: input.shippingMinor,
    shippingTax: input.shippingTax,
    discount: input.discount,
    gross: input.gross,
    tax: input.tax,
    tracking: [],
    lines,
    events: [{ at, summary: "Simulated checkout; stock reserved. No payment taken." }],
  };
  return {
    ...state,
    workspace: audit(workspace, "demo-order", id, at),
    orders: [...state.orders, order],
    revision: state.revision + 1,
  };
}
export type OrderAction =
  | { kind: "confirm" | "process" | "deliver" }
  | { kind: "dispatch" | "cancel" | "return"; lineId: string; quantity: number };
function reconcileStatus(o: RetailOrder) {
  const total = sum(o.lines.map((l) => l.quantity - l.cancelled));
  const sent = sum(o.lines.map((l) => l.dispatched));
  if (!total) o.status = "cancelled";
  else if (o.status === "delivered" && sum(o.lines.map((l) => l.returned)) === sent)
    o.status = "returned";
  else if (sent === total && ["processing", "confirmed"].includes(o.status))
    o.status = "dispatched";
}
export function manageOrder(
  state: RetailState,
  role: StaffRole,
  id: string,
  action: OrderAction,
  at: string,
): RetailState {
  check(role === "admin", "Permission denied.");
  state = syncFinance(state);
  const next = structuredClone(state);
  const previous = state.orders.find((x) => x.id === id);
  const o = next.orders.find((x) => x.id === id);
  check(o, "Unknown order.");
  const l = "lineId" in action ? o.lines.find((x) => x.id === action.lineId) : undefined;
  let summary: string = action.kind;
  if (action.kind === "confirm") {
    check(o.status === "pending", "Order not pending.");
    o.status = "confirmed";
  } else if (action.kind === "process") {
    check(o.status === "confirmed", "Confirm first.");
    o.status = "processing";
  } else if (action.kind === "deliver") {
    check(o.status === "dispatched", "Dispatch all remaining items first.");
    o.status = "delivered";
  } else if ("quantity" in action) {
    const n = action.quantity;
    check(l && isQty(n), "Invalid line or quantity.");
    const outstanding = l.quantity - l.dispatched - l.cancelled;
    if (action.kind === "dispatch") {
      check(
        o.status === "processing" && n <= outstanding,
        "Insufficient reserved units or order not processing.",
      );
      next.workspace = move(next.workspace, l.lotId, "reserved", "sold", n, "Dispatch " + id, at);
      l.dispatched += n;
      o.tracking.push("DEMO-TRACK-" + id + "-" + (o.tracking.length + 1));
    } else if (action.kind === "cancel") {
      check(
        ["pending", "confirmed", "processing"].includes(o.status) && n <= outstanding,
        "Only unshipped units can be cancelled.",
      );
      next.workspace = move(
        next.workspace,
        l.lotId,
        "reserved",
        "available",
        n,
        "Cancel " + id,
        at,
      );
      l.refunded += sum(
        l.refundableUnits.slice(l.quantity - l.cancelled - n, l.quantity - l.cancelled),
      );
      l.cancelled += n;
    } else {
      check(
        o.status === "delivered" && n <= l.requested && n <= l.dispatched - l.returned,
        "Approved return requires a requested delivered quantity.",
      );
      next.workspace = move(
        next.workspace,
        l.lotId,
        "sold",
        "returned",
        n,
        "Receive return " + id,
        at,
      );
      l.refunded += sum(l.refundableUnits.slice(l.returned, l.returned + n));
      l.requested -= n;
      l.returned += n;
    }
    summary = action.kind + " " + n + " × " + l.title;
  }
  reconcileStatus(o);
  o.events.push({ at, summary });
  next.workspace = audit(next.workspace, action.kind, id, at);
  return recordOrderFinance(next, previous!, o, action, at);
}
export function requestReturn(
  state: RetailState,
  id: string,
  lineId: string,
  quantity: number,
  at: string,
): RetailState {
  const next = structuredClone(state);
  const o = next.orders.find(
    (o) => !o.trade && o.id === id && o.customerId === (state.accountId || "DEMO-GUEST"),
  );
  check(o?.status === "delivered", "Delivered order belonging to this demo customer required.");
  const l = o.lines.find((l) => l.id === lineId);
  check(
    l && isQty(quantity) && quantity <= l.dispatched - l.returned - l.requested,
    "Invalid return quantity.",
  );
  l.requested += quantity;
  o.events.push({ at, summary: "Synthetic return requested" });
  return next;
}
export function supplierSales(state: RetailState, supplierId: string) {
  return state.orders.flatMap((o) =>
    o.lines
      .filter((l) => l.supplierId === supplierId && l.dispatched > 0)
      .map((l) => ({
        productId: l.productId,
        lotId: l.lotId,
        agreementId: l.agreementId,
        quantity: l.dispatched - l.returned,
        agreed: { ...l.agreed },
        earnings: {
          currency: l.agreed.currency,
          minor: l.terms === "consignment" ? (l.dispatched - l.returned) * l.agreed.minor : 0,
        },
        terms: l.terms,
      })),
  );
}
// No client may submit an arbitrary price, supplier, customer or stock allocation to a future API.
// Server adapter must authenticate and scope account/role, hold a transactional stock lock,
// use a durable unique request key and verify quote/policy/availability within that transaction.
