import { useEffect, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronsLeft, ChevronsRight, Menu, X } from "lucide-react";

export type NavItem = {
  value: string;
  label: string;
  icon: LucideIcon;
  group?: string | undefined;
  badge?: number | undefined;
};

/**
 * One frame for every authenticated workspace (Super Admin, Sri Lanka Operations, Artisan):
 * a teal sidebar with the SH monogram that collapses to icons on desktop and becomes a drawer on
 * phones. No storefront navigation, basket or footer inside it.
 */
export function WorkspaceShell({
  title,
  subtitle,
  nav,
  value,
  onChange,
  actions,
  children,
  storageKey,
}: {
  title: string;
  subtitle?: ReactNode;
  nav: NavItem[];
  value: string;
  onChange: (v: string) => void;
  actions?: ReactNode;
  children: ReactNode;
  storageKey: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(`hos-nav-${storageKey}`) === "1");
    } catch {
      /* private browsing */
    }
  }, [storageKey]);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(`hos-nav-${storageKey}`, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  };
  const current = nav.find((n) => n.value === value);
  const groups = [...new Set(nav.map((n) => n.group ?? ""))];

  const navList = (compact: boolean) => (
    <nav aria-label={`${title} sections`} className="flex-1 overflow-y-auto px-2 py-3">
      {groups.map((g) => (
        <div key={g || "main"} className="mb-3">
          {g && !compact && (
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-primary-foreground/55">
              {g}
            </p>
          )}
          <ul className="space-y-0.5">
            {nav
              .filter((n) => (n.group ?? "") === g)
              .map((n) => {
                const active = n.value === value;
                const Icon = n.icon;
                return (
                  <li key={n.value}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(n.value);
                        setOpen(false);
                      }}
                      aria-current={active ? "page" : undefined}
                      title={compact ? n.label : undefined}
                      className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                        active
                          ? "bg-primary-foreground/12 font-medium text-primary-foreground shadow-[inset_3px_0_0_var(--gold)]"
                          : "text-primary-foreground/80 hover:bg-primary-foreground/8 hover:text-primary-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden />
                      {!compact && <span className="flex-1 truncate">{n.label}</span>}
                      {!compact && !!n.badge && (
                        <span className="rounded-full bg-gold px-1.5 text-[11px] font-semibold text-gold-foreground">
                          {n.badge}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const brand = (compact: boolean) => (
    <a href="/" className="flex items-center gap-2 px-4 py-4" title="House of Serendip website">
      <img src="/logo-mark-96.png" alt="" width={32} height={32} className="h-8 w-8 rounded-sm" />
      {!compact && (
        <span className="leading-tight">
          <span className="block font-serif text-base text-primary-foreground">
            House of Serendip
          </span>
          <span className="block text-[11px] uppercase tracking-wider text-gold">{title}</span>
        </span>
      )}
    </a>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* desktop sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col bg-teal-deep print:hidden md:flex ${collapsed ? "w-16" : "w-64"}`}
      >
        {brand(collapsed)}
        {navList(collapsed)}
        <button
          type="button"
          onClick={toggle}
          className="flex items-center gap-2 border-t border-primary-foreground/10 px-4 py-3 text-xs text-primary-foreground/70 hover:text-primary-foreground"
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
          {!collapsed && "Collapse"}
        </button>
      </aside>

      {/* phone drawer */}
      {open && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <button
            className="absolute inset-0 bg-black/40"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col bg-teal-deep">
            <div className="flex items-center justify-between">
              {brand(false)}
              <button
                onClick={() => setOpen(false)}
                className="mr-3 p-2 text-primary-foreground"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {navList(false)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-background/95 px-4 py-3 backdrop-blur print:hidden md:px-8">
          <button
            className="rounded-md p-2 md:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-serif text-xl md:text-2xl">{current?.label ?? title}</h1>
            {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>
        </header>
        <main id="main-content" className="flex-1 px-4 py-6 md:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Small figure card used on every overview. */
export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-medium tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Friendly empty state with an optional next step. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed p-8 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-2 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}
