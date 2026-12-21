import { Link } from "@tanstack/react-router";
import { PRODUCTS } from "@/data/products";
import { visibleCollections, collectionCopy } from "@/modules/catalogue/collections";
import { WEBSITE_COPY } from "./website-copy";

const sections = [
  ["Header message", WEBSITE_COPY.banner],
  ["Homepage heading", WEBSITE_COPY.homeTitle + " " + WEBSITE_COPY.homeTitleSecond],
  ["Homepage introduction", WEBSITE_COPY.homeIntro],
  ["Homepage purpose", WEBSITE_COPY.homePurpose],
  ["Our Story heading", WEBSITE_COPY.title],
  ["Our Story introduction", WEBSITE_COPY.intro],
  ["Founder", WEBSITE_COPY.founder],
  ["Artisan opportunity", WEBSITE_COPY.opportunity],
  ["Craft and culture", WEBSITE_COPY.craft],
  ["Meaning of Serendip", WEBSITE_COPY.nameHistory],
  ["Meaning to our brand", WEBSITE_COPY.namePurpose],
  ["Mission", WEBSITE_COPY.mission],
  ["Vision", WEBSITE_COPY.vision],
  ["Business model", WEBSITE_COPY.business],
  ["Consignment", WEBSITE_COPY.consignment],
  ["Launch plan", WEBSITE_COPY.launch],
  ["Social impact", WEBSITE_COPY.impact],
] as const;

const pages = [
  ["/", "Homepage", "Brand presentation"],
  ["/about", "Our Story", "Founder, mission and vision"],
  ["/artisans", "Our Artisans", "Illustrative craft profiles"],
  ["/partnerships", "Institutional partnerships", "Business information"],
  ["/help", "Help centre", "Customer care information"],
  ["/account", "Customer account", "Simulated customer accounts"],
  ["/basket", "Basket", "Session-only basket"],
  ["/checkout", "Checkout", "Simulated checkout only"],
  ["/wholesale", "Wholesale & trade", "Simulated trade workflow"],
] as const;

export function WebsitePages() {
  const collections = visibleCollections();
  return (
    <div className="space-y-5">
      <section className="rounded-lg border bg-card p-4 md:p-6">
        <h3 className="text-lg font-semibold">Published website register</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Review public pages and the exact shared brand copy used by this website build. This
          register is read-only. Publishing edits requires secure administrator authentication and
          persistent storage; the public demonstration cannot change the real website.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {pages.map(([to, label, detail]) => (
            <Link key={to} to={to} className="rounded border p-3 hover:bg-secondary">
              <span className="block font-medium">{label}</span>
              <span className="block text-sm text-muted-foreground">{detail}</span>
            </Link>
          ))}
          <Link
            to="/shop"
            search={{ category: "all", q: "", sort: "featured" }}
            className="rounded border p-3 hover:bg-secondary"
          >
            <span className="block font-medium">Shop</span>
            <span className="text-sm text-muted-foreground">
              {PRODUCTS.length} showcase products
            </span>
          </Link>
          {(["en", "si", "ta"] as const).map((lang) => (
            <Link
              key={lang}
              to="/artisan"
              search={{ lang }}
              className="rounded border p-3 hover:bg-secondary"
            >
              <span className="block font-medium">
                Artisan portal — {lang === "en" ? "English" : lang === "si" ? "සිංහල" : "தமிழ்"}
              </span>
              <span className="text-sm text-muted-foreground">Session-only supplier workspace</span>
            </Link>
          ))}
        </div>
      </section>
      <section className="rounded-lg border bg-card p-4 md:p-6">
        <h3 className="text-lg font-semibold">Shared brand and story copy</h3>
        <dl className="mt-4 divide-y">
          {sections.map(([label, copy]) => (
            <div key={label} className="py-3">
              <dt className="font-medium">{label}</dt>
              <dd className="mt-1 text-sm text-muted-foreground">{copy}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="rounded-lg border bg-card p-4 md:p-6">
        <h3 className="text-lg font-semibold">Public collections and showcase products</h3>
        {collections.map((c) => (
          <details key={c.id} className="mt-3 rounded border p-3">
            <summary className="cursor-pointer font-medium">
              {collectionCopy(c).title} · {PRODUCTS.filter((p) => p.category === c.id).length}{" "}
              examples
            </summary>
            <p className="my-2 text-sm text-muted-foreground">{collectionCopy(c).description}</p>
            <Link
              to="/collections/$slug"
              params={{ slug: c.slug }}
              search={{ q: "", sort: "featured" }}
              className="text-sm underline"
            >
              View collection
            </Link>
            <ul className="mt-3 space-y-2 text-sm">
              {PRODUCTS.filter((p) => p.category === c.id).map((p) => (
                <li key={p.slug} className="flex flex-wrap justify-between gap-2 border-t pt-2">
                  <Link to="/shop/$slug" params={{ slug: p.slug }} className="underline">
                    {p.name}
                  </Link>
                  <span>£{(p.pricePence / 100).toFixed(2)} illustrative</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </section>
    </div>
  );
}
