import { describe, expect, it } from "vitest";
import {
  COLLECTIONS,
  collectionCopy,
  getCollection,
  visibleCollections,
  type Collection,
} from "@/modules/catalogue/collections";
import { browseCatalogue, parseFilters } from "@/modules/catalogue/catalogue";
import { PRODUCTS } from "@/data/products";
import { MAKERS } from "@/data/makers";
import { routeTree } from "@/routeTree.gen";
import { createRouter } from "@tanstack/react-router";
import { QueryClient } from "@tanstack/react-query";
describe("collection registry", () => {
  it("contains the seven requested slugs in order without duplicates", () => {
    expect(visibleCollections().map((c) => c.slug)).toEqual([
      "batik",
      "handloom",
      "jewellery",
      "woodcraft",
      "pottery-clay",
      "woven-home",
      "hand-painted-art",
    ]);
    expect(new Set(COLLECTIONS.map((c) => c.id)).size).toBe(7);
  });
  it("preserves all 17 original demo products and their category association", () => {
    expect(PRODUCTS).toHaveLength(17);
    expect(PRODUCTS.every((p) => COLLECTIONS.some((c) => c.id === p.category))).toBe(true);
    expect(getCollection("pottery-clay")?.id).toBe("pottery");
    expect(browseCatalogue(parseFilters({ category: "pottery" }))).toHaveLength(2);
  });
  it("does not expose draft or archived collections, sorts without mutating", () => {
    const batik = getCollection("batik")!;
    const draft: Collection = { ...batik, status: "draft", slug: "hidden" };
    const archived: Collection = { ...batik, status: "archived", slug: "archived" };
    const records = [draft, archived, ...visibleCollections().reverse()];
    const original = records.map((c) => c.slug);
    expect(visibleCollections(records).map((c) => c.slug)).toEqual(
      visibleCollections().map((c) => c.slug),
    );
    expect(records.map((c) => c.slug)).toEqual(original);
    expect(getCollection("unknown")).toBeUndefined();
    expect(getCollection("pottery")).toBeUndefined();
  });
  it("keeps upcoming art empty with no invented image, artists or stock", () => {
    const art = getCollection("hand-painted-art")!;
    expect(art.status).toBe("upcoming");
    expect(art.image).toBeUndefined();
    expect(art.makerIds).toEqual([]);
    expect(browseCatalogue(parseFilters({ category: art.id }))).toEqual([]);
  });
  it("links only existing illustrative studio profiles and labels imagery", () => {
    for (const c of visibleCollections()) {
      expect(collectionCopy(c, "si")).toEqual(collectionCopy(c, "en"));
      expect(collectionCopy(c, "ta").description).toBeTruthy();
      if (c.image) expect(c.imageMode).toBe("illustrative");
      expect(c.makerIds.every((id) => MAKERS.some((m) => m.id === id && m.mode === "demo"))).toBe(
        true,
      );
    }
  });
  it("combines material, search, sort and fixed category", () => {
    const result = browseCatalogue(
      parseFilters({ category: "batik", material: "Cotton cloth", q: "batik", sort: "price-low" }),
    );
    expect(result.length).toBeGreaterThan(0);
    expect(
      result.every((p) => p.category === "batik" && p.materials.includes("Cotton cloth")),
    ).toBe(true);
    expect(result.map((p) => p.pricePence)).toEqual(
      result.map((p) => p.pricePence).sort((a, b) => a - b),
    );
    expect(
      browseCatalogue(parseFilters({ category: "batik", material: "Terracotta clay" })),
    ).toEqual([]);
    expect(parseFilters({ material: "x".repeat(200) }).material).toHaveLength(100);
  });
  it("matches each canonical URL with the same parameterised route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const c of visibleCollections())
      expect(router.matchRoutes("/collections/" + c.slug).at(-1)?.routeId).toBe(
        "/collections/$slug",
      );
  });
});
