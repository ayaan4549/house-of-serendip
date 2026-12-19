import { createFileRoute, Link } from "@tanstack/react-router";
import { artisanCopy, artisanLocales, type ArtisanLocale } from "@/modules/artisan/locales";
export const Route = createFileRoute("/artisan")({
  validateSearch: (s: Record<string, unknown>) => ({
    lang: artisanLocales.includes(s["lang"] as ArtisanLocale)
      ? (s["lang"] as ArtisanLocale)
      : ("en" as const),
  }),
  component: Artisan,
});
function Artisan() {
  const { lang } = Route.useSearch();
  const navigate = Route.useNavigate();
  const t = artisanCopy[lang];
  return (
    <main className="mx-auto max-w-5xl px-5 py-12 md:py-20" lang={lang}>
      <div className="flex flex-wrap gap-2" aria-label="Language">
        {artisanLocales.map((l) => (
          <button
            key={l}
            lang={l}
            onClick={() => void navigate({ search: { lang: l } })}
            aria-pressed={l === lang}
            className={
              "min-h-11 border px-4 " +
              (l === lang ? "bg-primary text-primary-foreground" : "bg-card")
            }
          >
            {artisanCopy[l].name}
          </button>
        ))}
      </div>
      <h1 className="mt-8 text-5xl">{t.title}</h1>
      <p className="mt-4 text-lg">{t.intro}</p>
      <p className="mt-6 border bg-secondary/50 p-4">{t.status}</p>
      <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {t.sections.map((s) => (
          <li className="border bg-card p-5 text-lg" key={s}>
            {s}
          </li>
        ))}
      </ul>
      <Link to="/artisans" className="mt-8 inline-block underline">
        {t.back}
      </Link>
    </main>
  );
}
