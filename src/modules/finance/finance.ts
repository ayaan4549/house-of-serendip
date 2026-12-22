import type { RetailState, RetailOrder, RetailLine, OrderAction } from "@/modules/commerce/retail";
import type { StaffRole } from "@/modules/admin/model";
import { allocateMinor, type StockState } from "@/modules/admin/operations";
import type { Currency, Money } from "@/modules/commerce/model";
import {
  currencies,
  expenseCategories,
  type Account,
  type FinanceRequest,
  type JournalEntry,
  type JournalKind,
} from "./types";

const check: (condition: unknown, message: string) => asserts condition = (condition, message) => {
  if (!condition) throw new Error(message);
};
const safe = (n: number) => {
  check(Number.isSafeInteger(n), "Amount exceeds supported minor-unit range.");
  return n === 0 ? 0 : n;
};
const sum = (values: number[]) => values.reduce((n, v) => safe(n + v), 0);
const validMoney = (m: Money) =>
  currencies.includes(m.currency) && Number.isSafeInteger(m.minor) && m.minor > 0;
const validMonth = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const monthOf = (at: string) => at.slice(0, 7);
const permit = (role: StaffRole) =>
  check(role === "admin" || role === "finance", "Finance permission denied.");
const audit = (
  s: RetailState,
  role: StaffRole,
  action: string,
  target: string,
  at: string,
): RetailState => ({
  ...s,
  workspace: {
    ...s.workspace,
    audit: [
      ...s.workspace.audit,
      { id: s.workspace.audit.length + 1, actor: role, action, target, at },
    ],
  },
});
type EntryInput = Omit<JournalEntry, "id" | "postings">;
type Transfer = [Account, Account, number]; // debit, credit, amount; negative reverses
function post(s: RetailState, input: EntryInput, transfers: Transfer[]): RetailState {
  if (s.finance.entries.some((e) => e.key === input.key)) return s;
  const postings = transfers.flatMap(([debit, credit, value]) => {
    safe(value);
    if (!value) return [];
    const n = Math.abs(value);
    return value > 0
      ? [
          { account: debit, debit: n, credit: 0 },
          { account: credit, debit: 0, credit: n },
        ]
      : [
          { account: credit, debit: n, credit: 0 },
          { account: debit, debit: 0, credit: n },
        ];
  });
  if (!postings.length) return s;
  const entry: JournalEntry = {
    ...input,
    id: "JE-DEMO-" + String(s.finance.entries.length + 1).padStart(5, "0"),
    postings,
  };
  check(
    sum(postings.map((p) => p.debit)) === sum(postings.map((p) => p.credit)),
    "Unbalanced demonstration journal.",
  );
  return { ...s, finance: { ...s.finance, entries: [...s.finance.entries, entry] } };
}
// Record first QC acceptance of purchased units, replaying movement buckets so reinspection
// never accrues again. Deterministic accepted-first policy for indistinguishable units.
export function syncFinance(s: RetailState): RetailState {
  let next = s;
  const ops = s.workspace.operations;
  const priorCosts = new Map<string, { net: number; tax: number; id: string }>();
  for (const c of ops.costs.filter((c) => c.kind === "final")) {
    const net = sum(c.allocations.map((a) => a.netMinor)),
      tax = sum(c.allocations.map((a) => a.recoverableMinor));
    const prev = priorCosts.get(c.shipmentId);
    next = post(
      next,
      {
        key: "import:" + c.id,
        at: c.at,
        kind: "import-cost",
        currency: "GBP",
        source: c.id,
        ...(prev ? { reversalOf: prev.id } : {}),
      },
      [
        ["import-acquisition-control", "import-expense-control", net - (prev?.net ?? 0)],
        ["recoverable-import-tax", "import-expense-control", tax - (prev?.tax ?? 0)],
      ],
    );
    priorCosts.set(c.shipmentId, { net, tax, id: c.id });
  }
  for (const lot of ops.lots.filter((l) => l.terms === "purchase")) {
    const buckets = new Map<StockState, { accepted: number; newUnits: number }>();
    const bucket = (state: StockState) => {
      let v = buckets.get(state);
      if (!v) {
        v = { accepted: 0, newUnits: 0 };
        buckets.set(state, v);
      }
      return v;
    };
    for (const move of ops.movements.filter((m) => m.lotId === lot.id)) {
      const to = bucket(move.to);
      if (move.from === "external") {
        to.newUnits += move.quantity;
        continue;
      }
      const from = bucket(move.from),
        accepted = Math.min(from.accepted, move.quantity),
        fresh = move.quantity - accepted;
      check(from.newUnits >= fresh, "Purchase-receipt history cannot reconcile.");
      from.accepted -= accepted;
      from.newUnits -= fresh;
      if (move.from === "inspection" && move.to === "available") {
        to.accepted += move.quantity;
        if (fresh) {
          const amount = safe(fresh * lot.agreed.minor);
          next = post(
            next,
            {
              key: "purchase:" + move.id,
              at: move.at,
              kind: "purchase-accrual",
              currency: lot.agreed.currency,
              source: move.id,
              supplier: {
                id: lot.supplierId,
                productId: lot.productId,
                lotId: lot.id,
                agreementId: lot.agreementId,
                quantity: fresh,
                agreed: { ...lot.agreed },
                delta: amount,
              },
            },
            [["supplier-cost-control", "supplier-payable", amount]],
          );
        }
      } else {
        to.accepted += accepted;
        to.newUnits += fresh;
      }
    }
  }
  return next;
}
function lineAmounts(l: RetailLine, start: number, end: number) {
  const gross = sum(l.refundableUnits.slice(start, end));
  const tax = sum(allocateMinor(l.tax, l.refundableUnits).slice(start, end));
  const cost = sum(l.costUnits.slice(start, end));
  return { gross, tax, cost, net: gross - tax };
}
export function recordOrderFinance(
  s: RetailState,
  before: RetailOrder,
  after: RetailOrder,
  action: OrderAction,
  at: string,
): RetailState {
  let next = s;
  const currency = after.trade?.currency ?? "GBP",
    channel = after.trade ? "wholesale" : "retail";
  const base = { at, currency, orderId: after.id, channel: channel as "wholesale" | "retail" };
  if (action.kind === "deliver") {
    for (const l of after.lines.filter((l) => l.dispatched > 0)) {
      const a = lineAmounts(l, 0, l.dispatched);
      const source = "sale:" + l.id;
      next = post(
        next,
        { ...base, key: source, kind: "sale", source: l.id, productId: l.productId },
        [
          ["receivables", "merchandise", a.net],
          ["receivables", "sales-tax", a.tax],
        ],
      );
      next = post(
        next,
        {
          ...base,
          key: "cogs:" + l.id,
          kind: "cost-sale",
          source: l.costId,
          productId: l.productId,
        },
        [["cost-of-sales", "cost-control", a.cost]],
      );
      if (l.terms === "consignment") {
        const amount = safe(l.dispatched * l.agreed.minor);
        next = post(
          next,
          {
            key: "consign:" + l.id,
            at,
            kind: "consignment-accrual",
            currency: l.agreed.currency,
            source: l.id,
            supplier: {
              id: l.supplierId,
              productId: l.productId,
              lotId: l.lotId,
              agreementId: l.agreementId,
              quantity: l.dispatched,
              agreed: { ...l.agreed },
              delta: amount,
            },
          },
          [["supplier-cost-control", "supplier-payable", amount]],
        );
      }
    }
    next = post(
      next,
      { ...base, key: "delivery:" + after.id, kind: "delivery", source: after.id },
      [
        ["receivables", "delivery", after.shippingMinor - after.shippingTax],
        ["receivables", "sales-tax", after.shippingTax],
      ],
    );
  } else if (action.kind === "return") {
    const l = after.lines.find((l) => l.id === action.lineId)!,
      old = before.lines.find((l) => l.id === action.lineId)!;
    const a = lineAmounts(l, old.returned, l.returned),
      suffix = l.id + ":" + l.returned;
    next = post(
      next,
      {
        ...base,
        key: "return:" + suffix,
        kind: "return",
        source: l.id,
        reversalOf: "sale:" + l.id,
        productId: l.productId,
      },
      [
        ["merchandise", "receivables", a.net],
        ["sales-tax", "receivables", a.tax],
      ],
    );
    next = post(
      next,
      {
        ...base,
        key: "cost-return:" + suffix,
        kind: "cost-return",
        source: l.costId,
        reversalOf: "cogs:" + l.id,
        productId: l.productId,
      },
      [["returned-cost-control", "cost-of-sales", a.cost]],
    );
    if (l.terms === "consignment") {
      const amount = safe(action.quantity * l.agreed.minor);
      next = post(
        next,
        {
          key: "consign-return:" + suffix,
          at,
          kind: "consignment-return",
          currency: l.agreed.currency,
          source: l.id,
          reversalOf: "consign:" + l.id,
          supplier: {
            id: l.supplierId,
            productId: l.productId,
            lotId: l.lotId,
            agreementId: l.agreementId,
            quantity: -action.quantity,
            agreed: { ...l.agreed },
            delta: -amount,
          },
        },
        [["supplier-payable", "supplier-cost-control", amount]],
      );
    }
  }
  return next;
}
export function supplierBalance(s: RetailState, id: string, currency: Currency, through?: string) {
  return sum(
    s.finance.entries
      .filter(
        (e) =>
          e.currency === currency &&
          e.supplier?.id === id &&
          (!through || monthOf(e.at) <= through),
      )
      .map((e) => e.supplier!.delta),
  );
}
function eligibleSettlement(s: RetailState, id: string, currency: Currency, month: string) {
  // FIFO-style cumulative cutoff less all subsequently recorded payments/deductions. Also cap by current balance.
  const accrued = sum(
    s.finance.entries
      .filter(
        (e) =>
          e.supplier?.id === id &&
          e.currency === currency &&
          (monthOf(e.at) <= month ||
            ["supplier-payment", "deduction", "deduction-reversal"].includes(e.kind)),
      )
      .map((e) => e.supplier!.delta),
  );
  return Math.max(0, Math.min(accrued, supplierBalance(s, id, currency)));
}
const accountNet = (entries: JournalEntry[], account: Account) =>
  sum(
    entries.flatMap((e) =>
      e.postings.filter((p) => p.account === account).map((p) => p.debit - p.credit),
    ),
  );
