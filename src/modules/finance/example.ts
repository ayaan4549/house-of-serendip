import { loadImportExample } from "@/modules/admin/operations-example";
import { applyCommand, type Command } from "@/modules/admin/model";
import { loadSupplierSamples } from "@/modules/artisan/portal";
import { manageOrder, type RetailState } from "@/modules/commerce/retail";
import {
  registerTrade,
  reviewTrade,
  requestQuote,
  approveQuote,
  acceptQuote,
  allocateQuote,
  requestTradeReturn,
} from "@/modules/trade/trade";
import { syncFinance } from "./finance";
export function loadFinanceExample(s: RetailState, at: string): RetailState {
  if (
    s.finance.exampleLoaded ||
    s.workspace.operations.shipments.length ||
    s.orders.length ||
    s.basket.length ||
    s.finance.requests.length
  )
    throw new Error("Start with a fresh demonstration to load this example.");
  let workspace = loadImportExample(s.workspace, at);
  const run = (cmd: Command) => {
    workspace = applyCommand(workspace, "admin", cmd, at);
  };
  const sh = workspace.operations.shipments.at(-1)!;
  for (const status of ["dispatched", "in-transit", "customs", "arrived"] as const)
    run({ type: "operation", command: { kind: "advance", shipmentId: sh.id, status } });
  for (const [i, line] of sh.lines.entries()) {
    run({
      type: "operation",
      command: {
        kind: "receipt",
        shipmentId: sh.id,
        lineId: line.id,
        reference: "DEMO-FIN-RECEIPT-" + i,
        received: 9,
        shortage: 1,
        barcode: "DEMO-FIN-BARCODE-" + i,
        location: "Glasgow demo shelf",
      },
    });
    const lot = workspace.operations.lots.at(-1)!;
    run({
      type: "operation",
      command: {
        kind: "move",
        lotId: lot.id,
        from: "inspection",
        to: "available",
        quantity: 8,
        reason: "Synthetic QC accepted",
      },
    });
    run({
      type: "operation",
      command: {
        kind: "move",
        lotId: lot.id,
        from: "inspection",
        to: "damaged",
        quantity: 1,
        reason: "Synthetic damaged example",
      },
    });
  }
  run({ type: "operation", command: { kind: "advance", shipmentId: sh.id, status: "closed" } });
  const fx = [
    {
      currency: "LKR" as const,
      rate: "0.0025",
      date: at.slice(0, 10),
      source: "DEMO illustrative not live rate",
    },
    {
      currency: "USD" as const,
      rate: "0.8",
      date: at.slice(0, 10),
      source: "DEMO illustrative not live rate",
    },
  ];
  const expenses = [
    {
      kind: "Freight" as const,
      amount: { currency: "GBP" as const, minor: 2400 },
      recoverableMinor: 0,
      method: "weight" as const,
      evidence: "DEMO-FREIGHT",
    },
    {
      kind: "Import VAT" as const,
      amount: { currency: "GBP" as const, minor: 1200 },
      recoverableMinor: 600,
      method: "value" as const,
      evidence: "DEMO-TAX-NOT-A-TAX-DETERMINATION",
    },
  ];
  run({
    type: "operation",
    command: { kind: "cost", shipmentId: sh.id, costKind: "estimate", fx, expenses },
  });
  run({
    type: "operation",
    command: { kind: "cost", shipmentId: sh.id, costKind: "final", fx, expenses },
  });
  let n = loadSupplierSamples({ ...s, workspace }, at);
  n = registerTrade(n, "Gift shop / retailer", "DE", true, at);
  const buyer = n.trade.buyers.at(-1)!.id;
  n = reviewTrade(n, "admin", buyer, "approved", at);
  n = requestQuote(n, buyer, [{ slug: "batik-sarong", quantity: 4 }], at);
  const q = n.trade.quotes.at(-1)!.id;
  n = approveQuote(n, "admin", q, at);
  n = acceptQuote(n, buyer, q, at);
  n = allocateQuote(n, "admin", q, at);
  const o = n.orders.at(-1)!;
  n = manageOrder(n, "admin", o.id, { kind: "confirm" }, at);
  n = manageOrder(n, "admin", o.id, { kind: "process" }, at);
  for (const l of o.lines)
    n = manageOrder(n, "admin", o.id, { kind: "dispatch", lineId: l.id, quantity: l.quantity }, at);
  n = manageOrder(n, "admin", o.id, { kind: "deliver" }, at);
  n = requestTradeReturn(n, buyer, o.id, o.lines[0]!.id, 1, at);
  n = manageOrder(n, "admin", o.id, { kind: "return", lineId: o.lines[0]!.id, quantity: 1 }, at);
  n = syncFinance(n);
  return { ...n, finance: { ...n.finance, exampleLoaded: true } };
}
