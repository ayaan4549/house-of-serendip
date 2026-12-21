// Printable artisan statement: products, stock, Sri Lanka collections, sales, earnings, settlements and
// balance. The same view for the artisan and for operations staff. No retail prices, costs or margins.
import { LetterheadDocument, LetterheadTitle } from "@/components/Letterhead";
import { statusText, supplierText } from "./supplier-copy";
import type { getSupplierDashboard } from "@/server/api";

type Data = Awaited<ReturnType<typeof getSupplierDashboard>>;
export type StatementLang = "en" | "si" | "ta";

const L = {
  title: ["Supplier statement", "සැපයුම්කරු ප්‍රකාශය", "விநியோகஸ்தர் அறிக்கை"],
  printed: ["Printed", "මුද්‍රණය කළ දිනය", "அச்சிட்ட திகதி"],
  products: [
    "Products and stock in the UK",
    "UK හි නිෂ්පාදන සහ තොගය",
    "UK-இல் உள்ள தயாரிப்புகளும் இருப்பும்",
  ],
  product: ["Product", "නිෂ්පාදනය", "தயாரிப்பு"],
  status: ["Status", "තත්ත්වය", "நிலை"],
  price: ["Agreed price", "එකඟ වූ මිල", "ஒப்புக்கொண்ட விலை"],
  available: ["Available", "ලබා ගත හැකි", "கிடைக்கிறது"],
  reserved: ["Reserved", "වෙන් කළ", "ஒதுக்கப்பட்டது"],
  sold: ["Sold", "විකුණූ", "விற்கப்பட்டது"],
  collected: [
    "Goods received in Sri Lanka",
    "ශ්‍රී ලංකාවේදී ලැබුණු භාණ්ඩ",
    "இலங்கையில் பெறப்பட்ட பொருட்கள்",
  ],
  date: ["Date", "දිනය", "திகதி"],
  received: ["Received", "ලැබුණු", "பெறப்பட்டது"],
  damaged: ["Damaged", "හානි වූ", "சேதமடைந்தது"],
  passed: ["Passed inspection", "පරීක්ෂාව සමත්", "ஆய்வில் தேர்ச்சி"],
  shipped: ["Shipped", "නැව්ගත කළ", "அனுப்பப்பட்டது"],
  earnings: [
    "Sales and earnings by month",
    "මාසික විකුණුම් සහ ඉපැයීම්",
    "மாதாந்திர விற்பனையும் வருவாயும்",
  ],
  month: ["Month", "මාසය", "மாதம்"],
  quantity: ["Quantity sold", "විකුණූ ප්‍රමාණය", "விற்ற அளவு"],
  amount: ["Earnings", "ඉපැයීම්", "வருவாய்"],
  settlements: ["Monthly settlements", "මාසික පියවීම්", "மாதாந்திர தீர்வுகள்"],
  period: ["Period", "කාලය", "காலம்"],
  paid: ["Paid", "ගෙවූ", "செலுத்தப்பட்டது"],
  balance: [
    "Balance still owed to you",
    "ඔබට තවමත් ගෙවිය යුතු ශේෂය",
    "உங்களுக்கு இன்னும் செலுத்த வேண்டிய இருப்பு",
  ],
  none: ["None yet.", "තවම නැත.", "இதுவரை இல்லை."],
  print: ["Print", "මුද්‍රණය කරන්න", "அச்சிடு"],
  note: [
    "This statement shows only your own records with House of Serendip.",
    "මෙම ප්‍රකාශයේ House of Serendip සමඟ ඔබගේ වාර්තා පමණක් දැක්වේ.",
    "இந்த அறிக்கை House of Serendip-இல் உள்ள உங்கள் சொந்தப் பதிவுகளை மட்டுமே காட்டுகிறது.",
  ],
} as const;
const IDX = { en: 0, si: 1, ta: 2 } as const;
const money = (minor: number | null, cur: string | null) =>
  minor === null
    ? "—"
    : `${cur ?? ""} ${(minor / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 })}`;

