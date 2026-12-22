import { createFileRoute } from "@tanstack/react-router";
import { PageHero } from "@/components/site/bits";
import { useSiteCopy } from "@/modules/content/site-copy-context";

export const Route = createFileRoute("/contact")({
  head: () => ({ meta: [{ title: "Contact us | House of Serendip" }] }),
  component: Contact,
});

function Contact() {
  const copy = useSiteCopy();
  const any = copy.contactEmail || copy.contactPhone || copy.contactAddress;
  return (
    <main>
      <PageHero eyebrow="Customer care" title="Contact us" intro={copy.contactIntro} />
      <div className="mx-auto grid max-w-3xl gap-6 px-5 py-12">
        {!any && (
          <p className="text-muted-foreground">
            Our contact details will be published here shortly.
          </p>
        )}
        {copy.contactEmail && (
          <section>
            <h2 className="text-xl">Email</h2>
            <a className="underline underline-offset-4" href={`mailto:${copy.contactEmail}`}>
              {copy.contactEmail}
            </a>
          </section>
        )}
        {copy.contactPhone && (
          <section>
            <h2 className="text-xl">Phone</h2>
            <a href={`tel:${copy.contactPhone.replace(/[^+\d]/g, "")}`}>{copy.contactPhone}</a>
          </section>
        )}
        {copy.contactAddress && (
          <section>
            <h2 className="text-xl">Where we are based</h2>
            <p className="whitespace-pre-line">{copy.contactAddress}</p>
          </section>
        )}
        {copy.contactHours && (
          <section>
            <h2 className="text-xl">Hours</h2>
            <p className="whitespace-pre-line">{copy.contactHours}</p>
          </section>
        )}
      </div>
    </main>
  );
}
