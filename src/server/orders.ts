// Customers, wholesale accounts, stock reservations, orders, fulfilment and returns.
// Online payment is disabled: orders are placed "awaiting payment" and stock is reserved; only an owner
// can record that payment was received outside the platform. Stock can never go negative or be oversold.
import { randomUUID } from "node:crypto";
import { passwordHash } from "../../backend/auth";
import { audit, type User } from "./auth";
import { can, canAny } from "../lib/permissions";
import { CatalogueError, invalidateCatalogue } from "./catalogue";
import { db, tx, type Db } from "./db";
import {
  deliveryFor,
  isGreatBritainPostcode,
  parseTariff,
  tradeMinimum,
  type DeliveryQuote,
  type ParcelItem,
} from "../lib/delivery";

const fail = (m: string): never => {
  throw new CatalogueError(m);
};
const isStaff = (u: User) => canAny(u, ["fulfilment", "customers", "finance"]);
const text = (v: unknown, name: string, max: number, required = true) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) fail(`${name} is required.`);
  if (s.length > max) fail(`${name} is too long.`);
  return s;
};

// ---------------- accounts ----------------
export type TradeApplication = {
  line1: string;
  city: string;
  postcode: string;
  phone: string;
  businessType: string;
  website: string;
  companyNumber: string;
};
export async function registerCustomer(
  kind: "retail" | "wholesale",
  emailInput: string,
  password: string,
  name: string,
  businessName: string,
  business?: TradeApplication,
): Promise<void> {
  const email = String(emailInput ?? "")
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    fail("Enter a valid email address.");
  if (typeof password !== "string" || password.length < 12 || Buffer.byteLength(password) > 256)
    fail("Use a password of at least 12 characters.");
  const display = text(name, "Your name", 180);
  const legal = kind === "wholesale" ? text(businessName, "Business name", 180) : "";
  // A trade application carries the business details staff check before approving it.
  const biz =
    kind === "wholesale"
      ? {
          type: "business",
          name: legal,
          contact: display,
          line1: text(business?.line1, "Business address", 160),
          city: text(business?.city, "Town or city", 100),
          postcode: text(business?.postcode, "Postcode", 12).toUpperCase(),
          country: "GB",
          phone: text(business?.phone, "Phone", 40),
          businessType: text(business?.businessType, "Type of business", 80),
          website: text(business?.website, "Website", 200, false),
          companyNumber: text(business?.companyNumber, "Company or charity number", 40, false),
        }
      : null;
  if (biz && !/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/.test(biz.postcode))
    fail("Enter a valid UK postcode for the business.");
  const hash = await passwordHash(password);
  await tx(async (d) => {
    const [taken] = await d.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM accounts WHERE email = ?",
      [email],
    );
    if (Number(taken?.n))
      fail("We could not create that account. If you already registered, please sign in.");
    const org = randomUUID(),
      account = randomUUID();
    await d.exec(
      "INSERT INTO organisations (id, kind, name, status, mode) VALUES (?,?,?,?, 'verified')",
      [
        org,
        kind === "wholesale" ? "trade" : "customer",
        legal || display,
        kind === "wholesale" ? "pending" : "approved",
      ],
    );
    await d.exec(
      "INSERT INTO accounts (id, email, password_hash, status) VALUES (?,?,?, 'active')",
      [account, email, hash],
    );
    await d.exec(
      "INSERT INTO memberships (account_id, organisation_id, role_code, status) VALUES (?,?,?, 'active')",
      [account, org, kind],
    );
    if (kind === "wholesale") {
      await d.exec(
        "INSERT INTO wholesale_profiles (organisation_id, legal_name, approval_status) VALUES (?,?, 'pending')",
        [org, legal],
      );
      await d.exec("INSERT INTO addresses (id, organisation_id, address_json) VALUES (?,?,?)", [
        randomUUID(),
        org,
        JSON.stringify(biz),
      ]);
    } else
      await d.exec("INSERT INTO customer_profiles (organisation_id, display_name) VALUES (?,?)", [
        org,
        display,
      ]);
    await audit(d, account, org, `${kind}.register`, "organisation", org, "success");
  });
}

