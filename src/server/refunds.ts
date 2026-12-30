// Customer refunds: full, partial and delivery refunds for orders whose payment has been recorded.
// Flow: staff (or the owner) request a refund → the owner approves or rejects it → the owner records the
// payment made outside the platform, with date, method, reference and evidence. No money is moved by
// this system. Duplicates are prevented by: a per-request operation id, locking the order while totals are
// checked, never letting requested + approved + paid refunds exceed what the customer paid (goods and
// delivery separately), a single payment per refund, and a unique payment method + reference.
import { randomUUID } from "node:crypto";
import { audit, type User } from "./auth";
import { can, canAny } from "../lib/permissions";
import { CatalogueError } from "./catalogue";
import { db, tx, type Db } from "./db";

const fail = (m: string): never => {
  throw new CatalogueError(m);
};
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const ACTIVE = "('requested','approved','paid')";
export const REFUND_METHODS = ["Bank transfer", "Card refund", "PayPal", "Cash", "Other"] as const;

let installed: boolean | null = null;
/** True once database update 015 is installed. Until then the refund screens explain that it is needed. */
export async function refundsInstalled(): Promise<boolean> {
  if (installed) return true;
  const [r] = await db().rows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'customer_refunds'",
  );
  installed = Number(r?.n) > 0;
  return installed;
}
async function requireInstalled() {
  if (!(await refundsInstalled()))
    fail("Refunds need database update 015. Install it in Super Admin → System first.");
}

const canRequest = (u: User) =>
  u.role === "owner" || canAny(u, ["customers", "fulfilment", "finance"]);
const ownerOnly = (u: User, what: string) => {
  if (u.role !== "owner") fail(`Only the owner can ${what}.`);
};

type OrderMoney = {
  id: string;
  createdOn: string;
  currency: string;
  paid: boolean;
  goodsMinor: number;
  deliveryMinor: number;
  lines: { id: string; slug: string; title: string; quantity: number; netMinor: number }[];
  committedGoods: number;
  committedDelivery: number;
  paidGoods: number;
  paidDelivery: number;
};

/** Locks the order and works out what was paid and what is already refunded or waiting. */
async function orderMoney(d: Db, orderId: string, lock: boolean): Promise<OrderMoney> {
  const [o] = await d.rows<{
    id: string;
    currency: string;
    shipping_minor: string;
    created_on: string;
  }>(
    `SELECT id, currency, shipping_minor, DATE_FORMAT(created_at, '%Y-%m-%d') AS created_on FROM orders
      WHERE id = ? AND mode = 'verified'${lock ? " FOR UPDATE" : ""}`,
    [orderId],
  );
  if (!o) fail("Order not found.");
  const lines = await d.rows<{
    id: string;
    slug: string | null;
    title: string | null;
    quantity: number;
    net: string;
  }>(
    `SELECT id, JSON_UNQUOTE(JSON_EXTRACT(item_snapshot, '$.slug')) AS slug, JSON_UNQUOTE(JSON_EXTRACT(item_snapshot, '$.title')) AS title,
            quantity, unit_minor * quantity - discount_minor AS net FROM order_lines WHERE order_id = ? ORDER BY created_at, id`,
    [orderId],
  );
  const [paid] = await d.rows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM order_events WHERE order_id = ? AND status = 'paid'",
    [orderId],
  );
  const [sums] = await d.rows<{
    cg: string | null;
    cd: string | null;
    pg: string | null;
    pd: string | null;
  }>(
    `SELECT SUM(goods_minor) AS cg, SUM(delivery_minor) AS cd,
            SUM(CASE WHEN status = 'paid' THEN goods_minor ELSE 0 END) AS pg,
            SUM(CASE WHEN status = 'paid' THEN delivery_minor ELSE 0 END) AS pd
       FROM customer_refunds WHERE order_id = ? AND status IN ${ACTIVE}`,
    [orderId],
  );
  return {
    id: o!.id,
    createdOn: o!.created_on,
    currency: o!.currency,
    paid: Number(paid?.n) > 0,
    goodsMinor: lines.reduce((s, l) => s + Number(l.net), 0),
    deliveryMinor: Number(o!.shipping_minor),
    lines: lines.map((l) => ({
      id: l.id,
      slug: l.slug ?? "",
      title: l.title ?? l.slug ?? "Item",
      quantity: Number(l.quantity),
      netMinor: Number(l.net),
    })),
    committedGoods: Number(sums?.cg ?? 0),
    committedDelivery: Number(sums?.cd ?? 0),
    paidGoods: Number(sums?.pg ?? 0),
    paidDelivery: Number(sums?.pd ?? 0),
  };
}

