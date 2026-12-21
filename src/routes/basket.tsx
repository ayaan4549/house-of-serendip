import { createFileRoute } from "@tanstack/react-router";
import { BasketPage } from "@/modules/commerce/RetailViews";
import { LiveBasketPage } from "@/modules/shop/LiveShop";
import { useCatalogue } from "@/modules/catalogue/catalogue-context";

function Page() {
  return useCatalogue().source === "database" ? <LiveBasketPage /> : <BasketPage />;
}
export const Route = createFileRoute("/basket")({
  head: () => ({
    meta: [
      { title: "Basket — House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Page,
});