export async function saveAddress(user: User, address: Record<string, string>): Promise<string> {
  if (!["retail", "wholesale"].includes(user.role)) fail("Please sign in with a customer account.");
  const a = {
    name: text(address["name"], "Name", 120),
    line1: text(address["line1"], "Address line 1", 160),
    line2: text(address["line2"], "Address line 2", 160, false),
    city: text(address["city"], "Town or city", 100),
    postcode: text(address["postcode"], "Postcode", 12).toUpperCase(),
    country: "GB",
    phone: text(address["phone"], "Phone", 40, false),
  };
  if (!/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/.test(a.postcode)) fail("Enter a valid UK postcode.");
  if (!isGreatBritainPostcode(a.postcode))
    fail("We currently deliver to England, Scotland and Wales only.");
  const id = randomUUID();
  await db().exec("INSERT INTO addresses (id, organisation_id, address_json) VALUES (?,?,?)", [
    id,
    user.organisationId,
    JSON.stringify(a),
  ]);
  return id;
}

// ---------------- pricing a basket ----------------
export type BasketLine = { slug: string; quantity: number };
type Quoted = {
  slug: string;
  variantId: string;
  title: string;
  quantity: number;
  unitMinor: number;
  available: number;
  ok: boolean;
  problem: string | null;
};

async function channelFor(d: Db, user: User | null): Promise<"retail" | "wholesale"> {
  if (user?.role !== "wholesale") return "retail";
  const [w] = await d.rows<{ approval_status: string }>(
    "SELECT approval_status FROM wholesale_profiles WHERE organisation_id = ?",
    [user.organisationId],
  );
  return w?.approval_status === "approved" ? "wholesale" : "retail";
}

/** Server-side price and stock check: the browser's basket is never trusted for prices or availability. */
export type Quote = {
  channel: "retail" | "wholesale";
  lines: Quoted[];
  goodsMinor: number;
  delivery: DeliveryQuote;
  /** Present for trade orders only. */
  minimum: { requiredMinor: number; countedMinor: number; met: boolean; basis: string } | null;
  /** Goods plus delivery: everything the customer pays. No VAT is charged while not VAT registered. */
  totalMinor: number;
  /** One reason the order cannot be placed yet, or null. */
  blocker: string | null;
};

