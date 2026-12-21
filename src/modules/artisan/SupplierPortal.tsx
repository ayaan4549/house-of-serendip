import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "@tanstack/react-router";
import { VerifyEmailBanner } from "@/modules/shop/VerifyEmailBanner";
import { useLaunchOpen } from "@/modules/shop/useLaunch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { artisanLocales, type ArtisanLocale } from "./locales";
import { noteText, statusText, supplierText } from "./supplier-copy";
import {
  acceptSupplierAgreement,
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
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-3xl">{t("title")}</h1>
        <label className="text-sm">
          {t("language")}{" "}
          <select
            className="rounded border bg-background px-2 py-1"
            value={lang}
            onChange={(e) => setLang(e.target.value as ArtisanLocale)}
          >
            {artisanLocales.map((l) => (
              <option key={l} value={l}>
                {LANG_NAMES[l]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {lang !== "en" && <p className="mt-2 text-xs text-muted-foreground">{t("review")}</p>}
      {!signedIn ? (
        <Entry lang={lang} />
      ) : role !== "supplier" ? (
        <StaffNotice />
      ) : (
        <Dashboard lang={lang} />
      )}
    </main>
  );
}

function Entry({ lang }: { lang: ArtisanLocale }) {
  const t = supplierText(lang);
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const launchOpen = useLaunchOpen();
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
          Supplier registration opens soon, once our privacy notice and supplier terms are
          published. Existing suppliers can sign in.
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
          <Label htmlFor="pw">{t("password")}</Label>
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

function Dashboard({ lang }: { lang: ArtisanLocale }) {
  const t = supplierText(lang);
  const router = useRouter();
  const [d, setD] = useState<Dash | null>(null);
  const [note, setNote] = useState<string | null>(null);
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
  const run = async (work: () => Promise<unknown>) => {
    setNote(null);
    try {
      await work();
      setNote(t("saved"));
      await load();
    } catch (e) {
      setNote(errText(e));
    }
  };
  if (!d) return <p className="mt-8 text-sm text-muted-foreground">{note ?? "…"}</p>;
  const orgStatus = String(d.profile?.["org_status"] ?? "pending");
  const unread = d.notifications.filter((n) => !n.read).length;
  return (
    <div className="mt-6">
      <VerifyEmailBanner />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-4">
        <div>
          <p className="font-medium">{String(d.profile?.["display_name"] ?? "")}</p>
          <p className="text-sm text-muted-foreground">
            {t("status")}:{" "}
            {orgStatus === "approved"
              ? t("approved")
              : orgStatus === "suspended"
                ? t("suspended")
                : t("pending")}
          </p>
        </div>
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
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{t("privacy")}</p>
      {note && (
        <p role="status" className="mt-3 text-sm">
          {note}
        </p>
      )}
      <Tabs defaultValue="overview" className="mt-6">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="overview">
            {t("overview")}
            {unread ? ` (${unread})` : ""}
          </TabsTrigger>
          <TabsTrigger value="application">{t("application")}</TabsTrigger>
          <TabsTrigger value="profile">{t("profile")}</TabsTrigger>
          <TabsTrigger value="products">{t("products")}</TabsTrigger>
          <TabsTrigger value="stock">{t("stockSales")}</TabsTrigger>
          <TabsTrigger value="earnings">{t("earnings")}</TabsTrigger>
          <TabsTrigger value="messages">{t("messages")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-2">
          <h2 className="text-lg font-medium">{t("notifications")}</h2>
          {d.notifications.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("nothingYet")}</p>
          ) : (
            <ul className="space-y-1">
              {d.notifications.map((n) => (
                <li
                  key={n.id}
                  className={`text-sm ${n.read ? "text-muted-foreground" : "font-medium"}`}
                >
                  {date(n.createdAt)} · {noteText(lang, n.key)}
                </li>
              ))}
            </ul>
          )}
          {unread > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => run(() => markSupplierNotificationsRead())}
            >
              ✓
            </Button>
          )}
        </TabsContent>

        <TabsContent value="application" className="mt-4 space-y-6">
          <div className="rounded-lg border bg-card p-4">
            <p>
              {t("status")}: <strong>{statusText(lang, d.application?.status ?? "draft")}</strong>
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
          {d.agreements.map((a) => (
            <div key={a.id} className="rounded-lg border bg-card p-4">
              <h3 className="font-medium">
                {t("agreement")} v{a.version} · {a.arrangement} · {a.currency} ·{" "}
                {date(a.effectiveFrom)}
              </h3>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-sm">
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
        </TabsContent>

        <TabsContent value="profile" className="mt-4">
          <ProfileForm
            lang={lang}
            d={d}
            onSave={(p) => run(() => updateSupplierProfile({ data: p }))}
          />
        </TabsContent>

        <TabsContent value="products" className="mt-4 space-y-6">
          {orgStatus === "approved" && (
            <NewProduct lang={lang} collections={d.collections} onDone={load} />
          )}
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>{t("productName")}</th>
                <th>{t("status")}</th>
                <th>{t("yourPrice")}</th>
                <th>{t("agreedPrice")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {d.products.map((p) => (
                <tr key={p.id} className="border-t align-top">
                  <td className="py-2">
                    {p.title}
                    {p.feedback && (
                      <span className="block text-xs text-muted-foreground">“{p.feedback}”</span>
                    )}
                  </td>
                  <td>{statusText(lang, p.status)}</td>
                  <td>{money(p.proposedMinor, p.proposedCurrency)}</td>
                  <td>{money(p.agreedMinor, p.agreedCurrency)}</td>
                  <td>
                    {["submitted", "changes-requested", "under-review"].includes(p.status) && (
                      <PhotoButton
                        label={t("addPhoto")}
                        onFile={async (b) =>
                          run(() => addSupplierProductPhoto({ data: { id: p.id, base64: b } }))
                        }
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TabsContent>

        <TabsContent value="stock" className="mt-4 space-y-6">
          {d.collected.length > 0 && (
            <div>
              <h3 className="mb-2 font-medium">
                {lang === "si"
                  ? "ශ්‍රී ලංකා එකතු කිරීමේ මධ්‍යස්ථානයට ලැබුණු භාණ්ඩ"
                  : lang === "ta"
                    ? "இலங்கை சேகரிப்பு மையத்தில் பெறப்பட்ட பொருட்கள்"
                    : "Goods received at the Sri Lanka collection centre"}
              </h3>
              <table className="w-full text-sm">
                <tbody>
                  {d.collected.map((c) => (
                    <tr key={c.label} className="border-t">
                      <td className="py-1">{c.date}</td>
                      <td>{c.title}</td>
                      <td>
                        {lang === "si" ? "ලැබුණා" : lang === "ta" ? "பெறப்பட்டது" : "received"}{" "}
                        {c.received}
                        {c.damaged ? ` · ${c.damaged} ✗` : ""}
                      </td>
                      <td>
                        {c.passed === null ? "…" : `✓ ${c.passed}`} ·{" "}
                        {lang === "si" ? "යවා ඇත" : lang === "ta" ? "அனுப்பப்பட்டது" : "shipped"}{" "}
                        {c.shipped}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>{t("productName")}</th>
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
          <h3 className="font-medium">{t("shipments")}</h3>
          {d.shipments.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("nothingYet")}</p>
          ) : (
            <ul className="text-sm">
              {d.shipments.map((s) => (
                <li key={s.id}>
                  {date(s.createdAt)} · {s.status}
                  {s.trackingRef ? ` · ${s.trackingRef}` : ""}
                  {s.receivedAt ? ` · ${date(s.receivedAt)}` : ""}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="earnings" className="mt-4 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
            <div>
              <p className="text-sm text-muted-foreground">
                {lang === "si"
                  ? "ඔබට තවම ගෙවිය යුතු ශේෂය"
                  : lang === "ta"
                    ? "உங்களுக்கு இன்னும் செலுத்த வேண்டிய தொகை"
                    : "Balance still to be paid to you"}
              </p>
              <p className="text-2xl font-medium">
                {d.outstanding.length
                  ? d.outstanding
                      .map((o) => `${o.currency} ${(o.amountMinor / 100).toFixed(2)}`)
                      .join(" · ")
                  : "0.00"}
              </p>
            </div>
            <a
              href={`/artisan-statement?lang=${lang}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border px-4 py-3 text-base font-medium"
            >
              {lang === "si"
                ? "මගේ ප්‍රකාශය මුද්‍රණය කරන්න"
                : lang === "ta"
                  ? "எனது அறிக்கையை அச்சிடுக"
                  : "Print my statement"}
            </a>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>{t("month")}</th>
                <th>{t("sold")}</th>
                <th>{t("earned")}</th>
              </tr>
            </thead>
            <tbody>
              {d.earnings.length === 0 ? (
                <tr>
                  <td className="py-2 text-muted-foreground" colSpan={3}>
                    {t("nothingYet")}
                  </td>
                </tr>
              ) : (
                d.earnings.map((e) => (
                  <tr key={e.month + e.currency} className="border-t">
                    <td className="py-2">{e.month}</td>
                    <td>{e.quantity}</td>
                    <td>{money(e.amountMinor, e.currency)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <h3 className="font-medium">{t("settlements")}</h3>
          {d.settlements.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("nothingYet")}</p>
          ) : (
            <ul className="text-sm">
              {d.settlements.map((s) => (
                <li key={s.id}>
                  {date(s.periodStart)}–{date(s.periodEnd)} · {statusText(lang, s.status)} ·{" "}
                  {t("paid")} {money(s.paidMinor, s.currency)}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="messages" className="mt-4">
          <Messages
            lang={lang}
            messages={d.messages}
            onSend={(body) => run(() => sendSupplierMessage({ data: { body } }))}
          />
        </TabsContent>
      </Tabs>
    </div>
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
