import { Link } from "@tanstack/react-router";
import { ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { categoryName, type Product } from "@/data/products";
import { formatGBP } from "@/lib/cart";
import { ShowcaseBadge } from "./bits";
import { useCart } from "./cart-context";

export function ProductCard({ product }: { product: Product }) {
  const { add } = useCart();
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
          loading="lazy"
          className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <ShowcaseBadge className="absolute left-2 top-2" />
      </Link>
      <div className="mt-3 flex flex-1 flex-col">
        <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{categoryName(product.category)}</p>
        <h3 className="mt-1 text-xl leading-tight">
          <Link to="/shop/$slug" params={{ slug: product.slug }} className="hover:text-primary">
            {product.name}
          </Link>
        </h3>
        <p className="mt-1 text-base font-medium">{formatGBP(product.pricePence)}</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-3 w-full"
          aria-label={`Add ${product.name} to basket`}
          onClick={() => {
            add(product.slug);
            toast.success(`${product.name} added to your demo basket`);
          }}
        >
          <ShoppingBag aria-hidden="true" /> Add to basket
        </Button>
      </div>
    </article>
  );
}
