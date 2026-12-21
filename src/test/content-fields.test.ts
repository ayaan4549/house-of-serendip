import { describe, expect, it } from "vitest";
import {
  cleanFieldValue,
  CONTENT_GROUPS,
  FIELDS,
  POLICIES,
} from "@/modules/content/content-fields";
import { WEBSITE_COPY } from "@/modules/content/website-copy";
import { parseFaq } from "@/routes/help";

describe("website content fields", () => {
  it("covers every content key with an editor field", () => {
    expect(Object.keys(WEBSITE_COPY).filter((k) => !(k in FIELDS))).toEqual([]);
    expect(CONTENT_GROUPS.length).toBeGreaterThan(5);
  });
  it("keeps genuine-business fields empty until the owner publishes them", () => {
    for (const k of ["contactPhone", "companyName", "companyNumber", "companyAddress"] as const)
      expect(WEBSITE_COPY[k]).toBe("");
    expect(WEBSITE_COPY.contactEmail).toBe("info@houseofserendip.com");
    for (const p of POLICIES) expect(WEBSITE_COPY[p.key]).toBe("");
  });
  it("validates by field type", () => {
    expect(cleanFieldValue("contactEmail", "")).toBe("");
    expect(() => cleanFieldValue("homeTitle", "  ")).toThrow();
    expect(() => cleanFieldValue("contactEmail", "not-an-email")).toThrow();
    expect(cleanFieldValue("contactEmail", " hello@example.org ")).toBe("hello@example.org");
    expect(() => cleanFieldValue("homeHeroImage", "https://evil.example/x.png")).toThrow();
    expect(cleanFieldValue("homeHeroImage", "/media/123e4567-e89b-12d3-a456-426614174000")).toMatch(
      /^\/media\//,
    );
  });
  it("parses help questions", () => {
    expect(parseFaq("Q1?\nA1\n\nQ2?\nA2 line\nmore")).toEqual([
      { q: "Q1?", a: "A1" },
      { q: "Q2?", a: "A2 line\nmore" },
    ]);
  });
});
