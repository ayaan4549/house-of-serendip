import { useState, type FormEvent, type ReactNode } from "react";
import { useOptionalRetail } from "@/modules/commerce/RetailProvider";
import type { StaffRole } from "@/modules/admin/model";
import type { Currency } from "@/modules/commerce/model";
import {
  actFinance,
  adminFinance,
  draftFinance,
  supplierStatement,
  type RequestInput,
} from "./finance";
import { currencies, expenseCategories, type FinanceRequest } from "./types";
import { loadFinanceExample } from "./example";
import { downloadCsv } from "./export";
import {
  ChartNoAxesCombined,
  ClipboardCheck,
  FileDown,
  ReceiptText,
  Wallet,
  Landmark,
} from "lucide-react";
const btn =
  "min-h-11 rounded-md border px-3 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-40 inline-flex items-center justify-center gap-2";
const primary = btn + " bg-primary text-primary-foreground hover:bg-primary/90";
const field = "min-h-11 border rounded-md bg-background w-full min-w-0 px-3 py-2";
const money = (n: number, c: Currency) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: c }).format(n === 0 ? 0 : n / 100);
const now = () => new Date().toISOString();
const labels: Record<FinanceRequest["kind"], string> = {
  settlement: "Supplier settlement",
  deduction: "Agreed demo deduction",
  expense: "Operating expense",
  "expense-reversal": "Reverse operating expense",
  "deduction-reversal": "Reverse supplier deduction",
  "customer-receipt": "Customer collection",
  "customer-refund": "Customer refund",
};
const sections = [
  ["Overview", ChartNoAxesCombined],
  ["Supplier settlements", Wallet],
  ["Receivables & expenses", ReceiptText],
  ["Import reconciliation", Landmark],
  ["Approval queue", ClipboardCheck],
  ["Journal & reports", FileDown],
] as const;
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4 sm:p-5 space-y-3">
      <h3 className="font-semibold text-lg">{title}</h3>
      {children}
    </section>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-secondary/40 p-3 min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold break-words tabular-nums">{value}</p>
    </div>
  );
}
function Label({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
function line(label: string, value: string) {
  return (
    <div className="flex flex-wrap justify-between gap-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <strong className="tabular-nums">{value}</strong>
    </div>
  );
}
export function FinanceWorkspace({ role }: { role: StaffRole }) {
  const store = useOptionalRetail();
  const [section, setSection] = useState<(typeof sections)[number][0]>("Overview"),
    [month, setMonth] = useState(now().slice(0, 7)),
    [feedback, setFeedback] = useState(""),
    [failure, setFailure] = useState(false);
  const [supplier, setSupplier] = useState(""),
    [kind, setKind] = useState<FinanceRequest["kind"]>("expense"),
    [currency, setCurrency] = useState<Currency>("GBP"),
    [order, setOrder] = useState(""),
    [reversal, setReversal] = useState("");
  if (!store || !["admin", "finance"].includes(role)) return <p>Restricted finance workspace.</p>;
  const { state, update } = store;
  const report = adminFinance(state, role, month);
  const currentSupplier =
    supplier || state.workspace.suppliers.find((s) => s.status === "approved")?.id || "";
  const view = state.workspace.suppliers.find(
    (s) => s.id === currentSupplier && ["approved", "pending"].includes(s.status),
  )
    ? supplierStatement(state, currentSupplier, month)
    : undefined;
  function run(fn: Parameters<typeof update>[0]) {
    try {
      update(fn);
      setFeedback("Demonstration record saved. No money transferred.");
      setFailure(false);
    } catch (e) {
      setFailure(true);
      setFeedback((e as Error).message);
    }
  }
  function draft(e: FormEvent<HTMLFormElement>, input: Omit<RequestInput, "amount">, c: Currency) {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      v = String(form.get("amount") ?? "");
    const minor = /^\d{1,10}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN;
    run((s) => draftFinance(s, role, { ...input, amount: { currency: c, minor } }, now()));
  }
  const picked = report.orders.find((o) => o.id === order) ?? report.orders[0];
  const originals = state.finance.requests.filter(
    (r) =>
      r.status === "recorded" &&
      r.kind === (kind === "expense-reversal" ? "expense" : "deduction") &&
      !state.finance.requests.some((x) => x.reversalId === r.id && x.status === "recorded"),
  );
  const original = originals.find((r) => r.id === reversal) ?? originals[0];
  const downloadJournal = () =>
    downloadCsv("DEMO-journal-" + month + ".csv", [
      ["DEMONSTRATION ONLY - not statutory accounts"],
      [
        "Entry",
        "Date",
        "Currency",
        "Kind",
        "Source",
        "Account",
        "Debit minor units",
        "Credit minor units",
      ],
      ...report.journal.flatMap((e) =>
        e.postings.map((p) => [
          e.id,
          e.at,
          e.currency,
          e.kind,
          e.source,
          p.account,
          p.debit,
          p.credit,
        ]),
      ),
    ]);
  const downloadReport = () =>
    downloadCsv("DEMO-management-" + month + ".csv", [
      ["DEMONSTRATION ONLY - currencies not combined"],
      [
        "Currency",
        "Merchandise net",
        "Delivery net",
        "COGS",
        "Gross merchandise profit",
        "Operating expenses",
        "Contribution",
        "Receivables",
        "Supplier payable",
        "Supplier recovery",
        "Customer credit",
      ],
      ...report.reporting.map((r) => [
        r.currency,
        r.merchandise,
        r.delivery,
        r.cogs,
        r.grossProfit,
        r.expense,
        r.contribution,
        r.customerReceivable,
        r.supplierPayable,
        r.supplierRecovery,
        r.customerCredit,
      ]),
    ]);
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
        <strong>Finance demonstration · no actual money.</strong> Management illustrations only; not
        statutory accounts, tax advice or real payment instructions. Distinct simulated staff roles
        prepare, approve and record. All records reset on refresh.
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Label label="Report and settlement month">
          <input
            className={field}
            type="month"
            max={now().slice(0, 7)}
            value={month}
            onChange={(e) => {
              if (e.target.value && e.target.value <= now().slice(0, 7)) setMonth(e.target.value);
            }}
          />
        </Label>
        {role === "admin" && (
          <button
            className={primary}
            onClick={() => run((s) => loadFinanceExample(s, now()))}
            disabled={state.finance.exampleLoaded}
          >
            Load integrated finance example
          </button>
        )}
      </div>
      <nav
        aria-label="Finance sections"
        className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2"
      >
        {sections.map(([label, Icon]) => (
          <button
            key={label}
            onClick={() => {
              setSection(label);
              setFeedback("");
            }}
            className={btn + (section === label ? " bg-primary text-primary-foreground" : "")}
            aria-current={section === label ? "page" : undefined}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
      </nav>
      {feedback && (
        <p
          role={failure ? "alert" : "status"}
          className={
            "rounded border p-3 text-sm " +
            (failure ? "bg-red-50 text-red-900" : "bg-emerald-50 text-emerald-900")
          }
        >
          {feedback}
        </p>
      )}
      {section === "Overview" && (
        <>
          <Panel title="Financial overview">
            <p className="text-sm text-muted-foreground">
              Period activity uses delivery, return and posting dates. Current balances include all
              demo periods. Each currency stands alone; no consolidated exchange-rate profit is
              implied.
            </p>
            {!report.reporting.length && (
              <p>No transactions. Load the integrated finance example or complete an order.</p>
            )}
            {report.reporting.map((r) => (
              <div className="border rounded-lg p-3 space-y-3" key={r.currency}>
                <h4 className="font-semibold">{r.currency}</h4>
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                  {[
                    ["Net merchandise", r.merchandise],
                    ["Cost of goods sold", r.cogs],
                    ["Gross merchandise profit", r.grossProfit],
                    ["Delivery income", r.delivery],
                    ["Operating expenses", r.expense],
                    ["Indicative contribution", r.contribution],
                    ["Customer receivables (current)", r.customerReceivable],
                    ["Supplier payable (current)", r.supplierPayable],
                    ["Supplier recovery (current)", r.supplierRecovery],
                    ["Customer credit (current)", r.customerCredit],
                    ["Demo collections", r.receipts],
                    ["Demo refunds", r.refunds],
                    ["Illustrative sales tax", r.salesTax],
                    ["Net simulated cash movement (all time)", r.simulatedCash],
                  ].map(([label, value]) => (
                    <Stat
                      key={String(label)}
                      label={String(label)}
                      value={money(Number(value), r.currency)}
                    />
                  ))}
                </div>
              </div>
            ))}
            <p className="text-sm text-muted-foreground">
              Contribution excludes unrecorded expenses, bad debt and unresolved
              import/FX/accounting adjustments. Import acquisition expenses are not added to
              operating expenses again. Consigned stock is not owned inventory.
            </p>
            <button className={btn} onClick={downloadReport}>
              Download demonstration management CSV (minor units)
            </button>
          </Panel>
          <Panel title="Retail and wholesale profitability by product">
            <div className="grid gap-2">
              {report.margins.map((r) => (
                <div
                  key={r.productId + r.currency + r.channel}
                  className="rounded border p-3 text-sm"
                >
                  <strong>
                    {state.workspace.submissions.find((p) => p.id === r.productId)?.name ??
                      r.productId}{" "}
                    · {r.channel} · {r.currency}
                  </strong>
                  {line("Net sales", money(r.net, r.currency))}
                  {line("Historical cost", money(r.cost, r.currency))}
                  {line("Gross profit", money(r.net - r.cost, r.currency))}
                </div>
              ))}
            </div>
          </Panel>
        </>
      )}
      {section === "Supplier settlements" && (
        <>
          <Panel title="Supplier liabilities and recovery">
            <p className="text-sm text-muted-foreground">
              Approved fixed-rate earnings. Consignment accrues on delivery; purchases accrue at
              first accepted QC. Returns reverse consignment earnings only. Negative balances are
              recovery credits, not negative payments.
            </p>
            {report.suppliers.map((r) => (
              <article key={r.id + r.currency} className="rounded border p-3 space-y-2">
                <strong>
                  {r.brand} · {r.id}
                </strong>
                {line("Current balance", money(r.balance, r.currency))}
                {line("Eligible through selected month", money(r.eligible, r.currency))}
                {role === "finance" && r.status === "approved" && r.eligible > 0 && (
                  <form
                    className="grid gap-2 sm:grid-cols-[1fr_auto_auto] items-end"
                    onSubmit={(e) => {
                      const choice = String(new FormData(e.currentTarget).get("type"));
                      draft(
                        e,
                        {
                          kind: choice === "deduction" ? "deduction" : "settlement",
                          supplierId: r.id,
                          month,
                        },
                        r.currency,
                      );
                    }}
                  >
                    <Label label="Amount">
                      <input
                        className={field}
                        name="amount"
                        defaultValue={(r.eligible / 100).toFixed(2)}
                        required
                        inputMode="decimal"
                      />
                    </Label>
                    <Label label="Request">
                      <select className={field} name="type">
                        <option value="settlement">Settlement</option>
                        <option value="deduction">Agreed demo deduction</option>
                      </select>
                    </Label>
                    <button className={primary}>Prepare draft</button>
                  </form>
                )}
              </article>
            ))}
            {!report.suppliers.length && <p>No outstanding supplier balances.</p>}
            <p className="text-sm">
              To prepare a draft, select the simulated finance staff role. The owner (admin role)
              approves it; the finance role records the simulated transfer after approval. No actual
              banking details.
            </p>
          </Panel>
          <Panel title="Monthly supplier statement">
            <Label label="Select supplier">
              <select
                value={currentSupplier}
                onChange={(e) => setSupplier(e.target.value)}
                className={field}
              >
                {state.workspace.suppliers
                  .filter((p) => ["approved", "pending"].includes(p.status))
                  .map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.brand} · {p.id}
                    </option>
                  ))}
              </select>
            </Label>
            {view?.totals.map((r) => (
              <div key={r.currency} className="border p-3 rounded">
                {line("Opening balance", money(r.opening, r.currency))}
                {line("Earned", money(r.earned, r.currency))}
                {line("Returns", money(r.returns, r.currency))}
                {line("Deductions (net)", money(r.deductions, r.currency))}
                {line("Simulated payments recorded", money(r.paid, r.currency))}
                {line("Closing balance", money(r.closing, r.currency))}
                {line("Current balance", money(r.current, r.currency))}
              </div>
            ))}
            {view && (
              <button
                className={btn}
                onClick={() =>
                  downloadCsv("DEMO-statement-" + currentSupplier + "-" + month + ".csv", [
                    ["DEMONSTRATION ONLY"],
                    ["Supplier", currentSupplier, "Month", month],
                    [
                      "Entry",
                      "Date",
                      "Type",
                      "Product",
                      "Quantity",
                      "Currency",
                      "Amount minor units",
                    ],
                    ...view.rows.map((r) => [
                      r.id,
                      r.date,
                      r.kind,
                      r.productId,
                      r.quantity,
                      r.currency,
                      r.amount,
                    ]),
                    [
                      "Currency",
                      "Opening",
                      "Earned",
                      "Returns",
                      "Deductions",
                      "Simulated payments",
                      "Closing",
                    ],
                    ...view.totals.map((r) => [
                      r.currency,
                      r.opening,
                      r.earned,
                      r.returns,
                      r.deductions,
                      r.paid,
                      r.closing,
                    ]),
                  ])
                }
              >
                Download monthly statement CSV
              </button>
            )}
          </Panel>
        </>
      )}
      {section === "Receivables & expenses" && (
        <>
          <Panel title="Delivered customer orders">
            <p className="text-sm text-muted-foreground">
              Delivered orders create demo receivables; returns reduce receivables. A refund is only
              available when recorded simulated collections exceed the revised invoice.
            </p>
            {report.orders.map((o) => (
              <div className="border p-3 rounded" key={o.id}>
                <strong>
                  {o.id} · {o.channel}
                </strong>
                {line("Net simulated collections", money(o.collected, o.currency))}
                {line(
                  o.balance >= 0 ? "Outstanding" : "Customer credit",
                  money(Math.abs(o.balance), o.currency),
                )}
              </div>
            ))}
          </Panel>
          <Panel title="Prepare controlled financial entry">
            <p className="text-sm">
              Use the finance staff role for drafts and recording; the admin approves independently.
            </p>
            {role === "finance" && (
              <form
                className="grid gap-3 sm:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  if (kind === "expense-reversal" || kind === "deduction-reversal") {
                    if (original)
                      run((s) =>
                        draftFinance(
                          s,
                          role,
                          {
                            kind,
                            amount: original.amount,
                            reversalId: original.id,
                            ...(original.supplierId ? { supplierId: original.supplierId } : {}),
                          },
                          now(),
                        ),
                      );
                    return;
                  }
                  if (kind === "expense")
                    draft(
                      e,
                      {
                        kind,
                        category: String(f.get("category")) as (typeof expenseCategories)[number],
                      },
                      currency,
                    );
                  else if (picked) draft(e, { kind, orderId: picked.id }, picked.currency);
                }}
              >
                <Label label="Entry type">
                  <select
                    className={field}
                    value={kind}
                    onChange={(e) => setKind(e.target.value as FinanceRequest["kind"])}
                  >
                    {(
                      [
                        "expense",
                        "customer-receipt",
                        "customer-refund",
                        "expense-reversal",
                        "deduction-reversal",
                      ] as const
                    ).map((k) => (
                      <option key={k} value={k}>
                        {labels[k]}
                      </option>
                    ))}
                  </select>
                </Label>
                {kind === "expense" ? (
                  <>
                    <Label label="Expense category">
                      <select className={field} name="category">
                        {expenseCategories.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </Label>
                    <Label label="Currency">
                      <select
                        className={field}
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value as Currency)}
                      >
                        {currencies.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </Label>
                  </>
                ) : kind === "expense-reversal" || kind === "deduction-reversal" ? (
                  <Label label="Original recorded entry">
                    <select
                      className={field}
                      value={original?.id ?? ""}
                      onChange={(e) => setReversal(e.target.value)}
                    >
                      {originals.map((r) => (
                        <option value={r.id} key={r.id}>
                          {r.id} · {money(r.amount.minor, r.amount.currency)}
                        </option>
                      ))}
                    </select>
                  </Label>
                ) : (
                  <Label label="Delivered order">
                    <select
                      className={field}
                      value={picked?.id ?? ""}
                      onChange={(e) => setOrder(e.target.value)}
                    >
                      {report.orders.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.id} · {money(o.balance, o.currency)}
                        </option>
                      ))}
                    </select>
                  </Label>
                )}
                {!(kind === "expense-reversal" || kind === "deduction-reversal") && (
                  <Label label="Amount">
                    <input className={field} required name="amount" inputMode="decimal" />
                  </Label>
                )}
                <button className={primary}>Prepare finance draft</button>
              </form>
            )}
          </Panel>
        </>
      )}
      {section === "Import reconciliation" && (
        <>
          <Panel title="Consolidated import reconciliation">
            {report.imports.map((sh) => (
              <article key={sh.id} className="border p-3 rounded space-y-1">
                <strong>
                  {sh.id} · {sh.status} ·{" "}
                  {sh.reconciled ? "Reconciled" : "Pending final reconciliation"}
                </strong>
                <p className="text-sm">
                  {sh.declared} declared · {sh.received} received · {sh.shortage} shortage
                </p>
                {line(
                  "Estimated declared cost basis",
                  sh.estimate === undefined ? "Pending" : money(sh.estimate, "GBP"),
                )}
                {line(
                  "Final declared cost basis",
                  sh.final === undefined ? "Pending" : money(sh.final, "GBP"),
                )}
                {line("Allocated acquisition expense", money(sh.net, "GBP"))}
                {line("Illustrative recoverable import tax", money(sh.tax, "GBP"))}
                {line("Posted acquisition expense control", money(sh.booked, "GBP"))}
              </article>
            ))}
          </Panel>
          <Panel title="Stock cost basis by lot (not statutory valuation)">
            <p className="text-sm">
              Latest final cost apportioned to available and reserved stock only; consignment
              remains supplier-owned. Damaged/short stock and valuation adjustments require
              accountant review.
            </p>
            {report.stock.map((l) => (
              <div key={l.id} className="border rounded p-3 text-sm">
                <strong>
                  {l.id} · {l.productId}
                </strong>
                <p>
                  {l.terms === "purchase" ? "Purchase stock" : "Supplier-owned consignment"} ·{" "}
                  {l.units} available/reserved units
                </p>
                {line(
                  "Illustrative landed basis",
                  l.basis === undefined ? "Uncosted" : money(l.basis, "GBP"),
                )}
              </div>
            ))}
          </Panel>
        </>
      )}
      {section === "Approval queue" && (
        <Panel title="Finance request history and approvals">
          <p className="text-sm">
            A draft is prepared by finance, independently approved by the simulated owner, then
            recorded by finance. Cancel only unrecorded entries. A changed balance is revalidated
            before recording.
          </p>
          {report.requests.map((r) => (
            <article key={r.id} className="rounded border p-3 space-y-2">
              <div className="flex flex-wrap justify-between gap-2">
                <strong>
                  {r.id} · {labels[r.kind]}
                </strong>
                <span className="rounded bg-secondary px-2 py-1 text-xs">{r.status}</span>
              </div>
              <p>
                {money(r.amount.minor, r.amount.currency)} ·{" "}
                {r.supplierId ?? r.orderId ?? r.category ?? r.reversalId ?? "Demo"} {r.month ?? ""}
              </p>
              <p className="text-xs text-muted-foreground">
                Prepared {r.createdAt.slice(0, 10)}{" "}
                {r.approvedAt ? " · Owner approved " + r.approvedAt.slice(0, 10) : ""}{" "}
                {r.recordedAt ? " · Demo recorded " + r.recordedAt.slice(0, 10) : ""}
              </p>
              <div className="flex flex-wrap gap-2">
                {role === "admin" && r.status === "draft" && (
                  <button
                    className={primary}
                    onClick={() => run((s) => actFinance(s, role, r.id, "approve", now()))}
                  >
                    Approve demo request
                  </button>
                )}
                {role === "finance" && r.status === "approved" && (
                  <button
                    className={primary}
                    onClick={() => run((s) => actFinance(s, role, r.id, "record", now()))}
                  >
                    Record simulated entry
                  </button>
                )}
                {["draft", "approved"].includes(r.status) && (
                  <button
                    className={btn}
                    onClick={() => run((s) => actFinance(s, role, r.id, "cancel", now()))}
                  >
                    Cancel request
                  </button>
                )}
              </div>
            </article>
          ))}
          {!report.requests.length && <p>No requests yet.</p>}
        </Panel>
      )}
      {section === "Journal & reports" && (
        <Panel title="Append-only demonstration journal">
          <p className="text-sm">
            {report.balanced
              ? "Debits and credits reconcile independently by currency."
              : "Journal does not reconcile."}{" "}
            No entry may be edited or deleted; reversals retain source links. Source control
            accounts are management controls only and do not constitute statutory accounts.
          </p>
          <div className="flex flex-wrap gap-2">
            <button className={btn} onClick={downloadJournal}>
              Download journal CSV
            </button>
            <button className={btn} onClick={downloadReport}>
              Download management CSV
            </button>
          </div>
          {report.journal.map((e) => (
            <details className="rounded border p-3" key={e.id}>
              <summary className="cursor-pointer text-sm font-medium">
                {e.id} · {e.kind} · {e.currency} · {e.at.slice(0, 10)}
              </summary>
              <p className="text-xs mt-2 break-words">
                {e.source} {e.reversalOf ? " · Reverses " + e.reversalOf : ""}
              </p>
              {e.postings.map((p, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-t py-1 text-sm"
                >
                  <span className="break-words">{p.account}</span>
                  <span>
                    {p.debit
                      ? "Dr " + money(p.debit, e.currency)
                      : "Cr " + money(p.credit, e.currency)}
                  </span>
                </div>
              ))}
            </details>
          ))}
        </Panel>
      )}
    </div>
  );
}
