import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  decideTrade,
  financeAddExpense,
  financeApproveSettlement,
  financeCreateSettlement,
  financeRecordPayment,
  getAdminOrders,
  getFinance,
  recordAdminReturn,
  setAdminOrderStatus,
} from "@/server/api";
import { OrderRefunds, RefundsQueue } from "./Refunds";

const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const gbp = (m: number | null | undefined, cur = "GBP") => {
  if (m === null || m === undefined) return "—";
  const sign = m < 0 ? "−" : "";
  const amount = (Math.abs(m) / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 });
  return `${sign}${cur === "GBP" ? "£" : cur + " "}${amount}`;
};
const NEXT: Record<string, string[]> = {
  "awaiting-payment": ["paid", "cancelled"],
  paid: ["picking", "cancelled"],
  picking: ["packed", "cancelled"],
  packed: ["dispatched", "cancelled"],
  dispatched: ["delivered"],
};

export function OrdersManager() {
  const [data, setData] = useState<Awaited<ReturnType<typeof getAdminOrders>> | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [tracking, setTracking] = useState<Record<string, string>>({});
  const load = async () => {
    try {
      setData(await getAdminOrders());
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
  if (!data) return <p className="text-sm text-muted-foreground">{note ?? "Loading…"}</p>;
  return (
    <div className="space-y-8">
      {note && (
        <p role="status" className="rounded border p-2 text-sm">
          {note}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Online payment is switched off. Orders arrive "awaiting payment" with stock reserved; only
        the owner can record a payment received outside the platform.
      </p>
      <section>
        <h3 className="text-lg font-medium">Orders</h3>
        {data.orders.length === 0 && (
          <p className="text-sm text-muted-foreground">No orders yet.</p>
        )}
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-left">
              <th>Date</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Total</th>
              <th>Status</th>
              <th>Next step</th>
            </tr>
          </thead>
          <tbody>
            {data.orders.map((o) => (
              <tr key={o.id} className="border-t align-top">
                <td className="py-1">
                  {new Date(o.created_at).toLocaleDateString("en-GB")}
                  <span className="block font-mono text-xs text-muted-foreground">
                    {o.id.slice(0, 8)}
                  </span>
                </td>
                <td>
                  {o.buyer}
                  {o.channel === "wholesale" ? " (trade)" : ""}
                </td>
                <td>{o.items}</td>
                <td>{gbp(o.total)}</td>
                <td>{o.status}</td>
                <td className="space-y-1">
                  {(NEXT[o.status] ?? []).includes("dispatched") && (
                    <Input
                      aria-label="Tracking reference"
                      placeholder="Tracking ref"
                      className="w-40"
                      value={tracking[o.id] ?? ""}
                      onChange={(e) => setTracking({ ...tracking, [o.id]: e.target.value })}
                    />
                  )}
                  <div className="flex flex-wrap gap-1">
                    {(NEXT[o.status] ?? []).map((n) => (
                      <Button
                        key={n}
                        size="sm"
                        variant={n === "cancelled" ? "outline" : "default"}
                        onClick={() =>
                          run(
                            () =>
                              setAdminOrderStatus({
                                data: {
                                  id: o.id,
                                  status: n,
                                  tracking: tracking[o.id] ?? "",
                                  note: "",
                                },
                              }),
                            `Order ${n}.`,
                          )
                        }
                      >
                        {n === "paid" ? "Payment received" : n}
                      </Button>
                    ))}
                  </div>
                  {!["awaiting-payment", "expired"].includes(o.status) && (
                    <details className="text-xs">
                      <summary className="cursor-pointer">Refunds</summary>
                      <div className="mt-2 min-w-[18rem]">
                        <OrderRefunds orderId={o.id} />
                      </div>
                    </details>
                  )}
                  {["dispatched", "delivered"].includes(o.status) && (
                    <ReturnForm
                      onReturn={(slug, qty, restock) =>
                        run(
                          () =>
                            recordAdminReturn({ data: { id: o.id, slug, quantity: qty, restock } }),
                          "Return recorded.",
                        )
                      }
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h3 className="text-lg font-medium">Trade (wholesale) applications</h3>
        {data.trade.length === 0 && (
          <p className="text-sm text-muted-foreground">
            None yet. Businesses apply from the Wholesale page. Check each business before approving
            it; approval does not open trade ordering, which has its own switch.
          </p>
        )}
        <ul className="text-sm">
          {data.trade.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-2 border-t py-2">
              <span className="min-w-64 flex-1">
                <strong>{t.legal_name}</strong> · {t.approval_status} · applied {t.appliedAt}
                <span className="block text-muted-foreground">
                  {t.details?.contact ? `${t.details.contact} · ` : ""}
                  {t.email} {t.emailVerified ? "(email confirmed)" : "(email not yet confirmed)"}
                  {t.details?.phone ? ` · ${t.details.phone}` : ""}
                </span>
                {t.details && (
                  <span className="block text-muted-foreground">
                    {t.details.businessType} · {t.details.address}
                    {t.details.website ? ` · ${t.details.website}` : ""}
                    {t.details.companyNumber
                      ? ` · Company/charity no. ${t.details.companyNumber}`
                      : ""}
                  </span>
                )}
              </span>
              {t.approval_status !== "approved" && (
                <Button
                  size="sm"
                  onClick={() =>
                    run(
                      () => decideTrade({ data: { id: t.id, approve: true } }),
                      "Trade account approved; they now see wholesale prices.",
                    )
                  }
                >
                  Approve
                </Button>
              )}
              {t.approval_status === "pending" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    run(() => decideTrade({ data: { id: t.id, approve: false } }), "Rejected.")
                  }
                >
                  Reject
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ReturnForm({
  onReturn,
}: {
  onReturn: (slug: string, qty: number, restock: boolean) => void;
}) {
  const [slug, setSlug] = useState("");
  const [qty, setQty] = useState("1");
  const [restock, setRestock] = useState(true);
  return (
    <details className="text-xs">
      <summary className="cursor-pointer">Record a return</summary>
      <div className="mt-1 flex flex-wrap gap-1">
        <Input
          aria-label="Product slug"
          placeholder="product-slug"
          className="w-36"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
        />
        <Input
          aria-label="Returned quantity"
          className="w-14"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
        />
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />{" "}
          resaleable
        </label>
        <Button size="sm" variant="outline" onClick={() => onReturn(slug, Number(qty), restock)}>
          Save
        </Button>
      </div>
    </details>
  );
}

export function FinanceManager() {
  const today = new Date().toISOString().slice(0, 10);
  const [range, setRange] = useState({ from: today.slice(0, 8) + "01", to: today });
  const [data, setData] = useState<Awaited<ReturnType<typeof getFinance>> | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [exp, setExp] = useState({
    category: "Marketing",
    description: "",
    amount: "",
    date: today,
  });
  const [pay, setPay] = useState<Record<string, string>>({});
  const [month, setMonth] = useState(today.slice(0, 7));
  const load = async () => {
    try {
      setData(await getFinance({ data: range }));
    } catch (e) {
      setNote(errText(e));
    }
  };
  useEffect(() => {
    void load();
  }, [range.from, range.to]);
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
  if (!data) return <p className="text-sm text-muted-foreground">{note ?? "Loading…"}</p>;
  const s = data.summary;
  const tile = (label: string, value: string) => (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-medium">{value}</p>
    </div>
  );
  return (
    <div className="space-y-8">
      {note && (
        <p role="status" className="rounded border p-2 text-sm">
          {note}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        Period{" "}
        <Input
          type="date"
          className="w-40"
          aria-label="From"
          value={range.from}
          onChange={(e) => setRange({ ...range, from: e.target.value })}
        />{" "}
        to{" "}
        <Input
          type="date"
          className="w-40"
          aria-label="To"
          value={range.to}
          onChange={(e) => setRange({ ...range, to: e.target.value })}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        {tile(
          s.refunds ? "Revenue (after refunds)" : "Revenue (after returns)",
          gbp(s.revenueMinor),
        )}
        {tile("Cost of goods sold", gbp(s.costOfSalesMinor))}
        {tile(
          `Gross profit${s.grossMarginPct !== null ? ` · ${s.grossMarginPct}%` : ""}`,
          gbp(s.grossProfitMinor),
        )}
        {tile("Business expenses", gbp(s.expensesMinor))}
        {tile("Net profit", gbp(s.netProfitMinor))}
        {s.refunds && tile("Refunds paid (goods)", gbp(s.refunds.goodsRefundsMinor))}
        {s.refunds &&
          tile(
            "Delivery charged − refunded",
            `${gbp(s.refunds.deliveryIncomeMinor)} − ${gbp(s.refunds.deliveryRefundsMinor)}`,
          )}
        {tile("Units sold", String(s.unitsSold))}
        {tile("Owned stock value (at cost)", gbp(s.stockValueMinor))}
        {tile("Consigned units held", String(s.consignedUnits))}
      </div>
      <p className="text-xs text-muted-foreground">{s.note}</p>
      <section
        className={`rounded-lg border p-3 text-sm ${data.reconciliation.ok ? "" : "border-destructive"}`}
      >
        <h3 className="font-medium">
          Reconciliation{" "}
          {data.reconciliation.ok
            ? "✅ all stock, reservations and sales agree"
            : "⚠️ needs attention"}
        </h3>
        {data.reconciliation.refunds &&
          (data.reconciliation.refunds.approvedUnpaid.length > 0 ||
            data.reconciliation.refunds.returnsWithoutRefund.length > 0) && (
            <ul className="mt-2 list-disc pl-5 text-xs">
              {data.reconciliation.refunds.approvedUnpaid.length > 0 && (
                <li>
                  Approved refunds not paid after 7 days:{" "}
                  {data.reconciliation.refunds.approvedUnpaid.join(", ")}
                </li>
              )}
              {data.reconciliation.refunds.returnsWithoutRefund.length > 0 && (
                <li>
                  Returns on paid orders with no refund decision yet:{" "}
                  {data.reconciliation.refunds.returnsWithoutRefund.join(", ")}
                </li>
              )}
            </ul>
          )}
        {!data.reconciliation.ok && (
          <pre className="mt-2 overflow-auto text-xs">
            {JSON.stringify(data.reconciliation, null, 2)}
          </pre>
        )}
      </section>
      <section>
        <h3 className="text-lg font-medium">Customer refunds</h3>
        <p className="mb-2 text-xs text-muted-foreground">
          Refunds are requested from an order, approved by the owner, then recorded as paid with the
          date, method, reference and evidence once the money has been returned outside the
          platform. Revenue is reduced by refunds paid in the period.
        </p>
        <RefundsQueue />
      </section>
      <section>
        <h3 className="text-lg font-medium">Supplier liabilities and settlements</h3>
        <div className="mt-1 flex items-center gap-2 text-sm">
          Settle month{" "}
          <Input
            type="month"
            className="w-40"
            aria-label="Settlement month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </div>
        <ul className="mt-2 text-sm">
          {s.liabilities.length === 0 && (
            <li className="text-muted-foreground">Nothing owed to suppliers.</li>
          )}
          {s.liabilities.map((l) => (
            <li
              key={l.artisanId + l.currency}
              className="flex flex-wrap items-center gap-2 border-t py-1"
            >
              {l.name}: owed <strong>{gbp(l.owedMinor, l.currency)}</strong>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  run(
                    () =>
                      financeCreateSettlement({
                        data: { artisanId: l.artisanId, currency: l.currency, month },
                      }),
                    "Settlement statement prepared.",
                  )
                }
              >
                Prepare {month} statement
              </Button>
            </li>
          ))}
        </ul>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left">
              <th>Supplier</th>
              <th>Period</th>
              <th>Amount</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.settlements.map((b) => (
              <tr key={b.id} className="border-t">
                <td className="py-1">{b.name}</td>
                <td>
                  {b.period_start} – {b.period_end}
                </td>
                <td>{gbp(b.total, b.currency)}</td>
                <td>{b.status}</td>
                <td className="flex flex-wrap gap-1">
                  {b.status === "draft" && (
                    <Button
                      size="sm"
                      onClick={() =>
                        run(
                          () => financeApproveSettlement({ data: { id: b.id } }),
                          "Approved; the supplier has been notified.",
                        )
                      }
                    >
                      Approve
                    </Button>
                  )}
                  {b.status === "approved" && (
                    <>
                      <Input
                        aria-label="Bank transfer reference"
                        placeholder="Bank transfer ref"
                        className="w-40"
                        value={pay[b.id] ?? ""}
                        onChange={(e) => setPay({ ...pay, [b.id]: e.target.value })}
                      />
                      <Button
                        size="sm"
                        onClick={() =>
                          run(
                            () =>
                              financeRecordPayment({
                                data: { id: b.id, reference: pay[b.id] ?? "" },
                              }),
                            "Payment recorded (no money is moved by this system).",
                          )
                        }
                      >
                        Record payment
                      </Button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h3 className="text-lg font-medium">Business expenses</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          <select
            aria-label="Category"
            className="rounded-md border bg-background px-2 py-2 text-sm"
            value={exp.category}
            onChange={(e) => setExp({ ...exp, category: e.target.value })}
          >
            {[
              "Marketing",
              "Website & software",
              "Packaging",
              "Postage",
              "Rent & storage",
              "Insurance",
              "Professional fees",
              "Travel",
              "Bank charges",
              "Other",
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <Input
            className="w-64"
            placeholder="Description"
            aria-label="Description"
            value={exp.description}
            onChange={(e) => setExp({ ...exp, description: e.target.value })}
          />
          <Input
            className="w-28"
            placeholder="£"
            aria-label="Amount"
            value={exp.amount}
            onChange={(e) => setExp({ ...exp, amount: e.target.value })}
          />
          <Input
            className="w-40"
            type="date"
            aria-label="Date"
            value={exp.date}
            onChange={(e) => setExp({ ...exp, date: e.target.value })}
          />
          <Button
            onClick={() =>
              run(
                () =>
                  financeAddExpense({
                    data: {
                      category: exp.category,
                      description: exp.description,
                      amountMinor: Math.round(Number(exp.amount) * 100),
                      date: exp.date,
                    },
                  }),
                "Expense recorded.",
              )
            }
          >
            Add
          </Button>
        </div>
        <ul className="mt-2 text-sm">
          {data.expenses.map((e) => (
            <li key={e.id} className="border-t py-1">
              {e.incurred_on} · {e.category} · {e.description} · {gbp(e.amount_minor)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
