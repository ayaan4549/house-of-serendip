import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "@tanstack/react-router";
import { VerifyEmailBanner } from "@/modules/shop/VerifyEmailBanner";
import { useLaunchOpen } from "@/modules/shop/useLaunch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Boxes,
  FileSignature,
  ImageIcon,
  Landmark,
  LayoutDashboard,
  LifeBuoy,
  MessageSquare,
  Package,
  Printer,
  Ship,
  TrendingUp,
  UserRound,
  Wallet,
} from "lucide-react";
import {
  EmptyState,
  StatCard,
  WorkspaceShell,
  type NavItem,
} from "@/components/workspace/WorkspaceShell";
import { LifecycleTable } from "@/components/workspace/Lifecycle";
import { lifecycleLabels, workspaceText } from "./workspace-copy";
import { artisanLocales, type ArtisanLocale } from "./locales";
import { noteText, statusText, supplierText } from "./supplier-copy";
import {
  acceptSupplierAgreement,
  artisanAddNic,
  getPrivateMedia,
  addSupplierProductPhoto,
  getSupplierDashboard,
  markSupplierNotificationsRead,
  registerSupplierAccount,
  sendSupplierMessage,
  signIn,
  signOut,
  submitSupplierApplication,
  submitSupplierProduct,
  updateSupplierProfile,
  uploadSupplierDocument,
} from "@/server/api";

type Dash = Awaited<ReturnType<typeof getSupplierDashboard>>;
type ProfileData = {
  displayName: string;
  legalName: string;
  tradingName: string;
  brandName: string;
  district: string;
  phone: string;
  craft: string;
  registrationRef: string;
  story: string;
  locale: string;
  publicConsent: boolean;
};
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const money = (minor: number | null, cur: string | null) =>
  minor === null
    ? "—"
    : `${cur ?? ""} ${(minor / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 })}`.trim();
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB") : "—");
const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = reject;
    r.readAsDataURL(file);
  });
const LANG_NAMES: Record<ArtisanLocale, string> = { en: "English", si: "සිංහල", ta: "தமிழ்" };

export function SupplierPortal({
  lang,
  setLang,
  signedIn,
  role,
}: {
  lang: ArtisanLocale;
  setLang: (l: ArtisanLocale) => void;
  signedIn: boolean;
  role: string | null;
}) {
  const t = supplierText(lang);
  if (signedIn && role === "supplier") return <Dashboard lang={lang} setLang={setLang} />;
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a href="/" className="flex items-center gap-2">
          <img
            src="/logo-mark-96.png"
            alt=""
            width={40}
            height={40}
            className="h-10 w-10 rounded-sm"
          />
          <span className="font-serif text-lg">House of Serendip</span>
        </a>
        <LanguagePicker lang={lang} setLang={setLang} label={t("language")} />
      </div>
      <h1 className="mt-8 font-serif text-3xl">{t("title")}</h1>
      {lang !== "en" && <p className="mt-2 text-xs text-muted-foreground">{t("review")}</p>}
      {!signedIn ? <Entry lang={lang} /> : <StaffNotice />}
    </main>
  );
}

function LanguagePicker({
  lang,
  setLang,
  label,
}: {
  lang: ArtisanLocale;
  setLang: (l: ArtisanLocale) => void;
  label: string;
}) {
  return (
    <div className="flex overflow-hidden rounded-md border" role="group" aria-label={label}>
      {artisanLocales.map((l) => (
        <button
          key={l}
          className={`px-3 py-2 text-sm ${l === lang ? "bg-primary text-primary-foreground" : "bg-background"}`}
          aria-pressed={l === lang}
          onClick={() => setLang(l)}
        >
          {LANG_NAMES[l]}
        </button>
      ))}
    </div>
  );
}

