import { describe, it, expect } from "vitest";
import {
  initialRetail,
  seedProduct,
  offer,
  setBasket,
  manageOrder,
  requestReturn,
  quote,
  placeOrder,
} from "@/modules/commerce/retail";
import { portalProjection } from "@/modules/artisan/portal";
import {
  registerTrade,
  reviewTrade,
  setTradeTerms,
  requestQuote,
  approveQuote,
  acceptQuote,
  allocateQuote,
  tradeProjection,
  tradeCatalogue,
  countryPolicy,
  configureCountry,
  quoteTotals,
  requestTradeReturn,
  tradeOutstanding,
  loadTradeCatalogue,
  closeBackorder,
  configureProductRule,
  adminPriceList,
} from "@/modules/trade/trade";
const at = "2026-12-19T23:40:00Z",
  slug = "batik-sarong",
  uid = "TRADE-DEMO-001",
  qid = "QUOTE-DEMO-001";
function setup(country: "GB" | "DE" = "GB") {
  let s = registerTrade(initialRetail(), "Gift shop / retailer", country, true, at);
  s = reviewTrade(s, "admin", uid, "approved", at);
  return seedProduct(s, slug, at);
}
function accepted(s = setup(), quantity = 4) {
  s = requestQuote(s, uid, [{ slug, quantity }], at);
  s = approveQuote(s, "admin", qid, at);
  return acceptQuote(s, uid, qid, at);
}
describe("Stage 7 shared trade demonstration", () => {
  it("requires approved verified account and admin role; registration is synthetic", () => {
    const s = registerTrade(initialRetail(), "Gift shop / retailer", "GB", true, at);
    expect(tradeProjection(s, uid).profile.email).toMatch(/@example.invalid$/);
    expect(tradeProjection(s, uid).catalogue).toEqual([]);
    expect(() => tradeCatalogue(s, uid)).toThrow();
    expect(() => requestQuote(s, uid, [{ slug, quantity: 4 }], at)).toThrow();
    expect(() => reviewTrade(s, "supplier", uid, "approved", at)).toThrow();
    expect(() =>
      configureCountry(
        s,
        "supplier",
        "GB",
        { fxBps: 10000, taxBps: 2000, shippingMinor: 0, minimumMinor: 10 },
        at,
      ),
    ).toThrow();
  });
  it("loads all showcase products using shared receipts, enforces packs and one-of-one", () => {
    const s = loadTradeCatalogue(setup(), uid, at);
    const list = tradeCatalogue(s, uid);
    expect(list.length).toBe(17);
    expect(list.find((x) => x.slug === slug)?.pack).toBe(2);
    expect(() => requestQuote(s, uid, [{ slug, quantity: 3 }], at)).toThrow();
    expect(() =>
      requestQuote(s, uid, [{ slug: "batik-elephant-parade-wall-hanging", quantity: 2 }], at),
    ).toThrow();
    expect(() =>
      requestQuote(
        s,
        uid,
        [
          { slug, quantity: 2 },
          { slug, quantity: 2 },
        ],
        at,
      ),
    ).toThrow();
    const p = list.find((x) => x.slug === slug)!;
    expect(p.tierUnitNet).toBeLessThan(p.unitNet);
    expect(p.unitNet).toBeLessThan(offer(s, slug)!.unitGross);
  });
  it("creates a scoped approved quote and denies cross-account acceptance and projections", () => {
    let s = setup();
    s = registerTrade(s, "Distributor", "GB", false, at);
    s = reviewTrade(s, "admin", "TRADE-DEMO-002", "approved", at);
    s = requestQuote(s, uid, [{ slug, quantity: 4 }], at);
    expect(() => approveQuote(s, "supplier", qid, at)).toThrow();
    s = approveQuote(s, "admin", qid, at);
    expect(() => acceptQuote(s, "TRADE-DEMO-002", qid, at)).toThrow();
    expect(tradeProjection(s, "TRADE-DEMO-002").quotes).toEqual([]);
    const own = JSON.stringify(tradeProjection(s, uid));
    for (const key of [
      "costMinor",
      "marginBps",
      "priceId",
      "supplierId",
      "lotId",
      "TRADE-DEMO-002",
    ])
      expect(own).not.toContain(key);
  });
  it("reserves shared stock, tracks backorder, prevents oversell and duplicate allocations", () => {
    let s = accepted(setup(), 8);
    s = allocateQuote(s, "admin", qid, at);
    expect(s.orders[0]?.trade?.quoteId).toBe(qid);
    expect(s.orders[0]?.lines[0]?.quantity).toBe(6);
    expect(s.trade.quotes[0]?.lines[0]?.allocated).toBe(6);
    expect(s.trade.quotes[0]?.status).toBe("accepted");
    expect(offer(s, slug)?.available).toBe(0);
    expect(() => setBasket(s, slug, 1, at)).toThrow();
    expect(() => allocateQuote(s, "admin", qid, at)).toThrow();
    expect(() => allocateQuote(s, "supplier", qid, at)).toThrow();
    s = closeBackorder(s, "admin", qid, at);
    expect(s.trade.quotes[0]?.status).toBe("closed");
  });
  it("preserves supplier agreed amount across EUR trade sale, return and ownership", () => {
    let s = accepted(setup("DE"));
    s = allocateQuote(s, "admin", qid, at);
    const o = s.orders[0]!,
      l = o.lines[0]!;
    expect(o.trade?.currency).toBe("EUR");
    expect(l.agreed.currency).toBe("GBP");
    expect(o.gross).toBe(quoteTotals(s.trade.quotes[0]!).gross);
    expect(() => allocateQuote(s, "admin", qid, at)).toThrow();
    s = manageOrder(s, "admin", o.id, { kind: "confirm" }, at);
    s = manageOrder(s, "admin", o.id, { kind: "process" }, at);
    s = manageOrder(s, "admin", o.id, { kind: "dispatch", lineId: l.id, quantity: 1 }, at);
    expect(s.orders[0]?.status).toBe("processing");
    s = manageOrder(s, "admin", o.id, { kind: "dispatch", lineId: l.id, quantity: 3 }, at);
    s = manageOrder(s, "admin", o.id, { kind: "deliver" }, at);
    expect(portalProjection(s, l.supplierId).confirmed[0]?.minor).toBe(l.agreed.minor * 4);
    expect(() => requestReturn(s, o.id, l.id, 1, at)).toThrow();
    expect(() => requestTradeReturn(s, "TRADE-DEMO-002", o.id, l.id, 1, at)).toThrow();
    s = requestTradeReturn(s, uid, o.id, l.id, 1, at);
    s = manageOrder(s, "admin", o.id, { kind: "return", lineId: l.id, quantity: 1 }, at);
    expect(portalProjection(s, l.supplierId).confirmed[0]?.minor).toBe(l.agreed.minor * 3);
    expect(tradeOutstanding(s.orders[0]!)).toBeLessThan(o.gross);
    const safe = JSON.stringify(portalProjection(s, l.supplierId));
    for (const word of ['"gross":', '"landedUnitMinor":', '"customerId":', uid, qid])
      expect(safe).not.toContain(word);
  });
  it("checks simulated credit exposure, version and account suspension", () => {
    let s = setTradeTerms(setup(), "admin", uid, { terms: 30, limit: 100, discountBps: 0 }, at);
    s = accepted(s);
    expect(() => allocateQuote(s, "admin", qid, at)).toThrow(/credit/);
    s = setTradeTerms(s, "admin", uid, { terms: 30, limit: 100000, discountBps: 100 }, at);
    expect(() => allocateQuote(s, "admin", qid, at)).toThrow(/unchanged/);
    s = reviewTrade(s, "admin", uid, "suspended", at);
    expect(tradeProjection(s, uid).quotes).toEqual([]);
    expect(() => allocateQuote(s, "admin", qid, at)).toThrow();
  });
  it("country policy snapshots stay immutable and rates are explicit demonstration settings", () => {
    let s = accepted(setup("DE"));
    const old = s.trade.quotes[0]!.policy!;
    s = configureCountry(
      s,
      "admin",
      "DE",
      { fxBps: 12000, taxBps: 1000, minimumMinor: 3000, shippingMinor: 2000 },
      at,
    );
    expect(countryPolicy(s, "DE").version).toBe(old.version + 1);
    expect(s.trade.quotes[0]!.policy).toEqual(old);
    s = allocateQuote(s, "admin", qid, at);
    expect(s.orders[0]!.gross).toBe(quoteTotals(s.trade.quotes[0]!).gross);
  });
  it("retail reservations reduce wholesale availability and leave only remaining shared units", () => {
    let s = setup();
    s = setBasket(s, slug, 2, at);
    const q = quote(s, "", "standard");
    s = placeOrder(
      s,
      {
        requestId: "DEMO-CHECKOUT-" + s.revision,
        signature: q.signature,
        code: "",
        shipping: "standard",
        addressId: "glasgow",
      },
      at,
    );
    expect(tradeCatalogue(s, uid).find((p) => p.slug === slug)?.available).toBe(4);
    s = accepted(s, 6);
    s = allocateQuote(s, "admin", qid, at);
    expect(s.orders[1]?.lines[0]?.quantity).toBe(4);
    expect(s.trade.quotes[0]?.lines[0]?.allocated).toBe(4);
    expect(offer(s, slug)?.available).toBe(0);
    expect(tradeCatalogue(s, uid).find((p) => p.slug === slug)?.available).toBe(0);
  });
  it("administrator-only pack and volume rules respect minimum margin and preserve approved snapshots", () => {
    let s = setup();
    expect(() => adminPriceList(s, "supplier")).toThrow();
    const rule = { pack: 2, minimum: 4, tierQuantity: 6, tierBps: 2000 };
    expect(() => configureProductRule(s, "supplier", slug, rule, at)).toThrow();
    s = configureProductRule(s, "admin", slug, rule, at);
    expect(tradeCatalogue(s, uid)[0]?.minimum).toBe(4);
    expect(() => requestQuote(s, uid, [{ slug, quantity: 2 }], at)).toThrow();
    s = setTradeTerms(s, "admin", uid, { terms: 0, limit: 0, discountBps: 2000 }, at);
    expect(() => requestQuote(s, uid, [{ slug, quantity: 6 }], at)).toThrow(/margin/);
    s = setTradeTerms(s, "admin", uid, { terms: 0, limit: 0, discountBps: 0 }, at);
    s = accepted(s, 4);
    const fixed = s.trade.quotes[0]!.lines[0]!.unitNet;
    s = configureProductRule(
      s,
      "admin",
      slug,
      { pack: 1, minimum: 1, tierQuantity: 1, tierBps: 1000 },
      at,
    );
    s = allocateQuote(s, "admin", qid, at);
    expect(s.trade.quotes[0]!.lines[0]!.unitNet).toBe(fixed);
    expect(
      s.workspace.audit.some(
        (a) => a.actor === "trade-buyer" && a.action === "demo-trade-quote-accepted",
      ),
    ).toBe(true);
  });
  it("allocates a multi-supplier order including unique art and outright purchase without double accrual", () => {
    let s = setup();
    s = seedProduct(s, "batik-elephant-parade-wall-hanging", at);
    s = seedProduct(s, "clay-oil-lamp-set", at);
    s = requestQuote(
      s,
      uid,
      [
        { slug: "batik-elephant-parade-wall-hanging", quantity: 1 },
        { slug: "clay-oil-lamp-set", quantity: 2 },
      ],
      at,
    );
    s = approveQuote(s, "admin", qid, at);
    s = acceptQuote(s, uid, qid, at);
    s = allocateQuote(s, "admin", qid, at);
    const o = s.orders.at(-1)!;
    expect(o.lines.length).toBe(2);
    expect(new Set(o.lines.map((l) => l.supplierId)).size).toBe(2);
    expect(() => setBasket(s, "batik-elephant-parade-wall-hanging", 1, at)).toThrow();
    s = manageOrder(s, "admin", o.id, { kind: "confirm" }, at);
    s = manageOrder(s, "admin", o.id, { kind: "process" }, at);
    for (const l of o.lines)
      s = manageOrder(
        s,
        "admin",
        o.id,
        { kind: "dispatch", lineId: l.id, quantity: l.quantity },
        at,
      );
    s = manageOrder(s, "admin", o.id, { kind: "deliver" }, at);
    for (const l of o.lines) {
      const v = portalProjection(s, l.supplierId);
      expect(v.sales.length).toBe(1);
      expect(v.confirmed[0]?.minor).toBe(l.terms === "purchase" ? 0 : l.agreed.minor * l.quantity);
    }
  });
});
