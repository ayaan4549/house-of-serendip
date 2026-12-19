import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { ShowcaseBadge, Notice } from "@/components/site/bits";
import { categoryName, DELIVERY_TARGET, getProduct } from "@/data/products";
import { getMaker } from "@/data/makers";
import { formatGBP } from "@/lib/cart";

export const Route = createFileRoute("/shop/$slug")({
  loader: ({ params }) => {
    const product = getProduct(params.slug);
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
      <Link to="/" className="mt-6 inline-block text-primary underline underline-offset-4">
        Back to home
      </Link>
    </div>
  );
}

function ProductError({ error }: ErrorComponentProps) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-24 text-center">
      <h1 className="text-4xl">This page didn't load</h1>
      <p className="mt-2 text-muted-foreground">{error instanceof Error ? error.message : "Please try again."}</p>
    </div>
  );
}

function ProductPage() {
  const { product } = Route.useLoaderData();
  const maker = getMaker(product.makerId);
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-10 md:grid-cols-2 md:px-8 md:py-16">
      <div className="relative overflow-hidden rounded-lg bg-secondary">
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
        <p className="mt-3 text-2xl font-medium">{formatGBP(product.pricePence)}</p>
        <p className="mt-5 leading-relaxed text-muted-foreground">{product.description}</p>

        <Notice title="Showcase example — not for sale yet" className="mt-6">
          The image is illustrative, not a photo of actual stock. No orders or payments are taken.
        </Notice>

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
              {maker.title} · Showcase example, not a real partner
            </p>
            <p className="mt-2 text-muted-foreground">{maker.story}</p>
          </>
        ) : null}

        <h2 className="mt-8 text-2xl">Delivery</h2>
        <p className="mt-2 text-muted-foreground">
          {DELIVERY_TARGET}. This is our target for a future service, not available today.
        </p>
      </div>
    </div>
  );
}
