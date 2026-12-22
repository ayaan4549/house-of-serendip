import { sessionProduct } from "@/modules/media/catalogue";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { getProduct, PRODUCTS } from "@/data/products";
import { COLLECTIONS } from "@/modules/catalogue/collections";
import { useOptionalRetail, useRetail } from "@/modules/commerce/RetailProvider";
import {
  manageOrder,
  type RetailOrder,
  type RetailState,
  type OrderAction,
} from "@/modules/commerce/retail";
import type { StaffRole } from "@/modules/admin/model";
import {
  countries,
  countryNames,
  businessTypes,
  registerTrade,
  reviewTrade,
  setTradeTerms,
  countryPolicy,
  configureCountry,
  loadTradeCatalogue,
  requestQuote,
  approveQuote,
  rejectQuote,
  acceptQuote,
  allocateQuote,
  closeBackorder,
  tradeProjection,
  requestTradeReturn,
  tradeOutstanding,
  buyerBalance,
  previewQuote,
  quoteTotals,
  adminPriceList,
  configureProductRule,
  type Country,
  type Buyer,
} from "./trade";
const now = () => new Date().toISOString();
const panel = "min-w-0 rounded-xl border bg-card p-4 sm:p-6 space-y-4";
const field = "min-h-11 w-full rounded-md border bg-background px-3 py-2 text-sm";
const btn =
  "min-h-11 rounded-md border px-3 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-40";
const primary = btn + " bg-primary text-primary-foreground hover:bg-primary/90";
const price = (minor: number, currency = "GBP") =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(minor / 100);
const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const value = (f: FormData, k: string) => Number(f.get(k));
const cash = (f: FormData, k: string) =>
  /^\d{1,7}(\.\d{1,2})?$/.test(str(f, k)) ? Math.round(Number(str(f, k)) * 100) : NaN;
