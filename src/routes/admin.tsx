import { createFileRoute } from "@tanstack/react-router";
import { AdminWorkspace } from "@/modules/admin/AdminWorkspace";
import { SignInForm, SignOutButton } from "@/modules/admin/AuthForms";
import { ContentEditor } from "@/modules/admin/ContentEditor";
import { CatalogueManager } from "@/modules/admin/CatalogueManager";
import { SystemPanel } from "@/modules/admin/SystemPanel";
import { SuppliersManager } from "@/modules/admin/SuppliersManager";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getSession } from "@/server/api";

const STAFF = ["owner", "staff", "warehouse", "finance"];

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Super Admin | House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: () => getSession(),
  staleTime: 0,
  component: AdminPage,
});

function AdminPage() {
  const session = Route.useLoaderData();
  // Until a database is attached to this deployment, keep showing the existing demonstration.
  if (!session.databaseReady) return <AdminWorkspace />;
  if (!session.user) return <SignInForm title="Super Admin sign-in" />;
  if (!STAFF.includes(session.user.role)) {
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <h1 className="font-serif text-2xl">No access</h1>
        <p className="mt-2 text-muted-foreground">
          Your account does not have access to the Super Admin dashboard.
        </p>
        <div className="mt-6">
          <SignOutButton />
        </div>
      </section>
    );
  }
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl">Super Admin</h1>
          <p className="text-sm text-muted-foreground">
            Signed in as {session.user.email} ({session.user.role})
          </p>
        </div>
        <SignOutButton />
      </div>
      <Tabs defaultValue="content" className="mt-8">
        <TabsList>
          <TabsTrigger value="content">Website content</TabsTrigger>
          <TabsTrigger value="catalogue">Products &amp; collections</TabsTrigger>
          <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
          {session.user.role === "owner" && <TabsTrigger value="system">System</TabsTrigger>}
          <TabsTrigger value="modules">Business modules (being connected)</TabsTrigger>
        </TabsList>
        <TabsContent value="content" className="mt-6">
          <ContentEditor />
        </TabsContent>
        <TabsContent value="catalogue" className="mt-6">
          <CatalogueManager />
        </TabsContent>
        <TabsContent value="suppliers" className="mt-6">
          <SuppliersManager />
        </TabsContent>
        {session.user.role === "owner" && (
          <TabsContent value="system" className="mt-6">
            <SystemPanel />
          </TabsContent>
        )}
        <TabsContent value="modules" className="mt-6">
          <p className="mb-4 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
            These modules still use sample data and are being connected to the database. Nothing
            entered here is saved yet.
          </p>
          <AdminWorkspace />
        </TabsContent>
      </Tabs>
    </section>
  );
}
