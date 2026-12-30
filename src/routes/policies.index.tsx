import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero } from "@/components/site/bits";
import { useSiteCopy } from "@/modules/content/site-copy-context";
import { POLICIES } from "@/modules/content/content-fields";

/** Website policies: every policy page, published or not yet published. */
export const Route = createFileRoute("/policies/")({
  head: () => ({ meta: [{ title: "Website policies | House of Serendip" }] }),
  component: Policies,
});

function Policies() {
  const copy = useSiteCopy();
  return (
    <main>
      <PageHero eyebrow="Customer care" title="Website policies" />
      <ul className="mx-auto max-w-3xl divide-y px-5 py-12">
        {POLICIES.map((p) => (
          <li key={p.slug} className="flex items-center justify-between gap-4 py-4">
            <Link
              to="/policies/$slug"
              params={{ slug: p.slug }}
              className="font-medium underline-offset-4 hover:underline"
            >
              {p.title}
            </Link>
            {!copy[p.key] && <span className="text-sm text-muted-foreground">Being prepared</span>}
          </li>
        ))}
      </ul>
    </main>
  );
}
