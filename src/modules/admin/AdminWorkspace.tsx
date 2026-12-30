import { WebsitePages } from "@/modules/content/WebsitePages";
import { loadMediaReviewExample } from "@/modules/media/example";
import { ProductMediaForm, ProductMediaPanel } from "@/modules/media/MediaWorkspace";
import { useOptionalRetail } from "@/modules/commerce/RetailProvider";
import { validatePortalShipment } from "@/modules/artisan/portal";
import { SupplierAdminExtras } from "@/modules/artisan/PortalWorkspace";
import { FinanceWorkspace } from "@/modules/finance/FinanceWorkspace";
import { TradeAdmin } from "@/modules/trade/TradeWorkspace";
import { RetailAdmin } from "@/modules/commerce/RetailViews";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  Activity,
  Boxes,
  Building2,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Package,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
  Image,
  Search,
} from "lucide-react";
import {
  applyCommand,
  type Command,
  type StaffRole,
  type Submission,
  type Workspace,
} from "./model";
import { demoWorkspace } from "./fixtures";
import {
  ImportsWorkspace,
  CostWorkspace,
  PricingWorkspace,
  InventoryWorkspace,
} from "./OperationsWorkspace";
import { loadImportExample } from "./operations-example";

const tabs = [
  ["Overview", LayoutDashboard],
  ["Suppliers", Building2],
  ["Agreements", FileText],
  ["Products", Package],
  ["Collections", Boxes],
  ["Pricing", Wallet],
  ["Imports", Truck],
  ["Landed costs", Wallet],
  ["Inventory", Boxes],
  ["Customers", Users],
  ["Orders", ClipboardList],
  ["Wholesale", Building2],
  ["Finance & settlements", Wallet],
  ["Website pages", FileText],
  ["Content & media", Image],
  ["Staff & audit", ShieldCheck],
] as const;
type Tab = (typeof tabs)[number][0];
const field = "w-full min-h-11 rounded-md border border-input bg-background px-3 py-2 text-sm";
const btn =
  "min-h-10 rounded-md border border-input px-3 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-40";
