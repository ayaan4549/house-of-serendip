import { useState, type ReactNode, type FormEvent } from "react";
import type { Workspace } from "./model";
import {
  documentKinds,
  expenseKinds,
  stockStates,
  parseMinor,
  convertMinor,
  priceQuote,
  type OperationCommand,
  type ShipmentStatus,
  type AllocationMethod,
  type Expense,
  type Fx,
  type PriceInput,
  type StockState,
  type Shipment,
} from "./operations";

const field = "w-full min-h-11 rounded-md border border-input bg-background px-3 py-2 text-sm";
const btn =
  "min-h-10 rounded-md border border-input px-3 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-40";
const primary = btn + " bg-primary text-primary-foreground hover:bg-primary/90";
const grid = "grid gap-3 sm:grid-cols-2";
const gbp = (v: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(v / 100);
const cash = (v: { currency: string; minor: number }) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: v.currency }).format(v.minor / 100);
const str = (f: FormData, n: string) => String(f.get(n) ?? "");
const num = (f: FormData, n: string) => Number(str(f, n));
const minor = (f: FormData, n: string) => parseMinor(str(f, n));
const percent = (f: FormData, n: string) => parseMinor(str(f, n));
function Label({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4 md:p-6">
      <h3 className="mb-4 font-semibold text-lg">{title}</h3>
      {children}
    </section>
  );
}
function Form({ children, onSubmit }: { children: ReactNode; onSubmit: (f: FormData) => void }) {
  const [error, setError] = useState("");
  return (
    <form
      className={grid}
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        try {
          onSubmit(new FormData(e.currentTarget));
          setError("");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Invalid form");
        }
      }}
    >
      {children}
      {error && (
        <p className="sm:col-span-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
function Select({
  name,
  options,
  defaultValue,
}: {
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string;
}) {
  return (
    <select className={field} name={name} defaultValue={defaultValue} required>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
function TextField({
  name,
  defaultValue = "",
  type = "text",
  min,
  step,
}: {
  name: string;
  defaultValue?: string | number;
  type?: string;
  min?: string;
  step?: string;
}) {
  return (
    <input
      className={field}
      name={name}
      defaultValue={defaultValue}
      type={type}
      min={min}
      step={step}
      required
    />
  );
}
const values = (a: readonly string[]) => a.map((x) => ({ value: x, label: x }));
const stages: ShipmentStatus[] = [
  "draft",
  "dispatched",
  "in-transit",
  "customs",
  "arrived",
  "closed",
];
type Props = { data: Workspace; run: (c: OperationCommand) => void; loadExample: () => void };
function ShipmentSelect({
  shipments,
  selected,
  onChange,
}: {
  shipments: Shipment[];
  selected: string;
  onChange: (s: string) => void;
}) {
  return (
    <Label label="Shipment">
      <select value={selected} onChange={(e) => onChange(e.target.value)} className={field}>
        {shipments.map((s) => (
          <option key={s.id} value={s.id}>
            {s.reference} · {s.status}
          </option>
        ))}
      </select>
    </Label>
  );
}
export function ImportsWorkspace({ data, run, loadExample }: Props) {
  const [selected, setSelected] = useState("");
  const shipments = data.operations.shipments;
  const s = shipments.find((s) => s.id === selected) ?? shipments.at(-1);
  const next = s && stages[stages.indexOf(s.status) + 1];
  const eligible = data.submissions.filter(
    (p) => ["approved", "published"].includes(p.status) && p.agreed,
  );
  return (
    <div className="space-y-5">
      <Panel title="Import shipments">
        <p className="mb-4 text-sm text-muted-foreground">
          Individual or consolidated Sri Lanka shipments. All references are demonstration metadata,
          not uploaded documents.
        </p>
        {!shipments.length && (
          <button className={primary + " mb-4"} onClick={loadExample}>
            Load two-supplier demonstration
          </button>
        )}
        <Form
          onSubmit={(f) =>
            run({
              kind: "shipment",
              reference: str(f, "reference"),
              agent: str(f, "agent"),
              tracking: str(f, "tracking"),
              eta: str(f, "eta"),
            })
          }
        >
          <Label label="Shipment reference">
            <TextField name="reference" />
          </Label>
          <Label label="Shipping agent">
            <TextField name="agent" />
          </Label>
          <Label label="Tracking reference">
            <TextField name="tracking" />
          </Label>
          <Label label="Estimated arrival">
            <TextField name="eta" type="date" />
          </Label>
          <button className={primary}>Create demo shipment</button>
        </Form>
      </Panel>
      {s && (
        <>
          <Panel title="Shipment detail">
            <ShipmentSelect shipments={shipments} selected={s.id} onChange={setSelected} />
            <div className="grid gap-3 sm:grid-cols-3 mt-4">
              <div>
                <p className="text-xs text-muted-foreground">Status</p>
                <strong>{s.status}</strong>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Suppliers</p>
                <strong>{new Set(s.lines.map((l) => l.supplierId)).size}</strong>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Expected arrival</p>
                <strong>{s.eta}</strong>
              </div>
            </div>
            <p className="text-sm mt-3">
              {s.agent} · {s.tracking}
            </p>
            {next && (
              <button
                className={primary + " mt-4"}
                onClick={() => run({ kind: "advance", shipmentId: s.id, status: next })}
              >
                Mark {next}
              </button>
            )}
          </Panel>
          <Panel title="Consignment lines">
            {s.lines.map((l) => {
              const receipts = s.receipts.filter((r) => r.lineId === l.id);
              const received = receipts.reduce((n, r) => n + r.received, 0),
                short = receipts.reduce((n, r) => n + r.shortage, 0);
              return (
                <div key={l.id} className="rounded border p-3 mb-2">
                  <strong>
                    {data.submissions.find((p) => p.id === l.productId)?.name} · {l.id}
                  </strong>
                  <p className="text-sm text-muted-foreground">
                    {l.supplierId} · {l.agreementId} · {l.terms} · {cash(l.agreed)} / unit ·{" "}
                    {l.commodityCode} · LK
                  </p>
                  <p className="text-sm">
                    {l.quantity} declared · {received} received · {short} short ·{" "}
                    {l.quantity - received - short} outstanding ·{" "}
                    {data.operations.lots
                      .filter((x) => x.lineId === l.id)
                      .reduce((n, x) => n + x.balances.damaged, 0)}{" "}
                    damaged · {l.weight} g · {l.volume} cm³ {l.unique ? "· one-of-one" : ""}
                  </p>
                </div>
              );
            })}
            {s.status === "draft" && (
              <Form
                onSubmit={(f) =>
                  run({
                    kind: "line",
                    shipmentId: s.id,
                    productId: str(f, "product"),
                    quantity: num(f, "quantity"),
                    weight: num(f, "weight"),
                    volume: num(f, "volume"),
                    commodityCode: str(f, "commodity"),
                    unique: f.has("unique"),
                  })
                }
              >
                <Label label="Approved product">
                  <Select
                    name="product"
                    options={eligible.map((p) => ({
                      value: p.id,
                      label: p.name + " · " + p.supplierId,
                    }))}
                  />
                </Label>
                <Label label="Declared units">
                  <TextField name="quantity" type="number" min="1" step="1" defaultValue="1" />
                </Label>
                <Label label="Total weight (g)">
                  <TextField name="weight" type="number" min="1" step="1" defaultValue="1000" />
                </Label>
                <Label label="Total volume (cm³)">
                  <TextField name="volume" type="number" min="1" step="1" defaultValue="1000" />
                </Label>
                <Label label="Commodity classification reference">
                  <TextField name="commodity" defaultValue="DEMO-CLASS" />
                </Label>
                <label className="flex items-center gap-2">
                  <input name="unique" type="checkbox" /> Unique one-of-one artwork
                </label>
                <button className={primary} disabled={!eligible.length}>
                  Add shipment line
                </button>
                {!eligible.length && (
                  <p className="text-sm">Approve a product and supplier rate first.</p>
                )}
              </Form>
            )}
          </Panel>
          <Panel title="Document references">
            {s.documents.map((d, i) => (
              <div className="border-b py-2 text-sm" key={i}>
                <strong>{d.kind}</strong> · {d.reference}
              </div>
            ))}
            {s.status !== "closed" && (
              <Form
                onSubmit={(f) =>
                  run({
                    kind: "document",
                    shipmentId: s.id,
                    document: {
                      kind: str(f, "kind") as (typeof documentKinds)[number],
                      reference: str(f, "reference"),
                    },
                  })
                }
              >
                <Label label="Document type">
                  <Select name="kind" options={values(documentKinds)} />
                </Label>
                <Label label="Synthetic reference">
                  <TextField name="reference" />
                </Label>
                <button className={btn}>Record document</button>
              </Form>
            )}
          </Panel>
          <Panel title="Receiving & shortages">
            {s.receipts.map((r) => (
              <p className="border-b py-2 text-sm" key={r.reference}>
                {r.reference} · {r.lineId} · {r.received} received / {r.shortage} short
              </p>
            ))}
            {s.status === "arrived" ? (
              <Form
                onSubmit={(f) =>
                  run({
                    kind: "receipt",
                    shipmentId: s.id,
                    lineId: str(f, "line"),
                    reference: str(f, "reference"),
                    received: num(f, "received"),
                    shortage: num(f, "shortage"),
                    barcode: str(f, "barcode"),
                    location: str(f, "location"),
                  })
                }
              >
                <Label label="Shipment line">
                  <Select
                    name="line"
                    options={s.lines.map((l) => ({
                      value: l.id,
                      label:
                        l.id + " · " + data.submissions.find((p) => p.id === l.productId)?.name,
                    }))}
                  />
                </Label>
                <Label label="Receipt reference">
                  <TextField name="reference" />
                </Label>
                <Label label="Received units">
                  <TextField name="received" type="number" min="0" step="1" defaultValue="0" />
                </Label>
                <Label label="Confirmed shortage">
                  <TextField name="shortage" type="number" min="0" step="1" defaultValue="0" />
                </Label>
                <Label label="Unique batch barcode">
                  <TextField name="barcode" />
                </Label>
                <Label label="Stock location">
                  <TextField name="location" defaultValue="DEMO-QC" />
                </Label>
                <button className={primary}>Receive into inspection</button>
              </Form>
            ) : (
              <p className="text-sm text-muted-foreground">
                Receiving opens after arrival. Inspection and damage recording are in Inventory.
              </p>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
export function CostWorkspace({ data, run }: Pick<Props, "data" | "run">) {
  const [selected, setSelected] = useState("");
  const s =
    data.operations.shipments.find((s) => s.id === selected) ?? data.operations.shipments.at(-1);
  return (
    <div className="space-y-5">
      <Panel title="Historical landed costing">
        <p className="text-sm text-muted-foreground mb-4">
          GBP reporting, historical synthetic exchange rates. Enter verified cost and tax amounts
          before any future live use. No live tariff or FX lookup.
        </p>
        {s ? (
          <ShipmentSelect
            shipments={data.operations.shipments}
            selected={s.id}
            onChange={setSelected}
          />
        ) : (
          <p>Create a shipment in Imports first.</p>
        )}
      </Panel>
      {s && <CostEditor key={s.id} data={data} shipment={s} run={run} />}
    </div>
  );
}
function CostEditor({
  data,
  shipment: s,
  run,
}: {
  data: Workspace;
  shipment: Shipment;
  run: Props["run"];
}) {
  const latest = data.operations.costs.filter((c) => c.shipmentId === s.id).at(-1);
  const [fx, setFx] = useState<Fx[]>(
    () =>
      latest?.fx ?? [
        {
          currency: "LKR",
          rate: "0.0025",
          date: "2026-12-19",
          source: "Synthetic illustrative rate",
        },
        { currency: "USD", rate: "0.8", date: "2026-12-19", source: "Synthetic illustrative rate" },
      ],
  );
  const [expenses, setExpenses] = useState<Expense[]>(() => latest?.expenses ?? []);
  const [method, setMethod] = useState<AllocationMethod>("quantity");
  return (
    <>
      <Panel title="Historical FX snapshots">
        <p className="text-sm mb-3">
          Rate is GBP per one source currency unit. GBP needs no conversion.
        </p>
        {fx.map((x) => (
          <div
            className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm"
            key={x.currency}
          >
            <span>
              {x.currency} → GBP: {x.rate} · {x.date} · {x.source}
            </span>
            <button
              className={btn}
              onClick={() => setFx(fx.filter((y) => y.currency !== x.currency))}
            >
              Remove draft rate
            </button>
          </div>
        ))}
        <Form
          onSubmit={(f) => {
            const x: Fx = {
              currency: str(f, "currency") as Fx["currency"],
              rate: str(f, "rate"),
              date: str(f, "date"),
              source: str(f, "source"),
            };
            convertMinor({ currency: x.currency, minor: 100 }, [x]);
            setFx([...fx.filter((y) => y.currency !== x.currency), x]);
          }}
        >
          <Label label="Source currency">
            <Select name="currency" options={values(["LKR", "USD", "EUR"])} />
          </Label>
          <Label label="GBP exchange rate">
            <TextField name="rate" defaultValue="0.0025" />
          </Label>
          <Label label="Rate date">
            <TextField name="date" type="date" defaultValue="2026-12-19" />
          </Label>
          <Label label="Source (synthetic)">
            <TextField name="source" defaultValue="Synthetic illustrative rate" />
          </Label>
          <button className={btn}>Add / replace draft rate</button>
        </Form>
      </Panel>
      <Panel title="Acquisition expenses">
        <p className="text-sm text-muted-foreground mb-3">
          Expense amounts are entered in source currency. Recoverable import VAT is excluded from
          cost. Manual allocation is net GBP.
        </p>
        {expenses.map((e, i) => (
          <div key={i} className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm">
            <span>
              {e.kind} · {cash(e.amount)} · {e.method} · recovery{" "}
              {cash({ currency: e.amount.currency, minor: e.recoverableMinor })}
            </span>
            <button className={btn} onClick={() => setExpenses(expenses.filter((_, j) => j !== i))}>
              Remove draft expense
            </button>
          </div>
        ))}
        <Form
          onSubmit={(f) =>
            setExpenses([
              ...expenses,
              {
                kind: str(f, "kind") as Expense["kind"],
                amount: {
                  currency: str(f, "currency") as Expense["amount"]["currency"],
                  minor: minor(f, "amount"),
                },
                recoverableMinor: minor(f, "recoverable"),
                method,
                evidence: str(f, "evidence"),
                manual:
                  method === "manual"
                    ? Object.fromEntries(s.lines.map((l) => [l.id, minor(f, l.id)]))
                    : undefined,
              },
            ])
          }
        >
          <Label label="Expense type">
            <Select name="kind" options={values(expenseKinds)} />
          </Label>
          <Label label="Expense currency">
            <Select name="currency" options={values(["GBP", "LKR", "USD", "EUR"])} />
          </Label>
          <Label label="Expense amount">
            <TextField name="amount" defaultValue="0.00" />
          </Label>
          <Label label="Recoverable import VAT amount">
            <TextField name="recoverable" defaultValue="0.00" />
          </Label>
          <Label label="Allocation method">
            <select
              className={field}
              value={method}
              onChange={(e) => setMethod(e.target.value as AllocationMethod)}
            >
              {["quantity", "weight", "volume", "value", "manual"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Label>
          <Label label="Evidence / manual allocation reason">
            <TextField name="evidence" defaultValue="DEMO-expense" />
          </Label>
          {method === "manual" &&
            s.lines.map((l) => (
              <Label label={l.id + " net GBP allocation"} key={l.id}>
                <TextField name={l.id} defaultValue="0.00" />
              </Label>
            ))}
          <button className={btn}>Add draft expense</button>
        </Form>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            className={primary}
            onClick={() =>
              run({ kind: "cost", shipmentId: s.id, costKind: "estimate", fx, expenses })
            }
          >
            Save estimate version
          </button>
          <button
            className={primary}
            disabled={s.status !== "closed"}
            onClick={() => run({ kind: "cost", shipmentId: s.id, costKind: "final", fx, expenses })}
          >
            Save final cost version
          </button>
        </div>
        <p className="text-xs mt-2 text-muted-foreground">
          Final costing requires a closed, reconciled shipment. Saving creates a new immutable
          version; earlier versions remain.
        </p>
      </Panel>
      <Panel title="Cost version history">
        {data.operations.costs
          .filter((c) => c.shipmentId === s.id)
          .map((c) => (
            <details key={c.id} className="rounded border mb-2 p-3" open={c.id === latest?.id}>
              <summary className="cursor-pointer font-medium">
                {c.id} · v{c.version} · {c.kind} · {gbp(c.totalMinor)}
              </summary>
              <p className="text-sm mt-2">Recoverable VAT excluded: {gbp(c.recoverableMinor)}</p>
              {c.lines.map((l) => (
                <div className="border-t py-2 text-sm" key={l.lineId}>
                  <strong>
                    {l.lineId} · {data.submissions.find((p) => p.id === l.productId)?.name}
                  </strong>
                  <p>
                    Goods {gbp(l.goodsMinor)} · allocated {gbp(l.allocatedMinor)} · total{" "}
                    {gbp(l.totalMinor)} · unit basis {gbp(l.unitMinor)}
                  </p>
                </div>
              ))}
              <details className="text-sm">
                <summary>FX, expense evidence and allocation breakdown</summary>
                {c.fx.map((x) => (
                  <p key={x.currency}>
                    {x.currency} → GBP: {x.rate} · {x.date} · {x.source}
                  </p>
                ))}
                {c.expenses.map((x, i) => (
                  <p key={i}>
                    {x.kind} · {cash(x.amount)} · {x.method} · {x.evidence}
                  </p>
                ))}
                {c.allocations.map((a) => (
                  <p key={a.expenseIndex + ":" + a.lineId}>
                    {c.expenses[a.expenseIndex]?.kind} / {a.lineId}: gross {gbp(a.grossMinor)},
                    recoverable {gbp(a.recoverableMinor)}, cost {gbp(a.netMinor)}
                  </p>
                ))}
              </details>
            </details>
          ))}
        {!latest && <p className="text-muted-foreground text-sm">No saved cost versions yet.</p>}
      </Panel>
    </>
  );
}
export function PricingWorkspace({ data, run }: Pick<Props, "data" | "run">) {
  const [selected, setSelected] = useState("");
  const candidates = data.operations.costs.flatMap((c) =>
    c.lines.map((l) => ({ c, l, key: c.id + ":" + l.lineId })),
  );
  const choice = candidates.find((x) => x.key === selected) ?? candidates.at(-1);
  const [method, setMethod] = useState<PriceInput["method"]>("percent");
  const [preview, setPreview] = useState<ReturnType<typeof priceQuote>>();
  return (
    <div className="space-y-5">
      <Panel title="Cost-linked retail and wholesale pricing">
        <p className="text-sm text-muted-foreground mb-4">
          Internal demo only. Net GBP prices use a cost version; tax and promotion inputs are
          illustrative. Approved supplier rates never change.
        </p>
        {choice ? (
          <>
            <Label label="Cost version and product">
              <select
                className={field}
                value={choice.key}
                onChange={(e) => {
                  setSelected(e.target.value);
                  setPreview(undefined);
                }}
              >
                {candidates.map(({ c, l, key }) => (
                  <option key={key} value={key}>
                    {c.id} · {c.kind} · {data.submissions.find((p) => p.id === l.productId)?.name}
                  </option>
                ))}
              </select>
            </Label>
            <p className="my-3 text-sm">
              Unit cost basis: <strong>{gbp(choice.l.unitMinor)}</strong>
            </p>
            <Form
              onSubmit={(f) => {
                const input: PriceInput = {
                  productId: choice.l.productId,
                  costId: choice.c.id,
                  lineId: choice.l.lineId,
                  channel: str(f, "channel") as PriceInput["channel"],
                  method,
                  value: minor(f, "value"),
                  vatBps: percent(f, "vat"),
                  promoBps: percent(f, "promo"),
                  minimumMarginBps: percent(f, "margin"),
                };
                setPreview(priceQuote(input, choice.l.unitMinor));
                run({ kind: "price", input });
              }}
            >
              <Label label="Channel">
                <Select name="channel" options={values(["retail", "wholesale"])} />
              </Label>
              <Label label="Pricing method">
                <select
                  className={field}
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PriceInput["method"])}
                >
                  <option value="percent">Percentage markup</option>
                  <option value="fixed">Fixed GBP markup</option>
                  <option value="manual">Manual net price</option>
                </select>
              </Label>
              <Label
                label={
                  method === "percent"
                    ? "Markup (%)"
                    : method === "fixed"
                      ? "Markup (£)"
                      : "Net selling price (£)"
                }
              >
                <TextField name="value" defaultValue="50" />
              </Label>
              <Label label="VAT rate (%)">
                <TextField name="vat" defaultValue="0" />
              </Label>
              <Label label="Promotion discount (%)">
                <TextField name="promo" defaultValue="0" />
              </Label>
              <Label label="Minimum margin (%)">
                <TextField name="margin" defaultValue="20" />
              </Label>
              <button className={primary}>Calculate and save price draft</button>
            </Form>
            {preview && (
              <div className="my-3 p-3 bg-secondary rounded" role="status">
                Net {gbp(preview.netMinor)} · Gross {gbp(preview.grossMinor)} · Promotional gross{" "}
                {gbp(preview.promoGrossMinor)} · base margin{" "}
                {(preview.baseMarginBps / 100).toFixed(2)}% · promo margin{" "}
                {(preview.marginBps / 100).toFixed(2)}% {preview.warning ? " · Margin warning" : ""}
              </div>
            )}
          </>
        ) : (
          <p className="text-sm">Save a cost version first in Landed costs.</p>
        )}
      </Panel>
      <Panel title="Price history & approvals">
        {[...data.operations.prices].reverse().map((p) => (
          <div className="border rounded p-3 mb-3" key={p.id}>
            <strong>
              {p.id} · {p.channel} · {p.status}
            </strong>
            <p className="text-sm">
              {data.submissions.find((x) => x.id === p.productId)?.name} · {p.costId} · cost{" "}
              {gbp(p.costMinor)}
            </p>
            <p className="text-sm">
              Net {gbp(p.netMinor)} · VAT-inclusive {gbp(p.grossMinor)} · promo net{" "}
              {gbp(p.promoNetMinor)} · promo gross {gbp(p.promoGrossMinor)} · base margin{" "}
              {(p.baseMarginBps / 100).toFixed(2)}% · promo margin {(p.marginBps / 100).toFixed(2)}%
            </p>
            {p.warning && (
              <p className="text-sm text-amber-800 font-semibold">
                Minimum margin / below-cost warning — exception reason required.
              </p>
            )}
            {p.status === "draft" && (
              <Form
                onSubmit={(f) =>
                  run({ kind: "approvePrice", priceId: p.id, reason: str(f, "reason") })
                }
              >
                <Label label="Approval / exception reason">
                  <TextField name="reason" defaultValue={p.warning ? "" : "Demo approval"} />
                </Label>
                <button className={primary}>Approve price</button>
              </Form>
            )}
            {p.approvalReason && <p className="text-xs">Approval note: {p.approvalReason}</p>}
          </div>
        ))}
        {!data.operations.prices.length && (
          <p className="text-sm text-muted-foreground">No price records yet.</p>
        )}
      </Panel>
    </div>
  );
}
export function InventoryWorkspace({ data, run }: Pick<Props, "data" | "run">) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const lots = data.operations.lots.filter((l) =>
    [l.barcode, l.sku, l.location, l.supplierId, l.id]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const l = lots.find((l) => l.id === selected) ?? lots.at(0);
  return (
    <div className="space-y-5">
      <Panel title="Warehouse lots">
        <Label label="Search / scan SKU or batch barcode">
          <input
            className={field}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Barcode, SKU, location or supplier"
          />
        </Label>
        <p className="my-3 text-sm">
          Low stock alert: 2 available units or fewer per lot (demo threshold).
        </p>
        {lots.map((l) => (
          <button
            key={l.id}
            className="border rounded w-full p-3 mb-2 text-left hover:bg-secondary"
            onClick={() => setSelected(l.id)}
          >
            <strong>
              {l.id} · {data.submissions.find((p) => p.id === l.productId)?.name}
            </strong>
            <p className="text-sm">
              {l.sku} · {l.barcode} · {l.location} · {l.supplierId} · {l.terms}
            </p>
            <p className="text-sm">
              {l.balances.available} available · {l.balances.inspection} inspection ·{" "}
              {l.unique ? "One-of-one · " : ""}
              {l.balances.available <= 2 ? "Low stock" : ""}
            </p>
          </button>
        ))}
        {!lots.length && (
          <p className="text-sm text-muted-foreground">
            No matching lots. Receive goods in Imports.
          </p>
        )}
      </Panel>
      {l && (
        <>
          <Panel title={"Lot " + l.id}>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
              {stockStates.map((k) => (
                <div key={k} className="bg-secondary/50 rounded p-3">
                  <p className="text-xs">{k}</p>
                  <strong className="text-xl">{l.balances[k]}</strong>
                </div>
              ))}
            </div>
            <p className="text-sm mb-4">
              {l.received} received · {l.terms} · agreement {l.agreementId} · locked supplier rate{" "}
              {cash(l.agreed)}
            </p>
            <Form
              onSubmit={(f) =>
                run({
                  kind: "move",
                  lotId: l.id,
                  from: str(f, "from") as StockState,
                  to: str(f, "to") as StockState,
                  quantity: num(f, "quantity"),
                  reason: str(f, "reason"),
                })
              }
            >
              <Label label="Move from">
                <Select name="from" options={values(stockStates)} />
              </Label>
              <Label label="Move to">
                <Select name="to" options={values(stockStates)} defaultValue="available" />
              </Label>
              <Label label="Quantity">
                <TextField name="quantity" type="number" min="1" step="1" defaultValue="1" />
              </Label>
              <Label label="Inspection / movement reason">
                <TextField name="reason" defaultValue="Demo inspection" />
              </Label>
              <button className={primary}>Record stock movement</button>
            </Form>
            <div className="border-t mt-4 pt-4">
              <Form
                onSubmit={(f) =>
                  run({ kind: "relocate", lotId: l.id, location: str(f, "location") })
                }
              >
                <Label label="New batch location">
                  <TextField name="location" defaultValue={l.location} />
                </Label>
                <button className={btn}>Update location</button>
              </Form>
            </div>
          </Panel>
          <Panel title="Stock movement history">
            {data.operations.movements
              .filter((m) => m.lotId === l.id)
              .map((m) => (
                <p key={m.id} className="border-b py-2 text-sm">
                  {m.id} · {m.quantity} · {m.from} → {m.to} · {m.reason} · {m.at.slice(0, 10)}
                </p>
              ))}
            {data.operations.locations
              .filter((m) => m.lotId === l.id)
              .map((m, i) => (
                <p key={i} className="border-b py-2 text-sm">
                  Location · {m.from} → {m.to} · {m.at.slice(0, 10)}
                </p>
              ))}
          </Panel>
        </>
      )}
    </div>
  );
}
