import { COMPANY } from "@/lib/company";
import type { ReactNode } from "react";

/**
 * The approved House of Serendip corporate letterhead, reproduced from the partnership agreement, artisan
 * agreement and operations checklist (artwork, fonts and colours taken from the approved PDF). Do not
 * restyle: every generated document uses this. The header and footer repeat on each printed page.
 */
const TEAL = "#103E3C";
const GREY = "#526862";
const GOLD = "#AE8850";
const LINE = "#D5DDDD";

const FONTS = `
@font-face{font-family:"HOS Playfair";src:url(/letterhead/playfair-display.woff2) format("woff2");font-weight:400;font-display:block}
@font-face{font-family:"HOS DejaVu";src:url(/letterhead/dejavu-sans.woff2) format("woff2");font-weight:400;font-display:block}
@font-face{font-family:"HOS DejaVu";src:url(/letterhead/dejavu-sans-bold.woff2) format("woff2");font-weight:700;font-display:block}
.hos-lh{font-family:"HOS DejaVu","DejaVu Sans",Verdana,sans-serif;color:#1d2b29;background:#fff}
.hos-lh table.hos-lh-page{width:100%;border-collapse:collapse}
.hos-lh thead{display:table-header-group}.hos-lh tfoot{display:table-footer-group}
@media (max-width:639px){.hos-lh table.hos-lh-page{table-layout:fixed}.hos-lh table.hos-lh-page table{display:block;max-width:100%;overflow-x:auto}}@media print{@page{size:A4;margin:12mm 17mm 10mm}.hos-lh .hos-lh-actions{display:none}.hos-lh table.hos-lh-page{height:274mm}.hos-lh tbody td{vertical-align:top}}
`;

export function LetterheadDocument({
  docType,
  reference,
  status,
  actions,
  children,
}: {
  /** Shown under "UNITED KINGDOM / SRI LANKA", e.g. "Goods received note". */
  docType: string;
  /** Document reference, shown in gold and in the footer, e.g. "HOS-SUP-01" or a GRN number. */
  reference: string;
  /** Optional status before the reference, e.g. "DRAFT". */
  status?: string | undefined;
  /** Screen-only buttons such as Print. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const goldLine = [status, reference].filter(Boolean).join("  •  ").toUpperCase();
  return (
    <div className="hos-lh mx-auto max-w-[210mm] p-[4mm] text-[10pt] sm:p-[12mm] print:max-w-none print:p-0">
      <style>{FONTS}</style>
      {actions && <div className="hos-lh-actions mb-4 flex justify-end gap-2">{actions}</div>}
      <table className="hos-lh-page">
        <thead>
          <tr>
            <td>
              <header
                className="mb-[6mm] flex flex-wrap items-start justify-between gap-4 pb-[4mm] sm:flex-nowrap"
                style={{ borderBottom: `1pt solid ${GOLD}` }}
              >
                <div className="flex items-center gap-[5mm]">
                  <img
                    src="/letterhead/logo.png"
                    alt="House of Serendip"
                    style={{ width: "17mm", height: "17mm" }}
                  />
                  <div>
                    <p
                      style={{
                        fontFamily: '"HOS Playfair", "Playfair Display", Georgia, serif',
                        fontSize: "24pt",
                        lineHeight: 1.05,
                        color: TEAL,
                      }}
                    >
                      House of Serendip
                    </p>
                    <p style={{ fontSize: "7.5pt", color: GREY, marginTop: "2pt" }}>
                      ROOTED IN SRI LANKA. CONNECTED TO THE WORLD.
                    </p>
                  </div>
                </div>
                <div className="text-right" style={{ lineHeight: 1.7 }}>
                  <p style={{ fontSize: "8.5pt", fontWeight: 700, color: TEAL }}>
                    UNITED KINGDOM&nbsp;&nbsp;/&nbsp;&nbsp;SRI LANKA
                  </p>
                  <p style={{ fontSize: "8pt", color: GREY }}>{docType}</p>
                  <p style={{ fontSize: "8pt", fontWeight: 700, color: GOLD }}>{goldLine}</p>
                </div>
              </header>
            </td>
          </tr>
        </thead>
        <tfoot>
          <tr>
            <td>
              <footer className="mt-[6mm]" style={{ fontSize: "7.5pt", lineHeight: 1.6 }}>
                <div
                  className="grid grid-cols-2 pt-[3mm]"
                  style={{ borderTop: `0.75pt solid ${GOLD}` }}
                >
                  <div className="pr-[5mm]" style={{ borderRight: `0.75pt solid ${LINE}` }}>
                    <p style={{ fontWeight: 700, color: TEAL }}>
                      UNITED KINGDOM&nbsp;&nbsp;|&nbsp;&nbsp;HOUSE OF SERENDIP
                    </p>
                    <p style={{ color: TEAL }}>
                      A trading name of {COMPANY.name}, registered in {COMPANY.registeredIn} no.{" "}
                      {COMPANY.number}
                    </p>
                    <p style={{ color: GREY }}>Registered office: {COMPANY.office}</p>
                    <p style={{ color: GREY }}>1/2, 165 Earl Street, Glasgow, G14 0DB, UK</p>
                    <p style={{ color: GREY }}>info@houseofserendip.com</p>
                  </div>
                  <div className="pl-[5mm]">
                    <p style={{ fontWeight: 700, color: TEAL }}>
                      SRI LANKA&nbsp;&nbsp;|&nbsp;&nbsp;OPERATIONS PARTNER
                    </p>
                    <p style={{ color: TEAL }}>Lakshan Expo Ceylon International (Pvt) Ltd</p>
                    <p style={{ color: GREY }}>No. 6A 1/1, Pirivena Mawatha, Mount Lavinia,</p>
                    <p style={{ color: GREY }}>
                      10370, Sri Lanka&nbsp;&nbsp;|&nbsp;&nbsp;PV00344273
                    </p>
                  </div>
                </div>
                <div
                  className="mt-[3mm] flex justify-between pt-[2mm]"
                  style={{ borderTop: `0.75pt solid ${LINE}` }}
                >
                  <span style={{ fontWeight: 700, color: TEAL }}>houseofserendip.com</span>
                  <span style={{ color: GREY }}>{reference}</span>
                </div>
              </footer>
            </td>
          </tr>
        </tfoot>
        <tbody>
          <tr>
            <td className="align-top">{children}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** Document title in the letterhead's heading style. */
export function LetterheadTitle({ children }: { children: ReactNode }) {
  return (
    <h1
      style={{
        fontFamily: '"HOS DejaVu", "DejaVu Sans", Verdana, sans-serif',
        fontWeight: 700,
        fontSize: "18pt",
        color: TEAL,
        marginBottom: "3mm",
      }}
    >
      {children}
    </h1>
  );
}
