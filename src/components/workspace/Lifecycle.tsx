import { EmptyState } from "./WorkspaceShell";

export const LIFECYCLE_LABELS: Record<string, string> = {
  atArtisan: "At artisan",
  awaitingLocalInspection: "SL: to inspect",
  approvedForExport: "SL: ready to ship",
  allocated: "In a shipment",
  dispatched: "Dispatched",
  inTransit: "In transit",
  ukInspection: "UK: to inspect",
  available: "UK: available",
  reserved: "Reserved",
  picked: "Packed",
  sold: "Sold",
  adjusted: "Adjusted",
};
export const LIFECYCLE_KEYS = Object.keys(LIFECYCLE_LABELS);
type Row = { productId: string; title: string; artisan: string } & Record<string, number | string>;

/** One row per product across the whole journey, from artisan to customer. Only "UK: available" can be sold. */
export function LifecycleTable({
  rows,
  showArtisan = true,
  labels = LIFECYCLE_LABELS,
  empty = "No stock recorded yet.",
}: {
  rows: Row[];
  showArtisan?: boolean;
  labels?: Record<string, string>;
  empty?: string;
}) {
  if (!rows.length) return <EmptyState title={empty} />;
  const totals = Object.fromEntries(
    LIFECYCLE_KEYS.map((k) => [k, rows.reduce((s, r) => s + Number(r[k] ?? 0), 0)]),
  );
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[900px] text-sm">
        <thead className="bg-secondary/50 text-left">
          <tr>
            <th className="px-3 py-2">Product</th>
            {LIFECYCLE_KEYS.map((k) => (
              <th
                key={k}
                className={`px-2 py-2 text-right font-medium ${k === "available" ? "text-primary" : ""}`}
              >
                {labels[k]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.productId} className="border-t">
              <td className="px-3 py-2">
                {r.title}
                {showArtisan && (
                  <span className="block text-xs text-muted-foreground">{r.artisan}</span>
                )}
              </td>
              {LIFECYCLE_KEYS.map((k) => (
                <td
                  key={k}
                  className={`px-2 py-2 text-right tabular-nums ${Number(r[k]) ? "" : "text-muted-foreground/50"} ${k === "available" ? "font-medium" : ""}`}
                >
                  {Number(r[k] ?? 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t bg-secondary/30 font-medium">
            <td className="px-3 py-2">Total</td>
            {LIFECYCLE_KEYS.map((k) => (
              <td key={k} className="px-2 py-2 text-right tabular-nums">
                {totals[k]}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
