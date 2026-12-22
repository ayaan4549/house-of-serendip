import { demoCustomerCollected } from "@/modules/finance/finance";
import { sessionProducts, sessionProduct } from "@/modules/media/catalogue";
// Stage 7: synthetic trade rules. No authentication, real credit, tax determination or payments.
import { PRODUCTS } from "@/data/products";
import { approvedSellingPrices } from "@/modules/admin/operations";
import type { StaffRole } from "@/modules/admin/model";
import {
  isUnique,
  seedProduct,
  reserveQuotedOrder,
  type RetailState,
  type RetailOrder,
} from "@/modules/commerce/retail";

export const countries = ["GB", "IE", "DE", "FR", "NL", "IT", "ES"] as const;
export type Country = (typeof countries)[number];
export const countryNames: Record<Country, string> = {
  GB: "United Kingdom",
  IE: "Ireland",
  DE: "Germany",
  FR: "France",
  NL: "Netherlands",
  IT: "Italy",
  ES: "Spain",
};
export const businessTypes = [
  "Gift shop / retailer",
  "Gallery / interior design",
  "Hotel / hospitality",
  "Distributor",
] as const;
type Terms = 0 | 14 | 30;
type Currency = "GBP" | "EUR";
export type Buyer = {
  id: string;
  business: string;
  type: (typeof businessTypes)[number];
  country: Country;
  registration: string;
  vatReference: string;
  address: string;
  email: string;
  status: "pending" | "approved" | "rejected" | "suspended";
  verified: boolean;
  terms: Terms;
  limit: number;
  discountBps: number;
  version: number;
};
export type Policy = {
  currency: Currency;
  fxBps: number;
  taxBps: number;
  shippingMinor: number;
  minimumMinor: number;
  version: number;
};
type Requested = { slug: string; quantity: number };
type QuoteLine = Requested & {
  title: string;
  priceId: string;
  unitBase: number;
  unitNet: number;
  unitTax: number;
  costMinor: number;
  allocated: number;
  marginBps: number;
};
export type TradeQuote = {
  id: string;
  buyerId: string;
  requested: Requested[];
  status: "requested" | "approved" | "accepted" | "converted" | "closed" | "rejected";
  at: string;
  approvedAt?: string;
  acceptedAt?: string;
  policy?: Policy;
  buyerVersion?: number;
  terms?: Terms;
  po?: string;
  lines: QuoteLine[];
  shippingCharged: boolean;
};
export type ProductRule = {
  pack: number;
  minimum: number;
  tierQuantity: number;
  tierBps: number;
  version: number;
};
export type TradeData = {
  buyers: Buyer[];
  quotes: TradeQuote[];
  policies: Partial<Record<Country, Policy>>;
  rules: Record<string, ProductRule>;
};
export function productRule(s: RetailState, slug: string): ProductRule {
  const p = sessionProduct(s, slug);
  check(p, "Unknown product.");
  return (
    s.trade.rules[slug] ??
    (isUnique(p)
      ? { pack: 1, minimum: 1, tierQuantity: 1, tierBps: 0, version: 1 }
      : { pack: 2, minimum: 2, tierQuantity: 4, tierBps: 500, version: 1 })
  );
}
export function configureProductRule(
  s: RetailState,
  role: StaffRole,
  slug: string,
  input: Omit<ProductRule, "version">,
  at: string,
) {
  admin(role);
  const p = sessionProduct(s, slug);
  check(p && !isUnique(p), "One-of-one rules cannot be changed.");
  check(
    integer(input.pack, 1, 100) &&
      integer(input.minimum, input.pack, 100) &&
      input.minimum % input.pack === 0 &&
      integer(input.tierQuantity, input.minimum, 100) &&
      input.tierQuantity % input.pack === 0 &&
      integer(input.tierBps, 0, 2000),
    "Invalid wholesale pack or volume rule.",
  );
  return audit(
    {
      ...s,
      trade: {
        ...s.trade,
        rules: {
          ...s.trade.rules,
          [slug]: { ...input, version: productRule(s, slug).version + 1 },
        },
      },
    },
    "demo-trade-product-rule",
    slug,
    at,
  );
}
export function adminPriceList(s: RetailState, role: StaffRole) {
  admin(role);
  return sessionProducts(s).flatMap((p) => {
    const o = priceFor(s, p.slug);
    return o
      ? [
          {
            slug: p.slug,
            title: p.name,
            priceId: o.price.id,
            net: o.price.promoNetMinor,
            cost: o.price.costMinor,
            margin: o.price.marginBps,
            available: o.available,
            unique: isUnique(p),
            rule: productRule(s, p.slug),
          },
        ]
      : [];
  });
}
const check: (condition: unknown, message: string) => asserts condition = (condition, message) => {
  if (!condition) throw new Error(message);
};
const integer = (n: number, min: number, max: number) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const rounded = (n: number, bps: number) => Math.round((n * bps) / 10000);
const admin = (role: StaffRole) =>
  check(role === "admin", "Only the simulated administrator may manage trade.");
