import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getImportDetail,
  getOperations,
  opsAddExpense,
  opsAddFx,
  opsAddLine,
  opsAdjust,
  opsApproveCosts,
  opsCount,
  opsCreateCostVersion,
  opsCreateImport,
  opsInspect,
  opsReceive,
  opsSetImportStatus,
} from "@/server/api";

type Ops = Awaited<ReturnType<typeof getOperations>>;
type Detail = Awaited<ReturnType<typeof getImportDetail>>;
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const gbp = (m: number | null | undefined) =>
  m === null || m === undefined ? "—" : `£${(m / 100).toFixed(2)}`;
const minor = (v: string) => Math.round(Number(v.replace(/[£,\s]/g, "")) * 100);
const sel = "rounded-md border bg-background px-2 py-2 text-sm";

export function OperationsManager() {
  const [ops, setOps] = useState<Ops | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = async () => {
    try {
      setOps(await getOperations());
    } catch (e) {
      setNote(errText(e));
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setNote(null);
    try {
      await work();
      setNote(done);
      await load();
    } catch (e) {
      setNote(errText(e));
    }
  };
  if (!ops) return <p className="text-sm text-muted-foreground">{note ?? "Loading…"}</p>;
  return (
    <div className="space-y-8">
      {note && (
        <p role="status" className="rounded border p-2 text-sm">
          {note}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Confidential: landed costs, markups and margins are visible to House of Serendip staff only
        — never to suppliers or customers.
      </p>
      <Imports ops={ops} open={open} setOpen={setOpen} run={run} />
      {open && <ImportDetail key={open} id={open} ops={ops} onChanged={load} />}
      <Stock ops={ops} run={run} />
      <Fx ops={ops} run={run} />
    </div>
  );
}

type Run = (work: () => Promise<unknown>, done: string) => Promise<void>;

function Imports({
  ops,
  open,
  setOpen,
  run,
}: {
  ops: Ops;
  open: string | null;
  setOpen: (id: string) => void;
  run: Run;
}) {
  const [ref, setRef] = useState("");
  const [tracking, setTracking] = useState("");
  return (
    <section>
      <h3 className="text-lg font-medium">Import shipments</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        <Input
          className="max-w-xs"
          placeholder="Reference, e.g. CMB-GLA-2027-01"
          value={ref}
          onChange={(e) => setRef(e.target.value)}
          aria-label="Shipment reference"
        />
        <Input
          className="max-w-xs"
          placeholder="Carrier tracking (optional)"
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
          aria-label="Tracking reference"
        />
        <Button
          onClick={() =>
            run(() => opsCreateImport({ data: { reference: ref, tracking } }), "Shipment created.")
          }
        >
          New shipment
        </Button>
      </div>
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left">
            <th>Reference</th>
            <th>Status</th>
            <th>Lines</th>
            <th>Suppliers</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {ops.imports.map((i) => (
            <tr key={i.id} className={`border-t ${open === i.id ? "bg-muted" : ""}`}>
              <td className="py-1">{i.reference}</td>
              <td>{i.status}</td>
              <td>{i.lines}</td>
              <td>{i.suppliers}</td>
              <td>
                <Button size="sm" variant="outline" onClick={() => setOpen(i.id)}>
                  Open
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function ImportDetail({
  id,
  ops,
  onChanged,
}: {
  id: string;
  ops: Ops;
  onChanged: () => Promise<void>;
}) {
  const [d, setD] = useState<Detail | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = async () => {
    try {
      setD(await getImportDetail({ data: { id } }));
    } catch (e) {
      setNote(errText(e));
    }
  };
  useEffect(() => {
    void load();
  }, [id]);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setNote(null);
    try {
      await work();
      setNote(done);
      await load();
      await onChanged();
    } catch (e) {
      setNote(errText(e));
    }
  };
  const [line, setLine] = useState({ productId: "", quantity: "1", weightG: "0", code: "" });
  const [exp, setExp] = useState({
    kind: "freight",
    currency: "GBP",
    amount: "",
    recoverable: "0",
    method: "quantity",
    evidenceRef: "",
  });
  const [received, setReceived] = useState<
    Record<string, { received: string; damaged: string; missing: string }>
  >({});
  const [markup, setMarkup] = useState("50");
  if (!d) return <p className="text-sm text-muted-foreground">{note ?? "Loading shipment…"}</p>;
  const draftVersion = d.versions.find((v) => v.status !== "approved");
  const latest = d.versions[0];
  return (
    <section className="space-y-5 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-medium">
          {d.import.reference} · {d.import.status}
        </h3>
        <select
          aria-label="Shipment status"
          className={sel}
          value={d.import.status}
          onChange={(e) =>
            run(
              () => opsSetImportStatus({ data: { importId: id, status: e.target.value } }),
              "Status updated.",
            )
          }
        >
          {[
            "draft",
            "dispatched",
            "in-transit",
            "customs",
            "part-received",
            "received",
            "reconciled",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {note && (
        <p role="status" className="text-sm">
          {note}
        </p>
      )}

      <div>
        <h4 className="font-medium">Products in this shipment</h4>
        <table className="mt-1 w-full text-sm">
          <thead>
            <tr className="text-left">
              <th>Product</th>
              <th>Supplier</th>
              <th>Shipped</th>
              <th>Weight g</th>
              <th>Received</th>
            </tr>
          </thead>
          <tbody>
            {d.lines.map((l) => (
              <tr key={l.id} className="border-t">
                <td className="py-1">{l.title}</td>
                <td>{l.supplier}</td>
                <td>{l.declared_quantity}</td>
                <td>{l.weight_g ?? "—"}</td>
                <td>{l.received}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-2 grid gap-2 sm:grid-cols-[2fr_80px_100px_120px_auto]">
          <select
            aria-label="Product to add"
            className={sel}
            value={line.productId}
            onChange={(e) => setLine({ ...line, productId: e.target.value })}
          >
            <option value="">Add an approved product…</option>
            {ops.importable.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} — {p.supplier} ({p.currency} {(p.unit_minor / 100).toFixed(2)})
              </option>
            ))}
          </select>
          <Input
            aria-label="Quantity"
            type="number"
            min={1}
            value={line.quantity}
            onChange={(e) => setLine({ ...line, quantity: e.target.value })}
          />
          <Input
            aria-label="Total weight in grams"
            type="number"
            min={0}
            value={line.weightG}
            onChange={(e) => setLine({ ...line, weightG: e.target.value })}
          />
          <Input
            aria-label="Commodity code"
            placeholder="HS code"
            value={line.code}
            onChange={(e) => setLine({ ...line, code: e.target.value })}
          />
          <Button
            size="sm"
            disabled={!line.productId}
            onClick={() =>
              run(
                () =>
                  opsAddLine({
                    data: {
                      importId: id,
                      productId: line.productId,
                      quantity: Number(line.quantity),
                      weightG: Number(line.weightG),
                      code: line.code,
                    },
                  }),
                "Added.",
              )
            }
          >
            Add
          </Button>
        </div>
      </div>

      <div>
        <h4 className="font-medium">Landed costs</h4>
        <div className="mt-1 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              run(
                () => opsCreateCostVersion({ data: { importId: id, kind: "estimate" } }),
                "Estimate started.",
              )
            }
          >
            New estimate
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              run(
                () => opsCreateCostVersion({ data: { importId: id, kind: "actual" } }),
                "Actual costs started.",
              )
            }
          >
            New actual costs
          </Button>
          {draftVersion && (
            <Button
              size="sm"
              onClick={() =>
                run(
                  () => opsApproveCosts({ data: { versionId: draftVersion.id } }),
                  "Costs approved.",
                )
              }
            >
              Approve v{draftVersion.version_no} ({draftVersion.kind})
            </Button>
          )}
        </div>
        {draftVersion && (
          <div className="mt-2 grid gap-2 sm:grid-cols-[140px_90px_110px_110px_110px_1fr_auto]">
            <select
              aria-label="Expense type"
              className={sel}
              value={exp.kind}
              onChange={(e) => setExp({ ...exp, kind: e.target.value })}
            >
              {[
                "freight",
                "insurance",
                "customs-duty",
                "import-vat",
                "clearance",
                "uk-transport",
                "handling",
                "packaging",
                "warehouse-receiving",
                "other",
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <select
              aria-label="Expense currency"
              className={sel}
              value={exp.currency}
              onChange={(e) => setExp({ ...exp, currency: e.target.value })}
            >
              {["GBP", "LKR", "USD", "EUR"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <Input
              aria-label="Amount"
              placeholder="Amount"
              value={exp.amount}
              onChange={(e) => setExp({ ...exp, amount: e.target.value })}
            />
            <Input
              aria-label="Recoverable part (e.g. import VAT reclaimable)"
              placeholder="Recoverable"
              value={exp.recoverable}
              onChange={(e) => setExp({ ...exp, recoverable: e.target.value })}
            />
            <select
              aria-label="Share by"
              className={sel}
              value={exp.method}
              onChange={(e) => setExp({ ...exp, method: e.target.value })}
            >
              {["quantity", "weight", "value"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <Input
              aria-label="Invoice or evidence reference"
              placeholder="Invoice / evidence ref"
              value={exp.evidenceRef}
              onChange={(e) => setExp({ ...exp, evidenceRef: e.target.value })}
            />
            <Button
              size="sm"
              onClick={() =>
                run(
                  () =>
                    opsAddExpense({
                      data: {
                        importId: id,
                        versionId: draftVersion.id,
                        kind: exp.kind,
                        currency: exp.currency,
                        amountMinor: minor(exp.amount),
                        recoverableMinor: minor(exp.recoverable || "0"),
                        method: exp.method,
                        evidenceRef: exp.evidenceRef,
                      },
                    }),
                  "Expense added and shared across the lines.",
                )
              }
            >
              Add cost
            </Button>
          </div>
        )}
        <ul className="mt-2 text-xs text-muted-foreground">
          {d.expenses.map((e, i) => (
            <li key={i}>
              {e.kind}: {e.source_currency} {(e.source_minor / 100).toFixed(2)} →{" "}
              {gbp(e.converted_minor)}
              {e.recoverable_minor ? ` (recoverable ${gbp(e.recoverable_minor)})` : ""} by{" "}
              {e.method}
            </li>
          ))}
        </ul>
        {latest && (
          <div className="mt-3 overflow-auto">
            <p className="text-sm">
              Version {latest.version_no} ({latest.kind}, {latest.status}) · target markup{" "}
              <Input
                aria-label="Target markup percent"
                className="inline w-20"
                value={markup}
                onChange={(e) => setMarkup(e.target.value)}
              />
              %
            </p>
            <table className="mt-1 w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Supplier cost</th>
                  <th>Expenses</th>
                  <th>Landed / unit</th>
                  <th>Price at markup</th>
                  <th>Margin</th>
                </tr>
              </thead>
              <tbody>
                {(d.costs[latest.id] ?? []).map((c) => {
                  const price = Math.round(c.landedUnitMinor * (1 + Number(markup || 0) / 100));
                  const margin =
                    price > 0 ? (((price - c.landedUnitMinor) / price) * 100).toFixed(2) : "—";
                  return (
                    <tr key={c.lineId} className="border-t">
                      <td className="py-1">{c.title}</td>
                      <td>{c.quantity}</td>
                      <td>{gbp(c.supplierTotalMinor)}</td>
                      <td>{gbp(c.expensesMinor)}</td>
                      <td>
                        <strong>{gbp(c.landedUnitMinor)}</strong>
                      </td>
                      <td>{gbp(price)}</td>
                      <td>{margin}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-1 text-xs text-muted-foreground">
              Markup = profit ÷ landed cost. Margin = profit ÷ selling price. Set the final retail
              and wholesale prices under Products &amp; collections.
            </p>
          </div>
        )}
      </div>

      <div>
        <h4 className="font-medium">Receive goods in Glasgow</h4>
        <table className="mt-1 w-full text-sm">
          <thead>
            <tr className="text-left">
              <th>Product</th>
              <th>Outstanding</th>
              <th>Received</th>
              <th>of which damaged</th>
              <th>Missing</th>
            </tr>
          </thead>
          <tbody>
            {d.lines
              .filter((l) => l.received < l.declared_quantity)
              .map((l) => {
                const r = received[l.id] ?? { received: "", damaged: "0", missing: "0" };
                const set = (k: keyof typeof r) => (e: { target: { value: string } }) =>
                  setReceived({ ...received, [l.id]: { ...r, [k]: e.target.value } });
                return (
                  <tr key={l.id} className="border-t">
                    <td className="py-1">{l.title}</td>
                    <td>{l.declared_quantity - l.received}</td>
                    <td>
                      <Input
                        aria-label={`Received ${l.title}`}
                        className="w-20"
                        value={r.received}
                        onChange={set("received")}
                      />
                    </td>
                    <td>
                      <Input
                        aria-label={`Damaged ${l.title}`}
                        className="w-20"
                        value={r.damaged}
                        onChange={set("damaged")}
                      />
                    </td>
                    <td>
                      <Input
                        aria-label={`Missing ${l.title}`}
                        className="w-20"
                        value={r.missing}
                        onChange={set("missing")}
                      />
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
        <Button
          size="sm"
          className="mt-2"
          onClick={() =>
            run(
              () =>
                opsReceive({
                  data: {
                    importId: id,
                    reference: "",
                    lines: Object.entries(received).map(([lineId, r]) => ({
                      lineId,
                      received: Number(r.received || 0),
                      damaged: Number(r.damaged || 0),
                      missing: Number(r.missing || 0),
                    })),
                  },
                }),
              "Goods received. Inspect them under Stock to make them available for sale.",
            )
          }
        >
          Record receipt
        </Button>
      </div>
    </section>
  );
}

function Stock({ ops, run }: { ops: Ops; run: Run }) {
  const [qty, setQty] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  return (
    <section>
      <h3 className="text-lg font-medium">Glasgow stock</h3>
      <Input
        className="mt-2 max-w-md"
        placeholder="Reason for any adjustment (required)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        aria-label="Adjustment reason"
      />
      <div className="mt-2 overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th>Lot</th>
              <th>Product</th>
              <th>Owner</th>
              <th>QC</th>
              <th>Inspect</th>
              <th>Available</th>
              <th>Reserved</th>
              <th>Sold</th>
              <th>Damaged</th>
              <th>Missing</th>
              <th>Unit cost</th>
              <th>Qty</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {ops.lots.map((l) => {
              const n = Number(qty[l.id] || 0);
              return (
                <tr key={l.id} className="border-t align-top">
                  <td className="py-1 font-mono text-xs">
                    {l.barcode}
                    <span className="block text-muted-foreground">{l.location}</span>
                  </td>
                  <td>
                    {l.title}
                    <span className="block text-xs text-muted-foreground">{l.supplier}</span>
                  </td>
                  <td>{l.ownership === "supplier" ? "Consigned" : "Owned"}</td>
                  <td>{l.qc}</td>
                  <td>{l.inspection_qty}</td>
                  <td>
                    <strong>{l.available_qty}</strong>
                  </td>
                  <td>{l.reserved_qty}</td>
                  <td>{l.sold_qty}</td>
                  <td>{l.damaged_qty}</td>
                  <td>{l.missing_qty}</td>
                  <td>{gbp(l.unit_cost)}</td>
                  <td>
                    <Input
                      aria-label={`Quantity for ${l.barcode}`}
                      className="w-16"
                      value={qty[l.id] ?? ""}
                      onChange={(e) => setQty({ ...qty, [l.id]: e.target.value })}
                    />
                  </td>
                  <td className="space-x-1 whitespace-nowrap">
                    {l.inspection_qty > 0 && (
                      <>
                        <Button
                          size="sm"
                          onClick={() =>
                            run(
                              () =>
                                opsInspect({
                                  data: { lotId: l.id, passed: n || l.inspection_qty, failed: 0 },
                                }),
                              "Passed inspection; now on sale.",
                            )
                          }
                        >
                          Pass
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            run(
                              () => opsInspect({ data: { lotId: l.id, passed: 0, failed: n } }),
                              "Recorded as failed inspection.",
                            )
                          }
                        >
                          Fail
                        </Button>
                      </>
                    )}
                    <select
                      aria-label={`Adjust ${l.barcode}`}
                      className="rounded border bg-background px-1 py-1 text-xs"
                      value=""
                      onChange={(e) => {
                        const v = e.target.value;
                        if (!v) return;
                        if (v === "count")
                          void run(
                            () => opsCount({ data: { lotId: l.id, counted: n } }),
                            "Count recorded.",
                          );
                        else
                          void run(
                            () =>
                              opsAdjust({ data: { lotId: l.id, kind: v, quantity: n, reason } }),
                            "Stock adjusted.",
                          );
                      }}
                    >
                      <option value="">Adjust…</option>
                      <option value="damaged">Mark damaged</option>
                      <option value="missing">Mark missing</option>
                      <option value="withdrawn">Supplier withdrawal</option>
                      <option value="found">Found again</option>
                      <option value="count">Set counted quantity</option>
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Fx({ ops, run }: { ops: Ops; run: Run }) {
  const [f, setF] = useState({
    currency: "LKR",
    rate: "",
    date: new Date().toISOString().slice(0, 10),
    note: "",
  });
  return (
    <section>
      <h3 className="text-lg font-medium">Exchange rates (how much £1 buys)</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        <select
          aria-label="Currency"
          className={sel}
          value={f.currency}
          onChange={(e) => setF({ ...f, currency: e.target.value })}
        >
          {["LKR", "USD", "EUR"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <Input
          className="w-40"
          placeholder={`${f.currency} per £1`}
          aria-label="Rate"
          value={f.rate}
          onChange={(e) => setF({ ...f, rate: e.target.value })}
        />
        <Input
          className="w-40"
          type="date"
          aria-label="Rate date"
          value={f.date}
          onChange={(e) => setF({ ...f, date: e.target.value })}
        />
        <Input
          className="w-56"
          placeholder="Source, e.g. bank statement"
          aria-label="Rate source"
          value={f.note}
          onChange={(e) => setF({ ...f, note: e.target.value })}
        />
        <Button
          onClick={() =>
            run(() => opsAddFx({ data: f }), "Rate saved. Past rates are kept for history.")
          }
        >
          Save rate
        </Button>
      </div>
      <ul className="mt-2 text-xs text-muted-foreground">
        {ops.fx.map((r, i) => (
          <li key={i}>
            £1 = {(1 / Number(r.rate)).toLocaleString("en-GB", { maximumFractionDigits: 4 })}{" "}
            {r.currency} from {r.effectiveAt.slice(0, 10)} ({r.source})
          </li>
        ))}
      </ul>
      <Label className="sr-only">Exchange rates</Label>
    </section>
  );
}
