import { createFileRoute } from "@tanstack/react-router";
import { AdminWorkspace } from "@/modules/admin/AdminWorkspace";
import { SignInForm, SignOutButton } from "@/modules/admin/AuthForms";
import { ContentEditor } from "@/modules/admin/ContentEditor";
import { CatalogueManager } from "@/modules/admin/CatalogueManager";
import { SystemPanel } from "@/modules/admin/SystemPanel";
import { SuppliersManager } from "@/modules/admin/SuppliersManager";
import { OperationsManager } from "@/modules/admin/OperationsManager";
import { FinanceManager, OrdersManager } from "@/modules/admin/OrdersFinance";
import { EmailSettings } from "@/modules/admin/EmailSettings";
import { AuditLog, TeamManager } from "@/modules/admin/TeamManager";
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
          {["sl_head", "sl_officer"].includes(session.user.role) && (
            <>
              {" "}
              Please use the <a href="/operations" className="underline">Sri Lanka operations dashboard</a>.
            </>
          )}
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
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="content">Website content</TabsTrigger>
          <TabsTrigger value="catalogue">Products &amp; collections</TabsTrigger>
          <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
          <TabsTrigger value="operations">Imports &amp; stock</TabsTrigger>
          <TabsTrigger value="orders">Orders &amp; trade</TabsTrigger>
          {["owner", "staff"].includes(session.user.role) && (
            <TabsTrigger value="email">Email &amp; settings</TabsTrigger>
          )}
          {session.user.role === "owner" && <TabsTrigger value="team">Team &amp; Sri Lanka</TabsTrigger>}
          {session.user.role === "owner" && <TabsTrigger value="audit">Audit log</TabsTrigger>}
          {["owner", "finance"].includes(session.user.role) && (
            <TabsTrigger value="finance">Finance</TabsTrigger>
          )}
          {session.user.role === "owner" && <TabsTrigger value="system">System</TabsTrigger>}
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
        <TabsContent value="operations" className="mt-6">
          <OperationsManager />
        </TabsContent>
        <TabsContent value="orders" className="mt-6">
          <OrdersManager />
        </TabsContent>
        {session.user.role === "owner" && (
          <TabsContent value="team" className="mt-6">
            <TeamManager />
          </TabsContent>
        )}
        {session.user.role === "owner" && (
          <TabsContent value="audit" className="mt-6">
            <AuditLog />
          </TabsContent>
        )}
        {["owner", "staff"].includes(session.user.role) && (
          <TabsContent value="email" className="mt-6">
            <EmailSettings canEdit={session.user.role === "owner"} />
          </TabsContent>
        )}
        {["owner", "finance"].includes(session.user.role) && (
          <TabsContent value="finance" className="mt-6">
            <FinanceManager />
          </TabsContent>
        )}
        {session.user.role === "owner" && (
          <TabsContent value="system" className="mt-6">
            <SystemPanel />
          </TabsContent>
        )}
      </Tabs>
    </section>
  );
}
