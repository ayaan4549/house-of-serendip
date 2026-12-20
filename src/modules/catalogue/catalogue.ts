import { CATEGORIES, PRODUCTS, type CategoryId, type Product } from "@/data/products";

export const SORTS = ["featured", "price-low", "price-high", "name"] as const;
export type CatalogueSort = (typeof SORTS)[number];
export type CatalogueFilters = {
  category: CategoryId | "all";
  q: string;
  sort: CatalogueSort;
  material?: string;
};
export function parseFilters(
  input: Record<string, unknown> & {
    category?: unknown;
    q?: unknown;
    sort?: unknown;
    material?: unknown;
  },
): CatalogueFilters {
  return {
    category: CATEGORIES.some((c) => c.id === input.category)
      ? (input.category as CategoryId)
      : "all",
    ...(typeof input.material === "string" && input.material.trim()
      ? { material: input.material.trim().slice(0, 100) }
      : {}),
    q: typeof input.q === "string" ? input.q.slice(0, 100).trim() : "",
    sort: SORTS.includes(input.sort as CatalogueSort) ? (input.sort as CatalogueSort) : "featured",
  };
}

// The same public catalogue projection will be supplied from the server repository in Stage 4.
export function browseCatalogue(
  filters: CatalogueFilters,
  products: readonly Product[] = PRODUCTS,
): Product[] {
  const query = filters.q.toLocaleLowerCase("en-GB").split(/\s+/).filter(Boolean);
  const result = products.filter((p) => {
    const haystack = [p.name, p.short, p.category, p.makerBrand ?? "", ...p.materials]
      .join(" ")
      .toLocaleLowerCase("en-GB");
    return (
      (filters.category === "all" || p.category === filters.category) &&
      (!filters.material || p.materials.includes(filters.material)) &&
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
