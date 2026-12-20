import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero, Section } from "@/components/site/bits";
import coast from "@/assets/story-coast.jpg";

export const Route = createFileRoute("/about")({ component: About });

function About() {
  return (
    <main>
      <PageHero
        eyebrow="Our story"
        title="Rooted in Sri Lanka. Connected to the world."
        intro="House of Serendip was founded with a simple purpose: to create fair international opportunities for Sri Lankan artisans, honour their craftsmanship and help them build sustainable livelihoods."
      />
      <Section>
        <div className="grid items-center gap-10 md:grid-cols-2">
          <img
            className="aspect-[5/4] w-full object-cover"
            src={coast}
            alt="Illustrative Sri Lankan landscape"
          />
          <div>
            <h2 className="text-4xl">From Sri Lanka to Glasgow</h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              House of Serendip was founded by Thuan Musafer, a Sri Lankan entrepreneur who has
              lived in Glasgow, Scotland, since 2007. As founder of Veliro Travels and Gnei AI
              Labs, Thuan brings his interests in Sri Lanka, business and technology together
              in a new venture dedicated to the island's independent makers.
            </p>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              The idea is to connect talented artisans with customers beyond Sri Lanka, including
              those who may have limited access to international markets or digital tools. From
              village workshops and family businesses to independent artists, House of Serendip
              is intended to welcome makers from every district, community, faith and background.
            </p>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              We believe the value of a handmade object lies not only in its beauty, but also in
              the skill, culture and people behind it.
            </p>
          </div>
        </div>
      </Section>
      <Section tone="sand">
        <div className="max-w-3xl">
          <h2 className="text-4xl">Why the name Serendip?</h2>
          <p className="mt-4 leading-relaxed">
            Serendip is an old name for Sri Lanka, known in Arabic and Persian traditions.
            In 1754, the English writer Horace Walpole coined the word serendipity, drawing
            inspiration from the tale of the Three Princes of Serendip, who made unexpected
            discoveries along their journey.
          </p>
          <p className="mt-4 leading-relaxed">
            For us, the name celebrates the whole island and the joy of discovering something
            extraordinary through its craftsmanship. House of Serendip belongs to no particular
            community or religion; its purpose embraces all Sri Lankans.
          </p>
        </div>
      </Section>
      <Section>
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="text-4xl">Our mission</h2>
            <p className="mt-4 leading-relaxed">
              To empower artisans across Sri Lanka, regardless of ethnicity, religion, community
              or location, by creating accessible, fair and transparent opportunities to showcase
              and sell their craftsmanship internationally. Through retail and wholesale
              partnerships, we aim to support sustainable livelihoods and preserve Sri Lanka's
              diverse craft traditions.
            </p>
          </div>
          <div>
            <h2 className="text-4xl">Our vision</h2>
            <p className="mt-4 leading-relaxed">
              To become a trusted international gateway for Sri Lankan craftsmanship, connecting
              artisans to customers, retailers and wholesale partners throughout the UK, Europe
              and beyond, while creating lasting opportunities for makers and their communities.
            </p>
          </div>
        </div>
      </Section>
      <Section tone="sand">
        <h2 className="text-4xl">How we intend to make a difference</h2>
        <p className="mt-4 max-w-3xl leading-relaxed">
          House of Serendip is being developed as a centrally managed importing, retail and
          wholesale business, with planned Glasgow-based storage and fulfilment. Rather than
          asking artisans to manage overseas orders themselves, we aim to handle product
          presentation, international distribution and customer service.
        </p>
        <p className="mt-4 max-w-3xl leading-relaxed">
          Our proposed consignment model allows approved artisans to retain ownership of their
          goods until sold, with prices, shipping responsibilities and payment terms agreed in
          writing before dispatch. Our supplier portal is designed to give makers a clear view
          of their stock, sales and agreed earnings in English, Sinhala and Tamil.
        </p>
        <p className="mt-4 max-w-3xl leading-relaxed">
          We plan to begin in the UK and expand into European retail and wholesale markets as
          our operations develop. The current showcase illustrates how products will be
          presented; genuine commercial activity will begin when stock and systems are ready.
        </p>
      </Section>
      <Section>
        <h2 className="text-4xl">Our values</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            ["Inclusion", "Every community is welcome. Opportunity should depend on craftsmanship, not background or location."],
            ["Integrity", "Clear agreements, honest product information, informed consent and transparent supplier terms."],
            ["Respect", "Honour makers’ skills, ownership, creative independence and the cultural traditions behind their work."],
          ].map(([title, copy]) => (
            <div className="border-t border-gold-deep pt-5" key={title}>
              <h3 className="text-2xl">{title}</h3>
              <p className="mt-3 text-muted-foreground">{copy}</p>
            </div>
          ))}
        </div>
        <h2 className="mt-12 text-3xl">Social impact</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Our ambition is to help artisans earn sustainable livelihoods through their own
          talents, and to share their authentic stories with the world. We will report our
          impact only from verified participation and financial records, and publish artisan
          stories and images with their consent.
        </p>
        <Link to="/artisans" className="mt-6 inline-block underline underline-offset-4">
          Explore our artisan programme
        </Link>
      </Section>
    </main>
  );
}
