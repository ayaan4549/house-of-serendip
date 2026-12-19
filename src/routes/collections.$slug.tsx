import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { CollectionPage } from "@/components/site/collection-page";
import { collectionCopy, getCollection } from "@/modules/catalogue/collections";
import { parseFilters, type CatalogueFilters } from "@/modules/catalogue/catalogue";
import { publicCatalogue } from "@/modules/catalogue/repository";
import { MAKERS } from "@/data/makers";
export const Route = createFileRoute("/collections/$slug")({
  validateSearch: (
    input: Record<string, unknown>,
  ): Pick<CatalogueFilters, "q" | "sort" | "material"> => {
    const { q, sort, material } = parseFilters(input);
    return { q, sort, ...(material ? { material } : {}) };
  },
  loader: async ({ params }) => {
    const collection = getCollection(params.slug);
    if (!collection) throw notFound();
    const products =
      collection.status === "published"
        ? (await publicCatalogue.list()).filter((p) => p.category === collection.id)
        : [];
    const makers = MAKERS.filter((m) => collection.makerIds.includes(m.id));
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
        { name: "robots", content: "noindex, nofollow" },
      ],
      links: [
        {
          rel: "canonical",
          href:
            "https://venerable-deeppink-termite-14.hostingersite.com/collections/" +
            collection.slug,
        },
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
      filters={{ ...search, category: data.collection.id }}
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
