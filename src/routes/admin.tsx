import { createFileRoute } from "@tanstack/react-router";
import { AdminWorkspace } from "@/modules/admin/AdminWorkspace";
export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Super Admin demonstration | House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminWorkspace,
});
