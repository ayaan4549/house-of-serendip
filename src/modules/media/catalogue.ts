import { CATEGORIES, PRODUCTS, getProduct, type Product } from "@/data/products";
import type { RetailState } from "@/modules/commerce/retail";
import { approvedSellingPrices } from "@/modules/admin/operations";
import { heroMedia, publicMedia } from "./types";

export const mediaSlug = (id: string) => "submitted-" + id.toLowerCase();
export const isMediaSlug = (slug: string) => /^submitted-prd-\d{4,}$/.test(slug);

export function submittedProducts(s: RetailState): Product[] {
  return s.workspace.submissions.flatMap((p) => {
    if (!p.media || !p.consent || p.status !== "published") return [];
    const image = heroMedia(p.media),
      d = s.portal.details[p.id];
    const supplier = s.workspace.suppliers.find(
      (x) => x.id === p.supplierId && x.status === "approved",
    );
    const collection = s.workspace.collections.find(
      (c) => c.id === p.collection && c.status === "published",
    );
    const price = approvedSellingPrices(s.workspace.operations, p.id, false)?.retail;
    const category = CATEGORIES.find((c) => c.id === p.collection);
    if (!image || !d || !supplier || !collection || !price || !category) return [];
    // Allowlist only approved, consented, public information. Receipt media never appears here.
    const images = publicMedia(p.media).filter((a) => a.kind === "image" && a.id !== image.id);
    return [
      {
        mode: "demo" as const,
        slug: mediaSlug(p.id),
        name: p.name,
        category: category.id,
        pricePence: price.promoGrossMinor,
        image: image.src,
        short: d.description,
        description: d.description,
        materials: d.materials
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
        makerId: "",
        variation: d.variation,
        unique: d.edition === "original" || p.collection === "hand-painted-art",
        makerBrand: supplier.brand,
        makerRegion: d.origin,
        makerStory: d.story,
        dimensions: d.dimensions,
        colours: d.colours,
        gallery: [image, ...images].map((a) => ({ src: a.src, label: a.label })),
        videos: publicMedia(p.media)
          .filter((a) => a.kind === "video")
          .map((a) => ({ src: a.src, label: a.label })),
      },
    ];
  });
}
export function sessionProducts(s: RetailState) {
  return [...PRODUCTS, ...submittedProducts(s)];
}
export function sessionProduct(s: RetailState, slug: string) {
  return getProduct(slug) ?? submittedProducts(s).find((p) => p.slug === slug);
}
