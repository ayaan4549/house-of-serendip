import { describe, expect, it } from "vitest";
import { publicPath, robotsText, sitemapXml } from "@/lib/discovery";
import { pageVisible } from "@/server/artisan-pages";

const real = {
  org_status: "approved",
  public_slug: "nimal-1a2b",
  mode: "verified" as const,
  page_status: "published" as const,
  attribution_consent_at: new Date(),
};
describe("who can be seen", () => {
  it("shows a real artisan only when approved, published and with permission", () => {
    expect(pageVisible(real)).toBe(true);
    expect(pageVisible({ ...real, attribution_consent_at: null })).toBe(false);
    expect(pageVisible({ ...real, page_status: "draft" })).toBe(false);
    expect(pageVisible({ ...real, page_status: null })).toBe(false);
    expect(pageVisible({ ...real, org_status: "suspended" })).toBe(false);
  });
  it("shows labelled examples unless they are switched to draft or archived", () => {
    const demo = {
      ...real,
      mode: "demo" as const,
      page_status: null,
      attribution_consent_at: null,
    };
    expect(pageVisible(demo)).toBe(true);
    expect(pageVisible({ ...demo, page_status: "draft" })).toBe(false);
    expect(pageVisible({ ...demo, org_status: "archived" })).toBe(false);
  });
});
describe("search engines", () => {
  it("lists real artisan pages and allows only well-formed addresses", () => {
    expect(publicPath("/artisans/nimal-1a2b")).toBe(true);
    expect(publicPath("/artisans/x/y")).toBe(false);
    expect(robotsText(true)).toContain("Allow: /artisans/");
    expect(sitemapXml(["batik"], ["nimal-1a2b", "../admin"])).toContain("/artisans/nimal-1a2b<");
    expect(sitemapXml(["batik"], ["../admin"])).not.toContain("admin");
  });
});
