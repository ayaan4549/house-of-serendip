import { describe, it, expect } from "vitest";
import {
  initialRetail,
  manageOrder,
  requestReturn,
  type RetailState,
} from "@/modules/commerce/retail";
import { loadFinanceExample } from "@/modules/finance/example";
import {
  actFinance,
  adminFinance,
  draftFinance,
  supplierBalance,
  supplierStatement,
  syncFinance,
  orderReceivable,
  type RequestInput,
} from "@/modules/finance/finance";
import { slotCost } from "@/modules/finance/cost-snapshot";
import { csvText } from "@/modules/finance/export";
import { applyCommand } from "@/modules/admin/model";
const at = "2026-12-20T10:00:00Z",
  later = "2027-01-02T10:00:00Z",
  month = "2026-12";
const example = () => loadFinanceExample(initialRetail(), at);
const draft = (s: RetailState, input: RequestInput) => draftFinance(s, "finance", input, at);
const record = (s: RetailState, input: RequestInput) => {
  s = draft(s, input);
  const id = s.finance.requests.at(-1)!.id;
  s = actFinance(s, "admin", id, "approve", at);
  return actFinance(s, "finance", id, "record", at);
};
const cLine = (s: RetailState) => s.orders[0]!.lines.find((l) => l.terms === "consignment")!;
const returnRetail = (s: RetailState, when = later) => {
  const o = s.orders[0]!,
    l = cLine(s);
  s = requestReturn(s, o.id, l.id, 1, when);
  return manageOrder(s, "admin", o.id, { kind: "return", lineId: l.id, quantity: 1 }, when);
};
describe("integrated demonstration ledger", () => {
  it("reconciles multiple currencies, purchase QC and net consignment sales with balanced postings", () => {
    const s = example(),
      r = adminFinance(s, "admin", month),
      c = cLine(s);
    expect(s.orders).toHaveLength(2);
    expect(r.balanced).toBe(true);
    expect(
      s.finance.entries.every((e) => e.postings.reduce((n, p) => n + p.debit - p.credit, 0) === 0),
    ).toBe(true);
    expect(r.reporting.map((x) => x.currency)).toContain("EUR");
    expect(r.imports[0]).toMatchObject({
      declared: 20,
      received: 18,
      shortage: 2,
      net: 3000,
      tax: 600,
      booked: 3000,
      reconciled: true,
    });
    const purchase = s.workspace.operations.lots.find((l) => l.agreed.currency === "USD")!;
    expect(supplierBalance(s, purchase.supplierId, "USD")).toBe(4800);
    expect(supplierBalance(s, c.supplierId, c.agreed.currency)).toBe(4 * c.agreed.minor);
    const p = s.orders[0]!.lines.find((l) => l.terms === "purchase")!;
    expect(
      s.finance.entries
        .filter((e) => e.kind === "purchase-accrual" && e.supplier?.lotId === p.lotId)
        .reduce((n, e) => n + e.supplier!.delta, 0),
    ).toBe(s.workspace.operations.lots.find((l) => l.id === p.lotId)!.received * p.agreed.minor);
    expect(syncFinance(s)).toBe(s);
  });
  it("rejects role bypasses, duplicate drafts, overpayment, currency mismatch and duplicate record", () => {
    let s = example();
    const c = cLine(s),
      balance = supplierBalance(s, c.supplierId, c.agreed.currency);
    const input: RequestInput = {
      kind: "settlement",
      supplierId: c.supplierId,
      month,
      amount: { currency: c.agreed.currency, minor: balance },
    };
    expect(() => draftFinance(s, "admin", input, at)).toThrow();
    expect(() => adminFinance(s, "supplier", month)).toThrow();
    expect(() => draft(s, { ...input, amount: { ...input.amount, minor: balance + 1 } })).toThrow();
    expect(() => draft(s, { ...input, amount: { currency: "EUR", minor: 1 } })).toThrow();
    s = draft(s, input);
    const id = s.finance.requests.at(-1)!.id;
    expect(() => draft(s, input)).toThrow();
    expect(() => actFinance(s, "finance", id, "approve", at)).toThrow();
    expect(() => actFinance(s, "finance", id, "record", at)).toThrow();
    s = actFinance(s, "admin", id, "approve", at);
    expect(() => actFinance(s, "admin", id, "record", at)).toThrow();
    s = actFinance(s, "finance", id, "record", at);
    expect(supplierBalance(s, c.supplierId, c.agreed.currency)).toBe(0);
    expect(() => actFinance(s, "finance", id, "record", at)).toThrow();
    expect(supplierStatement(s, c.supplierId, month).settlements[0]?.status).toBe("recorded");
    expect(s.workspace.audit.slice(-3).map((e) => e.action)).toEqual([
      "finance-draft",
      "finance-approve",
      "finance-record",
    ]);
  });
  it("revalidates approvals after returns and preserves historic statement", () => {
    let s = example();
    const c = cLine(s),
      balance = supplierBalance(s, c.supplierId, c.agreed.currency);
    const input: RequestInput = {
      kind: "settlement",
      supplierId: c.supplierId,
      month,
      amount: { currency: c.agreed.currency, minor: balance },
    };
    s = draft(s, input);
    const id = s.finance.requests.at(-1)!.id;
    s = actFinance(s, "admin", id, "approve", at);
    s = returnRetail(s);
    expect(() => actFinance(s, "finance", id, "record", later)).toThrow();
    expect(
      supplierStatement(s, c.supplierId, month).totals.find((x) => x.currency === c.agreed.currency)
        ?.closing,
    ).toBe(balance);
    const jan = supplierStatement(s, c.supplierId, "2027-01").totals.find(
      (x) => x.currency === c.agreed.currency,
    )!;
    expect(jan.opening).toBe(balance);
    expect(jan.returns).toBe(c.agreed.minor);
  });
  it("shows recovery after a fully recorded supplier settlement and a subsequent return", () => {
    let s = example();
    const c = cLine(s);
    s = record(s, {
      kind: "settlement",
      supplierId: c.supplierId,
      month,
      amount: {
        currency: c.agreed.currency,
        minor: supplierBalance(s, c.supplierId, c.agreed.currency),
      },
    });
    s = returnRetail(s);
    expect(supplierBalance(s, c.supplierId, c.agreed.currency)).toBe(-c.agreed.minor);
    expect(
      adminFinance(s, "admin", "2027-01").reporting.find((r) => r.currency === c.agreed.currency)
        ?.supplierRecovery,
    ).toBe(c.agreed.minor);
  });
  it("records collection, return credit and only the amount actually refundable", () => {
    let s = example();
    const order = s.orders[0]!,
      total = orderReceivable(s, order.id);
    expect(total).toBeGreaterThan(0);
    expect(() =>
      draft(s, {
        kind: "customer-refund",
        orderId: order.id,
        amount: { currency: "GBP", minor: 1 },
      }),
    ).toThrow();
    s = record(s, {
      kind: "customer-receipt",
      orderId: order.id,
      amount: { currency: "GBP", minor: total },
    });
    expect(orderReceivable(s, order.id)).toBe(0);
    s = returnRetail(s, at);
    const credit = -orderReceivable(s, order.id);
    expect(credit).toBeGreaterThan(0);
    expect(() =>
      draft(s, {
        kind: "customer-refund",
        orderId: order.id,
        amount: { currency: "GBP", minor: credit + 1 },
      }),
    ).toThrow();
    s = record(s, {
      kind: "customer-refund",
      orderId: order.id,
      amount: { currency: "GBP", minor: credit },
    });
    expect(orderReceivable(s, order.id)).toBe(0);
  });
  it("reverses expense and deduction exactly once and excludes confidential data from statements", () => {
    let s = example();
    const c = cLine(s);
    s = record(s, {
      kind: "expense",
      category: "Storage",
      amount: { currency: "GBP", minor: 150 },
    });
    const e = s.finance.requests.at(-1)!;
    s = record(s, { kind: "expense-reversal", reversalId: e.id, amount: e.amount });
    expect(() =>
      draft(s, { kind: "expense-reversal", reversalId: e.id, amount: e.amount }),
    ).toThrow();
    s = record(s, {
      kind: "deduction",
      supplierId: c.supplierId,
      month,
      amount: { currency: c.agreed.currency, minor: 100 },
    });
    const d = s.finance.requests.at(-1)!;
    s = record(s, {
      kind: "deduction-reversal",
      supplierId: c.supplierId,
      reversalId: d.id,
      amount: d.amount,
    });
    expect(
      adminFinance(s, "admin", month).reporting.find((r) => r.currency === "GBP")?.expense,
    ).toBe(0);
    const own = supplierStatement(s, c.supplierId, month);
    expect(own.totals.find((r) => r.currency === c.agreed.currency)?.deductions).toBe(0);
    const serialized = JSON.stringify(own);
    for (const x of [
      "orderId",
      "source",
      "postings",
      "customer",
      "retail",
      "wholesale",
      "costId",
      "receivables",
      "cost-of-sales",
    ])
      expect(serialized).not.toContain('"' + x + '"');
    expect(
      own.rows.every(
        (r) =>
          !r.lotId ||
          s.workspace.operations.lots.find((l) => l.id === r.lotId)?.supplierId === c.supplierId,
      ),
    ).toBe(true);
    expect(() => supplierStatement(s, "unknown", month)).toThrow();
  });
  it("splits historical minor units exactly and protects CSV formulas", () => {
    expect([0, 1, 2].map((i) => slotCost(10001, 3, i))).toEqual([3334, 3334, 3333]);
    expect(() => slotCost(100, 2, 2)).toThrow();
    expect(csvText([[" =SUM(1)", 'a"b', -10]])).toBe('"\' =SUM(1)","a""b","-10"');
  });
  it("only accrues newly accepted purchased items after reinspection", () => {
    let s = example();
    const l = s.workspace.operations.lots.find((l) => l.agreed.currency === "USD")!;
    const move = (
      from: "damaged" | "available" | "inspection",
      to: "damaged" | "available" | "inspection",
      quantity: number,
    ) => {
      s = syncFinance({
        ...s,
        workspace: applyCommand(
          s.workspace,
          "admin",
          {
            type: "operation",
            command: { kind: "move", lotId: l.id, from, to, quantity, reason: "Demo reinspection" },
          },
          at,
        ),
      });
    };
    const balance = supplierBalance(s, l.supplierId, "USD");
    // An item originally damaged and unaccepted becomes accepted once.
    move("damaged", "inspection", 1);
    move("inspection", "available", 1);
    expect(supplierBalance(s, l.supplierId, "USD")).toBe(balance + l.agreed.minor);
    expect(syncFinance(s)).toBe(s);
  });
});
