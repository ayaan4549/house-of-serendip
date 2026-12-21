import { useOptionalRetail } from "@/modules/commerce/RetailProvider";
import { submittedProducts } from "@/modules/media/catalogue";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { type Collection, collectionCopy } from "@/modules/catalogue/collections";
import type { Product } from "@/data/products";
import type { Maker } from "@/data/makers";
import type { CatalogueFilters } from "@/modules/catalogue/catalogue";
import { CatalogueResults } from "./catalogue-results";
type Props = {
  collection: Collection;
  products: readonly Product[];
  makers: readonly Maker[];
  filters: CatalogueFilters;
  update: (changes: Partial<CatalogueFilters>) => void;
};
export function CollectionPage({ collection, products, makers, filters, update }: Props) {
  const copy = collectionCopy(collection);
  const demo = useOptionalRetail();
  const upcoming =
    collection.status === "upcoming" &&
    !(demo && submittedProducts(demo.state).some((p) => p.category === collection.id));
  return (
    <main>
      <nav
        aria-label="Breadcrumb"
        className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-5 py-4 text-sm lg:px-8"
      >
        <Link to="/" className="underline">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          to="/shop"
          search={{ category: "all", q: "", sort: "featured" }}
          className="underline"
        >
          Collections
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{copy.title}</span>
      </nav>
      <section className="bg-teal-deep text-primary-foreground">
        <div className="mx-auto grid max-w-7xl items-stretch md:grid-cols-2">
          <div className="flex min-h-[300px] flex-col justify-center px-6 py-12 lg:px-12 lg:py-16">
            <p className="eyebrow text-gold">
              {upcoming ? "Upcoming collection" : "Sri Lankan craft"}
            </p>
            <h1 className="mt-4 text-5xl lg:text-6xl">{copy.title}</h1>
            <p className="mt-4 font-serif text-2xl text-gold">{copy.introduction}</p>
            <p className="mt-5 max-w-xl leading-relaxed text-primary-foreground/90">
              {copy.description}
            </p>
          </div>
          {collection.image ? (
            <figure className="relative min-h-[280px] overflow-hidden">
              <img
                src={collection.image}
                alt={copy.imageAlt ?? copy.title}
                className="h-full max-h-[480px] w-full object-cover"
                fetchPriority="high"
              />
              <figcaption className="absolute bottom-0 right-0 bg-teal-deep/90 px-3 py-2 text-xs">
                Illustrative imagery
              </figcaption>
            </figure>
          ) : (
            <div className="flex min-h-[280px] items-center justify-center border-t border-gold/30 bg-primary p-8 md:border-l md:border-t-0">
              <div className="flex aspect-[4/3] w-full max-w-md flex-col items-center justify-center border border-gold/50 p-6 text-center">
                <p className="eyebrow text-gold">In preparation</p>
                <p className="mt-3 font-serif text-3xl">Awaiting original artwork</p>
                <p className="mt-3 max-w-xs text-sm text-primary-foreground/90">
                  No images of available art until verified works are received.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
        <h2 className="text-4xl">{upcoming ? "Original artworks" : "Explore the collection"}</h2>
        <p className="mt-3 text-muted-foreground">
          {upcoming
            ? "No products or stock are listed yet."
            : products.some((p) => p.mode === "demo")
              ? "Pieces marked “Showcase example” are illustrative and not available stock."
              : "Every piece is handmade, so each one varies slightly."}
        </p>
        <CatalogueResults
          products={products}
          filters={filters}
          update={update}
          fixedCategory
          upcoming={upcoming}
        />
      </section>
      {upcoming && (
        <section className="bg-secondary/50">
          <div className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
            <h2 className="text-3xl">What you will be able to discover</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                "Original paintings & framed pictures",
                "Canvas, paper and other supports",
                "Verified medium and dimensions",
                "Framing and edition information",
                "Authenticity and provenance",
                "Unique one-of-one pieces",
              ].map((label) => (
                <div key={label} className="border bg-card p-4">
                  {label}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      <section className="border-y bg-card">
        <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
          <h2 className="text-3xl">{upcoming ? "Our future artists" : "Behind the craft"}</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            {upcoming
              ? "Verified artists will be introduced with their permission. No artist profiles are available yet."
              : makers.some((m) => m.mode === "demo")
                ? "Studio examples marked “Illustrative example” show the type of craft we feature; they are not real partners."
                : "The makers behind this collection, shared with their consent."}
          </p>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {makers.map((m) => (
              <article key={m.id} className="grid gap-5 border p-4 sm:grid-cols-[140px_1fr]">
                {m.image && (
                  <img
                    src={m.image}
                    alt={m.mode === "demo" ? m.title + " — illustrative scene" : m.title}
                    className="aspect-square w-full object-cover"
                    loading="lazy"
                  />
                )}
                <div>
                  {m.mode === "demo" && (
                    <p className="eyebrow text-gold-deep">Illustrative example</p>
                  )}
                  <h3 className="mt-2 text-2xl">{m.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed">{m.story}</p>
                </div>
              </article>
            ))}
          </div>
          <Link
            to="/artisans"
            className="mt-4 inline-flex items-center gap-2 underline underline-offset-4"
          >
            Explore our artisan programme <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      <section className="bg-secondary">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-5 py-10 lg:px-8">
          <div>
            <h2 className="text-3xl">Interested in trade?</h2>
            <p className="mt-2 text-muted-foreground">
              Our wholesale programme is in preparation. Enquiries and orders are not open.
            </p>
          </div>
          <Link
            to="/wholesale"
            className="inline-flex items-center gap-2 bg-primary px-6 py-3 font-semibold text-primary-foreground"
          >
            Wholesale enquiry information <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </main>
  );
}
