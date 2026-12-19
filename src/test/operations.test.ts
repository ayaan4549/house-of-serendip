import { describe, it, expect } from "vitest";
import { demoWorkspace } from "@/modules/admin/fixtures";
import {
  applyCommand,
  supplierProjection,
  type Workspace,
  type StaffRole,
} from "@/modules/admin/model";
import { loadImportExample } from "@/modules/admin/operations-example";
import {
  allocateMinor,
  convertMinor,
  calculateCosts,
  priceQuote,
  parseMinor,
  simulatedConsignmentBasis,
  type OperationCommand,
  type Expense,
  type Fx,
  type AllocationMethod,
  type PriceInput,
} from "@/modules/admin/operations";
const at = "2026-12-19T22:00:00Z";
const fx: Fx[] = [
  { currency: "LKR", rate: "0.0025", date: "2026-12-18", source: "Demo historical" },
  { currency: "USD", rate: "0.8", date: "2026-12-18", source: "Demo historical" },
];
const example = () => loadImportExample(demoWorkspace(), at);
const op = (s: Workspace, command: OperationCommand, role: StaffRole = "admin") =>
  applyCommand(s, role, { type: "operation", command }, at);
const expense = (method: AllocationMethod = "quantity"): Expense => ({
  kind: "Freight",
  amount: { currency: "GBP", minor: 1001 },
  recoverableMinor: 0,
  method,
  evidence: "DEMO",
});
function received() {
  let s = example();
  let ship = s.operations.shipments[0]!;
  for (const status of ["dispatched", "in-transit", "customs", "arrived"] as const)
    s = op(s, { kind: "advance", shipmentId: ship.id, status });
  ship = s.operations.shipments[0]!;
  for (const [i, line] of ship.lines.entries())
    s = op(s, {
      kind: "receipt",
      shipmentId: ship.id,
      lineId: line.id,
      reference: "DEMO-REC-" + i,
      received: i === 0 ? 9 : 10,
      shortage: i === 0 ? 1 : 0,
      barcode: "DEMO-BAR-" + i,
      location: "QC",
    });
  s = op(s, {
    kind: "move",
    lotId: "LOT-0001",
    from: "inspection",
    to: "damaged",
    quantity: 1,
    reason: "Demo inspection",
  });
  s = op(s, {
    kind: "move",
    lotId: "LOT-0001",
    from: "inspection",
    to: "available",
    quantity: 8,
    reason: "Demo inspection",
  });
  return op(s, { kind: "advance", shipmentId: ship.id, status: "closed" });
}
describe("Stage 4D exact arithmetic", () => {
  it("parses integer money without floating point", () => {
    expect(parseMinor("12.34")).toBe(1234);
    expect(parseMinor("0.01")).toBe(1);
    expect(() => parseMinor("1.001")).toThrow();
    expect(() => parseMinor("-1")).toThrow();
  });
  it("uses historical decimal conversion with half-up rounding", () => {
    expect(convertMinor({ currency: "LKR", minor: 200000 }, fx)).toBe(500);
    expect(convertMinor({ currency: "USD", minor: 600 }, fx)).toBe(480);
    expect(convertMinor({ currency: "GBP", minor: 11 }, [])).toBe(11);
    expect(convertMinor({ currency: "USD", minor: 1 }, [{ ...fx[1]!, rate: "0.5" }])).toBe(1);
    expect(() => convertMinor({ currency: "USD", minor: 100 }, [])).toThrow();
    expect(() =>
      convertMinor({ currency: "USD", minor: 100 }, [{ ...fx[1]!, rate: "0" }]),
    ).toThrow();
  });
  it("allocates odd pennies deterministically and conserves exact total", () => {
    expect(allocateMinor(10, [1, 1, 1])).toEqual([4, 3, 3]);
    expect(allocateMinor(101, [1, 2])).toEqual([34, 67]);
    expect(() => allocateMinor(1, [0, 0])).toThrow();
    expect(() => allocateMinor(-1, [1])).toThrow();
  });
  it.each(["quantity", "weight", "volume", "value"] as AllocationMethod[])(
    "reconciles %s cost allocation",
    (method) => {
      const c = calculateCosts(
        example().operations.shipments[0]!,
        "estimate",
        fx,
        [expense(method)],
        at,
      );
      expect(c.lines.map((l) => l.goodsMinor)).toEqual([5000, 4800]);
      expect(c.lines.reduce((n, l) => n + l.allocatedMinor, 0)).toBe(1001);
      expect(c.totalMinor).toBe(10801);
      const expected = {
        quantity: [501, 500],
        weight: [334, 667],
        volume: [400, 601],
        value: [511, 490],
      };
      expect(c.lines.map((l) => l.allocatedMinor)).toEqual(
        expected[method as keyof typeof expected],
      );
    },
  );
  it("manual net cost allocation must match exactly", () => {
    const ship = example().operations.shipments[0]!;
    const e = {
      ...expense("manual"),
      manual: { [ship.lines[0]!.id]: 800, [ship.lines[1]!.id]: 201 },
    };
    expect(
      calculateCosts(ship, "estimate", fx, [e], at).lines.map((l) => l.allocatedMinor),
    ).toEqual([800, 201]);
    expect(() =>
      calculateCosts(ship, "estimate", fx, [{ ...e, manual: { [ship.lines[0]!.id]: 1000 } }], at),
    ).toThrow("exactly");
  });
  it("excludes recoverable import VAT and retains gross/net evidence", () => {
    const s = example().operations.shipments[0]!;
    const c = calculateCosts(
      s,
      "estimate",
      fx,
      [
        {
          ...expense(),
          kind: "Import VAT",
          amount: { currency: "USD", minor: 1000 },
          recoverableMinor: 750,
        },
      ],
      at,
    );
    expect(c.totalMinor).toBe(10000);
    expect(c.recoverableMinor).toBe(600);
    expect(c.allocations.reduce((n, a) => n + a.grossMinor, 0)).toBe(800);
    expect(() =>
      calculateCosts(s, "estimate", fx, [{ ...expense(), recoverableMinor: 1 }], at),
    ).toThrow("Only");
  });
  it("rejects future rates, premature final and conflicting manual line references", () => {
    const s = example().operations.shipments[0]!;
    expect(() => calculateCosts(s, "final", fx, [], at)).toThrow("Close");
    expect(() =>
      calculateCosts(s, "estimate", [{ ...fx[0]!, date: "2027-01-01" }, fx[1]!], [], at),
    ).toThrow("historical");
    expect(() =>
      calculateCosts(s, "estimate", fx, [{ ...expense("manual"), manual: { other: 1001 } }], at),
    ).toThrow();
  });
  it("calculates markup, inclusive VAT, promotions and margin warnings", () => {
    const i: PriceInput = {
      productId: "p",
      costId: "c",
      lineId: "l",
      channel: "retail",
      method: "percent",
      value: 5000,
      vatBps: 2000,
      promoBps: 1000,
      minimumMarginBps: 3000,
    };
    expect(priceQuote(i, 1000)).toMatchObject({
      netMinor: 1500,
      grossMinor: 1800,
      promoNetMinor: 1350,
      promoGrossMinor: 1620,
      marginBps: 2592,
      warning: true,
    });
    expect(priceQuote({ ...i, method: "fixed", value: 500, promoBps: 0 }, 1000)).toMatchObject({
      netMinor: 1500,
      marginBps: 3333,
      warning: false,
    });
    expect(priceQuote({ ...i, method: "manual", value: 500, promoBps: 0 }, 1000)).toMatchObject({
      netMinor: 500,
      marginBps: -10000,
      warning: true,
    });
    expect(() => priceQuote({ ...i, promoBps: 10000 }, 1000)).toThrow();
  });
});
describe("Stage 4D integrated workflows", () => {
  it("loads two approved suppliers, immutable supplier agreements and auditable shipment", () => {
    const s = example();
    expect(s.operations.shipments[0]!.lines.map((l) => l.terms)).toEqual([
      "consignment",
      "purchase",
    ]);
    expect(new Set(s.operations.shipments[0]!.lines.map((l) => l.supplierId)).size).toBe(2);
    expect(s.audit.some((a) => a.action === "line")).toBe(true);
    expect(() => loadImportExample(s, at)).toThrow();
  });
  it("snapshots the agreement associated with the approved rate even after newer terms", () => {
    let s = demoWorkspace();
    s = applyCommand(s, "admin", { type: "review", id: "PRD-0001", decision: "approved" }, at);
    s = applyCommand(
      s,
      "admin",
      { type: "supplierPrice", id: "PRD-0001", amount: { currency: "LKR", minor: 200000 } },
      at,
    );
    s = applyCommand(
      s,
      "admin",
      { type: "agreement", id: "SUP-0001", terms: "purchase", effectiveDate: "2026-12-19" },
      at,
    );
    s = applyCommand(s, "admin", { type: "approveAgreement", id: "AGR-0002" }, at);
    s = op(s, {
      kind: "shipment",
      reference: "TEST",
      agent: "DEMO",
      tracking: "DEMO",
      eta: "2026-12-20",
    });
    s = op(s, {
      kind: "line",
      shipmentId: "IMP-0001",
      productId: "PRD-0001",
      quantity: 1,
      weight: 1,
      volume: 1,
      commodityCode: "DEMO",
      unique: false,
    });
    expect(s.operations.shipments[0]!.lines[0]).toMatchObject({
      agreementId: "AGR-0001",
      terms: "consignment",
      agreed: { minor: 200000 },
    });
  });
  it("rejects invalid shipment transitions, duplicate references and unapproved product", () => {
    const s = example(),
      ship = s.operations.shipments[0]!;
    expect(() => op(s, { kind: "advance", shipmentId: ship.id, status: "arrived" })).toThrow();
    expect(() =>
      op(s, {
        kind: "shipment",
        reference: ship.reference,
        agent: "x",
        tracking: "x",
        eta: "2026-12-20",
      }),
    ).toThrow();
    expect(() =>
      op(s, {
        kind: "line",
        shipmentId: ship.id,
        productId: "PRD-0001",
        quantity: 1,
        weight: 1,
        volume: 1,
        commodityCode: "DEMO",
        unique: false,
      }),
    ).toThrow();
  });
  it("partial receipts preserve shortage, stock inspection and conservation", () => {
    let s = received();
    const ship = s.operations.shipments[0]!;
    expect(ship.receipts[0]).toMatchObject({ received: 9, shortage: 1 });
    expect(s.operations.lots[0]!.balances).toMatchObject({
      available: 8,
      damaged: 1,
      inspection: 0,
    });
    expect(() =>
      op(s, {
        kind: "receipt",
        shipmentId: ship.id,
        lineId: ship.lines[0]!.id,
        reference: "extra",
        received: 1,
        shortage: 0,
        barcode: "new",
        location: "x",
      }),
    ).toThrow();
    expect(() =>
      op(s, {
        kind: "move",
        lotId: "LOT-0001",
        from: "available",
        to: "sold",
        quantity: 1,
        reason: "skip",
      }),
    ).toThrow();
    expect(() =>
      op(s, {
        kind: "move",
        lotId: "LOT-0001",
        from: "available",
        to: "reserved",
        quantity: 9,
        reason: "over",
      }),
    ).toThrow();
    s = op(s, {
      kind: "move",
      lotId: "LOT-0001",
      from: "available",
      to: "reserved",
      quantity: 2,
      reason: "hold",
    });
    s = op(s, {
      kind: "move",
      lotId: "LOT-0001",
      from: "reserved",
      to: "sold",
      quantity: 2,
      reason: "demo only",
    });
    expect(simulatedConsignmentBasis(s.operations.lots[0]!)).toEqual({
      currency: "LKR",
      minor: 400000,
    });
    s = op(s, {
      kind: "move",
      lotId: "LOT-0001",
      from: "sold",
      to: "returned",
      quantity: 1,
      reason: "demo return",
    });
    expect(simulatedConsignmentBasis(s.operations.lots[0]!)).toEqual({
      currency: "LKR",
      minor: 200000,
    });
    expect(Object.values(s.operations.lots[0]!.balances).reduce((n, v) => n + v, 0)).toBe(9);
    expect(() => simulatedConsignmentBasis(s.operations.lots[1]!)).toThrow("Purchase");
  });
  it("rejects duplicate receipt, barcode and excess declaration before closure", () => {
    let s = example();
    const ship = s.operations.shipments[0]!;
    for (const status of ["dispatched", "in-transit", "customs", "arrived"] as const)
      s = op(s, { kind: "advance", shipmentId: ship.id, status });
    const cmd = {
      kind: "receipt",
      shipmentId: ship.id,
      lineId: ship.lines[0]!.id,
      reference: "R1",
      received: 4,
      shortage: 0,
      barcode: "B1",
      location: "QC",
    } as const;
    s = op(s, cmd);
    expect(() => op(s, cmd)).toThrow();
    expect(() => op(s, { ...cmd, reference: "R2" })).toThrow("barcode");
    expect(() => op(s, { ...cmd, reference: "R2", barcode: "B2", received: 7 })).toThrow();
    expect(() => op(s, { kind: "advance", shipmentId: ship.id, status: "closed" })).toThrow(
      "reconciled",
    );
    s = op(s, { ...cmd, reference: "R2", barcode: "B2", received: 6 });
    expect(s.operations.lots).toHaveLength(2);
  });
  it("versions cost and price records, rejects estimate approval, requires final approved channels and stock, never changes supplier rate", () => {
    let s = received();
    const ship = s.operations.shipments[0]!,
      productId = ship.lines[0]!.productId;
    s = op(s, {
      kind: "cost",
      shipmentId: ship.id,
      costKind: "estimate",
      fx,
      expenses: [expense()],
    });
    const old = structuredClone(s.operations.costs[0]!);
    let input: PriceInput = {
      productId,
      costId: old.id,
      lineId: ship.lines[0]!.id,
      channel: "retail",
      method: "percent",
      value: 5000,
      vatBps: 2000,
      promoBps: 0,
      minimumMarginBps: 1000,
    };
    s = op(s, { kind: "price", input });
    expect(() => op(s, { kind: "approvePrice", priceId: "PRICE-0001", reason: "demo" })).toThrow(
      "final",
    );
    s = op(s, {
      kind: "cost",
      shipmentId: ship.id,
      costKind: "final",
      fx,
      expenses: [expense("weight")],
    });
    expect(s.operations.costs[0]).toEqual(old);
    input = { ...input, costId: "COST-0002" };
    expect(() => applyCommand(s, "admin", { type: "publish", id: productId }, at)).toThrow();
    s = op(s, { kind: "price", input });
    s = op(s, { kind: "approvePrice", priceId: "PRICE-0002", reason: "demo" });
    s = op(s, { kind: "price", input: { ...input, channel: "wholesale", value: 2500 } });
    s = op(s, { kind: "approvePrice", priceId: "PRICE-0003", reason: "demo" });
    s = applyCommand(s, "admin", { type: "publish", id: productId }, at);
    expect(s.submissions.find((p) => p.id === productId)).toMatchObject({
      status: "published",
      agreed: { currency: "LKR", minor: 200000 },
    });
    s = op(s, { kind: "cost", shipmentId: ship.id, costKind: "final", fx, expenses: [] });
    expect(s.submissions.find((p) => p.id === productId)?.status).toBe("approved");
    expect(() => applyCommand(s, "admin", { type: "publish", id: productId }, at)).toThrow(
      "final-cost",
    );
    expect(s.operations.prices[1]!.status).toBe("approved");
  });
  it("requires documented exception for below-cost price and rejects mismatched product", () => {
    let s = received();
    const ship = s.operations.shipments[0]!;
    s = op(s, { kind: "cost", shipmentId: ship.id, costKind: "final", fx, expenses: [] });
    const input: PriceInput = {
      productId: ship.lines[0]!.productId,
      costId: "COST-0001",
      lineId: ship.lines[0]!.id,
      channel: "retail",
      method: "manual",
      value: 100,
      vatBps: 0,
      promoBps: 0,
      minimumMarginBps: 1000,
    };
    expect(() =>
      op(s, { kind: "price", input: { ...input, productId: ship.lines[1]!.productId } }),
    ).toThrow();
    s = op(s, { kind: "price", input });
    expect(() => op(s, { kind: "approvePrice", priceId: "PRICE-0001", reason: "" })).toThrow(
      "exception",
    );
    s = op(s, { kind: "approvePrice", priceId: "PRICE-0001", reason: "Demo exception" });
    expect(s.operations.prices[0]!.approvalReason).toBe("Demo exception");
  });
  it("one-of-one artwork declaration and stock cannot duplicate", () => {
    let s = example();
    const supplier = s.suppliers[2]!;
    s = applyCommand(
      s,
      "admin",
      {
        type: "submit",
        product: {
          supplierId: supplier.id,
          name: "Demo original artwork",
          collection: "hand-painted-art",
          quantity: 2,
          minimum: { currency: "GBP", minor: 1000 },
          consent: true,
        },
      },
      at,
    );
    const product = s.submissions.at(-1)!;
    s = applyCommand(s, "admin", { type: "review", id: product.id, decision: "approved" }, at);
    s = applyCommand(
      s,
      "admin",
      { type: "supplierPrice", id: product.id, amount: { currency: "GBP", minor: 1000 } },
      at,
    );
    const c = {
      kind: "line",
      shipmentId: "IMP-0001",
      productId: product.id,
      quantity: 2,
      weight: 1,
      volume: 1,
      commodityCode: "DEMO",
      unique: false,
    } as const;
    expect(() => op(s, c)).toThrow("One-of-one");
    s = op(s, { ...c, quantity: 1 });
    s = op(s, {
      kind: "shipment",
      reference: "SECOND",
      agent: "demo",
      tracking: "demo",
      eta: "2026-12-20",
    });
    expect(() => op(s, { ...c, shipmentId: "IMP-0002", quantity: 1 })).toThrow("One-of-one");
    for (const status of ["dispatched", "in-transit", "customs", "arrived"] as const)
      s = op(s, { kind: "advance", shipmentId: "IMP-0001", status });
    const art = s.operations.shipments[0]!.lines.find((l) => l.productId === product.id)!;
    s = op(s, {
      kind: "receipt",
      shipmentId: "IMP-0001",
      lineId: art.id,
      reference: "ART-REC",
      received: 1,
      shortage: 0,
      barcode: "ART-ONE",
      location: "QC",
    });
    const lot = s.operations.lots[0]!;
    s = op(s, {
      kind: "move",
      lotId: lot.id,
      from: "inspection",
      to: "available",
      quantity: 1,
      reason: "QC",
    });
    s = op(s, {
      kind: "move",
      lotId: lot.id,
      from: "available",
      to: "reserved",
      quantity: 1,
      reason: "demo reserve",
    });
    s = op(s, {
      kind: "move",
      lotId: lot.id,
      from: "reserved",
      to: "sold",
      quantity: 1,
      reason: "demo sale",
    });
    expect(() =>
      op(s, {
        kind: "move",
        lotId: lot.id,
        from: "available",
        to: "reserved",
        quantity: 1,
        reason: "duplicate",
      }),
    ).toThrow("insufficient");
  });
  it.each([
    "supplier",
    "warehouse",
    "operations",
    "finance",
    "supplier-review",
    "content",
  ] as StaffRole[])("denies operational commands to simulated %s", (role) =>
    expect(() =>
      op(example(), { kind: "advance", shipmentId: "IMP-0001", status: "dispatched" }, role),
    ).toThrow("Permission denied"),
  );
  it("supplier inventory payload has own rows and no private costs, shipment aggregation, other supplier or customer data", () => {
    const s = received(),
      a = supplierProjection(s, s.suppliers[2]!.id),
      b = supplierProjection(s, s.suppliers[3]!.id);
    expect(a.inventory.map((l) => l.id)).toEqual(["LOT-0001"]);
    expect(b.inventory.map((l) => l.id)).toEqual(["LOT-0002"]);
    expect(a.shipments.map((l) => l.lineId)).toEqual(["LIN-0001"]);
    expect(b.shipments.map((l) => l.lineId)).toEqual(["LIN-0002"]);
    expect(JSON.stringify(a)).not.toMatch(
      /retail|wholesale|margin|cost|customer|LOT-0002|SUP-0004|DEMO-TRACK/i,
    );
    expect(a.inventory[0]!.agreed).toEqual({ currency: "LKR", minor: 200000 });
  });
});
