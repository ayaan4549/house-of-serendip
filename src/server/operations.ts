// Imports, exchange rates, landed costing, goods receiving and warehouse stock.
// Staff only. Every stock change writes an inventory movement and keeps lot balances non-negative.
import { randomUUID } from "node:crypto";
import { audit, requirePermission, type User } from "./auth";
import { can } from "../lib/permissions";
import { CatalogueError, invalidateCatalogue } from "./catalogue";
import { db, tx, type Db } from "./db";

const fail = (m: string): never => {
  throw new CatalogueError(m);
};
const STAFF = ["owner", "staff", "warehouse", "finance"];
export function requireOps(user: User | null, roles = STAFF): User {
  if (!user || !roles.includes(user.role)) fail("You do not have permission to do that.");
  return user!;
}
const posInt = (v: unknown, name: string, allowZero = false) => {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < (allowZero ? 0 : 1))
    fail(`${name} must be a whole number${allowZero ? "" : " above zero"}.`);
  return v as number;
};
const CURRENCIES = ["GBP", "LKR", "USD", "EUR"];

// ---------------- allocation maths (pure, tested) ----------------
/** Splits `total` across weights so the parts are whole pence and add up exactly (largest remainder). */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (total === 0 || sum <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const parts = raw.map(Math.floor);
  let rest = total - parts.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; rest > 0 && k < order.length; k++, rest--) parts[order[k]![1]]! += 1;
  return parts;
}

/** Markup is profit over cost; gross margin is profit over the selling price (before VAT). */
export function pricing(landedUnitMinor: number, sellingNetMinor: number) {
  const profit = sellingNetMinor - landedUnitMinor;
  return {
    profitMinor: profit,
    markupPct: landedUnitMinor > 0 ? Math.round((profit / landedUnitMinor) * 10000) / 100 : null,
    marginPct: sellingNetMinor > 0 ? Math.round((profit / sellingNetMinor) * 10000) / 100 : null,
  };
}
/** Price before VAT for a target markup, e.g. landed £16 at 50% → £24. */
export const priceForMarkup = (landedUnitMinor: number, markupPct: number) =>
  Math.round(landedUnitMinor * (1 + markupPct / 100));

// ---------------- exchange rates ----------------
export async function addFxRate(
  user: User,
  source: string,
  rate: string,
  effectiveAt: string,
  note: string,
): Promise<void> {
  requirePermission(user, "costs");
  if (!CURRENCIES.includes(source) || source === "GBP") fail("Choose a currency other than GBP.");
  // Entered the way rates are quoted: how many units of the currency buy £1 (e.g. 385 LKR).
  if (!/^\d+(\.\d{1,8})?$/.test(rate) || Number(rate) <= 0)
    fail(`Enter how many ${source} equal £1, e.g. ${source === "LKR" ? "385" : "1.27"}.`);
  const perGbp = Number(rate);
  const [lo, hi] = FX_SANE[source] ?? [0, Infinity];
  if (perGbp < lo || perGbp > hi)
    fail(`${perGbp} ${source} to £1 looks wrong. Enter how many ${source} equal £1.`);
  const gbpPerUnit = (1 / perGbp).toFixed(12);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveAt)) fail("Enter the date of the rate.");
  await tx(async (d) => {
    await d.exec(
      "INSERT INTO fx_rate_snapshots (id, source_currency, target_currency, rate, source, effective_at) VALUES (?,?, 'GBP', ?, ?, ?)",
      [
        randomUUID(),
        source,
        gbpPerUnit,
        (note || "Recorded manually").slice(0, 180),
        // Same-day corrections take effect from the moment they are entered.
        `${effectiveAt} ${new Date().toISOString().slice(11, 19)}`,
      ],
    );
    await audit(d, user.id, user.organisationId, "fx.add", "fx_rate", null, "success", {
      source,
      rate,
      effectiveAt,
    });
  });
}
/** Plausible "units per £1" ranges; anything outside is almost certainly a typo or a reversed rate. */
const FX_SANE: Record<string, [number, number]> = { LKR: [50, 2000], USD: [0.5, 3], EUR: [0.5, 3] };

async function fxFor(
  d: Db,
  currency: string,
  onDate?: Date,
): Promise<{ id: string; rate: number } | null> {
  if (currency === "GBP") return null;
  const [r] = await d.rows<{ id: string; rate: string }>(
    "SELECT id, rate FROM fx_rate_snapshots WHERE source_currency = ? AND target_currency = 'GBP' AND effective_at <= ? ORDER BY effective_at DESC LIMIT 1",
    [currency, onDate ?? new Date()],
  );
  if (r) {
    const [lo, hi] = FX_SANE[currency] ?? [0, Infinity];
    const perGbp = 1 / Number(r.rate);
    if (!(perGbp >= lo && perGbp <= hi))
      fail(
        `The latest ${currency} exchange rate looks wrong. Add a corrected rate (how many ${currency} equal £1).`,
      );
  }
  return r
    ? { id: r.id, rate: Number(r.rate) }
    : fail(`Add a ${currency}→GBP exchange rate first.`);
}
const toGbp = (minor: number, fx: { rate: number } | null) =>
  fx ? Math.round(minor * fx.rate) : minor;

