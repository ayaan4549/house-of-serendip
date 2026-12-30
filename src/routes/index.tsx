import { useSiteCopy } from "@/modules/content/site-copy-context";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, HandHeart, Globe2, Sprout } from "lucide-react";
import hero from "@/assets/hero-1600.webp";
import heroSmall from "@/assets/hero-800.webp";
import coast from "@/assets/story-coast.jpg";
import { collectionCopy } from "@/modules/catalogue/collections";
import { useCollections, useMakers, useProducts } from "@/modules/catalogue/catalogue-context";
import { ProductCard } from "@/components/site/product-card";
import { seo } from "@/modules/content/seo";

export const Route = createFileRoute("/")({
  head: ({ matches }) => seo(matches, "seoHomeTitle"),
  component: Home,
});
const cta =
  "inline-flex min-h-12 items-center justify-center gap-2 bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-teal-deep";
function Home() {
  const PRODUCTS = useProducts();
  const MAKERS = useMakers();
  const collections = useCollections();
  const WEBSITE_COPY = useSiteCopy();
  const featured = (
    PRODUCTS.some((p) => p.featured) ? PRODUCTS.filter((p) => p.featured) : PRODUCTS
  ).slice(0, 4);
  const makersWithImages = MAKERS.filter((m) => m.image);
  return (
    <main>
      <section className="relative isolate overflow-hidden bg-teal-deep text-primary-foreground">
        <img
          src={WEBSITE_COPY.homeHeroImage || hero}
          srcSet={WEBSITE_COPY.homeHeroImage ? undefined : `${heroSmall} 800w, ${hero} 1536w`}
          sizes="100vw"
          alt={
            WEBSITE_COPY.homeHeroImage
              ? "Sri Lankan handmade craft from House of Serendip"
              : "Illustrative arrangement of Sri Lankan-inspired textiles, baskets and carved objects"
          }
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[60%_center]"
          fetchPriority="high"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-teal-deep via-teal-deep/75 to-transparent max-sm:bg-teal-deep/65" />
        <div className="mx-auto flex min-h-[510px] max-w-7xl items-center px-6 py-20 sm:min-h-[610px] lg:px-12">
          <div className="max-w-xl">
            <p className="eyebrow text-gold">{WEBSITE_COPY.homeEyebrow}</p>
            <h1 className="mt-5 text-5xl leading-[1.04] sm:text-7xl">
              {WEBSITE_COPY.homeTitle}
              <br />
              {WEBSITE_COPY.homeTitleSecond}
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-primary-foreground/90">
              {WEBSITE_COPY.homeIntro}
            </p>
            <Link
              to="/shop"
              search={{ category: "all", q: "", sort: "featured" }}
              className="mt-8 inline-flex min-h-12 items-center gap-3 bg-gold px-7 py-3 font-semibold text-gold-foreground hover:bg-primary-foreground"
            >
              {WEBSITE_COPY.homeCta} <ArrowRight size={18} />
            </Link>
            {!WEBSITE_COPY.homeHeroImage && WEBSITE_COPY.homeImageNote && (
              <p className="mt-6 text-xs text-primary-foreground/80">
                {WEBSITE_COPY.homeImageNote}
              </p>
            )}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-gold-deep">Explore by craft</p>
            <h2 className="mt-2 text-4xl lg:text-5xl">The collections</h2>
          </div>
          <Link
            to="/shop"
            search={{ category: "all", q: "", sort: "featured" }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4"
          >
            View all collections <ArrowRight size={16} />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4">
          {collections.map((c) => {
            const copy = collectionCopy(c);
            return (
              <Link
                key={c.id}
                to="/collections/$slug"
                params={{ slug: c.slug }}
                search={{ q: "", sort: "featured" }}
                className="group"
              >
                <div className="overflow-hidden bg-secondary">
                  {c.image ? (
                    <img
                      src={c.image}
                      alt={copy.imageAlt ?? copy.title}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[4/5] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex aspect-[4/5] items-center justify-center bg-teal-deep p-4 text-center text-primary-foreground">
                      <div className="w-full border border-gold/50 px-2 py-8">
                        <p className="eyebrow text-gold">Coming soon</p>
                        <p className="mt-2 font-serif text-2xl">Original art</p>
                      </div>
                    </div>
                  )}
                </div>
                <h3 className="mt-3 flex items-center justify-between gap-2 text-xl">
                  {copy.title}
                  <ArrowRight size={14} />
                </h3>
              </Link>
            );
          })}
        </div>
      </section>
      <section className="bg-secondary/50">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 lg:grid-cols-2 lg:px-8 lg:py-20">
          <img
            src={WEBSITE_COPY.homePurposeImage || coast}
            alt={
              WEBSITE_COPY.homePurposeImage
                ? WEBSITE_COPY.homePurposeHeading
                : "Illustrative Sri Lankan coastal landscape"
            }
            loading="lazy"
            decoding="async"
            className="aspect-[5/4] w-full object-cover"
          />
          <div className="lg:px-10">
            <p className="eyebrow text-gold-deep">Our purpose</p>
            <h2 className="mt-3 text-4xl lg:text-5xl">{WEBSITE_COPY.homePurposeHeading}</h2>
            <p className="mt-5 leading-relaxed text-muted-foreground">{WEBSITE_COPY.homePurpose}</p>
            <Link to="/about" className={cta + " mt-7"}>
              Read our story <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-20">
          <div className="mb-8">
            <p className="eyebrow text-gold-deep">{WEBSITE_COPY.homeProductsEyebrow}</p>
            <h2 className="mt-2 text-4xl lg:text-5xl">{WEBSITE_COPY.homeProductsHeading}</h2>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-6">
            {featured.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </section>
      )}
      {makersWithImages.length > 0 && (
        <section className="bg-card border-y">
          <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-20">
            <div className="mb-8">
              <p className="eyebrow text-gold-deep">People behind the craft</p>
              <h2 className="mt-2 text-4xl">{WEBSITE_COPY.homeMakersHeading}</h2>
              {WEBSITE_COPY.homeMakersNote && (
                <p className="mt-3 text-muted-foreground">{WEBSITE_COPY.homeMakersNote}</p>
              )}
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {makersWithImages.map((m) => (
                <Link to="/artisans/$slug" params={{ slug: m.id }} key={m.id} className="group">
                  <img
                    src={m.image}
                    alt={m.mode === "demo" ? m.title + " — illustrative scene" : m.title}
                    className="aspect-[4/3] w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                  <h3 className="mt-4 text-2xl">{m.craft}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Discover the craft <ArrowRight className="inline" size={14} />
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
      <section className="mx-auto grid max-w-7xl gap-9 px-5 py-14 text-center md:grid-cols-3 lg:py-20">
        {[
          [HandHeart, "Fair opportunity", "Inclusive access for makers from every community."],
          [
            Globe2,
            "International reach",
            "A retail and wholesale platform for UK and European buyers.",
          ],
          [
            Sprout,
            "Respect for craft",
            "Provenance, consent and transparent terms are our commitments.",
          ],
        ].map(([Icon, title, copy]) => {
          const Symbol = Icon as typeof HandHeart;
          return (
            <div key={String(title)}>
              <Symbol className="mx-auto text-gold-deep" size={28} />
              <h3 className="mt-4 text-2xl">{String(title)}</h3>
              <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">{String(copy)}</p>
            </div>
          );
        })}
      </section>
      <section className="bg-secondary">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-12 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <h2 className="text-3xl lg:text-4xl">{WEBSITE_COPY.homeClosingHeading}</h2>
            <p className="mt-2 text-muted-foreground">{WEBSITE_COPY.homeClosingText}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/artisan" search={{ lang: "en" }} className={cta}>
              For artisans
            </Link>
            <Link
              to="/wholesale"
              className="inline-flex min-h-12 items-center border border-primary px-6 py-3 text-sm font-semibold text-primary"
            >
              For trade buyers
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
