import { createFileRoute } from "@tanstack/react-router";
import { ProgrammePage } from "@/components/site/programme-page";
export const Route = createFileRoute("/partnerships")({
  component: () => (
    <ProgrammePage
      eyebrow="Institutional partnerships"
      title="Working together for artisan opportunity"
      intro="We aim to explore collaboration with export development bodies, community organisations and institutions."
      notice="No government, Export Development Board or institutional endorsement or formal partnership is claimed. Applications and enquiries are not open."
      features={[
        {
          title: "Trade and export development",
          copy: "Explore routes to market and support for independent Sri Lankan makers.",
        },
        {
          title: "Community and skills",
          copy: "Seek inclusive collaboration and opportunities for makers from every community.",
        },
      ]}
    />
  ),
});
