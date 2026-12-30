import { describe, expect, it } from "vitest";
import { allocate, priceForMarkup, pricing } from "@/server/operations";

describe("landed cost allocation", () => {
  it("splits costs exactly to the penny, whatever the rounding", () => {
    for (const [total, weights] of [
      [1000, [1, 1, 1]],
      [301, [2, 3, 5]],
      [99999, [7, 13, 17, 19]],
      [5, [100, 1]],
    ] as const) {
      const parts = allocate(total, [...weights]);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
      expect(parts.every((p) => p >= 0)).toBe(true);
    }
    expect(allocate(1000, [1, 1, 1])).toEqual([334, 333, 333]);
    expect(allocate(500, [0, 0])).toEqual([0, 0]);
  });
  it("shares by weight in proportion", () => {
    expect(allocate(300, [1000, 2000])).toEqual([100, 200]);
  });
});

describe("markup and margin", () => {
  it("matches the agreed example: £10 + £3 + £2 + £1 = £16 landed, 50% markup → £24, 33.33% margin", () => {
    const landed = 1000 + 300 + 200 + 100;
    expect(landed).toBe(1600);
    expect(priceForMarkup(landed, 50)).toBe(2400);
    const r = pricing(landed, 2400);
    expect(r.profitMinor).toBe(800);
    expect(r.markupPct).toBe(50);
    expect(r.marginPct).toBe(33.33);
  });
  it("flags selling below cost", () => {
    expect(pricing(1600, 1500).profitMinor).toBe(-100);
    expect(pricing(1600, 1500).marginPct).toBeLessThan(0);
  });
});
