import { describe, expect, it } from "vitest";
import {
  addToCart,
  cartCount,
  cartSubtotalPence,
  formatGBP,
  parseStoredCart,
  removeFromCart,
  setQty,
} from "@/lib/cart";
import { PRODUCTS, getProduct } from "@/data/products";

const priceOf = (slug: string) => getProduct(slug)?.pricePence;

describe("cart", () => {
  it("adds quantities for the same product and totals in GBP", () => {
    let cart = addToCart([], "batik-sarong");
    cart = addToCart(cart, "batik-sarong");
    cart = addToCart(cart, "wooden-key-tags");
    expect(cartCount(cart)).toBe(3);
    // 2 x £29 + £9
    expect(cartSubtotalPence(cart, priceOf)).toBe(6700);
    expect(formatGBP(6700)).toBe("£67");
  });

  it("removes a line when quantity drops to zero", () => {
    const cart = setQty(addToCart([], "yaka-mask"), "yaka-mask", 0);
    expect(cart).toEqual([]);
    expect(removeFromCart([{ slug: "a", qty: 1 }], "a")).toEqual([]);
  });

  it("ignores malformed stored data", () => {
    expect(parseStoredCart("not json")).toEqual([]);
    expect(parseStoredCart('[{"slug":1},{"slug":"yaka-mask","qty":2}]')).toEqual([
      { slug: "yaka-mask", qty: 2 },
    ]);
  });
});

describe("catalogue prices", () => {
  const expected: Record<string, number> = {
    "batik-elephant-parade-wall-hanging": 145,
    "batik-sarong": 29,
    "batik-kaftan-dress": 35,
    "batik-moonstone-sandakada-pahana-wall-art": 60,
    "handloom-cotton-throw": 48,
    "handloom-tote": 36,
    "handloom-cushion-covers-pair": 32,
    "ceylon-moonstone-earrings": 24,
    "hansaputtuwa-pendant": 45,
    "shell-and-starfish-choker": 18,
    "carved-elephant": 38,
    "yaka-mask": 55,
    "wooden-key-tags": 9,
    "clay-oil-lamp-set": 16,
    "hand-thrown-pot": 28,
    "storage-baskets": 22,
    "coconut-shell-utensil-set": 19,
  };
  it("matches the agreed GBP price list", () => {
    expect(PRODUCTS).toHaveLength(17);
    for (const p of PRODUCTS) {
      expect(p.pricePence, p.slug).toBe((expected[p.slug] ?? -1) * 100);
    }
  });
});
