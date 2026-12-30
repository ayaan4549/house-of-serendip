import { createFileRoute } from "@tanstack/react-router";
import { ProgrammePage } from "@/components/site/programme-page";
import { useSiteCopy } from "@/modules/content/site-copy-context";

export const Route = createFileRoute("/partnerships")({ component: Partnerships });

function Partnerships() {
  const copy = useSiteCopy();
  return (
    <ProgrammePage
      eyebrow="Institutional partnerships"
      title="Working together for artisan opportunity"
      intro={copy.partnershipsIntro}
      notice={copy.partnershipsNotice}
      features={[
        {
          title: "Trade and export development",
          copy: "Routes to market and support for independent Sri Lankan makers.",
        },
        {
          title: "Community and skills",
          copy: "Inclusive collaboration and opportunities for makers from every community.",
        },
      ]}
    />
  );
}