// ---------------- imports ----------------
export async function createImport(
  user: User,
  reference: string,
  trackingRef: string,
): Promise<string> {
  requirePermission(user, "imports", "ops.shipments");
  const ref = reference.trim();
  if (!ref || ref.length > 100) fail("Enter a shipment reference.");
  const id = randomUUID();
  await tx(async (d) => {
    await d.exec(
      "INSERT INTO import_shipments (id, reference, tracking_ref, status, reporting_currency) VALUES (?,?,?, 'draft', 'GBP')",
      [id, ref, trackingRef.trim().slice(0, 160) || null],
    );
    await audit(d, user.id, user.organisationId, "import.create", "import", id, "success");
  });
  return id;
}

/** Adds an approved product (with an agreed supplier price) to a shipment; several suppliers may share one shipment. */
export async function addImportLine(
  user: User,
  importId: string,
  productId: string,
  quantity: number,
  weightG: number,
  commodityCode: string,
): Promise<void> {
  requirePermission(user, "imports", "ops.shipments");
  posInt(quantity, "Quantity");
  posInt(weightG, "Weight (grams)", true);
  await tx(async (d) => {
    const [imp] = await d.rows<{ status: string }>(
      "SELECT status FROM import_shipments WHERE id = ? FOR UPDATE",
      [importId],
    );
    if (!imp) fail("Shipment not found.");
    if (!["draft", "dispatched"].includes(imp!.status))
      fail("Lines can only be added before the shipment is in transit.");
    const [v] = await d.rows<{ artisan_id: string; variant_id: string; agreement_id: string }>(
      `SELECT p.artisan_id, v.id AS variant_id, spa.agreement_id FROM products p JOIN variants v ON v.product_id = p.id
         JOIN supplier_price_agreements spa ON spa.variant_id = v.id AND spa.artisan_id = p.artisan_id AND (spa.effective_until IS NULL OR spa.effective_until > UTC_TIMESTAMP(6))
        WHERE p.id = ? AND p.mode = 'verified' ORDER BY spa.effective_from DESC LIMIT 1`,
      [productId],
    );
    if (!v) fail("Only approved products with an agreed supplier price can be imported.");
    let [c] = await d.rows<{ id: string; shipment_id: string }>(
      `SELECT c.id, s.id AS shipment_id FROM consignments c JOIN inbound_shipments s ON s.consignment_id = c.id AND s.artisan_id = c.artisan_id
         JOIN import_shipment_lines l ON l.consignment_id = c.id AND l.import_id = ? WHERE c.artisan_id = ? AND c.agreement_id = ? LIMIT 1`,
      [importId, v!.artisan_id, v!.agreement_id],
    );
    if (!c) {
      const cid = randomUUID(),
        sid = randomUUID();
      await d.exec(
        "INSERT INTO consignments (id, artisan_id, agreement_id, status, mode) VALUES (?,?,?, 'draft', 'verified')",
        [cid, v!.artisan_id, v!.agreement_id],
      );
      await d.exec(
        "INSERT INTO inbound_shipments (id, artisan_id, consignment_id) VALUES (?,?,?)",
        [sid, v!.artisan_id, cid],
      );
      c = { id: cid, shipment_id: sid };
    }
    await d.exec(
      `INSERT INTO import_shipment_lines (id, import_id, artisan_id, consignment_id, shipment_id, variant_id, declared_quantity, weight_g, commodity_code, country_of_origin, classification_status)
                  VALUES (?,?,?,?,?,?,?,?,?, 'LK', 'unverified')`,
      [
        randomUUID(),
        importId,
        v!.artisan_id,
        c.id,
        c.shipment_id,
        v!.variant_id,
        quantity,
        weightG || null,
        commodityCode.trim().slice(0, 20) || null,
      ],
    );
    await audit(d, user.id, user.organisationId, "import.add_line", "import", importId, "success", {
      productId,
      quantity,
    });
  });
}

const IMPORT_FLOW = [
  "draft",
  "dispatched",
  "in-transit",
  "customs",
  "part-received",
  "received",
  "reconciled",
];
export async function setImportStatus(user: User, importId: string, status: string): Promise<void> {
  requirePermission(user, "imports", "ops.shipments");
  if (!IMPORT_FLOW.includes(status)) fail("Unknown status.");
  // Sri Lanka operations dispatch shipments; only the UK records arrival and receipt.
  if (!can(user, "imports") && !["draft", "dispatched", "in-transit"].includes(status))
    fail("Only the UK team can mark a shipment as arrived or received.");
  await tx(async (d) => {
    if (status !== "draft") {
      const [n] = await d.rows<{ n: number }>(
        "SELECT COUNT(*) AS n FROM import_shipment_lines WHERE import_id = ?",
        [importId],
      );
      if (!Number(n?.n)) fail("Add at least one product to the shipment first.");
    }
    if (["received", "reconciled"].includes(status)) {
      const [o] = await d.rows<{ n: number }>(
        "SELECT COUNT(*) AS n FROM import_shipment_lines l WHERE l.import_id = ? AND l.declared_quantity > COALESCE((SELECT SUM(r.received_quantity + r.missing_quantity) FROM goods_receipt_lines r WHERE r.shipment_line_id = l.id), 0)",
        [importId],
      );
      if (Number(o?.n))
        fail("Record the goods under “Receive goods” first; the status then updates itself.");
    }
    const r = await d.exec(
      `UPDATE import_shipments SET status = ?, departure_at = IF(? = 'dispatched' AND departure_at IS NULL, UTC_TIMESTAMP(6), departure_at) WHERE id = ?`,
      [status, status, importId],
    );
    if (r.affectedRows !== 1) fail("Shipment not found.");
    await d.exec(
      "UPDATE consignments c JOIN import_shipment_lines l ON l.consignment_id = c.id SET c.status = ? WHERE l.import_id = ? AND c.status <> 'closed'",
      [
        ["received", "reconciled", "part-received"].includes(status)
          ? "received"
          : status === "draft"
            ? "draft"
            : "in-transit",
        importId,
      ],
    );
    await audit(d, user.id, user.organisationId, "import.status", "import", importId, "success", {
      status,
    });
  });
}

