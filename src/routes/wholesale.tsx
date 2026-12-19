import { createFileRoute } from "@tanstack/react-router";
import { ProgrammePage } from "@/components/site/programme-page";
export const Route = createFileRoute("/wholesale")({
  component: () => (
    <ProgrammePage
      eyebrow="Wholesale & trade"
      title="Craft for your business"
      intro="We are preparing a trade programme for independent retailers, interior designers and institutional buyers across the UK and Europe."
      notice="Trade accounts and enquiries are not open yet. No wholesale prices, quotations or orders can be submitted."
      features={[
        {
          title: "Verified trade accounts",
          copy: "A future approval process for trade customers.",
        },
        {
          title: "Collections and volume pricing",
          copy: "Shared catalogue with account-specific price lists and minimum quantities, once approved.",
        },
        {
          title: "Quotations and fulfilment",
          copy: "Planned quotation-led purchasing and shipment tracking.",
        },
        {
          title: "Artisan partnerships",
          copy: "A route to sourcing with clear provenance and agreed terms.",
        },
      ]}
    />
  ),
});
