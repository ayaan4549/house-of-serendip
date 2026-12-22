// Staff permissions and job-title presets. Shared by server (enforcement) and browser (navigation only).
// The server is the authority: every protected server function checks these, whatever the screen shows.

export const PERMISSIONS = {
  catalogue: "Products, collections and publication",
  pricing: "Retail and wholesale prices",
  content: "Website content",
  suppliers: "Supplier applications, agreements and product review",
  imports: "UK imports and receiving consignments",
  costs: "Landed costs and exchange rates",
  warehouse: "UK warehouse: receiving, inspection and stock",
  fulfilment: "Orders: picking, packing, dispatch and returns",
  customers: "Customer service, orders view and trade accounts",
  finance: "Finance, settlements, business expenses and cost approval",
  "ops.artisans": "Sri Lanka: register, verify and support artisans",
  "ops.products": "Sri Lanka: submit products for artisans",
  "ops.receiving": "Sri Lanka: receive goods at collection centres",
  "ops.inspection": "Sri Lanka: local quality inspection",
  "ops.shipments": "Sri Lanka: prepare and dispatch export shipments",
  "ops.expenses": "Sri Lanka: record local expenses",
  "ops.payouts": "Sri Lanka: record payments made to artisans from partner funds, with evidence",
  "ops.manage":
    "Sri Lanka: collection centres, identity reveals, recovery approvals, local oversight",
} as const;
export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];
export const OPS_PERMISSIONS = ALL_PERMISSIONS.filter((p) => p.startsWith("ops."));
export const UK_PERMISSIONS = ALL_PERMISSIONS.filter((p) => !p.startsWith("ops."));

/** Used when the owner has not customised an account's permissions. */
export const ROLE_DEFAULTS: Record<string, readonly Permission[]> = {
  owner: ALL_PERMISSIONS,
  staff: [
    "catalogue",
    "pricing",
    "content",
    "suppliers",
    "imports",
    "costs",
    "warehouse",
    "fulfilment",
    "customers",
  ],
  warehouse: ["imports", "warehouse", "fulfilment"],
  finance: ["finance", "costs"],
  uk_staff: [],
  sl_head: OPS_PERMISSIONS,
  sl_officer: [
    "ops.artisans",
    "ops.products",
    "ops.receiving",
    "ops.inspection",
    "ops.shipments",
    "ops.expenses",
  ],
};

/** Job titles are presets: the owner picks titles, and can then fine-tune the permissions. */
export const JOB_TITLES: Record<
  string,
  { label: string; region: "uk" | "lk"; permissions: readonly Permission[] }
> = {
  "sl-head": {
    label: "Partner & Head of Sri Lankan Operations",
    region: "lk",
    permissions: OPS_PERMISSIONS,
  },
  "sl-officer": {
    label: "Sri Lanka Operations Officer",
    region: "lk",
    permissions: ROLE_DEFAULTS["sl_officer"]!,
  },
  "artisan-coordinator": {
    label: "Artisan Coordinator",
    region: "lk",
    permissions: ["ops.artisans", "ops.products"],
  },
  "quality-control": {
    label: "Quality Control Officer",
    region: "lk",
    permissions: ["ops.receiving", "ops.inspection"],
  },
  logistics: {
    label: "Logistics Officer",
    region: "lk",
    permissions: ["ops.receiving", "ops.shipments", "ops.expenses"],
  },
  "uk-ops-manager": {
    label: "UK Operations Manager",
    region: "uk",
    permissions: ROLE_DEFAULTS["staff"]!,
  },
  "warehouse-officer": {
    label: "Warehouse Officer",
    region: "uk",
    permissions: ["imports", "warehouse"],
  },
  "fulfilment-officer": {
    label: "Fulfilment Officer",
    region: "uk",
    permissions: ["fulfilment", "warehouse"],
  },
  "finance-officer": { label: "Finance Officer", region: "uk", permissions: ["finance", "costs"] },
  "customer-service": {
    label: "Customer Service Officer",
    region: "uk",
    permissions: ["customers"],
  },
  "content-manager": { label: "Website Content Manager", region: "uk", permissions: ["content"] },
};

/** Account role implied by a set of job titles (decides sign-in security and default workspace). */
export function baseRoleFor(titles: readonly string[]): string {
  if (titles.includes("sl-head")) return "sl_head";
  if (titles.some((t) => JOB_TITLES[t]?.region === "lk")) return "sl_officer";
  if (titles.includes("uk-ops-manager")) return "staff";
  if (titles.length && titles.every((t) => t === "finance-officer")) return "finance";
  if (titles.length && titles.every((t) => ["warehouse-officer", "fulfilment-officer"].includes(t)))
    return "warehouse";
  return "uk_staff";
}

export type PermissionHolder = { role: string; permissions?: readonly string[] };
export const can = (u: PermissionHolder | null | undefined, p: Permission): boolean =>
  !!u && (u.role === "owner" || (u.permissions ?? ROLE_DEFAULTS[u.role] ?? []).includes(p));
export const canAny = (
  u: PermissionHolder | null | undefined,
  ps: readonly Permission[],
): boolean => ps.some((p) => can(u, p));
export const hasUkWorkspace = (u: PermissionHolder | null | undefined) => canAny(u, UK_PERMISSIONS);
export const hasOpsWorkspace = (u: PermissionHolder | null | undefined) =>
  canAny(u, OPS_PERMISSIONS);

/** Where each kind of account belongs after signing in. */
export function workspaceFor(u: PermissionHolder): string {
  if (u.role === "supplier") return "/artisan";
  if (u.role === "retail" || u.role === "wholesale") return "/account";
  if (hasUkWorkspace(u)) return "/admin";
  if (hasOpsWorkspace(u)) return "/operations";
  return "/";
}