export function StatementView({
  data,
  name,
  lang,
}: {
  data: Data;
  name: string;
  lang: StatementLang;
}) {
  const t = (k: keyof typeof L) => L[k][IDX[lang]];
  const th = "border-b py-1 pr-3 text-left font-semibold";
  const td = "border-b py-1 pr-3";
  return (
    <LetterheadDocument
      docType={t("title")}
      reference={`Statement · ${new Date().toISOString().slice(0, 10)}`}
      actions={
        <button onClick={() => window.print()} className="rounded border px-4 py-2 text-base">
          {t("print")}
        </button>
      }
    >
      <LetterheadTitle>{t("title")}</LetterheadTitle>
      <p className="text-base">{name}</p>
      <p className="text-xs">
        {t("printed")}: {new Date().toLocaleDateString("en-GB")}
      </p>
      <p className="mt-2 text-xs">{t("note")}</p>

      <h2 className="mt-6 text-lg font-semibold">{t("products")}</h2>
      <table className="mt-2 w-full">
        <thead>
          <tr>
            <th className={th}>{t("product")}</th>
            <th className={th}>{t("status")}</th>
            <th className={th}>{t("price")}</th>
            <th className={th}>{t("available")}</th>
            <th className={th}>{t("reserved")}</th>
            <th className={th}>{t("sold")}</th>
          </tr>
        </thead>
        <tbody>
          {data.products.map((p) => (
            <tr key={p.id}>
              <td className={td}>{p.title}</td>
              <td className={td}>{p.status}</td>
              <td className={td}>{money(p.agreedMinor ?? null, p.agreedCurrency ?? null)}</td>
              <td className={td}>{p.available}</td>
              <td className={td}>{p.reserved}</td>
              <td className={td}>{p.sold}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!data.products.length && <p>{t("none")}</p>}

      <h2 className="mt-6 text-lg font-semibold">{t("collected")}</h2>
      {data.collected?.length ? (
        <table className="mt-2 w-full">
          <thead>
            <tr>
              <th className={th}>{t("date")}</th>
              <th className={th}>{t("product")}</th>
              <th className={th}>{t("received")}</th>
              <th className={th}>{t("damaged")}</th>
              <th className={th}>{t("passed")}</th>
              <th className={th}>{t("shipped")}</th>
            </tr>
          </thead>
          <tbody>
            {data.collected.map((c) => (
              <tr key={c.label}>
                <td className={td}>{c.date}</td>
                <td className={td}>
                  {c.title} <span className="text-xs">({c.label})</span>
                </td>
                <td className={td}>{c.received}</td>
                <td className={td}>{c.damaged}</td>
                <td className={td}>{c.passed ?? "—"}</td>
                <td className={td}>{c.shipped}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>{t("none")}</p>
      )}

      <h2 className="mt-6 text-lg font-semibold">{t("earnings")}</h2>
      {data.earnings.length ? (
        <table className="mt-2 w-full">
          <thead>
            <tr>
              <th className={th}>{t("month")}</th>
              <th className={th}>{t("quantity")}</th>
              <th className={th}>{t("amount")}</th>
            </tr>
          </thead>
          <tbody>
            {data.earnings.map((e) => (
              <tr key={e.month + e.currency}>
                <td className={td}>{e.month}</td>
                <td className={td}>{e.quantity}</td>
                <td className={td}>{money(e.amountMinor, e.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>{t("none")}</p>
      )}

      <h2 className="mt-6 text-lg font-semibold">{t("settlements")}</h2>
      {data.settlements.length ? (
        <table className="mt-2 w-full">
          <thead>
            <tr>
              <th className={th}>{t("period")}</th>
              <th className={th}>{t("status")}</th>
              <th className={th}>{t("paid")}</th>
            </tr>
          </thead>
          <tbody>
            {data.settlements.map((s) => (
              <tr key={s.id}>
                <td className={td}>
                  {s.periodStart?.slice(0, 10)} – {s.periodEnd?.slice(0, 10)}
                </td>
                <td className={td}>{statusText(lang, s.status)}</td>
                <td className={td}>{money(s.paidMinor, s.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>{t("none")}</p>
      )}

      {data.payouts.length > 0 && (
        <>
          <h2 className="mt-6 text-lg font-semibold">{supplierText(lang)("payments")}</h2>
          <table className="mt-2 w-full">
            <thead>
              <tr>
                <th className={th}>{supplierText(lang)("paidOn")}</th>
                <th className={th}>{supplierText(lang)("amount")}</th>
                <th className={th}>{supplierText(lang)("reference")}</th>
              </tr>
            </thead>
            <tbody>
              {data.payouts.map((p) => (
                <tr key={p.reference + p.paidOn}>
                  <td className={td}>{p.paidOn}</td>
                  <td className={td}>{money(p.amountLkrMinor, "LKR")}</td>
                  <td className={td}>{p.reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2 className="mt-6 text-lg font-semibold">{t("balance")}</h2>
      {data.outstanding?.length ? (
        <ul className="mt-1 text-base">
          {data.outstanding.map((o) => (
            <li key={o.currency}>
              <strong>{money(o.amountMinor, o.currency)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t("none")}</p>
      )}
    </LetterheadDocument>
  );
}
