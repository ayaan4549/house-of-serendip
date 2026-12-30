import type { Currency, Money } from "@/modules/commerce/model";
import type { Workspace, StaffRole } from "./model";
export type ImportCurrency = Extract<Currency, "GBP" | "LKR" | "USD">;
export type Fx = { currency: Currency; rate: string; date: string; source: string };
export type ShipmentStatus =
  "draft" | "dispatched" | "in-transit" | "customs" | "arrived" | "closed";
export const documentKinds = [
  "Commercial invoice",
  "Packing list",
  "Transport document",
  "Customs declaration",
  "Origin certificate",
] as const;
export const expenseKinds = [
  "Freight",
  "Insurance",
  "Customs duty",
  "Import VAT",
  "Clearance",
  "Handling",
  "Transport",
  "Packaging",
  "Other acquisition",
] as const;
export type AllocationMethod = "quantity" | "weight" | "volume" | "value" | "manual";
export type ShipmentLine = {
  id: string;
  productId: string;
  supplierId: string;
  agreementId: string;
  terms: "consignment" | "purchase";
  agreed: Money;
  quantity: number;
  weight: number;
  volume: number;
  commodityCode: string;
  origin: "LK";
  unique: boolean;
};
export type Shipment = {
  id: string;
  reference: string;
  agent: string;
  tracking: string;
  eta: string;
  status: ShipmentStatus;
  lines: ShipmentLine[];
  documents: { kind: (typeof documentKinds)[number]; reference: string }[];
  receipts: Receipt[];
};
export type Receipt = {
  reference: string;
  lineId: string;
  received: number;
  shortage: number;
  at: string;
};
export type Expense = {
  kind: (typeof expenseKinds)[number];
  amount: Money;
  recoverableMinor: number;
  method: AllocationMethod;
  manual?: Record<string, number> | undefined;
  evidence: string;
};
export type CostLine = {
  lineId: string;
  productId: string;
  quantity: number;
  goodsMinor: number;
  allocatedMinor: number;
  recoverableMinor: number;
  totalMinor: number;
  unitMinor: number;
};
export type CostVersion = {
  id: string;
  shipmentId: string;
  kind: "estimate" | "final";
  version: number;
  at: string;
  fx: Fx[];
  expenses: Expense[];
  allocations: {
    expenseIndex: number;
    lineId: string;
    grossMinor: number;
    recoverableMinor: number;
    netMinor: number;
  }[];
  lines: CostLine[];
  totalMinor: number;
  recoverableMinor: number;
};
export const stockStates = [
  "inspection",
  "available",
  "reserved",
  "damaged",
  "sold",
  "returned",
] as const;
export type StockState = (typeof stockStates)[number];
export type Lot = {
  id: string;
  shipmentId: string;
  lineId: string;
  productId: string;
  supplierId: string;
  sku: string;
  barcode: string;
  location: string;
  agreementId: string;
  terms: ShipmentLine["terms"];
  agreed: Money;
  unique: boolean;
  received: number;
  balances: Record<StockState, number>;
};
export type Movement = {
  id: string;
  lotId: string;
  from: StockState | "external";
  to: StockState;
  quantity: number;
  at: string;
  reason: string;
};
export type PriceInput = {
  productId: string;
  costId: string;
  lineId: string;
  channel: "retail" | "wholesale";
  method: "percent" | "fixed" | "manual";
  value: number;
  vatBps: number;
  promoBps: number;
  minimumMarginBps: number;
};
export type PriceVersion = PriceInput & {
  id: string;
  at: string;
  costMinor: number;
  netMinor: number;
  grossMinor: number;
  promoNetMinor: number;
  promoGrossMinor: number;
  marginBps: number;
  baseMarginBps: number;
  status: "draft" | "approved";
  warning: boolean;
  approvalReason?: string;
};
export type Operations = {
  shipments: Shipment[];
  costs: CostVersion[];
  lots: Lot[];
  movements: Movement[];
  prices: PriceVersion[];
  locations: { lotId: string; from: string; to: string; at: string }[];
};
export const emptyOperations = (): Operations => ({
  shipments: [],
  costs: [],
  lots: [],
  movements: [],
  prices: [],
  locations: [],
});
export type OperationCommand =
  | { kind: "shipment"; reference: string; agent: string; tracking: string; eta: string }
  | {
      kind: "line";
      shipmentId: string;
      productId: string;
      quantity: number;
      weight: number;
      volume: number;
      commodityCode: string;
      unique: boolean;
    }
  | { kind: "document"; shipmentId: string; document: Shipment["documents"][number] }
  | { kind: "advance"; shipmentId: string; status: ShipmentStatus }
  | {
      kind: "receipt";
      shipmentId: string;
      lineId: string;
      reference: string;
      received: number;
      shortage: number;
      barcode: string;
      location: string;
    }
  | {
      kind: "cost";
      shipmentId: string;
      costKind: CostVersion["kind"];
      fx: Fx[];
      expenses: Expense[];
    }
  | {
      kind: "move";
      lotId: string;
      from: StockState;
      to: StockState;
      quantity: number;
      reason: string;
    }
  | { kind: "relocate"; lotId: string; location: string }
  | { kind: "price"; input: PriceInput }
  | { kind: "approvePrice"; priceId: string; reason: string };

