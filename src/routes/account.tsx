import { createFileRoute } from "@tanstack/react-router";
import { ProgrammePage } from "@/components/site/programme-page";
export const Route = createFileRoute("/account")({
  component: () => (
    <ProgrammePage
      eyebrow="Customer account"
      title="Your House of Serendip"
      intro="Your future space for keeping track of purchases and deliveries."
      notice="Account registration and sign-in are not available. No credentials, orders or personal details are collected."
      features={[
        {
          title: "Profile and addresses",
          copy: "Manage your personal details securely when accounts open.",
        },
        {
          title: "Orders and tracking",
          copy: "View your order history and shipment status when commerce is enabled.",
        },
      ]}
    />
  ),
});