// ---------------- costs ----------------
export async function createCostVersion(
  user: User,
  importId: string,
  kind: string,
): Promise<string> {
  requirePermission(user, "costs");
  if (!["estimate", "actual", "adjustment"].includes(kind)) fail("Choose estimate or actual.");
  const id = randomUUID();
  await tx(async (d) => {
    const [n] = await d.rows<{ n: number }>(
      "SELECT COALESCE(MAX(version_no), 0) + 1 AS n FROM import_cost_versions WHERE import_id = ?",
      [importId],
    );
    await d.exec(
      "INSERT INTO import_cost_versions (id, import_id, version_no, currency, kind, status, prepared_by) VALUES (?,?,?, 'GBP', ?, 'draft', ?)",
      [id, importId, Number(n?.n ?? 1), kind, user.id],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "cost_version.create",
      "import",
      importId,
      "success",
      { kind },
    );
  });
  return id;
}

const EXPENSE_KINDS = [
  "freight",
  "insurance",
  "customs-duty",
  "import-vat",
  "clearance",
  "uk-transport",
  "handling",
  "packaging",
  "warehouse-receiving",
  "other",
];
export type ExpenseInput = {
  kind: string;
  currency: string;
  amountMinor: number;
  recoverableMinor: number;
  method: string;
  evidenceRef: string;
  manual?: Record<string, number>;
};

/** Records an import expense and allocates its non-recoverable part across the shipment's lines. */
export async function addExpense(
  user: User,
  importId: string,
  versionId: string,
  e: ExpenseInput,
): Promise<void> {
  requirePermission(user, "costs");
  if (!EXPENSE_KINDS.includes(e.kind)) fail("Choose the expense type.");
  if (!CURRENCIES.includes(e.currency)) fail("Choose a currency.");
  posInt(e.amountMinor, "Amount");
  posInt(e.recoverableMinor, "Recoverable amount", true);
  if (!["quantity", "weight", "volume", "value", "manual"].includes(e.method))
    fail("Choose how to share the cost.");
  await tx(async (d) => {
    const [v] = await d.rows<{ status: string }>(
      "SELECT status FROM import_cost_versions WHERE id = ? AND import_id = ? FOR UPDATE",
      [versionId, importId],
    );
    if (!v) fail("Cost version not found.");
    if (v!.status === "approved")
      fail("This cost version is approved; create a new version to change costs.");
    const fx = await fxFor(d, e.currency);
    const converted = toGbp(e.amountMinor, fx),
      recoverable = Math.min(toGbp(e.recoverableMinor, fx), converted);
    const expenseId = randomUUID();
    await d.exec(
      `INSERT INTO import_expenses (id, import_id, cost_version_id, currency, source_currency, source_minor, converted_minor, recoverable_minor, fx_id, kind, treatment, evidence_ref)
                  VALUES (?,?,?, 'GBP', ?,?,?,?,?,?, 'acquisition', ?)`,
      [
        expenseId,
        importId,
        versionId,
        e.currency,
        e.amountMinor,
        converted,
        recoverable,
        fx?.id ?? null,
        e.kind,
        e.evidenceRef.slice(0, 180) || null,
      ],
    );
    const lines = await d.rows<{
      id: string;
      declared_quantity: number;
      weight_g: string | null;
      volume_mm3: string | null;
      value_minor: string | null;
    }>(
      `SELECT l.id, l.declared_quantity, l.weight_g, l.volume_mm3,
              (SELECT spa.unit_minor * l.declared_quantity FROM supplier_price_agreements spa WHERE spa.variant_id = l.variant_id AND spa.artisan_id = l.artisan_id ORDER BY spa.effective_from DESC LIMIT 1) AS value_minor
         FROM import_shipment_lines l WHERE l.import_id = ? ORDER BY l.created_at`,
      [importId],
    );
    if (!lines.length) fail("Add products to the shipment before recording costs.");
    const weights = lines.map((l) =>
      e.method === "quantity"
        ? Number(l.declared_quantity)
        : e.method === "weight"
          ? Number(l.weight_g ?? 0)
          : e.method === "volume"
            ? Number(l.volume_mm3 ?? 0)
            : e.method === "value"
              ? Number(l.value_minor ?? 0)
              : Number(e.manual?.[l.id] ?? 0),
    );
    if (weights.reduce((a, b) => a + b, 0) <= 0)
      fail(`Cannot share by ${e.method}: the lines have no ${e.method} recorded.`);
    const parts = allocate(converted - recoverable, weights);
    for (let i = 0; i < lines.length; i++) {
      await d.exec(
        "INSERT INTO expense_allocations (id, import_id, cost_version_id, expense_id, line_id, amount_minor, method, basis_value) VALUES (?,?,?,?,?,?,?,?)",
        [
          randomUUID(),
          importId,
          versionId,
          expenseId,
          lines[i]!.id,
          parts[i]!,
          e.method,
          weights[i]!,
        ],
      );
    }
    await audit(d, user.id, user.organisationId, "import.expense", "import", importId, "success", {
      kind: e.kind,
      converted,
      recoverable,
    });
  });
}

