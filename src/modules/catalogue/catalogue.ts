import { CATEGORIES, PRODUCTS, type CategoryId, type Product } from "@/data/products";

export const SORTS = ["featured", "price-low", "price-high", "name"] as const;
export type CatalogueSort = (typeof SORTS)[number];
export type CatalogueFilters = {
  /** A collection slug (any collection in the database) or "all". */
  category: CategoryId | "all";
  q: string;
  sort: CatalogueSort;
  material?: string;
  /** Artisan's public brand (only artisans who consented to attribution appear). */
  artisan?: string;
  price?: PriceBand | undefined;
  stock?: "in-stock" | undefined;
};

export const PRICE_BANDS = {
  "under-20": { label: "Under £20", min: 0, max: 1999 },
  "20-40": { label: "£20 to £40", min: 2000, max: 4000 },
  "over-40": { label: "Over £40", min: 4001, max: Number.MAX_SAFE_INTEGER },
} as const;
export type PriceBand = keyof typeof PRICE_BANDS;
export function parseFilters(
  input: Record<string, unknown> & {
    category?: unknown;
    q?: unknown;
    sort?: unknown;
    material?: unknown;
  },
): CatalogueFilters {
  return {
    // Collections are managed in Super Admin, so any well-formed collection address is accepted here;
    // an unknown one simply shows no products.
    category:
      typeof input.category === "string" &&
      (CATEGORIES.some((c) => c.id === input.category) ||
        /^[a-z0-9][a-z0-9-]{0,119}$/.test(input.category))
        ? (input.category as CategoryId)
        : "all",
    ...(typeof input.material === "string" && input.material.trim()
      ? { material: input.material.trim().slice(0, 100) }
      : {}),
    ...(typeof input["artisan"] === "string" && input["artisan"].trim()
      ? { artisan: input["artisan"].trim().slice(0, 120) }
      : {}),
    ...(typeof input["price"] === "string" && input["price"] in PRICE_BANDS
      ? { price: input["price"] as PriceBand }
      : {}),
    ...(input["stock"] === "in-stock" ? { stock: "in-stock" as const } : {}),
    q: typeof input.q === "string" ? input.q.slice(0, 100).trim() : "",
    sort: SORTS.includes(input.sort as CatalogueSort) ? (input.sort as CatalogueSort) : "featured",
  };
}

// The same public catalogue projection will be supplied from the server repository in Stage 4.
export function browseCatalogue(
  filters: CatalogueFilters,
  products: readonly Product[] = PRODUCTS,
  /** The chosen collection plus its subcollections; defaults to the collection alone. */
  family?: ReadonlySet<string>,
): Product[] {
  const inCategory = (p: Product) =>
    filters.category === "all" ||
    (family ? family.has(p.category) : p.category === filters.category);
  const query = filters.q.toLocaleLowerCase("en-GB").split(/\s+/).filter(Boolean);
  const result = products.filter((p) => {
    const haystack = [p.name, p.short, p.category, p.makerBrand ?? "", ...p.materials]
      .join(" ")
      .toLocaleLowerCase("en-GB");
    return (
      inCategory(p) &&
      (!filters.material || p.materials.includes(filters.material)) &&
      (!filters.artisan || p.makerBrand === filters.artisan) &&
      (!filters.price ||
        (p.pricePence >= PRICE_BANDS[filters.price].min &&
          p.pricePence <= PRICE_BANDS[filters.price].max)) &&
      (filters.stock !== "in-stock" || (p.available ?? 0) > 0) &&
      query.every((term) => haystack.includes(term))
    );
  });
  return result.sort((a, b) => {
    if (filters.sort === "price-low")
      return a.pricePence - b.pricePence || a.name.localeCompare(b.name);
    if (filters.sort === "price-high")
      return b.pricePence - a.pricePence || a.name.localeCompare(b.name);
    if (filters.sort === "name") return a.name.localeCompare(b.name);
    return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
  });
}