/** Units of each order line already covered by active refunds. */
async function refundedUnits(d: Db, orderId: string): Promise<Map<string, number>> {
  const rows = await d.rows<{ line_items: unknown }>(
    `SELECT line_items FROM customer_refunds WHERE order_id = ? AND status IN ${ACTIVE}`,
    [orderId],
  );
  const m = new Map<string, number>();
  for (const r of rows) {
    const items = (typeof r.line_items === "string" ? JSON.parse(r.line_items) : r.line_items) as {
      lineId: string;
      quantity: number;
    }[];
    for (const i of items ?? []) m.set(i.lineId, (m.get(i.lineId) ?? 0) + Number(i.quantity));
  }
  return m;
}

export type RefundRequest = {
  orderId: string;
  kind: "full" | "partial";
  lines: { lineId: string; quantity: number }[];
  goodsMinor: number | null;
  deliveryMinor: number;
  reason: string;
  returnId: string;
  operationId: string;
};

/** Staff or the owner ask for a refund. Nothing is paid until the owner approves and records the payment. */
export async function requestRefund(user: User, input: RefundRequest): Promise<string> {
  await requireInstalled();
  if (!canRequest(user)) fail("You do not have permission to do that.");
  const reason = input.reason.trim();
  if (reason.length < 3) fail("Give the reason for the refund.");
  if (reason.length > 500) fail("The reason is too long.");
  if (!/^[0-9a-f-]{36}$/i.test(input.operationId)) fail("Please try again.");
  if (input.kind !== "full" && input.kind !== "partial") fail("Choose a full or partial refund.");
  return tx(async (d) => {
    // The same submission arriving twice (double click, retry) returns the refund already created.
    const [same] = await d.rows<{ id: string }>(
      "SELECT id FROM customer_refunds WHERE operation_id = ?",
      [input.operationId],
    );
    if (same) return same.id;
    const m = await orderMoney(d, input.orderId, true);
    if (!m.paid) fail("This order has no recorded payment, so there is nothing to refund.");
    const goodsLeft = m.goodsMinor - m.committedGoods;
    const deliveryLeft = m.deliveryMinor - m.committedDelivery;
    let goods: number, delivery: number;
    let items: {
      lineId: string;
      slug: string;
      title: string;
      quantity: number;
      amountMinor: number;
    }[] = [];
    if (input.kind === "full") {
      if (m.committedGoods || m.committedDelivery)
        fail(
          "Part of this order is already refunded or waiting. Use a partial refund for the rest.",
        );
      goods = m.goodsMinor;
      delivery = m.deliveryMinor;
      items = m.lines.map((l) => ({
        lineId: l.id,
        slug: l.slug,
        title: l.title,
        quantity: l.quantity,
        amountMinor: l.netMinor,
      }));
    } else {
      const done = await refundedUnits(d, m.id);
      let fromLines = 0;
      for (const req of input.lines) {
        if (!req.quantity) continue;
        const l = m.lines.find((x) => x.id === req.lineId);
        if (!l) fail("That item is not on this order.");
        if (!Number.isSafeInteger(req.quantity) || req.quantity < 0)
          fail("Enter whole quantities.");
        if ((done.get(l!.id) ?? 0) + req.quantity > l!.quantity)
          fail(`More ${l!.title} than were sold would be refunded.`);
        const amount = Math.round((l!.netMinor * req.quantity) / l!.quantity);
        fromLines += amount;
        items.push({
          lineId: l!.id,
          slug: l!.slug,
          title: l!.title,
          quantity: req.quantity,
          amountMinor: amount,
        });
      }
      goods = input.goodsMinor ?? fromLines;
      delivery = input.deliveryMinor;
      if (!Number.isSafeInteger(goods) || goods < 0) fail("Enter a valid goods amount.");
      if (!Number.isSafeInteger(delivery) || delivery < 0) fail("Enter a valid delivery amount.");
    }
    if (goods + delivery <= 0) fail("Enter an amount to refund.");
    if (goods > goodsLeft)
      fail(
        `That is more than the goods paid for. At most £${(goodsLeft / 100).toFixed(2)} can still be refunded for goods.`,
      );
    if (delivery > deliveryLeft)
      fail(
        `That is more than the delivery paid for. At most £${(deliveryLeft / 100).toFixed(2)} can still be refunded for delivery.`,
      );
    if (input.returnId) {
      const [r] = await d.rows<{ id: string }>(
        "SELECT r.id FROM returns r JOIN order_lines l ON l.id = r.order_line_id WHERE r.id = ? AND l.order_id = ?",
        [input.returnId, m.id],
      );
      if (!r) fail("That return is not part of this order.");
      const [linked] = await d.rows<{ reference: string }>(
        `SELECT reference FROM customer_refunds WHERE return_id = ? AND status IN ${ACTIVE}`,
        [input.returnId],
      );
      if (linked) fail(`That return is already covered by refund ${linked.reference}.`);
    }
    const id = randomUUID();
    const reference = `RF-${id.slice(0, 8).toUpperCase()}`;
    await d.exec(
      `INSERT INTO customer_refunds (id, reference, order_id, currency, kind, goods_minor, delivery_minor, line_items, return_id, reason, status, requested_by, operation_id)
       VALUES (?,?,?,?,?,?,?,?,?,?, 'requested', ?, ?)`,
      [
        id,
        reference,
        m.id,
        m.currency,
        input.kind,
        goods,
        delivery,
        JSON.stringify(items),
        input.returnId || null,
        reason,
        user.id,
        input.operationId,
      ],
    );
    await orderEvent(
      d,
      m.id,
      "refund-requested",
      user.id,
      `${reference}: £${((goods + delivery) / 100).toFixed(2)} requested — ${reason}`,
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "refund.request",
      "customer_refund",
      id,
      "success",
      {
        orderId: m.id,
        goods,
        delivery,
        kind: input.kind,
      },
    );
    return id;
  });
}