export async function approveCostVersion(user: User, versionId: string): Promise<void> {
  requirePermission(user, "finance");
  await tx(async (d) => {
    const [v] = await d.rows<{ prepared_by: string; status: string; import_id: string }>(
      "SELECT prepared_by, status, import_id FROM import_cost_versions WHERE id = ? FOR UPDATE",
      [versionId],
    );
    if (!v) fail("Cost version not found.");
    if (v!.status === "approved") fail("Already approved.");
    // A second person's approval is recorded in approved_by; a sole owner's own approval is recorded in the audit log.
    await d.exec(
      "UPDATE import_cost_versions SET status = 'approved', approved_by = ? WHERE id = ?",
      [v!.prepared_by === user.id ? null : user.id, versionId],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "cost_version.approve",
      "import",
      v!.import_id,
      "success",
      { versionId, selfApproved: v!.prepared_by === user.id },
    );
  });
}

/** Landed cost per shipment line for a cost version: supplier cost (converted to GBP) plus allocated non-recoverable expenses. */
export async function landedCosts(d: Db, importId: string, versionId: string) {
  const lines = await d.rows<{
    id: string;
    artisan_id: string;
    variant_id: string;
    title: string;
    declared_quantity: number;
    spa_id: string;
    unit_minor: string;
    spa_currency: string;
    allocated: string | null;
  }>(
    `SELECT l.id, l.artisan_id, l.variant_id, t.title, l.declared_quantity, spa.id AS spa_id, spa.unit_minor, spa.currency AS spa_currency,
            (SELECT SUM(a.amount_minor) FROM expense_allocations a WHERE a.line_id = l.id AND a.cost_version_id = ?) AS allocated
       FROM import_shipment_lines l JOIN variants v ON v.id = l.variant_id JOIN product_translations t ON t.product_id = v.product_id AND t.locale = 'en'
       JOIN supplier_price_agreements spa ON spa.id = (SELECT s2.id FROM supplier_price_agreements s2 WHERE s2.variant_id = l.variant_id AND s2.artisan_id = l.artisan_id ORDER BY s2.effective_from DESC LIMIT 1)
      WHERE l.import_id = ? ORDER BY l.created_at`,
    [versionId, importId],
  );
  const out = [];
  for (const l of lines) {
    const fx = await fxFor(d, l.spa_currency);
    const qty = Number(l.declared_quantity);
    const supplierTotal = toGbp(Number(l.unit_minor) * qty, fx);
    const expenses = Number(l.allocated ?? 0);
    out.push({
      lineId: l.id,
      artisanId: l.artisan_id,
      variantId: l.variant_id,
      title: l.title,
      quantity: qty,
      supplierPriceId: l.spa_id,
      supplierCurrency: l.spa_currency,
      supplierSourceTotal: Number(l.unit_minor) * qty,
      supplierFxId: fx?.id ?? null,
      supplierTotalMinor: supplierTotal,
      expensesMinor: expenses,
      landedTotalMinor: supplierTotal + expenses,
      landedUnitMinor: qty ? Math.round((supplierTotal + expenses) / qty) : 0,
    });
  }
  return out;
}

// ---------------- receiving and quality ----------------
async function defaultLocation(d: Db): Promise<string> {
  const [l] = await d.rows<{ id: string }>("SELECT id FROM locations ORDER BY created_at LIMIT 1");
  if (l) return l.id;
  const id = randomUUID();
  await d.exec(
    "INSERT INTO locations (id, code, name) VALUES (?, 'GLA-MAIN', 'Glasgow warehouse')",
    [id],
  );
  return id;
}
async function move(
  d: Db,
  lotId: string,
  op: string,
  seq: number,
  qty: number,
  from: string,
  to: string,
) {
  if (qty <= 0) return;
  await d.exec(
    "INSERT INTO inventory_movements (id, lot_id, operation_id, sequence_no, quantity, from_state, to_state) VALUES (?,?,?,?,?,?,?)",
    [randomUUID(), lotId, op, seq, qty, from, to],
  );
}

export type ReceiptLineInput = {
  lineId: string;
  received: number;
  damaged: number;
  missing: number;
};

