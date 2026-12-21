import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { CollectionPage } from "@/components/site/collection-page";
import { collectionCopy } from "@/modules/catalogue/collections";
import { parseFilters, type CatalogueFilters } from "@/modules/catalogue/catalogue";
import { publicCatalogue } from "@/modules/catalogue/repository";
export const Route = createFileRoute("/collections/$slug")({
  validateSearch: (
    input: Record<string, unknown>,
  ): Partial<Pick<CatalogueFilters, "q" | "sort" | "material" | "artisan" | "price" | "stock">> => {
    const { q, sort, material, artisan, price, stock } = parseFilters(input);
    return {
      ...(q ? { q } : {}),
      ...(sort !== "featured" ? { sort } : {}),
      ...(material ? { material } : {}),
      ...(artisan ? { artisan } : {}),
      ...(price ? { price } : {}),
      ...(stock ? { stock } : {}),
    };
  },
  loader: async ({ params }) => {
    const catalogue = await publicCatalogue.all();
    const collection = await publicCatalogue.collection(params.slug);
    if (!collection) throw notFound();
    const products =
      collection.status === "published"
        ? catalogue.products.filter((p) => p.category === collection.id)
        : [];
    const makers = catalogue.makers.filter((m) => collection.makerIds.includes(m.id));
    return { collection, products, makers };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return {
        meta: [
          { title: "Collection not found — House of Serendip" },
          { name: "robots", content: "noindex, nofollow" },
        ],
      };
    const { collection } = loaderData;
    const copy = collectionCopy(collection);
    const title = copy.title + " Collection — House of Serendip";
    const description = copy.description + " Development preview; no orders or payments.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
      ],
    };
  },
  component: CollectionRoute,
  notFoundComponent: () => (
    <main className="mx-auto max-w-3xl px-5 py-20">
      <h1 className="text-4xl">Collection not found</h1>
      <Link
        to="/shop"
        search={{ category: "all", q: "", sort: "featured" }}
        className="mt-5 inline-block underline"
      >
        View all collections
      </Link>
    </main>
  ),
});
function CollectionRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <CollectionPage
      {...data}
      filters={parseFilters({ ...search, category: data.collection.id })}
      update={(changes) => {
        const { q, sort, material } = changes;
        void navigate({
          search: (old) => ({
            ...old,
            ...(q !== undefined ? { q } : {}),
            ...(sort !== undefined ? { sort } : {}),
            ...(material !== undefined ? { material } : {}),
          }),
        });
      }}
    />
  );
}