export async function quote(d: Db, user: User | null, lines: BasketLine[]): Promise<Quote> {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 50)
    fail("Your basket is empty.");
  const channel = await channelFor(d, user);
  const out: Quoted[] = [];
  const parcel: ParcelItem[] = [];
  for (const l of lines) {
    const qty = Number(l.quantity);
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 999)
      fail("Check the quantities in your basket.");
    const [p] = await d.rows<{
      variant_id: string;
      title: string;
      mode: string;
      status: string;
      supplier_status: string;
      unit: string | null;
      min_qty: number | null;
      available: string | null;
      weight_g: number | null;
      length_mm: number | null;
      width_mm: number | null;
      height_mm: number | null;
    }>(
      `SELECT v.id AS variant_id, t.title, p.mode, p.status, o.status AS supplier_status, v.weight_g, v.length_mm, v.width_mm, v.height_mm,
              (SELECT pr.amount_minor FROM prices pr JOIN price_lists pl ON pl.id = pr.price_list_id AND pl.channel = ?
                WHERE pr.variant_id = v.id AND pr.status = 'approved' AND pr.valid_from <= UTC_TIMESTAMP(6) AND (pr.valid_until IS NULL OR pr.valid_until > UTC_TIMESTAMP(6))
                ORDER BY pr.min_quantity DESC LIMIT 1) AS unit,
              (SELECT pr.min_quantity FROM prices pr JOIN price_lists pl ON pl.id = pr.price_list_id AND pl.channel = ?
                WHERE pr.variant_id = v.id AND pr.status = 'approved' AND (pr.valid_until IS NULL OR pr.valid_until > UTC_TIMESTAMP(6)) ORDER BY pr.valid_from DESC LIMIT 1) AS min_qty,
              (SELECT SUM(b.available_qty) FROM inventory_lots l JOIN lot_balances b ON b.lot_id = l.id WHERE l.variant_id = v.id AND l.qc = 'accepted') AS available
         FROM products p JOIN variants v ON v.product_id = p.id JOIN product_translations t ON t.product_id = p.id AND t.locale = 'en'
         JOIN organisations o ON o.id = p.artisan_id WHERE p.slug = ? ORDER BY v.created_at LIMIT 1`,
      [channel, channel, String(l.slug ?? "")],
    );
    if (!p) {
      out.push({
        slug: l.slug,
        variantId: "",
        title: l.slug,
        quantity: qty,
        unitMinor: 0,
        available: 0,
        ok: false,
        problem: "No longer available",
      });
      continue;
    }
    const available = Number(p.available ?? 0);
    const problem =
      p.mode !== "verified"
        ? "Showcase example — not for sale"
        : p.status !== "published" || p.supplier_status !== "approved"
          ? "No longer available"
          : p.unit === null
            ? channel === "wholesale"
              ? "No trade price yet — contact us"
              : "No longer available"
            : available < qty
              ? available
                ? `Only ${available} available`
                : "Out of stock"
              : channel === "wholesale" && p.min_qty && qty < Number(p.min_qty)
                ? `Minimum trade order is ${p.min_qty}`
                : null;
    out.push({
      slug: l.slug,
      variantId: p.variant_id,
      title: p.title,
      quantity: qty,
      unitMinor: Number(p.unit ?? 0),
      available,
      ok: !problem,
      problem,
    });
    if (!problem)
      parcel.push({
        quantity: qty,
        weightG: p.weight_g === null ? null : Number(p.weight_g),
        lengthMm: p.length_mm === null ? null : Number(p.length_mm),
        widthMm: p.width_mm === null ? null : Number(p.width_mm),
        heightMm: p.height_mm === null ? null : Number(p.height_mm),
      });
  }
  const { getSettings } = await import("./settings");
  const settings = await getSettings();
  const goodsMinor = out.filter((x) => x.ok).reduce((s, x) => s + x.unitMinor * x.quantity, 0);
  let tariff: ReturnType<typeof parseTariff>;
  try {
    tariff = parseTariff(settings["delivery.tariff"]);
  } catch {
    tariff = [];
  }
  // Nothing purchasable in the basket: no parcel, so no delivery charge.
  const delivery: DeliveryQuote = parcel.length
    ? deliveryFor(tariff, parcel)
    : { ok: false, problem: "Add pieces that are in stock to see the delivery charge." };
  const deliveryMinor = delivery.ok ? delivery.priceMinor : 0;
  const rule = {
    minimumMinor: Number(settings["wholesale.minimumMinor"]) || 0,
    includesDelivery: settings["wholesale.minimumIncludesDelivery"] === "true",
    includesVat: settings["wholesale.minimumIncludesVat"] === "true",
  };
  const minimum =
    channel === "wholesale"
      ? {
          // No VAT is charged while House of Serendip is not VAT registered, so VAT adds nothing yet.
          ...tradeMinimum(rule, goodsMinor, deliveryMinor, 0),
          basis: `goods${rule.includesDelivery ? " + delivery" : ""}${rule.includesVat ? " + VAT" : ""}`,
        }
      : null;
  const badLine = out.find((l) => !l.ok);
  const blocker = badLine
    ? `${badLine.title}: ${badLine.problem}`
    : !delivery.ok
      ? delivery.problem
      : minimum && !minimum.met
        ? `The minimum trade order is £${(minimum.requiredMinor / 100).toFixed(2)} (${minimum.basis}). Add £${((minimum.requiredMinor - minimum.countedMinor) / 100).toFixed(2)} more.`
        : null;
  return {
    channel,
    lines: out,
    goodsMinor,
    delivery,
    minimum,
    totalMinor: goodsMinor + deliveryMinor,
    blocker,
  };
}
export const quoteBasket = (user: User | null, lines: BasketLine[]) => quote(db(), user, lines);

// ---------------- placing an order ----------------
async function event(d: Db, orderId: string, status: string, actor: string | null, note?: string) {
  await d.exec(
    "INSERT INTO order_events (id, order_id, status, note, actor_id) VALUES (?,?,?,?,?)",
    [randomUUID(), orderId, status, note?.slice(0, 500) ?? null, actor],
  );
}