const primary = btn + " bg-primary text-primary-foreground hover:bg-primary/90";
const money = (m: Submission["minimum"] | undefined) =>
  m
    ? new Intl.NumberFormat("en-GB", { style: "currency", currency: m.currency }).format(
        m.minor / 100,
      )
    : "Not set";
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4 md:p-6">
      <h3 className="mb-4 font-semibold text-lg">{title}</h3>
      {children}
    </section>
  );
}
function Label({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
function Status({ value }: { value: string }) {
  return (
    <span
      className={
        "inline-block rounded-full px-2.5 py-1 text-xs font-medium " +
        (["approved", "published"].includes(value)
          ? "bg-emerald-100 text-emerald-900"
          : value === "rejected" || value === "suspended"
            ? "bg-red-100 text-red-900"
            : "bg-amber-100 text-amber-900")
      }
    >
      {value}
    </span>
  );
}
function rows(data: Workspace, query: string) {
  const q = query.toLowerCase().trim();
  return {
    suppliers: data.suppliers.filter((s) =>
      [s.id, s.name, s.brand, s.status].join(" ").toLowerCase().includes(q),
    ),
    products: data.submissions.filter((p) =>
      [p.id, p.name, p.status, p.supplierId].join(" ").toLowerCase().includes(q),
    ),
  };
}
function formData(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return new FormData(e.currentTarget);
}
function str(f: FormData, k: string) {
  return String(f.get(k) ?? "");
}
function minor(f: FormData, k: string) {
  const v = str(f, k);
  return /^\d+(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN;
}
export function AdminWorkspace() {
  const retail = useOptionalRetail();
  const [localData, setLocalData] = useState(demoWorkspace);
  const data = retail?.state.workspace ?? localData;
  const setData = retail?.setWorkspace ?? setLocalData;
  const [tab, setTab] = useState<Tab>("Overview");
  const [role, setRole] = useState<StaffRole>("admin");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const filtered = rows(data, query);
  const allowed = role === "admin" || (role === "finance" && tab === "Finance & settlements");
  // Demo actions only; integrated state is shared in memory and resets on refresh.
  function run(command: Command) {
    try {
      if (retail) validatePortalShipment(retail.state, command);
      if (retail && command.type === "operation" && command.command.kind === "move") {
        const move = command.command;
        if (
          (["reserved", "sold"].includes(move.from) || ["reserved", "sold"].includes(move.to)) &&
          retail.state.workspace.operations.lots.some(
            (l) => l.id === move.lotId && Object.values(retail.state.catalog).includes(l.productId),
          )
        )
          throw new Error("Use the order workspace for reserved or sold retail stock.");
      }
      setData(applyCommand(data, role, command, new Date().toISOString()));
      setError(false);
      setMessage("Demonstration change recorded in audit history.");
    } catch (e) {
      setError(true);
      setMessage(e instanceof Error ? e.message : "Change rejected.");
    }
  }
  function go(t: Tab) {
    setTab(t);
    setSelected("");
    setQuery("");
    setMessage("");
  }
  const p = data.submissions.find((p) => p.id === selected);
  const s = data.suppliers.find((s) => s.id === selected);
  return (
    <main className="mx-auto max-w-[1500px] px-4 py-8 lg:px-8">
      <header className="mb-6 flex flex-wrap justify-between items-end gap-4">
        <div>
          <p className="text-xs uppercase tracking-[.22em] text-muted-foreground">
            House of Serendip · Management
          </p>
          <h1 className="mt-2 text-4xl md:text-5xl">Super Admin</h1>
          <p className="mt-2 text-muted-foreground">
            Supplier onboarding and central commerce operations
          </p>
        </div>
        <button
          className={btn}
          onClick={() => {
            if (retail) retail.reset();
            else setData(demoWorkspace());
            setMessage("Demonstration reset.");
            setError(false);
            setSelected("");
          }}
        >
          Reset demo
        </button>
      </header>
      <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <strong>Public staging demonstration — synthetic records only.</strong> No verified login,
        database, live orders, payments or publication. Do not enter real details. Changes reset on
        refresh. Synthetic order stock is shared with the demo storefront in this session.
      </div>
      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="rounded-lg border bg-card p-3 lg:self-start">
          <nav
            aria-label="Admin sections"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1"
          >
            {tabs.map(([t, Icon]) => (
              <button
                key={t}
                onClick={() => go(t)}
                aria-current={tab === t ? "page" : undefined}
                className={
                  "flex min-h-11 items-center gap-2 rounded-md px-3 text-left text-sm " +
                  (tab === t ? "bg-primary text-primary-foreground" : "hover:bg-secondary")
                }
              >
                <Icon size={17} aria-hidden="true" />
                {t}
              </button>
            ))}
          </nav>
          <div className="mt-4 border-t pt-4">
            <Label label="Simulated staff role">
              <select
                className={field}
                value={role}
                onChange={(e) => {
                  setRole(e.target.value as StaffRole);
                  setMessage("");
                  go(
                    e.target.value === "finance" ||
                      (e.target.value === "admin" && tab === "Finance & settlements")
                      ? "Finance & settlements"
                      : "Staff & audit",
                  );
                }}
              >
                {[
                  "admin",
                  "supplier-review",
                  "operations",
                  "warehouse",
                  "finance",
                  "content",
                  "supplier",
                ].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </Label>
            <p className="mt-2 text-xs text-muted-foreground">
              Tests command permissions only; not authentication.
            </p>
          </div>
        </aside>
        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-3xl">{tab}</h2>
            {["Suppliers", "Products", "Pricing"].includes(tab) && (
              <label className="flex items-center gap-2">
                <Search size={18} />
                <input
                  aria-label="Search records"
                  className={field}
                  placeholder="Search demo records"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
            )}
          </div>
          {message && (
            <p
              role={error ? "alert" : "status"}
              className={
                "rounded border p-3 text-sm " +
                (error ? "bg-red-50 text-red-900" : "bg-emerald-50 text-emerald-900")
              }
            >
              {message}
            </p>
          )}
          {!allowed && tab !== "Staff & audit" ? (
            <Panel title="Restricted workspace">
              This demonstration role cannot view the Super Admin records. Select admin to review
              synthetic commercial data.
            </Panel>
          ) : (
            <>
              {tab === "Overview" && (
                <>
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                    {[
                      ["Suppliers", data.suppliers.length, "Suppliers"],
                      [
                        "Awaiting verification",
                        data.suppliers.filter((s) => s.status === "pending").length,
                        "Suppliers",
                      ],
                      [
                        "Product reviews",
                        data.submissions.filter((p) => p.status === "review").length,
                        "Products",
                      ],
                      [
                        "Demo published",
                        data.submissions.filter((p) => p.status === "published").length,
                        "Products",
                      ],
                      [
                        "Media awaiting review",
                        data.submissions.reduce(
                          (n, p) => n + (p.media?.filter((a) => a.status === "review").length ?? 0),
                          0,
                        ),
                        "Products",
                      ],
                      [
                        "Active imports",
                        data.operations.shipments.filter((s) => s.status !== "closed").length,
                        "Imports",
                      ],
                      [
                        "Units in inspection",
                        data.operations.lots.reduce((n, l) => n + l.balances.inspection, 0),
                        "Inventory",
                      ],
                      [
                        "Low-stock lots",
                        data.operations.lots.filter((l) => l.balances.available <= 2).length,
                        "Inventory",
                      ],
                      [
                        "Draft prices",
                        data.operations.prices.filter((p) => p.status === "draft").length,
                        "Pricing",
                      ],
                      [
                        "Retail demo orders",
                        retail?.state.orders.filter((o) => !o.trade).length ?? 0,
                        "Orders",
                      ],
                      [
                        "Trade demo orders",
                        retail?.state.orders.filter((o) => o.trade).length ?? 0,
                        "Wholesale",
                      ],
                      [
                        "Trade buyer approvals",
                        retail?.state.trade.buyers.filter((b) => b.status === "pending").length ??
                          0,
                        "Wholesale",
                      ],
                      [
                        "Awaiting confirmation",
                        retail?.state.orders.filter((o) => !o.trade && o.status === "pending")
                          .length ?? 0,
                        "Orders",
                      ],
                    ].map(([label, n, t]) => (
                      <button
                        key={label}
                        onClick={() => go(t as Tab)}
                        className="rounded-lg border bg-card p-4 text-left hover:bg-secondary"
                      >
                        <span className="text-sm text-muted-foreground">{label}</span>
                        <span className="mt-2 block text-3xl font-semibold">{n}</span>
                      </button>
                    ))}
                  </div>
                  <Panel title="Review queue">
                    <div className="space-y-3">
                      {data.suppliers
                        .filter((s) => s.status === "pending")
                        .map((s) => (
                          <button
                            key={s.id}
                            className="w-full flex justify-between gap-2 rounded border p-3 text-left"
                            onClick={() => {
                              go("Suppliers");
                              setSelected(s.id);
                            }}
                          >
                            {s.brand}
                            <Status value="pending" />
                          </button>
                        ))}
                      {data.submissions
                        .filter((p) => p.status === "review")
                        .map((p) => (
                          <button
                            key={p.id}
                            className="w-full flex justify-between gap-2 rounded border p-3 text-left"
                            onClick={() => {
                              go("Products");
                              setSelected(p.id);
                            }}
                          >
                            {p.name}
                            <Status value="review" />
                          </button>
                        ))}
                    </div>
                  </Panel>
                  <Panel title="Commercial readiness">
                    <p className="flex gap-2 items-center text-sm">
                      <Activity size={18} /> Database security verification pending. No actual
                      inventory, revenue, or settlement records.
                    </p>
                  </Panel>
                </>
              )}
              {tab === "Suppliers" && (
                <>
                  <Panel title="Supplier directory">
                    <div className="space-y-3">
                      {filtered.suppliers.map((s) => (
                        <button
                          className="w-full rounded border p-3 text-left flex flex-wrap justify-between gap-2 hover:bg-secondary"
                          key={s.id}
                          onClick={() => setSelected(s.id)}
                        >
                          <span>
                            <strong>{s.brand}</strong>
                            <small className="block text-muted-foreground">
                              {s.id} · {s.name}
                            </small>
                          </span>
                          <Status value={s.status} />
                        </button>
                      ))}
                    </div>
                  </Panel>
                  {s && (
                    <Panel title={s.brand}>
                      <SupplierAdminExtras supplierId={s.id} role={role} />
                      <dl className="grid gap-3 sm:grid-cols-2 text-sm">
                        {Object.entries({
                          ID: s.id,
                          Contact: s.name,
                          Email: s.email,
                          Telephone: s.phone,
                          District: s.district,
                          Language: s.locale,
                          Verification: s.status,
                        }).map(([k, v]) => (
                          <div key={k}>
                            <dt className="text-muted-foreground">{k}</dt>
                            <dd className="break-all">{v}</dd>
                          </div>
                        ))}
                      </dl>
                      <div className="mt-5 grid gap-4 md:grid-cols-2">
                        <div>
                          <h4 className="font-semibold text-sm mb-2">
                            Submitted products & supplier rates
                          </h4>
                          {data.submissions
                            .filter((p) => p.supplierId === s.id)
                            .map((p) => (
                              <button
                                key={p.id}
                                className="mb-2 w-full rounded border p-3 text-left text-sm"
                                onClick={() => {
                                  go("Products");
                                  setSelected(p.id);
                                }}
                              >
                                <strong>{p.name}</strong>
                                <p>
                                  {p.id} · {p.status}
                                </p>
                                <p className="text-muted-foreground">
                                  Minimum: {money(p.minimum)} · Agreed: {money(p.agreed)}
                                </p>
                              </button>
                            ))}
                          {!data.submissions.some((p) => p.supplierId === s.id) && (
                            <p className="text-sm text-muted-foreground">No submissions</p>
                          )}
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm mb-2">Agreement history</h4>
                          {data.agreements
                            .filter((a) => a.supplierId === s.id)
                            .map((a) => (
                              <div key={a.id} className="mb-2 rounded border p-3 text-sm">
                                <strong>
                                  {a.id} · v{a.version}
                                </strong>
                                <p>
                                  {a.terms} · {a.effectiveDate}
                                </p>
                                <Status value={a.status} />
                              </div>
                            ))}
                          {!data.agreements.some((a) => a.supplierId === s.id) && (
                            <p className="text-sm text-muted-foreground">No agreements</p>
                          )}
                          <button className={btn} onClick={() => go("Agreements")}>
                            Open agreements
                          </button>
                        </div>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {(["approved", "rejected", "suspended"] as const).map((status) => (
                          <button
                            key={status}
                            className={btn}
                            disabled={s.status === status}
                            onClick={() => run({ type: "verify", id: s.id, status })}
                          >
                            {status === "approved"
                              ? "Approve demo supplier"
                              : status === "rejected"
                                ? "Reject"
                                : "Suspend"}
                          </button>
                        ))}
                      </div>
                    </Panel>
                  )}
                  <Panel title="Register synthetic supplier">
                    <form
                      className="grid sm:grid-cols-2 gap-3"
                      onSubmit={(e) => {
                        const f = formData(e);
                        run({
                          type: "register",
                          supplier: {
                            name: str(f, "name"),
                            brand: str(f, "brand"),
                            email: str(f, "email"),
                            phone: str(f, "phone"),
                            district: str(f, "district"),
                            locale: str(f, "locale") as "en" | "si" | "ta",
                          },
                        });
                      }}
                    >
                      {["name", "brand", "email", "phone", "district"].map((k) => (
                        <Label key={k} label={k === "email" ? "Demo email (@example.invalid)" : k}>
                          <input
                            required
                            className={field}
                            name={k}
                            placeholder={
                              k === "email" ? "sample@example.invalid" : "Synthetic " + k
                            }
                          />
                        </Label>
                      ))}
                      <Label label="Language">
                        <select name="locale" className={field}>
                          <option value="en">English</option>
                          <option value="si">සිංහල</option>
                          <option value="ta">தமிழ்</option>
                        </select>
                      </Label>
                      <button className={primary}>Register demo supplier</button>
                    </form>
                  </Panel>
                </>
              )}
              {tab === "Agreements" && (
                <>
                  <Panel title="Agreement history">
                    <div className="space-y-3">
                      {data.agreements.map((a) => (
                        <div
                          key={a.id}
                          className="flex flex-wrap justify-between gap-3 border rounded p-3"
                        >
                          <div>
                            <strong>
                              {a.id} · version {a.version}
                            </strong>
                            <p className="text-sm">
                              {a.supplierId} · {a.terms} · {a.effectiveDate}
                            </p>
                          </div>
                          <Status value={a.status} />
                          {a.status === "draft" && (
                            <button
                              className={btn}
                              onClick={() => run({ type: "approveAgreement", id: a.id })}
                            >
                              Approve demo agreement
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </Panel>
                  <Panel title="Create agreement version">
                    <form
                      className="grid gap-3 sm:grid-cols-2"
                      onSubmit={(e) => {
                        const f = formData(e);
                        run({
                          type: "agreement",
                          id: str(f, "supplier"),
                          terms: str(f, "terms") as "consignment" | "purchase",
                          effectiveDate: str(f, "date"),
                        });
                      }}
                    >
                      <Label label="Supplier">
                        <select required name="supplier" className={field}>
                          {data.suppliers
                            .filter((s) => s.status === "approved")
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.brand}
                              </option>
                            ))}
                        </select>
                      </Label>
                      <Label label="Terms">
                        <select name="terms" className={field}>
                          <option value="consignment">Consignment</option>
                          <option value="purchase">Outright purchase</option>
                        </select>
                      </Label>
                      <Label label="Effective date">
                        <input required type="date" className={field} name="date" />
                      </Label>
                      <button className={primary}>Create draft version</button>
                    </form>
                    <p className="mt-3 text-xs text-muted-foreground">
                      No legal agreement or signature is created.
                    </p>
                  </Panel>
                </>
              )}
              {tab === "Products" && (
                <>
                  <Panel title="Submission queue">
                    {retail && (
                      <div className="mb-4 rounded-md border bg-secondary/30 p-3 space-y-2">
                        <p className="text-sm">
                          Try a supplied product with test images, received demo stock and approved
                          prices. Approve a main photograph, then publish it and view the
                          storefront.
                        </p>
                        <button
                          className={btn}
                          onClick={() => {
                            try {
                              retail.update((current) => {
                                const next = loadMediaReviewExample(
                                  current,
                                  new Date().toISOString(),
                                );
                                setSelected(next.workspace.submissions.at(-1)!.id);
                                return next;
                              });
                              setMessage("Synthetic media review example is ready.");
                              setError(false);
                            } catch (e) {
                              setMessage((e as Error).message);
                              setError(true);
                            }
                          }}
                        >
                          Load media review example
                        </button>
                      </div>
                    )}
                    <div className="space-y-3">
                      {filtered.products.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => setSelected(p.id)}
                          className="w-full flex flex-wrap justify-between gap-3 rounded border p-3 text-left hover:bg-secondary"
                        >
                          <span>
                            <strong>{p.name}</strong>
                            <small className="block text-muted-foreground">
                              {p.id} · {p.supplierId}
                              {p.media
                                ? " · " +
                                  p.media.filter((a) => a.status === "review").length +
                                  " media awaiting review"
                                : ""}
                            </small>
                          </span>
                          <Status value={p.status} />
                        </button>
                      ))}
                    </div>
                  </Panel>
                  {p && (
                    <Panel title={p.name}>
                      <SupplierAdminExtras supplierId={p.supplierId} productId={p.id} role={role} />
                      {retail && (
                        <ProductMediaPanel
                          key={p.id}
                          product={p}
                          role={role}
                          supplierId={p.supplierId}
                        />
                      )}
                      <p className="text-sm">
                        {p.id} · {p.collection} · {p.quantity} proposed units ·{" "}
                        <Status value={p.status} />
                      </p>
                      <div className="grid gap-3 my-4 sm:grid-cols-2 xl:grid-cols-4">
                        {[
                          ["Minimum supplier price", p.minimum],
                          ["Agreed supplier price", p.agreed],
                          ["Retail (internal)", p.retail],
                          ["Wholesale (internal)", p.wholesale],
                        ].map(([k, m]) => (
                          <div key={String(k)} className="bg-secondary/50 p-3 rounded">
                            <p className="text-xs text-muted-foreground">{String(k)}</p>
                            <strong>{money(m as Submission["minimum"] | undefined)}</strong>
                          </div>
                        ))}
                      </div>
                      <p className="text-sm">
                        Demo media consent: {p.consent ? "Recorded" : "Missing"}
                      </p>
                      {p.status === "review" && (
                        <div className="mt-3 flex gap-2">
                          <button
                            className={primary}
                            onClick={() => run({ type: "review", id: p.id, decision: "approved" })}
                          >
                            Approve product
                          </button>
                          <button
                            className={btn}
                            onClick={() => run({ type: "review", id: p.id, decision: "rejected" })}
                          >
                            Reject product
                          </button>
                        </div>
                      )}
                      {p.status === "published" && p.media && (
                        <button
                          className={btn}
                          onClick={() => run({ type: "unpublish", id: p.id })}
                        >
                          Withdraw from demo storefront
                        </button>
                      )}
                      {p.status === "approved" && (
                        <div className="space-y-4 mt-4">
                          {!p.agreed && (
                            <form
                              className="flex flex-wrap gap-2 items-end"
                              onSubmit={(e) => {
                                const f = formData(e);
                                run({
                                  type: "supplierPrice",
                                  id: p.id,
                                  amount: {
                                    currency: p.minimum.currency,
                                    minor: minor(f, "amount"),
                                  },
                                });
                              }}
                            >
                              <Label label={"Agreed supplier rate (" + p.minimum.currency + ")"}>
                                <input
                                  name="amount"
                                  required
                                  inputMode="decimal"
                                  className={field}
                                />
                              </Label>
                              <button className={btn}>Approve rate</button>
                            </form>
                          )}
                          <p className="text-sm">
                            Prepare and approve landed-cost-linked retail and wholesale prices in
                            Pricing.
                          </p>
                          <button
                            className={primary}
                            onClick={() => run({ type: "publish", id: p.id })}
                          >
                            Simulate publication
                          </button>
                          <p className="text-xs text-muted-foreground">
                            Simulated publication requires available stock, the latest final cost
                            and approved channel prices. Media submissions also require approved
                            main photography. Published media submissions appear in the demo
                            storefront in this session.
                          </p>
                        </div>
                      )}
                    </Panel>
                  )}
                  {tab === "Products" && (
                    <Panel title="Create product & media on behalf of supplier">
                      {retail ? (
                        <ProductMediaForm role={role} />
                      ) : (
                        <form
                          className="grid gap-3 sm:grid-cols-2"
                          onSubmit={(e) => {
                            const f = formData(e);
                            run({
                              type: "submit",
                              product: {
                                supplierId: str(f, "supplier"),
                                name: str(f, "name"),
                                collection: str(f, "collection"),
                                quantity: Number(str(f, "quantity")),
                                minimum: {
                                  currency: str(f, "currency") as Submission["minimum"]["currency"],
                                  minor: minor(f, "minimum"),
                                },
                                consent: f.has("consent"),
                              },
                            });
                          }}
                        >
                          <Label label="Supplier">
                            <select className={field} name="supplier">
                              {data.suppliers
                                .filter((s) => ["pending", "approved"].includes(s.status))
                                .map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.brand}
                                  </option>
                                ))}
                            </select>
                          </Label>
                          <Label label="Product name">
                            <input required className={field} name="name" />
                          </Label>
                          <Label label="Collection">
                            <select className={field} name="collection">
                              {data.collections.map((c) => (
                                <option value={c.id} key={c.id}>
                                  {c.title}
                                </option>
                              ))}
                            </select>
                          </Label>
                          <Label label="Proposed quantity">
                            <input
                              required
                              className={field}
                              type="number"
                              min="1"
                              step="1"
                              name="quantity"
                            />
                          </Label>
                          <Label label="Supplier currency">
                            <select name="currency" className={field}>
                              {["LKR", "GBP", "USD", "EUR"].map((c) => (
                                <option key={c}>{c}</option>
                              ))}
                            </select>
                          </Label>
                          <Label label="Supplier minimum">
                            <input required className={field} inputMode="decimal" name="minimum" />
                          </Label>
                          <label className="flex gap-2 items-center text-sm">
                            <input type="checkbox" name="consent" /> Synthetic media consent
                          </label>
                          <button className={primary}>Submit for review</button>
                        </form>
                      )}
                    </Panel>
                  )}
                </>
              )}
              {tab === "Collections" && (
                <Panel title="Collection records">
                  {data.collections.map((c) => (
                    <details key={c.id} className="border rounded p-3 mb-3">
                      <summary className="cursor-pointer font-medium">
                        {c.title} · {c.status}
                      </summary>
                      <form
                        className="grid gap-3 mt-3 sm:grid-cols-2"
                        onSubmit={(e) => {
                          const f = formData(e);
                          run({
                            type: "collection",
                            record: {
                              ...c,
                              title: str(f, "title"),
                              description: str(f, "description"),
                              order: Number(str(f, "order")),
                              status: str(f, "status") as typeof c.status,
                              translations: {
                                en: str(f, "title"),
                                si: str(f, "si"),
                                ta: str(f, "ta"),
                              },
                            },
                          });
                        }}
                      >
                        <Label label="English title">
                          <input required name="title" defaultValue={c.title} className={field} />
                        </Label>
                        <Label label="Description">
                          <textarea
                            required
                            name="description"
                            defaultValue={c.description}
                            className={field}
                          />
                        </Label>
                        <Label label="Sinhala title">
                          <input name="si" defaultValue={c.translations.si} className={field} />
                        </Label>
                        <Label label="Tamil title">
                          <input name="ta" defaultValue={c.translations.ta} className={field} />
                        </Label>
                        <Label label="Order">
                          <input
                            required
                            name="order"
                            type="number"
                            min="0"
                            defaultValue={c.order}
                            className={field}
                          />
                        </Label>
                        <Label label="Status">
                          <select name="status" defaultValue={c.status} className={field}>
                            {["draft", "published", "upcoming", "archived"].map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                          </select>
                        </Label>
                        <button className={primary}>Save demo collection</button>
                      </form>
                    </details>
                  ))}
                </Panel>
              )}
              {tab === "Website pages" && <WebsitePages />}
              {tab === "Content & media" && (
                <Panel title="Moderation workspace">
                  {data.content.map((c) => (
                    <form
                      key={c.id}
                      className="border rounded p-3 mb-3 grid gap-3"
                      onSubmit={(e) => {
                        const f = formData(e);
                        run({
                          type: "content",
                          record: {
                            ...c,
                            title: str(f, "title"),
                            note: str(f, "note"),
                            status: str(f, "status") as typeof c.status,
                          },
                        });
                      }}
                    >
                      <p className="text-xs uppercase text-muted-foreground">
                        {c.type} · {c.id}
                      </p>
                      <Label label="Title">
                        <input required name="title" defaultValue={c.title} className={field} />
                      </Label>
                      <Label label="Moderation note">
                        <textarea required name="note" defaultValue={c.note} className={field} />
                      </Label>
                      <Label label="Status">
                        <select name="status" defaultValue={c.status} className={field}>
                          <option value="draft">Draft</option>
                          <option value="review">Review</option>
                        </select>
                      </Label>
                      <button className={btn}>Save demo revision</button>
                    </form>
                  ))}
                  <p className="text-sm text-muted-foreground">
                    Uploads, private file storage and live content publishing remain disabled.
                  </p>
                </Panel>
              )}
              {tab === "Imports" && (
                <ImportsWorkspace
                  data={data}
                  run={(command) => run({ type: "operation", command })}
                  loadExample={() => {
                    try {
                      setData(loadImportExample(data, new Date().toISOString()));
                      setError(false);
                      setMessage("Synthetic import scenario loaded and audited.");
                    } catch (e) {
                      setError(true);
                      setMessage(e instanceof Error ? e.message : "Example failed");
                    }
                  }}
                />
              )}
              {tab === "Landed costs" && (
                <CostWorkspace data={data} run={(command) => run({ type: "operation", command })} />
              )}
              {tab === "Pricing" && (
                <PricingWorkspace
                  data={data}
                  run={(command) => run({ type: "operation", command })}
                />
              )}
              {tab === "Inventory" && (
                <InventoryWorkspace
                  data={data}
                  run={(command) => run({ type: "operation", command })}
                />
              )}
              {(tab === "Customers" || tab === "Orders") && <RetailAdmin tab={tab} role={role} />}
              {tab === "Wholesale" && <TradeAdmin role={role} />}
              {tab === "Finance & settlements" && <FinanceWorkspace role={role} />}
            </>
          )}
          {tab === "Staff & audit" && (
            <>
              <Panel title="Staff permissions">
                <p className="text-sm mb-3">
                  Simulated roles are not accounts. Production role assignment, MFA and server-side
                  authorisation remain disabled.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    ["Admin", "Approval, publication, pricing and audit"],
                    ["Supplier review", "Submission preparation only"],
                    ["Operations / warehouse", "Future dispatch and stock scopes"],
                    ["Finance", "Prepare and record independently approved demo entries"],
                    ["Content", "Future moderation scope"],
                    ["Supplier", "Own-record projection only"],
                  ].map(([r, d]) => (
                    <div className="border rounded p-3" key={r}>
                      <strong>{r}</strong>
                      <p className="text-sm text-muted-foreground">{d}</p>
                    </div>
                  ))}
                </div>
              </Panel>
              {allowed && (
                <Panel title="Administrative audit history">
                  {data.audit.length === 0 ? (
                    <p className="text-muted-foreground text-sm">No changes yet.</p>
                  ) : (
                    <ol className="space-y-2">
                      {[...data.audit].reverse().map((a) => (
                        <li key={a.id} className="border rounded p-3 text-sm">
                          <strong>
                            {a.action} · {a.target}
                          </strong>
                          <p className="text-muted-foreground">
                            {a.actor} · {a.at}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                </Panel>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
