import { createFileRoute } from "@tanstack/react-router";
import { artisanLocales, type ArtisanLocale } from "@/modules/artisan/locales";
import { PortalWorkspace } from "@/modules/artisan/PortalWorkspace";
export const Route = createFileRoute("/artisan")({
  validateSearch: (s: Record<string, unknown>) => ({
    lang: artisanLocales.includes(s["lang"] as ArtisanLocale)
      ? (s["lang"] as ArtisanLocale)
      : ("en" as const),
  }),
  head: () => ({
    meta: [
      { title: "Artisan portal demonstration | House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Artisan,
});
function Artisan() {
  const { lang } = Route.useSearch(),
    navigate = Route.useNavigate();
  return <PortalWorkspace lang={lang} setLang={(l) => void navigate({ search: { lang: l } })} />;
}
