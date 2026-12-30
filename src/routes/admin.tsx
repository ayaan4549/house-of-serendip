import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Boxes,
  FileText,
  Globe,
  Landmark,
  LayoutDashboard,
  Mail,
  Package,
  Handshake,
  ScrollText,
  Settings,
  Palette,
  ShoppingCart,
  Ship,
  Users,
  UserCog,
} from "lucide-react";
import { AdminWorkspace } from "@/modules/admin/AdminWorkspace";
import { SignInForm, SignOutButton } from "@/modules/admin/AuthForms";
import { ContentEditor } from "@/modules/admin/ContentEditor";
import { CatalogueManager } from "@/modules/admin/CatalogueManager";
import { SystemPanel } from "@/modules/admin/SystemPanel";
import { LaunchControls } from "@/modules/admin/LaunchControls";
import { DeliverySettings } from "@/modules/admin/DeliverySettings";
import { PartnerSettlements } from "@/modules/finance/PartnerSettlements";
import { BusinessDocuments, PartnerRecord } from "@/modules/finance/PartnerDocuments";
import { SuppliersManager } from "@/modules/admin/SuppliersManager";
import { ArtisanPages } from "@/modules/admin/ArtisanPages";
import { OperationsManager } from "@/modules/admin/OperationsManager";
import { FinanceManager, OrdersManager } from "@/modules/admin/OrdersFinance";
import { EmailSettings } from "@/modules/admin/EmailSettings";
import { AuditLog, TeamManager } from "@/modules/admin/TeamManager";
import { ExecutiveOverview, SriLankaOversight } from "@/modules/admin/ExecutiveOverview";
import { WorkspaceShell, type NavItem } from "@/components/workspace/WorkspaceShell";
import { can, canAny, hasUkWorkspace, workspaceFor } from "@/lib/permissions";
import { getSession } from "@/server/api";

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
  const user = session.user;
  // People without UK permissions go to their own workspace.
  useEffect(() => {
    if (user && !hasUkWorkspace(user)) window.location.replace(workspaceFor(user));
  }, [user]);
  // Until a database is attached to this deployment, keep showing the existing demonstration.
  if (!session.databaseReady) return <AdminWorkspace />;
  if (!user) return <SignInForm title="Super Admin sign-in" />;
  if (!hasUkWorkspace(user))
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <h1 className="font-serif text-2xl">Taking you to your workspace…</h1>
        <div className="mt-6">
          <SignOutButton />
        </div>
      </section>
    );
  return <AdminShell user={user} />;
}

type SessionUser = NonNullable<ReturnType<typeof Route.useLoaderData>["user"]>;

function AdminShell({ user }: { user: SessionUser }) {
  const owner = user.role === "owner";
  const nav = useMemo(() => {
    const items: (NavItem & { show: boolean })[] = [
      {
        value: "overview",
        label: "Business overview",
        icon: LayoutDashboard,
        group: "Executive",
        show: true,
      },
      {
        value: "srilanka",
        label: "Sri Lanka oversight",
        icon: Globe,
        group: "Executive",
        show: owner || can(user, "suppliers"),
      },
      {
        value: "catalogue",
        label: "Products & collections",
        icon: Package,
        group: "Commercial",
        show: canAny(user, ["catalogue", "pricing"]),
      },
      {
        value: "suppliers",
        label: "Suppliers & agreements",
        icon: Users,
        group: "Commercial",
        show: can(user, "suppliers"),
      },
      {
        value: "orders",
        label: "Orders & trade",
        icon: ShoppingCart,
        group: "Commercial",
        show: canAny(user, ["fulfilment", "customers", "finance"]),
      },
      {
        value: "operations",
        label: "Imports, costs & stock",
        icon: Ship,
        group: "UK operations",
        show: canAny(user, ["imports", "warehouse", "costs", "finance"]),
      },
      {
        value: "lifecycle",
        label: "Stock journey",
        icon: Boxes,
        group: "UK operations",
        show: canAny(user, ["imports", "warehouse", "finance", "catalogue"]),
      },
      {
        value: "finance",
        label: "Finance & settlements",
        icon: Landmark,
        group: "Finance",
        show: can(user, "finance"),
      },
      {
        value: "partner",
        label: "Sri Lankan partner & documents",
        icon: Handshake,
        group: "Finance",
        show: owner || can(user, "finance"),
      },
      {
        value: "content",
        label: "Website content",
        icon: FileText,
        group: "Website",
        show: can(user, "content"),
      },
      {
        value: "artisan-pages",
        label: "Artisan pages",
        icon: Palette,
        group: "Website",
        show: owner,
      },
      {
        value: "email",
        label: "Email & settings",
        icon: Mail,
        group: "Website",
        show: owner || user.role === "staff",
      },
      {
        value: "team",
        label: "Team & permissions",
        icon: UserCog,
        group: "Administration",
        show: owner,
      },
      {
        value: "audit",
        label: "Audit log",
        icon: ScrollText,
        group: "Administration",
        show: owner,
      },
      { value: "system", label: "System", icon: Settings, group: "Administration", show: owner },
    ];
    return items.filter((i) => i.show);
  }, [user, owner]);
  const [section, setSection] = useState("overview");
  // Open the section named in the address (e.g. /admin#finance) once the page is running in the browser.
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (nav.some((n) => n.value === h)) setSection(h);
  }, [nav]);
  const go = (v: string) => {
    setSection(v);
    history.replaceState(null, "", `#${v}`);
  };
  return (
    <WorkspaceShell
      title="Super Admin"
      storageKey="admin"
      subtitle={`Signed in as ${user.email}`}
      nav={nav}
      value={section}
      onChange={go}
      actions={
        <>
          {canAny(user, ["ops.artisans", "ops.manage"]) || owner ? (
            <a
              href="/operations"
              className="hidden rounded-md border px-3 py-1.5 text-sm sm:inline-block"
            >
              Sri Lanka Operations
            </a>
          ) : null}
          <SignOutButton />
        </>
      }
    >
      {section === "overview" && <ExecutiveOverview onOpen={go} />}
      {section === "srilanka" && <SriLankaOversight owner={owner} />}
      {section === "catalogue" && <CatalogueManager />}
      {section === "suppliers" && <SuppliersManager />}
      {section === "orders" && <OrdersManager />}
      {section === "operations" && <OperationsManager />}
      {section === "lifecycle" && <SriLankaOversight owner={false} lifecycleOnly />}
      {section === "finance" && (
        <div className="space-y-8">
          <FinanceManager />
          <PartnerSettlements mode="uk" />
        </div>
      )}
      {section === "partner" && (
        <div className="space-y-6">
          <PartnerRecord owner={owner} />
          <BusinessDocuments owner={owner} />
        </div>
      )}
      {section === "content" && <ContentEditor />}
      {section === "artisan-pages" && <ArtisanPages />}
      {section === "email" && <EmailSettings canEdit={owner} />}
      {section === "team" && <TeamManager />}
      {section === "audit" && <AuditLog />}
      {section === "system" && (
        <div className="space-y-6">
          <LaunchControls />
          <DeliverySettings />
          <SystemPanel />
        </div>
      )}
      {!nav.some((n) => n.value === section) && (
        <p className="flex items-center gap-2 text-muted-foreground">
          <BarChart3 className="h-4 w-4" /> Choose a section.
        </p>
      )}
    </WorkspaceShell>
  );
}
