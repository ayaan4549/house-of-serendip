import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { opsGoodsReceivedNote } from "@/server/api";

export const Route = createFileRoute("/operations-grn")({
  validateSearch: (s: Record<string, unknown>) => ({
    id: typeof s["id"] === "string" ? s["id"] : "",
  }),
  head: () => ({
    meta: [
      { title: "Goods received note | House of Serendip" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

/** Goods received acknowledgement for the artisan, followed by one label per received line. No prices. */
function Page() {
  const { id } = Route.useSearch();
  const [n, setN] = useState<Awaited<ReturnType<typeof opsGoodsReceivedNote>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    opsGoodsReceivedNote({ data: { id } })
      .then(setN)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Not available."));
  }, [id]);
  if (error) return <p className="p-8">{error}</p>;
  if (!n) return <p className="p-8">…</p>;
  const td = "border-b py-1 pr-3";
  return (
    <article className="mx-auto max-w-3xl bg-white p-6 text-sm text-black">
      <div className="flex justify-between">
        <div>
          <img src="/logo-mark-96.png" alt="" width={48} height={48} className="mb-2 rounded-sm" />
          <h1 className="font-serif text-2xl">
            Goods received note · භාණ්ඩ ලැබීම් සටහන · பொருள் பெறுதல் குறிப்பு
          </h1>
          <p>
            {n.reference} · {n.collected_on} · {n.location}
          </p>
          <p>
            Artisan: <strong>{n.artisan}</strong> · Received by: {n.staff}
          </p>
        </div>
        <button onClick={() => window.print()} className="h-10 rounded border px-4 print:hidden">
          Print
        </button>
      </div>
      <table className="mt-4 w-full">
        <thead>
          <tr className="text-left">
            <th>Label</th>
            <th>Product</th>
            <th>Expected</th>
            <th>Received</th>
            <th>Damaged</th>
            <th>Missing</th>
            <th>Passed / failed</th>
          </tr>
        </thead>
        <tbody>
          {n.lines.map((l) => (
            <tr key={l.label}>
              <td className={`${td} font-mono`}>{l.label}</td>
              <td className={td}>{l.title}</td>
              <td className={td}>{l.expected}</td>
              <td className={td}>{l.received}</td>
              <td className={td}>{l.damaged}</td>
              <td className={td}>{l.missing}</td>
              <td className={td}>
                {l.passed === null ? "to inspect" : `${l.passed} / ${l.failed}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {n.note && <p className="mt-2">Note: {n.note}</p>}
      <div className="mt-10 grid grid-cols-2 gap-10">
        <p className="border-t pt-1">Artisan signature / අත්සන / கையொப்பம்</p>
        <p className="border-t pt-1">House of Serendip</p>
      </div>
      <h2 className="mt-10 break-before-page text-lg font-semibold print:mt-0">Labels</h2>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {n.lines.map((l) => (
          <div key={l.label} className="rounded border p-2 text-center">
            <p className="font-mono text-lg font-bold">{l.label}</p>
            <p className="text-xs">{l.title}</p>
            <p className="text-xs">{n.artisan}</p>
            <p className="text-xs">
              {n.reference} · qty {l.received - l.damaged}
            </p>
          </div>
        ))}
      </div>
    </article>
  );
}
