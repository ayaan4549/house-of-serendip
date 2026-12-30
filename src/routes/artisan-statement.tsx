import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { StatementView, type StatementLang } from "@/modules/artisan/Statement";
import { getSupplierDashboard } from "@/server/api";

export const Route = createFileRoute("/artisan-statement")({
  validateSearch: (s: Record<string, unknown>) => ({
    lang: (["en", "si", "ta"].includes(String(s["lang"])) ? s["lang"] : "en") as StatementLang,
  }),
  head: () => ({
    meta: [{ title: "Statement | House of Serendip" }, { name: "robots", content: "noindex" }],
  }),
  component: Page,
});

function Page() {
  const { lang } = Route.useSearch();
  const [data, setData] = useState<Awaited<ReturnType<typeof getSupplierDashboard>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getSupplierDashboard()
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Please sign in."));
  }, []);
  if (error) return <p className="p-8">{error}</p>;
  if (!data) return <p className="p-8">…</p>;
  return (
    <StatementView data={data} name={String(data.profile?.["display_name"] ?? "")} lang={lang} />
  );
}
