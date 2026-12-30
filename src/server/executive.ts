// Super Admin executive overview: one read-only summary across the whole business. Each block is
// included only when the signed-in person holds the matching permission (enforced here, on the server).
import { type User } from "./auth";
import { CatalogueError } from "./catalogue";
import { db } from "./db";
import { UK_PERMISSIONS, can, canAny } from "../lib/permissions";

const n = (v: unknown) => Number(v ?? 0);
const one = async (sql: string, params: (string | number)[] = []) => {
  const [r] = await db().rows<{ v: string | number | null }>(sql, params);
  return n(r?.v);
};

type Counts = Record<string, number>;
export type ExecutiveOverview = {
  catalogue?: Counts;
  operations?: Counts;
  sriLanka?: Counts;
  finance?: {
    monthly: { month: string; revenueMinor: number; units: number }[];
    settlementsAwaitingApproval: number;
    approvedUnpaid: number;
  };
  partner?: { currency: string; status: string; totalMinor: number }[];
};

export async function executiveOverview(user: User): Promise<ExecutiveOverview> {
  if (!canAny(user, UK_PERMISSIONS))
    throw new CatalogueError("You do not have permission to view this.");
  const out: ExecutiveOverview = {};

  if (canAny(user, ["catalogue", "suppliers"])) {
    out.catalogue = {
      published: await one("SELECT COUNT(*) AS v FROM products WHERE status = 'published'"),
      awaitingStock: await one(
        "SELECT COUNT(*) AS v FROM products WHERE status IN ('approved','awaiting-stock')",
      ),
      pendingSubmissions: await one(
        "SELECT COUNT(*) AS v FROM supplier_product_submissions WHERE status IN ('submitted','under-review')",
      ),
      approvedSuppliers: await one(
        "SELECT COUNT(*) AS v FROM organisations WHERE kind = 'artisan' AND status = 'approved'",
      ),
      pendingApplications: await one(
        "SELECT COUNT(DISTINCT artisan_id) AS v FROM supplier_applications WHERE status IN ('submitted','under-review','additional-information','verified')",
      ),
    };
  }
  if (canAny(user, ["imports", "warehouse", "fulfilment", "customers"])) {
    out.operations = {
      availableUnits: await one("SELECT COALESCE(SUM(available_qty), 0) AS v FROM lot_balances"),
      awaitingUkInspection: await one(
        "SELECT COALESCE(SUM(inspection_qty), 0) AS v FROM lot_balances",
      ),
      importsInTransit: await one(
        "SELECT COUNT(*) AS v FROM import_shipments WHERE status IN ('dispatched','in-transit','customs','part-received')",
      ),
      ordersToFulfil: await one(
        "SELECT COUNT(*) AS v FROM orders WHERE status IN ('paid','picking','packed')",
      ),
      awaitingPayment: await one(
        "SELECT COUNT(*) AS v FROM orders WHERE status = 'awaiting-payment'",
      ),
      tradeApplications: await one(
        "SELECT COUNT(*) AS v FROM wholesale_profiles WHERE approval_status = 'pending'",
      ),
    };
  }
  // Sri Lanka: owner and UK managers see the local picture; detail lives in /operations.
  if (user.role === "owner" || can(user, "suppliers")) {
    out.sriLanka = {
      artisans: await one("SELECT COUNT(*) AS v FROM artisan_identities"),
      pendingVerification: await one(
        "SELECT COUNT(*) AS v FROM artisan_identities WHERE identity_status = 'unverified'",
      ),
      localStock: await one(
        "SELECT COALESCE(SUM(passed_qty - shipped_qty), 0) AS v FROM goods_collection_lines WHERE passed_qty IS NOT NULL",
      ),
      awaitingLocalInspection: await one(
        "SELECT COALESCE(SUM(quantity - damaged_qty), 0) AS v FROM goods_collection_lines WHERE passed_qty IS NULL",
      ),
      plannedShipments: await one(
        "SELECT COUNT(*) AS v FROM import_shipments WHERE origin = 'sri-lanka-operations' AND status = 'draft'",
      ),
      expensesWaiting: await one(
        "SELECT COUNT(*) AS v FROM ops_expenses WHERE status = 'submitted'",
      ),
    };
  }
  if (can(user, "finance")) {
    const months = await db().rows<{ month: string; revenue: string | null; units: string | null }>(
      `SELECT DATE_FORMAT(a.created_at, '%Y-%m') AS month, SUM(s.gross_minor - s.discount_minor) AS revenue, SUM(a.quantity) AS units
         FROM sale_commercial_snapshots s JOIN sale_allocations a ON a.id = s.allocation_id
        WHERE a.created_at >= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 6 MONTH) GROUP BY month ORDER BY month`,
    );
    out.finance = {
      monthly: months.map((m) => ({
        month: m.month,
        revenueMinor: n(m.revenue),
        units: n(m.units),
      })),
      settlementsAwaitingApproval: await one(
        "SELECT COUNT(*) AS v FROM settlement_batches WHERE status IN ('draft','review')",
      ),
      approvedUnpaid: await one(
        "SELECT COUNT(*) AS v FROM settlement_batches WHERE status IN ('approved','remitted')",
      ),
    };
  }
  if (user.role === "owner") {
    const rem = await db().rows<{ currency: string; status: string; total: string }>(
      "SELECT currency, status, SUM(amount_minor) AS total FROM partner_remuneration GROUP BY currency, status",
    );
    out.partner = rem.map((r) => ({
      currency: r.currency,
      status: r.status,
      totalMinor: n(r.total),
    }));
  }
  return out;
}
