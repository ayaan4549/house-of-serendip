import { seo } from "@/modules/content/seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero, Notice } from "@/components/site/bits";
import { useMakers } from "@/modules/catalogue/catalogue-context";
export const Route = createFileRoute("/artisans/")({
  head: ({ matches }) => seo(matches, "seoArtisansTitle", "seoArtisansDescription"),
  component: Artisans,
});
function Artisans() {
  const MAKERS = useMakers();
  return (
    <main>
      <PageHero
        eyebrow="Meet our artisans"
        title="The hands behind the craft"
        intro="Discover the craft traditions and makers from across Sri Lanka that we work with."
      />
      <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        {MAKERS.some((m) => m.mode === "demo") && (
          <Notice title="Illustrative maker content">
            Profiles marked “Illustrative example” are fictional studio examples, not actual people
            or verified partners. Personal stories are added only with informed consent.
          </Notice>
        )}
        {MAKERS.length === 0 && (
          <p className="mt-4 text-muted-foreground">
            We are welcoming our first artisans. Their stories will appear here, shared with their
            consent.
          </p>
        )}
        <div className="mt-8 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
          {MAKERS.map((m) => (
            <article key={m.id} className="border bg-card">
              {m.image && (
                <img
                  src={m.image}
                  alt={m.mode === "demo" ? m.title + " — illustrative scene" : m.title}
                  className="aspect-[4/3] w-full object-cover"
                  loading="lazy"
                />
              )}
              <div className="p-5">
                {m.mode === "demo" && (
                  <p className="eyebrow text-gold-deep">Illustrative example</p>
                )}
                <h2 className="mt-2 text-2xl">
                  <Link to="/artisans/$slug" params={{ slug: m.id }} className="hover:text-primary">
                    {m.title}
                  </Link>
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{m.craft}</p>
                <p className="mt-4 line-clamp-4 text-sm leading-relaxed">{m.story}</p>
                <Link
                  to="/artisans/$slug"
                  params={{ slug: m.id }}
                  className="mt-4 inline-block text-sm font-medium text-primary underline underline-offset-4"
                >
                  See their page<span className="sr-only">: {m.title}</span>
                </Link>
              </div>
            </article>
          ))}
        </div>
        <Link
          to="/artisan"
          search={{ lang: "en" }}
          className="mt-10 inline-flex bg-primary px-5 py-3 font-semibold text-primary-foreground"
        >
          Join as an artisan
        </Link>
      </div>
    </main>
  );
}