const check: (v: unknown, m: string) => asserts v = (v, m) => {
  if (!v) throw new Error(m);
};
const integer = (n: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
const safe = (n: bigint) => {
  const v = Number(n);
  check(integer(v), "Amount exceeds supported range.");
  return v;
};
const sum = (x: number[]) => safe(x.reduce((n, v) => n + BigInt(v), 0n));
const round = (n: bigint, d: bigint) => safe((n + d / 2n) / d);
const date = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const label = (s: string) => typeof s === "string" && s.trim().length > 0 && s.length <= 160;
const id = (p: string, x: { id: string }[]) => p + "-" + String(x.length + 1).padStart(4, "0");
const currencies: Currency[] = ["GBP", "LKR", "USD", "EUR"];
const moneyOk = (m: Money) => currencies.includes(m.currency) && integer(m.minor);
export function parseMinor(s: string) {
  check(
    /^\d{1,12}(\.\d{1,2})?$/.test(s),
    "Use a nonnegative amount with up to two decimal places.",
  );
  const [a, b = ""] = s.split(".");
  return safe(BigInt(a!) * 100n + BigInt(b.padEnd(2, "0")));
}
export function convertMinor(amount: Money, fx: Fx[]): number {
  check(moneyOk(amount), "Invalid currency or amount.");
  if (amount.currency === "GBP") return amount.minor;
  const rate = fx.find((x) => x.currency === amount.currency);
  check(
    rate && /^\d{1,8}(\.\d{1,12})?$/.test(rate.rate) && date(rate.date) && label(rate.source),
    "Historical FX snapshot required.",
  );
  const [whole, fraction = ""] = rate.rate.split(".");
  const den = 10n ** BigInt(fraction.length);
  const numerator = BigInt(whole!) * den + BigInt(fraction || "0");
  check(numerator > 0n, "FX rate must be positive.");
  return round(BigInt(amount.minor) * numerator, den);
}
// Largest remainder; ties use stable line order. Exact integer reconciliation.
export function allocateMinor(total: number, weights: number[]): number[] {
  check(
    integer(total) && weights.length > 0 && weights.every((w) => integer(w)),
    "Invalid allocation basis.",
  );
  const denominator = weights.reduce((n, w) => n + BigInt(w), 0n);
  check(denominator > 0n, "Allocation needs a positive basis.");
  const parts = weights.map((w, i) => {
    const n = BigInt(total) * BigInt(w);
    return { i, base: n / denominator, remainder: n % denominator };
  });
  const residual = Number(BigInt(total) - parts.reduce((n, p) => n + p.base, 0n));
  const order = [...parts].sort((a, b) =>
    a.remainder === b.remainder ? a.i - b.i : a.remainder > b.remainder ? -1 : 1,
  );
  order.slice(0, residual).forEach((p) => p.base++);
  return parts.map((p) => safe(p.base));
}
export function calculateCosts(
  shipment: Shipment,
  kind: CostVersion["kind"],
  fx: Fx[],
  expenses: Expense[],
  at: string,
): Omit<CostVersion, "id" | "version"> {
  check(shipment.lines.length > 0, "Add shipment lines first.");
  check(
    new Set(fx.map((x) => x.currency)).size === fx.length &&
      fx.every(
        (x) =>
          x.currency !== "GBP" &&
          currencies.includes(x.currency) &&
          date(x.date) &&
          x.date <= at.slice(0, 10) &&
          label(x.source),
      ),
    "Use unique, dated historical FX snapshots.",
  );
  // Validate all supplied rates, even if no expense currently uses them.
  fx.forEach((x) => convertMinor({ currency: x.currency, minor: 100 }, fx));
  if (kind === "final")
    check(
      shipment.status === "closed" &&
        shipment.lines.every(
          (l) =>
            shipment.receipts
              .filter((r) => r.lineId === l.id)
              .reduce((n, r) => n + r.received + r.shortage, 0) === l.quantity,
        ),
      "Close and fully reconcile the shipment before final costing.",
    );
  const lines: CostLine[] = shipment.lines.map((l) => ({
    lineId: l.id,
    productId: l.productId,
    quantity: l.quantity,
    goodsMinor: convertMinor(
      { currency: l.agreed.currency, minor: safe(BigInt(l.agreed.minor) * BigInt(l.quantity)) },
      fx,
    ),
    allocatedMinor: 0,
    recoverableMinor: 0,
    totalMinor: 0,
    unitMinor: 0,
  }));
  const allocations: CostVersion["allocations"] = [];
  expenses.forEach((expense, i) => {
    check(
      expenseKinds.includes(expense.kind) &&
        moneyOk(expense.amount) &&
        integer(expense.recoverableMinor, 0, expense.amount.minor) &&
        label(expense.evidence),
      "Valid expense, evidence reference and recoverable tax required.",
    );
    check(
      expense.kind === "Import VAT" || expense.recoverableMinor === 0,
      "Only separately recorded import VAT may be recoverable in this demo.",
    );
    const gross = convertMinor(expense.amount, fx),
      recoverable = convertMinor(
        { currency: expense.amount.currency, minor: expense.recoverableMinor },
        fx,
      ),
      net = gross - recoverable;
    const weights = shipment.lines.map((l, j) =>
      expense.method === "quantity"
        ? l.quantity
        : expense.method === "weight"
          ? l.weight
          : expense.method === "volume"
            ? l.volume
            : expense.method === "value"
              ? lines[j]!.goodsMinor
              : (expense.manual?.[l.id] ?? 0),
    );
    check(
      ["quantity", "weight", "volume", "value", "manual"].includes(expense.method),
      "Unknown allocation method.",
    );
    let amounts: number[];
    if (expense.method === "manual") {
      check(
        expense.manual &&
          Object.keys(expense.manual).every((k) => shipment.lines.some((l) => l.id === k)) &&
          weights.every((w) => integer(w)) &&
          sum(weights) === net,
        "Manual GBP net allocations must exactly match expense.",
      );
      amounts = weights;
    } else amounts = allocateMinor(net, weights);
    // Recoverable tax allocated using same basis; manual zero net tax uses declared quantities.
    const recovery = allocateMinor(
      recoverable,
      weights.some((w) => w > 0) ? weights : shipment.lines.map((l) => l.quantity),
    );
    lines.forEach((l, j) => {
      l.allocatedMinor = sum([l.allocatedMinor, amounts[j]!]);
      l.recoverableMinor = sum([l.recoverableMinor, recovery[j]!]);
      allocations.push({
        expenseIndex: i,
        lineId: l.lineId,
        grossMinor: sum([amounts[j]!, recovery[j]!]),
        recoverableMinor: recovery[j]!,
        netMinor: amounts[j]!,
      });
    });
  });
  lines.forEach((l) => {
    l.totalMinor = sum([l.goodsMinor, l.allocatedMinor]);
    l.unitMinor = safe((BigInt(l.totalMinor) + BigInt(l.quantity) - 1n) / BigInt(l.quantity));
  });
  return {
    shipmentId: shipment.id,
    kind,
    at,
    fx: structuredClone(fx),
    expenses: structuredClone(expenses),
    allocations,
    lines,
    totalMinor: sum(lines.map((l) => l.totalMinor)),
    recoverableMinor: sum(lines.map((l) => l.recoverableMinor)),
  };
}
export function priceQuote(
  input: PriceInput,
  costMinor: number,
): Omit<PriceVersion, "id" | "at" | "status"> {
  check(
    integer(costMinor, 1) &&
      ["retail", "wholesale"].includes(input.channel) &&
      ["percent", "fixed", "manual"].includes(input.method) &&
      integer(input.value, 0) &&
      integer(input.vatBps, 0, 10000) &&
      integer(input.promoBps, 0, 9999) &&
      integer(input.minimumMarginBps, 0, 10000),
    "Invalid pricing inputs.",
  );
  const net =
    input.method === "percent"
      ? sum([costMinor, round(BigInt(costMinor) * BigInt(input.value), 10000n)])
      : input.method === "fixed"
        ? sum([costMinor, input.value])
        : input.value;
  check(net > 0, "Selling price must be positive.");
  const promo = round(BigInt(net) * BigInt(10000 - input.promoBps), 10000n);
  check(promo > 0, "Promotional price must be positive.");
  const gross = (n: number) => sum([n, round(BigInt(n) * BigInt(input.vatBps), 10000n)]);
  const delta = BigInt(promo) - BigInt(costMinor);
  const margin = Number((delta * 10000n) / BigInt(promo));
  check(Number.isSafeInteger(margin), "Margin exceeds supported range.");
  return {
    ...input,
    costMinor,
    netMinor: net,
    grossMinor: gross(net),
    promoNetMinor: promo,
    promoGrossMinor: gross(promo),
    marginBps: margin,
    baseMarginBps: Number(((BigInt(net) - BigInt(costMinor)) * 10000n) / BigInt(net)),
    warning: delta < 0n || margin < input.minimumMarginBps,
  };
}
const transitions: Record<StockState, StockState[]> = {
  inspection: ["available", "damaged"],
  available: ["reserved", "damaged"],
  reserved: ["available", "sold", "damaged"],
  damaged: ["inspection"],
  sold: ["returned"],
  returned: ["inspection", "damaged"],
};
const totals = (l: Lot) => sum(Object.values(l.balances));
const shipped = (s: Shipment, lineId: string) =>
  s.receipts.filter((r) => r.lineId === lineId).reduce((n, r) => n + r.received + r.shortage, 0);
export function applyOperation(
  state: Workspace,
  role: StaffRole,
  cmd: OperationCommand,
  at: string,
): string {
  // Mutable only on the cloned workspace in applyCommand. No real authority inferred from browser role.
  check(role === "admin", "Permission denied.");
  const o = state.operations;
  const ship = (id: string) => {
    const s = o.shipments.find((s) => s.id === id);
    check(s, "Shipment not found.");
    return s;
  };
  switch (cmd.kind) {
    case "shipment": {
      check(
        [cmd.reference, cmd.agent, cmd.tracking].every(label) &&
          date(cmd.eta) &&
          !o.shipments.some(
            (s) => s.reference.toLowerCase() === cmd.reference.trim().toLowerCase(),
          ),
        "Unique reference, agent, tracking and valid ETA required.",
      );
      const target = id("IMP", o.shipments);
      o.shipments.push({
        id: target,
        reference: cmd.reference.trim(),
        agent: cmd.agent,
        tracking: cmd.tracking,
        eta: cmd.eta,
        status: "draft",
        lines: [],
        documents: [],
        receipts: [],
      });
      return target;
    }
    case "line": {
      const s = ship(cmd.shipmentId);
      const p = state.submissions.find((p) => p.id === cmd.productId);
      const a = state.agreements.find(
        (a) =>
          a.id === p?.agreedAgreementId &&
          a.supplierId === p?.supplierId &&
          a.status === "approved" &&
          a.effectiveDate <= at.slice(0, 10),
      );
      check(
        s.status === "draft" &&
          p &&
          ["approved", "published"].includes(p.status) &&
          p.agreed &&
          a &&
          state.suppliers.some((x) => x.id === p.supplierId && x.status === "approved"),
        "Draft shipment, approved supplier, approved product/rate and effective agreement required.",
      );
      check(
        integer(cmd.quantity, 1, 1000000) &&
          integer(cmd.weight, 1) &&
          integer(cmd.volume, 1) &&
          label(cmd.commodityCode) &&
          !s.lines.some((l) => l.productId === p.id),
        "Valid quantities, total weight/volume, classification reference and unique shipment product required.",
      );
      const prior = o.shipments.flatMap((s) => s.lines).filter((l) => l.productId === p.id);
      const unique =
        cmd.unique || p.collection === "hand-painted-art" || prior.some((l) => l.unique);
      check(
        !unique || (cmd.quantity === 1 && prior.length === 0),
        "One-of-one artwork may only be declared once with quantity one.",
      );
      check(
        sum([...prior.map((x) => x.quantity), cmd.quantity]) <= p.quantity,
        "Quantity exceeds approved proposal.",
      );
      const target = id(
        "LIN",
        o.shipments.flatMap((s) => s.lines),
      );
      s.lines.push({
        id: target,
        productId: p.id,
        supplierId: p.supplierId,
        agreementId: a.id,
        terms: a.terms,
        agreed: { ...p.agreed },
        quantity: cmd.quantity,
        weight: cmd.weight,
        volume: cmd.volume,
        commodityCode: cmd.commodityCode,
        origin: "LK",
        unique,
      });
      return target;
    }
    case "document": {
      const s = ship(cmd.shipmentId);
      check(
        s.status !== "closed" &&
          documentKinds.includes(cmd.document.kind) &&
          label(cmd.document.reference) &&
          !s.documents.some(
            (d) => d.kind === cmd.document.kind && d.reference === cmd.document.reference,
          ),
        "Valid new synthetic document reference required.",
      );
      s.documents.push({ ...cmd.document });
      return s.id;
    }
    case "advance": {
      const s = ship(cmd.shipmentId);
      const steps: ShipmentStatus[] = [
        "draft",
        "dispatched",
        "in-transit",
        "customs",
        "arrived",
        "closed",
      ];
      check(
        steps[steps.indexOf(s.status) + 1] === cmd.status && s.lines.length > 0,
        "Only the next shipment status is permitted.",
      );
      if (cmd.status === "dispatched")
        check(
          s.documents.some((d) => d.kind === "Commercial invoice") &&
            s.documents.some((d) => d.kind === "Packing list"),
          "Invoice and packing list references required.",
        );
      if (cmd.status === "closed")
        check(
          s.documents.some((d) => d.kind === "Customs declaration") &&
            s.lines.every((l) => shipped(s, l.id) === l.quantity),
          "Customs reference and fully reconciled received/shortage quantities required.",
        );
      s.status = cmd.status;
      return s.id;
    }
    case "receipt": {
      const s = ship(cmd.shipmentId);
      const l = s.lines.find((l) => l.id === cmd.lineId);
      check(
        s.status === "arrived" &&
          l &&
          label(cmd.reference) &&
          !o.shipments.some((s) => s.receipts.some((r) => r.reference === cmd.reference)) &&
          integer(cmd.received) &&
          integer(cmd.shortage) &&
          cmd.received + cmd.shortage > 0 &&
          cmd.received + cmd.shortage <= l.quantity - shipped(s, l.id),
        "Arrived shipment, unique receipt and unreconciled quantity required.",
      );
      if (cmd.received > 0) {
        check(
          label(cmd.barcode) &&
            label(cmd.location) &&
            !o.lots.some((x) => x.barcode.toLowerCase() === cmd.barcode.toLowerCase()),
          "Unique batch barcode and stock location required.",
        );
        const target = id("LOT", o.lots);
        o.lots.push({
          id: target,
          shipmentId: s.id,
          lineId: l.id,
          productId: l.productId,
          supplierId: l.supplierId,
          sku: "SKU-" + l.productId,
          barcode: cmd.barcode,
          location: cmd.location,
          agreementId: l.agreementId,
          terms: l.terms,
          agreed: { ...l.agreed },
          unique: l.unique,
          received: cmd.received,
          balances: {
            inspection: cmd.received,
            available: 0,
            reserved: 0,
            damaged: 0,
            sold: 0,
            returned: 0,
          },
        });
        o.movements.push({
          id: id("MOV", o.movements),
          lotId: target,
          from: "external",
          to: "inspection",
          quantity: cmd.received,
          at,
          reason: "Goods receipt " + cmd.reference,
        });
      }
      s.receipts.push({
        reference: cmd.reference,
        lineId: l.id,
        received: cmd.received,
        shortage: cmd.shortage,
        at,
      });
      return cmd.reference;
    }
    case "cost": {
      const s = ship(cmd.shipmentId);
      check(cmd.costKind === "estimate" || cmd.costKind === "final", "Invalid costing kind.");
      const calculated = calculateCosts(s, cmd.costKind, cmd.fx, cmd.expenses, at);
      const target = id("COST", o.costs);
      o.costs.push({
        ...calculated,
        id: target,
        version: o.costs.filter((c) => c.shipmentId === s.id).length + 1,
      });
      if (cmd.costKind === "final")
        state.submissions
          .filter((p) => p.status === "published" && s.lines.some((l) => l.productId === p.id))
          .forEach((p) => (p.status = "approved"));
      return target;
    }
    case "move": {
      const l = o.lots.find((l) => l.id === cmd.lotId);
      check(
        l &&
          stockStates.includes(cmd.from) &&
          stockStates.includes(cmd.to) &&
          transitions[cmd.from].includes(cmd.to) &&
          integer(cmd.quantity, 1) &&
          l.balances[cmd.from] >= cmd.quantity &&
          label(cmd.reason),
        "Invalid stock transition or insufficient stock.",
      );
      l.balances[cmd.from] -= cmd.quantity;
      l.balances[cmd.to] += cmd.quantity;
      check(
        totals(l) === l.received && (!l.unique || l.received === 1),
        "Stock quantity must reconcile.",
      );
      o.movements.push({
        id: id("MOV", o.movements),
        lotId: l.id,
        from: cmd.from,
        to: cmd.to,
        quantity: cmd.quantity,
        at,
        reason: cmd.reason,
      });
      return l.id;
    }
    case "relocate": {
      const l = o.lots.find((l) => l.id === cmd.lotId);
      check(l && label(cmd.location) && l.location !== cmd.location, "New location required.");
      o.locations.push({ lotId: l.id, from: l.location, to: cmd.location, at });
      l.location = cmd.location;
      return l.id;
    }
    case "price": {
      const p = state.submissions.find((p) => p.id === cmd.input.productId);
      const c = o.costs.find((c) => c.id === cmd.input.costId);
      const line = c?.lines.find((l) => l.lineId === cmd.input.lineId && l.productId === p?.id);
      check(
        p &&
          ["approved", "published"].includes(p.status) &&
          p.agreed &&
          c &&
          line &&
          state.suppliers.some((s) => s.id === p.supplierId && s.status === "approved"),
        "Approved product and matching cost snapshot required.",
      );
      const target = id("PRICE", o.prices);
      o.prices.push({ ...priceQuote(cmd.input, line.unitMinor), id: target, status: "draft", at });
      return target;
    }
    case "approvePrice": {
      const price = o.prices.find((p) => p.id === cmd.priceId);
      const c = o.costs.find((c) => c.id === price?.costId);
      check(
        price?.status === "draft" &&
          c?.kind === "final" &&
          o.costs.filter((x) => x.shipmentId === c.shipmentId && x.kind === "final").at(-1)?.id ===
            c.id &&
          (!price.warning || label(cmd.reason)),
        "Latest final cost and recorded margin exception reason required.",
      );
      const p = state.submissions.find((p) => p.id === price.productId);
      check(
        p && state.suppliers.some((s) => s.id === p.supplierId && s.status === "approved"),
        "Supplier must be approved.",
      );
      price.status = "approved";
      price.approvalReason = cmd.reason;
      if (p.status === "published") p.status = "approved";
      return price.id;
    }
  }
}
export function approvedSellingPrices(o: Operations, productId: string, requireStock = true) {
  const lookup = (channel: PriceInput["channel"]) =>
    o.prices
      .filter((p) => p.productId === productId && p.channel === channel && p.status === "approved")
      .at(-1);
  const retail = lookup("retail"),
    wholesale = lookup("wholesale");
  if (
    !retail ||
    !wholesale ||
    retail.costId !== wholesale.costId ||
    retail.lineId !== wholesale.lineId ||
    retail.vatBps !== wholesale.vatBps ||
    wholesale.promoNetMinor > retail.promoNetMinor ||
    wholesale.netMinor > retail.netMinor
  )
    return undefined;
  const cost = o.costs.find((c) => c.id === retail.costId);
  if (
    !cost ||
    cost.kind !== "final" ||
    o.costs.filter((c) => c.shipmentId === cost.shipmentId && c.kind === "final").at(-1)?.id !==
      cost.id ||
    (requireStock && !o.lots.some((l) => l.lineId === retail.lineId && l.balances.available > 0))
  )
    return undefined;
  return { retail, wholesale };
}
export function supplierStockProjection(o: Operations, ownId: string) {
  return o.lots
    .filter((l) => l.supplierId === ownId)
    .map((l) => ({
      id: l.id,
      productId: l.productId,
      sku: l.sku,
      terms: l.terms,
      agreed: { ...l.agreed },
      received: l.received,
      balances: { ...l.balances },
    }));
}

// Illustrative consignment sale accrual basis only. No posted earnings, deductions or payout.
export function simulatedConsignmentBasis(l: Lot): Money {
  check(l.terms === "consignment", "Purchase settlement is not a consignment sale.");
  return {
    currency: l.agreed.currency,
    minor: safe(BigInt(l.agreed.minor) * BigInt(l.balances.sold)),
  };
}

// No aggregate shipment quantities, other suppliers, invoices, costs or tracking details in supplier DTO.
export function supplierShipmentProjection(o: Operations, ownId: string) {
  return o.shipments.flatMap((s) =>
    s.lines
      .filter((l) => l.supplierId === ownId)
      .map((l) => ({
        shipmentStatus: s.status,
        eta: s.eta,
        lineId: l.id,
        productId: l.productId,
        declared: l.quantity,
        received: s.receipts.filter((r) => r.lineId === l.id).reduce((n, r) => n + r.received, 0),
        shortage: s.receipts.filter((r) => r.lineId === l.id).reduce((n, r) => n + r.shortage, 0),
      })),
  );
}
