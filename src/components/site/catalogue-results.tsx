import { useOptionalRetail } from "@/modules/commerce/RetailProvider";
import { submittedProducts } from "@/modules/media/catalogue";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import type { Product } from "@/data/products";
import { useCollections } from "@/modules/catalogue/catalogue-context";
import { collectionCopy, collectionFamily } from "@/modules/catalogue/collections";
import {
  browseCatalogue,
  PRICE_BANDS,
  type CatalogueFilters,
  type CatalogueSort,
  type PriceBand,
} from "@/modules/catalogue/catalogue";
import { ProductCard } from "./product-card";

type Props = {
  products: readonly Product[];
  filters: CatalogueFilters;
  update: (changes: Partial<CatalogueFilters>) => void;
  fixedCategory?: boolean;
  upcoming?: boolean;
};
export function CatalogueResults({
  products,
  filters,
  update,
  fixedCategory = false,
  upcoming = false,
}: Props) {
  const demo = useOptionalRetail();
  const all = useCollections();
  const CATEGORIES = all.map((c) => {
    const parent = c.parentSlug ? all.find((x) => x.slug === c.parentSlug) : undefined;
    return {
      id: c.id,
      name: (parent ? `${collectionCopy(parent).title} › ` : "") + collectionCopy(c).title,
    };
  });
  const family = filters.category === "all" ? undefined : collectionFamily(all, filters.category);
  const inCategory = (p: { category: string }) =>
    filters.category === "all" ||
    (family ? family.has(p.category) : p.category === filters.category);
  const combined = [...products, ...(demo ? submittedProducts(demo.state) : [])];
  const [draft, setDraft] = useState(filters.q);
  useEffect(() => setDraft(filters.q), [filters.q]);
  const visible = browseCatalogue(filters, combined, family);
  function clear() {
    setDraft("");
    update({
      q: "",
      sort: "featured",
      material: "",
      artisan: "",
      price: undefined,
      stock: undefined,
      ...(fixedCategory ? {} : { category: "all" }),
    });
  }
  const materialOptions = [
    ...new Set(combined.filter(inCategory).flatMap((p) => p.materials)),
  ].sort();
  const artisanOptions = [
    ...new Set(
      combined
        .filter(inCategory)
        .map((p) => p.makerBrand)
        .filter((b): b is string => !!b),
    ),
  ].sort();
  const anyStock = combined.some((p) => p.available !== undefined);
  return (
    <>
      <div className="mt-8 grid gap-4 border-y py-5 sm:grid-cols-2 md:items-end lg:grid-cols-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: draft.trim().slice(0, 100) });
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
              placeholder="Search by name or material"
              className="min-w-0 flex-1 border bg-card px-3 py-3"
            />
            <button aria-label="Search" className="bg-primary px-4 text-primary-foreground">
              <Search size={20} />
            </button>
          </div>
        </form>
        {!fixedCategory && (
          <div>
            <label htmlFor="category" className="mb-1 block text-sm font-medium">
              Category
            </label>
            <select
              id="category"
              value={filters.category}
              onChange={(e) =>
                update({ category: e.target.value as CatalogueFilters["category"], material: "" })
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
        )}
        <div>
          <label htmlFor="material" className="mb-1 block text-sm font-medium">
            Material
          </label>
          <select
            id="material"
            disabled={!materialOptions.length}
            value={filters.material ?? ""}
            onChange={(e) => update({ material: e.target.value })}
            className="w-full max-w-full border bg-card px-3 py-3"
          >
            <option value="">All materials</option>
            {materialOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        {artisanOptions.length > 0 && (
          <div>
            <label htmlFor="artisan" className="mb-1 block text-sm font-medium">
              Artisan
            </label>
            <select
              id="artisan"
              value={filters.artisan ?? ""}
              onChange={(e) => update({ artisan: e.target.value })}
              className="w-full max-w-full border bg-card px-3 py-3"
            >
              <option value="">All artisans</option>
              {artisanOptions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="price" className="mb-1 block text-sm font-medium">
            Price
          </label>
          <select
            id="price"
            value={filters.price ?? ""}
            onChange={(e) =>
              update({ price: (e.target.value || undefined) as PriceBand | undefined })
            }
            className="w-full border bg-card px-3 py-3"
          >
            <option value="">Any price</option>
            {(Object.keys(PRICE_BANDS) as PriceBand[]).map((k) => (
              <option key={k} value={k}>
                {PRICE_BANDS[k].label}
              </option>
            ))}
          </select>
        </div>
        {anyStock && (
          <label className="flex items-center gap-2 self-center text-sm font-medium">
            <input
              type="checkbox"
              checked={filters.stock === "in-stock"}
              onChange={(e) => update({ stock: e.target.checked ? "in-stock" : undefined })}
            />
            In stock only
          </label>
        )}
        <div>
          <label htmlFor="sort" className="mb-1 block text-sm font-medium">
            Sort by
          </label>
          <select
            id="sort"
            value={filters.sort}
            onChange={(e) => update({ sort: e.target.value as CatalogueSort })}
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
        <button onClick={clear} className="text-sm underline underline-offset-4">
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
        <div className="my-8 border bg-card px-5 py-14 text-center">
          <h3 className="text-3xl">
            {upcoming
              ? "Coming soon"
              : products.length
                ? "No matching pieces"
                : "New pieces arriving soon"}
          </h3>
          <p className="mx-auto mt-3 max-w-lg text-muted-foreground">
            {upcoming
              ? filters.category === "hand-painted-art"
                ? "No verified artworks are available. Original pieces will appear here only once their details and provenance are confirmed."
                : "No pieces are listed yet. They will appear here once they have been checked and received in the UK."
              : products.length
                ? "Try a different search or material."
                : "We are preparing our first handmade pieces from Sri Lankan artisans. Please check back soon."}
          </p>
          {!upcoming && products.length > 0 && (
            <button onClick={clear} className="mt-4 underline">
              Reset search and filters
            </button>
          )}
        </div>
      )}
    </>
  );
}