function Entry({ lang }: { lang: ArtisanLocale }) {
  const t = supplierText(lang);
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const launchOpen = useLaunchOpen("artisanRegistration");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = (f: FormData, k: string) => String(f.get(k) ?? "");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      if (mode === "in")
        await signIn({
          data: { email: field(f, "email"), password: field(f, "password"), code: "" },
        });
      else
        await registerSupplierAccount({
          data: {
            email: field(f, "email"),
            password: field(f, "password"),
            nic: field(f, "nic"),
            dob: field(f, "dob"),
            fullName: field(f, "legalName") || field(f, "displayName"),
            profile: {
              displayName: field(f, "displayName"),
              legalName: field(f, "legalName"),
              tradingName: "",
              brandName: field(f, "brandName"),
              district: field(f, "district"),
              phone: field(f, "phone"),
              craft: field(f, "craft"),
              registrationRef: "",
              story: "",
              locale: lang,
              publicConsent: f.get("consent") === "on",
            },
          },
        });
      await router.invalidate();
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mt-8 max-w-md">
      <div className="flex gap-2">
        <Button variant={mode === "in" ? "default" : "outline"} onClick={() => setMode("in")}>
          {t("signIn")}
        </Button>
        {launchOpen && (
          <Button variant={mode === "up" ? "default" : "outline"} onClick={() => setMode("up")}>
            {t("register")}
          </Button>
        )}
      </div>
      {launchOpen === false && (
        <p className="mt-3 text-sm text-muted-foreground">
          Supplier registration opens soon. Existing suppliers can sign in, and our Sri Lanka team
          can help artisans register.
        </p>
      )}
      <form onSubmit={submit} className="mt-6 space-y-3">
        <div>
          <Label htmlFor="em">
            {mode === "in"
              ? lang === "si"
                ? "විද්‍යුත් තැපෑල හෝ හැඳුනුම්පත් අංකය"
                : lang === "ta"
                  ? "மின்னஞ்சல் அல்லது அடையாள அட்டை எண்"
                  : "Email or NIC number"
              : t("email")}
          </Label>
          <Input
            id="em"
            name="email"
            type={mode === "in" ? "text" : "email"}
            autoComplete="username"
            required
            className="h-12 text-lg"
          />
        </div>
        <div>
          <Label htmlFor="pw">
            {/* The minimum length only matters when creating a password, not when signing in. */}
            {mode === "in" ? t("password").replace(/\s*\(.*$/, "") : t("password")}
          </Label>
          <Input
            id="pw"
            name="password"
            type="password"
            minLength={mode === "up" ? 12 : undefined}
            autoComplete={mode === "up" ? "new-password" : "current-password"}
            required
          />
        </div>
        {mode === "up" && (
          <>
            <div>
              <Label htmlFor="dn">{t("displayName")}</Label>
              <Input id="dn" name="displayName" required />
            </div>
            <div>
              <Label htmlFor="ln">{t("legalName")}</Label>
              <Input id="ln" name="legalName" />
            </div>
            <div>
              <Label htmlFor="bn">{t("brandName")}</Label>
              <Input id="bn" name="brandName" />
            </div>
            <div>
              <Label htmlFor="cr">{t("craft")}</Label>
              <Input id="cr" name="craft" />
            </div>
            <div>
              <Label htmlFor="di">{t("district")}</Label>
              <Input id="di" name="district" />
            </div>
            <div>
              <Label htmlFor="ph">{t("phone")}</Label>
              <Input id="ph" name="phone" type="tel" />
            </div>
            <div>
              <Label htmlFor="nic">
                {lang === "si"
                  ? "හැඳුනුම්පත් අංකය (අත්‍යවශ්‍ය නොවේ)"
                  : lang === "ta"
                    ? "அடையாள அட்டை எண் (விருப்பத்தேர்வு)"
                    : "NIC number (optional, lets you sign in with it)"}
              </Label>
              <Input id="nic" name="nic" />
            </div>
            <div>
              <Label htmlFor="dob">
                {lang === "si"
                  ? "උපන් දිනය (හැඳුනුම්පත් අංකය සමඟ අවශ්‍යයි)"
                  : lang === "ta"
                    ? "பிறந்த திகதி (அடையாள அட்டை எண்ணுடன் தேவை)"
                    : "Date of birth (needed with the NIC number)"}
              </Label>
              <Input id="dob" name="dob" type="date" />
            </div>
            <label className="flex gap-2 text-sm">
              <input type="checkbox" name="consent" /> {t("consent")}
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="w-full">
          {mode === "in" ? t("signIn") : t("create")}
        </Button>
        {mode === "in" && (
          <div className="space-y-2 text-center text-base">
            <a
              href={`/artisan-recover?lang=${lang}`}
              className="block underline underline-offset-4"
            >
              {lang === "si"
                ? "මුරපදය අමතකද?"
                : lang === "ta"
                  ? "கடவுச்சொல்லை மறந்துவிட்டீர்களா?"
                  : "Forgot your password?"}
            </a>
            <a
              href={`/artisan-activate?lang=${lang}`}
              className="block underline underline-offset-4"
            >
              {lang === "si"
                ? "මට සක්‍රීය කිරීමේ හෝ ප්‍රතිසාධන කේතයක් ඇත"
                : lang === "ta"
                  ? "என்னிடம் செயல்படுத்தும் அல்லது மீட்புக் குறியீடு உள்ளது"
                  : "I have an activation or recovery code"}
            </a>
          </div>
        )}
      </form>
    </section>
  );
}

function Dashboard({
  lang,
  setLang,
}: {
  lang: ArtisanLocale;
  setLang: (l: ArtisanLocale) => void;
}) {
  const t = supplierText(lang);
  const w = workspaceText(lang);
  const router = useRouter();
  const [d, setD] = useState<Dash | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [section, setSection] = useState("overview");
  const load = async () => {
    try {
      setD(await getSupplierDashboard());
    } catch (e) {
      setNote(errText(e));
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const run = async (work: () => Promise<unknown>, done?: string) => {
    setNote(null);
    try {
      await work();
      setNote(done ?? t("saved"));
      await load();
    } catch (e) {
      setNote(errText(e));
    }
  };
  const unread = d?.notifications.filter((n) => !n.read).length ?? 0;
  const pendingAgreements = d?.agreements.filter((a) => !a.supplierAccepted).length ?? 0;
  const nav: NavItem[] = [
    { value: "overview", label: w("overview"), icon: LayoutDashboard, badge: unread || undefined },
    { value: "profile", label: w("profile"), icon: UserRound },
    { value: "products", label: w("products"), icon: Package },
    { value: "stock", label: w("stock"), icon: Boxes },
    { value: "shipments", label: w("shipments"), icon: Ship },
    { value: "sales", label: w("sales"), icon: TrendingUp },
    { value: "earnings", label: w("earnings"), icon: Wallet },
    { value: "settlements", label: w("settlements"), icon: Landmark },
    {
      value: "agreements",
      label: w("agreements"),
      icon: FileSignature,
      badge: pendingAgreements || undefined,
    },
    { value: "messages", label: w("messages"), icon: MessageSquare },
    { value: "help", label: w("help"), icon: LifeBuoy },
  ];
  const name = String(d?.profile?.["display_name"] ?? "");
  return (
    <WorkspaceShell
      title={w("workspace")}
      storageKey="artisan"
      subtitle={
        name
          ? `${name}${d?.profile?.["public_ref"] ? ` · ${d.profile["public_ref"]}` : ""}`
          : undefined
      }
      nav={nav}
      value={section}
      onChange={setSection}
      actions={
        <>
          <LanguagePicker lang={lang} setLang={setLang} label={t("language")} />
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await signOut();
              await router.invalidate();
            }}
          >
            {t("signOut")}
          </Button>
        </>
      }
    >
      <VerifyEmailBanner />
      {lang !== "en" && <p className="mb-2 text-xs text-muted-foreground">{t("review")}</p>}
      {note && (
        <p role="status" className="mb-4 rounded border bg-secondary/40 p-3 text-sm">
          {note}
        </p>
      )}
      {!d ? (
        <p className="text-muted-foreground">…</p>
      ) : (
        <>
          {section === "overview" && (
            <ArtisanOverview d={d} lang={lang} onOpen={setSection} run={run} />
          )}
          {section === "profile" && (
            <div className="space-y-6">
              <ProfileForm
                lang={lang}
                d={d}
                onSave={(p) => run(() => updateSupplierProfile({ data: p }))}
              />
              <div className="rounded-lg border bg-card p-4">
                <p>
                  {t("application")} · {t("status")}:{" "}
                  <strong>{statusText(lang, d.application?.status ?? "draft")}</strong>
                </p>
                <ul className="mt-2 text-sm text-muted-foreground">
                  {d.documents.map((x, i) => (
                    <li key={i}>
                      {x.kind} · {statusText(lang, x.status)} · {date(x.uploadedAt)}
                    </li>
                  ))}
                </ul>
                {["draft", "additional-information"].includes(d.application?.status ?? "draft") && (
                  <DocumentUpload
                    lang={lang}
                    onDone={load}
                    onSubmit={() => run(() => submitSupplierApplication())}
                  />
                )}
              </div>
              {!d.profile?.["identity_status"] && <AddNic lang={lang} run={run} />}
            </div>
          )}
          {section === "products" && (
            <div className="space-y-6">
              {String(d.profile?.["org_status"]) === "approved" && (
                <NewProduct lang={lang} collections={d.collections} onDone={load} />
              )}
              {d.products.length === 0 ? (
                <EmptyState title={t("nothingYet")} />
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {d.products.map((p) => (
                    <div key={p.id} className="flex gap-3 rounded-lg border bg-card p-3">
                      <PrivatePhoto id={p.photo} alt={p.title} />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{p.title}</p>
                        <StatusPill status={p.status} lang={lang} />
                        <p className="mt-1 text-sm">
                          {t("yourPrice")}: {money(p.proposedMinor, p.proposedCurrency)}
                        </p>
                        <p className="text-sm">
                          {t("agreedPrice")}:{" "}
                          <strong>{money(p.agreedMinor, p.agreedCurrency)}</strong>
                        </p>
                        {p.feedback && (
                          <p className="mt-1 text-xs text-muted-foreground">“{p.feedback}”</p>
                        )}
                        {["submitted", "changes-requested", "under-review"].includes(p.status) && (
                          <PhotoButton
                            label={t("addPhoto")}
                            onFile={async (b) =>
                              run(() => addSupplierProductPhoto({ data: { id: p.id, base64: b } }))
                            }
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {section === "stock" && (
            <div className="space-y-6">
              <section>
                <h2 className="mb-2 text-lg font-medium">{w("journey")}</h2>
                <LifecycleTable
                  rows={d.lifecycle}
                  showArtisan={false}
                  labels={lifecycleLabels(lang)}
                  empty={t("nothingYet")}
                />
              </section>
              <CollectedGoods d={d} lang={lang} />
            </div>
          )}
          {section === "shipments" && (
            <div className="space-y-6">
              <CollectedGoods d={d} lang={lang} />
              <section>
                <h2 className="mb-2 text-lg font-medium">{t("shipments")}</h2>
                {d.shipments.length === 0 ? (
                  <EmptyState title={t("nothingYet")} />
                ) : (
                  <ul className="divide-y rounded-lg border bg-card text-sm">
                    {d.shipments.map((s) => (
                      <li key={s.id} className="flex flex-wrap justify-between gap-2 p-3">
                        <span>{date(s.createdAt)}</span>
                        <StatusPill status={s.status} lang={lang} />
                        <span>{s.trackingRef ?? ""}</span>
                        <span>{s.receivedAt ? date(s.receivedAt) : ""}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section>
                <h2 className="mb-2 text-lg font-medium">{w("recent")}</h2>
                <ul className="space-y-1 text-sm">
                  {d.notifications
                    .filter((n) => n.key.startsWith("shipment.") || n.key.startsWith("goods."))
                    .map((n) => (
                      <li key={n.id}>
                        {date(n.createdAt)} · {noteText(lang, n.key)}
                      </li>
                    ))}
                </ul>
              </section>
            </div>
          )}
          {section === "sales" && (
            <div className="space-y-6">
              <MonthlyChart
                title={w("salesChart")}
                data={d.earnings.map((e) => ({ month: e.month, value: e.quantity }))}
              />
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-2">{t("productName")}</th>
                    <th>{t("inStock")}</th>
                    <th>{t("reserved")}</th>
                    <th>{t("sold")}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.products
                    .filter((p) => p.agreedMinor !== null)
                    .map((p) => (
                      <tr key={p.id} className="border-t">
                        <td className="py-2">{p.title}</td>
                        <td>{p.available}</td>
                        <td>{p.reserved}</td>
                        <td>{p.sold}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
          {section === "earnings" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
                <div>
                  <p className="text-sm text-muted-foreground">{w("owed")}</p>
                  <p className="text-2xl font-medium">{amounts(d.outstanding)}</p>
                  <p className="mt-1 max-w-xl text-xs text-muted-foreground">
                    {w("outstandingNote")}
                  </p>
                </div>
                <a
                  href={`/artisan-statement?lang=${lang}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border px-4 py-3 text-base font-medium"
                >
                  <Printer className="mr-2 inline h-4 w-4" />
                  {w("print")}
                </a>
              </div>
              <MonthlyChart
                title={w("earningsChart")}
                data={d.earnings.map((e) => ({ month: e.month, value: e.amountMinor / 100 }))}
                money={d.earnings[0]?.currency ?? ""}
              />
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-2">{t("month")}</th>
                    <th>{t("sold")}</th>
                    <th>{t("earned")}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.earnings.map((e) => (
                    <tr key={e.month + e.currency} className="border-t">
                      <td className="py-2">{e.month}</td>
                      <td>{e.quantity}</td>
                      <td>{money(e.amountMinor, e.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {section === "settlements" && (
            <div className="space-y-4">
              {d.settlements.length === 0 ? (
                <EmptyState title={t("nothingYet")} />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted-foreground">
                      <th className="py-2">{t("month")}</th>
                      <th>{t("status")}</th>
                      <th>{t("paid")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.settlements.map((s) => (
                      <tr key={s.id} className="border-t">
                        <td className="py-2">
                          {date(s.periodStart)} – {date(s.periodEnd)}
                        </td>
                        <td>
                          <StatusPill status={s.status} lang={lang} />
                        </td>
                        <td>{money(s.paidMinor, s.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {d.payouts.length > 0 && (
                <div>
                  <h3 className="font-medium">{t("payments")}</h3>
                  <table className="mt-2 w-full text-sm">
                    <thead>
                      <tr className="text-left text-muted-foreground">
                        <th className="py-2">{t("paidOn")}</th>
                        <th>{t("amount")}</th>
                        <th>{t("reference")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.payouts.map((p) => (
                        <tr key={p.reference + p.paidOn} className="border-t">
                          <td className="py-2">{p.paidOn}</td>
                          <td>{money(p.amountLkrMinor, "LKR")}</td>
                          <td className="font-mono text-xs">{p.reference}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <a
                href={`/artisan-statement?lang=${lang}`}
                target="_blank"
                rel="noreferrer"
                className="inline-block rounded-md border px-4 py-3 font-medium"
              >
                <Printer className="mr-2 inline h-4 w-4" />
                {w("print")}
              </a>
            </div>
          )}
          {section === "agreements" && (
            <div className="space-y-4">
              {d.agreements.length === 0 && <EmptyState title={w("none")} />}
              {d.agreements.map((a) => (
                <div key={a.id} className="rounded-lg border bg-card p-4">
                  <h3 className="font-medium">
                    {t("agreement")} v{a.version} · {a.arrangement} · {a.currency} ·{" "}
                    {date(a.effectiveFrom)}
                  </h3>
                  <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap text-sm">
                    {a.terms}
                  </pre>
                  {a.supplierAccepted ? (
                    <p className="mt-2 text-sm">
                      ✅ {t("accepted")}
                      {a.signedAt ? ` · ${date(a.signedAt)}` : ""}
                    </p>
                  ) : (
                    <Button
                      className="mt-3"
                      onClick={() => run(() => acceptSupplierAgreement({ data: { id: a.id } }))}
                    >
                      {t("accept")}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
          {section === "messages" && (
            <Messages
              lang={lang}
              messages={d.messages}
              onSend={(body) => run(() => sendSupplierMessage({ data: { body } }))}
            />
          )}
          {section === "help" && (
            <div className="max-w-2xl space-y-4 text-base leading-relaxed">
              <p>{w("helpIntro")}</p>
              <p className="text-sm text-muted-foreground">{t("privacy")}</p>
              <div className="flex flex-wrap gap-3">
                <a className="rounded-md border px-4 py-3" href={`/artisan-recover?lang=${lang}`}>
                  {w("helpPassword")}
                </a>
                <a className="rounded-md border px-4 py-3" href={`/artisan-activate?lang=${lang}`}>
                  {w("helpCode")}
                </a>
                <button
                  className="rounded-md border px-4 py-3"
                  onClick={() => setSection("messages")}
                >
                  {w("helpContact")}
                </button>
              </div>
              <p className="text-sm">info@houseofserendip.com</p>
            </div>
          )}
        </>
      )}
    </WorkspaceShell>
  );
}

const amounts = (list: { currency: string; amountMinor: number }[]) =>
  list.length ? list.map((o) => money(o.amountMinor, o.currency)).join(" · ") : "0.00";

function ArtisanOverview({
  d,
  lang,
  onOpen,
  run,
}: {
  d: Dash;
  lang: ArtisanLocale;
  onOpen: (s: string) => void;
  run: (w: () => Promise<unknown>) => Promise<void>;
}) {
  const t = supplierText(lang);
  const w = workspaceText(lang);
  const sum = (keys: string[]) =>
    d.lifecycle.reduce(
      (s, r) => s + keys.reduce((a, k) => a + Number((r as Record<string, unknown>)[k] ?? 0), 0),
      0,
    );
  const approved = d.products.filter((p) =>
    ["approved", "awaiting-stock", "published", "unpublished"].includes(p.status),
  ).length;
  const pending = d.products.filter((p) =>
    ["submitted", "under-review", "changes-requested"].includes(p.status),
  ).length;
  const signed = d.agreements.some((a) => a.supplierAccepted);
  const paid = new Map<string, number>();
  for (const s of d.settlements) paid.set(s.currency, (paid.get(s.currency) ?? 0) + s.paidMinor);
  const orgStatus = String(d.profile?.["org_status"] ?? "pending");
  const identity = d.profile?.["identity_status"];
  return (
    <div className="space-y-8">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={w("publicRef")}
          value={
            <span className="font-mono text-xl">{String(d.profile?.["public_ref"] ?? "—")}</span>
          }
        />
        <StatCard
          label={w("supplierStatus")}
          value={<StatusPill status={orgStatus} lang={lang} />}
        />
        <StatCard
          label={w("verification")}
          value={identity === "verified" ? w("verified") : w("notChecked")}
        />
        <StatCard
          label={w("agreementStatus")}
          value={d.agreements.length ? (signed ? w("signed") : w("toSign")) : w("none")}
        />
      </section>
      <section className="grid gap-3 sm:grid-cols-3">
        <StatCard label={w("submitted")} value={d.products.length} />
        <StatCard label={w("approvedProducts")} value={approved} />
        <StatCard label={w("pending")} value={pending} />
      </section>
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-medium">{w("journey")}</h2>
          <button className="text-sm text-primary underline" onClick={() => onOpen("stock")}>
            {w("stock")}
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard
            label={w("slStock")}
            value={sum(["awaitingLocalInspection", "approvedForExport", "allocated"])}
          />
          <StatCard label={w("inTransit")} value={sum(["dispatched", "inTransit"])} />
          <StatCard
            label={w("ukStock")}
            value={sum(["ukInspection", "available", "reserved", "picked"])}
          />
          <StatCard label={w("ukAvailable")} value={sum(["available"])} />
          <StatCard
            label={w("unitsSold")}
            value={d.products.reduce((s, p) => s + Number(p.sold ?? 0), 0)}
          />
        </div>
      </section>
      <section className="grid gap-3 sm:grid-cols-3">
        <StatCard label={w("owed")} value={amounts(d.outstanding)} />
        <StatCard
          label={w("approvedSettlements")}
          value={d.settlements.filter((s) => ["approved", "paid"].includes(s.status)).length}
        />
        <StatCard
          label={w("received")}
          value={amounts([...paid].map(([currency, amountMinor]) => ({ currency, amountMinor })))}
        />
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <MonthlyChart
          title={w("salesChart")}
          data={d.earnings.map((e) => ({ month: e.month, value: e.quantity }))}
        />
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-medium">{w("recent")}</h2>
            {d.notifications.some((n) => !n.read) && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => run(() => markSupplierNotificationsRead())}
              >
                {w("markRead")}
              </Button>
            )}
          </div>
          {d.notifications.length === 0 ? (
            <EmptyState title={t("nothingYet")} />
          ) : (
            <ul className="divide-y rounded-lg border bg-card">
              {d.notifications.slice(0, 8).map((n) => (
                <li
                  key={n.id}
                  className={`p-3 text-sm ${n.read ? "text-muted-foreground" : "font-medium"}`}
                >
                  <span className="mr-2 text-xs text-muted-foreground">{date(n.createdAt)}</span>
                  {noteText(lang, n.key)}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function MonthlyChart({
  title,
  data,
  money: cur,
}: {
  title: string;
  data: { month: string; value: number }[];
  money?: string;
}) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-medium">{title}</h2>
      {data.length === 0 ? (
        <EmptyState title="—" />
      ) : (
        <div className="h-56 rounded-lg border bg-card p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={[...data].sort((a, b) => a.month.localeCompare(b.month)).slice(-12)}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} allowDecimals={!!cur} />
              <Tooltip
                formatter={(v) => [cur ? `${cur} ${Number(v).toFixed(2)}` : String(v), title]}
              />
              <Bar dataKey="value" fill="var(--primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

function StatusPill({ status, lang }: { status: string; lang: ArtisanLocale }) {
  const tone = ["approved", "published", "paid", "received", "verified"].includes(status)
    ? "bg-primary/10 text-primary"
    : ["rejected", "suspended", "cancelled"].includes(status)
      ? "bg-destructive/10 text-destructive"
      : "bg-gold/25 text-gold-foreground";
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
      {statusText(lang, status)}
    </span>
  );
}

function PrivatePhoto({ id, alt }: { id: string | null; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    getPrivateMedia({ data: { id } }).then(
      (m) => setSrc(`data:${m.mime};base64,${m.base64}`),
      () => setSrc(null),
    );
  }, [id]);
  return src ? (
    <img src={src} alt={alt} className="h-20 w-20 shrink-0 rounded object-cover" />
  ) : (
    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded bg-secondary text-muted-foreground">
      <ImageIcon className="h-6 w-6" aria-hidden />
    </div>
  );
}

function CollectedGoods({ d, lang }: { d: Dash; lang: ArtisanLocale }) {
  const w = workspaceText(lang);
  if (!d.collected.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-lg font-medium">{w("slStock")}</h2>
      <table className="w-full text-sm">
        <tbody>
          {d.collected.map((c) => (
            <tr key={c.label} className="border-t">
              <td className="py-2">{c.date}</td>
              <td>{c.title}</td>
              <td className="font-mono text-xs">{c.label}</td>
              <td>
                {c.received}
                {c.damaged ? ` · ${c.damaged} ✗` : ""}
              </td>
              <td>
                {c.passed === null ? "…" : `✓ ${c.passed}`} · → {c.shipped}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function AddNic({
  lang,
  run,
}: {
  lang: ArtisanLocale;
  run: (w: () => Promise<unknown>, done?: string) => Promise<void>;
}) {
  const w = workspaceText(lang);
  return (
    <form
      className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const g = (k: string) => String(f.get(k) ?? "");
        const form = e.currentTarget;
        await run(
          () =>
            artisanAddNic({
              data: {
                nic: g("nic"),
                dob: g("dob"),
                fullName: g("fullName"),
                password: g("password"),
              },
            }),
          w("nicAdded"),
        );
        form.reset();
      }}
    >
      <div className="sm:col-span-2">
        <h3 className="font-medium">{w("addNicTitle")}</h3>
        <p className="text-sm text-muted-foreground">{w("addNicHelp")}</p>
      </div>
      <div>
        <Label htmlFor="nic-add">{w("nic")}</Label>
        <Input id="nic-add" name="nic" required className="h-12 text-lg" />
      </div>
      <div>
        <Label htmlFor="dob-add">{w("dob")}</Label>
        <Input id="dob-add" name="dob" type="date" required className="h-12" />
      </div>
      <div>
        <Label htmlFor="name-add">{w("fullName")}</Label>
        <Input id="name-add" name="fullName" required />
      </div>
      <div>
        <Label htmlFor="pw-add">{w("currentPassword")}</Label>
        <Input
          id="pw-add"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <Button type="submit" className="sm:col-span-2">
        {w("addNic")}
      </Button>
    </form>
  );
}

function DocumentUpload({
  lang,
  onDone,
  onSubmit,
}: {
  lang: ArtisanLocale;
  onDone: () => Promise<void>;
  onSubmit: () => Promise<void>;
}) {
  const t = supplierText(lang);
  const [kind, setKind] = useState("National identity card");
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="mt-4 space-y-3">
      <Label htmlFor="dk">{t("docKind")}</Label>
      <select
        id="dk"
        className="w-full rounded border bg-background px-2 py-2"
        value={kind}
        onChange={(e) => setKind(e.target.value)}
      >
        {["National identity card", "Passport", "Business registration certificate", "Other"].map(
          (k) => (
            <option key={k}>{k}</option>
          ),
        )}
      </select>
      <Label htmlFor="df">{t("uploadDoc")}</Label>
      <Input
        id="df"
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          if (file.size > 4 * 1024 * 1024) {
            setMsg("Max 4 MB");
            return;
          }
          try {
            await uploadSupplierDocument({ data: { kind, base64: await readFile(file) } });
            setMsg("✓");
            await onDone();
          } catch (err) {
            setMsg(errText(err));
          }
        }}
      />
      {msg && <p className="text-sm">{msg}</p>}
      <Button onClick={() => void onSubmit()}>{t("sendApplication")}</Button>
    </div>
  );
}

function ProfileForm({
  lang,
  d,
  onSave,
}: {
  lang: ArtisanLocale;
  d: Dash;
  onSave: (p: ProfileData) => Promise<void>;
}) {
  const t = supplierText(lang);
  const p: Record<string, string | null> = d.profile ?? {};
  const v = (k: string) => String(p[k] ?? "");
  const [f, setF] = useState({
    displayName: v("display_name"),
    legalName: v("legal_name"),
    tradingName: v("trading_name"),
    brandName: v("brand_name"),
    district: v("district"),
    phone: String(p["phone"] ?? ""),
    craft: v("craft"),
    registrationRef: v("business_registration_ref"),
    story: v("story"),
    locale: lang,
    publicConsent: !!p["attribution_consent_at"],
  });
  const input = (k: keyof typeof f, label: string) => (
    <div>
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} value={String(f[k])} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </div>
  );
  return (
    <div className="grid max-w-2xl gap-3">
      {input("displayName", t("displayName"))}
      {input("legalName", t("legalName"))}
      {input("tradingName", t("tradingName"))}
      {input("brandName", t("brandName"))}
      {input("craft", t("craft"))}
      {input("district", t("district"))}
      {input("phone", t("phone"))}
      {input("registrationRef", t("registrationRef"))}
      <div>
        <Label htmlFor="story">{t("story")}</Label>
        <Textarea
          id="story"
          rows={4}
          value={f.story}
          onChange={(e) => setF({ ...f, story: e.target.value })}
        />
      </div>
      <label className="flex gap-2 text-sm">
        <input
          type="checkbox"
          checked={f.publicConsent}
          onChange={(e) => setF({ ...f, publicConsent: e.target.checked })}
        />{" "}
        {t("consent")}
      </label>
      <Button onClick={() => void onSave({ ...f, locale: lang })}>{t("save")}</Button>
    </div>
  );
}

function NewProduct({
  lang,
  collections,
  onDone,
}: {
  lang: ArtisanLocale;
  collections: { slug: string; title: string }[];
  onDone: () => Promise<void>;
}) {
  const t = supplierText(lang);
  const [msg, setMsg] = useState<string | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "");
    try {
      await submitSupplierProduct({
        data: {
          title: g("title"),
          description: g("description"),
          collection: g("collection"),
          materials: g("materials"),
          dimensions: g("dimensions"),
          proposedMinor: Math.round(Number(g("price")) * 100),
          currency: g("currency"),
          quantity: Number(g("quantity")),
        },
      });
      setMsg(t("saved"));
      (e.target as HTMLFormElement).reset();
      await onDone();
    } catch (err) {
      setMsg(errText(err));
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2">
      <h2 className="text-lg font-medium sm:col-span-2">{t("newProduct")}</h2>
      <div className="sm:col-span-2">
        <Label htmlFor="pt">{t("productName")}</Label>
        <Input id="pt" name="title" required />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor="pd">{t("description")}</Label>
        <Textarea id="pd" name="description" rows={3} required />
      </div>
      <div>
        <Label htmlFor="pc">{t("collection")}</Label>
        <select id="pc" name="collection" className="w-full rounded border bg-background px-2 py-2">
          {collections.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.title}
            </option>
          ))}
        </select>
      </div>
      <div>
        <Label htmlFor="pm">{t("materials")}</Label>
        <Input id="pm" name="materials" />
      </div>
      <div>
        <Label htmlFor="ps">{t("size")}</Label>
        <Input id="ps" name="dimensions" />
      </div>
      <div>
        <Label htmlFor="pq">{t("quantity")}</Label>
        <Input id="pq" name="quantity" type="number" min={1} required />
      </div>
      <div>
        <Label htmlFor="pp">{t("yourPrice")}</Label>
        <Input id="pp" name="price" type="number" min="0.01" step="0.01" required />
      </div>
      <div>
        <Label htmlFor="pcur">Currency</Label>
        <select id="pcur" name="currency" className="w-full rounded border bg-background px-2 py-2">
          <option>LKR</option>
          <option>GBP</option>
          <option>USD</option>
        </select>
      </div>
      <Button type="submit" className="sm:col-span-2">
        {t("submit")}
      </Button>
      {msg && <p className="text-sm sm:col-span-2">{msg}</p>}
    </form>
  );
}

function PhotoButton({
  label,
  onFile,
}: {
  label: string;
  onFile: (base64: string) => Promise<void>;
}) {
  return (
    <label className="cursor-pointer text-xs underline">
      {label}
      <input
        type="file"
        className="sr-only"
        accept="image/jpeg,image/png,image/webp"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file || file.size > 4 * 1024 * 1024) return;
          await onFile(await readFile(file));
        }}
      />
    </label>
  );
}

function Messages({
  lang,
  messages,
  onSend,
}: {
  lang: ArtisanLocale;
  messages: Dash["messages"];
  onSend: (body: string) => Promise<void>;
}) {
  const t = supplierText(lang);
  const [body, setBody] = useState("");
  return (
    <div className="max-w-2xl space-y-3">
      <Textarea
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        aria-label={t("messages")}
      />
      <Button
        disabled={!body.trim()}
        onClick={async () => {
          await onSend(body);
          setBody("");
        }}
      >
        {t("send")}
      </Button>
      <ul className="space-y-2">
        {messages.map((m, i) => (
          <li
            key={i}
            className={`rounded-lg border p-3 text-sm ${m.fromSide === "supplier" ? "bg-card" : "bg-muted"}`}
          >
            <span className="text-xs text-muted-foreground">
              {m.fromSide === "supplier" ? t("you") : t("team")} · {date(m.createdAt)}
            </span>
            <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StaffNotice() {
  const router = useRouter();
  return (
    <div className="mt-8 space-y-3">
      <p>
        You are signed in with a House of Serendip staff account. This page is for supplier
        accounts.
      </p>
      <p className="text-sm text-muted-foreground">
        To test as a supplier without losing your staff sign-in, use a private (incognito) window
        instead.
      </p>
      <Button
        variant="outline"
        onClick={async () => {
          await signOut();
          await router.invalidate();
        }}
      >
        Sign out to use a supplier account
      </Button>
    </div>
  );
}