export async function placeOrder(
  user: User,
  lines: BasketLine[],
  addressId: string,
): Promise<string> {
  if (!["retail", "wholesale"].includes(user.role))
    fail("Please sign in with a customer account to order.");
  const { getSettings } = await import("./settings");
  const { requireVerifiedEmail } = await import("./email");
  const hours = Number((await getSettings())["orders.reservationHours"]) || 72;
  return tx(async (d) => {
    await requireVerifiedEmail(d, user.id);
    const [addr] = await d.rows<{ address_json: unknown }>(
      "SELECT address_json FROM addresses WHERE id = ? AND organisation_id = ?",
      [addressId, user.organisationId],
    );
    if (!addr) fail("Choose a delivery address.");
    const address = (
      typeof addr!.address_json === "string" ? JSON.parse(addr!.address_json) : addr!.address_json
    ) as { postcode?: string };
    if (!isGreatBritainPostcode(String(address.postcode ?? "")))
      fail("We currently deliver to England, Scotland and Wales only.");
    // Prices, delivery and the trade minimum are all recalculated here: the browser is never trusted.
    const q = await quote(d, user, lines);
    if (user.role === "wholesale" && q.channel !== "wholesale")
      fail("Your trade account is awaiting approval. We will email you once it has been reviewed.");
    if (q.blocker) fail(q.blocker);
    const shippingMinor = q.delivery.ok
      ? q.delivery.priceMinor
      : fail("Delivery could not be calculated.");
    const orderId = randomUUID(),
      basketId = randomUUID(),
      op = randomUUID();
    await d.exec(
      "INSERT INTO baskets (id, buyer_id, currency, status) VALUES (?,?, 'GBP', 'ordered')",
      [basketId, user.organisationId],
    );
    await d.exec(
      `INSERT INTO orders (id, buyer_id, channel, currency, mode, status, address_snapshot, tax_snapshot, shipping_minor, operation_id, expires_at)
                  VALUES (?,?,?, 'GBP', 'verified', 'awaiting-payment', ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ${hours} HOUR))`,
      [
        orderId,
        user.organisationId,
        q.channel,
        typeof addr!.address_json === "string"
          ? addr!.address_json
          : JSON.stringify(addr!.address_json),
        JSON.stringify({
          vatRegistered: false,
          note: "Prices include no VAT: House of Serendip is not VAT registered.",
          delivery: q.delivery.ok ? { band: q.delivery.band, weightG: q.delivery.weightG } : null,
          tradeMinimum: q.minimum,
        }),
        shippingMinor,
        op,
      ],
    );
    let seq = 0;
    for (const l of q.lines) {
      await d.exec(
        "INSERT INTO basket_lines (id, basket_id, variant_id, quantity) VALUES (?,?,?,?)",
        [randomUUID(), basketId, l.variantId, l.quantity],
      );
      await d.exec(
        "INSERT INTO order_lines (id, order_id, currency, variant_id, quantity, item_snapshot, unit_minor, discount_minor, tax_minor) VALUES (?,?, 'GBP', ?,?,?,?, 0, 0)",
        [
          randomUUID(),
          orderId,
          l.variantId,
          l.quantity,
          JSON.stringify({ title: l.title, slug: l.slug }),
          l.unitMinor,
        ],
      );
      // Reserve oldest accepted stock first; each lot row is locked, so two orders can never take the same units.
      let need = l.quantity;
      const lots = await d.rows<{ lot_id: string; available_qty: number }>(
        `SELECT b.lot_id, b.available_qty FROM inventory_lots lt JOIN lot_balances b ON b.lot_id = lt.id
          WHERE lt.variant_id = ? AND lt.qc = 'accepted' AND b.available_qty > 0 ORDER BY lt.created_at FOR UPDATE`,
        [l.variantId],
      );
      for (const lot of lots) {
        if (need === 0) break;
        const take = Math.min(need, Number(lot.available_qty));
        const r = await d.exec(
          "UPDATE lot_balances SET available_qty = available_qty - ?, reserved_qty = reserved_qty + ? WHERE lot_id = ? AND available_qty >= ?",
          [take, take, lot.lot_id, take],
        );
        if (r.affectedRows !== 1) fail("Stock changed while you were ordering. Please try again.");
        await d.exec(
          `INSERT INTO reservations (id, basket_id, lot_id, quantity, expires_at, status, operation_id) VALUES (?,?,?,?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ${hours} HOUR), 'held', ?)`,
          [randomUUID(), basketId, lot.lot_id, take, op],
        );
        await d.exec(
          "INSERT INTO inventory_movements (id, lot_id, operation_id, sequence_no, quantity, from_state, to_state) VALUES (?,?,?,?,?, 'available', 'reserved')",
          [randomUUID(), lot.lot_id, op, ++seq, take],
        );
        need -= take;
      }
      if (need > 0) fail(`${l.title}: not enough stock.`);
    }
    await d.exec(
      "UPDATE orders SET tax_snapshot = JSON_SET(tax_snapshot, '$.basketId', ?) WHERE id = ?",
      [basketId, orderId],
    );
    await event(
      d,
      orderId,
      "awaiting-payment",
      user.id,
      "Order placed. Online payment is not available yet; we will contact you.",
    );
    await audit(d, user.id, user.organisationId, "order.place", "order", orderId, "success");
    invalidateCatalogue();
    return orderId;
  });
}

