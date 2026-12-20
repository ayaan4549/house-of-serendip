import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, HandHeart, Globe2, Sprout } from "lucide-react";
import hero from "@/assets/hero-1600.webp";
import heroSmall from "@/assets/hero-800.webp";
import coast from "@/assets/story-coast.jpg";
import { PRODUCTS } from "@/data/products";
import { visibleCollections, collectionCopy } from "@/modules/catalogue/collections";
import { MAKERS } from "@/data/makers";
import { ProductCard } from "@/components/site/product-card";

export const Route = createFileRoute("/")({ component: Home });
const cta =
  "inline-flex min-h-12 items-center justify-center gap-2 bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-teal-deep";
function Home() {
  return (
    <main>
      <section className="relative isolate overflow-hidden bg-teal-deep text-primary-foreground">
        <img
          src={hero}
          srcSet={`${heroSmall} 800w, ${hero} 1536w`}
          sizes="100vw"
          alt="Illustrative arrangement of Sri Lankan-inspired textiles, baskets and carved objects"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[60%_center]"
          fetchPriority="high"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-teal-deep via-teal-deep/75 to-transparent max-sm:bg-teal-deep/65" />
        <div className="mx-auto flex min-h-[510px] max-w-7xl items-center px-6 py-20 sm:min-h-[610px] lg:px-12">
          <div className="max-w-xl">
            <p className="eyebrow text-gold">Sri Lanka · UK · Europe</p>
            <h1 className="mt-5 text-5xl leading-[1.04] sm:text-7xl">
              Crafted by hand.
              <br />
              Carried with purpose.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-primary-foreground/90">
              Discover the island’s diverse craft traditions and our mission to create lasting
              opportunities for its independent artisans.
            </p>
            <Link
              to="/shop"
              search={{ category: "all", q: "", sort: "featured" }}
              className="mt-8 inline-flex min-h-12 items-center gap-3 bg-gold px-7 py-3 font-semibold text-gold-foreground hover:bg-primary-foreground"
            >
              Explore the collections <ArrowRight size={18} />
            </Link>
            <p className="mt-6 text-xs text-primary-foreground/80">
              Illustrative collection imagery
            </p>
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
          {visibleCollections().map((c) => {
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
                      loading="lazy" decoding="async"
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
            src={coast}
            alt="Illustrative Sri Lankan coastal landscape"
            loading="lazy" decoding="async"
            className="aspect-[5/4] w-full object-cover"
          />
          <div className="lg:px-10">
            <p className="eyebrow text-gold-deep">Our purpose</p>
            <h2 className="mt-3 text-4xl lg:text-5xl">A bridge between island and world.</h2>
            <p className="mt-5 leading-relaxed text-muted-foreground">
              House of Serendip exists to help independent artisans from every Sri Lankan community
              find sustainable livelihoods and access to international markets. Our ambition is to
              bring their work, voices and heritage to a wider audience.
            </p>
            <Link to="/about" className={cta + " mt-7"}>
              Read our story <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-20">
        <div className="mb-8">
          <p className="eyebrow text-gold-deep">Illustrative products · Not yet for sale</p>
          <h2 className="mt-2 text-4xl lg:text-5xl">Pieces with character</h2>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-6">
          {PRODUCTS.filter((p) => p.featured)
            .slice(0, 4)
            .map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
        </div>
      </section>
      <section className="bg-card border-y">
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-20">
          <div className="mb-8">
            <p className="eyebrow text-gold-deep">People behind the craft</p>
            <h2 className="mt-2 text-4xl">Meet the craft traditions</h2>
            <p className="mt-3 text-muted-foreground">
              Illustrative studio scenes, not real partner profiles. Verified personal stories will
              be shared with consent.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {MAKERS.filter((m) => m.image).map((m) => (
              <Link to="/artisans" key={m.id} className="group">
                <img
                  src={m.image}
                  alt={m.title + " — illustrative scene"}
                  className="aspect-[4/3] w-full object-cover"
                  loading="lazy" decoding="async"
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
            <h2 className="text-3xl lg:text-4xl">Together, give craft a wider world.</h2>
            <p className="mt-2 text-muted-foreground">
              Explore the future of our artisan and trade programmes.
            </p>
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
