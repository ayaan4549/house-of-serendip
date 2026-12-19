import { createFileRoute } from "@tanstack/react-router";
import { PageHero } from "@/components/site/bits";
export const Route = createFileRoute("/help")({
  component: () => (
    <main>
      <PageHero
        eyebrow="Customer care"
        title="Help centre"
        intro="Information about the current development preview."
      />
      <div className="mx-auto max-w-3xl px-5 py-12">
        {[
          [
            "Can I place an order?",
            "Not yet. No products are for sale and no payments are accepted.",
          ],
          [
            "Are the product photos real stock?",
            "No. The recovered images and product descriptions are illustrative, not verified inventory.",
          ],
          [
            "Can I register as an artisan or trade buyer?",
            "Registration is not open. The portal will be introduced after secure account and database verification.",
          ],
          [
            "How can I contact House of Serendip?",
            "Contact channels and the support form will be published once verified. No personal details are collected here.",
          ],
        ].map(([q, a]) => (
          <details key={q} className="border-b py-5">
            <summary className="cursor-pointer font-semibold">{q}</summary>
            <p className="mt-3 text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </main>
  ),
});
