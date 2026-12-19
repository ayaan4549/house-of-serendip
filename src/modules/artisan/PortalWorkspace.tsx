import { useState, type ReactNode, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useRetail, useOptionalRetail } from "@/modules/commerce/RetailProvider";
import {
  acceptAgreement,
  crafts,
  loadSupplierSamples,
  portalProjection,
  propose,
  registerApplicant,
  sendMessage,
  type Craft,
  type Applicant,
  type Details,
  type PortalMessage,
} from "./portal";
import { translate, statusText, type CopyKey } from "./portal-copy";
import { artisanLocales, artisanCopy, type ArtisanLocale } from "./locales";
import type { Currency, Money } from "@/modules/commerce/model";
import type { StaffRole } from "@/modules/admin/model";
const btn =
    "min-h-11 rounded-md border px-3 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-40",
  primary = btn + " bg-primary text-primary-foreground hover:bg-primary/90",
  field = "min-h-11 w-full border rounded-md bg-background px-3 py-2",
  panel = "rounded-xl border bg-card p-4 sm:p-6";
const now = () => new Date().toISOString();
const tabs = [
  "overview",
  "profile",
  "products",
  "stock",
  "shipments",
  "finance",
  "messages",
] as const;
const money = (m: Money) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: m.currency }).format(m.minor / 100);
function Label({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={panel + " space-y-3"}>
      <h2 className="font-sans text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
function text(f: FormData, k: string) {
  return String(f.get(k) ?? "");
}
const districts = [
  "Colombo",
  "Kandy",
  "Galle",
  "Jaffna",
  "Batticaloa",
  "Kurunegala",
  "Matara",
  "Other demo district",
];
export function PortalWorkspace({
  lang,
  setLang,
}: {
  lang: ArtisanLocale;
  setLang: (l: ArtisanLocale) => void;
}) {
  const { state, update } = useRetail();
  const [supplierId, setSupplier] = useState("SUP-0001"),
    [tab, setTab] = useState<(typeof tabs)[number]>("overview"),
    [message, setMessage] = useState<CopyKey | null>(null),
    [month, setMonth] = useState("");
  const t = (k: CopyKey) => translate(lang, k),
    status = (k: string) => statusText(lang, k);
  const suppliers = state.workspace.suppliers;
  const current = suppliers.find((s) => s.id === supplierId) ?? suppliers[0];
  let view: ReturnType<typeof portalProjection> | undefined;
  try {
    if (current) view = portalProjection(state, current.id);
  } catch {
    /* denied */
  }
  const id = current?.id ?? "";
  function run(fn: Parameters<typeof update>[0]) {
    try {
      update(fn);
      setMessage("success");
    } catch (e) {
      const code = (e as Error).message;
      setMessage(code === "invalid" || code === "access" || code === "basket" ? code : "error");
    }
  }
  function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run((s) => {
      const n = registerApplicant(
        s,
        {
          type: text(f, "type") as Applicant["type"],
          district: text(f, "district"),
          craft: text(f, "craft") as Craft,
          verification: f.has("verification"),
        },
        lang,
        now(),
      );
      setSupplier(n.workspace.suppliers.at(-1)!.id);
      setTab("profile");
      return n;
    });
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const d = {
      description: text(f, "description"),
      materials: text(f, "materials"),
      colours: text(f, "colours"),
      dimensions: text(f, "dimensions"),
      variation: text(f, "variation"),
      origin: text(f, "origin"),
      story: text(f, "story"),
      edition: text(f, "edition") as Details["edition"],
      photo: f.has("photo"),
      video: f.has("video"),
    };
    const v = text(f, "minimum");
    const minor = /^\d{1,9}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN;
    run((s) =>
      propose(
        s,
        id,
        {
          name: text(f, "name"),
          craft: text(f, "craft") as Craft,
          quantity: Number(f.get("quantity")),
          minimum: { currency: text(f, "currency") as Currency, minor },
          details: d,
        },
        now(),
      ),
    );
  }
  const productName = (pid: string) => view?.products.find((p) => p.id === pid)?.name ?? pid;
  const months = [...new Set(view?.sales.map((s) => s.month) ?? [])].sort().reverse();
  const displayMonth = months.includes(month) ? month : (months[0] ?? now().slice(0, 7));
  function download() {
    if (!view) return;
    const esc = (v: string | number) =>
      '"' +
      String(v)
        .replace(/^[=+@\-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const rows = [
      [t("warning"), id, displayMonth],
      [
        t("products"),
        t("sold"),
        t("returned"),
        t("agreed"),
        t("pendingEarnings"),
        t("confirmedEarnings"),
      ],
      ...view.sales
        .filter((s) => s.month === displayMonth)
        .map((s) => [
          productName(s.productId),
          s.sold,
          s.returned,
          money(s.agreed),
          money(s.pending),
          money(s.confirmed),
        ]),
      [t("noSettlement")],
    ];
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "DEMO-" + id + "-" + displayMonth + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const stock = view?.inventory.reduce((n, l) => n + l.balances.available, 0) ?? 0;
  const sales = view?.sales.reduce((n, l) => n + l.sold - l.returned, 0) ?? 0;
  return (
    <main
      lang={lang}
      className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-8"
      style={{
        fontFamily:
          lang === "en"
            ? undefined
            : lang === "si"
              ? "Noto Sans Sinhala, Iskoola Pota, sans-serif"
              : "Noto Sans Tamil, Latha, sans-serif",
      }}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl sm:text-4xl">{t("title")}</h1>
        <div className="flex flex-wrap gap-1" aria-label={t("language")}>
          {artisanLocales.map((l) => (
            <button
              key={l}
              className={l === lang ? primary : btn}
              lang={l}
              aria-pressed={l === lang}
              onClick={() => {
                setLang(l);
                setMessage(null);
              }}
            >
              {artisanCopy[l].name}
            </button>
          ))}
        </div>
      </header>
      <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
        {t("warning")}
      </p>
      <div className={panel + " grid gap-3 sm:grid-cols-2"}>
        <Label label={t("choose")}>
          <select
            className={field}
            value={id}
            onChange={(e) => {
              setSupplier(e.target.value);
              setMessage(null);
              setTab("overview");
            }}
          >
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} · {s.brand}
              </option>
            ))}
          </select>
        </Label>
        <div className="flex flex-wrap gap-2 self-end">
          <button
            className={primary}
            disabled={state.portal.sampleLoaded}
            onClick={() =>
              run((s) => {
                const n = loadSupplierSamples(s, now());
                setSupplier(
                  n.workspace.submissions.find((p) => p.id === n.catalog["batik-sarong"])!
                    .supplierId,
                );
                setTab("overview");
                return n;
              })
            }
          >
            {t("sample")}
          </button>
          <Link className={btn} to="/admin">
            {t("admin")}
          </Link>
        </div>
      </div>
      <nav className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-7" aria-label={t("title")}>
        {tabs.map((k) => (
          <button
            key={k}
            className={tab === k ? primary : btn}
            aria-current={tab === k ? "page" : undefined}
            onClick={() => {
              setTab(k);
              setMessage(null);
            }}
          >
            {t(k)}
          </button>
        ))}
      </nav>
      {message && (
        <p role="status" className="rounded bg-secondary p-3 text-sm">
          {t(message)}
        </p>
      )}
      {!view && tab !== "profile" ? <p role="alert">{t("access")}</p> : null}
      {tab === "overview" && view && (
        <>
          <h2 className="text-2xl">{t("welcome")}</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              [t("products"), view.products.length],
              [t("stock"), stock],
              [t("sold"), sales],
              [
                t("confirmedEarnings"),
                view.confirmed
                  .filter((m) => m.minor)
                  .map(money)
                  .join(" · ") || "—",
              ],
            ].map(([k, v]) => (
              <div key={k} className={panel}>
                <p className="text-sm text-muted-foreground">{k}</p>
                <p className="mt-2 break-words text-xl font-semibold text-primary">{v}</p>
              </div>
            ))}
          </div>
          <Section title={t("notifications")}>
            <p>
              {t("status")}: {status(view.profile.status)}
            </p>
            {view.inventory
              .filter((l) => l.balances.available <= 2)
              .map((l) => (
                <p key={l.id}>
                  {t("low")}: {productName(l.productId)} · {l.balances.available}
                </p>
              ))}
            {view.sales
              .filter((l) => l.sold > 0)
              .map((l, i) => (
                <p key={i}>
                  {t("newSale")}: {productName(l.productId)} · {l.sold}
                </p>
              ))}
            <p>{t("noSettlement")}</p>
          </Section>
        </>
      )}
      {tab === "profile" && (
        <>
          <Section title={t("register")}>
            <p className="text-sm">{t("identity")}</p>
            <form onSubmit={register} className="grid gap-3 sm:grid-cols-2">
              <Label label={t("type")}>
                <select name="type" className={field}>
                  {(["individual", "family", "company"] as const).map((k) => (
                    <option key={k} value={k}>
                      {t(k)}
                    </option>
                  ))}
                </select>
              </Label>
              <Label label={t("district")}>
                <select name="district" className={field}>
                  {districts.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </Label>
              <Label label={t("craft")}>
                <select name="craft" className={field}>
                  {crafts.map((k) => (
                    <option key={k} value={k}>
                      {t(k)}
                    </option>
                  ))}
                </select>
              </Label>
              <label className="flex gap-2 items-center">
                <input type="checkbox" name="verification" />
                {t("verification")}
              </label>
              <button className={primary}>{t("submitApplication")}</button>
            </form>
          </Section>
          {view ? (
            <>
              <Section title={t("profile")}>
                <p>
                  {view.profile.id} · {view.profile.brand}
                </p>
                <p>
                  {t("name")}: {view.profile.name}
                </p>
                <p className="break-all">
                  {t("contact")}: {view.profile.email} · {view.profile.phone}
                </p>
                <p>
                  {t("district")}: {view.profile.district}
                </p>
                <p>
                  {t("status")}: {status(view.profile.status)}
                </p>
                {view.application && (
                  <p>
                    {t("type")}: {status(view.application.type)} · {t(view.application.craft)} ·{" "}
                    {t("verification")}
                  </p>
                )}
              </Section>
              <Section title={t("agreements")}>
                <p className="text-sm">{t("agreementNote")}</p>
                {view.agreements.length ? (
                  view.agreements.map((a) => (
                    <div className="border-t pt-3" key={a.id}>
                      <p>
                        {a.id} · v{a.version} · {status(a.terms)} · {status(a.status)} ·{" "}
                        {a.effectiveDate}
                      </p>
                      {a.accepted ? (
                        <p>
                          {t("accepted")}: {a.accepted.slice(0, 10)}
                        </p>
                      ) : (
                        <button
                          className={btn}
                          disabled={a.status !== "approved" || view!.profile.status !== "approved"}
                          onClick={() => run((s) => acceptAgreement(s, id, a.id, now()))}
                        >
                          {t("accept")}
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <p>{t("empty")}</p>
                )}
              </Section>
            </>
          ) : (
            <p>{t("access")}</p>
          )}
        </>
      )}
      {tab === "products" && view && (
        <>
          <Section title={t("proposal")}>
            <p className="text-sm">{t("warning")}</p>
            <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
              <Label label={t("productName")}>
                <input name="name" required maxLength={80} className={field} />
              </Label>
              <Label label={t("craft")}>
                <select name="craft" className={field}>
                  {crafts.map((k) => (
                    <option key={k} value={k}>
                      {t(k)}
                    </option>
                  ))}
                </select>
              </Label>
              {(
                [
                  "description",
                  "materials",
                  "colours",
                  "dimensions",
                  "variation",
                  "origin",
                  "story",
                ] as const
              ).map((k) => (
                <Label key={k} label={t(k)}>
                  <input required name={k} maxLength={400} className={field} />
                </Label>
              ))}
              <Label label={t("edition")}>
                <select name="edition" className={field}>
                  {(["standard", "original", "limited"] as const).map((k) => (
                    <option key={k} value={k}>
                      {t(k)}
                    </option>
                  ))}
                </select>
              </Label>
              <Label label={t("quantity")}>
                <input
                  type="number"
                  min="1"
                  max="100"
                  name="quantity"
                  defaultValue="1"
                  className={field}
                  required
                />
              </Label>
              <Label label={t("minimum")}>
                <input name="minimum" inputMode="decimal" className={field} required />
              </Label>
              <Label label={t("currency")}>
                <select name="currency" className={field}>
                  <option>LKR</option>
                  <option>GBP</option>
                  <option>USD</option>
                </select>
              </Label>
              {(["photo", "video"] as const).map((k) => (
                <label className="flex items-center gap-2" key={k}>
                  <input type="checkbox" name={k} />
                  {t(k)}
                </label>
              ))}
              <button className={primary}>{t("submit")}</button>
            </form>
          </Section>
          <Section title={t("products")}>
            {view.products.length ? (
              view.products.map((p) => (
                <article key={p.id} className="border rounded p-3 space-y-1">
                  <h3 className="font-semibold">{p.name}</h3>
                  <p>
                    {p.id} · {status(p.status)} · {t("quantity")}: {p.quantity}
                  </p>
                  <p>
                    {t("minimum")}: {money(p.minimum)}
                  </p>
                  <p>
                    {t("agreed")}: {p.agreed ? money(p.agreed) : t("notSet")}
                  </p>
                  {p.details && (
                    <p className="break-words">
                      {p.details.description} · {p.details.materials} · {p.details.dimensions} ·{" "}
                      {status(p.details.edition ?? "standard")}
                    </p>
                  )}
                </article>
              ))
            ) : (
              <p>{t("empty")}</p>
            )}
          </Section>
        </>
      )}
      {tab === "stock" && view && (
        <>
          <Section title={t("stock")}>
            {view.inventory.length ? (
              view.inventory.map((l) => (
                <article className="border rounded p-3 space-y-2" key={l.id}>
                  <h3 className="font-semibold">
                    {productName(l.productId)} · {l.id}
                  </h3>
                  <p>
                    {status(l.terms)} · {t("received")}: {l.received}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {Object.entries(l.balances).map(([k, v]) => (
                      <p key={k}>
                        {status(k)}: <strong>{v}</strong>
                      </p>
                    ))}
                  </div>
                  <button
                    className={btn}
                    onClick={() =>
                      run((s) => sendMessage(s, id, "replenishment", now(), l.productId))
                    }
                  >
                    {t("replenishment")}
                  </button>
                </article>
              ))
            ) : (
              <p>{t("empty")}</p>
            )}
          </Section>
          <Section title={t("stockHistory")}>
            {view.movements.length ? (
              view.movements.map((m, i) => (
                <p key={i}>
                  {m.at.slice(0, 10)} · {m.lotId} · {status(m.from)} → {status(m.to)} · {m.quantity}
                </p>
              ))
            ) : (
              <p>{t("empty")}</p>
            )}
          </Section>
        </>
      )}
      {tab === "shipments" && view && (
        <Section title={t("shipments")}>
          {view.shipments.length ? (
            view.shipments.map((s) => (
              <article key={s.lineId} className="border rounded p-3 space-y-2">
                <h3 className="font-semibold">
                  {productName(s.productId)} · {s.lineId}
                </h3>
                <p>
                  {status(s.shipmentStatus)} · {t("eta")}: {s.eta}
                </p>
                <p className="break-all">
                  {t("tracking")}: {s.tracking}
                </p>
                <p>
                  {t("quantity")}: {s.declared} · {t("received")}: {s.received} · {t("shortage")}:{" "}
                  {s.shortage} · {t("damaged")}: {s.damaged} · {t("inspection")}: {s.inspection}
                </p>
                <button
                  className={btn}
                  onClick={() => run((x) => sendMessage(x, id, "receipt", now(), s.productId))}
                >
                  {t("receipt")}
                </button>
              </article>
            ))
          ) : (
            <p>{t("empty")}</p>
          )}
        </Section>
      )}
      {tab === "finance" && view && (
        <>
          <Section title={t("finance")}>
            <p className="text-sm">{t("financeNote")}</p>
            <p>
              {t("pendingEarnings")}: {view.pending.map(money).join(" · ") || "—"}
            </p>
            <p>
              {t("confirmedEarnings")}: {view.confirmed.map(money).join(" · ") || "—"}
            </p>
            <p>{t("noSettlement")}</p>
            <Label label={t("month")}>
              <select
                className={field}
                value={displayMonth}
                onChange={(e) => setMonth(e.target.value)}
              >
                {(months.length ? months : [displayMonth]).map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </Label>
            {view.sales
              .filter((s) => s.month === displayMonth)
              .map((s, i) => (
                <article key={i} className="border rounded p-3">
                  <h3 className="font-semibold">{productName(s.productId)}</h3>
                  <p>
                    {status(s.terms)} · {t("sold")}: {s.sold} · {t("returned")}: {s.returned}
                  </p>
                  <p>
                    {t("agreed")}: {money(s.agreed)}
                  </p>
                  <p>
                    {t("pendingEarnings")}: {money(s.pending)} · {t("confirmedEarnings")}:{" "}
                    {money(s.confirmed)}
                  </p>
                </article>
              ))}
            <button onClick={download} className={primary}>
              {t("download")}
            </button>
          </Section>
        </>
      )}
      {tab === "messages" && view && (
        <>
          <Section title={t("messages")}>
            <button
              className={primary}
              onClick={() => run((s) => sendMessage(s, id, "support", now()))}
            >
              {t("support")}
            </button>
            {view.messages.length ? (
              view.messages.map((m) => (
                <p key={m.id}>
                  {m.at.slice(0, 10)} · {m.direction === "admin" ? t("reply") : t("sent")} ·{" "}
                  {t(m.kind)} {m.productId ? productName(m.productId) : ""}
                </p>
              ))
            ) : (
              <p>{t("empty")}</p>
            )}
          </Section>
          <Section title={t("support")}>
            <p className="leading-relaxed">{t("help")}</p>
          </Section>
        </>
      )}
    </main>
  );
}
export function SupplierAdminExtras({
  supplierId,
  role,
  productId,
}: {
  supplierId: string;
  role: StaffRole;
  productId?: string;
}) {
  const store = useOptionalRetail();
  const [message, setMessage] = useState("");
  if (!store || role !== "admin") return null;
  const { state, update } = store;
  const app = state.portal.applications[supplierId],
    details = productId ? state.portal.details[productId] : undefined;
  const messages = state.portal.messages.filter((m) => m.supplierId === supplierId);
  return (
    <div className="mt-4 border-t pt-4 space-y-3">
      {productId ? (
        <>
          {details && (
            <div>
              <h4 className="font-semibold">Synthetic submission details</h4>
              {Object.entries(details).map(([k, v]) => (
                <p className="break-words text-sm" key={k}>
                  {k}: {String(v)}
                </p>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <h4 className="font-semibold">Supplier portal records</h4>
          {app && (
            <p className="text-sm">
              {app.type} · {app.craft} · verification placeholder: {String(app.verification)}
            </p>
          )}
          {state.portal.acceptances
            .filter((a) => a.supplierId === supplierId)
            .map((a) => (
              <p key={a.agreementId} className="text-sm">
                Demo acceptance: {a.agreementId} · {a.at.slice(0, 10)}
              </p>
            ))}
          {messages.map((m) => (
            <div key={m.id} className="border rounded p-2">
              <p>
                {m.direction} · {m.kind} · {m.at.slice(0, 10)} {m.productId}
              </p>
              {m.direction === "supplier" && (
                <button
                  className={btn}
                  onClick={() => {
                    try {
                      update((s) => sendMessage(s, supplierId, m.kind, now(), m.productId, role));
                      setMessage("Demo response recorded.");
                    } catch {
                      setMessage("Response rejected.");
                    }
                  }}
                >
                  Record demo response
                </button>
              )}
            </div>
          ))}
          {!messages.length && <p className="text-sm">No synthetic requests.</p>}
          {message && <p role="status">{message}</p>}
        </>
      )}
    </div>
  );
}
