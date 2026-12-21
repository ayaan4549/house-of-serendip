import { useSiteCopy } from "@/modules/content/site-copy-context";
import { POLICIES } from "@/modules/content/content-fields";
import { BasketLink } from "@/modules/commerce/RetailViews";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Menu, Search, UserRound, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { collectionCopy } from "@/modules/catalogue/collections";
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
  const collections = useCollections();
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
      <footer className="bg-teal-deep text-primary-foreground">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr] lg:px-8">
          <div>
            <Link to="/" className="font-serif text-3xl">
              House of Serendip
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-primary-foreground/80">
              {copy.footerTagline}
            </p>
            {(copy.contactEmail || copy.contactPhone) && (
              <div className="mt-4 grid gap-1 text-sm">
                {copy.contactEmail && (
                  <a href={`mailto:${copy.contactEmail}`} className="underline underline-offset-4">
                    {copy.contactEmail}
                  </a>
                )}
                {copy.contactPhone && (
                  <a href={`tel:${copy.contactPhone.replace(/[^+\d]/g, "")}`}>
                    {copy.contactPhone}
                  </a>
                )}
              </div>
            )}
          </div>
          <div>
            <h2 className="mb-4 font-sans text-sm font-semibold">Discover</h2>
            <div className="grid gap-3 text-sm">
              <Link to="/shop" search={{ category: "all", q: "", sort: "featured" }}>
                Collections
              </Link>
              {collections.map((c) => (
                <Link
                  key={c.id}
                  to="/collections/$slug"
                  params={{ slug: c.slug }}
                  search={{ q: "", sort: "featured" }}
                >
                  {collectionCopy(c).title}
                </Link>
              ))}
              <Link to="/artisans">Our artisans</Link>
              <Link to="/about">Mission & values</Link>
            </div>
          </div>
          <div>
            <h2 className="mb-4 font-sans text-sm font-semibold">Work with us</h2>
            <div className="grid gap-3 text-sm">
              <Link to="/wholesale">Wholesale & trade</Link>
              <Link to="/artisan" search={{ lang: "en" }}>
                Artisan portal
              </Link>
              <Link to="/partnerships">Institutional partnerships</Link>
            </div>
          </div>
          <div>
            <h2 className="mb-4 font-sans text-sm font-semibold">Customer care</h2>
            <div className="grid gap-3 text-sm">
              <Link to="/help">Help centre</Link>
              <Link to="/contact">Contact us</Link>
              <Link to="/account">My account</Link>
              {POLICIES.filter((p) => copy[p.key]).map((p) => (
                <Link key={p.slug} to="/policies/$slug" params={{ slug: p.slug }}>
                  {p.title}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <div className="border-t border-primary-foreground/20 px-5 py-5 text-center text-xs text-primary-foreground/80">
          © {new Date().getFullYear()} House of Serendip
          {copy.companyName &&
            ` · ${copy.companyName}${copy.companyNumber ? `, company no. ${copy.companyNumber}` : ""}${
              copy.companyAddress
                ? `, registered office: ${copy.companyAddress.replace(/\n/g, ", ")}`
                : ""
            }`}
          {copy.footerNotice && ` · ${copy.footerNotice}`}
        </div>
      </footer>
    </>
  );
}
