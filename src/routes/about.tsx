import { useSiteCopy } from "@/modules/content/site-copy-context";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero, Section } from "@/components/site/bits";
import coast from "@/assets/story-coast.jpg";
import { seo } from "@/modules/content/seo";

export const Route = createFileRoute("/about")({
  head: ({ matches }) => seo(matches, "seoAboutTitle", "seoAboutDescription"),
  component: About,
});

function About() {
  const WEBSITE_COPY = useSiteCopy();
  return (
    <main>
      <PageHero eyebrow="Our story" title={WEBSITE_COPY.title} intro={WEBSITE_COPY.intro} />
      <Section>
        <div className="grid items-center gap-10 md:grid-cols-2">
          <img
            className="aspect-[5/4] w-full object-cover"
            src={WEBSITE_COPY.aboutImage || coast}
            loading="lazy"
            decoding="async"
            alt={
              WEBSITE_COPY.aboutImage ? "House of Serendip" : "Illustrative Sri Lankan landscape"
            }
          />
          <div>
            <h2 className="text-4xl">From Sri Lanka to Glasgow</h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">{WEBSITE_COPY.founder}</p>
            <p className="mt-4 leading-relaxed text-muted-foreground">{WEBSITE_COPY.opportunity}</p>
            <p className="mt-4 leading-relaxed text-muted-foreground">{WEBSITE_COPY.craft}</p>
          </div>
        </div>
      </Section>
      <Section tone="sand">
        <div className="max-w-3xl">
          <h2 className="text-4xl">Why the name Serendip?</h2>
          <p className="mt-4 leading-relaxed">{WEBSITE_COPY.nameHistory}</p>
          <p className="mt-4 leading-relaxed">{WEBSITE_COPY.namePurpose}</p>
        </div>
      </Section>
      <Section>
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="text-4xl">Our mission</h2>
            <p className="mt-4 leading-relaxed">{WEBSITE_COPY.mission}</p>
          </div>
          <div>
            <h2 className="text-4xl">Our vision</h2>
            <p className="mt-4 leading-relaxed">{WEBSITE_COPY.vision}</p>
          </div>
        </div>
      </Section>
      <Section tone="sand">
        <h2 className="text-4xl">How we intend to make a difference</h2>
        <p className="mt-4 max-w-3xl leading-relaxed">{WEBSITE_COPY.business}</p>
        <p className="mt-4 max-w-3xl leading-relaxed">{WEBSITE_COPY.consignment}</p>
        <p className="mt-4 max-w-3xl leading-relaxed">{WEBSITE_COPY.launch}</p>
      </Section>
      <Section>
        <h2 className="text-4xl">Our values</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            [
              "Inclusion",
              "Every community is welcome. Opportunity should depend on craftsmanship, not background or location.",
            ],
            [
              "Integrity",
              "Clear agreements, honest product information, informed consent and transparent supplier terms.",
            ],
            [
              "Respect",
              "Honour makers’ skills, ownership, creative independence and the cultural traditions behind their work.",
            ],
          ].map(([title, copy]) => (
            <div className="border-t border-gold-deep pt-5" key={title}>
              <h3 className="text-2xl">{title}</h3>
              <p className="mt-3 text-muted-foreground">{copy}</p>
            </div>
          ))}
        </div>
        <h2 className="mt-12 text-3xl">Social impact</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">{WEBSITE_COPY.impact}</p>
        <Link to="/artisans" className="mt-6 inline-block underline underline-offset-4">
          Explore our artisan programme
        </Link>
      </Section>
    </main>
  );
}
