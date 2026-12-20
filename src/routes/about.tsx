import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero, Section } from "@/components/site/bits";
import coast from "@/assets/story-coast.jpg";
export const Route = createFileRoute("/about")({ component: About });
function About() {
  return (
    <main>
      <PageHero
        eyebrow="Our story"
        title="From Sri Lanka, with purpose."
        intro="House of Serendip is being built to open international opportunities for independent artisans from every community across Sri Lanka."
      />
      <Section>
        <div className="grid items-center gap-10 md:grid-cols-2">
          <img
            className="aspect-[5/4] w-full object-cover"
            src={coast} loading="lazy" decoding="async"
            alt="Illustrative Sri Lankan landscape"
          />
          <div>
            <h2 className="text-4xl">The founder's purpose</h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Founded by Thuan Musafer, House of Serendip is rooted in the goal of helping Sri
              Lankan people build sustainable livelihoods. The platform aims to connect makers with
              retail and wholesale customers in the UK and Europe, while respecting local traditions
              and individual ownership.
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              This describes the founder’s stated purpose; a fuller personal account will be
              published with his approval.
            </p>
          </div>
        </div>
      </Section>
      <Section tone="sand">
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="text-4xl">Our mission</h2>
            <p className="mt-4 leading-relaxed">
              Create fair and accessible routes to international markets for artisans regardless of
              district, ethnicity, faith or background.
            </p>
          </div>
          <div>
            <h2 className="text-4xl">Our vision</h2>
            <p className="mt-4 leading-relaxed">
              A sustainable, trusted marketplace where Sri Lankan craftsmanship is valued and makers
              can build independent businesses.
            </p>
          </div>
        </div>
      </Section>
      <Section>
        <h2 className="text-4xl">Our values</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            ["Inclusion", "Every community is welcome."],
            ["Integrity", "Verified provenance, informed consent and transparent terms."],
            ["Respect", "Honour makers’ skills, ownership and creative independence."],
          ].map(([title, copy]) => (
            <div className="border-t border-gold-deep pt-5" key={title}>
              <h3 className="text-2xl">{title}</h3>
              <p className="mt-3 text-muted-foreground">{copy}</p>
            </div>
          ))}
        </div>
        <h2 className="mt-12 text-3xl">Social impact</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          We will report impact only from verified participation and financial records. No impact
          figures or testimonials are claimed at this stage.
        </p>
        <Link to="/artisans" className="mt-6 inline-block underline underline-offset-4">
          Explore our artisan programme
        </Link>
      </Section>
    </main>
  );
}