export function orderReceivable(s: RetailState, orderId: string) {
  return accountNet(
    s.finance.entries.filter((e) => e.orderId === orderId),
    "receivables",
  );
}
export function demoCustomerCollected(s: RetailState, orderId: string) {
  return accountNet(
    s.finance.entries.filter((e) => e.orderId === orderId),
    "demo-cash",
  );
}
export type RequestInput = Pick<
  FinanceRequest,
  "kind" | "amount" | "supplierId" | "orderId" | "month" | "category" | "reversalId"
>;
function validateRequest(s: RetailState, r: RequestInput, at: string) {
  check(validMoney(r.amount), "Use a positive amount with max two decimal places.");
  const fields: (keyof RequestInput)[] = [
    "supplierId",
    "orderId",
    "month",
    "category",
    "reversalId",
  ];
  const allowed =
    r.kind === "settlement" || r.kind === "deduction"
      ? ["supplierId", "month"]
      : r.kind === "expense"
        ? ["category"]
        : r.kind === "expense-reversal"
          ? ["reversalId"]
          : r.kind === "deduction-reversal"
            ? ["supplierId", "reversalId"]
            : ["orderId"];
  check(
    fields.every((f) => allowed.includes(f) || r[f] === undefined),
    "Unexpected fields for finance request.",
  );
  const { currency, minor } = r.amount;
  if (r.kind === "settlement" || r.kind === "deduction") {
    check(
      s.workspace.suppliers.some((x) => x.id === r.supplierId && x.status === "approved"),
      "Verified demo supplier required.",
    );
    check(
      r.month && validMonth(r.month) && r.month <= monthOf(at),
      "Choose a valid month at or before today.",
    );
    check(
      minor <= eligibleSettlement(s, r.supplierId!, currency, r.month!),
      "Amount exceeds eligible current supplier balance for the selected month.",
    );
  } else if (r.kind === "expense") {
    check(
      r.category && expenseCategories.includes(r.category),
      "Select an operating expense category.",
    );
  } else if (r.kind === "expense-reversal" || r.kind === "deduction-reversal") {
    const prior = s.finance.requests.find((x) => x.id === r.reversalId && x.status === "recorded");
    check(
      prior &&
        prior.kind === (r.kind === "expense-reversal" ? "expense" : "deduction") &&
        prior.amount.currency === currency &&
        prior.amount.minor === minor,
      "A recorded original expense or deduction of the exact amount is required.",
    );
    check(
      !s.finance.requests.some((x) => x.reversalId === prior.id && x.status === "recorded"),
      "Original already reversed.",
    );
    if (r.kind === "deduction-reversal")
      check(r.supplierId === prior.supplierId, "Supplier mismatch.");
  } else if (r.kind === "customer-receipt" || r.kind === "customer-refund") {
    const o = s.orders.find((o) => o.id === r.orderId);
    check(o && (o.trade?.currency ?? "GBP") === currency, "Choose an order in the same currency.");
    const balance = orderReceivable(s, o.id);
    check(
      r.kind === "customer-receipt" ? minor <= balance : minor <= -balance,
      "Amount exceeds delivered receivable or refundable simulated credit.",
    );
  } else throw new Error("Unknown finance action.");
}
export function draftFinance(s: RetailState, role: StaffRole, input: RequestInput, at: string) {
  check(role === "finance", "Only the simulated finance preparer can create a draft.");
  s = syncFinance(s);
  validateRequest(s, input, at);
  const duplicates = s.finance.requests.some(
    (r) =>
      ["draft", "approved"].includes(r.status) &&
      ((input.supplierId &&
        r.supplierId === input.supplierId &&
        r.amount.currency === input.amount.currency) ||
        (input.orderId && r.orderId === input.orderId) ||
        (input.reversalId && r.reversalId === input.reversalId)),
  );
  check(!duplicates, "Resolve the existing pending financial request first.");
  const id = "FIN-DEMO-" + String(s.finance.requests.length + 1).padStart(4, "0");
  // Explicit fields only; no bank details, arbitrary reference, or external payment destination.
  const r: FinanceRequest = {
    id,
    kind: input.kind,
    amount: { ...input.amount },
    status: "draft",
    preparedBy: "finance",
    createdAt: at,
    ...(input.supplierId ? { supplierId: input.supplierId } : {}),
    ...(input.orderId ? { orderId: input.orderId } : {}),
    ...(input.month ? { month: input.month } : {}),
    ...(input.category ? { category: input.category } : {}),
    ...(input.reversalId ? { reversalId: input.reversalId } : {}),
  };
  return audit(
    { ...s, finance: { ...s.finance, requests: [...s.finance.requests, r] } },
    role,
    "finance-draft",
    id,
    at,
  );
}
export function actFinance(
  s: RetailState,
  role: StaffRole,
  id: string,
  action: "approve" | "record" | "cancel",
  at: string,
): RetailState {
  s = syncFinance(s);
  permit(role);
  const r = s.finance.requests.find((x) => x.id === id);
  check(r, "Unknown financial request.");
  let updated: FinanceRequest,
    next = s;
  if (action === "approve") {
    check(
      role === "admin" && r.status === "draft" && r.preparedBy === "finance",
      "Independent simulated owner approval required.",
    );
    validateRequest(s, r, at);
    updated = { ...r, status: "approved", approvedAt: at, approvedBy: "admin" };
  } else if (action === "cancel") {
    check(
      (role === "admin" || role === "finance") && ["draft", "approved"].includes(r.status),
      "Only unrecorded requests can be cancelled.",
    );
    updated = { ...r, status: "cancelled", cancelledAt: at };
  } else {
    check(
      action === "record" &&
        role === "finance" &&
        r.status === "approved" &&
        r.approvedBy === "admin",
      "Approval and finance recording required; duplicate posting denied.",
    );
    validateRequest(s, r, at);
    const amount = r.amount.minor;
    const base = { key: "request:" + r.id, at, currency: r.amount.currency, source: r.id };
    let kind: JournalKind, transfers: Transfer[], supplier: JournalEntry["supplier"];
    switch (r.kind) {
      case "settlement":
        kind = "supplier-payment";
        transfers = [["supplier-payable", "demo-cash", amount]];
        supplier = { id: r.supplierId!, delta: -amount };
        break;
      case "deduction":
        kind = "deduction";
        transfers = [["supplier-payable", "supplier-adjustment-control", amount]];
        supplier = { id: r.supplierId!, delta: -amount };
        break;
      case "deduction-reversal":
        kind = "deduction-reversal";
        transfers = [["supplier-adjustment-control", "supplier-payable", amount]];
        supplier = { id: r.supplierId!, delta: amount };
        break;
      case "expense":
        kind = "expense";
        transfers = [["operating-expense", "demo-cash", amount]];
        break;
      case "expense-reversal":
        kind = "expense-reversal";
        transfers = [["demo-cash", "operating-expense", amount]];
        break;
      case "customer-receipt":
        kind = "customer-receipt";
        transfers = [["demo-cash", "receivables", amount]];
        break;
      case "customer-refund":
        kind = "customer-refund";
        transfers = [["receivables", "demo-cash", amount]];
        break;
    }
    next = post(
      s,
      {
        ...base,
        kind,
        ...(supplier ? { supplier } : {}),
        ...(r.orderId ? { orderId: r.orderId } : {}),
        ...(r.reversalId ? { reversalOf: "request:" + r.reversalId } : {}),
      },
      transfers,
    );
    updated = { ...r, status: "recorded", recordedAt: at, recordedBy: "finance" };
  }
  return audit(
    {
      ...next,
      finance: {
        ...next.finance,
        requests: next.finance.requests.map((x) => (x.id === id ? updated : x)),
      },
    },
    role,
    "finance-" + action,
    id,
    at,
  );
}
export function supplierStatement(s: RetailState, id: string, month: string) {
  check(
    s.workspace.suppliers.some((x) => x.id === id && ["approved", "pending"].includes(x.status)),
    "Supplier access denied.",
  );
  check(validMonth(month), "Valid month required.");
  const entries = s.finance.entries.filter((e) => e.supplier?.id === id);
  const rows = entries
    .filter((e) => monthOf(e.at) === month)
    .map((e) => ({
      id: e.id,
      date: e.at.slice(0, 10),
      kind: e.kind,
      currency: e.currency,
      amount: e.supplier!.delta,
      productId: e.supplier!.productId,
      lotId: e.supplier!.lotId,
      agreementId: e.supplier!.agreementId,
      quantity: e.supplier!.quantity,
      agreed: e.supplier!.agreed ? { ...e.supplier!.agreed } : undefined,
    }));
  const totals = currencies
    .filter((currency) => entries.some((e) => e.currency === currency))
    .map((currency) => {
      const own = entries.filter((e) => e.currency === currency);
      const period = own.filter((e) => monthOf(e.at) === month);
      const opening = sum(own.filter((e) => monthOf(e.at) < month).map((e) => e.supplier!.delta));
      const earned = sum(
        period
          .filter((e) => ["purchase-accrual", "consignment-accrual"].includes(e.kind))
          .map((e) => e.supplier!.delta),
      );
      const returns = safe(
        -sum(period.filter((e) => e.kind === "consignment-return").map((e) => e.supplier!.delta)),
      );
      const deductions = safe(
        -sum(
          period
            .filter((e) => ["deduction", "deduction-reversal"].includes(e.kind))
            .map((e) => e.supplier!.delta),
        ),
      );
      const paid = safe(
        -sum(period.filter((e) => e.kind === "supplier-payment").map((e) => e.supplier!.delta)),
      );
      return {
        currency,
        opening,
        earned,
        returns,
        deductions,
        paid,
        closing: safe(opening + earned - returns - deductions - paid),
        current: supplierBalance(s, id, currency),
      };
    });
  const settlements = s.finance.requests
    .filter(
      (r) =>
        r.kind === "settlement" &&
        r.supplierId === id &&
        r.month === month &&
        r.status !== "draft" &&
        r.status !== "cancelled",
    )
    .map((r) => ({
      reference: r.id,
      amount: { ...r.amount },
      status: r.status,
      month: r.month,
      recorded: r.recordedAt?.slice(0, 10),
    }));
  return { month, rows, totals, settlements };
}
export function adminFinance(s: RetailState, role: StaffRole, month: string) {
  permit(role);
  check(validMonth(month), "Valid report month required.");
  const period = s.finance.entries.filter((e) => monthOf(e.at) === month);
  const reporting = currencies
    .map((currency) => {
      const e = period.filter((x) => x.currency === currency),
        all = s.finance.entries.filter((x) => x.currency === currency);
      const merchandise = -accountNet(e, "merchandise"),
        delivery = -accountNet(e, "delivery"),
        cogs = accountNet(e, "cost-of-sales"),
        expense = accountNet(e, "operating-expense");
      const grossProfit = merchandise - cogs;
      const supplierBalances = s.workspace.suppliers.map((p) => supplierBalance(s, p.id, currency));
      const customerBalances = s.orders
        .filter((o) => (o.trade?.currency ?? "GBP") === currency)
        .map((o) => orderReceivable(s, o.id));
      return {
        currency,
        merchandise,
        delivery,
        cogs,
        grossProfit,
        expense,
        contribution: grossProfit + delivery - expense,
        salesTax: -accountNet(e, "sales-tax"),
        receipts: sum(
          e.filter((e) => e.kind === "customer-receipt").map((e) => accountNet([e], "demo-cash")),
        ),
        refunds: -sum(
          e.filter((e) => e.kind === "customer-refund").map((e) => accountNet([e], "demo-cash")),
        ),
        supplierPayable: sum(supplierBalances.filter((n) => n > 0)),
        supplierRecovery: -sum(supplierBalances.filter((n) => n < 0)),
        customerReceivable: sum(customerBalances.filter((n) => n > 0)),
        customerCredit: -sum(customerBalances.filter((n) => n < 0)),
        simulatedCash: accountNet(all, "demo-cash"),
        active: all.length > 0,
      };
    })
    .filter((r) => r.active);
  const suppliers = s.workspace.suppliers
    .flatMap((p) =>
      currencies.map((currency) => ({
        id: p.id,
        brand: p.brand,
        currency,
        balance: supplierBalance(s, p.id, currency),
        eligible: eligibleSettlement(s, p.id, currency, month),
        status: p.status,
      })),
    )
    .filter((x) => x.balance !== 0);
  const orders = s.orders
    .filter((o) => o.status === "delivered" || o.status === "returned")
    .map((o) => ({
      id: o.id,
      channel: o.trade ? "Wholesale" : "Retail",
      currency: o.trade?.currency ?? "GBP",
      balance: orderReceivable(s, o.id),
      collected: demoCustomerCollected(s, o.id),
      status: o.status,
    }));
  const imports = s.workspace.operations.shipments.map((sh) => {
    const cs = s.workspace.operations.costs.filter((c) => c.shipmentId === sh.id),
      final = cs.filter((c) => c.kind === "final").at(-1),
      estimate = cs.filter((c) => c.kind === "estimate").at(-1);
    const net = final ? sum(final.allocations.map((a) => a.netMinor)) : 0,
      tax = final ? sum(final.allocations.map((a) => a.recoverableMinor)) : 0;
    const declared = sum(sh.lines.map((l) => l.quantity)),
      received = sum(sh.receipts.map((r) => r.received)),
      shortage = sum(sh.receipts.map((r) => r.shortage));
    const booked = final
      ? accountNet(
          s.finance.entries.filter(
            (e) => e.kind === "import-cost" && cs.some((c) => c.id === e.source),
          ),
          "import-acquisition-control",
        )
      : 0;
    return {
      id: sh.id,
      status: sh.status,
      declared,
      received,
      shortage,
      estimate: estimate?.totalMinor,
      final: final?.totalMinor,
      net,
      tax,
      booked,
      reconciled: !!final && received + shortage === declared && booked === net,
    };
  });
  const stock = s.workspace.operations.lots.map((l) => {
    const c = s.workspace.operations.costs
      .filter((c) => c.shipmentId === l.shipmentId && c.kind === "final")
      .at(-1)
      ?.lines.find((x) => x.lineId === l.lineId);
    const units = l.balances.available + l.balances.reserved;
    return {
      id: l.id,
      productId: l.productId,
      terms: l.terms,
      units,
      basis: c ? Math.round((c.totalMinor * units) / c.quantity) : undefined,
    };
  });
  const productMargins = period
    .filter((e) => e.productId && e.channel)
    .reduce((acc, e) => {
      const key = e.productId + ":" + e.channel + ":" + e.currency;
      const p = acc.get(key) ?? {
        productId: e.productId!,
        channel: e.channel!,
        currency: e.currency,
        net: 0,
        cost: 0,
      };
      p.net -= accountNet([e], "merchandise");
      p.cost += accountNet([e], "cost-of-sales");
      acc.set(key, p);
      return acc;
    }, new Map<string, { productId: string; channel: string; currency: Currency; net: number; cost: number }>());
  return {
    reporting,
    suppliers,
    orders,
    imports,
    stock,
    margins: [...productMargins.values()],
    journal: period,
    requests: s.finance.requests,
    balanced: currencies.every((c) => {
      const entries = s.finance.entries.filter((e) => e.currency === c);
      return sum(entries.flatMap((e) => e.postings.map((p) => p.debit - p.credit))) === 0;
    }),
  };
}