/** Receives goods into Glasgow stock: creates lots, balances, movements, discrepancies and lot costs (from the latest approved cost version). */
export async function receiveGoods(
  user: User,
  importId: string,
  reference: string,
  lines: ReceiptLineInput[],
  locationId?: string,
): Promise<void> {
  requirePermission(user, "warehouse");
  if (!lines.length) fail("Enter what was received.");
  await tx(async (d) => {
    const [imp] = await d.rows<{ status: string }>(
      "SELECT status FROM import_shipments WHERE id = ? FOR UPDATE",
      [importId],
    );
    if (!imp) fail("Shipment not found.");
    const [cv] = await d.rows<{ id: string }>(
      "SELECT id FROM import_cost_versions WHERE import_id = ? AND status = 'approved' ORDER BY version_no DESC LIMIT 1",
      [importId],
    );
    if (!cv) fail("Approve the landed costs (estimate or actual) before receiving stock.");
    const costs = new Map((await landedCosts(d, importId, cv!.id)).map((c) => [c.lineId, c]));
    const location = locationId ?? (await defaultLocation(d));
    const receipt = randomUUID(),
      op = randomUUID();
    await d.exec(
      "INSERT INTO goods_receipts (id, import_id, reference, received_by, received_at, operation_id) VALUES (?,?,?,?, UTC_TIMESTAMP(6), ?)",
      [receipt, importId, reference.slice(0, 100) || `GR-${receipt.slice(0, 8)}`, user.id, op],
    );
    let seq = 0;
    for (const input of lines) {
      const received = posInt(input.received, "Received", true),
        damaged = posInt(input.damaged, "Damaged", true),
        missing = posInt(input.missing, "Missing", true);
      if (damaged > received) fail("Damaged cannot be more than received.");
      if (received + missing === 0) continue;
      const [l] = await d.rows<{
        artisan_id: string;
        consignment_id: string;
        shipment_id: string;
        variant_id: string;
        declared_quantity: number;
        already: string | null;
        agreement_id: string;
        arrangement: string;
      }>(
        `SELECT l.artisan_id, l.consignment_id, l.shipment_id, l.variant_id, l.declared_quantity, c.agreement_id, a.arrangement,
                (SELECT SUM(r.received_quantity + r.missing_quantity) FROM goods_receipt_lines r WHERE r.shipment_line_id = l.id) AS already
           FROM import_shipment_lines l JOIN consignments c ON c.id = l.consignment_id JOIN agreement_versions a ON a.id = c.agreement_id
          WHERE l.id = ? AND l.import_id = ? FOR UPDATE`,
        [input.lineId, importId],
      );
      if (!l) fail("Shipment line not found.");
      // Duplicate receiving is blocked: a line can never be received beyond what was declared.
      if (Number(l!.already ?? 0) + received + missing > Number(l!.declared_quantity))
        fail("That would receive more than was shipped for this line.");
      const lineReceipt = randomUUID();
      await d.exec(
        "INSERT INTO goods_receipt_lines (id, import_id, receipt_id, shipment_line_id, received_quantity, damaged_quantity, missing_quantity) VALUES (?,?,?,?,?,?,?)",
        [lineReceipt, importId, receipt, input.lineId, received, damaged, missing],
      );
      if (missing)
        await d.exec(
          "INSERT INTO stock_discrepancies (id, import_id, shipment_line_id, reason, quantity, status) VALUES (?,?,?, 'missing on arrival', ?, 'open')",
          [randomUUID(), importId, input.lineId, missing],
        );
      if (damaged)
        await d.exec(
          "INSERT INTO stock_discrepancies (id, import_id, shipment_line_id, reason, quantity, status) VALUES (?,?,?, 'damaged on arrival', ?, 'open')",
          [randomUUID(), importId, input.lineId, damaged],
        );
      if (received === 0) continue;
      const cost = costs.get(input.lineId) ?? fail("Landed cost missing for a line.");
      const ownership = l!.arrangement === "purchase" ? "platform" : "supplier";
      const lot = randomUUID();
      await d.exec(
        `INSERT INTO inventory_lots (id, artisan_id, consignment_id, shipment_id, variant_id, location_id, agreement_id, supplier_price_id, import_id, shipment_line_id, receipt_line_id, ownership, barcode, qc, received_quantity)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'pending', ?)`,
        [
          lot,
          l!.artisan_id,
          l!.consignment_id,
          l!.shipment_id,
          l!.variant_id,
          location,
          l!.agreement_id,
          cost!.supplierPriceId,
          importId,
          input.lineId,
          lineReceipt,
          ownership,
          `LOT-${lot.slice(0, 8).toUpperCase()}`,
          received,
        ],
      );
      await d.exec(
        `INSERT INTO lot_balances (lot_id, inspection_qty, allocated_qty, missing_qty, withdrawn_qty, available_qty, reserved_qty, sold_qty, damaged_qty, returned_qty)
                    VALUES (?,?,0,0,0,0,0,0,?,0)`,
        [lot, received - damaged, damaged],
      );
      await move(d, lot, op, ++seq, received - damaged, "external", "inspection");
      await move(d, lot, op, ++seq, damaged, "external", "damaged");
      // Lot cost per unit from the approved landed cost (supplier cost + allocated expenses, recoverable VAT excluded).
      const perUnitSupplier = Math.round(cost!.supplierTotalMinor / cost!.quantity),
        perUnitExp = Math.round(cost!.expensesMinor / cost!.quantity);
      await d.exec(
        `INSERT INTO lot_cost_versions (id, import_id, lot_id, cost_version_id, currency, supplier_cost_minor, supplier_source_currency, supplier_source_minor, supplier_fx_id, expenses_minor, recoverable_vat_minor, quantity, approved_at)
                    VALUES (?,?,?,?, 'GBP', ?, ?, ?, ?, ?, 0, ?, UTC_TIMESTAMP(6))`,
        [
          randomUUID(),
          importId,
          lot,
          cv!.id,
          perUnitSupplier * received,
          cost!.supplierCurrency,
          Math.round(cost!.supplierSourceTotal / cost!.quantity) * received,
          cost!.supplierFxId,
          perUnitExp * received,
          received,
        ],
      );
      if (ownership === "platform") {
        // Outright purchase: the supplier earns at receipt, at the agreed price.
        const [spa] = await d.rows<{ unit_minor: string; currency: string }>(
          "SELECT unit_minor, currency FROM supplier_price_agreements WHERE id = ?",
          [cost!.supplierPriceId],
        );
        const event = randomUUID();
        await d.exec(
          `INSERT INTO supplier_earning_events (id, artisan_id, allocation_id, lot_id, supplier_price_id, variant_id, currency, ownership, earned_on, quantity, agreed_unit_minor, event_kind, operation_id)
                      VALUES (?,?, NULL, ?,?,?,?, 'platform', CURDATE(), ?, ?, 'purchase-receipt', ?)`,
          [
            event,
            l!.artisan_id,
            lot,
            cost!.supplierPriceId,
            l!.variant_id,
            spa!.currency,
            received,
            Number(spa!.unit_minor),
            op,
          ],
        );
        await d.exec(
          "INSERT INTO ledger_entries (id, artisan_id, earning_event_id, currency, kind, signed_minor, operation_id) VALUES (?,?,?,?, 'earning', ?, ?)",
          [
            randomUUID(),
            l!.artisan_id,
            event,
            spa!.currency,
            Number(spa!.unit_minor) * received,
            op,
          ],
        );
      }
    }
    const [left] = await d.rows<{ open: number }>(
      `SELECT COUNT(*) AS open FROM import_shipment_lines l WHERE l.import_id = ?
       AND l.declared_quantity > COALESCE((SELECT SUM(r.received_quantity + r.missing_quantity) FROM goods_receipt_lines r WHERE r.shipment_line_id = l.id), 0)`,
      [importId],
    );
    await d.exec(
      "UPDATE import_shipments SET status = ?, arrival_at = COALESCE(arrival_at, UTC_TIMESTAMP(6)) WHERE id = ?",
      [Number(left?.open) ? "part-received" : "received", importId],
    );
    await d.exec(
      "UPDATE inbound_shipments s JOIN import_shipment_lines l ON l.shipment_id = s.id SET s.received_at = COALESCE(s.received_at, UTC_TIMESTAMP(6)) WHERE l.import_id = ?",
      [importId],
    );
    // Suppliers whose goods came through Sri Lanka operations hear that their goods reached the UK.
    const [origin] = await d.rows<{ origin: string }>(
      "SELECT origin FROM import_shipments WHERE id = ?",
      [importId],
    );
    if (origin?.origin === "sri-lanka-operations") {
      const { notifyShipmentSuppliers } = await import("./srilanka");
      await notifyShipmentSuppliers(d, importId, "shipment.received-uk");
    }
    await audit(d, user.id, user.organisationId, "stock.receive", "import", importId, "success", {
      receipt,
    });
  });
  invalidateCatalogue();
}

