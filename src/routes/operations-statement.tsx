import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { StatementView, type StatementLang } from "@/modules/artisan/Statement";
import { opsArtisanStatement } from "@/server/api";

export const Route = createFileRoute("/operations-statement")({
  validateSearch: (s: Record<string, unknown>) => ({
    id: typeof s["id"] === "string" ? s["id"] : "",
    lang: (["en", "si", "ta"].includes(String(s["lang"])) ? s["lang"] : "en") as StatementLang,
  }),
  head: () => ({
    meta: [
      { title: "Artisan statement | House of Serendip" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

function Page() {
  const { id, lang } = Route.useSearch();
  const [res, setRes] = useState<Awaited<ReturnType<typeof opsArtisanStatement>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    opsArtisanStatement({ data: { id } })
      .then(setRes)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Not available."));
  }, [id]);
  if (error) return <p className="p-8">{error}</p>;
  if (!res) return <p className="p-8">…</p>;
  return (
    <StatementView
      data={res.data}
      name={`${res.name}${res.business !== res.name ? ` — ${res.business}` : ""}`}
      lang={lang}
    />
  );
}
