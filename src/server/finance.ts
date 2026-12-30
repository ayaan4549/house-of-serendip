// Finance: profitability, stock valuation, supplier liabilities, monthly settlements, business expenses and
// reconciliation checks — all calculated from actual database records. Staff with finance access only.
import { randomUUID } from "node:crypto";
import { audit, requirePermission, type User } from "./auth";
import { CatalogueError } from "./catalogue";
import { db, tx } from "./db";

const fail = (m: string): never => {
  throw new CatalogueError(m);
};
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

export async function financeSummary(user: User, from: string, to: string) {
  requirePermission(user, "finance");
  if (!isDate(from) || !isDate(to) || from > to) fail("Choose a valid period.");
  const q = db();
  const range = [`${from} 00:00:00`, `${to} 23:59:59.999999`];
  const [sales] = await q.rows<{
    revenue: string | null;
    cost: string | null;
    units: string | null;
  }>(
    `SELECT SUM(s.gross_minor - s.discount_minor) AS revenue, SUM(s.cost_minor) AS cost, SUM(a.quantity) AS units
       FROM sale_commercial_snapshots s JOIN sale_allocations a ON a.id = s.allocation_id WHERE a.created_at BETWEEN ? AND ?`,
    range,
  );
  const [refunds] = await q.rows<{ returned: string | null }>(
    `SELECT SUM(r.quantity * l.unit_minor) AS returned FROM returns r JOIN order_lines l ON l.id = r.order_line_id WHERE r.created_at BETWEEN ? AND ?`,
    range,
  );
  const expenses = await q.rows<{ category: string; total: string }>(
    "SELECT category, SUM(amount_minor) AS total FROM business_expenses WHERE incurred_on BETWEEN ? AND ? GROUP BY category ORDER BY total DESC",
    [from, to],
  );
  const [stock] = await q.rows<{ value: string | null; units: string | null }>(
    `SELECT SUM((b.inspection_qty + b.available_qty + b.reserved_qty) * c.unit) AS value, SUM(b.inspection_qty + b.available_qty + b.reserved_qty) AS units
       FROM lot_balances b JOIN inventory_lots l ON l.id = b.lot_id
       JOIN (SELECT lot_id, ROUND((supplier_cost_minor + expenses_minor) / quantity) AS unit FROM lot_cost_versions c1
              WHERE c1.created_at = (SELECT MAX(c2.created_at) FROM lot_cost_versions c2 WHERE c2.lot_id = c1.lot_id)) c ON c.lot_id = l.id
      WHERE l.ownership = 'platform'`,
  );
  const [consigned] = await q.rows<{ units: string | null }>(
    "SELECT SUM(b.inspection_qty + b.available_qty + b.reserved_qty) AS units FROM lot_balances b JOIN inventory_lots l ON l.id = b.lot_id WHERE l.ownership = 'supplier'",
  );
  const liabilities = await supplierLiabilities();
  // Once refunds are recorded (database update 015), revenue is reduced by refunds actually paid in the
  // period, and delivery charged and refunded are shown separately. Before that, returned goods are
  // treated as refunded, as before.
  const rf = await (await import("./refunds")).refundFigures(from, to);
  const returned = Number(refunds?.returned ?? 0);
  const revenue = Number(sales?.revenue ?? 0) - (rf ? rf.goodsRefundsMinor : returned);
  const delivery = rf ? rf.deliveryIncomeMinor - rf.deliveryRefundsMinor : 0;
  const cogs = Number(sales?.cost ?? 0);
  const expenseTotal = expenses.reduce((s, e) => s + Number(e.total), 0);
  return {
    period: { from, to },
    revenueMinor: revenue,
    returnsMinor: returned,
    refunds: rf,
    deliveryNetMinor: delivery,
    unitsSold: Number(sales?.units ?? 0),
    costOfSalesMinor: cogs,
    grossProfitMinor: revenue - cogs,
    grossMarginPct: revenue > 0 ? Math.round(((revenue - cogs) / revenue) * 10000) / 100 : null,
    expenses: expenses.map((e) => ({ category: e.category, totalMinor: Number(e.total) })),
    expensesMinor: expenseTotal,
    netProfitMinor: revenue - cogs - expenseTotal + delivery,
    // Consigned stock still belongs to suppliers, so only House of Serendip-owned stock is valued as an asset.
    stockValueMinor: Number(stock?.value ?? 0),
    ownedUnits: Number(stock?.units ?? 0),
    consignedUnits: Number(consigned?.units ?? 0),
    liabilities,
    note: "Import costs are part of each item's landed cost, so they appear in cost of sales when items sell. Not VAT registered: no VAT is charged or reclaimed.",
  };
}