/** Quality inspection: passed units become available for sale; failed units are recorded as damaged. */
export async function inspectLot(
  user: User,
  lotId: string,
  passed: number,
  failed: number,
): Promise<void> {
  requirePermission(user, "warehouse");
  posInt(passed, "Passed", true);
  posInt(failed, "Failed", true);
  if (passed + failed === 0) fail("Enter the inspected quantities.");
  await tx(async (d) => {
    const r = await d.exec(
      "UPDATE lot_balances SET inspection_qty = inspection_qty - ?, available_qty = available_qty + ?, damaged_qty = damaged_qty + ? WHERE lot_id = ? AND inspection_qty >= ?",
      [passed + failed, passed, failed, lotId, passed + failed],
    );
    if (r.affectedRows !== 1) fail("That is more than is waiting for inspection.");
    const op = randomUUID();
    await move(d, lotId, op, 1, passed, "inspection", "available");
    await move(d, lotId, op, 2, failed, "inspection", "damaged");
    await d.exec(
      "UPDATE inventory_lots l JOIN lot_balances b ON b.lot_id = l.id SET l.qc = IF(b.inspection_qty = 0, IF(b.available_qty > 0, 'accepted', 'rejected'), l.qc) WHERE l.id = ?",
      [lotId],
    );
    await audit(d, user.id, user.organisationId, "stock.inspect", "lot", lotId, "success", {
      passed,
      failed,
    });
  });
  invalidateCatalogue();
}

