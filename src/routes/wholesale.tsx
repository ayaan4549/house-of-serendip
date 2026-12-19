import { createFileRoute } from "@tanstack/react-router";
import { TradePublic } from "@/modules/trade/TradeWorkspace";
export const Route = createFileRoute("/wholesale")({
  head: () => ({
    meta: [
      { title: "Wholesale & trade | House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: TradePublic,
});
