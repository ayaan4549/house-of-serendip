// Business events → emails. Each function looks up what it needs and never throws, so a mail
// problem can never undo an order, approval or settlement (every attempt is in email history).
import { db } from "./db";
import { notifyAdmin, sendEmail, sendVerification } from "./email";
import { getSettings } from "./settings";

const gbp = (minor: number, cur = "GBP") =>
  `${cur === "GBP" ? "£" : cur + " "}${(minor / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 })}`;
const ref = (id: string) => id.slice(0, 8).toUpperCase();
const safe = async (label: string, work: () => Promise<void>) => {
  try {
    await work();
  } catch (e) {
    console.error(`[hos] notification ${label} failed:`, (e as Error).message);
  }
};

/** Accounts (with their email) that belong to an organisation. */
async function orgContacts(orgId: string) {
  return db().rows<{ id: string; email: string; org: string }>(
    `SELECT a.id, a.email, o.name AS org FROM memberships m JOIN accounts a ON a.id = m.account_id
       JOIN organisations o ON o.id = m.organisation_id
      WHERE m.organisation_id = ? AND m.status = 'active' AND a.status = 'active' AND a.email IS NOT NULL`,
    [orgId],
  );
}

export const accountCreated = (
  email: string,
  kind: "customer" | "trade" | "supplier",
  business = "",
) =>
  safe("account", async () => {
    const [a] = await db().rows<{ id: string; org: string | null }>(
      `SELECT a.id, (SELECT o.name FROM memberships m JOIN organisations o ON o.id = m.organisation_id WHERE m.account_id = a.id LIMIT 1) AS org
         FROM accounts a WHERE a.email = ?`,
      [email.trim().toLowerCase()],
    );
    if (!a) return;
    await sendVerification(a.id);
    if (kind === "supplier") {
      await sendEmail(
        "supplier.registered",
        email,
        { name: a.org ?? "there" },
        { type: "account", id: a.id },
      );
    }
    if (kind === "trade")
      await notifyAdmin("admin.tradeApplication", { business: business || (a.org ?? ""), email });
  });

export const supplierApplicationSubmitted = (orgName: string, orgId: string) =>
  safe("application", () =>
    notifyAdmin(
      "admin.supplierApplication",
      { subject: `Supplier application from ${orgName}`, name: orgName },
      { type: "organisation", id: orgId },
    ),
  );

export const productSubmitted = (orgName: string, title: string) =>
  safe("submission", () =>
    notifyAdmin("admin.supplierApplication", { subject: `New product “${title}”`, name: orgName }),
  );

const DECISION_WORDS: Record<string, string> = {
  approve: "approved",
  "request-info": "more information needed",
  reject: "not approved",
  suspend: "suspended",
  reinstate: "reinstated",
};

export const supplierDecided = (orgId: string, decision: string, reason: string) =>
  safe("supplier-decision", async () => {
    for (const c of await orgContacts(orgId))
      await sendEmail(
        "supplier.decision",
        c.email,
        { name: c.org, decision: DECISION_WORDS[decision] ?? decision, reason },
        { type: "organisation", id: orgId },
      );
  });

export const submissionDecided = (submissionId: string, decision: string, reason: string) =>
  safe("product-decision", async () => {
    const [s] = await db().rows<{
      artisan_id: string;
      title: string | null;
      unit_minor: number | null;
      currency: string | null;
    }>(
      `SELECT s.artisan_id, t.title,
              (SELECT spa.unit_minor FROM supplier_price_agreements spa WHERE spa.variant_id = s.variant_id AND spa.effective_until IS NULL ORDER BY spa.effective_from DESC LIMIT 1) AS unit_minor,
              (SELECT spa.currency FROM supplier_price_agreements spa WHERE spa.variant_id = s.variant_id AND spa.effective_until IS NULL ORDER BY spa.effective_from DESC LIMIT 1) AS currency
         FROM supplier_product_submissions s LEFT JOIN product_translations t ON t.product_id = s.product_id AND t.locale = 'en'
        WHERE s.id = ?`,
      [submissionId],
    );
    if (!s) return;
    const word =
      decision === "approve"
        ? "approved"
        : decision === "reject"
          ? "not approved"
          : "returned for changes";
    const details =
      decision === "approve" && s.unit_minor !== null
        ? `Agreed supplier price: ${gbp(Number(s.unit_minor), s.currency ?? "GBP")} per piece.`
        : reason;
    for (const c of await orgContacts(s.artisan_id))
      await sendEmail(
        "supplier.productDecision",
        c.email,
        { name: c.org, product: s.title ?? "your product", decision: word, details },
        { type: "submission", id: submissionId },
      );
  });

