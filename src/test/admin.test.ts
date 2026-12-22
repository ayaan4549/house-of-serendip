import { describe, expect, it } from "vitest";
import {
  applyCommand,
  supplierProjection,
  type Command,
  type StaffRole,
} from "@/modules/admin/model";
import { demoWorkspace } from "@/modules/admin/fixtures";
const at = "2026-12-19T12:00:00Z";
const act = (state: ReturnType<typeof demoWorkspace>, cmd: Command) =>
  applyCommand(state, "admin", cmd, at);
describe("isolated administration demonstration", () => {
  it("registers unique pending supplier and rejects duplicate email", () => {
    const s = demoWorkspace();
    const input = { ...s.suppliers[0]!, email: "third@example.invalid" };
    const next = act(s, { type: "register", supplier: input });
    expect(next.suppliers[2]).toMatchObject({ id: "SUP-0003", status: "pending" });
    expect(s.suppliers).toHaveLength(2);
    expect(() => act(next, { type: "register", supplier: input })).toThrow("Duplicate");
  });
  it("rejects real contact addresses", () => {
    const s = demoWorkspace();
    expect(() =>
      act(s, { type: "register", supplier: { ...s.suppliers[0]!, email: "not-demo@example.com" } }),
    ).toThrow("synthetic");
  });
  it("prevents approval for unapproved supplier", () =>
    expect(() =>
      act(demoWorkspace(), { type: "review", id: "PRD-0002", decision: "approved" }),
    ).toThrow("approved supplier"));
  it.each([
    "supplier",
    "warehouse",
    "operations",
    "finance",
    "supplier-review",
    "content",
  ] as StaffRole[])("denies privileged actions to %s", (role) => {
    for (const cmd of [
      { type: "verify", id: "SUP-0002", status: "approved" },
      { type: "review", id: "PRD-0001", decision: "approved" },
      { type: "publish", id: "PRD-0001" },
      { type: "supplierPrice", id: "PRD-0001", amount: { currency: "LKR", minor: 200000 } },
      {
        type: "sellingPrice",
        id: "PRD-0001",
        retail: { currency: "GBP", minor: 4000 },
        wholesale: { currency: "GBP", minor: 3000 },
      },
    ] as Command[])
      expect(() => applyCommand(demoWorkspace(), role, cmd, at)).toThrow("Permission denied");
  });
  it("enforces approval, agreement, fixed rate, independent draft selling prices and blocks uncosted publication", () => {
    const initial = demoWorkspace();
    expect(() => act(initial, { type: "publish", id: "PRD-0001" })).toThrow();
    let s = act(initial, { type: "review", id: "PRD-0001", decision: "approved" });
    expect(() =>
      act(s, { type: "supplierPrice", id: "PRD-0001", amount: { currency: "GBP", minor: 1000 } }),
    ).toThrow();
    expect(() =>
      act(s, { type: "supplierPrice", id: "PRD-0001", amount: { currency: "LKR", minor: 1 } }),
    ).toThrow();
    s = act(s, {
      type: "supplierPrice",
      id: "PRD-0001",
      amount: { currency: "LKR", minor: 200000 },
    });
    expect(() =>
      act(s, { type: "supplierPrice", id: "PRD-0001", amount: { currency: "LKR", minor: 220000 } }),
    ).toThrow("immutable");
    s = act(s, {
      type: "sellingPrice",
      id: "PRD-0001",
      retail: { currency: "GBP", minor: 4900 },
      wholesale: { currency: "GBP", minor: 3200 },
    });
    s = act(s, {
      type: "sellingPrice",
      id: "PRD-0001",
      retail: { currency: "GBP", minor: 5900 },
      wholesale: { currency: "GBP", minor: 3900 },
    });
    expect(() => act(s, { type: "publish", id: "PRD-0001" })).toThrow("final-cost");
    expect(s.submissions[0]).toMatchObject({
      status: "approved",
      agreed: { currency: "LKR", minor: 200000 },
      retail: { minor: 5900 },
    });
    expect(s.audit.map((a) => a.action)).toEqual([
      "review",
      "supplierPrice",
      "sellingPrice",
      "sellingPrice",
    ]);
    expect(initial.audit).toHaveLength(0);
    s = act(s, { type: "verify", id: "SUP-0001", status: "suspended" });
    expect(s.submissions[0]!.status).toBe("approved");
    expect(() => supplierProjection(s, "SUP-0001")).toThrow("denied");
  });
  it("restricts supplier projections to own records and allowed fields", () => {
    let s = act(demoWorkspace(), { type: "review", id: "PRD-0001", decision: "approved" });
    s = act(s, {
      type: "supplierPrice",
      id: "PRD-0001",
      amount: { currency: "LKR", minor: 200000 },
    });
    s = act(s, {
      type: "sellingPrice",
      id: "PRD-0001",
      retail: { currency: "GBP", minor: 4900 },
      wholesale: { currency: "GBP", minor: 3200 },
    });
    const a = supplierProjection(s, "SUP-0001"),
      b = supplierProjection(s, "SUP-0002");
    expect(a.products.map((p) => p.id)).toEqual(["PRD-0001"]);
    expect(b.products.map((p) => p.id)).toEqual(["PRD-0002"]);
    expect(JSON.stringify(a)).not.toMatch(
      /retail|wholesale|4900|3200|SUP-0002|example.invalid|margin|customer/i,
    );
    expect(a.agreements).toHaveLength(1);
    expect(b.agreements).toHaveLength(0);
    expect(() => supplierProjection(s, "unknown")).toThrow();
  });
  it("retains previous agreement versions", () => {
    let s = act(demoWorkspace(), {
      type: "agreement",
      id: "SUP-0001",
      terms: "purchase",
      effectiveDate: "2026-12-19",
    });
    expect(s.agreements[1]).toMatchObject({ version: 2, status: "draft" });
    s = act(s, { type: "approveAgreement", id: "AGR-0002" });
    expect(s.agreements[0]!.terms).toBe("consignment");
    expect(() => act(s, { type: "approveAgreement", id: "AGR-0002" })).toThrow();
  });
  it("requires consent and approved agreement for publishing and pricing", () => {
    let s = act(demoWorkspace(), { type: "verify", id: "SUP-0002", status: "approved" });
    s = act(s, { type: "review", id: "PRD-0002", decision: "approved" });
    expect(() =>
      act(s, { type: "supplierPrice", id: "PRD-0002", amount: { currency: "LKR", minor: 150000 } }),
    ).toThrow("agreement");
    expect(() => act(s, { type: "publish", id: "PRD-0002" })).toThrow();
  });
});
