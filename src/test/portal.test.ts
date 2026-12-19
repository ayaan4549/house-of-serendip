import { describe, it, expect } from "vitest";
import { initialRetail } from "@/modules/commerce/retail";
import {
  registerApplicant,
  propose,
  acceptAgreement,
  portalProjection,
  loadSupplierSamples,
  sendMessage,
} from "@/modules/artisan/portal";
import { applyCommand } from "@/modules/admin/model";
import { translate, statusText } from "@/modules/artisan/portal-copy";
const at = "2026-12-19T23:00:00Z";
const details = {
  description: "Demo description",
  materials: "Demo cotton",
  colours: "Demo red",
  dimensions: "Demo size",
  variation: "Demo pattern",
  origin: "Demo place",
  story: "Demo story",
  edition: "original" as const,
  photo: true,
  video: false,
};
describe("supplier portal demo", () => {
  it("registers synthetic pending identity and routes proposal through shared admin approval", () => {
    let s = registerApplicant(
      initialRetail(),
      { type: "family", district: "Kandy", craft: "batik", verification: true },
      "si",
      at,
    );
    const id = s.workspace.suppliers.at(-1)!.id;
    expect(portalProjection(s, id).profile.status).toBe("pending");
    s = propose(
      s,
      id,
      {
        name: "Demo unique artwork",
        craft: "hand-painted-art",
        quantity: 1,
        minimum: { currency: "LKR", minor: 100000 },
        details,
      },
      at,
    );
    const p = s.workspace.submissions.at(-1)!;
    expect(p.status).toBe("review");
    expect(() =>
      applyCommand(s.workspace, "admin", { type: "review", id: p.id, decision: "approved" }, at),
    ).toThrow();
    s = {
      ...s,
      workspace: applyCommand(s.workspace, "admin", { type: "verify", id, status: "approved" }, at),
    };
    s = {
      ...s,
      workspace: applyCommand(
        s.workspace,
        "admin",
        { type: "review", id: p.id, decision: "approved" },
        at,
      ),
    };
    expect(portalProjection(s, id).products[0]?.status).toBe("approved");
    expect(portalProjection(s, "SUP-0001").products.some((x) => x.id === p.id)).toBe(false);
  });
  it("blocks missing verification and invalid edition quantity", () => {
    const s = initialRetail();
    expect(() =>
      registerApplicant(
        s,
        { type: "individual", district: "Kandy", craft: "batik", verification: false },
        "en",
        at,
      ),
    ).toThrow();
    expect(() =>
      propose(
        s,
        "SUP-0001",
        {
          name: "Demo artwork",
          craft: "hand-painted-art",
          quantity: 2,
          minimum: { currency: "GBP", minor: 100 },
          details,
        },
        at,
      ),
    ).toThrow();
  });
  it("agreement acceptance is own, approved, idempotent; suspended supplier denied", () => {
    let s = initialRetail();
    expect(() => acceptAgreement(s, "SUP-0002", "AGR-0001", at)).toThrow();
    s = acceptAgreement(s, "SUP-0001", "AGR-0001", at);
    expect(s.portal.acceptances).toHaveLength(1);
    expect(acceptAgreement(s, "SUP-0001", "AGR-0001", at)).toBe(s);
    s = {
      ...s,
      workspace: applyCommand(
        s.workspace,
        "admin",
        { type: "verify", id: "SUP-0001", status: "suspended" },
        at,
      ),
    };
    expect(() => portalProjection(s, "SUP-0001")).toThrow();
    expect(() => sendMessage(s, "SUP-0001", "support", at)).toThrow();
  });
  it("two suppliers receive only own historical consignment earnings or zero on outright purchase", () => {
    const s = loadSupplierSamples(initialRetail(), at);
    const o = s.orders.at(-1)!;
    const c = o.lines.find((l) => l.terms === "consignment")!,
      p = o.lines.find((l) => l.terms === "purchase")!;
    const cv = portalProjection(s, c.supplierId),
      pv = portalProjection(s, p.supplierId);
    expect(cv.sales).toHaveLength(1);
    expect(cv.confirmed[0]?.minor).toBe(c.agreed.minor);
    expect(pv.confirmed[0]?.minor).toBe(0);
    expect(cv.shipments[0]?.received).toBe(6);
    expect(cv.inventory[0]?.balances.available).toBe(5);
    for (const [v, other] of [
      [cv, p],
      [pv, c],
    ] as const) {
      const json = JSON.stringify(v);
      for (const forbidden of [
        "customerId",
        "addressId",
        "gross",
        "discount",
        "costMinor",
        "retail",
        "wholesale",
        "marginBps",
        "priceId",
        other.supplierId,
        other.lotId,
        "HOS-DEMO-00001",
      ])
        expect(json).not.toContain(
          forbidden.startsWith("SUP-") ||
            forbidden.startsWith("LOT-") ||
            forbidden.startsWith("HOS-")
            ? forbidden
            : JSON.stringify(forbidden) + ":",
        );
    }
  });
  it("isolates requests and admin response to owner", () => {
    let s = initialRetail();
    expect(() => sendMessage(s, "SUP-0001", "replenishment", at, "PRD-0002")).toThrow();
    s = sendMessage(s, "SUP-0001", "replenishment", at, "PRD-0001");
    s = sendMessage(s, "SUP-0001", "replenishment", at, "PRD-0001", "admin");
    expect(portalProjection(s, "SUP-0001").messages).toHaveLength(2);
    expect(portalProjection(s, "SUP-0002").messages).toHaveLength(0);
  });
  it("has three distinct translations for core actions/statuses", () => {
    for (const k of [
      "title",
      "products",
      "finance",
      "submit",
      "download",
      "warning",
      "invalid",
      "access",
      "confirmedEarnings",
    ] as const) {
      expect(
        new Set(["en", "si", "ta"].map((l) => translate(l as "en" | "si" | "ta", k))).size,
      ).toBe(3);
    }
    expect(statusText("si", "approved")).not.toBe("approved");
    expect(statusText("ta", "in-transit")).not.toBe("in-transit");
  });
});
