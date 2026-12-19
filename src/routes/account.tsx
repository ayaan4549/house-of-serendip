import { createFileRoute } from "@tanstack/react-router";
import { AccountPage } from "@/modules/commerce/RetailViews";
export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Demonstration account — House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AccountPage,
});
