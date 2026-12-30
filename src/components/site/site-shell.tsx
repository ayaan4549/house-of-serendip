import { COMPANY } from "@/lib/company";
import { useSiteCopy } from "@/modules/content/site-copy-context";
import { POLICIES } from "@/modules/content/content-fields";
import { BasketLink } from "@/modules/commerce/RetailViews";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Menu, Search, UserRound, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { collectionCopy, topCollections } from "@/modules/catalogue/collections";
import { useCollections } from "@/modules/catalogue/catalogue-context";

const nav = [
  { to: "/artisans", label: "Our artisans" },
  { to: "/about", label: "Our story" },
  { to: "/wholesale", label: "Trade" },
] as const;
export function SiteShell({ children }: { children: ReactNode }) {
  const WEBSITE_COPY = useSiteCopy();
  const copy = WEBSITE_COPY;
  const [open, setOpen] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  // Navigation lists top-level collections; subcollections appear on their parent's page.
  const collections = topCollections(useCollections());
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-card focus:p-4"
      >
        Skip to content
      </a>
      <div className="bg-teal-deep px-4 py-2 text-center text-xs tracking-wide text-primary-foreground">
        {WEBSITE_COPY.banner}
      </div>
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-4 sm:px-5 lg:px-8">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-3 text-primary"
            onClick={() => setOpen(false)}
            aria-label="House of Serendip home"
          >
            <img
              src="/logo-mark-96.png"
              alt=""
              width={48}
              height={48}
              className="h-10 w-10 rounded-sm sm:h-12 sm:w-12"
            />
            <span>
              <span className="block font-serif text-xl leading-none sm:text-3xl">
                House of Serendip
              </span>
              <span className="mt-1 block text-[0.58rem] tracking-[.24em] uppercase">
                Crafted in Sri Lanka
              </span>
            </span>
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
            <div
              className="relative"
              onKeyDown={(e) => {
                if (e.key === "Escape") setCollectionsOpen(false);
              }}
            >
              <button
                aria-expanded={collectionsOpen}
                aria-controls="desktop-collections"
                type="button"
                onClick={() => setCollectionsOpen((v) => !v)}
                className="flex items-center gap-1 py-3 text-sm hover:text-gold-deep"
              >
                Collections <ChevronDown size={15} />
              </button>
              {collectionsOpen && (
                <div
                  id="desktop-collections"
                  className="absolute left-0 top-full z-30 grid min-w-60 gap-1 border bg-card p-3 shadow-lg"
                >
                  <Link
                    to="/shop"
                    search={{ category: "all", q: "", sort: "featured" }}
                    onClick={() => setCollectionsOpen(false)}
                    className="border-b px-3 py-2 font-medium"
                  >
                    All collections
                  </Link>
                  {collections.map((c) => (
                    <Link
                      key={c.id}
                      to="/collections/$slug"
                      params={{ slug: c.slug }}
                      search={{ q: "", sort: "featured" }}
                      onClick={() => setCollectionsOpen(false)}
                      className="px-3 py-2 text-sm hover:bg-secondary"
                    >
                      {collectionCopy(c).title}
                    </Link>
                  ))}
                </div>
              )}
            </div>
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}

                className="text-sm hover:text-gold-deep"
                activeProps={{ className: "font-semibold underline underline-offset-8" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <BasketLink />
            <Link
              to="/shop"
              search={{ category: "all", q: "", sort: "featured" }}
              aria-label="Search collections"
              className="flex size-10 items-center justify-center"
            >
              <Search size={20} />
            </Link>
            <Link
              to="/account"
              aria-label="Customer account"
              className="hidden size-10 items-center justify-center sm:flex"
            >
              <UserRound size={20} />
            </Link>
            <button
              type="button"
              className="flex size-11 items-center justify-center lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-navigation"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {open && (
          <nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            className="grid border-t px-5 py-3 lg:hidden"
          >
            <Link
              to="/shop"
              search={{ category: "all", q: "", sort: "featured" }}
              onClick={() => setOpen(false)}
              className="border-b py-3 font-semibold"
            >
              All collections
            </Link>
            <div className="grid gap-1 border-b pb-3 pt-2 pl-3">
              {collections.map((c) => (
                <Link
                  key={c.id}
                  to="/collections/$slug"
                  params={{ slug: c.slug }}
                  search={{ q: "", sort: "featured" }}
                  onClick={() => setOpen(false)}
                  className="py-2 text-sm"
                >
                  {collectionCopy(c).title}
                </Link>
              ))}
            </div>
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="border-b py-3"
              >
                {item.label}
              </Link>
            ))}
            <Link to="/account" onClick={() => setOpen(false)} className="py-3">
              Customer account
            </Link>
          </nav>
        )}
      </header>
      <div id="main-content">{children}</div>
      {/* Footer: name and tagline, UK and Sri Lanka business details kept separate (as on the approved
          letterhead), three link columns and the copyright line. */}
      <footer className="px-3 pb-3 pt-10 sm:px-6 sm:pb-6">
        <div className="mx-auto max-w-7xl rounded-xl bg-teal-deep px-6 py-8 text-primary-foreground sm:px-8 sm:py-10">
          <Link to="/" className="font-sans text-3xl font-semibold sm:text-4xl">
            House of Serendip
          </Link>
          <p className="mt-6 text-lg text-gold">Rooted in Sri Lanka. Connected to the world.</p>

          <div className="mt-10 grid gap-8 border-t border-primary-foreground/25 pt-10 text-lg sm:grid-cols-2">
            <address className="not-italic">
              <h2 className="font-sans text-2xl font-medium text-gold">United Kingdom</h2>
              <p className="mt-3 text-2xl font-semibold">
                {copy.companyName || "House of Serendip"}
              </p>
              {copy.companyNumber && <p className="mt-2">Company number: {copy.companyNumber}</p>}
              <p className="mt-2">
                {(copy.companyAddress || "1/2, 165 Earl Street, Glasgow, G14 0DB, United Kingdom")
                  .split("\n")
                  .map((l) => l.trim().replace(/[,.]$/, ""))
                  .filter(Boolean)
                  .join(", ")}
              </p>
              <p className="mt-1">
                <a href={`mailto:${copy.contactEmail || "info@houseofserendip.com"}`}>
                  {copy.contactEmail || "info@houseofserendip.com"}
                </a>
              </p>
              {copy.contactPhone && (
                <p className="mt-1">
                  <a href={`tel:${copy.contactPhone.replace(/[^+\d]/g, "")}`}>
                    {copy.contactPhone}
                  </a>
                </p>
              )}
            </address>
            <address className="not-italic">
              <h2 className="font-sans text-2xl font-medium text-gold">
                Sri Lanka — Operations Partner
              </h2>
              <p className="mt-3 text-2xl font-semibold">
                Lakshan Expo Ceylon International (Pvt) Ltd
              </p>
              <p className="mt-2">No. 6A 1/1, Pirivena Mawatha, Mount Lavinia, 10370, Sri Lanka</p>
              <p className="mt-1">Registration: PV00344273</p>
            </address>
          </div>

          <div className="mt-10 grid gap-8 border-t border-primary-foreground/25 pt-10 text-lg sm:grid-cols-3">
            <nav aria-label="Discover">
              <h2 className="font-sans text-2xl font-semibold">Discover</h2>
              <div className="mt-3 grid gap-2">
                <Link to="/shop" search={{ category: "all", q: "", sort: "featured" }}>
                  Collections
                </Link>
                <Link to="/artisans">Our artisans</Link>
                <Link to="/about">Our story</Link>
              </div>
            </nav>
            <nav aria-label="Work with us">
              <h2 className="font-sans text-2xl font-semibold">Work with us</h2>
              <div className="mt-3 grid gap-2">
                <Link to="/wholesale">Wholesale & trade</Link>
                <Link to="/artisan" search={{ lang: "en" }}>
                  Artisan portal
                </Link>
                <Link to="/partnerships">Partnerships</Link>
              </div>
            </nav>
            <nav aria-label="Customer care">
              <h2 className="font-sans text-2xl font-semibold">Customer care</h2>
              <div className="mt-3 grid gap-2">
                <Link to="/contact">Contact us</Link>
                <Link to="/help">Help centre</Link>
                <Link to="/policies">Website policies</Link>
              </div>
            </nav>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-primary-foreground/25 pt-8 text-lg text-primary-foreground/85">
            <div>
              <p>© {new Date().getFullYear()} House of Serendip. All rights reserved.</p>
              <p className="mt-2 font-semibold text-gold">Powered by {COMPANY.name}</p>
              {/* UK companies must show these four details on their website. */}
              <p className="mt-1 max-w-3xl text-base">
                House of Serendip is a trading name of {COMPANY.name}, registered in{" "}
                {COMPANY.registeredIn}, company number {COMPANY.number}. Registered office:{" "}
                {COMPANY.office}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-0 sm:gap-x-6">
              <a
                href="https://www.facebook.com/HouseOfSerendip/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 hover:text-gold"
                aria-label="House of Serendip on Facebook (opens in a new tab)"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
                  <path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07c0 6.02 4.39 11.02 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.09 24 18.09 24 12.07z" />
                </svg>
                Facebook
              </a>
              <a
                href="https://www.instagram.com/houseofserendipuk/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 hover:text-gold"
                aria-label="House of Serendip on Instagram (opens in a new tab)"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-6 w-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
                  <circle cx="12" cy="12" r="4.5" />
                  <circle cx="17.6" cy="6.4" r="1.1" fill="currentColor" stroke="none" />
                </svg>
                Instagram
              </a>
              <a
                href="https://uk.pinterest.com/houseofserendipuk/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 hover:text-gold"
                aria-label="House of Serendip on Pinterest (opens in a new tab)"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.08 3.16 9.42 7.62 11.17-.1-.95-.2-2.4.04-3.44l1.4-5.96s-.36-.72-.36-1.78c0-1.66.97-2.9 2.17-2.9 1.02 0 1.52.77 1.52 1.69 0 1.03-.65 2.57-.99 4-.28 1.19.6 2.17 1.78 2.17 2.13 0 3.77-2.25 3.77-5.5 0-2.87-2.06-4.88-5.01-4.88-3.41 0-5.42 2.56-5.42 5.21 0 1.03.4 2.14.89 2.74.1.12.11.22.08.34l-.33 1.36c-.05.22-.18.27-.41.16-1.5-.7-2.43-2.89-2.43-4.65 0-3.78 2.75-7.26 7.92-7.26 4.16 0 7.39 2.96 7.39 6.93 0 4.13-2.61 7.46-6.23 7.46-1.22 0-2.36-.63-2.75-1.38l-.75 2.85c-.27 1.04-1 2.35-1.49 3.15A12 12 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
                </svg>
                Pinterest
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
