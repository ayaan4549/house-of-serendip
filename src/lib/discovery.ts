/** Public informational pages only. Private and simulated transactions are never discoverable. */
export const SITE_ORIGIN = "https://houseofserendip.com";
export const PUBLIC_PATHS = [
  "/",
  "/about",
  "/artisans",
  "/partnerships",
  "/help",
  "/contact",
  "/collections/batik",
  "/collections/handloom",
  "/collections/jewellery",
  "/collections/woodcraft",
  "/collections/pottery-clay",
  "/collections/woven-home",
  "/collections/hand-painted-art",
] as const;
export const SITE_DESCRIPTION =
  "House of Serendip brings handmade craft from artisans across Sri Lanka to homes and businesses in the UK, with retail and wholesale supplied from Glasgow, Scotland.";
/** Collection pages are public whatever their name, because collections are managed in Super Admin. */
const COLLECTION_PATH = /^\/collections\/[a-z0-9][a-z0-9-]{0,119}$/;
const ARTISAN_PATH = /^\/artisans\/[a-z0-9][a-z0-9-]{0,119}$/;
export function publicPath(path: string): boolean {
  return (
    (PUBLIC_PATHS as readonly string[]).includes(path) ||
    COLLECTION_PATH.test(path) ||
    ARTISAN_PATH.test(path)
  );
}
/** Public pages for the sitemap: the fixed pages plus every visible collection (from the database). */
function sitemapPaths(
  collectionSlugs?: readonly string[],
  artisanSlugs: readonly string[] = [],
): string[] {
  if (!collectionSlugs) return [...PUBLIC_PATHS];
  const fixed = PUBLIC_PATHS.filter((p) => !p.startsWith("/collections/"));
  return [
    ...fixed,
    ...collectionSlugs
      .filter((s) => COLLECTION_PATH.test("/collections/" + s))
      .map((s) => "/collections/" + s),
    ...artisanSlugs.map((s) => "/artisans/" + s).filter((p) => ARTISAN_PATH.test(p)),
  ];
}
export function discoveryEnabled(url: URL, configured: boolean): boolean {
  return configured && url.hostname === "houseofserendip.com";
}
export function robotsText(enabled: boolean): string {
  if (!enabled) return "User-agent: *\nDisallow: /\n";
  return [
    "User-agent: *",
    "Disallow: /",
    ...PUBLIC_PATHS.filter((p) => !p.startsWith("/collections/")).map((p) => "Allow: " + p + "$"),
    "Allow: /collections/",
    "Allow: /artisans/",
    "Allow: /assets/",
    "Allow: /favicon.ico",
    "Allow: /og-image.jpg",
    "Allow: /robots.txt",
    "Allow: /sitemap.xml",
    "Allow: /llms.txt",
    "Sitemap: " + SITE_ORIGIN + "/sitemap.xml",
    "",
  ].join("\n");
}
export function sitemapXml(
  collectionSlugs?: readonly string[],
  artisanSlugs?: readonly string[],
): string {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    sitemapPaths(collectionSlugs, artisanSlugs)
      .map((p) => "<url><loc>" + SITE_ORIGIN + p + "</loc></url>")
      .join("") +
    "</urlset>\n"
  );
}
export function llmsText(collectionSlugs?: readonly string[]): string {
  return (
    "# House of Serendip\n\n> " +
    SITE_DESCRIPTION +
    "\n\nHouse of Serendip, founded by Thuan Musafer and based in Glasgow, Scotland, centrally manages importing, consignment, distribution and retail/wholesale. Online payment is not yet available; orders are confirmed by email. Contact: info@houseofserendip.com. No institutional endorsement is claimed.\n\n## Public information\n" +
    sitemapPaths(collectionSlugs)
      .map(
        (p) =>
          "- [" +
          (p === "/" ? "Homepage" : p.slice(1).replaceAll("-", " ")) +
          "](" +
          SITE_ORIGIN +
          p +
          ")",
      )
      .join("\n") +
    "\n"
  );
}
export const organizationSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": SITE_ORIGIN + "/#organization",
      name: "House of Serendip",
      url: SITE_ORIGIN,
      logo: SITE_ORIGIN + "/logo-600.png",
      description: SITE_DESCRIPTION,
      email: "info@houseofserendip.com",
      sameAs: [
        "https://www.facebook.com/HouseOfSerendip/",
        "https://www.instagram.com/houseofserendipuk/",
        "https://uk.pinterest.com/houseofserendipuk/",
      ],
      founder: { "@type": "Person", name: "Thuan Musafer" },
      address: {
        "@type": "PostalAddress",
        addressLocality: "Glasgow",
        addressRegion: "Scotland",
        addressCountry: "GB",
      },
      areaServed: [
        { "@type": "Country", name: "United Kingdom" },
        { "@type": "Place", name: "Europe" },
      ],
    },
    {
      "@type": "WebSite",
      "@id": SITE_ORIGIN + "/#website",
      url: SITE_ORIGIN,
      name: "House of Serendip",
      description: SITE_DESCRIPTION,
      inLanguage: "en",
      publisher: { "@id": SITE_ORIGIN + "/#organization" },
    },
  ],
};
