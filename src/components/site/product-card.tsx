import { useOptionalRetail } from "@/modules/commerce/RetailProvider";
import { offer } from "@/modules/commerce/retail";
import { Link } from "@tanstack/react-router";
import type { Product } from "@/data/products";
import { useCategoryName } from "@/modules/catalogue/catalogue-context";
import { formatGBP } from "@/lib/cart";
import { ShowcaseBadge } from "./bits";

export function ProductCard({ product }: { product: Product }) {
  const categoryName = useCategoryName();
  const demo = useOptionalRetail();
  const current = demo ? offer(demo.state, product.slug) : undefined;
  return (
    <article className="group flex flex-col" data-testid="product-card">
      <Link
        to="/shop/$slug"
        params={{ slug: product.slug }}
        className="relative block overflow-hidden rounded-lg bg-secondary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <img
          src={product.image}
          alt={`${product.name} — illustrative image`}
          loading="lazy" decoding="async"
          className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <ShowcaseBadge className="absolute left-2 top-2" />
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
        {product.makerBrand && (
          <p className="mt-1 text-xs text-muted-foreground">
            {product.makerBrand} · Showcase example
          </p>
        )}
        <p className="mt-1 text-base font-medium">
          {formatGBP(current?.unitGross ?? product.pricePence)}{" "}
          <span className="text-xs font-normal text-muted-foreground">illustrative price</span>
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