async function lockRefund(d: Db, id: string) {
  const [r] = await d.rows<{
    id: string;
    reference: string;
    order_id: string;
    status: string;
    goods_minor: string;
    delivery_minor: string;
    requested_by: string;
  }>(
    "SELECT id, reference, order_id, status, goods_minor, delivery_minor, requested_by FROM customer_refunds WHERE id = ? FOR UPDATE",
    [id],
  );
  if (!r) fail("Refund not found.");
  return r!;
}

/** The owner approves or rejects a requested refund. */
export async function decideRefund(user: User, id: string, approve: boolean, note: string) {
  await requireInstalled();
  ownerOnly(user, "approve or reject refunds");
  const n = note.trim().slice(0, 500);
  if (!approve && n.length < 3) fail("Give the reason for rejecting this refund.");
  await tx(async (d) => {
    const r = await lockRefund(d, id);
    if (r.status !== "requested") fail(`This refund is already ${r.status}.`);
    await d.exec(
      "UPDATE customer_refunds SET status = ?, decided_by = ?, decided_at = UTC_TIMESTAMP(6), decision_note = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?",
      [approve ? "approved" : "rejected", user.id, n || null, id],
    );
    await orderEvent(
      d,
      r.order_id,
      approve ? "refund-approved" : "refund-rejected",
      user.id,
      `${r.reference}${n ? `: ${n}` : ""}`,
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      approve ? "refund.approve" : "refund.reject",
      "customer_refund",
      id,
      "success",
    );
  });
}