/** Earnings owed to each supplier that are not yet in a paid settlement. */
export async function supplierLiabilities() {
  const rows = await db().rows<{
    artisan_id: string;
    name: string;
    currency: string;
    owed: string;
  }>(
    `SELECT le.artisan_id, ap.display_name AS name, le.currency, SUM(le.signed_minor) AS owed FROM ledger_entries le
       JOIN artisan_profiles ap ON ap.organisation_id = le.artisan_id
      WHERE NOT EXISTS (SELECT 1 FROM settlement_lines sl JOIN settlement_batches sb ON sb.id = sl.batch_id WHERE sl.ledger_id = le.id AND sb.status = 'paid')
      GROUP BY le.artisan_id, ap.display_name, le.currency HAVING owed <> 0 ORDER BY ap.display_name`,
  );
  return rows.map((r) => ({
    artisanId: r.artisan_id,
    name: r.name,
    currency: r.currency,
    owedMinor: Number(r.owed),
  }));
}

export async function addBusinessExpense(
  user: User,
  category: string,
  description: string,
  amountMinor: number,
  incurredOn: string,
): Promise<void> {
  requirePermission(user, "finance");
  const cat = category.trim(),
    desc = description.trim();
  if (!cat || cat.length > 60) fail("Choose a category.");
  if (!desc || desc.length > 500) fail("Describe the expense.");
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) fail("Enter the amount.");
  if (!isDate(incurredOn)) fail("Enter the date.");
  await tx(async (d) => {
    const id = randomUUID();
    await d.exec(
      "INSERT INTO business_expenses (id, category, description, currency, amount_minor, incurred_on, recorded_by) VALUES (?,?,?, 'GBP', ?,?,?)",
      [id, cat, desc, amountMinor, incurredOn, user.id],
    );
    await audit(d, user.id, user.organisationId, "expense.add", "expense", id, "success", {
      amountMinor,
      category: cat,
    });
  });
}

export async function listExpenses(user: User) {
  requirePermission(user, "finance");
  const rows = await db().rows<{
    id: string;
    category: string;
    description: string;
    amount_minor: string;
    incurred_on: Date;
  }>(
    "SELECT id, category, description, amount_minor, incurred_on FROM business_expenses ORDER BY incurred_on DESC LIMIT 200",
  );
  return rows.map((r) => ({
    ...r,
    amount_minor: Number(r.amount_minor),
    incurred_on: r.incurred_on.toISOString().slice(0, 10),
  }));
}

