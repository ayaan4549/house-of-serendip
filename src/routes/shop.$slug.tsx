import { useState } from "react";
import { isMediaSlug, sessionProduct, sessionProducts } from "@/modules/media/catalogue";
import type { Product } from "@/data/products";
import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { ShowcaseBadge, Notice } from "@/components/site/bits";
import { useOptionalRetail } from "@/modules/commerce/RetailProvider";
import { offer } from "@/modules/commerce/retail";
import { ProductActions } from "@/modules/commerce/RetailViews";
import { LiveProductActions } from "@/modules/shop/LiveShop";
import { ProductCard } from "@/components/site/product-card";
import { DELIVERY_TARGET } from "@/data/products";
import { useCatalogue, useCategoryName, findMaker } from "@/modules/catalogue/catalogue-context";
import { publicCatalogue } from "@/modules/catalogue/repository";
import { formatGBP } from "@/lib/cart";

export const Route = createFileRoute("/shop/$slug")({
  loader: async ({ params }) => {
    const product = await publicCatalogue.bySlug(params.slug);
    if (!product && !isMediaSlug(params.slug)) throw notFound();
    return { product };
  },
  head: ({ loaderData }) => {
    const title = loaderData?.product
      ? loaderData.product.mode === "verified"
        ? `${loaderData.product.name} — House of Serendip`
        : `${loaderData.product.name} (Showcase example) — House of Serendip`
      : "Showcase example — House of Serendip";
    const description = loaderData?.product?.short ?? "A showcase example from House of Serendip.";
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
  const { product: initial } = Route.useLoaderData();
  const { slug } = Route.useParams();
  const demo = useOptionalRetail();
  const product = initial ?? (demo ? sessionProduct(demo.state, slug) : undefined);
  return product ? <ProductDetail key={product.slug} product={product} /> : <ProductNotFound />;
}
function ProductDetail({ product }: { product: Product }) {
  const catalogue = useCatalogue();
  const categoryName = useCategoryName();
  const maker = findMaker(catalogue, product.makerId);
  const demo = useOptionalRetail();
  const [selected, setSelected] = useState(0);
  const showcase = product.mode !== "verified";
  const photos = product.gallery ?? [
    { src: product.image, label: product.name + (showcase ? " — illustrative image" : "") },
  ];
  const photo = photos[selected] ?? photos[0]!;
  const currentPrice = demo
    ? catalogue.source === "database"
      ? product.pricePence
      : (offer(demo.state, product.slug)?.unitGross ?? product.pricePence)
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
      <div className="self-start space-y-3 min-w-0">
        <div className="relative overflow-hidden rounded-lg bg-secondary">
          <img
            src={photo.src}
            alt={photo.label}
            className="aspect-[4/5] w-full object-contain"
            fetchPriority="high"
          />
          {showcase && <ShowcaseBadge className="absolute left-3 top-3" />}
        </div>
        {photos.length > 1 && (
          <div className="grid grid-cols-4 gap-2">
            {photos.map((a, i) => (
              <button
                key={i}
                className={
                  "border-2 rounded overflow-hidden " +
                  (i === selected ? "border-primary" : "border-transparent")
                }
                aria-label={"View photo " + (i + 1)}
                aria-pressed={i === selected}
                onClick={() => setSelected(i)}
              >
                <img src={a.src} alt={a.label} className="aspect-square object-cover w-full" />
              </button>
            ))}
          </div>
        )}
        {product.videos?.map((v, i) => (
          <div key={i}>
            <p className="text-xs text-muted-foreground mb-2">Illustrative craftsmanship video</p>
            <video controls preload="metadata" src={v.src} className="w-full rounded-lg" />
          </div>
        ))}
      </div>
      <div className="min-w-0">
        <p className="eyebrow text-gold-deep">{categoryName(product.category)}</p>
        <h1 className="mt-3 text-4xl leading-tight md:text-5xl">{product.name}</h1>
        {maker ? (
          <p className="mt-2 font-medium text-muted-foreground">
            By{" "}
            <Link
              to="/artisans/$slug"
              params={{ slug: maker.id }}
              className="underline underline-offset-4 hover:text-primary"
            >
              {maker.title}
            </Link>
            {showcase ? " · Showcase example" : ""}
            {maker.madeIn && <span className="block">Handmade in {maker.madeIn}</span>}
          </p>
        ) : product.makerBrand ? (
          <p className="mt-2 font-medium text-muted-foreground">
            {[product.makerBrand, product.makerRegion, showcase ? "Showcase example" : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
        <p className="mt-3 text-2xl font-medium">
          {formatGBP(currentPrice)}{" "}
          {showcase && (
            <span className="text-sm font-normal text-muted-foreground">illustrative price</span>
          )}
        </p>
        <p className="mt-5 leading-relaxed text-muted-foreground">{product.description}</p>

        {showcase ? (
          <Notice title="Showcase example — simulated shopping only" className="mt-6">
            The image is illustrative, not a photo of actual stock. No real orders or payments are
            taken.
          </Notice>
        ) : (
          <Notice title="Ordering now, paying later" className="mt-6">
            Online payment is not open yet. Your order reserves the item and we contact you to
            arrange payment and delivery.
          </Notice>
        )}

        {catalogue.source === "database" && product.mode === "verified" ? (
          <LiveProductActions product={product} />
        ) : (
          <ProductActions product={product} />
        )}
        <h2 className="mt-8 text-2xl">Product details</h2>
        <p className="mt-2 text-muted-foreground">
          {!showcase
            ? [product.dimensions, product.colours].filter(Boolean).join(" · ") ||
              "Handmade, so size and finish vary slightly from piece to piece."
            : product.dimensions
              ? product.dimensions + " · " + product.colours + " · Demonstration details"
              : "Standard illustrative variant · Exact size, finish and dimensions to be verified with a real maker before sale."}
        </p>
        <h2 className="mt-8 text-2xl">Materials</h2>
        <ul className="mt-2 list-disc pl-5 text-muted-foreground">
          {product.materials.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>

        <h2 className="mt-8 text-2xl">Handmade variations</h2>
        <p className="mt-2 text-muted-foreground">{product.variation}</p>

        {product.makerStory && (
          <>
            <h2 className="mt-8 text-2xl">Maker story</h2>
            <p className="mt-2 text-muted-foreground">{product.makerStory}</p>
          </>
        )}
        {maker ? (
          <>
            <h2 className="mt-8 text-2xl">Maker story</h2>
            <p className="mt-2 text-sm font-medium">
              {maker.title} · {maker.region}
              {maker.mode === "demo" ? " · Showcase example, not a real partner" : ""}
            </p>
            <p className="mt-2 text-muted-foreground">{maker.story}</p>
            <Link
              to="/artisans/$slug"
              params={{ slug: maker.id }}
              className="mt-3 inline-block font-medium text-primary underline underline-offset-4"
            >
              See everything from {maker.title}
            </Link>
          </>
        ) : null}

        <h2 className="mt-8 text-2xl">Delivery</h2>
        <p className="mt-2 text-muted-foreground">
          {showcase
            ? `${DELIVERY_TARGET}. This is our target for a future service, not available today.`
            : "UK delivery is confirmed with you, with tracking, when we arrange payment."}
        </p>
      </div>
      <section className="md:col-span-2">
        <h2 className="mb-5 text-3xl">Related pieces</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {(demo ? sessionProducts(demo.state) : catalogue.products)
            .filter((p) => p.category === product.category && p.slug !== product.slug)
            .slice(0, 3)
            .map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
        </div>
      </section>
    </main>
  );
}