/** Adjusts available stock: damaged, missing, withdrawn by the supplier, or found again (count up). */
export async function adjustStock(
  user: User,
  lotId: string,
  kind: string,
  quantity: number,
  reason: string,
): Promise<void> {
  requirePermission(user, "warehouse");
  posInt(quantity, "Quantity");
  if (!reason.trim()) fail("Give a reason for the adjustment.");
  const target: Record<string, [string, string]> = {
    damaged: ["available", "damaged"],
    missing: ["available", "missing"],
    withdrawn: ["available", "withdrawn"],
    found: ["missing", "available"],
  };
  const [from, to] = target[kind] ?? fail("Unknown adjustment.");
  const col = (s: string) => `${s}_qty`;
  await tx(async (d) => {
    const r = await d.exec(
      `UPDATE lot_balances SET ${col(from!)} = ${col(from!)} - ?, ${col(to!)} = ${col(to!)} + ? WHERE lot_id = ? AND ${col(from!)} >= ?`,
      [quantity, quantity, lotId, quantity],
    );
    if (r.affectedRows !== 1) fail("Not enough stock in that state for this adjustment.");
    await move(d, lotId, randomUUID(), 1, quantity, from!, to!);
    await audit(d, user.id, user.organisationId, "stock.adjust", "lot", lotId, "success", {
      kind,
      quantity,
      reason: reason.slice(0, 300),
    });
  });
  invalidateCatalogue();
}

/** Records a physical count; differences are moved to or from "missing" so balances match the shelf. */
export async function countStock(user: User, lotId: string, counted: number): Promise<void> {
  requirePermission(user, "warehouse");
  posInt(counted, "Counted quantity", true);
  await tx(async (d) => {
    const [b] = await d.rows<{ available_qty: number }>(
      "SELECT available_qty FROM lot_balances WHERE lot_id = ? FOR UPDATE",
      [lotId],
    );
    if (!b) fail("Lot not found.");
    const op = randomUUID();
    await d.exec(
      "INSERT INTO stock_counts (id, lot_id, counted_qty, counted_by, operation_id) VALUES (?,?,?,?,?)",
      [randomUUID(), lotId, counted, user.id, op],
    );
    const diff = counted - Number(b!.available_qty);
    if (diff < 0) {
      await d.exec(
        "UPDATE lot_balances SET available_qty = available_qty - ?, missing_qty = missing_qty + ? WHERE lot_id = ?",
        [-diff, -diff, lotId],
      );
      await move(d, lotId, op, 1, -diff, "available", "missing");
    }
    if (diff > 0) {
      const r = await d.exec(
        "UPDATE lot_balances SET available_qty = available_qty + ?, missing_qty = missing_qty - ? WHERE lot_id = ? AND missing_qty >= ?",
        [diff, diff, lotId, diff],
      );
      if (r.affectedRows !== 1)
        fail(
          "The count is higher than this lot ever held; check the lot or receive the extra stock.",
        );
      await move(d, lotId, op, 1, diff, "missing", "available");
    }
    await audit(d, user.id, user.organisationId, "stock.count", "lot", lotId, "success", {
      counted,
      diff,
    });
  });
  invalidateCatalogue();
}