// ---------------- settlements ----------------
/** Collects a supplier's unsettled ledger entries for a month into a settlement batch. Duplicate settlements are impossible. */
export async function createSettlement(
  user: User,
  artisanId: string,
  currency: string,
  month: string,
): Promise<string> {
  requirePermission(user, "finance");
  if (!/^\d{4}-\d{2}$/.test(month)) fail("Choose the month.");
  const start = `${month}-01`;
  return tx(async (d) => {
    const [end] = await d.rows<{ e: string }>("SELECT DATE_FORMAT(LAST_DAY(?), '%Y-%m-%d') AS e", [
      start,
    ]);
    const entries = await d.rows<{ id: string }>(
      `SELECT le.id FROM ledger_entries le JOIN supplier_earning_events e ON e.id = le.earning_event_id
        WHERE le.artisan_id = ? AND le.currency = ? AND e.earned_on <= ? AND NOT EXISTS (SELECT 1 FROM settlement_lines sl WHERE sl.ledger_id = le.id) FOR UPDATE`,
      [artisanId, currency, end!.e],
    );
    if (!entries.length) fail("Nothing to settle for this supplier and month.");
    const [existing] = await d.rows<{ status: string }>(
      "SELECT status FROM settlement_batches WHERE artisan_id = ? AND currency = ? AND period_start = ? AND period_end = ?",
      [artisanId, currency, start, end!.e],
    );
    if (existing)
      fail(
        `A settlement for ${month} already exists (${existing.status}). Later changes, such as returns, are carried into the next month's settlement automatically.`,
      );
    const id = randomUUID();
    await d.exec(
      "INSERT INTO settlement_batches (id, artisan_id, currency, period_start, period_end, status, prepared_by) VALUES (?,?,?,?,?, 'draft', ?)",
      [id, artisanId, currency, start, end!.e, user.id],
    );
    for (const e of entries)
      await d.exec(
        "INSERT INTO settlement_lines (batch_id, ledger_id, artisan_id, currency) VALUES (?,?,?,?)",
        [id, e.id, artisanId, currency],
      );
    await audit(d, user.id, user.organisationId, "settlement.create", "settlement", id, "success", {
      entries: entries.length,
    });
    return id;
  });
}

export async function approveSettlement(user: User, batchId: string): Promise<void> {
  requirePermission(user, "finance");
  await tx(async (d) => {
    const [b] = await d.rows<{ status: string; prepared_by: string; artisan_id: string }>(
      "SELECT status, prepared_by, artisan_id FROM settlement_batches WHERE id = ? FOR UPDATE",
      [batchId],
    );
    if (!b) fail("Settlement not found.");
    if (b!.status !== "draft" && b!.status !== "review")
      fail("Only a draft settlement can be approved.");
    await d.exec(
      "UPDATE settlement_batches SET status = 'approved', approved_by = ? WHERE id = ?",
      [b!.prepared_by === user.id ? null : user.id, batchId],
    );
    await d.exec(
      "INSERT INTO notifications (id, organisation_id, message_key, safe_parameters) VALUES (?,?, 'settlement.approved', '{}')",
      [randomUUID(), b!.artisan_id],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "settlement.approve",
      "settlement",
      batchId,
      "success",
      { selfApproved: b!.prepared_by === user.id },
    );
  });
}

/** Records a payment made outside the platform (e.g. bank transfer). No money is moved by this system. */
export async function recordSettlementPayment(
  user: User,
  batchId: string,
  reference: string,
): Promise<void> {
  if (user.role !== "owner") fail("Only the owner can record settlement payments.");
  const ref = reference.trim();
  if (!ref || ref.length > 180) fail("Enter the bank transfer reference.");
  await tx(async (d) => {
    const [b] = await d.rows<{
      status: string;
      artisan_id: string;
      currency: string;
      total: string | null;
    }>(
      `SELECT b.status, b.artisan_id, b.currency, (SELECT SUM(le.signed_minor) FROM settlement_lines sl JOIN ledger_entries le ON le.id = sl.ledger_id WHERE sl.batch_id = b.id) AS total
         FROM settlement_batches b WHERE b.id = ? FOR UPDATE`,
      [batchId],
    );
    if (!b) fail("Settlement not found.");
    if (b!.status !== "approved") fail("Approve the settlement before recording payment.");
    const [inRemittance] = await d.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM partner_remittance_items WHERE item_type = 'settlement' AND item_id = ?",
      [batchId],
    );
    if (Number(inRemittance?.n))
      fail(
        "This settlement is being paid through the Sri Lankan partner. It is marked paid only when the partner's payment to the artisan has been checked.",
      );
    const total = Number(b!.total ?? 0);
    if (total <= 0) fail("This settlement has nothing to pay.");
    await d.exec(
      "INSERT INTO supplier_settlement_payments (id, artisan_id, batch_id, currency, amount_minor, mode, payment_reference, operation_id, recorded_by) VALUES (?,?,?,?,?, 'recorded', ?,?,?)",
      [randomUUID(), b!.artisan_id, batchId, b!.currency, total, ref, randomUUID(), user.id],
    );
    await d.exec("UPDATE settlement_batches SET status = 'paid' WHERE id = ?", [batchId]);
    await d.exec(
      "INSERT INTO notifications (id, organisation_id, message_key, safe_parameters) VALUES (?,?, 'settlement.paid', '{}')",
      [randomUUID(), b!.artisan_id],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "settlement.pay_recorded",
      "settlement",
      batchId,
      "success",
      { total },
    );
  });
}