// ---------------- reads ----------------
export async function myAccount(user: User) {
  if (!["retail", "wholesale"].includes(user.role)) fail("Please sign in with a customer account.");
  const q = db();
  const orders = await q.rows<{
    id: string;
    status: string;
    channel: string;
    created_at: Date;
    total: string;
    tracking: string | null;
  }>(
    `SELECT o.id, o.status, o.channel, o.created_at, (SELECT SUM(l.unit_minor * l.quantity) FROM order_lines l WHERE l.order_id = o.id) + o.shipping_minor AS total,
            (SELECT f.tracking_ref FROM fulfilments f WHERE f.order_id = o.id ORDER BY f.created_at DESC LIMIT 1) AS tracking
       FROM orders o WHERE o.buyer_id = ? ORDER BY o.created_at DESC LIMIT 100`,
    [user.organisationId],
  );
  const addresses = await q.rows<{ id: string; address_json: unknown }>(
    "SELECT id, address_json FROM addresses WHERE organisation_id = ? ORDER BY created_at DESC",
    [user.organisationId],
  );
  const [trade] = await q.rows<{ approval_status: string; legal_name: string }>(
    "SELECT approval_status, legal_name FROM wholesale_profiles WHERE organisation_id = ?",
    [user.organisationId],
  );
  return {
    role: user.role,
    email: user.email,
    trade: trade ?? null,
    orders: orders.map((o) => ({
      id: o.id,
      status: o.status,
      channel: o.channel,
      createdAt: o.created_at.toISOString(),
      totalMinor: Number(o.total ?? 0),
      tracking: o.tracking,
    })),
    addresses: addresses.map((a) => {
      const v = (
        typeof a.address_json === "string" ? JSON.parse(a.address_json) : a.address_json
      ) as Record<string, unknown>;
      const t = (k: string) => (typeof v?.[k] === "string" ? (v[k] as string) : "");
      return {
        id: a.id,
        name: t("name"),
        line1: t("line1"),
        line2: t("line2"),
        city: t("city"),
        postcode: t("postcode"),
      };
    }),
  };
}

export async function adminOrders(user: User) {
  if (!isStaff(user)) fail("You do not have permission to do that.");
  const rows = await db().rows<{
    id: string;
    status: string;
    channel: string;
    created_at: Date;
    buyer: string;
    total: string;
    items: string;
  }>(
    `SELECT o.id, o.status, o.channel, o.created_at, b.name AS buyer, (SELECT SUM(l.unit_minor * l.quantity) FROM order_lines l WHERE l.order_id = o.id) AS total,
            (SELECT GROUP_CONCAT(CONCAT(l.quantity, ' × ', JSON_UNQUOTE(JSON_EXTRACT(l.item_snapshot, '$.title'))) SEPARATOR ', ') FROM order_lines l WHERE l.order_id = o.id) AS items
       FROM orders o JOIN organisations b ON b.id = o.buyer_id WHERE o.mode = 'verified' ORDER BY o.created_at DESC LIMIT 300`,
  );
  const tradeRows = await db().rows<{
    id: string;
    legal_name: string;
    approval_status: string;
    email: string;
    email_verified: number;
    created_at: Date;
    details: unknown;
  }>(
    `SELECT w.organisation_id AS id, w.legal_name, w.approval_status, a.email, a.email_verified_at IS NOT NULL AS email_verified, w.created_at,
            (SELECT ad.address_json FROM addresses ad WHERE ad.organisation_id = w.organisation_id
              AND JSON_UNQUOTE(JSON_EXTRACT(ad.address_json, '$.type')) = 'business' ORDER BY ad.created_at LIMIT 1) AS details
       FROM wholesale_profiles w JOIN memberships m ON m.organisation_id = w.organisation_id
       JOIN accounts a ON a.id = m.account_id
      ORDER BY w.approval_status = 'pending' DESC, w.created_at DESC`,
  );
  const trade = tradeRows.map((t) => {
    const v = (typeof t.details === "string" ? JSON.parse(t.details) : t.details) as Record<
      string,
      string
    > | null;
    return {
      id: t.id,
      legal_name: t.legal_name,
      approval_status: t.approval_status,
      email: t.email,
      emailVerified: !!Number(t.email_verified),
      appliedAt: new Date(t.created_at).toISOString().slice(0, 10),
      details: v
        ? {
            contact: v["contact"] ?? "",
            address: [v["line1"], v["city"], v["postcode"]].filter(Boolean).join(", "),
            phone: v["phone"] ?? "",
            businessType: v["businessType"] ?? "",
            website: v["website"] ?? "",
            companyNumber: v["companyNumber"] ?? "",
          }
        : null,
    };
  });
  return {
    orders: rows.map((r) => ({
      ...r,
      created_at: r.created_at.toISOString(),
      total: Number(r.total ?? 0),
    })),
    trade,
  };
}

// ---------------- order management ----------------
const FLOW: Record<string, string[]> = {
  "awaiting-payment": ["paid", "cancelled"],
  paid: ["picking", "cancelled"],
  picking: ["packed", "cancelled"],
  packed: ["dispatched", "cancelled"],
  dispatched: ["delivered"],
  delivered: [],
  cancelled: [],
  expired: [],
};