/** Withdraws a refund that has not been paid. The person who asked for it, or the owner. */
export async function cancelRefund(user: User, id: string) {
  await requireInstalled();
  await tx(async (d) => {
    const r = await lockRefund(d, id);
    if (user.role !== "owner" && r.requested_by !== user.id)
      fail("You do not have permission to do that.");
    if (r.status !== "requested" && r.status !== "approved")
      fail(`A refund that is ${r.status} cannot be withdrawn.`);
    await d.exec(
      "UPDATE customer_refunds SET status = 'cancelled', updated_at = UTC_TIMESTAMP(6) WHERE id = ?",
      [id],
    );
    await orderEvent(d, r.order_id, "refund-cancelled", user.id, r.reference);
    await audit(d, user.id, user.organisationId, "refund.cancel", "customer_refund", id, "success");
  });
}

/** The owner records the refund payment made outside the platform. Evidence and reference are required. */
export async function recordRefundPaid(
  user: User,
  id: string,
  input: {
    paidOn: string;
    method: string;
    reference: string;
    amountMinor: number;
    evidenceBase64: string;
  },
): Promise<{ orderId: string; reference: string; amountMinor: number }> {
  await requireInstalled();
  ownerOnly(user, "record that a refund was paid");
  if (!isDate(input.paidOn)) fail("Enter the date the refund was paid.");
  if (input.paidOn > new Date().toISOString().slice(0, 10))
    fail("The payment date cannot be in the future.");
  if (!(REFUND_METHODS as readonly string[]).includes(input.method))
    fail("Choose how the refund was paid.");
  const ref = input.reference.trim();
  if (ref.length < 3) fail("Enter the payment or transaction reference.");
  if (ref.length > 120) fail("The payment reference is too long.");
  if (!input.evidenceBase64) fail("Attach the payment evidence (PDF, JPEG or PNG).");
  const { storePrivate, platformOrg } = await import("./srilanka");
  return tx(async (d) => {
    const r = await lockRefund(d, id);
    if (r.status === "paid") fail(`Refund ${r.reference} has already been paid.`);
    if (r.status !== "approved") fail("The owner must approve this refund before it is paid.");
    const total = Number(r.goods_minor) + Number(r.delivery_minor);
    if (input.amountMinor !== total)
      fail(
        `The amount paid must match the approved refund exactly (£${(total / 100).toFixed(2)}).`,
      );
    const m = await orderMoney(d, r.order_id, true);
    if (input.paidOn < m.createdOn) fail("The payment date is before the order was placed.");
    // Re-checked under lock: paid refunds can never exceed what the customer paid.
    if (
      m.paidGoods + Number(r.goods_minor) > m.goodsMinor ||
      m.paidDelivery + Number(r.delivery_minor) > m.deliveryMinor
    )
      fail("This would refund more than the customer paid.");
    const [dup] = await d.rows<{ reference: string }>(
      "SELECT reference FROM customer_refunds WHERE payment_method = ? AND payment_reference = ?",
      [input.method, ref],
    );
    if (dup) fail(`That payment reference is already recorded on refund ${dup.reference}.`);
    const evidence = await storePrivate(
      d,
      await platformOrg(d),
      Buffer.from(input.evidenceBase64, "base64"),
    );
    const u = await d.exec(
      `UPDATE customer_refunds SET status = 'paid', paid_by = ?, paid_on = ?, payment_method = ?, payment_reference = ?, evidence_media_id = ?, updated_at = UTC_TIMESTAMP(6)
        WHERE id = ? AND status = 'approved'`,
      [user.id, input.paidOn, input.method, ref, evidence, id],
    );
    if (u.affectedRows !== 1) fail("This refund changed while saving. Please reload.");
    await orderEvent(
      d,
      r.order_id,
      "refunded",
      user.id,
      `${r.reference}: £${(total / 100).toFixed(2)} paid by ${input.method}, ref ${ref}`,
    );
    await audit(d, user.id, user.organisationId, "refund.paid", "customer_refund", id, "success", {
      amount: total,
      method: input.method,
    });
    return { orderId: r.order_id, reference: r.reference, amountMinor: total };
  });
}

async function orderEvent(d: Db, orderId: string, status: string, actor: string, note: string) {
  await d.exec(
    "INSERT INTO order_events (id, order_id, status, note, actor_id) VALUES (?,?,?,?,?)",
    [randomUUID(), orderId, status, note.slice(0, 500), actor],
  );
}