export async function listSettlements(user: User) {
  requirePermission(user, "finance");
  const rows = await db().rows<{
    id: string;
    name: string;
    currency: string;
    period_start: Date;
    period_end: Date;
    status: string;
    total: string | null;
    line_count: number;
  }>(
    `SELECT b.id, ap.display_name AS name, b.currency, b.period_start, b.period_end, b.status,
            (SELECT SUM(le.signed_minor) FROM settlement_lines sl JOIN ledger_entries le ON le.id = sl.ledger_id WHERE sl.batch_id = b.id) AS total,
            (SELECT COUNT(*) FROM settlement_lines sl WHERE sl.batch_id = b.id) AS line_count
       FROM settlement_batches b JOIN artisan_profiles ap ON ap.organisation_id = b.artisan_id ORDER BY b.period_end DESC LIMIT 200`,
  );
  return rows.map((r) => ({
    ...r,
    period_start: r.period_start.toISOString().slice(0, 10),
    period_end: r.period_end.toISOString().slice(0, 10),
    total: Number(r.total ?? 0),
    lines: Number(r.line_count),
  }));
}

// ---------------- reconciliation ----------------
/** Integrity checks: every lot's quantities add up, reservations match reserved stock, and nothing is negative. */
export async function reconcile(user: User) {
  requirePermission(user, "finance");
  const q = db();
  const lotMismatch = await q.rows<{ barcode: string; received: number; accounted: number }>(
    `SELECT l.barcode, l.received_quantity AS received,
            (b.inspection_qty + b.available_qty + b.reserved_qty + b.allocated_qty + b.sold_qty + b.damaged_qty + b.missing_qty + b.withdrawn_qty) AS accounted
       FROM inventory_lots l JOIN lot_balances b ON b.lot_id = l.id
      HAVING received <> accounted`,
  );
  const reservationMismatch = await q.rows<{ barcode: string; reserved: number; held: number }>(
    `SELECT l.barcode, b.reserved_qty AS reserved, COALESCE((SELECT SUM(r.quantity) FROM reservations r WHERE r.lot_id = l.id AND r.status = 'held'), 0) AS held
       FROM inventory_lots l JOIN lot_balances b ON b.lot_id = l.id HAVING reserved <> held`,
  );
  const negative = await q.rows<{ barcode: string }>(
    `SELECT l.barcode FROM inventory_lots l JOIN lot_balances b ON b.lot_id = l.id
      WHERE LEAST(b.inspection_qty, b.available_qty, b.reserved_qty, b.allocated_qty, b.sold_qty, b.damaged_qty, b.missing_qty, b.withdrawn_qty, b.returned_qty) < 0`,
  );
  const unallocatedSales = await q.rows<{ id: string }>(
    `SELECT o.id FROM orders o WHERE o.mode = 'verified' AND o.status IN ('dispatched','delivered')
       AND EXISTS (SELECT 1 FROM order_lines l WHERE l.order_id = o.id AND l.quantity > COALESCE((SELECT SUM(a.quantity) FROM sale_allocations a WHERE a.order_line_id = l.id), 0))`,
  );
  const fmt = <T extends object>(r: T[]) =>
    r.map((x) =>
      Object.fromEntries(
        Object.entries(x).map(([k, v]) => [
          k,
          typeof v === "object" && v !== null ? String(v) : (v as string | number),
        ]),
      ),
    );
  const refunds = await (await import("./refunds")).refundChecks();
  return {
    ok:
      !lotMismatch.length &&
      !reservationMismatch.length &&
      !negative.length &&
      !unallocatedSales.length &&
      (refunds?.ok ?? true),
    refunds,
    lotMismatch: fmt(lotMismatch),
    reservationMismatch: fmt(reservationMismatch),
    negative: fmt(negative),
    unallocatedSales: fmt(unallocatedSales),
  };
}
