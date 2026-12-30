import { WEBSITE_COPY } from "./website-copy";
import type { ContentKey } from "./content-fields";

type Match = { routeId?: string; id?: string; loaderData?: unknown };

/** Published website text from the root loader, for use inside route head() functions. */
export function copyFromMatches(matches: readonly Match[] | undefined): Record<ContentKey, string> {
  const root = matches?.find((m) => m.routeId === "__root__" || m.id === "__root__");
  const copy = (root?.loaderData as { copy?: Record<ContentKey, string> } | undefined)?.copy;
  return copy ?? { ...WEBSITE_COPY };
}

/** Title and description meta for a page, taken from the editable SEO fields. */
export function seo(
  matches: readonly Match[] | undefined,
  titleKey: ContentKey,
  descKey?: ContentKey,
) {
  const copy = copyFromMatches(matches);
  const title = copy[titleKey] || copy.seoSiteTitle;
  const description = (descKey && copy[descKey]) || copy.seoSiteDescription;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  };
}
