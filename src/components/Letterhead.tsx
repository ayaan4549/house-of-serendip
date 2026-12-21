import { BUSINESS, SRI_LANKA_PARTNER } from "@/lib/business";

/**
 * The House of Serendip letterhead for every printed document. Sri Lankan official documents also carry the
 * operations partner's details. If the approved letterhead artwork differs, change it here only.
 */
export function Letterhead({
  title,
  sriLanka = false,
  children,
}: {
  title: string;
  sriLanka?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-4 border-b-2 border-teal-deep pb-3 text-black">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/logo-mark-96.png" alt="" width={48} height={48} className="rounded-sm" />
          <div>
            <p className="font-serif text-xl leading-tight">{BUSINESS.brand}</p>
            <p className="text-[11px] leading-snug">{BUSINESS.address}</p>
            <p className="text-[11px] leading-snug">
              {BUSINESS.email} · {BUSINESS.website}
              {BUSINESS.companyLine ? ` · ${BUSINESS.companyLine}` : ""}
            </p>
          </div>
        </div>
        {children}
      </div>
      {sriLanka && (
        <p className="mt-2 text-[11px] leading-snug">
          Sri Lankan operations: {SRI_LANKA_PARTNER.name} · Reg. {SRI_LANKA_PARTNER.registration} ·{" "}
          {SRI_LANKA_PARTNER.address}
        </p>
      )}
      <h1 className="mt-3 font-serif text-2xl">{title}</h1>
    </header>
  );
}