// ---------------- reads ----------------
export async function operationsOverview(user: User) {
  requirePermission(user, "imports", "warehouse", "costs", "finance");
  const q = db();
  const imports = await q.rows<{
    id: string;
    reference: string;
    tracking_ref: string | null;
    status: string;
    created_at: Date;
    line_count: number;
    suppliers: number;
  }>(
    `SELECT i.id, i.reference, i.tracking_ref, i.status, i.created_at, (SELECT COUNT(*) FROM import_shipment_lines l WHERE l.import_id = i.id) AS line_count,
            (SELECT COUNT(DISTINCT l.artisan_id) FROM import_shipment_lines l WHERE l.import_id = i.id) AS suppliers FROM import_shipments i ORDER BY i.created_at DESC LIMIT 200`,
  );
  const importable = await q.rows<{
    id: string;
    title: string;
    supplier: string;
    unit_minor: string;
    currency: string;
  }>(
    `SELECT p.id, t.title, ap.display_name AS supplier, spa.unit_minor, spa.currency FROM products p JOIN product_translations t ON t.product_id = p.id AND t.locale = 'en'
       JOIN artisan_profiles ap ON ap.organisation_id = p.artisan_id JOIN variants v ON v.product_id = p.id
       JOIN supplier_price_agreements spa ON spa.variant_id = v.id AND (spa.effective_until IS NULL OR spa.effective_until > UTC_TIMESTAMP(6))
      WHERE p.mode = 'verified' AND p.status NOT IN ('rejected','archived') ORDER BY t.title`,
  );
  const lots = await q.rows<{
    id: string;
    barcode: string;
    title: string;
    supplier: string;
    ownership: string;
    qc: string;
    location: string;
    inspection_qty: number;
    available_qty: number;
    reserved_qty: number;
    sold_qty: number;
    damaged_qty: number;
    missing_qty: number;
    withdrawn_qty: number;
    returned_qty: number;
    unit_cost: string | null;
  }>(
    `SELECT l.id, l.barcode, t.title, ap.display_name AS supplier, l.ownership, l.qc, loc.code AS location, b.inspection_qty, b.available_qty, b.reserved_qty, b.sold_qty,
            b.damaged_qty, b.missing_qty, b.withdrawn_qty, b.returned_qty,
            (SELECT ROUND((c.supplier_cost_minor + c.expenses_minor) / c.quantity) FROM lot_cost_versions c WHERE c.lot_id = l.id ORDER BY c.created_at DESC LIMIT 1) AS unit_cost
       FROM inventory_lots l JOIN lot_balances b ON b.lot_id = l.id JOIN variants v ON v.id = l.variant_id JOIN product_translations t ON t.product_id = v.product_id AND t.locale = 'en'
       JOIN artisan_profiles ap ON ap.organisation_id = l.artisan_id JOIN locations loc ON loc.id = l.location_id ORDER BY l.created_at DESC LIMIT 500`,
  );
  const fx = await q.rows<{
    source_currency: string;
    rate: string;
    effective_at: Date;
    source: string;
  }>(
    "SELECT source_currency, rate, effective_at, source FROM fx_rate_snapshots ORDER BY effective_at DESC LIMIT 20",
  );
  const locations = await q.rows<{ id: string; code: string; name: string }>(
    "SELECT id, code, name FROM locations ORDER BY code",
  );
  return {
    imports: imports.map((i) => ({
      ...i,
      created_at: i.created_at.toISOString(),
      lines: Number(i.line_count),
      suppliers: Number(i.suppliers),
    })),
    importable: importable.map((p) => ({ ...p, unit_minor: Number(p.unit_minor) })),
    lots: lots.map((l) => ({
      ...l,
      unit_cost: l.unit_cost === null ? null : Number(l.unit_cost),
      inspection_qty: Number(l.inspection_qty),
      available_qty: Number(l.available_qty),
      reserved_qty: Number(l.reserved_qty),
      sold_qty: Number(l.sold_qty),
      damaged_qty: Number(l.damaged_qty),
      missing_qty: Number(l.missing_qty),
      withdrawn_qty: Number(l.withdrawn_qty),
      returned_qty: Number(l.returned_qty),
    })),
    fx: fx.map((r) => ({
      currency: r.source_currency,
      rate: r.rate,
      effectiveAt: r.effective_at.toISOString(),
      source: r.source,
    })),
    locations,
  };
}

export async function importDetail(user: User, importId: string) {
  requirePermission(user, "imports", "warehouse", "costs", "finance", "ops.shipments");
  const q = db();
  const [imp] = await q.rows<{
    id: string;
    reference: string;
    tracking_ref: string | null;
    status: string;
  }>("SELECT id, reference, tracking_ref, status FROM import_shipments WHERE id = ?", [importId]);
  if (!imp) fail("Shipment not found.");
  const lines = await q.rows<{
    id: string;
    title: string;
    supplier: string;
    declared_quantity: number;
    weight_g: string | null;
    received: string | null;
  }>(
    `SELECT l.id, t.title, ap.display_name AS supplier, l.declared_quantity, l.weight_g,
            (SELECT SUM(r.received_quantity + r.missing_quantity) FROM goods_receipt_lines r WHERE r.shipment_line_id = l.id) AS received
       FROM import_shipment_lines l JOIN variants v ON v.id = l.variant_id JOIN product_translations t ON t.product_id = v.product_id AND t.locale = 'en'
       JOIN artisan_profiles ap ON ap.organisation_id = l.artisan_id WHERE l.import_id = ? ORDER BY l.created_at`,
    [importId],
  );
  const versions = await q.rows<{ id: string; version_no: number; kind: string; status: string }>(
    "SELECT id, version_no, kind, status FROM import_cost_versions WHERE import_id = ? ORDER BY version_no DESC",
    [importId],
  );
  const expenses = await q.rows<{
    cost_version_id: string;
    kind: string;
    source_currency: string;
    source_minor: string;
    converted_minor: string;
    recoverable_minor: string;
    method: string | null;
  }>(
    `SELECT e.cost_version_id, e.kind, e.source_currency, e.source_minor, e.converted_minor, e.recoverable_minor,
            (SELECT a.method FROM expense_allocations a WHERE a.expense_id = e.id LIMIT 1) AS method FROM import_expenses e WHERE e.import_id = ? ORDER BY e.created_at`,
    [importId],
  );
  const costs: Record<string, Awaited<ReturnType<typeof landedCosts>>> = {};
  for (const v of versions) {
    try {
      costs[v.id] = await landedCosts(q, importId, v.id);
    } catch {
      costs[v.id] = [];
    }
  }
  return {
    import: imp!,
    versions: versions.map((v) => ({ ...v, version_no: Number(v.version_no) })),
    costs,
    lines: lines.map((l) => ({
      ...l,
      declared_quantity: Number(l.declared_quantity),
      weight_g: l.weight_g === null ? null : Number(l.weight_g),
      received: Number(l.received ?? 0),
    })),
    expenses: expenses.map((e) => ({
      ...e,
      source_minor: Number(e.source_minor),
      converted_minor: Number(e.converted_minor),
      recoverable_minor: Number(e.recoverable_minor),
    })),
  };
}
