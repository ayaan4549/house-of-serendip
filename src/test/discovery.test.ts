import { describe, expect, it } from "vitest";
import {
  publicPath,
  discoveryEnabled,
  robotsText,
  sitemapXml,
  llmsText,
  PUBLIC_PATHS,
  organizationSchema,
} from "../lib/discovery";
describe("public discovery boundaries", () => {
  it("requires explicit opt-in on the official domain", () => {
    expect(discoveryEnabled(new URL("https://houseofserendip.com"), false)).toBe(false);
    expect(discoveryEnabled(new URL("https://example.hostingersite.com"), true)).toBe(false);
    expect(discoveryEnabled(new URL("https://houseofserendip.com"), true)).toBe(true);
  });
  it("does not advertise order, staff, account or supplier routes", () => {
    for (const p of [
      "/admin",
      "/artisan",
      "/artisan/123",
      "/account",
      "/basket",
      "/checkout",
      "/wholesale",
      "/shop",
      "/shop/example",
      "/api",
      "/collections/../admin",
      "/collections/",
    ]) {
      expect(publicPath(p)).toBe(false);
      expect(sitemapXml()).not.toContain("houseofserendip.com" + p + "</loc>");
    }
    for (const p of PUBLIC_PATHS) expect(publicPath(p)).toBe(true);
  });
  it("lists every visible collection from the database in the sitemap", () => {
    const xml = sitemapXml(["batik", "coconut-shell-crafts", "lace-embroidery"]);
    expect(xml).toContain("houseofserendip.com/collections/coconut-shell-crafts</loc>");
    expect(xml).toContain("houseofserendip.com/about</loc>");
    expect(xml).not.toContain("/collections/handloom</loc>");
    expect(publicPath("/collections/coconut-shell-crafts")).toBe(true);
  });
  it("is closed by default and advertises only public paths when enabled", () => {
    expect(robotsText(false)).toBe("User-agent: *\nDisallow: /\n");
    expect(robotsText(true)).toContain("Allow: /$");
    expect(robotsText(true)).not.toContain("Allow: /admin");
    expect(llmsText()).toContain("Online payment is not yet available");
    expect(llmsText()).toContain("No institutional endorsement is claimed");
    expect(organizationSchema["@graph"]).toHaveLength(2);
  });
});
