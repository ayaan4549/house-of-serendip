import { useOptionalRetail } from "@/modules/commerce/RetailProvider";
import { offer } from "@/modules/commerce/retail";
import { Link } from "@tanstack/react-router";
import type { Product } from "@/data/products";
import { findMaker, useCatalogue, useCategoryName } from "@/modules/catalogue/catalogue-context";
import { formatGBP } from "@/lib/cart";
import { ShowcaseBadge } from "./bits";

export function ProductCard({ product }: { product: Product }) {
  const categoryName = useCategoryName();
  const demo = useOptionalRetail();
  // Database prices are authoritative; the in-browser demo basket only prices the built-in showcase.
  const catalogue = useCatalogue();
  const fromDatabase = catalogue.source === "database";
  const maker = findMaker(catalogue, product.makerId);
  const makerName = maker?.title ?? product.makerBrand;
  const current = demo && !fromDatabase ? offer(demo.state, product.slug) : undefined;
  const showcase = product.mode === "demo";
  return (
    <article className="group flex flex-col" data-testid="product-card">
      <Link
        to="/shop/$slug"
        params={{ slug: product.slug }}
        className="relative block overflow-hidden rounded-lg bg-secondary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <img
          src={product.image}
          alt={showcase ? `${product.name} — illustrative image` : product.name}
          loading="lazy"
          decoding="async"
          className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {showcase && <ShowcaseBadge className="absolute left-2 top-2" />}
      </Link>
      <div className="mt-3 flex flex-1 flex-col">
        <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
          {categoryName(product.category)}
        </p>
        <h3 className="mt-1 text-xl leading-tight">
          <Link to="/shop/$slug" params={{ slug: product.slug }} className="hover:text-primary">
            {product.name}
          </Link>
        </h3>
        {makerName && (
          <p className="mt-1 text-xs text-muted-foreground">
            By{" "}
            {maker ? (
              <Link
                to="/artisans/$slug"
                params={{ slug: maker.id }}
                className="underline underline-offset-2 hover:text-primary"
              >
                {makerName}
              </Link>
            ) : (
              makerName
            )}
            {showcase ? " · Showcase example" : ""}
          </p>
        )}
        <p className="mt-1 text-base font-medium">
          {formatGBP(current?.unitGross ?? product.pricePence)}{" "}
          {showcase && (
            <span className="text-xs font-normal text-muted-foreground">illustrative price</span>
          )}
          {!showcase && product.available !== undefined && (
            <span className="block text-xs text-muted-foreground">
              {product.available > 0 ? `${product.available} in stock` : "Out of stock"}
            </span>
          )}
          {current && (
            <span className="block text-xs text-muted-foreground">
              {current.available ? current.available + " demo units" : "Unavailable in demo"}
            </span>
          )}
        </p>
      </div>
    </article>
  );
}
