import { seo } from "@/modules/content/seo";
import { createFileRoute } from "@tanstack/react-router";
import { CatalogueResults } from "@/components/site/catalogue-results";
import { parseFilters } from "@/modules/catalogue/catalogue";
import { publicCatalogue } from "@/modules/catalogue/repository";

export const Route = createFileRoute("/shop/")({
  validateSearch: parseFilters,
  head: ({ matches }) => seo(matches, "seoShopTitle", "seoShopDescription"),
  loader: () => publicCatalogue.list(),
  component: Shop,
});
function Shop() {
  const filters = Route.useSearch();
  const products = Route.useLoaderData();
  const navigate = Route.useNavigate();
  return (
    <main className="mx-auto max-w-7xl px-5 py-10 lg:px-8 lg:py-14">
      <div className="max-w-3xl">
        <p className="eyebrow text-gold-deep">Sri Lankan craft</p>
        <h1 className="mt-2 text-5xl lg:text-6xl">Explore the collections</h1>
        <p className="mt-4 text-muted-foreground">
          Browse our illustrative catalogue by craft, material or price. These are demonstration
          products, not available stock.
        </p>
      </div>
      <CatalogueResults
        products={products}
        filters={filters}
        update={(changes) => {
          void navigate({ search: (old) => ({ ...old, ...changes }) });
        }}
        upcoming={filters.category === "hand-painted-art"}
      />
    </main>
  );
}