async function orderFacts(orderId: string) {
  const [o] = await db().rows<{
    buyer_id: string;
    channel: string;
    total: number;
    expires_at: Date | null;
    tracking: string | null;
  }>(
    `SELECT o.buyer_id, o.channel, o.expires_at,
            (SELECT SUM(l.unit_minor * l.quantity) FROM order_lines l WHERE l.order_id = o.id) + o.shipping_minor AS total,
            (SELECT f.tracking_ref FROM fulfilments f WHERE f.order_id = o.id ORDER BY f.created_at DESC LIMIT 1) AS tracking
       FROM orders o WHERE o.id = ?`,
    [orderId],
  );
  if (!o) return null;
  const lines = await db().rows<{ item_snapshot: unknown; quantity: number; unit_minor: number }>(
    "SELECT item_snapshot, quantity, unit_minor FROM order_lines WHERE order_id = ?",
    [orderId],
  );
  const items = lines
    .map((l) => {
      const snap = (
        typeof l.item_snapshot === "string" ? JSON.parse(l.item_snapshot) : l.item_snapshot
      ) as {
        title?: string;
      };
      return `${l.quantity} × ${snap?.title ?? "item"} — ${gbp(Number(l.unit_minor) * Number(l.quantity))}`;
    })
    .join("\n");
  const reservedUntil = o.expires_at
    ? new Date(o.expires_at).toLocaleString("en-GB", {
        timeZone: "Europe/London",
        dateStyle: "long",
        timeStyle: "short",
      })
    : "";
  return { ...o, items, reservedUntil, contacts: await orgContacts(o.buyer_id) };
}

export const orderPlaced = (orderId: string) =>
  safe("order", async () => {
    const f = await orderFacts(orderId);
    if (!f) return;
    const vars = {
      orderRef: ref(orderId),
      items: f.items,
      total: gbp(Number(f.total)),
      reservedUntil: f.reservedUntil,
    };
    for (const c of f.contacts)
      await sendEmail(
        "order.confirmation",
        c.email,
        { ...vars, name: c.org },
        { type: "order", id: orderId },
      );
    await notifyAdmin(
      "admin.newOrder",
      {
        ...vars,
        customer: `${f.contacts[0]?.org ?? ""} <${f.contacts[0]?.email ?? ""}>${f.channel === "wholesale" ? " (trade)" : ""}`,
      },
      { type: "order", id: orderId },
    );
  });

export const orderStatusChanged = (orderId: string, status: string) =>
  safe("order-status", async () => {
    const template =
      status === "paid"
        ? "order.paid"
        : status === "dispatched"
          ? "order.dispatched"
          : status === "cancelled"
            ? "order.cancelled"
            : status === "expired"
              ? "order.expired"
              : null;
    if (!template) return;
    const f = await orderFacts(orderId);
    if (!f) return;
    for (const c of f.contacts)
      await sendEmail(
        template,
        c.email,
        { name: c.org, orderRef: ref(orderId), tracking: f.tracking ?? "to follow" },
        { type: "order", id: orderId },
      );
  });

/** Tells the customer a refund has been paid (after the owner records the payment). */
export const refundPaid = (orderId: string, refundRef: string, amountMinor: number) =>
  safe("refund-paid", async () => {
    const f = await orderFacts(orderId);
    if (!f) return;
    for (const c of f.contacts)
      await sendEmail(
        "order.refunded",
        c.email,
        {
          name: c.org,
          orderRef: ref(orderId),
          amount: `£${(amountMinor / 100).toFixed(2)}`,
          refundRef,
        },
        { type: "order", id: orderId },
      );
  });

export const tradeDecided = (orgId: string, approved: boolean) =>
  safe("trade-decision", async () => {
    for (const c of await orgContacts(orgId))
      await sendEmail(
        "trade.decision",
        c.email,
        {
          business: c.org,
          decision: approved ? "approved" : "not approved",
          note: approved
            ? "Trade prices and minimum quantities now apply automatically in your basket and at checkout."
            : "If you would like to discuss this, simply reply to this email.",
        },
        { type: "organisation", id: orgId },
      );
  });

export const settlementChanged = (batchId: string, kind: "approved" | "paid", reference = "") =>
  safe("settlement", async () => {
    const [b] = await db().rows<{
      artisan_id: string;
      currency: string;
      period_start: Date | string;
      total: number | null;
    }>(
      `SELECT b.artisan_id, b.currency, b.period_start,
              (SELECT SUM(le.signed_minor) FROM settlement_lines sl JOIN ledger_entries le ON le.id = sl.ledger_id WHERE sl.batch_id = b.id) AS total
         FROM settlement_batches b WHERE b.id = ?`,
      [batchId],
    );
    if (!b) return;
    const period = new Date(b.period_start).toLocaleString("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    for (const c of await orgContacts(b.artisan_id))
      await sendEmail(
        "supplier.statement",
        c.email,
        {
          name: c.org,
          period,
          status: kind === "paid" ? "paid" : "approved and ready for payment",
          amount: gbp(Number(b.total ?? 0), b.currency),
          reference: kind === "paid" && reference ? `Payment reference: ${reference}` : "",
        },
        { type: "settlement", id: batchId },
      );
  });

export const notifyShipmentByEmail = (orgId: string, reference: string, deadline: string) =>
  safe("shipment-notice", async () => {
    const when = new Date(`${deadline}T12:00:00Z`).toLocaleDateString("en-GB", {
      dateStyle: "long",
      timeZone: "UTC",
    });
    for (const c of await orgContacts(orgId))
      await sendEmail(
        "supplier.shipmentCollection",
        c.email,
        { name: c.org, reference, deadline: when },
        { type: "organisation", id: orgId },
      );
  });

/** Used by the periodic job and by admin screens. */
export async function expireDueOrders(): Promise<number> {
  try {
    const { expireUnpaidOrders } = await import("./orders");
    const ids = await expireUnpaidOrders();
    for (const id of ids) await orderStatusChanged(id, "expired");
    return ids.length;
  } catch (e) {
    console.error("[hos] order expiry failed:", (e as Error).message);
    return 0;
  }
}

export { getSettings };
