import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState, StatCard } from "@/components/workspace/WorkspaceShell";
import { LifecycleTable } from "@/components/workspace/Lifecycle";
import { Remuneration, type Run } from "@/modules/operations/OperationsPortal";
import { getExecutiveOverview, getStockLifecycle } from "@/server/api";

const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const gbp = (minor: number) =>
  `£${(minor / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const monthLabel = (m: string) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "2-digit" });

type Overview = Awaited<ReturnType<typeof getExecutiveOverview>>;

export function ExecutiveOverview({ onOpen }: { onOpen: (section: string) => void }) {
  const [o, setO] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getExecutiveOverview().then(setO, (e) => setError(errText(e)));
  }, []);
  if (error) return <p role="alert">{error}</p>;
  if (!o) return <p className="text-muted-foreground">Loading figures…</p>;
  const link = (section: string, label: string) => (
    <button
      className="text-sm text-primary underline underline-offset-4"
      onClick={() => onOpen(section)}
    >
      {label}
    </button>
  );
  return (
    <div className="space-y-8">
      {o.catalogue && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-medium">Catalogue and suppliers</h2>
            {link("suppliers", "Open suppliers")}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="Published products" value={o.catalogue["published"]} />
            <StatCard label="Approved, awaiting stock" value={o.catalogue["awaitingStock"]} />
            <StatCard
              label="Product submissions to review"
              value={o.catalogue["pendingSubmissions"]}
            />
            <StatCard label="Approved suppliers" value={o.catalogue["approvedSuppliers"]} />
            <StatCard
              label="Supplier applications waiting"
              value={o.catalogue["pendingApplications"]}
            />
          </div>
        </section>
      )}
      {o.operations && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-medium">UK operations</h2>
            {link("operations", "Open imports & stock")}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <StatCard label="Units available to sell" value={o.operations["availableUnits"]} />
            <StatCard
              label="Units awaiting UK inspection"
              value={o.operations["awaitingUkInspection"]}
            />
            <StatCard label="Imports on the way" value={o.operations["importsInTransit"]} />
            <StatCard label="Orders to fulfil" value={o.operations["ordersToFulfil"]} />
            <StatCard label="Orders awaiting payment" value={o.operations["awaitingPayment"]} />
            <StatCard label="Trade applications" value={o.operations["tradeApplications"]} />
          </div>
        </section>
      )}
      {o.sriLanka && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-medium">Sri Lanka operations</h2>
            {link("srilanka", "Open oversight")}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <StatCard label="Registered artisans (NIC)" value={o.sriLanka["artisans"]} />
            <StatCard label="Identity checks pending" value={o.sriLanka["pendingVerification"]} />
            <StatCard
              label="Sri Lanka stock ready to ship"
              value={o.sriLanka["localStock"]}
              hint="Not sellable until received in the UK"
            />
            <StatCard
              label="Awaiting local inspection"
              value={o.sriLanka["awaitingLocalInspection"]}
            />
            <StatCard label="Planned shipments" value={o.sriLanka["plannedShipments"]} />
            <StatCard label="Local expenses to approve" value={o.sriLanka["expensesWaiting"]} />
          </div>
        </section>
      )}
      {o.finance && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-medium">Sales, last six months</h2>
            {link("finance", "Open finance")}
          </div>
          {o.finance.monthly.length ? (
            <div className="h-64 rounded-lg border bg-card p-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={o.finance.monthly.map((m) => ({
                    month: monthLabel(m.month),
                    revenue: m.revenueMinor / 100,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    tickFormatter={(v) => `£${v}`}
                  />
                  <Tooltip formatter={(v) => [gbp(Number(v) * 100), "Sales"]} />
                  <Bar dataKey="revenue" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No sales recorded yet">
              The chart fills in as orders are fulfilled.
            </EmptyState>
          )}
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <StatCard
              label="Settlements to approve"
              value={o.finance.settlementsAwaitingApproval}
            />
            <StatCard label="Approved settlements not yet paid" value={o.finance.approvedUnpaid} />
          </div>
        </section>
      )}
      {o.partner && (
        <section>
          <h2 className="mb-3 text-lg font-medium">Partner remuneration</h2>
          {o.partner.length ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {o.partner.map((p) => (
                <StatCard
                  key={p.currency + p.status}
                  label={`${p.status} (${p.currency})`}
                  value={`${p.currency} ${(p.totalMinor / 100).toFixed(2)}`}
                />
              ))}
            </div>
          ) : (
            <EmptyState title="Nothing recorded">
              Terms await the written partner agreement. Nothing is calculated or paid
              automatically.
            </EmptyState>
          )}
        </section>
      )}
    </div>
  );
}

export function SriLankaOversight({
  owner,
  lifecycleOnly = false,
}: {
  owner: boolean;
  lifecycleOnly?: boolean;
}) {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof getStockLifecycle>>>([]);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    getStockLifecycle().then(setRows, (e) => setNote(errText(e)));
  }, []);
  const run: Run = async (work, done) => {
    setNote(null);
    try {
      const r = await work();
      setNote(done ?? (typeof r === "string" ? r : "Saved."));
      return r;
    } catch (e) {
      setNote(errText(e));
      return undefined;
    }
  };
  return (
    <div className="space-y-8">
      {note && (
        <p role="status" className="rounded border p-2 text-sm">
          {note}
        </p>
      )}
      {!lifecycleOnly && (
        <p className="text-sm text-muted-foreground">
          Day-to-day Sri Lanka work (artisans, collection centres, shipments, local expenses)
          happens in the{" "}
          <a href="/operations" className="text-primary underline">
            Sri Lanka Operations dashboard
          </a>
          , which you can open as owner. Supplier approval, product approval, prices, landed costs
          and settlements stay with you.
        </p>
      )}
      <section>
        <h2 className="mb-1 text-lg font-medium">Stock journey, artisan to customer</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Each column is read from the record that owns that stage, so nothing is counted twice.
          Only “UK: available” is offered for sale.
        </p>
        <LifecycleTable rows={rows} />
      </section>
      {!lifecycleOnly && owner && (
        <section>
          <h2 className="mb-3 text-lg font-medium">Partner remuneration</h2>
          <Remuneration owner run={run} />
        </section>
      )}
    </div>
  );
}
