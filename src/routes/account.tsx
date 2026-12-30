import { createFileRoute } from "@tanstack/react-router";
import { AccountPage } from "@/modules/commerce/RetailViews";
import { LiveAccountPage } from "@/modules/shop/LiveShop";
import { useCatalogue } from "@/modules/catalogue/catalogue-context";

function Page() {
  return useCatalogue().source === "database" ? <LiveAccountPage /> : <AccountPage />;
}
export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "My account — House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Page,
});
