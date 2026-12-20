import { useRetail } from "@/modules/commerce/RetailProvider";
import type { ArtisanLocale } from "@/modules/artisan/locales";
import type { Currency } from "@/modules/commerce/model";
import { supplierStatement } from "./finance";
import { downloadCsv } from "./export";

const copy = {
  title: ["Monthly settlement ledger", "මාසික පියවීම් ලේඛනය", "மாதாந்திர தீர்வுப் பதிவேடு"],
  demo: [
    "Demonstration only — no money transferred. Translations pending native-speaker review.",
    "ආදර්ශයක් පමණි — මුදල් මාරු කර නැත.",
    "மாதிரி மட்டும் — பணம் பரிமாற்றப்படவில்லை.",
  ],
  month: ["Statement month", "ප්‍රකාශන මාසය", "அறிக்கை மாதம்"],
  opening: ["Opening balance", "ආරම්භක ශේෂය", "தொடக்க இருப்பு"],
  earned: ["Earnings", "ආදායම", "வருமானம்"],
  returns: ["Returns", "ආපසු ලැබීම්", "திருப்பங்கள்"],
  deductions: ["Net deductions", "ශුද්ධ අඩු කිරීම්", "நிகர கழிவுகள்"],
  paid: ["Simulated payments", "ආදර්ශ ගෙවීම්", "மாதிரி கொடுப்பனவுகள்"],
  closing: ["Closing balance", "අවසාන ශේෂය", "இறுதி இருப்பு"],
  current: ["Current balance", "වත්මන් ශේෂය", "தற்போதைய இருப்பு"],
  recovery: [
    "Negative balance = recovery credit, not a payout.",
    "ඍණ ශේෂය = අයකරගත යුතු මුදල; ගෙවීමක් නොවේ.",
    "எதிர்மறை இருப்பு = மீட்க வேண்டிய தொகை; கொடுப்பனவு அல்ல.",
  ],
  entries: ["Your ledger entries", "ඔබේ ලේඛන සටහන්", "உங்கள் பதிவேட்டு உள்ளீடுகள்"],
  empty: ["No ledger entries this month.", "මෙම මාසයේ සටහන් නැත.", "இம்மாதத்தில் பதிவுகள் இல்லை."],
  settlements: ["Settlement progress", "පියවීම් ප්‍රගතිය", "தீர்வு முன்னேற்றம்"],
  approved: ["Approved (demo)", "අනුමත (ආදර්ශ)", "அங்கீகரிக்கப்பட்டது (மாதிரி)"],
  recorded: ["Recorded (demo)", "සටහන් කළ (ආදර්ශ)", "பதிவானது (மாதிரி)"],
  download: [
    "Download monthly ledger CSV",
    "මාසික ලේඛන CSV බාගන්න",
    "மாதாந்திர பதிவேடு CSV பதிவிறக்குக",
  ],
  quantity: ["Quantity", "ප්‍රමාණය", "அளவு"],
  rate: ["Agreed rate", "එකඟ මිල", "ஒப்பந்த விலை"],
  date: ["Date", "දිනය", "தேதி"],
  reference: ["Reference", "යොමුව", "குறிப்பு"],
  amount: ["Amount", "මුදල", "தொகை"],
  "purchase-accrual": ["Purchase acceptance", "මිලදී ගැනීම පිළිගැනීම", "கொள்முதல் ஏற்றுக்கொள்ளல்"],
  "consignment-accrual": ["Delivered sale", "බෙදා දුන් විකිණීම", "வழங்கப்பட்ட விற்பனை"],
  "consignment-return": ["Sale return", "විකුණුම් ආපසු ලැබීම", "விற்பனை திருப்பம்"],
  "supplier-payment": ["Demo payment", "ආදර්ශ ගෙවීම", "மாதிரி கொடுப்பனவு"],
  deduction: ["Deduction", "අඩු කිරීම", "கழிவு"],
  "deduction-reversal": ["Deduction reversal", "අඩු කිරීම අවලංගු කිරීම", "கழிவு மீள்பதிவு"],
} as const;
const money = (n: number, c: Currency) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: c }).format(n === 0 ? 0 : n / 100);
export function SupplierFinanceStatement({
  supplierId,
  lang,
  month,
  setMonth,
  months,
}: {
  supplierId: string;
  lang: ArtisanLocale;
  month: string;
  setMonth: (m: string) => void;
  months: string[];
}) {
  const { state } = useRetail();
  const t = (k: keyof typeof copy) => copy[k][lang === "si" ? 1 : lang === "ta" ? 2 : 0];
  const view = supplierStatement(state, supplierId, month);
  const type = (k: string) => (Object.hasOwn(copy, k) ? t(k as keyof typeof copy) : t("entries"));
  const product = (id: string | undefined) =>
    id
      ? (state.workspace.submissions.find((p) => p.id === id && p.supplierId === supplierId)
          ?.name ?? id)
      : "";
  const fields = [
    "opening",
    "earned",
    "returns",
    "deductions",
    "paid",
    "closing",
    "current",
  ] as const;
  return (
    <section className="rounded-xl border bg-card p-4 sm:p-6 space-y-4">
      <h2 className="font-sans text-xl font-semibold">{t("title")}</h2>
      <p className="text-sm text-muted-foreground">{t("demo")}</p>
      <label className="grid gap-1 text-sm">
        {t("month")}
        <select
          className="min-h-11 w-full border rounded-md bg-background px-3"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        >
          {months.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      {view.totals.map((r) => (
        <div className="border rounded-lg p-3 space-y-2" key={r.currency}>
          <h3 className="font-semibold">{r.currency}</h3>
          {fields.map((k) => (
            <div key={k} className="flex flex-wrap justify-between gap-2 text-sm">
              <span>{t(k)}</span>
              <strong>{money(r[k], r.currency)}</strong>
            </div>
          ))}
        </div>
      ))}
      <p className="text-sm">{t("recovery")}</p>
      <h3 className="font-semibold">{t("entries")}</h3>
      {!view.rows.length && <p>{t("empty")}</p>}
      {view.rows.map((r) => (
        <article key={r.id} className="rounded border p-3 text-sm space-y-1">
          <div className="flex flex-wrap justify-between gap-2">
            <strong>{type(r.kind)}</strong>
            <strong>{money(r.amount, r.currency)}</strong>
          </div>
          <p>
            {r.date} · {r.id}
          </p>
          {r.productId && (
            <p>
              {product(r.productId)} · {t("quantity")}: {r.quantity}
            </p>
          )}
          {r.agreed && (
            <p>
              {t("rate")}: {money(r.agreed.minor, r.agreed.currency)}
            </p>
          )}
        </article>
      ))}
      <h3 className="font-semibold">{t("settlements")}</h3>
      {!view.settlements.length && <p>{t("empty")}</p>}
      {view.settlements.map((r) => (
        <article className="rounded border p-3 text-sm" key={r.reference}>
          <strong>{t(r.status === "recorded" ? "recorded" : "approved")}</strong>
          <p>
            {r.reference} · {money(r.amount.minor, r.amount.currency)} {r.recorded ?? ""}
          </p>
        </article>
      ))}
      <button
        className="min-h-11 rounded-md border px-3 py-2 text-sm font-medium hover:bg-secondary"
        onClick={() =>
          downloadCsv("DEMO-ledger-" + supplierId + "-" + month + ".csv", [
            [t("demo"), supplierId, month],
            [t("reference"), t("date"), t("entries"), t("quantity"), t("rate"), t("amount")],
            ...view.rows.map((r) => [
              r.id,
              r.date,
              type(r.kind) + " " + product(r.productId),
              r.quantity,
              r.agreed ? money(r.agreed.minor, r.agreed.currency) : "",
              money(r.amount, r.currency),
            ]),
            ...view.totals.flatMap((r) => [
              [r.currency, ...fields.map(t)],
              [r.currency, ...fields.map((k) => money(r[k], r.currency))],
            ]),
            ...view.settlements.map((r) => [
              r.reference,
              t(r.status === "recorded" ? "recorded" : "approved"),
              money(r.amount.minor, r.amount.currency),
              r.recorded,
            ]),
          ])
        }
      >
        {t("download")}
      </button>
    </section>
  );
}
