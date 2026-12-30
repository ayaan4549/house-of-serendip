import { createFileRoute, notFound } from "@tanstack/react-router";
import { PageHero } from "@/components/site/bits";
import { useSiteCopy } from "@/modules/content/site-copy-context";
import { POLICIES } from "@/modules/content/content-fields";

export const Route = createFileRoute("/policies/$slug")({
  loader: ({ params }) => {
    const policy = POLICIES.find((p) => p.slug === params.slug);
    if (!policy) throw notFound();
    return { policy };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.policy.title ?? "Policy"} | House of Serendip` }],
  }),
  component: Policy,
});

function Policy() {
  const { policy } = Route.useLoaderData();
  const copy = useSiteCopy();
  const text = copy[policy.key];
  return (
    <main>
      <PageHero eyebrow="Policies" title={policy.title} />
      <div className="mx-auto max-w-3xl px-5 py-12">
        {text ? (
          <div className="whitespace-pre-line leading-relaxed">{text}</div>
        ) : (
          <p className="text-muted-foreground">This page has not been published yet.</p>
        )}
      </div>
    </main>
  );
}
