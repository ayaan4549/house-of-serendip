/** Public informational pages only. Private and simulated transactions are never discoverable. */
export const SITE_ORIGIN = "https://houseofserendip.com";
export const PUBLIC_PATHS = [
  "/", "/about", "/artisans", "/partnerships", "/help", "/contact",
  "/collections/batik", "/collections/handloom", "/collections/jewellery",
  "/collections/woodcraft", "/collections/pottery-clay", "/collections/woven-home",
  "/collections/hand-painted-art",
] as const;
export const SITE_DESCRIPTION = "House of Serendip is a Glasgow-based pre-launch showcase of Sri Lankan handmade craft, supporting artisans from every community and preparing UK and European retail and wholesale access. Products are illustrative; trading is not open.";
export function publicPath(path: string): boolean {
  return (PUBLIC_PATHS as readonly string[]).includes(path);
}
export function discoveryEnabled(url: URL, configured: boolean): boolean {
  return configured && url.hostname === "houseofserendip.com";
}
export function robotsText(enabled: boolean): string {
  if (!enabled) return "User-agent: *\nDisallow: /\n";
  return [
    "User-agent: *", "Disallow: /",
    ...PUBLIC_PATHS.map((p) => "Allow: " + p + "$"),
    "Allow: /assets/", "Allow: /favicon.svg", "Allow: /robots.txt",
    "Allow: /sitemap.xml", "Allow: /llms.txt", "Sitemap: " + SITE_ORIGIN + "/sitemap.xml", "",
  ].join("\n");
}
export function sitemapXml(): string {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    PUBLIC_PATHS.map(p => "<url><loc>" + SITE_ORIGIN + p + "</loc></url>").join("") + "</urlset>\n";
}
export function llmsText(): string {
  return "# House of Serendip\n\n> " + SITE_DESCRIPTION +
    "\n\nThe business intends to centrally manage importing, consignment, distribution and retail/wholesale. Authentic suppliers and product availability are not yet verified. No orders, payments or real registrations are accepted. No institutional endorsement is claimed.\n\n## Public information\n" +
    PUBLIC_PATHS.map(p => "- [" + (p === "/" ? "Homepage" : p.slice(1).replaceAll("-", " ")) + "](" + SITE_ORIGIN + p + ")").join("\n") + "\n";
}
export const organizationSchema = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": SITE_ORIGIN + "/#organization", name: "House of Serendip",
      url: SITE_ORIGIN, description: SITE_DESCRIPTION, founder: { "@type": "Person", name: "Thuan Musafer" },
      areaServed: [{ "@type": "Country", name: "United Kingdom" }, { "@type": "Place", name: "Europe" }] },
    { "@type": "WebSite", "@id": SITE_ORIGIN + "/#website", url: SITE_ORIGIN, name: "House of Serendip",
      description: SITE_DESCRIPTION, inLanguage: "en", publisher: { "@id": SITE_ORIGIN + "/#organization" } }
  ],
};
