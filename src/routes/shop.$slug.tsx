import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { ShowcaseBadge, Notice } from "@/components/site/bits";
import { useOptionalRetail } from "@/modules/commerce/RetailProvider";
import { offer } from "@/modules/commerce/retail";
import { ProductActions } from "@/modules/commerce/RetailViews";
import { ProductCard } from "@/components/site/product-card";
import { categoryName, DELIVERY_TARGET, PRODUCTS } from "@/data/products";
import { publicCatalogue } from "@/modules/catalogue/repository";
import { getMaker } from "@/data/makers";
import { formatGBP } from "@/lib/cart";

export const Route = createFileRoute("/shop/$slug")({
  loader: async ({ params }) => {
    const product = await publicCatalogue.bySlug(params.slug);
    if (!product) throw notFound();
    return { product };
  },
  head: ({ loaderData }) => {
    const title = loaderData
      ? `${loaderData.product.name} (Showcase example) — House of Serendip`
      : "Showcase example — House of Serendip";
    const description = loaderData?.product.short ?? "A showcase example from House of Serendip.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: ProductPage,
  notFoundComponent: ProductNotFound,
  errorComponent: ProductError,
});

function ProductNotFound() {
  return (
    <div className="mx-auto max-w-2xl px-5 py-24 text-center">
      <h1 className="text-4xl">We couldn't find that piece</h1>
      <Link
        to="/shop"
        search={{ category: "all", q: "", sort: "featured" }}
        className="mt-6 inline-block text-primary underline underline-offset-4"
      >
        Back to collections
      </Link>
    </div>
  );
}

function ProductError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="mx-auto max-w-2xl px-5 py-24 text-center">
      <h1 className="text-4xl">This page didn't load</h1>
      <p className="mt-2 text-muted-foreground">Please try again.</p>
    </div>
  );
}

function ProductPage() {
  const { product } = Route.useLoaderData();
  const maker = getMaker(product.makerId);
  const demo = useOptionalRetail();
  const currentPrice = demo
    ? (offer(demo.state, product.slug)?.unitGross ?? product.pricePence)
    : product.pricePence;
  return (
    <main className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-10 md:grid-cols-2 md:px-8 md:py-16">
      <Link
        to="/shop"
        search={{ category: "all", q: "", sort: "featured" }}
        className="text-sm underline underline-offset-4 md:col-span-2"
      >
        ← Back to collections
      </Link>
      <div className="relative overflow-hidden rounded-lg bg-secondary self-start">
        <img
          src={product.image}
          alt={`${product.name} — illustrative image`}
          className="aspect-[4/5] w-full object-cover"
          fetchPriority="high"
        />
        <ShowcaseBadge className="absolute left-3 top-3" />
      </div>
      <div className="min-w-0">
        <p className="eyebrow text-gold-deep">{categoryName(product.category)}</p>
        <h1 className="mt-3 text-4xl leading-tight md:text-5xl">{product.name}</h1>
        <p className="mt-3 text-2xl font-medium">
          {formatGBP(currentPrice)}{" "}
          <span className="text-sm font-normal text-muted-foreground">illustrative price</span>
        </p>
        <p className="mt-5 leading-relaxed text-muted-foreground">{product.description}</p>

        <Notice title="Showcase example — simulated shopping only" className="mt-6">
          The image is illustrative, not a photo of actual stock. No real orders or payments are
          taken.
        </Notice>

        <ProductActions product={product} />
        <h2 className="mt-8 text-2xl">Product details</h2>
        <p className="mt-2 text-muted-foreground">
          Standard illustrative variant · Exact size, finish and dimensions to be verified with a
          real maker before sale.
        </p>
        <h2 className="mt-8 text-2xl">Materials</h2>
        <ul className="mt-2 list-disc pl-5 text-muted-foreground">
          {product.materials.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>

        <h2 className="mt-8 text-2xl">Handmade variations</h2>
        <p className="mt-2 text-muted-foreground">{product.variation}</p>

        {maker ? (
          <>
            <h2 className="mt-8 text-2xl">Maker story</h2>
            <p className="mt-2 text-sm font-medium">
              {maker.title} · {maker.region} · Showcase example, not a real partner
            </p>
            <p className="mt-2 text-muted-foreground">{maker.story}</p>
          </>
        ) : null}

        <h2 className="mt-8 text-2xl">Delivery</h2>
        <p className="mt-2 text-muted-foreground">
          {DELIVERY_TARGET}. This is our target for a future service, not available today.
        </p>
      </div>
      <section className="md:col-span-2">
        <h2 className="mb-5 text-3xl">Related pieces</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {PRODUCTS.filter((p) => p.category === product.category && p.slug !== product.slug)
            .slice(0, 3)
            .map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
        </div>
      </section>
    </main>
  );
}