/** Refunds for the Orders and Finance screens; optionally one order's, with what can still be refunded. */
export async function listRefunds(user: User, orderId = "") {
  if (!canRequest(user)) fail("You do not have permission to do that.");
  if (!(await refundsInstalled())) return { installed: false as const, refunds: [], order: null };
  const q = db();
  const rows = await q.rows<{
    id: string;
    reference: string;
    order_id: string;
    kind: string;
    goods_minor: string;
    delivery_minor: string;
    line_items: unknown;
    reason: string;
    status: string;
    decision_note: string | null;
    paid_on: string | null;
    payment_method: string | null;
    payment_reference: string | null;
    evidence_media_id: string | null;
    created_at: Date;
    requested_by_email: string | null;
    buyer: string;
  }>(
    `SELECT r.id, r.reference, r.order_id, r.kind, r.goods_minor, r.delivery_minor, r.line_items, r.reason, r.status, r.decision_note,
            DATE_FORMAT(r.paid_on, '%Y-%m-%d') AS paid_on, r.payment_method, r.payment_reference, r.evidence_media_id, r.created_at,
            a.email AS requested_by_email, b.name AS buyer
       FROM customer_refunds r JOIN orders o ON o.id = r.order_id JOIN organisations b ON b.id = o.buyer_id
       LEFT JOIN accounts a ON a.id = r.requested_by
      ${orderId ? "WHERE r.order_id = ?" : ""} ORDER BY r.created_at DESC LIMIT 300`,
    orderId ? [orderId] : [],
  );
  let order = null;
  if (orderId) {
    const m = await orderMoney(q, orderId, false);
    const done = await refundedUnits(q, orderId);
    const returns = await q.rows<{
      id: string;
      slug: string | null;
      quantity: number;
      status: string;
      created_on: string;
    }>(
      `SELECT r.id, JSON_UNQUOTE(JSON_EXTRACT(l.item_snapshot, '$.slug')) AS slug, r.quantity, r.status, DATE_FORMAT(r.created_at, '%Y-%m-%d') AS created_on
         FROM returns r JOIN order_lines l ON l.id = r.order_line_id WHERE l.order_id = ? ORDER BY r.created_at`,
      [orderId],
    );
    order = {
      id: m.id,
      paid: m.paid,
      goodsMinor: m.goodsMinor,
      deliveryMinor: m.deliveryMinor,
      goodsLeftMinor: m.goodsMinor - m.committedGoods,
      deliveryLeftMinor: m.deliveryMinor - m.committedDelivery,
      refundedMinor: m.paidGoods + m.paidDelivery,
      lines: m.lines.map((l) => ({ ...l, refundable: l.quantity - (done.get(l.id) ?? 0) })),
      returns: returns.map((r) => ({ ...r, slug: r.slug ?? "" })),
    };
  }
  return {
    installed: true as const,
    canDecide: user.role === "owner",
    methods: [...REFUND_METHODS],
    order,
    refunds: rows.map((r) => ({
      id: r.id,
      reference: r.reference,
      orderId: r.order_id,
      buyer: r.buyer,
      kind: r.kind,
      goodsMinor: Number(r.goods_minor),
      deliveryMinor: Number(r.delivery_minor),
      totalMinor: Number(r.goods_minor) + Number(r.delivery_minor),
      items: ((typeof r.line_items === "string" ? JSON.parse(r.line_items) : r.line_items) ??
        []) as {
        title: string;
        quantity: number;
      }[],
      reason: r.reason,
      status: r.status,
      decisionNote: r.decision_note,
      paidOn: r.paid_on,
      method: r.payment_method,
      paymentReference: r.payment_reference,
      evidenceId: r.evidence_media_id,
      requestedAt: new Date(r.created_at).toISOString(),
      requestedBy: r.requested_by_email,
    })),
  };
}

