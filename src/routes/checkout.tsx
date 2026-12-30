import { createFileRoute } from "@tanstack/react-router";
import { CheckoutPage } from "@/modules/commerce/RetailViews";
import { LiveCheckoutPage } from "@/modules/shop/LiveShop";
import { useCatalogue } from "@/modules/catalogue/catalogue-context";

function Page() {
  return useCatalogue().source === "database" ? <LiveCheckoutPage /> : <CheckoutPage />;
}
export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Page,
});
