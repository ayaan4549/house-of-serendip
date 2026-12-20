import { createFileRoute } from "@tanstack/react-router";
import { artisanLocales, type ArtisanLocale } from "@/modules/artisan/locales";
import { PortalWorkspace } from "@/modules/artisan/PortalWorkspace";
import { SupplierPortal } from "@/modules/artisan/SupplierPortal";
import { getSession } from "@/server/api";
export const Route = createFileRoute("/artisan")({
  validateSearch: (s: Record<string, unknown>) => ({
    lang: artisanLocales.includes(s["lang"] as ArtisanLocale)
      ? (s["lang"] as ArtisanLocale)
      : ("en" as const),
  }),
  head: () => ({
    meta: [
      { title: "Supplier portal | House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: () => getSession(),
  staleTime: 0,
  component: Artisan,
});
function Artisan() {
  const { lang } = Route.useSearch(),
    navigate = Route.useNavigate();
  const session = Route.useLoaderData();
  const setLang = (l: ArtisanLocale) => void navigate({ search: { lang: l } });
  // With a database attached this is the real supplier portal; otherwise the original demonstration.
  if (!session.databaseReady) return <PortalWorkspace lang={lang} setLang={setLang} />;
  return (
    <SupplierPortal
      lang={lang}
      setLang={setLang}
      signedIn={!!session.user}
      role={session.user?.role ?? null}
    />
  );
}
