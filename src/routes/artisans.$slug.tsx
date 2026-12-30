import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Notice } from "@/components/site/bits";
import { ProductCard } from "@/components/site/product-card";
import { useCategoryName } from "@/modules/catalogue/catalogue-context";
import { publicCatalogue } from "@/modules/catalogue/repository";

export const Route = createFileRoute("/artisans/$slug")({
  loader: async ({ params }) => {
    const catalogue = await publicCatalogue.all();
    const maker = catalogue.makers.find((m) => m.id === params.slug);
    if (!maker) throw notFound();
    return { maker, products: catalogue.products.filter((p) => p.makerId === maker.id) };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return {
        meta: [
          { title: "Artisan not found | House of Serendip" },
          { name: "robots", content: "noindex, nofollow" },
        ],
      };
    const { maker } = loaderData;
    const title = `${maker.title}${maker.mode === "demo" ? " (example)" : ""} | House of Serendip`;
    const description = maker.story.replace(/\s+/g, " ").slice(0, 160);
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        // Examples are for showing how the site works, not for search engines.
        ...(maker.mode === "demo" ? [{ name: "robots", content: "noindex, nofollow" }] : []),
      ],
    };
  },
  component: ArtisanPage,
  notFoundComponent: () => (
    <main className="mx-auto max-w-3xl px-5 py-20">
      <h1 className="text-4xl">We couldn't find that artisan</h1>
      <Link to="/artisans" className="mt-5 inline-block underline underline-offset-4">
        See all our artisans
      </Link>
    </main>
  ),
});

function ArtisanPage() {
  const { maker, products } = Route.useLoaderData();
  const categoryName = useCategoryName();
  const demo = maker.mode === "demo";
  const collections = [...new Set(products.map((p) => p.category))];
  return (
    <main>
      <nav
        aria-label="Breadcrumb"
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-5 py-4 text-sm md:px-8"
      >
        <Link to="/" className="underline">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/artisans" className="underline">
          Our artisans
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{maker.title}</span>
      </nav>
      <section className="bg-teal-deep text-primary-foreground">
        <div className={"mx-auto grid max-w-6xl " + (maker.image ? "md:grid-cols-2" : "")}>
          <div className="flex flex-col justify-center px-5 py-12 md:px-8 lg:py-16">
            {(demo || maker.craft) && (
              <p className="eyebrow text-gold">
                {[demo ? "Illustrative example" : "", maker.craft].filter(Boolean).join(" · ")}
              </p>
            )}
            <h1 className="mt-4 break-words text-4xl md:text-5xl">{maker.title}</h1>
            {maker.region && <p className="mt-4 text-primary-foreground/90">{maker.region}</p>}
            {maker.madeIn && (
              <p className="mt-2 font-medium text-gold">Handmade in {maker.madeIn}</p>
            )}
          </div>
          {maker.image && (
            <img
              src={maker.image}
              alt={demo ? `${maker.title}, illustrative scene` : maker.title}
              className="aspect-[4/3] h-full max-h-[480px] w-full object-cover"
              fetchPriority="high"
            />
          )}
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        {demo && (
          <Notice title="This is an example page">
            It shows how an artisan's own page works. It does not describe a real person or partner,
            and the products and prices are illustrative.
          </Notice>
        )}
        <div
          className={
            "grid gap-10 " + (maker.makes ? "md:grid-cols-2 " : "") + (demo ? "mt-10" : "")
          }
        >
          <section>
            <h2 className="text-3xl">About</h2>
            <p className="mt-3 max-w-prose whitespace-pre-line leading-relaxed text-muted-foreground">
              {maker.story}
            </p>
          </section>
          {maker.makes && (
            <section>
              <h2 className="text-3xl">What they make</h2>
              <p className="mt-3 max-w-prose whitespace-pre-line leading-relaxed text-muted-foreground">
                {maker.makes}
              </p>
            </section>
          )}
        </div>
        <section className="mt-14">
          <h2 className="text-3xl">Made by {maker.title}</h2>
          {products.length > 0 ? (
            <>
              <p className="mt-2 text-sm text-muted-foreground">
                In{" "}
                {collections.map((c, i) => (
                  <span key={c}>
                    {i > 0 && (i === collections.length - 1 ? " and " : ", ")}
                    <Link
                      to="/collections/$slug"
                      params={{ slug: c }}
                      className="underline underline-offset-4"
                    >
                      {categoryName(c)}
                    </Link>
                  </span>
                ))}
              </p>
              <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
                {products.map((p) => (
                  <ProductCard key={p.slug} product={p} />
                ))}
              </div>
            </>
          ) : (
            <p className="mt-3 text-muted-foreground">Their first pieces are on the way.</p>
          )}
        </section>
      </div>
    </main>
  );
}