/**
 * Releases stock held by unpaid orders whose reservation period has ended. Paid orders are never
 * touched: only orders still "awaiting-payment" are expired. Returns the ids that were expired.
 */
export async function expireUnpaidOrders(limit = 50): Promise<string[]> {
  const due = await db().rows<{ id: string }>(
    "SELECT id FROM orders WHERE mode = 'verified' AND status = 'awaiting-payment' AND expires_at IS NOT NULL AND expires_at <= UTC_TIMESTAMP(6) ORDER BY expires_at LIMIT ?",
    [limit],
  );
  const expired: string[] = [];
  for (const { id } of due) {
    const done = await tx(async (d) => {
      const [o] = await d.rows<{ status: string; tax_snapshot: unknown }>(
        "SELECT status, tax_snapshot FROM orders WHERE id = ? AND status = 'awaiting-payment' AND expires_at <= UTC_TIMESTAMP(6) FOR UPDATE",
        [id],
      );
      if (!o) return false;
      const snap = (
        typeof o.tax_snapshot === "string" ? JSON.parse(o.tax_snapshot) : o.tax_snapshot
      ) as { basketId?: string };
      await releaseReservations(d, snap.basketId ?? "", randomUUID());
      await d.exec(
        "UPDATE orders SET status = 'expired', updated_at = UTC_TIMESTAMP(6) WHERE id = ?",
        [id],
      );
      await event(
        d,
        id,
        "expired",
        null,
        "Reservation period ended without payment; stock released.",
      );
      await audit(d, null, null, "order.expired", "order", id, "success");
      return true;
    });
    if (done) expired.push(id);
  }
  if (expired.length) invalidateCatalogue();
  return expired;
}

export async function setOrderStatus(
  user: User,
  orderId: string,
  next: string,
  tracking: string,
  note: string,
): Promise<void> {
  if (!can(user, "fulfilment")) fail("You do not have permission to do that.");
  if (next === "paid" && user.role !== "owner")
    fail("Only the owner can record that payment was received.");
  await tx(async (d) => {
    const [o] = await d.rows<{ status: string; tax_snapshot: unknown }>(
      "SELECT status, tax_snapshot FROM orders WHERE id = ? AND mode = 'verified' FOR UPDATE",
      [orderId],
    );
    if (!o) fail("Order not found.");
    if (!(FLOW[o!.status] ?? []).includes(next))
      fail(`An order that is ${o!.status} cannot become ${next}.`);
    const snap = (
      typeof o!.tax_snapshot === "string" ? JSON.parse(o!.tax_snapshot) : o!.tax_snapshot
    ) as { basketId?: string };
    const op = randomUUID();
    if (next === "cancelled") await releaseReservations(d, snap.basketId ?? "", op);
    if (next === "dispatched") {
      await d.exec(
        "INSERT INTO fulfilments (id, order_id, status, tracking_ref) VALUES (?,?, 'dispatched', ?)",
        [randomUUID(), orderId, tracking.slice(0, 180) || null],
      );
      await consumeReservations(d, orderId, snap.basketId ?? "", op);
    }
    if (next === "delivered")
      await d.exec("UPDATE fulfilments SET status = 'delivered' WHERE order_id = ?", [orderId]);
    await d.exec("UPDATE orders SET status = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?", [
      next,
      orderId,
    ]);
    await event(
      d,
      orderId,
      next,
      user.id,
      next === "paid"
        ? `Payment recorded outside the platform. ${note}`
        : note || (tracking ? `Tracking ${tracking}` : undefined),
    );
    await audit(d, user.id, user.organisationId, `order.${next}`, "order", orderId, "success");
  });
  invalidateCatalogue();
}

async function releaseReservations(d: Db, basketId: string, op: string) {
  const held = await d.rows<{ id: string; lot_id: string; quantity: number }>(
    "SELECT id, lot_id, quantity FROM reservations WHERE basket_id = ? AND status = 'held' FOR UPDATE",
    [basketId],
  );
  let seq = 0;
  for (const r of held) {
    await d.exec(
      "UPDATE lot_balances SET reserved_qty = reserved_qty - ?, available_qty = available_qty + ? WHERE lot_id = ? AND reserved_qty >= ?",
      [r.quantity, r.quantity, r.lot_id, r.quantity],
    );
    await d.exec("UPDATE reservations SET status = 'released' WHERE id = ?", [r.id]);
    await d.exec(
      "INSERT INTO inventory_movements (id, lot_id, operation_id, sequence_no, quantity, from_state, to_state) VALUES (?,?,?,?,?, 'reserved', 'available')",
      [randomUUID(), r.lot_id, op, ++seq, r.quantity],
    );
  }
}