function audit(
  s: RetailState,
  action: string,
  target: string,
  at: string,
  actor: StaffRole | "trade-buyer" = "admin",
): RetailState {
  return {
    ...s,
    workspace: {
      ...s.workspace,
      audit: [
        ...s.workspace.audit,
        { id: s.workspace.audit.length + 1, actor, action, target, at },
      ],
    },
  };
}
function buyer(s: RetailState, id: string, approved = false) {
  const b = s.trade.buyers.find((x) => x.id === id);
  check(
    b && (!approved || (b.status === "approved" && b.verified)),
    "Approved trade account required.",
  );
  return b;
}
export function countryPolicy(s: RetailState, country: Country): Policy {
  check(countries.includes(country), "Unsupported demonstration destination.");
  return (
    s.trade.policies[country] ?? {
      currency: country === "GB" ? "GBP" : "EUR",
      fxBps: country === "GB" ? 10000 : 11500,
      taxBps: country === "GB" ? 2000 : 0,
      shippingMinor: country === "GB" ? 995 : 1995,
      minimumMinor: country === "GB" ? 2500 : 3000,
      version: 1,
    }
  );
}
export function configureCountry(
  s: RetailState,
  role: StaffRole,
  country: Country,
  input: Pick<Policy, "fxBps" | "taxBps" | "shippingMinor" | "minimumMinor">,
  at: string,
) {
  admin(role);
  const previous = countryPolicy(s, country);
  check(
    integer(input.fxBps, 5000, 30000) &&
      (country !== "GB" || input.fxBps === 10000) &&
      integer(input.taxBps, 0, 3000) &&
      integer(input.shippingMinor, 0, 100000) &&
      integer(input.minimumMinor, 1, 1000000),
    "Invalid illustrative country settings.",
  );
  return audit(
    {
      ...s,
      trade: {
        ...s.trade,
        policies: {
          ...s.trade.policies,
          [country]: { ...previous, ...input, version: previous.version + 1 },
        },
      },
    },
    "demo-trade-country",
    country,
    at,
  );
}
export function registerTrade(
  s: RetailState,
  type: Buyer["type"],
  country: Country,
  vat: boolean,
  at: string,
): RetailState {
  check(
    businessTypes.includes(type) && countries.includes(country) && typeof vat === "boolean",
    "Select a demonstration business type and country.",
  );
  const n = s.trade.buyers.length + 1,
    id = "TRADE-DEMO-" + String(n).padStart(3, "0");
  const b: Buyer = {
    id,
    business: "Demo Trade Business " + n,
    type,
    country,
    registration: "DEMO-REG-" + n,
    vatReference: vat ? "DEMO-VAT-" + n : "Not registered (demo)",
    address: "Synthetic delivery address " + n + " · " + countryNames[country],
    email: "trade-demo-" + n + "@example.invalid",
    status: "pending",
    verified: false,
    terms: 0,
    limit: 0,
    discountBps: 0,
    version: 1,
  };
  return audit(
    { ...s, trade: { ...s.trade, buyers: [...s.trade.buyers, b] } },
    "demo-trade-application",
    id,
    at,
    "trade-buyer",
  );
}
export function reviewTrade(
  s: RetailState,
  role: StaffRole,
  id: string,
  status: Buyer["status"],
  at: string,
): RetailState {
  admin(role);
  const b = buyer(s, id);
  check(["approved", "rejected", "suspended"].includes(status), "Invalid trade decision.");
  return audit(
    {
      ...s,
      trade: {
        ...s.trade,
        buyers: s.trade.buyers.map((x) =>
          x.id === id
            ? { ...b, status, verified: status === "approved", version: b.version + 1 }
            : x,
        ),
      },
    },
    "demo-trade-" + status,
    id,
    at,
  );
}
export function setTradeTerms(
  s: RetailState,
  role: StaffRole,
  id: string,
  input: { terms: Terms; limit: number; discountBps: number },
  at: string,
): RetailState {
  admin(role);
  const b = buyer(s, id, true);
  check(
    [0, 14, 30].includes(input.terms) &&
      integer(input.limit, 0, 10000000) &&
      integer(input.discountBps, 0, 2000),
    "Invalid illustrative agreement.",
  );
  return audit(
    {
      ...s,
      trade: {
        ...s.trade,
        buyers: s.trade.buyers.map((x) =>
          x.id === id ? { ...b, ...input, version: b.version + 1 } : x,
        ),
      },
    },
    "demo-trade-terms",
    id,
    at,
  );
}
// Stock and approved price list are the exact same catalogue and lot source as retail.
function priceFor(s: RetailState, slug: string) {
  const pid = s.catalog[slug],
    p = s.workspace.submissions.find((x) => x.id === pid);
  const prices = pid ? approvedSellingPrices(s.workspace.operations, pid, false) : undefined;
  if (
    !p ||
    p.status !== "published" ||
    !prices ||
    !s.workspace.suppliers.some((x) => x.id === p.supplierId && x.status === "approved") ||
    !s.workspace.collections.some((c) => c.id === p.collection && c.status === "published")
  )
    return undefined;
  return {
    price: prices.wholesale,
    available: sum(
      s.workspace.operations.lots
        .filter((l) => l.productId === pid && l.lineId === prices.wholesale.lineId)
        .map((l) => l.balances.available),
    ),
  };
}
export function loadTradeCatalogue(s: RetailState, id: string, at: string): RetailState {
  buyer(s, id, true);
  // Controlled sample receipts use the existing importer, QC, costing and pricing commands.
  return PRODUCTS.reduce((next, p) => seedProduct(next, p.slug, at), s);
}
function linePrice(s: RetailState, b: Buyer, policy: Policy, line: Requested): QuoteLine {
  const p = sessionProduct(s, line.slug),
    offer = priceFor(s, line.slug);
  check(p && offer, "No published wholesale price for selected product.");
  const rule = productRule(s, p.slug),
    pack = rule.pack;
  check(
    integer(line.quantity, rule.minimum, 100) &&
      line.quantity % pack === 0 &&
      (!isUnique(p) || line.quantity === 1),
    "Quantity must meet pack and unique artwork rules.",
  );
  const tier = line.quantity >= rule.tierQuantity ? rule.tierBps : 0;
  const base = offer.price.promoNetMinor,
    discounted = rounded(base, 10000 - tier - b.discountBps);
  const unitBase = rounded(base, policy.fxBps),
    unitNet = rounded(discounted, policy.fxBps),
    costMinor = rounded(offer.price.costMinor, policy.fxBps);
  const marginBps = Math.floor(((unitNet - costMinor) * 10000) / unitNet);
  check(
    unitNet > 0 && unitNet >= costMinor && marginBps >= offer.price.minimumMarginBps,
    "Discount fails minimum margin; administrator must revise the price or terms.",
  );
  return {
    slug: line.slug,
    title: p.name,
    quantity: line.quantity,
    priceId: offer.price.id,
    unitBase,
    unitNet,
    unitTax: rounded(unitNet, policy.taxBps),
    costMinor,
    allocated: 0,
    marginBps,
  };
}
export function tradeCatalogue(s: RetailState, id: string) {
  const b = buyer(s, id, true),
    policy = countryPolicy(s, b.country);
  return sessionProducts(s).flatMap((p) => {
    const o = priceFor(s, p.slug);
    if (!o) return [];
    const rule = productRule(s, p.slug),
      pack = rule.pack;
    try {
      const item = linePrice(s, b, policy, { slug: p.slug, quantity: rule.minimum });
      let tier: number | undefined;
      if (!isUnique(p))
        try {
          tier = linePrice(s, b, policy, { slug: p.slug, quantity: rule.tierQuantity }).unitNet;
        } catch {
          /* hide unauthorised tier */
        }
      return [
        {
          slug: p.slug,
          title: p.name,
          category: p.category,
          available: o.available,
          pack,
          minimum: rule.minimum,
          unitNet: item.unitNet,
          tierUnitNet: tier,
          tierQuantity: rule.tierQuantity,
          currency: policy.currency,
        },
      ];
    } catch {
      return [];
    }
  });
}
export function requestQuote(
  s: RetailState,
  id: string,
  requested: Requested[],
  at: string,
): RetailState {
  const b = buyer(s, id, true),
    policy = countryPolicy(s, b.country);
  check(
    requested.length > 0 &&
      requested.length <= sessionProducts(s).length &&
      new Set(requested.map((l) => l.slug)).size === requested.length,
    "Select distinct catalogue items.",
  );
  const lines = requested.map((l) => linePrice(s, b, policy, l));
  check(
    sum(lines.map((l) => l.quantity * l.unitNet)) >= policy.minimumMinor,
    "Net merchandise value is below minimum order.",
  );
  const q: TradeQuote = {
    id: "QUOTE-DEMO-" + String(s.trade.quotes.length + 1).padStart(3, "0"),
    buyerId: id,
    requested: requested.map((l) => ({ slug: l.slug, quantity: l.quantity })),
    status: "requested",
    at,
    lines: [],
    shippingCharged: false,
  };
  return audit(
    { ...s, trade: { ...s.trade, quotes: [...s.trade.quotes, q] } },
    "demo-trade-quote-request",
    q.id,
    at,
    "trade-buyer",
  );
}
function quoteById(s: RetailState, id: string) {
  const q = s.trade.quotes.find((x) => x.id === id);
  check(q, "Unknown demonstration quote.");
  return q;
}
function replaceQuote(s: RetailState, q: TradeQuote) {
  return {
    ...s,
    trade: { ...s.trade, quotes: s.trade.quotes.map((x) => (x.id === q.id ? q : x)) },
  };
}
export function approveQuote(s: RetailState, role: StaffRole, id: string, at: string): RetailState {
  admin(role);
  const q = quoteById(s, id),
    b = buyer(s, q.buyerId, true),
    policy = countryPolicy(s, b.country);
  check(q.status === "requested", "Only requested quotes can be approved.");
  const lines = q.requested.map((l) => linePrice(s, b, policy, l));
  check(
    sum(lines.map((l) => l.quantity * l.unitNet)) >= policy.minimumMinor,
    "Net merchandise value is below minimum order.",
  );
  return audit(
    replaceQuote(s, {
      ...q,
      lines,
      policy: { ...policy },
      buyerVersion: b.version,
      terms: b.terms,
      status: "approved",
      approvedAt: at,
    }),
    "demo-trade-quote-approved",
    id,
    at,
  );
}
export function rejectQuote(s: RetailState, role: StaffRole, id: string, at: string): RetailState {
  admin(role);
  const q = quoteById(s, id);
  check(q.status === "requested" || q.status === "approved", "Quote cannot be rejected.");
  return audit(replaceQuote(s, { ...q, status: "rejected" }), "demo-trade-quote-rejected", id, at);
}
export function acceptQuote(s: RetailState, buyerId: string, id: string, at: string): RetailState {
  const b = buyer(s, buyerId, true),
    q = quoteById(s, id);
  check(
    q.buyerId === buyerId && q.status === "approved" && q.buyerVersion === b.version,
    "Approved current quote belonging to this account required.",
  );
  return audit(
    replaceQuote(s, {
      ...q,
      status: "accepted",
      acceptedAt: at,
      po: "PO-DEMO-" + id.split("-").at(-1),
    }),
    "demo-trade-quote-accepted",
    id,
    at,
    "trade-buyer",
  );
}
export function quoteTotals(q: TradeQuote) {
  const net = sum(q.lines.map((l) => l.unitNet * l.quantity)),
    tax = sum(q.lines.map((l) => l.unitTax * l.quantity)),
    shipping = q.policy?.shippingMinor ?? 0;
  return {
    net,
    tax,
    shipping,
    gross: net + tax + shipping,
    cost: sum(q.lines.map((l) => l.costMinor * l.quantity)),
  };
}
export function tradeOutstanding(o: RetailOrder, state?: RetailState) {
  return o.status === "cancelled"
    ? 0
    : Math.max(
        0,
        o.gross -
          sum(o.lines.map((l) => l.refunded)) -
          (state ? demoCustomerCollected(state, o.id) : 0),
      );
}
export function buyerBalance(s: RetailState, id: string) {
  return sum(
    s.orders.filter((o) => o.trade && o.customerId === id).map((o) => tradeOutstanding(o, s)),
  );
}
export function allocateQuote(
  s: RetailState,
  role: StaffRole,
  id: string,
  at: string,
): RetailState {
  admin(role);
  const q = quoteById(s, id),
    b = buyer(s, q.buyerId, true),
    policy = q.policy;
  check(
    q.status === "accepted" &&
      policy &&
      q.po &&
      q.terms !== undefined &&
      q.buyerVersion === b.version,
    "Accepted quote and unchanged approved buyer agreement required.",
  );
  const allocation = q.lines.flatMap((l) => {
    const remaining = l.quantity - l.allocated;
    if (!remaining) return [];
    const o = priceFor(s, l.slug);
    check(
      o?.price.id === l.priceId,
      "Approved price version changed; close remaining quote and request a new one.",
    );
    const quantity = Math.min(remaining, o.available);
    return quantity ? [{ ...l, quantity }] : [];
  });
  check(allocation.length, "No shared stock available for this backorder.");
  const lines = allocation.map((l) => ({
    slug: l.slug,
    quantity: l.quantity,
    priceId: l.priceId,
    unitGross: l.unitBase + rounded(l.unitBase, policy.taxBps),
    vatBps: policy.taxBps,
    discount:
      (l.unitBase + rounded(l.unitBase, policy.taxBps) - l.unitNet - l.unitTax) * l.quantity,
    gross: (l.unitNet + l.unitTax) * l.quantity,
    tax: l.unitTax * l.quantity,
    landedUnitMinor: l.costMinor,
  }));
  const shippingMinor = q.shippingCharged ? 0 : policy.shippingMinor,
    gross = sum(lines.map((l) => l.gross)) + shippingMinor;
  // All balances synthetic and unpaid. Credit only for configured credit terms.
  if (q.terms > 0)
    check(buyerBalance(s, b.id) + gross <= b.limit, "Illustrative credit limit exceeded.");
  const count = s.orders.filter((o) => o.trade?.quoteId === id).length;
  const next = reserveQuotedOrder(
    s,
    {
      requestId: id + "-ALLOC-" + (count + 1),
      customerId: b.id,
      addressId: b.address,
      shipping: "standard",
      shippingMinor,
      shippingTax: 0,
      discount: sum(lines.map((l) => l.discount)),
      gross,
      tax: sum(lines.map((l) => l.tax)),
      lines,
      trade: {
        quoteId: id,
        currency: policy.currency,
        po: q.po,
        terms: q.terms,
        country: b.country,
        fxBps: policy.fxBps,
      },
    },
    at,
  );
  const updated = q.lines.map((l) => ({
    ...l,
    allocated: l.allocated + (allocation.find((x) => x.slug === l.slug)?.quantity ?? 0),
  }));
  return audit(
    replaceQuote(next, {
      ...q,
      lines: updated,
      shippingCharged: true,
      status: updated.every((l) => l.allocated === l.quantity) ? "converted" : "accepted",
    }),
    "demo-trade-allocation",
    id,
    at,
  );
}
export function closeBackorder(s: RetailState, role: StaffRole, id: string, at: string) {
  admin(role);
  const q = quoteById(s, id);
  check(q.status === "accepted", "Only an accepted outstanding quote can be closed.");
  return audit(replaceQuote(s, { ...q, status: "closed" }), "demo-trade-close-backorder", id, at);
}
export function requestTradeReturn(
  s: RetailState,
  buyerId: string,
  orderId: string,
  lineId: string,
  quantity: number,
  at: string,
) {
  buyer(s, buyerId, true);
  const o = s.orders.find((o) => o.id === orderId && o.trade && o.customerId === buyerId);
  check(o?.status === "delivered", "Own delivered trade order required.");
  const l = o.lines.find((l) => l.id === lineId);
  check(
    l && integer(quantity, 1, l.dispatched - l.returned - l.requested),
    "Invalid return quantity.",
  );
  const next = structuredClone(s),
    updated = next.orders.find((x) => x.id === orderId)!;
  updated.lines.find((x) => x.id === lineId)!.requested += quantity;
  updated.events.push({ at, summary: "Synthetic trade return requested" });
  return audit(next, "demo-trade-return-request", orderId, at, "trade-buyer");
}
// Explicit buyer-safe projections; never return costs, margins, internal supplier identifiers or other buyers.
export function tradeProjection(s: RetailState, id: string) {
  const b = buyer(s, id);
  const profile = {
    id: b.id,
    business: b.business,
    type: b.type,
    country: b.country,
    registration: b.registration,
    vatReference: b.vatReference,
    address: b.address,
    email: b.email,
    status: b.status,
    verified: b.verified,
    terms: b.terms,
    limit: b.limit,
    discountBps: b.discountBps,
  };
  if (b.status !== "approved" || !b.verified)
    return { profile, catalogue: [], quotes: [], orders: [], balance: 0 };
  return {
    profile,
    catalogue: tradeCatalogue(s, id),
    balance: buyerBalance(s, id),
    quotes: s.trade.quotes
      .filter((q) => q.buyerId === id)
      .map((q) => ({
        id: q.id,
        status: q.status,
        requested: q.requested.map((l) => ({ ...l })),
        at: q.at,
        approvedAt: q.approvedAt,
        acceptedAt: q.acceptedAt,
        po: q.po,
        currency: q.policy?.currency,
        terms: q.terms,
        totals: q.policy
          ? {
              net: quoteTotals(q).net,
              tax: quoteTotals(q).tax,
              shipping: quoteTotals(q).shipping,
              gross: quoteTotals(q).gross,
            }
          : undefined,
        lines: q.lines.map((l) => ({
          slug: l.slug,
          title: l.title,
          quantity: l.quantity,
          allocated: l.allocated,
          unitNet: l.unitNet,
          unitTax: l.unitTax,
        })),
      })),
    orders: s.orders
      .filter((o) => o.trade && o.customerId === id)
      .map((o) => ({
        id: o.id,
        quoteId: o.trade!.quoteId,
        po: o.trade!.po,
        currency: o.trade!.currency,
        terms: o.trade!.terms,
        status: o.status,
        date: o.date,
        shippingMinor: o.shippingMinor,
        gross: o.gross,
        tax: o.tax,
        balance: tradeOutstanding(o, s),
        tracking: [...o.tracking],
        lines: o.lines.map((l) => ({
          id: l.id,
          title: l.title,
          quantity: l.quantity,
          dispatched: l.dispatched,
          cancelled: l.cancelled,
          returned: l.returned,
          requested: l.requested,
          gross: l.gross,
          refunded: l.refunded,
        })),
      })),
  };
}

// Administrator-only quote costing preview, recalculated again at approval.
export function previewQuote(s: RetailState, role: StaffRole, id: string) {
  admin(role);
  const q = quoteById(s, id);
  if (q.status !== "requested") return q;
  const b = buyer(s, q.buyerId, true),
    policy = countryPolicy(s, b.country);
  return { ...q, policy, lines: q.requested.map((l) => linePrice(s, b, policy, l)) };
}
