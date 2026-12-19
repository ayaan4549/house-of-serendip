import { describe, it, expect } from "vitest";
import {
  initialRetail,
  setBasket,
  seedProduct,
  offer,
  quote,
  placeOrder,
  manageOrder,
  requestReturn,
  supplierSales,
  type RetailState,
} from "@/modules/commerce/retail";
import { applyCommand } from "@/modules/admin/model";
import { PRODUCTS } from "@/data/products";
const at = "2026-12-19T23:00:00Z",
  slug = "batik-sarong",
  art = "batik-elephant-parade-wall-hanging";
function basket(slug = "batik-sarong", qty = 2) {
  return setBasket(initialRetail(), slug, qty, at);
}
function order(s: RetailState, code = "DEMO10") {
  const q = quote(s, code, "standard");
  return placeOrder(
    s,
    {
      requestId: "DEMO-CHECKOUT-" + s.revision,
      signature: q.signature,
      code,
      shipping: "standard",
      addressId: "glasgow",
    },
    at,
  );
}
const last = (s: RetailState) => s.orders.at(-1)!;
describe("integrated synthetic retail", () => {
  it("every existing showcase product seeds approved pricing, received stock and supplier attribution", () => {
    let s = initialRetail();
    for (const p of PRODUCTS) {
      s = seedProduct(s, p.slug, at);
      expect(offer(s, p.slug)?.available).toBeGreaterThan(0);
      expect(s.workspace.submissions.find((x) => x.id === s.catalog[p.slug])?.status).toBe(
        "published",
      );
    }
    expect(s.workspace.operations.lots).toHaveLength(PRODUCTS.length);
  });
  it("uses actual approved prices, exact discount allocation and inclusive tax", () => {
    const s = basket();
    const q = quote(s, "DEMO10", "standard");
    expect(q.gross).toBe(q.subtotal - q.discount + 395);
    expect(q.lines.reduce((n, l) => n + l.discount, 0)).toBe(q.discount);
    expect(q.tax).toBeGreaterThan(0);
    expect(() => quote(s, "FAKE", "standard")).toThrow();
  });
  it("reserves atomically and repeated request is idempotent", () => {
    let s = basket();
    const q = quote(s, "", "standard"),
      input = {
        requestId: "DEMO-CHECKOUT-" + s.revision,
        signature: q.signature,
        code: "",
        shipping: "standard" as const,
        addressId: "glasgow",
      };
    s = placeOrder(s, input, at);
    expect(last(s).status).toBe("pending");
    expect(s.workspace.operations.lots[0]?.balances.reserved).toBe(2);
    expect(placeOrder(s, input, at)).toBe(s);
    expect(s.basket).toHaveLength(0);
  });
  it("blocks manipulated quote and address", () => {
    const s = basket(),
      q = quote(s, "", "standard");
    const input = {
      requestId: "DEMO-CHECKOUT-" + s.revision,
      signature: "changed",
      code: "",
      shipping: "standard" as const,
      addressId: "glasgow",
    };
    expect(() => placeOrder(s, input, at)).toThrow("Price or basket changed");
    expect(() =>
      placeOrder(s, { ...input, signature: q.signature, addressId: "real-address" }, at),
    ).toThrow();
    expect(s.workspace.operations.lots[0]?.balances.reserved).toBe(0);
  });
  it("prevents overselling and second reservation of unique demo artwork", () => {
    let s = basket(art, 1);
    expect(() => setBasket(s, art, 2, at)).toThrow();
    s = order(s);
    expect(offer(s, art)?.available).toBe(0);
    expect(() => setBasket(s, art, 1, at)).toThrow();
  });
  it("rejects unavailable stock at checkout even if it was in basket", () => {
    let s = basket();
    const l = s.workspace.operations.lots[0]!;
    s = {
      ...s,
      workspace: applyCommand(
        s.workspace,
        "admin",
        {
          type: "operation",
          command: {
            kind: "move",
            lotId: l.id,
            from: "available",
            to: "damaged",
            quantity: 6,
            reason: "Synthetic damage",
          },
        },
        at,
      ),
    };
    expect(() => quote(s, "", "standard")).toThrow();
  });
  it("rejects supplier-admin permissions and confirms partial dispatch/cancel/returns", () => {
    let s = order(basket(slug, 3));
    const id = last(s).id,
      l = last(s).lines[0]!;
    expect(() => manageOrder(s, "supplier", id, { kind: "confirm" }, at)).toThrow();
    s = manageOrder(s, "admin", id, { kind: "confirm" }, at);
    s = manageOrder(s, "admin", id, { kind: "process" }, at);
    s = manageOrder(s, "admin", id, { kind: "dispatch", lineId: l.id, quantity: 1 }, at);
    expect(last(s).status).toBe("processing");
    expect(() => manageOrder(s, "admin", id, { kind: "deliver" }, at)).toThrow();
    s = manageOrder(s, "admin", id, { kind: "cancel", lineId: l.id, quantity: 1 }, at);
    s = manageOrder(s, "admin", id, { kind: "dispatch", lineId: l.id, quantity: 1 }, at);
    expect(last(s).status).toBe("dispatched");
    s = manageOrder(s, "admin", id, { kind: "deliver" }, at);
    s = requestReturn(s, id, l.id, 1, at);
    s = manageOrder(s, "admin", id, { kind: "return", lineId: l.id, quantity: 1 }, at);
    expect(supplierSales(s, l.supplierId)[0]?.quantity).toBe(1);
    expect(s.workspace.operations.lots[0]?.balances.returned).toBe(1);
    s = requestReturn(s, id, l.id, 1, at);
    s = manageOrder(s, "admin", id, { kind: "return", lineId: l.id, quantity: 1 }, at);
    expect(last(s).status).toBe("returned");
    expect(last(s).lines[0]?.refunded).toBe(l.gross);
    expect(supplierSales(s, l.supplierId)[0]?.earnings.minor).toBe(0);
  });
  it("purchase terms never accrue a second supplier liability, and supplier DTO excludes confidential fields", () => {
    const p = PRODUCTS.find((p) => p.category === "pottery")!;
    let s = basket(p.slug, 1);
    s = setBasket(s, slug, 1, at);
    s = order(s);
    const id = last(s).id;
    s = manageOrder(s, "admin", id, { kind: "confirm" }, at);
    s = manageOrder(s, "admin", id, { kind: "process" }, at);
    for (const l of last(s).lines)
      s = manageOrder(s, "admin", id, { kind: "dispatch", lineId: l.id, quantity: 1 }, at);
    const a = last(s).lines[0]!,
      b = last(s).lines[1]!;
    expect(a.terms).toBe("purchase");
    expect(supplierSales(s, a.supplierId)[0]?.earnings.minor).toBe(0);
    expect(supplierSales(s, b.supplierId)[0]?.earnings.minor).toBe(b.agreed.minor);
    const dto = JSON.stringify(supplierSales(s, a.supplierId));
    for (const forbidden of [
      "unitGross",
      "gross",
      "discount",
      "customer",
      "address",
      "priceId",
      b.supplierId,
    ])
      expect(dto).not.toContain(forbidden);
  });
  it("guest cannot request a logged-in customer return", () => {
    let s = { ...basket(), accountId: "DEMO-CUSTOMER-1" };
    s = order(s);
    const o = last(s),
      l = o.lines[0]!;
    s = manageOrder(s, "admin", o.id, { kind: "confirm" }, at);
    s = manageOrder(s, "admin", o.id, { kind: "process" }, at);
    s = manageOrder(s, "admin", o.id, { kind: "dispatch", lineId: l.id, quantity: l.quantity }, at);
    s = manageOrder(s, "admin", o.id, { kind: "deliver" }, at);
    expect(() => requestReturn({ ...s, accountId: "" }, o.id, l.id, 1, at)).toThrow();
  });
});
