import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { ProductCard } from "@/components/site/product-card";
import { CATEGORIES } from "@/data/products";
import {
  browseCatalogue,
  parseFilters,
  type CatalogueSort,
  type CatalogueFilters,
} from "@/modules/catalogue/catalogue";
import { publicCatalogue } from "@/modules/catalogue/repository";

export const Route = createFileRoute("/shop/")({
  validateSearch: parseFilters,
  loader: () => publicCatalogue.list(),
  component: Shop,
});
function Shop() {
  const filters = Route.useSearch();
  const products = Route.useLoaderData();
  const navigate = Route.useNavigate();
  const [draft, setDraft] = useState(filters.q);
  useEffect(() => setDraft(filters.q), [filters.q]);
  const update = (changes: Partial<CatalogueFilters>) =>
    navigate({ search: (old) => ({ ...old, ...changes }) });
  const visible = browseCatalogue(filters, products);
  return (
    <main className="mx-auto max-w-7xl px-5 py-10 lg:px-8 lg:py-14">
      <div className="max-w-3xl">
        <p className="eyebrow text-gold-deep">Sri Lankan craft</p>
        <h1 className="mt-2 text-5xl lg:text-6xl">Explore the collections</h1>
        <p className="mt-4 text-muted-foreground">
          Browse our illustrative catalogue by craft, material or price. These are demonstration
          products, not available stock.
        </p>
      </div>
      <div className="mt-8 grid gap-4 border-y py-5 md:grid-cols-[1fr_auto_auto] md:items-end">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void update({ q: draft.trim().slice(0, 100) });
          }}
        >
          <label htmlFor="catalogue-search" className="mb-1 block text-sm font-medium">
            Search products
          </label>
          <div className="flex">
            <input
              id="catalogue-search"
              maxLength={100}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="e.g. cotton, batik…"
              className="min-w-0 flex-1 border bg-card px-3 py-3"
            />
            <button aria-label="Search" className="bg-primary px-4 text-primary-foreground">
              <Search size={20} />
            </button>
          </div>
        </form>
        <div>
          <label htmlFor="category" className="mb-1 block text-sm font-medium">
            Category
          </label>
          <select
            id="category"
            value={filters.category}
            onChange={(e) =>
              void update({ category: e.target.value as CatalogueFilters["category"] })
            }
            className="w-full border bg-card px-3 py-3"
          >
            <option value="all">All collections</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="sort" className="mb-1 block text-sm font-medium">
            Sort by
          </label>
          <select
            id="sort"
            value={filters.sort}
            onChange={(e) => void update({ sort: e.target.value as CatalogueSort })}
            className="w-full border bg-card px-3 py-3"
          >
            <option value="featured">Featured</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
            <option value="name">Name: A–Z</option>
          </select>
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between gap-4">
        <p role="status" className="text-sm text-muted-foreground">
          {visible.length} {visible.length === 1 ? "piece" : "pieces"}
          {filters.q ? " matching “" + filters.q + "”" : ""}
        </p>
        <button
          onClick={() => {
            setDraft("");
            void update({ category: "all", q: "", sort: "featured" });
          }}
          className="text-sm underline underline-offset-4"
        >
          Clear filters
        </button>
      </div>
      {visible.length ? (
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 lg:gap-7">
          {visible.map((p) => (
            <ProductCard key={p.slug} product={p} />
          ))}
        </div>
      ) : (
        <div className="py-20 text-center">
          <h2 className="text-3xl">No matching pieces</h2>
          <p className="mt-3 text-muted-foreground">Try a different craft or material.</p>
          <Link
            to="/shop"
            search={{ category: "all", q: "", sort: "featured" }}
            onClick={() => setDraft("")}
            className="mt-4 inline-block underline"
          >
            Browse all pieces
          </Link>
        </div>
      )}
    </main>
  );
}