/** Opens refund payment evidence for the owner and finance staff; every view is audited. */
export async function openRefundEvidence(user: User, mediaId: string) {
  await requireInstalled();
  if (user.role !== "owner" && !can(user, "finance")) fail("File not found.");
  const [r] = await db().rows<{ mime_type: string; bytes: Buffer }>(
    `SELECT m.mime_type, b.bytes FROM media_assets m JOIN media_blobs b ON b.media_id = m.id
      WHERE m.id = ? AND EXISTS (SELECT 1 FROM customer_refunds r WHERE r.evidence_media_id = m.id)`,
    [mediaId],
  );
  if (!r) fail("File not found.");
  await tx((d) => audit(d, user.id, null, "evidence.open", "media", mediaId, "success"));
  return { mime: r!.mime_type, base64: r!.bytes.toString("base64") };
}

/** Refund figures for the profit and loss (by payment date) and refund checks for reconciliation. */
export async function refundFigures(from: string, to: string) {
  if (!(await refundsInstalled())) return null;
  const q = db();
  const [p] = await q.rows<{ g: string | null; dl: string | null; n: string | null }>(
    "SELECT SUM(goods_minor) AS g, SUM(delivery_minor) AS dl, COUNT(*) AS n FROM customer_refunds WHERE status = 'paid' AND paid_on BETWEEN ? AND ?",
    [from, to],
  );
  const [di] = await q.rows<{ s: string | null }>(
    `SELECT SUM(o.shipping_minor) AS s FROM orders o WHERE o.mode = 'verified'
       AND EXISTS (SELECT 1 FROM fulfilments f WHERE f.order_id = o.id AND f.created_at BETWEEN ? AND ?)`,
    [`${from} 00:00:00`, `${to} 23:59:59.999999`],
  );
  return {
    goodsRefundsMinor: Number(p?.g ?? 0),
    deliveryRefundsMinor: Number(p?.dl ?? 0),
    refundsPaid: Number(p?.n ?? 0),
    deliveryIncomeMinor: Number(di?.s ?? 0),
  };
}

export async function refundChecks() {
  if (!(await refundsInstalled())) return null;
  const q = db();
  // Integrity: refunds may never exceed what was paid for goods or delivery.
  const overRefunded = await q.rows<{ id: string }>(
    `SELECT o.id FROM orders o
      WHERE (SELECT COALESCE(SUM(r.goods_minor),0) FROM customer_refunds r WHERE r.order_id = o.id AND r.status IN ${ACTIVE})
              > (SELECT COALESCE(SUM(l.unit_minor * l.quantity - l.discount_minor),0) FROM order_lines l WHERE l.order_id = o.id)
         OR (SELECT COALESCE(SUM(r.delivery_minor),0) FROM customer_refunds r WHERE r.order_id = o.id AND r.status IN ${ACTIVE}) > o.shipping_minor`,
  );
  const paidWithoutEvidence = await q.rows<{ reference: string }>(
    "SELECT reference FROM customer_refunds WHERE status = 'paid' AND (evidence_media_id IS NULL OR payment_reference IS NULL)",
  );
  // For attention (not errors): approved but unpaid for over 7 days, and returns with no refund decision.
  const approvedUnpaid = await q.rows<{ reference: string }>(
    "SELECT reference FROM customer_refunds WHERE status = 'approved' AND decided_at < UTC_TIMESTAMP(6) - INTERVAL 7 DAY",
  );
  const returnsWithoutRefund = await q.rows<{ order_id: string; slug: string | null }>(
    `SELECT l.order_id, JSON_UNQUOTE(JSON_EXTRACT(l.item_snapshot, '$.slug')) AS slug FROM returns r JOIN order_lines l ON l.id = r.order_line_id
      WHERE EXISTS (SELECT 1 FROM order_events e WHERE e.order_id = l.order_id AND e.status = 'paid')
        AND NOT EXISTS (SELECT 1 FROM customer_refunds c WHERE c.order_id = l.order_id AND c.status IN ('requested','approved','paid','rejected'))`,
  );
  return {
    ok: !overRefunded.length && !paidWithoutEvidence.length,
    overRefunded: overRefunded.map((r) => r.id.slice(0, 8)),
    paidWithoutEvidence: paidWithoutEvidence.map((r) => r.reference),
    approvedUnpaid: approvedUnpaid.map((r) => r.reference),
    returnsWithoutRefund: returnsWithoutRefund.map((r) =>
      `${r.order_id.slice(0, 8)} ${r.slug ?? ""}`.trim(),
    ),
  };
}
