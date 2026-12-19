import { PRODUCTS, getProduct, type Product } from "@/data/products";
import type { PublicCatalogueRepository } from "@/modules/commerce/model";

// Demo-only adapter, never a source of trusted transactional prices or available inventory.
export const publicCatalogue: PublicCatalogueRepository<Product> = {
  async list() {
    return PRODUCTS.slice();
  },
  async bySlug(slug) {
    return getProduct(slug);
  },
};
