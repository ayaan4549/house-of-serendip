import { createFileRoute } from "@tanstack/react-router";
import { SignInForm } from "@/modules/admin/AuthForms";
import { OperationsPortal } from "@/modules/operations/OperationsPortal";
import { getSession } from "@/server/api";
import { hasOpsWorkspace, workspaceFor } from "@/lib/permissions";
import { useEffect } from "react";

export const Route = createFileRoute("/operations")({
  head: () => ({
    meta: [
      { title: "Sri Lanka Operations | House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: () => getSession(),
  staleTime: 0,
  component: Page,
});

function Page() {
  const session = Route.useLoaderData();
  const user = session.user;
  useEffect(() => {
    if (user && !hasOpsWorkspace(user)) window.location.replace(workspaceFor(user));
  }, [user]);
  if (!session.databaseReady)
    return <p className="mx-auto max-w-md px-4 py-16">Not available yet.</p>;
  if (!session.user) return <SignInForm title="Sri Lanka Operations sign-in" />;
  if (!hasOpsWorkspace(session.user))
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <h1 className="font-serif text-2xl">No access</h1>
        <p className="mt-2 text-muted-foreground">
          This dashboard is for the Sri Lanka operations team.
        </p>
      </section>
    );
  return <OperationsPortal role={session.user.role} email={session.user.email} />;
}
