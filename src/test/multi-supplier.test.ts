// Targeted check: three fictional suppliers offering the same product at different prices.
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { browseCatalogue, parseFilters } from "@/modules/catalogue/catalogue";
import type { Product } from "@/data/products";
import { productSlug, supplierSku } from "@/server/suppliers";

const bowl = (maker: string, pence: number, available: number): Product => {
  const id = randomUUID();
  return {
    slug: productSlug("Coconut Shell Bowl", id),
    name: "Coconut Shell Bowl",
    category: "woven-home",
    pricePence: pence,
    short: "Hand-polished coconut shell bowl",
    description: "",
    materials: ["Coconut shell"],
    image: "/media/x",
    makerId: maker.toLowerCase(),
    makerBrand: maker,
    mode: "verified",
    available,
    variation: "",
  } as unknown as Product;
};

describe("multiple suppliers with the same product", () => {
  const tim = bowl("Tim", 1299, 5);
  const jenny = bowl("Jenny", 1599, 3);
  const tom = bowl("Tom", 1899, 0);
  const all = [tim, jenny, tom];

  it("gives every supplier product its own page address and SKU", () => {
    expect(new Set(all.map((p) => p.slug)).size).toBe(3);
    for (const p of all) expect(p.slug).toMatch(/^coconut-shell-bowl-[0-9a-f]{6}$/);
    const skus = [randomUUID(), randomUUID(), randomUUID()].map(supplierSku);
    expect(new Set(skus).size).toBe(3);
  });

  it("shows all three in the collection with their own price and maker", () => {
    const list = browseCatalogue(parseFilters({ category: "woven-home", sort: "price-low" }), all);
    expect(list.map((p) => [p.makerBrand, p.pricePence])).toEqual([
      ["Tim", 1299],
      ["Jenny", 1599],
      ["Tom", 1899],
    ]);
  });

  it("filters by artisan, price and availability independently", () => {
    expect(
      browseCatalogue(parseFilters({ artisan: "Jenny" }), all).map((p) => p.makerBrand),
    ).toEqual(["Jenny"]);
    expect(browseCatalogue(parseFilters({ price: "under-20" }), all)).toHaveLength(3);
    expect(browseCatalogue(parseFilters({ price: "20-40" }), all)).toHaveLength(0);
    expect(
      browseCatalogue(parseFilters({ stock: "in-stock" }), all)
        .map((p) => p.makerBrand)
        .sort(),
    ).toEqual(["Jenny", "Tim"]);
    expect(browseCatalogue(parseFilters({ q: "coconut bowl" }), all)).toHaveLength(3);
  });

  it("ignores unknown filter values from the address bar", () => {
    const f = parseFilters({ price: "free", stock: "maybe", artisan: "   " });
    expect(f.price).toBeUndefined();
    expect(f.stock).toBeUndefined();
    expect(f.artisan).toBeUndefined();
  });
});
