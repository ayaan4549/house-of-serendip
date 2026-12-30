import { describe, expect, it } from "vitest";
import { browseCatalogue, parseFilters } from "@/modules/catalogue/catalogue";
import { BUILT_IN_CATALOGUE, findProduct } from "@/modules/catalogue/catalogue-context";
import { COMMERCIAL_CAPABILITIES, makeMoney } from "@/modules/commerce/model";
import { artisanCopy, artisanLocales } from "@/modules/artisan/locales";
import { MAKERS } from "@/data/makers";
import { CATEGORIES, PRODUCTS } from "@/data/products";

describe("public catalogue", () => {
  it("returns all recovered examples without mutating source", () => {
    const order = PRODUCTS.map((p) => p.slug);
    expect(browseCatalogue(parseFilters({}))).toHaveLength(17);
    expect(PRODUCTS.map((p) => p.slug)).toEqual(order);
  });
  it("filters each valid category", () => {
    for (const c of CATEGORIES) {
      const result = browseCatalogue(parseFilters({ category: c.id }));
      if (c.id === "hand-painted-art") expect(result).toEqual([]);
      else expect(result.length).toBeGreaterThan(0);
      expect(result.every((p) => p.category === c.id)).toBe(true);
    }
  });
  it("supports case-insensitive multiword material and name searches", () => {
    const result = browseCatalogue(parseFilters({ q: "BATIK cotton" }));
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((p) => p.category === "batik")).toBe(true);
  });
  it("combines search and category, including empty results", () => {
    expect(browseCatalogue(parseFilters({ category: "woodcraft", q: "cotton" }))).toEqual([]);
  });
  it("orders prices in both directions", () => {
    for (const sort of ["price-low", "price-high"]) {
      const amounts = browseCatalogue(parseFilters({ sort })).map((p) => p.pricePence);
      expect(amounts).toEqual([...amounts].sort((a, b) => (sort === "price-low" ? a - b : b - a)));
    }
  });
  it("validates malformed query values and caps input", () => {
    // Collections live in the database, so a well-formed address is kept (it simply shows no products).
    expect(parseFilters({ category: "coconut-shell-crafts" }).category).toBe("coconut-shell-crafts");
    expect(parseFilters({ category: "../Bad Value!", q: [], sort: "bad" })).toEqual({
      category: "all",
      q: "",
      sort: "featured",
    });
    expect(parseFilters({ q: "a".repeat(200) }).q).toHaveLength(100);
  });
  it("built-in catalogue resolves exact known and missing slugs", () => {
    expect(BUILT_IN_CATALOGUE.products).toHaveLength(17);
    expect(findProduct(BUILT_IN_CATALOGUE, "batik-sarong")).toMatchObject({ pricePence: 2900 });
    expect(findProduct(BUILT_IN_CATALOGUE, "unknown")).toBeUndefined();
  });
});
describe("platform foundations", () => {
  it("marks every recovered product and maker record as demo", () => {
    expect([...PRODUCTS, ...MAKERS].every((record) => record.mode === "demo")).toBe(true);
  });
  it("does not enable commercial actions", () =>
    expect(Object.values(COMMERCIAL_CAPABILITIES).every((v) => v === false)).toBe(true));
  it("requires exact integer monetary values", () => {
    expect(makeMoney("GBP", 123)).toEqual({ currency: "GBP", minor: 123 });
    expect(() => makeMoney("EUR", 1.2)).toThrow();
    expect(() => makeMoney("LKR", Infinity)).toThrow();
  });
  it("provides all artisan preview strings in three languages", () => {
    for (const l of artisanLocales) {
      expect(Object.keys(artisanCopy[l])).toEqual(Object.keys(artisanCopy.en));
      expect(artisanCopy[l].sections).toHaveLength(6);
      expect(artisanCopy[l].status).not.toBe("");
    }
  });
});
