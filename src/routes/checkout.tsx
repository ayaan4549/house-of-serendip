import { createFileRoute } from "@tanstack/react-router";
import { CheckoutPage } from "@/modules/commerce/RetailViews";
export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Demonstration checkout — House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CheckoutPage,
});
