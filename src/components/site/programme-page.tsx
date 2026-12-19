import { Link } from "@tanstack/react-router";
import { PageHero } from "./bits";
export function ProgrammePage({
  eyebrow,
  title,
  intro,
  features,
  notice,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  features: { title: string; copy: string }[];
  notice: string;
}) {
  return (
    <main>
      <PageHero eyebrow={eyebrow} title={title} intro={intro} />
      <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        <p className="border border-border bg-secondary/50 p-5 text-sm">{notice}</p>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {features.map((f) => (
            <section key={f.title} className="border bg-card p-6">
              <h2 className="text-2xl">{f.title}</h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">{f.copy}</p>
            </section>
          ))}
        </div>
        <Link
          to="/shop"
          search={{ category: "all", q: "", sort: "featured" }}
          className="mt-8 inline-block underline underline-offset-4"
        >
          Browse the illustrative collections
        </Link>
      </div>
    </main>
  );
}
