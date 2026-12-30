import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero } from "@/components/site/bits";
import { useSiteCopy } from "@/modules/content/site-copy-context";

/** "Question\nAnswer…" blocks separated by blank lines. */
export function parseFaq(text: string): { q: string; a: string }[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const [q = "", ...rest] = block.split("\n");
      return { q: q.trim(), a: rest.join("\n").trim() };
    })
    .filter((f) => f.q && f.a);
}

export const Route = createFileRoute("/help")({
  component: Help,
});

function Help() {
  const copy = useSiteCopy();
  return (
    <main>
      <PageHero eyebrow="Customer care" title="Help centre" intro={copy.helpIntro} />
      <div className="mx-auto max-w-3xl px-5 py-12">
        {parseFaq(copy.helpFaq).map(({ q, a }) => (
          <details key={q} className="border-b py-5">
            <summary className="cursor-pointer font-semibold">{q}</summary>
            <p className="mt-3 whitespace-pre-line text-muted-foreground">{a}</p>
          </details>
        ))}
        <p className="mt-8 text-sm">
          Still need help?{" "}
          <Link to="/contact" className="underline underline-offset-4">
            Contact us
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
