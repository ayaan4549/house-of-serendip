import { createFileRoute, Link } from "@tanstack/react-router";
import { TradePublic } from "@/modules/trade/TradeWorkspace";
import { useCatalogue, useCollections } from "@/modules/catalogue/catalogue-context";
import { useSiteCopy } from "@/modules/content/site-copy-context";
import { collectionCopy } from "@/modules/catalogue/collections";
import { seo } from "@/modules/content/seo";

export const Route = createFileRoute("/wholesale")({
  head: ({ matches }) => seo(matches, "seoWholesaleTitle", "seoWholesaleDescription"),
  component: Wholesale,
});

function Wholesale() {
  return useCatalogue().source === "database" ? <LiveWholesale /> : <TradePublic />;
}

function LiveWholesale() {
  const copy = useSiteCopy();
  const collections = useCollections();
  return (
    <main>
      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-12 md:grid-cols-2 md:py-20">
          <div className="space-y-5">
            <p className="text-sm font-medium uppercase tracking-[.19em]">Wholesale & trade</p>
            <h1 className="whitespace-pre-line text-4xl leading-tight md:text-6xl">
              {copy.wholesaleTitle}
            </h1>
            <p className="max-w-lg text-lg opacity-90">{copy.wholesaleIntro}</p>
            <a
              href="/account?apply=trade"
              className="inline-flex rounded-md bg-background px-6 py-3 font-semibold text-foreground"
            >
              Apply for a trade account
            </a>
          </div>
          {copy.wholesaleImage && (
            <img
              className="aspect-[4/3] w-full rounded-xl object-cover"
              src={copy.wholesaleImage}
              alt="House of Serendip wholesale"
            />
          )}
        </div>
      </section>
      <section className="mx-auto max-w-4xl space-y-8 px-5 py-12">
        <div>
          <h2 className="text-3xl">How trade accounts work</h2>
          <p className="mt-3 whitespace-pre-line text-muted-foreground">{copy.wholesaleHow}</p>
        </div>
        {copy.wholesaleTerms && (
          <div>
            <h2 className="text-3xl">Trade terms</h2>
            <p className="mt-3 whitespace-pre-line text-muted-foreground">{copy.wholesaleTerms}</p>
          </div>
        )}
        <div>
          <h2 className="text-3xl">Where we supply</h2>
          <p className="mt-3 whitespace-pre-line text-muted-foreground">{copy.wholesaleMarkets}</p>
        </div>
        <div>
          <h2 className="text-3xl">Collections</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            {collections.map((c) => (
              <Link
                key={c.id}
                to="/collections/$slug"
                params={{ slug: c.slug }}
                search={{ q: "", sort: "featured" }}
                className="rounded-md border px-4 py-2 hover:bg-secondary"
              >
                {collectionCopy(c).title}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