function Label({ name, children }: { name: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      {name}
      {children}
    </label>
  );
}
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={panel}>
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
function Status({ message }: { message: string }) {
  return message ? (
    <p role="status" className="rounded border bg-secondary/80 p-3 text-sm">
      {message}
    </p>
  ) : null;
}
function Warning() {
  return (
    <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <strong>Demonstration only.</strong> No real trade account, contract, credit, tax calculation,
      shipment or payment. Do not enter genuine company, VAT, address, banking or contact
      information. Records reset on refresh; public simulated roles are not authentication.
    </p>
  );
}
function Total({ label, amount, currency }: { label: string; amount: number; currency: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span>{label}</span>
      <strong>{price(amount, currency)}</strong>
    </div>
  );
}
function TradeDocument({
  title,
  reference,
  children,
}: {
  title: string;
  reference: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  return (
    <section ref={ref} className="border rounded-lg p-4 bg-background space-y-2">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">
        House of Serendip · Demonstration document
      </p>
      <h3 className="text-xl">
        {title} · {reference}
      </h3>
      {children}
      <p className="text-xs text-muted-foreground">
        Not a tax invoice, binding quotation, credit agreement or proof of payment.
      </p>
      <button
        className={btn + " print:hidden"}
        onClick={() => {
          const el = ref.current;
          if (!el) return;
          el.classList.add("trade-print-active");
          try {
            window.print();
          } finally {
            el.classList.remove("trade-print-active");
          }
        }}
      >
        Print demonstration document
      </button>
    </section>
  );
}
export function TradePublic() {
  return (
    <main>
      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto max-w-6xl grid md:grid-cols-2 gap-8 px-5 py-12 md:py-20 items-center">
          <div className="space-y-5">
            <p className="uppercase tracking-[.19em] font-medium text-sm">Wholesale & trade</p>
            <h1 className="text-4xl md:text-6xl leading-tight">
              Craft with a story.
              <br />
              Supply with purpose.
            </h1>
            <p className="max-w-lg text-lg opacity-90">
              Bring Sri Lanka's handmade heritage to your shop, gallery, hotel or design project. A
              centrally managed trade programme with planned Glasgow fulfilment, and a vision for
              Europe.
            </p>
            <a
              href="#trade-portal"
              className="inline-flex rounded-md bg-background text-foreground px-6 py-3 font-semibold"
            >
              Explore the demo trade portal
            </a>
            <p className="text-sm opacity-80">
              Showcase only — trade applications and orders are simulated.
            </p>
          </div>
          <img
            className="aspect-[4/3] w-full object-cover rounded-xl"
            src={getProduct("batik-elephant-parade-wall-hanging")!.image}
            alt="Illustrative Sri Lankan batik elephant wall hanging"
          />
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-10 space-y-6">
        <div className="grid sm:grid-cols-3 gap-5">
          {[
            [
              "Artisan-led provenance",
              "We aim to support makers of every culture and community across Sri Lanka, with consent-based stories and agreed supplier rates.",
            ],
            [
              "Glasgow distribution",
              "A central import, stock and fulfilment model, planned for bulk UK deliveries and future European trade.",
            ],
            [
              "Built for trade",
              "Approved trade accounts, pack sizes, quantity tiers and quotation-led purchasing. Actual supply, tariffs and delivery terms require review.",
            ],
          ].map(([title, copy]) => (
            <section key={title} className="rounded-xl border p-5 bg-card">
              <h2 className="text-xl mb-2">{title}</h2>
              <p className="text-muted-foreground">{copy}</p>
            </section>
          ))}
        </div>
        <h2 className="text-3xl">Explore our seven collections</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {COLLECTIONS.map((c) => (
            <Link
              key={c.id}
              to="/collections/$slug"
              params={{ slug: c.slug }}
              search={{ q: "", sort: "featured" }}
              className="rounded-lg border overflow-hidden bg-card hover:shadow-sm"
            >
              {"image" in c && c.image ? (
                <img
                  className="aspect-square w-full object-cover"
                  src={c.image}
                  alt={c.translations.en.title}
                />
              ) : (
                <div className="aspect-square bg-secondary flex items-center justify-center text-center text-muted-foreground p-2">
                  Coming soon
                </div>
              )}
              <div className="p-3">
                <p className="font-semibold text-sm">{c.translations.en.title}</p>
                <p className="text-xs text-muted-foreground">
                  {"image" in c ? "Illustrative" : "Upcoming"}
                </p>
              </div>
            </Link>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          UK first, with planned Ireland, Germany, France, Netherlands, Italy and Spain trade.
          European tax, customs, shipping and currency rules are unverified; no real cross-border
          trading is enabled.{" "}
          <Link to="/artisans" className="underline">
            Discover our artisan approach.
          </Link>
        </p>
      </section>
      <div id="trade-portal" className="bg-secondary/40 py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <TradeBuyer />
        </div>
      </div>
    </main>
  );
}
function TradeBuyer() {
  const { state, update } = useRetail();
  const [chosen, setChosen] = useState(""),
    [message, setMessage] = useState(""),
    [tab, setTab] = useState("Catalogue"),
    [items, setItems] = useState<Record<string, number>>({});
  const id = state.trade.buyers.some((b) => b.id === chosen)
    ? chosen
    : (state.trade.buyers[0]?.id ?? "");
  const view = id ? tradeProjection(state, id) : undefined,
    approved = view?.profile.status === "approved" && view.profile.verified;
  const currency = view ? countryPolicy(state, view.profile.country).currency : "GBP";
  function run(fn: (s: RetailState) => RetailState) {
    try {
      update(fn);
      setMessage("Demonstration updated.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run((s) => {
      const n = registerTrade(
        s,
        str(f, "type") as Buyer["type"],
        str(f, "country") as Country,
        f.has("vat"),
        now(),
      );
      setChosen(n.trade.buyers.at(-1)!.id);
      setItems({});
      return n;
    });
  }
  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <h2 className="text-3xl">Trade buyer portal</h2>
        <Link to="/admin" className={btn}>
          Review in demo Super Admin
        </Link>
      </div>
      <Warning />
      <Status message={message} />
      <div className="grid gap-5 md:grid-cols-2">
        <Panel title="Apply for a demonstration account">
          <p className="text-sm text-muted-foreground">
            Choose a business type and destination. We create fictional company, registration, email
            and address details automatically.
          </p>
          <form onSubmit={register} className="space-y-3">
            <Label name="Business type">
              <select name="type" className={field}>
                {businessTypes.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Label>
            <Label name="Destination country">
              <select name="country" className={field}>
                {countries.map((c) => (
                  <option value={c} key={c}>
                    {countryNames[c]}
                  </option>
                ))}
              </select>
            </Label>
            <label className="flex items-center gap-2 text-sm">
              <input name="vat" type="checkbox" /> Synthetic VAT registration placeholder
            </label>
            <button className={primary}>Create demo trade application</button>
          </form>
        </Panel>
        <Panel title="Your demo account">
          {view ? (
            <>
              <Label name="Choose demo trade buyer">
                <select
                  value={id}
                  className={field}
                  onChange={(e) => {
                    setChosen(e.target.value);
                    setItems({});
                    setMessage("");
                    setTab("Catalogue");
                  }}
                >
                  {state.trade.buyers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.id} · {b.business}
                    </option>
                  ))}
                </select>
              </Label>
              <p className="font-semibold">
                {view.profile.business} · {view.profile.status}
              </p>
              <p className="text-sm">
                {view.profile.type} · {countryNames[view.profile.country]}
              </p>
              <p className="text-sm break-words">
                {view.profile.registration} · {view.profile.vatReference}
                <br />
                {view.profile.address}
                <br />
                {view.profile.email}
              </p>
              {approved ? (
                <p className="text-sm">
                  Verified demo · {currency} ·{" "}
                  {view.profile.terms
                    ? view.profile.terms + " day simulated terms"
                    : "No credit terms"}{" "}
                  · {view.profile.discountBps / 100}% account discount
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Prices, quotations and orders are locked until administrator verification and
                  approval. Use the same-session Super Admin link.
                </p>
              )}
            </>
          ) : (
            <p>No demonstration application yet. Create one to continue.</p>
          )}
        </Panel>
      </div>
      {approved && view && (
        <>
          <nav aria-label="Trade buyer sections" className="flex flex-wrap gap-2">
            {["Catalogue", "Quotations", "Purchasing history"].map((t) => (
              <button
                key={t}
                className={t === tab ? primary : btn}
                aria-pressed={t === tab}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </nav>
          {tab === "Catalogue" && (
            <Panel title="Approved trade price list">
              <p className="text-sm">
                Net prices in {currency}. Minimum merchandise order:{" "}
                {price(countryPolicy(state, view.profile.country).minimumMinor, currency)}. Pack
                quantities, minimums and volume tiers apply where available; originals are
                one-of-one. Requested quantities beyond stock become unallocated backorders, not
                additional stock.
              </p>
              <button
                className={primary}
                onClick={() => run((s) => loadTradeCatalogue(s, id, now()))}
              >
                Load shared demo catalogue
              </button>
              {view.catalogue.length > 0 && (
                <form
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run((s) => {
                      const n = requestQuote(
                        s,
                        id,
                        Object.entries(items)
                          .filter(([, q]) => q > 0)
                          .map(([slug, quantity]) => ({ slug, quantity })),
                        now(),
                      );
                      setItems({});
                      setTab("Quotations");
                      return n;
                    });
                  }}
                >
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {view.catalogue.map((p) => (
                      <article key={p.slug} className="rounded-lg border p-3 space-y-2">
                        <div className="flex gap-3 items-start">
                          <img
                            className="w-20 h-20 rounded object-cover shrink-0"
                            src={sessionProduct(state, p.slug)!.image}
                            alt={p.title}
                          />
                          <div className="min-w-0">
                            <h3 className="font-semibold">{p.title}</h3>
                            <p className="text-sm text-muted-foreground">
                              {p.available} in Glasgow demo stock · pack {p.pack} · minimum{" "}
                              {p.minimum}
                            </p>
                            <p className="font-semibold">{price(p.unitNet, p.currency)} / unit</p>
                            {p.tierUnitNet !== undefined && (
                              <p className="text-xs">
                                {price(p.tierUnitNet, p.currency)} / unit at {p.tierQuantity}+
                              </p>
                            )}
                          </div>
                        </div>
                        <Label name={"Quantity · " + p.title}>
                          <input
                            className={field}
                            type="number"
                            min={0}
                            max={
                              sessionProduct(state, p.slug)?.unique ||
                              sessionProduct(state, p.slug)?.slug.includes("wall-art") ||
                              sessionProduct(state, p.slug)?.slug.includes("wall-hanging")
                                ? 1
                                : 100
                            }
                            step={p.pack}
                            value={items[p.slug] ?? 0}
                            onChange={(e) =>
                              setItems({ ...items, [p.slug]: Number(e.target.value) })
                            }
                          />
                        </Label>
                      </article>
                    ))}
                  </div>
                  <button className={primary}>Request demo quotation</button>
                </form>
              )}
            </Panel>
          )}
          {tab === "Quotations" && (
            <Panel title="My quotations">
              {view.quotes.length === 0 && <p>No quotations requested yet.</p>}
              {view.quotes.map((q) => (
                <TradeDocument key={q.id} title="Quotation" reference={q.id}>
                  <p>
                    {q.status} · {q.po ?? "No PO yet"} · {q.at.slice(0, 10)}
                  </p>
                  {q.lines.length
                    ? q.lines.map((l) => (
                        <p key={l.slug} className="text-sm">
                          {l.title} × {l.quantity} · {price(l.unitNet, q.currency)} net per unit ·{" "}
                          {l.allocated} allocated
                          {q.status === "accepted"
                            ? " · " + (l.quantity - l.allocated) + " awaiting stock"
                            : ""}
                        </p>
                      ))
                    : q.requested.map((l) => (
                        <p key={l.slug}>
                          {sessionProduct(state, l.slug)?.name} × {l.quantity}
                        </p>
                      ))}
                  {q.totals && (
                    <div className="space-y-1">
                      <Total label="Net merchandise" amount={q.totals.net} currency={q.currency!} />
                      <Total
                        label="Illustrative item tax"
                        amount={q.totals.tax}
                        currency={q.currency!}
                      />
                      <Total
                        label="Synthetic delivery (once per quote)"
                        amount={q.totals.shipping}
                        currency={q.currency!}
                      />
                      <Total label="Quote total" amount={q.totals.gross} currency={q.currency!} />
                    </div>
                  )}
                  {q.status === "approved" && (
                    <button
                      className={primary}
                      onClick={() => run((s) => acceptQuote(s, id, q.id, now()))}
                    >
                      Accept synthetic quotation
                    </button>
                  )}
                  {q.status === "accepted" && (
                    <p className="text-sm">
                      Admin allocates available warehouse stock; unallocated lines remain awaiting
                      stock. No goods are actually ordered.
                    </p>
                  )}
                </TradeDocument>
              ))}
            </Panel>
          )}
          {tab === "Purchasing history" && (
            <Panel title="My trade orders">
              <p>
                Simulated unpaid balance: {price(view.balance, currency)}. No payment or actual
                credit obligation.
              </p>
              {view.orders.length === 0 && <p>No allocated trade orders yet.</p>}
              {view.orders.map((o) => (
                <TradeDocument key={o.id} title="Pro forma" reference={o.id}>
                  <p>
                    {o.status} · {o.quoteId} · {o.po} ·{" "}
                    {o.terms ? o.terms + " day illustrative terms" : "No credit terms"}
                  </p>
                  <Total label="Order total" amount={o.gross} currency={o.currency} />
                  <Total label="Demo unpaid balance" amount={o.balance} currency={o.currency} />
                  {o.lines.map((l) => (
                    <div key={l.id} className="border-t pt-2 space-y-1">
                      <p>
                        {l.title} × {l.quantity} · {price(l.gross, o.currency)}
                      </p>
                      <p className="text-sm">
                        Dispatched {l.dispatched} · cancelled {l.cancelled} · returned {l.returned}{" "}
                        · requested {l.requested}
                      </p>
                      <p className="text-sm">
                        Illustrative credit adjustment: {price(l.refunded, o.currency)}
                      </p>
                      {o.status === "delivered" && l.dispatched > l.returned + l.requested && (
                        <button
                          className={btn}
                          onClick={() =>
                            run((s) => requestTradeReturn(s, id, o.id, l.id, 1, now()))
                          }
                        >
                          Request return of one unit · {l.title}
                        </button>
                      )}
                    </div>
                  ))}
                  {o.tracking.map((t) => (
                    <p key={t} className="text-sm break-all">
                      {t}
                    </p>
                  ))}
                </TradeDocument>
              ))}
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
export function TradeAdmin({ role }: { role: StaffRole }) {
  const store = useOptionalRetail(),
    [tab, setTab] = useState("Buyers"),
    [message, setMessage] = useState(""),
    [selected, setSelected] = useState(""),
    [country, setCountry] = useState<Country>("GB");
  if (!store || role !== "admin") return <p>Restricted trade workspace.</p>;
  const { state, update } = store;
  const currencyFor = (b: Buyer) => countryPolicy(state, b.country).currency;
  const b = state.trade.buyers.find((b) => b.id === selected) ?? state.trade.buyers[0];
  const orders = state.orders.filter((o) => o.trade);
  function run(fn: (s: RetailState) => RetailState) {
    try {
      update(fn);
      setMessage("Demonstration change recorded.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  return (
    <div className="space-y-4">
      <Warning />
      <div className="flex flex-wrap gap-2">
        {["Buyers", "Price lists", "Quotes", "Trade orders", "Country settings"].map((t) => (
          <button
            key={t}
            className={t === tab ? primary : btn}
            aria-pressed={t === tab}
            onClick={() => {
              setTab(t);
              setMessage("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ["Trade buyers", state.trade.buyers.length],
          ["Awaiting approval", state.trade.buyers.filter((b) => b.status === "pending").length],
          ["Quote requests", state.trade.quotes.filter((q) => q.status === "requested").length],
          ["Trade orders", orders.length],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg border bg-card p-3">
            <p className="text-sm text-muted-foreground">{k}</p>
            <p className="text-2xl font-semibold">{v}</p>
          </div>
        ))}
      </div>
      <Status message={message} />
      {tab === "Buyers" && (
        <Panel title="Trade buyer approvals and terms">
          <Link to="/wholesale" className={btn + " inline-block"}>
            Open buyer portal
          </Link>
          {!b ? (
            <p>No synthetic applicants. Register in the portal first.</p>
          ) : (
            <>
              <Label name="Trade buyer">
                <select
                  className={field}
                  value={b.id}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {state.trade.buyers.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.id} · {x.business} · {x.status}
                    </option>
                  ))}
                </select>
              </Label>
              <p className="font-semibold">
                {b.business} · {b.type} · {b.status}
              </p>
              <p className="text-sm break-words">
                {b.registration} · {b.vatReference}
                <br />
                {b.email}
                <br />
                {b.address}
              </p>
              <div className="flex flex-wrap gap-2">
                {b.status !== "approved" && (
                  <button
                    className={primary}
                    onClick={() => run((s) => reviewTrade(s, role, b.id, "approved", now()))}
                  >
                    Verify & approve demo buyer
                  </button>
                )}
                {b.status !== "rejected" && (
                  <button
                    className={btn}
                    onClick={() => run((s) => reviewTrade(s, role, b.id, "rejected", now()))}
                  >
                    Reject demo buyer
                  </button>
                )}
                {b.status === "approved" && (
                  <button
                    className={btn}
                    onClick={() => run((s) => reviewTrade(s, role, b.id, "suspended", now()))}
                  >
                    Suspend demo buyer
                  </button>
                )}
              </div>
              {b.status === "approved" && (
                <form
                  key={b.id + "-" + b.version}
                  className="grid gap-3 sm:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    run((s) =>
                      setTradeTerms(
                        s,
                        role,
                        b.id,
                        {
                          terms: value(f, "terms") as 0 | 14 | 30,
                          limit: cash(f, "limit"),
                          discountBps: Math.round(value(f, "discount") * 100),
                        },
                        now(),
                      ),
                    );
                  }}
                >
                  <Label name="Simulated payment terms">
                    <select className={field} name="terms" defaultValue={b.terms}>
                      <option value={0}>No credit</option>
                      <option value={14}>14 days (demo)</option>
                      <option value={30}>30 days (demo)</option>
                    </select>
                  </Label>
                  <Label name={"Illustrative credit limit (" + currencyFor(b) + ")"}>
                    <input
                      className={field}
                      name="limit"
                      defaultValue={(b.limit / 100).toFixed(2)}
                      inputMode="decimal"
                      required
                    />
                  </Label>
                  <Label name="Account discount (%)">
                    <input
                      className={field}
                      type="number"
                      name="discount"
                      min="0"
                      max="20"
                      step=".01"
                      defaultValue={b.discountBps / 100}
                      required
                    />
                  </Label>
                  <div className="self-end">
                    <button className={primary}>Save demo terms & discount</button>
                  </div>
                  <p className="text-sm sm:col-span-2">
                    Version {b.version}; existing quote snapshots are preserved. Allocations need
                    unchanged approved account terms. Synthetic unpaid balance:{" "}
                    {price(buyerBalance(state, b.id), currencyFor(b))}.
                  </p>
                </form>
              )}
            </>
          )}
          <p className="text-sm text-muted-foreground">
            Wholesale base prices are managed in the existing Admin Pricing module, from final
            landed costs. Pack sizes and volume rules are managed in Price lists; account discounts
            are validated against the approved price floor and minimum margin.
          </p>
        </Panel>
      )}
      {tab === "Price lists" && (
        <Panel title="Wholesale price lists & quantity rules">
          <p className="text-sm">
            Approved GBP base rates come from the shared Pricing module. Rules apply prospectively
            to new quotations; accepted quotes retain their approved prices. Discounts that fail the
            cost floor or minimum margin are blocked.
          </p>
          {!adminPriceList(state, role).length && (
            <p>
              No seeded showcase stock. Load shared demo catalogue from an approved buyer account.
            </p>
          )}
          {adminPriceList(state, role).map((p) => (
            <section className="rounded-lg border p-3 space-y-2" key={p.slug}>
              <h3 className="font-semibold">{p.title}</h3>
              <p className="text-sm">
                Approved {p.priceId} · net {price(p.net)} · landed {price(p.cost)} · margin{" "}
                {(p.margin / 100).toFixed(2)}% · {p.available} shared units
              </p>
              {p.unique ? (
                <p className="text-sm">Unique original · pack 1 · maximum 1 · no volume tier</p>
              ) : (
                <form
                  key={p.rule.version}
                  className="grid grid-cols-2 gap-2 md:grid-cols-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    run((s) =>
                      configureProductRule(
                        s,
                        role,
                        p.slug,
                        {
                          pack: value(f, "pack"),
                          minimum: value(f, "minimum"),
                          tierQuantity: value(f, "tier"),
                          tierBps: Math.round(value(f, "discount") * 100),
                        },
                        now(),
                      ),
                    );
                  }}
                >
                  <Label name="Pack size">
                    <input
                      className={field}
                      name="pack"
                      type="number"
                      min="1"
                      max="100"
                      defaultValue={p.rule.pack}
                      required
                    />
                  </Label>
                  <Label name="Minimum units">
                    <input
                      className={field}
                      name="minimum"
                      type="number"
                      min="1"
                      max="100"
                      defaultValue={p.rule.minimum}
                      required
                    />
                  </Label>
                  <Label name="Volume tier units">
                    <input
                      className={field}
                      name="tier"
                      type="number"
                      min="1"
                      max="100"
                      defaultValue={p.rule.tierQuantity}
                      required
                    />
                  </Label>
                  <Label name="Tier discount (%)">
                    <input
                      className={field}
                      name="discount"
                      type="number"
                      min="0"
                      max="20"
                      step=".01"
                      defaultValue={p.rule.tierBps / 100}
                      required
                    />
                  </Label>
                  <button className={btn + " col-span-2"}>
                    Save demo quantity rules · {p.title}
                  </button>
                </form>
              )}
            </section>
          ))}
        </Panel>
      )}
      {tab === "Quotes" && (
        <Panel title="Wholesale quotations and backorders">
          {!state.trade.quotes.length && <p>No requested quotations.</p>}
          {state.trade.quotes.map((q) => {
            let preview = q,
              issue = "";
            try {
              preview = previewQuote(state, role, q.id);
            } catch (e) {
              issue = (e as Error).message;
            }
            const totals = quoteTotals(preview),
              currency = preview.policy?.currency ?? "GBP";
            return (
              <TradeDocument key={q.id} title="Internal quote review" reference={q.id}>
                <p>
                  {q.buyerId} · {q.status} · {q.po ?? "Awaiting synthetic PO"}
                </p>
                {issue ? (
                  <p className="text-sm text-red-700">{issue}</p>
                ) : (
                  preview.lines.map((l) => (
                    <div key={l.slug} className="border-t pt-2">
                      <p>
                        {l.title} × {l.quantity} · {price(l.unitNet, currency)} net/unit
                      </p>
                      <p className="text-sm">
                        Landed unit cost {price(l.costMinor, currency)} · gross margin{" "}
                        {(l.marginBps / 100).toFixed(2)}% · allocated {l.allocated} / {l.quantity}
                      </p>
                    </div>
                  ))
                )}
                {!issue && preview.lines.length > 0 && (
                  <>
                    <Total label="Net merchandise" amount={totals.net} currency={currency} />
                    <Total
                      label="Illustrative landed cost"
                      amount={totals.cost}
                      currency={currency}
                    />
                    <Total
                      label="Illustrative merchandise gross profit"
                      amount={totals.net - totals.cost}
                      currency={currency}
                    />
                    <Total label="Quote total" amount={totals.gross} currency={currency} />
                  </>
                )}
                <div className="flex flex-wrap gap-2">
                  {q.status === "requested" && (
                    <button
                      disabled={!!issue}
                      className={primary}
                      onClick={() => run((s) => approveQuote(s, role, q.id, now()))}
                    >
                      Approve demonstration quote
                    </button>
                  )}
                  {["approved", "requested"].includes(q.status) && (
                    <button
                      className={btn}
                      onClick={() => run((s) => rejectQuote(s, role, q.id, now()))}
                    >
                      Reject quote
                    </button>
                  )}
                  {q.status === "accepted" && (
                    <>
                      <button
                        className={primary}
                        onClick={() => run((s) => allocateQuote(s, role, q.id, now()))}
                      >
                        Allocate available stock / create order
                      </button>
                      <button
                        className={btn}
                        onClick={() => run((s) => closeBackorder(s, role, q.id, now()))}
                      >
                        Close unallocated balance
                      </button>
                      <p className="text-sm w-full">
                        Unallocated backorder:{" "}
                        {q.lines.reduce((n, l) => n + l.quantity - l.allocated, 0)} units. Shared
                        warehouse stock limits each allocation.
                      </p>
                    </>
                  )}
                </div>
              </TradeDocument>
            );
          })}
        </Panel>
      )}
      {tab === "Trade orders" && (
        <Panel title="Trade fulfilment and financial overview">
          {(["GBP", "EUR"] as const).map((c) => {
            const os = orders.filter((o) => o.trade?.currency === c),
              lines = os.flatMap((o) => o.lines);
            const net = lines.reduce(
              (n, l) =>
                n + Math.round(((l.gross - l.tax) * (l.dispatched - l.returned)) / l.quantity),
              0,
            );
            const cost = lines.reduce(
              (n, l) =>
                n + l.costUnits.slice(l.returned, l.dispatched).reduce((total, x) => total + x, 0),
              0,
            );
            return (
              <section key={c} className="rounded border p-3 space-y-1">
                <h3 className="font-semibold">{c} · management illustration</h3>
                <Total
                  label="Dispatched net merchandise (less returns)"
                  amount={net}
                  currency={c}
                />
                <Total label="Illustrative landed cost" amount={cost} currency={c} />
                <Total label="Illustrative gross profit" amount={net - cost} currency={c} />
                <Total
                  label="Unpaid demonstration balance"
                  amount={os.reduce((n, o) => n + tradeOutstanding(o, state), 0)}
                  currency={c}
                />
              </section>
            );
          })}
          {orders.length === 0 && <p>No allocated wholesale orders.</p>}
          {orders.map((o) => (
            <TradeOrderAdmin
              key={o.id}
              order={o}
              state={state}
              act={(a) => run((s) => manageOrder(s, role, o.id, a, now()))}
            />
          ))}
        </Panel>
      )}
      {tab === "Country settings" && (
        <Panel title="Illustrative delivery, tax and currency policy">
          <p className="text-sm">
            All rates are invented demonstration configuration values, not live exchange rates or
            legal tax guidance. European tax defaults to zero because unassessed, not because
            exempt. Customs documentation for European shipments requires independent verification
            (commercial invoice, commodity/origin evidence and destination-specific requirements).
            Delivery is charged once per quote; no duty or carrier calculation.
          </p>
          <Label name="Country policy">
            <select
              className={field}
              value={country}
              onChange={(e) => setCountry(e.target.value as Country)}
            >
              {countries.map((c) => (
                <option key={c} value={c}>
                  {countryNames[c]}
                </option>
              ))}
            </select>
          </Label>
          <form
            key={country + "-" + countryPolicy(state, country).version}
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run((s) =>
                configureCountry(
                  s,
                  role,
                  country,
                  {
                    fxBps: Math.round(value(f, "fx") * 10000),
                    taxBps: Math.round(value(f, "tax") * 100),
                    shippingMinor: cash(f, "shipping"),
                    minimumMinor: cash(f, "minimum"),
                  },
                  now(),
                ),
              );
            }}
          >
            <Label name={"Demo FX (" + countryPolicy(state, country).currency + " per GBP)"}>
              <input
                className={field}
                name="fx"
                type="number"
                min=".5"
                max="3"
                step=".0001"
                defaultValue={countryPolicy(state, country).fxBps / 10000}
                required
              />
            </Label>
            <Label name="Illustrative item tax (%)">
              <input
                className={field}
                name="tax"
                type="number"
                min="0"
                max="30"
                step=".01"
                defaultValue={countryPolicy(state, country).taxBps / 100}
                required
              />
            </Label>
            <Label name="Demo delivery charge">
              <input
                className={field}
                name="shipping"
                inputMode="decimal"
                defaultValue={(countryPolicy(state, country).shippingMinor / 100).toFixed(2)}
                required
              />
            </Label>
            <Label name="Minimum net merchandise order">
              <input
                className={field}
                name="minimum"
                inputMode="decimal"
                defaultValue={(countryPolicy(state, country).minimumMinor / 100).toFixed(2)}
                required
              />
            </Label>
            <button className={primary}>Save illustrative policy</button>
          </form>
        </Panel>
      )}
    </div>
  );
}
function TradeOrderAdmin({
  order: o,
  act,
  state,
}: {
  order: RetailOrder;
  act: (a: OrderAction) => void;
  state: RetailState;
}) {
  const c = o.trade!.currency;
  const [doc, setDoc] = useState("Pro forma");
  return (
    <TradeDocument title={doc} reference={o.id}>
      <p className="text-sm">
        {o.customerId} · {o.trade!.po} · {o.trade!.country} · {o.status}
      </p>
      <p className="text-sm">
        {o.addressId} · {o.trade!.terms} day simulated terms
      </p>
      <Total label="Order value" amount={o.gross} currency={c} />
      <Total
        label="Unpaid demonstration balance"
        amount={tradeOutstanding(o, state)}
        currency={c}
      />
      <div className="flex flex-wrap gap-2">
        {o.status === "pending" && (
          <button className={primary} onClick={() => act({ kind: "confirm" })}>
            Confirm trade order
          </button>
        )}
        {o.status === "confirmed" && (
          <button className={primary} onClick={() => act({ kind: "process" })}>
            Start trade processing
          </button>
        )}
        {o.status === "dispatched" && (
          <button className={primary} onClick={() => act({ kind: "deliver" })}>
            Mark trade delivered
          </button>
        )}
      </div>
      {o.lines.map((l) => (
        <TradeLineAdmin key={l.id} line={l} order={o} act={act} />
      ))}
      <Label name="Trade document">
        <select className={field} value={doc} onChange={(e) => setDoc(e.target.value)}>
          {["Pro forma", "Picking list", "Packing slip", "Credit note"].map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </Label>
      {doc === "Credit note" && (
        <Total
          label="Illustrative total credits"
          amount={o.gross - tradeOutstanding(o)}
          currency={c}
        />
      )}
      <h4 className="font-semibold">Tracking and document history</h4>
      {o.tracking.map((t) => (
        <p className="break-all text-sm" key={t}>
          {t}
        </p>
      ))}
      {o.events.map((e, i) => (
        <p className="text-sm" key={i}>
          {e.at.slice(0, 19)} · {e.summary}
        </p>
      ))}
    </TradeDocument>
  );
}
function TradeLineAdmin({
  line: l,
  order: o,
  act,
}: {
  line: RetailOrder["lines"][number];
  order: RetailOrder;
  act: (a: OrderAction) => void;
}) {
  const [quantity, setQuantity] = useState(1),
    outstanding = l.quantity - l.dispatched - l.cancelled;
  return (
    <div className="border-t pt-3 space-y-2">
      <p className="font-semibold">
        {l.title} × {l.quantity}
      </p>
      <p className="text-sm break-words">
        {l.supplierId} · {l.lotId} · {l.sku} · {l.location} · {l.agreementId}
      </p>
      <p className="text-sm">
        Reserved {outstanding} · dispatched {l.dispatched} · cancelled {l.cancelled} · returned{" "}
        {l.returned} · return requested {l.requested}
      </p>
      <p className="text-sm">
        Agreed supplier rate {price(l.agreed.minor, l.agreed.currency)} · {l.terms} · landed
        cost/unit {price(l.landedUnitMinor ?? 0, o.trade!.currency)}
      </p>
      <p className="text-sm">
        Order line {price(l.gross, o.trade!.currency)} · simulated credited{" "}
        {price(l.refunded, o.trade!.currency)}
      </p>
      <div className="flex flex-wrap gap-2 items-end">
        <Label name={"Units to process · " + l.title}>
          <input
            className={field + " max-w-28"}
            type="number"
            min="1"
            max="100"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
          />
        </Label>
        {o.status === "processing" && outstanding > 0 && (
          <button
            className={primary}
            onClick={() => act({ kind: "dispatch", lineId: l.id, quantity })}
          >
            Dispatch units
          </button>
        )}
        {["pending", "confirmed", "processing"].includes(o.status) && outstanding > 0 && (
          <button className={btn} onClick={() => act({ kind: "cancel", lineId: l.id, quantity })}>
            Cancel units
          </button>
        )}
        {o.status === "delivered" && l.requested > 0 && (
          <button className={btn} onClick={() => act({ kind: "return", lineId: l.id, quantity })}>
            Receive return / demo credit
          </button>
        )}
      </div>
    </div>
  );
}