/** Dispatch turns reserved units into sales: allocations, cost snapshots, and supplier earnings for consigned stock. */
async function consumeReservations(d: Db, orderId: string, basketId: string, op: string) {
  const held = await d.rows<{
    id: string;
    lot_id: string;
    quantity: number;
    variant_id: string;
    artisan_id: string;
    supplier_price_id: string;
    ownership: string;
  }>(
    `SELECT r.id, r.lot_id, r.quantity, l.variant_id, l.artisan_id, l.supplier_price_id, l.ownership FROM reservations r JOIN inventory_lots l ON l.id = r.lot_id
      WHERE r.basket_id = ? AND r.status = 'held' FOR UPDATE`,
    [basketId],
  );
  if (!held.length) fail("No reserved stock found for this order.");
  let seq = 0;
  for (const r of held) {
    const [line] = await d.rows<{ id: string; unit_minor: string }>(
      "SELECT id, unit_minor FROM order_lines WHERE order_id = ? AND variant_id = ?",
      [orderId, r.variant_id],
    );
    const [spa] = await d.rows<{ unit_minor: string; currency: string }>(
      "SELECT unit_minor, currency FROM supplier_price_agreements WHERE id = ?",
      [r.supplier_price_id],
    );
    const [cost] = await d.rows<{ id: string; unit: string }>(
      "SELECT id, ROUND((supplier_cost_minor + expenses_minor) / quantity) AS unit FROM lot_cost_versions WHERE lot_id = ? ORDER BY created_at DESC LIMIT 1",
      [r.lot_id],
    );
    const upd = await d.exec(
      "UPDATE lot_balances SET reserved_qty = reserved_qty - ?, sold_qty = sold_qty + ? WHERE lot_id = ? AND reserved_qty >= ?",
      [r.quantity, r.quantity, r.lot_id, r.quantity],
    );
    if (upd.affectedRows !== 1) fail("Reserved stock is inconsistent; dispatch stopped.");
    await d.exec("UPDATE reservations SET status = 'consumed' WHERE id = ?", [r.id]);
    await d.exec(
      "INSERT INTO inventory_movements (id, lot_id, operation_id, sequence_no, quantity, from_state, to_state) VALUES (?,?,?,?,?, 'reserved', 'sold')",
      [randomUUID(), r.lot_id, op, ++seq, r.quantity],
    );
    const allocation = randomUUID();
    await d.exec(
      `INSERT INTO sale_allocations (id, order_line_id, variant_id, lot_id, artisan_id, supplier_price_id, ownership, currency, sale_currency, quantity)
                  VALUES (?,?,?,?,?,?,?,?, 'GBP', ?)`,
      [
        allocation,
        line!.id,
        r.variant_id,
        r.lot_id,
        r.artisan_id,
        r.supplier_price_id,
        r.ownership,
        spa!.currency,
        r.quantity,
      ],
    );
    if (cost)
      await d.exec(
        `INSERT INTO sale_commercial_snapshots (allocation_id, lot_id, lot_cost_id, cost_currency, sale_currency, gross_minor, discount_minor, tax_minor, cost_minor)
                  VALUES (?,?,?, 'GBP', 'GBP', ?, 0, 0, ?)`,
        [
          allocation,
          r.lot_id,
          cost.id,
          Number(line!.unit_minor) * r.quantity,
          Number(cost.unit) * r.quantity,
        ],
      );
    if (r.ownership === "supplier") {
      const ev = randomUUID();
      await d.exec(
        `INSERT INTO supplier_earning_events (id, artisan_id, allocation_id, lot_id, supplier_price_id, variant_id, currency, ownership, earned_on, quantity, agreed_unit_minor, event_kind, operation_id)
                    VALUES (?,?,?,?,?,?,?, 'supplier', CURDATE(), ?, ?, 'consignment-sale', ?)`,
        [
          ev,
          r.artisan_id,
          allocation,
          r.lot_id,
          r.supplier_price_id,
          r.variant_id,
          spa!.currency,
          r.quantity,
          Number(spa!.unit_minor),
          op,
        ],
      );
      await d.exec(
        "INSERT INTO ledger_entries (id, artisan_id, earning_event_id, currency, kind, signed_minor, operation_id) VALUES (?,?,?,?, 'earning', ?, ?)",
        [randomUUID(), r.artisan_id, ev, spa!.currency, Number(spa!.unit_minor) * r.quantity, op],
      );
    }
  }
}

