import { applyCommand, type Workspace, type Command } from "./model";
// Explicit synthetic example: all changes go through existing audited commands.
export function loadImportExample(input: Workspace, at: string): Workspace {
  if (input.operations.shipments.length)
    throw new Error("Example can only be loaded before creating a shipment.");
  let state = input;
  const run = (cmd: Command) => {
    state = applyCommand(state, "admin", cmd, at);
  };
  const products: string[] = [];
  for (const [i, brand, collection, currency, amount, terms] of [
    [1, "Demo Weaver Import", "handloom", "LKR", 200000, "consignment"],
    [2, "Demo Ceramic Import", "pottery", "USD", 600, "purchase"],
  ] as const) {
    run({
      type: "register",
      supplier: {
        name: "Synthetic import supplier " + i,
        brand,
        email: "import-demo-" + i + "@example.invalid",
        phone: "DEMO-" + i,
        district: "Demo district",
        locale: "en",
      },
    });
    const supplier = state.suppliers.at(-1)!;
    run({ type: "verify", id: supplier.id, status: "approved" });
    run({ type: "agreement", id: supplier.id, terms, effectiveDate: "2026-01-01" });
    run({ type: "approveAgreement", id: state.agreements.at(-1)!.id });
    run({
      type: "submit",
      product: {
        supplierId: supplier.id,
        name: i === 1 ? "Demo woven textile" : "Demo ceramic vessel",
        collection,
        quantity: 10,
        minimum: { currency, minor: amount },
        consent: true,
      },
    });
    const product = state.submissions.at(-1)!;
    products.push(product.id);
    run({ type: "review", id: product.id, decision: "approved" });
    run({ type: "supplierPrice", id: product.id, amount: { currency, minor: amount } });
  }
  run({
    type: "operation",
    command: {
      kind: "shipment",
      reference: "DEMO-LK-001",
      agent: "Demo shipping agent",
      tracking: "DEMO-TRACK-001",
      eta: "2026-12-30",
    },
  });
  const shipmentId = state.operations.shipments.at(-1)!.id;
  products.forEach((productId, i) =>
    run({
      type: "operation",
      command: {
        kind: "line",
        shipmentId,
        productId,
        quantity: 10,
        weight: i === 0 ? 5000 : 10000,
        volume: i === 0 ? 20000 : 30000,
        commodityCode: "DEMO-CLASS-" + (i + 1),
        unique: false,
      },
    }),
  );
  for (const kind of [
    "Commercial invoice",
    "Packing list",
    "Transport document",
    "Customs declaration",
    "Origin certificate",
  ] as const)
    run({
      type: "operation",
      command: { kind: "document", shipmentId, document: { kind, reference: "DEMO-" + kind } },
    });
  return state;
}
