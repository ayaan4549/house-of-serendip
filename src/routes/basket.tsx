import { createFileRoute } from "@tanstack/react-router";
import { BasketPage } from "@/modules/commerce/RetailViews";
export const Route = createFileRoute("/basket")({
  head: () => ({
    meta: [
      { title: "Demo basket — House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: BasketPage,
});
