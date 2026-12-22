import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { CollectionPage } from "@/components/site/collection-page";
import {
  collectionCopy,
  collectionFamily,
  visibleCollections,
} from "@/modules/catalogue/collections";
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
    const visible = visibleCollections(catalogue.collections);
    // Products from this collection and its published subcollections.
    const family = collectionFamily(visible, collection.slug);
    const published = new Set(visible.filter((c) => c.status === "published").map((c) => c.slug));
    const products =
      collection.status === "published"
        ? catalogue.products.filter((p) => family.has(p.category) && published.has(p.category))
        : [];
    const makerIds = new Set(visible.filter((c) => family.has(c.slug)).flatMap((c) => c.makerIds));
    const makers = catalogue.makers.filter((m) => makerIds.has(m.id));
    const children = visible.filter((c) => c.parentSlug === collection.slug);
    const parent = collection.parentSlug
      ? visible.find((c) => c.slug === collection.parentSlug)
      : undefined;
    return { collection, products, makers, children, parent };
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
    const description = copy.description;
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
