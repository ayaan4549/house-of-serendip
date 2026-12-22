import type { Product } from "@/data/products";
import type { PublicCatalogueRepository } from "@/modules/commerce/model";
import { getPublicCatalogue } from "@/server/api";
import { visibleCollections } from "./collections";

// Reads the published catalogue from the database (or the built-in showcase when none is attached).
export const publicCatalogue: PublicCatalogueRepository<Product> & {
  all: typeof getPublicCatalogue;
  collection: (slug: string) => Promise<ReturnType<typeof visibleCollections>[number] | undefined>;
} = {
  all: getPublicCatalogue,
  async list() {
    return (await getPublicCatalogue()).products;
  },
  async bySlug(slug) {
    return (await getPublicCatalogue()).products.find((p) => p.slug === slug);
  },
  async collection(slug) {
    return visibleCollections((await getPublicCatalogue()).collections).find(
      (c) => c.slug === slug,
    );
  },
};
