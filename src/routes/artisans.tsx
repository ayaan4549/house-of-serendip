import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero, Notice } from "@/components/site/bits";
import { useMakers } from "@/modules/catalogue/catalogue-context";
export const Route = createFileRoute("/artisans")({ component: Artisans });
function Artisans() {
  const MAKERS = useMakers();
  return (
    <main>
      <PageHero
        eyebrow="Meet our artisans"
        title="The hands behind the craft"
        intro="Discover craft traditions and the types of makers we hope to welcome from across Sri Lanka."
      />
      <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        <Notice title="Illustrative maker content">
          These are fictional studio examples, not actual people or verified partners. Documentary
          videos and personal stories will be added only with informed consent.
        </Notice>
        <div className="mt-8 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
          {MAKERS.map((m) => (
            <article key={m.id} className="border bg-card">
              {m.image && (
                <img
                  src={m.image}
                  alt={m.title + " — illustrative scene"}
                  className="aspect-[4/3] w-full object-cover"
                  loading="lazy"
                />
              )}
              <div className="p-5">
                <p className="eyebrow text-gold-deep">Illustrative example</p>
                <h2 className="mt-2 text-2xl">{m.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{m.craft}</p>
                <p className="mt-4 text-sm leading-relaxed">{m.story}</p>
              </div>
            </article>
          ))}
        </div>
        <Link
          to="/artisan"
          search={{ lang: "en" }}
          className="mt-10 inline-flex bg-primary px-5 py-3 font-semibold text-primary-foreground"
        >
          Explore the artisan portal
        </Link>
      </div>
    </main>
  );
}