/** Records a customer return; restocked units go back on sale and the supplier's earning for consigned units is reversed. */
export async function recordReturn(
  user: User,
  orderId: string,
  slug: string,
  quantity: number,
  restock: boolean,
): Promise<void> {
  if (!canAny(user, ["fulfilment", "customers"])) fail("You do not have permission to do that.");
  if (!Number.isSafeInteger(quantity) || quantity < 1) fail("Enter the returned quantity.");
  await tx(async (d) => {
    const [line] = await d.rows<{ id: string; quantity: number; returned: string | null }>(
      `SELECT l.id, l.quantity, (SELECT SUM(r.quantity) FROM returns r WHERE r.order_line_id = l.id) AS returned FROM order_lines l
        WHERE l.order_id = ? AND JSON_UNQUOTE(JSON_EXTRACT(l.item_snapshot, '$.slug')) = ? FOR UPDATE`,
      [orderId, slug],
    );
    if (!line) fail("Order line not found.");
    if (Number(line!.returned ?? 0) + quantity > Number(line!.quantity))
      fail("That is more than was sold on this order.");
    const op = randomUUID(),
      returnId = randomUUID();
    await d.exec(
      "INSERT INTO returns (id, order_line_id, quantity, status, operation_id) VALUES (?,?,?, ?, ?)",
      [returnId, line!.id, quantity, restock ? "restocked" : "received-damaged", op],
    );
    let need = quantity,
      seq = 0;
    const allocs = await d.rows<{
      lot_id: string;
      quantity: number;
      artisan_id: string;
      event_id: string | null;
      currency: string;
      unit: string | null;
    }>(
      `SELECT a.lot_id, a.quantity, a.artisan_id, e.id AS event_id, e.currency, e.agreed_unit_minor AS unit FROM sale_allocations a
         LEFT JOIN supplier_earning_events e ON e.allocation_id = a.id WHERE a.order_line_id = ?`,
      [line!.id],
    );
    for (const a of allocs) {
      if (!need) break;
      const take = Math.min(need, Number(a.quantity));
      const to = restock ? "available" : "damaged";
      const r = await d.exec(
        `UPDATE lot_balances SET sold_qty = sold_qty - ?, returned_qty = returned_qty + ?, ${to}_qty = ${to}_qty + ? WHERE lot_id = ? AND sold_qty >= ?`,
        [take, take, take, a.lot_id, take],
      );
      if (r.affectedRows !== 1) fail("Sold stock is inconsistent; return stopped.");
      await d.exec(
        "INSERT INTO inventory_movements (id, lot_id, operation_id, sequence_no, quantity, from_state, to_state) VALUES (?,?,?,?,?, 'sold', ?)",
        [randomUUID(), a.lot_id, op, ++seq, take, restock ? "available" : "damaged"],
      );
      if (a.event_id && a.unit !== null) {
        await d.exec(
          "INSERT INTO ledger_entries (id, artisan_id, earning_event_id, currency, kind, signed_minor, operation_id) VALUES (?,?,?,?, 'deduction', ?, ?)",
          [randomUUID(), a.artisan_id, a.event_id, a.currency, -Number(a.unit) * take, op],
        );
      }
      need -= take;
    }
    await event(
      d,
      orderId,
      "return",
      user.id,
      `${quantity} × ${slug} returned${restock ? " and restocked" : " (not resaleable)"}`,
    );
    await audit(d, user.id, user.organisationId, "order.return", "order", orderId, "success", {
      slug,
      quantity,
      restock,
    });
  });
  invalidateCatalogue();
}

export async function decideTradeAccount(
  user: User,
  tradeId: string,
  approve: boolean,
): Promise<void> {
  if (!can(user, "customers")) fail("You do not have permission to do that.");
  await tx(async (d) => {
    const r = await d.exec(
      "UPDATE wholesale_profiles SET approval_status = ? WHERE organisation_id = ?",
      [approve ? "approved" : "rejected", tradeId],
    );
    if (r.affectedRows !== 1) fail("Trade account not found.");
    await d.exec("UPDATE organisations SET status = ? WHERE id = ? AND kind = 'trade'", [
      approve ? "approved" : "pending",
      tradeId,
    ]);
    if (approve) {
      const [pl] = await d.rows<{ id: string }>(
        "SELECT id FROM price_lists WHERE channel = 'wholesale' AND currency = 'GBP' LIMIT 1",
      );
      if (pl)
        await d.exec(
          "INSERT IGNORE INTO trade_price_access (trade_id, price_list_id) VALUES (?,?)",
          [tradeId, pl.id],
        );
    }
    await audit(
      d,
      user.id,
      user.organisationId,
      approve ? "trade.approve" : "trade.reject",
      "organisation",
      tradeId,
      "success",
    );
  });
}
