// Sri Lankan operations partner, monthly partner remittances, individual artisan payouts and business documents.
//
// Money flow (recorded here; this system never moves money):
//   1. Finance collects approved artisan settlements, approved partner fees and approved local expenses for a month
//      into one remittance. The Super Admin (owner) approves it.
//   2. The owner records the bank transfer to the partner's verified business account. Settlements become
//      "remitted": the money is with the partner, and the artisans are NOT yet paid.
//   3. The partner records each artisan payment in LKR with a transaction reference and evidence.
//   4. UK finance (a different person) verifies each payment. A settlement is "paid" only when verified
//      payments cover it in full. The owner then reconciles the remittance.
import { randomUUID } from "node:crypto";
import { audit, type User } from "./auth";
import { can } from "../lib/permissions";
import { CatalogueError } from "./catalogue";
import { db, tx, type Db } from "./db";
import { notify } from "./suppliers";
import { platformOrg, postPartnerFeeExpense, storePrivate } from "./srilanka";

export class PartnerError extends CatalogueError {}
const fail = (m: string): never => {
  throw new PartnerError(m);
};
const txt = (v: unknown, label: string, max: number, required = true): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) fail(`${label} is required.`);
  if (s.length > max) fail(`${label} is too long (maximum ${max} characters).`);
  return s;
};
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const owner = (u: User) => {
  if (u.role !== "owner") fail("Only the Super Admin can do this.");
};
const finance = (u: User) => {
  if (!can(u, "finance")) fail("You do not have permission to do this.");
};
/** Rounding tolerance when LKR payments are converted back to GBP: one penny per payment. */
const PENNY = 1;

// ------------------------------------------------------------------ partner record
export type PartnerRecord = Awaited<ReturnType<typeof partnerRecord>>;
export async function partnerRecord(user: User) {
  if (!can(user, "finance") && !can(user, "ops.manage") && user.role !== "owner")
    fail("You do not have permission to view this.");
  const [p] = await db().rows<{
    legal_name: string;
    registration_no: string | null;
    registered_address: string | null;
    role_summary: string | null;
    agreement_status: string;
    agreement_document_id: string | null;
    company_verified: number;
    company_verified_at: Date | null;
    company_verification_note: string | null;
    bank_name: string | null;
    bank_account_holder: string | null;
    bank_account_last4: string | null;
    bank_verified: number;
    bank_verified_at: Date | null;
    bank_verification_note: string | null;
  }>("SELECT * FROM operations_partner WHERE id = 1");
  if (!p) return null;
  const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);
  return {
    legalName: p.legal_name,
    registrationNo: p.registration_no ?? "",
    registeredAddress: p.registered_address ?? "",
    role: p.role_summary ?? "",
    agreementStatus: p.agreement_status,
    agreementDocumentId: p.agreement_document_id,
    companyVerified: !!p.company_verified,
    companyVerifiedAt: iso(p.company_verified_at),
    companyVerificationNote: p.company_verification_note ?? "",
    bankName: p.bank_name ?? "",
    bankAccountHolder: p.bank_account_holder ?? "",
    bankAccountLast4: p.bank_account_last4 ?? "",
    bankVerified: !!p.bank_verified,
    bankVerifiedAt: iso(p.bank_verified_at),
    bankVerificationNote: p.bank_verification_note ?? "",
  };
}

/** Owner edits the partner's details. Changing the bank details clears the bank verification. */
export async function savePartner(
  user: User,
  input: {
    legalName: string;
    registrationNo: string;
    registeredAddress: string;
    role: string;
    bankName: string;
    bankAccountHolder: string;
    bankAccountLast4: string;
  },
) {
  owner(user);
  const last4 = txt(input.bankAccountLast4, "Last four digits", 4, false);
  if (last4 && !/^\d{4}$/.test(last4))
    fail("Enter only the last four digits of the account number.");
  await tx(async (d) => {
    const [cur] = await d.rows<{
      bank_name: string | null;
      bank_account_holder: string | null;
      bank_account_last4: string | null;
    }>(
      "SELECT bank_name, bank_account_holder, bank_account_last4 FROM operations_partner WHERE id = 1 FOR UPDATE",
    );
    const bank = {
      name: txt(input.bankName, "Bank", 120, false) || null,
      holder: txt(input.bankAccountHolder, "Account holder", 200, false) || null,
      last4: last4 || null,
    };
    const bankChanged =
      !cur ||
      cur.bank_name !== bank.name ||
      cur.bank_account_holder !== bank.holder ||
      cur.bank_account_last4 !== bank.last4;
    await d.exec(
      `INSERT INTO operations_partner (id, legal_name, registration_no, registered_address, role_summary, bank_name, bank_account_holder, bank_account_last4, updated_by)
         VALUES (1,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE legal_name = VALUES(legal_name), registration_no = VALUES(registration_no),
         registered_address = VALUES(registered_address), role_summary = VALUES(role_summary), bank_name = VALUES(bank_name),
         bank_account_holder = VALUES(bank_account_holder), bank_account_last4 = VALUES(bank_account_last4), updated_by = VALUES(updated_by)`,
      [
        txt(input.legalName, "Legal name", 200),
        txt(input.registrationNo, "Registration number", 60, false) || null,
        txt(input.registeredAddress, "Registered address", 400, false) || null,
        txt(input.role, "Role", 500, false) || null,
        bank.name,
        bank.holder,
        bank.last4,
        user.id,
      ],
    );
    if (bankChanged)
      await d.exec(
        "UPDATE operations_partner SET bank_verified = 0, bank_verified_by = NULL, bank_verified_at = NULL, bank_verification_note = NULL WHERE id = 1",
      );
    await audit(d, user.id, null, "partner.update", "operations_partner", null, "success", {
      bankChanged,
    });
  });
}

/** The owner records an independent check (company registry, or the bank account with a confirmed test transfer). */
export async function verifyPartner(
  user: User,
  what: "company" | "bank",
  verified: boolean,
  note: string,
) {
  owner(user);
  const n = txt(note, "How it was checked", 300, verified);
  await tx(async (d) => {
    const [p] = await d.rows<{ bank_name: string | null; bank_account_last4: string | null }>(
      "SELECT bank_name, bank_account_last4 FROM operations_partner WHERE id = 1 FOR UPDATE",
    );
    if (!p) fail("Save the partner's details first.");
    if (what === "bank" && verified && (!p!.bank_name || !p!.bank_account_last4))
      fail("Enter the bank and the last four digits of the account first.");
    await d.exec(
      what === "company"
        ? "UPDATE operations_partner SET company_verified = ?, company_verified_by = ?, company_verified_at = ?, company_verification_note = ? WHERE id = 1"
        : "UPDATE operations_partner SET bank_verified = ?, bank_verified_by = ?, bank_verified_at = ?, bank_verification_note = ? WHERE id = 1",
      [verified ? 1 : 0, verified ? user.id : null, verified ? new Date() : null, n || null],
    );
    await audit(
      d,
      user.id,
      null,
      `partner.${what}-verification`,
      "operations_partner",
      null,
      "success",
      {
        verified,
      },
    );
  });
}

/** Marking the agreement signed needs a stored, signed partner agreement document. */
export async function setPartnerAgreement(
  user: User,
  status: "draft-pending-signature" | "signed" | "terminated",
  documentId: string,
) {
  owner(user);
  if (!["draft-pending-signature", "signed", "terminated"].includes(status))
    fail("Choose a status.");
  await tx(async (d) => {
    if (status === "signed") {
      const [doc] = await d.rows<{ kind: string; status: string }>(
        "SELECT kind, status FROM business_documents WHERE id = ?",
        [documentId],
      );
      if (!doc || doc.kind !== "partner-agreement" || doc.status !== "signed")
        fail("Upload the signed partner agreement under Documents first, then choose it here.");
    }
    await d.exec(
      "UPDATE operations_partner SET agreement_status = ?, agreement_document_id = ?, updated_by = ? WHERE id = 1",
      [status, status === "signed" ? documentId : null, user.id],
    );
    await audit(d, user.id, null, "partner.agreement", "operations_partner", null, "success", {
      status,
    });
  });
}

// ------------------------------------------------------------------ business documents
const DOC_KINDS = [
  "partner-agreement",
  "artisan-agreement",
  "operational-checklist",
  "other",
] as const;
type DocKind = (typeof DOC_KINDS)[number];
/** Sri Lankan official documents: must be on the approved House of Serendip letterhead. */
const LETTERHEAD_KINDS: DocKind[] = [
  "partner-agreement",
  "artisan-agreement",
  "operational-checklist",
];

function canSeeDocs(user: User, kind?: string) {
  if (user.role === "owner" || can(user, "finance") || can(user, "ops.manage")) return true;
  return kind === "artisan-agreement" && (can(user, "suppliers") || can(user, "ops.artisans"));
}

export async function uploadBusinessDocument(
  user: User,
  input: {
    kind: string;
    title: string;
    artisanId: string;
    status: string;
    signedOn: string;
    note: string;
    letterheadConfirmed: boolean;
    base64: string;
  },
): Promise<string> {
  const kind = input.kind as DocKind;
  if (!DOC_KINDS.includes(kind)) fail("Choose the document type.");
  if (!canSeeDocs(user, kind)) fail("You do not have permission to store this document.");
  if (kind === "partner-agreement" && user.role !== "owner")
    fail("Only the Super Admin can store the partner agreement.");
  if (!["draft", "signed", "completed", "superseded"].includes(input.status))
    fail("Choose the status.");
  if (input.status === "signed" && !isDate(input.signedOn)) fail("Enter the date it was signed.");
  if (LETTERHEAD_KINDS.includes(kind) && !input.letterheadConfirmed)
    fail(
      "Sri Lankan official documents must be on the approved House of Serendip letterhead. Confirm this before uploading.",
    );
  if (kind === "artisan-agreement" && !input.artisanId)
    fail("Choose the artisan this agreement is with.");
  const id = randomUUID();
  await tx(async (d) => {
    if (input.artisanId) {
      const [a] = await d.rows<{ n: number }>(
        "SELECT COUNT(*) AS n FROM artisan_profiles WHERE organisation_id = ?",
        [input.artisanId],
      );
      if (!Number(a?.n)) fail("Artisan not found.");
    }
    const media = await storePrivate(d, await platformOrg(d), Buffer.from(input.base64, "base64"));
    await d.exec(
      "INSERT INTO business_documents (id, kind, title, artisan_id, status, signed_on, media_id, letterhead_confirmed, note, uploaded_by) VALUES (?,?,?,?,?,?,?,?,?,?)",
      [
        id,
        kind,
        txt(input.title, "Title", 200),
        input.artisanId || null,
        input.status,
        input.status === "signed" ? input.signedOn : null,
        media,
        input.letterheadConfirmed ? 1 : 0,
        txt(input.note, "Note", 500, false) || null,
        user.id,
      ],
    );
    await audit(d, user.id, null, "document.upload", "business_document", id, "success", { kind });
  });
  return id;
}

export async function listBusinessDocuments(user: User) {
  if (!canSeeDocs(user, "artisan-agreement")) fail("You do not have permission to view documents.");
  const rows = await db().rows<{
    id: string;
    kind: string;
    title: string;
    artisan: string | null;
    status: string;
    signed_on: string | null;
    letterhead_confirmed: number;
    note: string | null;
    byte_size: number;
    mime_type: string;
    created_at: Date;
  }>(
    `SELECT d.id, d.kind, d.title, ap.display_name AS artisan, d.status, DATE_FORMAT(d.signed_on, '%Y-%m-%d') AS signed_on,
            d.letterhead_confirmed, d.note, m.byte_size, m.mime_type, d.created_at
       FROM business_documents d JOIN media_assets m ON m.id = d.media_id
       LEFT JOIN artisan_profiles ap ON ap.organisation_id = d.artisan_id
      ORDER BY d.created_at DESC LIMIT 300`,
  );
  return rows
    .filter((r) => canSeeDocs(user, r.kind))
    .map((r) => ({
      ...r,
      letterhead_confirmed: !!r.letterhead_confirmed,
      byte_size: Number(r.byte_size),
      created_at: new Date(r.created_at).toISOString(),
    }));
}

/** Names only, for choosing whom an artisan agreement is with. */
export async function documentArtisans(user: User) {
  if (!canSeeDocs(user, "artisan-agreement")) fail("You do not have permission to view this.");
  return db().rows<{ id: string; name: string }>(
    "SELECT organisation_id AS id, CONCAT(display_name, COALESCE(CONCAT(' (', public_ref, ')'), '')) AS name FROM artisan_profiles ORDER BY display_name LIMIT 2000",
  );
}

/** Every opening of a stored document is recorded in the audit log. */
export async function openBusinessDocument(user: User, id: string) {
  const [r] = await db().rows<{ kind: string; mime_type: string; bytes: Buffer; title: string }>(
    `SELECT d.kind, d.title, m.mime_type, b.bytes FROM business_documents d JOIN media_assets m ON m.id = d.media_id
       JOIN media_blobs b ON b.media_id = m.id WHERE d.id = ?`,
    [id],
  );
  if (!r || !canSeeDocs(user, r.kind)) fail("Document not found.");
  await tx((d) => audit(d, user.id, null, "document.open", "business_document", id, "success"));
  return { mime: r!.mime_type, title: r!.title, base64: r!.bytes.toString("base64") };
}

// ------------------------------------------------------------------ remittances
type Item = { type: "settlement" | "fee" | "expense"; id: string; amount: number; label: string };

async function eligibleItems(d: Db, monthEnd: string): Promise<Item[]> {
  const settlements = await d.rows<{
    id: string;
    name: string;
    period_start: string;
    total: string | null;
  }>(
    `SELECT b.id, ap.display_name AS name, DATE_FORMAT(b.period_start, '%Y-%m') AS period_start,
            (SELECT SUM(le.signed_minor) FROM settlement_lines sl JOIN ledger_entries le ON le.id = sl.ledger_id WHERE sl.batch_id = b.id) AS total
       FROM settlement_batches b JOIN artisan_profiles ap ON ap.organisation_id = b.artisan_id
      WHERE b.status = 'approved' AND b.currency = 'GBP' AND b.period_end <= ?
        AND NOT EXISTS (SELECT 1 FROM partner_remittance_items i WHERE i.item_type = 'settlement' AND i.item_id = b.id)
        AND NOT EXISTS (SELECT 1 FROM supplier_settlement_payments p WHERE p.batch_id = b.id)
      FOR UPDATE`,
    [monthEnd],
  );
  const fees = await d.rows<{
    id: string;
    kind: string;
    description: string;
    amount_minor: string;
  }>(
    `SELECT r.id, r.kind, r.description, r.amount_minor FROM partner_remuneration r
      WHERE r.status = 'approved' AND r.currency = 'GBP'
        AND NOT EXISTS (SELECT 1 FROM partner_remittance_items i WHERE i.item_type = 'fee' AND i.item_id = r.id) FOR UPDATE`,
  );
  const expenses = await d.rows<{
    id: string;
    category: string;
    description: string;
    gbp: string | null;
  }>(
    `SELECT e.id, e.category, e.description, CASE WHEN e.currency = 'GBP' THEN e.amount_minor ELSE e.gbp_minor END AS gbp
       FROM ops_expenses e
      WHERE e.status = 'approved' AND e.incurred_on <= ?
        AND NOT EXISTS (SELECT 1 FROM partner_remittance_items i WHERE i.item_type = 'expense' AND i.item_id = e.id) FOR UPDATE`,
    [monthEnd],
  );
  return [
    ...settlements
      .filter((s) => Number(s.total ?? 0) > 0)
      .map((s) => ({
        type: "settlement" as const,
        id: s.id,
        amount: Number(s.total),
        label: `Artisan settlement · ${s.name} · ${s.period_start}`,
      })),
    ...fees.map((f) => ({
      type: "fee" as const,
      id: f.id,
      amount: Number(f.amount_minor),
      label: `Partner ${f.kind.replace(/-/g, " ")} · ${f.description}`,
    })),
    ...expenses
      .filter((e) => Number(e.gbp ?? 0) > 0)
      .map((e) => ({
        type: "expense" as const,
        id: e.id,
        amount: Number(e.gbp),
        label: `Authorised expense · ${e.category} · ${e.description}`,
      })),
  ];
}

/** Collects everything approved and not yet remitted, up to the end of the month, into a draft remittance. */
export async function prepareRemittance(user: User, month: string): Promise<string> {
  finance(user);
  if (!/^\d{4}-\d{2}$/.test(month)) fail("Choose the month.");
  return tx(async (d) => {
    const [end] = await d.rows<{ e: string }>("SELECT DATE_FORMAT(LAST_DAY(?), '%Y-%m-%d') AS e", [
      `${month}-01`,
    ]);
    const items = await eligibleItems(d, end!.e);
    if (!items.length)
      fail(
        "Nothing is ready: there are no approved settlements, partner fees or authorised expenses to remit.",
      );
    const [n] = await d.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM partner_remittances WHERE period_month = ?",
      [month],
    );
    const id = randomUUID();
    const reference = `REM-${month}${Number(n?.n) ? `-${Number(n!.n) + 1}` : ""}`;
    await d.exec(
      "INSERT INTO partner_remittances (id, reference, period_month, prepared_by) VALUES (?,?,?,?)",
      [id, reference, month, user.id],
    );
    for (const i of items)
      await d.exec(
        "INSERT INTO partner_remittance_items (item_type, item_id, remittance_id, amount_minor, label) VALUES (?,?,?,?,?)",
        [i.type, i.id, id, i.amount, i.label.slice(0, 300)],
      );
    await audit(d, user.id, null, "remittance.prepare", "partner_remittance", id, "success", {
      items: items.length,
    });
    return id;
  });
}

async function lockRemittance(d: Db, id: string) {
  const [r] = await d.rows<{ status: string; reference: string; prepared_by: string }>(
    "SELECT status, reference, prepared_by FROM partner_remittances WHERE id = ? FOR UPDATE",
    [id],
  );
  return r ?? fail("Remittance not found.");
}
async function remittanceTotal(d: Db, id: string) {
  const [t] = await d.rows<{ t: string | null }>(
    "SELECT SUM(amount_minor) AS t FROM partner_remittance_items WHERE remittance_id = ?",
    [id],
  );
  return Number(t?.t ?? 0);
}

export async function removeRemittanceItem(user: User, id: string, type: string, itemId: string) {
  finance(user);
  await tx(async (d) => {
    const r = await lockRemittance(d, id);
    if (r.status !== "draft") fail("Items can only be removed from a draft.");
    const x = await d.exec(
      "DELETE FROM partner_remittance_items WHERE remittance_id = ? AND item_type = ? AND item_id = ?",
      [id, type, itemId],
    );
    if (x.affectedRows !== 1) fail("Item not found.");
    await audit(d, user.id, null, "remittance.remove-item", "partner_remittance", id, "success", {
      type,
      itemId,
    });
  });
}

export async function approveRemittance(user: User, id: string) {
  owner(user);
  await tx(async (d) => {
    const r = await lockRemittance(d, id);
    if (r.status !== "draft") fail("Only a draft can be approved.");
    if ((await remittanceTotal(d, id)) <= 0) fail("This remittance has nothing in it.");
    await d.exec(
      "UPDATE partner_remittances SET status = 'approved', approved_by = ?, approved_at = UTC_TIMESTAMP(6) WHERE id = ?",
      [user.id, id],
    );
    await audit(d, user.id, null, "remittance.approve", "partner_remittance", id, "success", {
      selfPrepared: r.prepared_by === user.id,
    });
  });
}

/** Cancelling a draft or approved remittance frees its items for a later one. Sent remittances cannot be cancelled. */
export async function cancelRemittance(user: User, id: string, note: string) {
  owner(user);
  const reason = txt(note, "Reason", 500);
  await tx(async (d) => {
    const r = await lockRemittance(d, id);
    if (!["draft", "approved"].includes(r.status))
      fail("Only a draft or approved remittance can be cancelled.");
    const items = await d.rows<{ item_type: string; item_id: string }>(
      "SELECT item_type, item_id FROM partner_remittance_items WHERE remittance_id = ?",
      [id],
    );
    await d.exec("DELETE FROM partner_remittance_items WHERE remittance_id = ?", [id]);
    await d.exec("UPDATE partner_remittances SET status = 'cancelled', note = ? WHERE id = ?", [
      reason,
      id,
    ]);
    await audit(d, user.id, null, "remittance.cancel", "partner_remittance", id, "success", {
      items,
    });
  });
}

/**
 * The owner records the bank transfer to the partner. Requires a signed agreement and a verified bank account.
 * Settlements become "remitted" (with the partner, not yet with the artisan); partner fees become paid.
 */
export async function recordRemittanceSent(
  user: User,
  id: string,
  input: { bankReference: string; sentOn: string; amountMinor: number; evidenceBase64: string },
) {
  owner(user);
  const ref = txt(input.bankReference, "Bank transfer reference", 120);
  if (!isDate(input.sentOn)) fail("Enter the date the transfer was made.");
  await tx(async (d) => {
    const [p] = await d.rows<{ agreement_status: string; bank_verified: number }>(
      "SELECT agreement_status, bank_verified FROM operations_partner WHERE id = 1",
    );
    if (!p || p.agreement_status !== "signed")
      fail("The partner agreement must be signed before any money is sent to the partner.");
    if (!p!.bank_verified)
      fail("Verify the partner's business bank account before recording a transfer.");
    const r = await lockRemittance(d, id);
    if (r.status !== "approved") fail("The Super Admin must approve this remittance first.");
    const total = await remittanceTotal(d, id);
    if (input.amountMinor !== total)
      fail(`The amount sent must match the approved total exactly (${(total / 100).toFixed(2)}).`);
    const evidence = input.evidenceBase64
      ? await storePrivate(d, await platformOrg(d), Buffer.from(input.evidenceBase64, "base64"))
      : null;
    await d.exec(
      `UPDATE partner_remittances SET status = 'sent', bank_reference = ?, sent_on = ?, sent_amount_minor = ?, evidence_media_id = ?, sent_recorded_by = ? WHERE id = ?`,
      [ref, input.sentOn, total, evidence, user.id, id],
    );
    const items = await d.rows<{ item_type: string; item_id: string }>(
      "SELECT item_type, item_id FROM partner_remittance_items WHERE remittance_id = ?",
      [id],
    );
    for (const i of items) {
      if (i.item_type === "settlement") {
        const x = await d.exec(
          "UPDATE settlement_batches SET status = 'remitted' WHERE id = ? AND status = 'approved'",
          [i.item_id],
        );
        if (x.affectedRows !== 1)
          fail("A settlement in this remittance has changed. Prepare it again.");
      } else if (i.item_type === "fee") {
        const x = await d.exec(
          "UPDATE partner_remuneration SET status = 'paid', payment_ref = ?, paid_at = UTC_TIMESTAMP(6) WHERE id = ? AND status = 'approved'",
          [`${r.reference} / ${ref}`.slice(0, 120), i.item_id],
        );
        if (x.affectedRows !== 1)
          fail("A partner fee in this remittance has changed. Prepare it again.");
        await postPartnerFeeExpense(d, i.item_id, user.id);
      }
    }
    await audit(d, user.id, null, "remittance.sent", "partner_remittance", id, "success", {
      total,
    });
  });
}

/** The owner closes a remittance once every artisan in it has been paid and verified. */
export async function reconcileRemittance(user: User, id: string) {
  owner(user);
  await tx(async (d) => {
    const r = await lockRemittance(d, id);
    if (r.status !== "sent") fail("Only a sent remittance can be reconciled.");
    const [open] = await d.rows<{ n: number }>(
      `SELECT COUNT(*) AS n FROM partner_remittance_items i JOIN settlement_batches b ON b.id = i.item_id
        WHERE i.remittance_id = ? AND i.item_type = 'settlement' AND b.status <> 'paid'`,
      [id],
    );
    if (Number(open?.n))
      fail(
        `${Number(open!.n)} artisan settlement(s) in this remittance are not yet fully paid and verified.`,
      );
    await d.exec(
      "UPDATE partner_remittances SET status = 'reconciled', reconciled_by = ?, reconciled_at = UTC_TIMESTAMP(6) WHERE id = ?",
      [user.id, id],
    );
    await audit(d, user.id, null, "remittance.reconcile", "partner_remittance", id, "success");
  });
}

// ------------------------------------------------------------------ artisan payouts
/** The partner records a payment it made to one artisan, in LKR, with a transaction reference and evidence. */
export async function recordArtisanPayout(
  user: User,
  input: {
    settlementId: string;
    amountLkrMinor: number;
    lkrPerGbp: number;
    method: string;
    paidOn: string;
    transactionRef: string;
    evidenceBase64: string;
  },
): Promise<string> {
  if (user.role !== "owner" && !can(user, "ops.payouts"))
    fail("You do not have permission to record artisan payments.");
  if (!Number.isSafeInteger(input.amountLkrMinor) || input.amountLkrMinor <= 0)
    fail("Enter the amount paid in LKR.");
  const rate = Number(input.lkrPerGbp);
  if (!Number.isFinite(rate) || rate <= 0 || rate > 100000)
    fail("Enter the exchange rate used (LKR per £1).");
  if (!["bank-transfer", "mobile-wallet", "cash", "cheque"].includes(input.method))
    fail("Choose how it was paid.");
  if (!isDate(input.paidOn)) fail("Enter the date it was paid.");
  const ref = txt(input.transactionRef, "Transaction reference", 120);
  if (!input.evidenceBase64)
    fail("Attach the payment evidence (bank slip, receipt or signed acknowledgement).");
  const gbpCovered = Math.round(input.amountLkrMinor / rate);
  if (gbpCovered <= 0) fail("Check the amount and the exchange rate.");
  const id = randomUUID();
  await tx(async (d) => {
    const [b] = await d.rows<{
      artisan_id: string;
      status: string;
      total: string | null;
      remittance_id: string | null;
      rem_status: string | null;
    }>(
      `SELECT b.artisan_id, b.status,
              (SELECT SUM(le.signed_minor) FROM settlement_lines sl JOIN ledger_entries le ON le.id = sl.ledger_id WHERE sl.batch_id = b.id) AS total,
              i.remittance_id, r.status AS rem_status
         FROM settlement_batches b
         LEFT JOIN partner_remittance_items i ON i.item_type = 'settlement' AND i.item_id = b.id
         LEFT JOIN partner_remittances r ON r.id = i.remittance_id
        WHERE b.id = ? FOR UPDATE`,
      [input.settlementId],
    );
    if (!b) fail("Settlement not found.");
    if (b!.status !== "remitted" || b!.rem_status !== "sent")
      fail(
        "Payments can only be recorded once House of Serendip has sent the funds for this settlement.",
      );
    const [used] = await d.rows<{ s: string | null }>(
      "SELECT SUM(gbp_covered_minor) AS s FROM artisan_payouts WHERE settlement_id = ? AND status <> 'rejected'",
      [input.settlementId],
    );
    const remaining = Number(b!.total ?? 0) - Number(used?.s ?? 0);
    if (gbpCovered > remaining + PENNY)
      fail(
        `This is more than the amount still owed for this settlement (£${(Math.max(remaining, 0) / 100).toFixed(2)}).`,
      );
    const media = await storePrivate(
      d,
      await platformOrg(d),
      Buffer.from(input.evidenceBase64, "base64"),
    );
    await d.exec(
      `INSERT INTO artisan_payouts (id, settlement_id, artisan_id, remittance_id, amount_lkr_minor, gbp_covered_minor, lkr_per_gbp, method, paid_on, transaction_ref, evidence_media_id, recorded_by, operation_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        input.settlementId,
        b!.artisan_id,
        b!.remittance_id,
        input.amountLkrMinor,
        Math.min(gbpCovered, Math.max(remaining, 1)),
        rate.toFixed(4),
        input.method,
        input.paidOn,
        ref,
        media,
        user.id,
        randomUUID(),
      ],
    );
    await audit(d, user.id, null, "payout.record", "artisan_payout", id, "success", {
      settlement: input.settlementId,
    });
  });
  return id;
}

/**
 * UK finance checks each payment against its evidence. Only verified payments count; the settlement becomes
 * "paid" (and the artisan is told) when verified payments cover it in full.
 */
export async function verifyArtisanPayout(user: User, id: string, approve: boolean, note: string) {
  finance(user);
  const reason = txt(note, "Note", 300, !approve);
  let paidBatch: string | null = null;
  await tx(async (d) => {
    const [p] = await d.rows<{
      status: string;
      recorded_by: string;
      settlement_id: string;
      artisan_id: string;
      remittance_id: string;
    }>(
      "SELECT status, recorded_by, settlement_id, artisan_id, remittance_id FROM artisan_payouts WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!p) fail("Payment not found.");
    if (p!.status !== "recorded") fail("This payment has already been checked.");
    if (p!.recorded_by === user.id) fail("A different person must check a payment you recorded.");
    await d.exec(
      "UPDATE artisan_payouts SET status = ?, verified_by = ?, verified_at = UTC_TIMESTAMP(6), decision_note = ? WHERE id = ?",
      [approve ? "verified" : "rejected", user.id, reason || null, id],
    );
    if (approve) {
      const [s] = await d.rows<{
        total: string | null;
        covered: string | null;
        currency: string;
        refs: string | null;
        rem: string;
      }>(
        `SELECT (SELECT SUM(le.signed_minor) FROM settlement_lines sl JOIN ledger_entries le ON le.id = sl.ledger_id WHERE sl.batch_id = b.id) AS total,
                (SELECT SUM(gbp_covered_minor) FROM artisan_payouts WHERE settlement_id = b.id AND status = 'verified') AS covered,
                (SELECT GROUP_CONCAT(transaction_ref SEPARATOR ', ') FROM artisan_payouts WHERE settlement_id = b.id AND status = 'verified') AS refs,
                (SELECT reference FROM partner_remittances WHERE id = ?) AS rem,
                b.currency
           FROM settlement_batches b WHERE b.id = ? FOR UPDATE`,
        [p!.remittance_id, p!.settlement_id],
      );
      const total = Number(s?.total ?? 0);
      const [count] = await d.rows<{ n: number }>(
        "SELECT COUNT(*) AS n FROM artisan_payouts WHERE settlement_id = ? AND status = 'verified'",
        [p!.settlement_id],
      );
      if (Number(s?.covered ?? 0) + PENNY * Number(count?.n ?? 1) >= total) {
        await d.exec(
          "UPDATE settlement_batches SET status = 'paid' WHERE id = ? AND status = 'remitted'",
          [p!.settlement_id],
        );
        await d.exec(
          "INSERT INTO supplier_settlement_payments (id, artisan_id, batch_id, currency, amount_minor, mode, payment_reference, operation_id, recorded_by) VALUES (?,?,?,?,?, 'recorded', ?,?,?)",
          [
            randomUUID(),
            p!.artisan_id,
            p!.settlement_id,
            s!.currency,
            total,
            `${s!.rem} · ${p!.settlement_id.slice(0, 8)} · ${s!.refs ?? ""}`.slice(0, 180),
            randomUUID(),
            user.id,
          ],
        );
        await notify(d, p!.artisan_id, "settlement.paid");
        paidBatch = p!.settlement_id;
      }
    }
    await audit(
      d,
      user.id,
      null,
      approve ? "payout.verify" : "payout.reject",
      "artisan_payout",
      id,
      "success",
    );
  });
  if (paidBatch) {
    const { settlementChanged } = await import("./notifications");
    void settlementChanged(paidBatch, "paid");
  }
}

// ------------------------------------------------------------------ reads
export async function remittanceOverview(user: User) {
  const isFinance = can(user, "finance") || user.role === "owner";
  const isPartner = can(user, "ops.payouts");
  if (!isFinance && !isPartner) fail("You do not have permission to view this.");
  const q = db();
  const remittances = await q.rows<{
    id: string;
    reference: string;
    period_month: string;
    status: string;
    bank_reference: string | null;
    sent_on: string | null;
    evidence_media_id: string | null;
    note: string | null;
    approved: number;
  }>(
    `SELECT id, reference, period_month, status, bank_reference, DATE_FORMAT(sent_on, '%Y-%m-%d') AS sent_on, evidence_media_id, note,
            approved_by IS NOT NULL AS approved
       FROM partner_remittances ${isFinance ? "" : "WHERE status IN ('sent','reconciled')"} ORDER BY created_at DESC LIMIT 60`,
  );
  const ids = remittances.map((r) => r.id);
  const items = ids.length
    ? await q.rows<{
        remittance_id: string;
        item_type: string;
        item_id: string;
        amount_minor: string;
        label: string;
      }>(
        `SELECT remittance_id, item_type, item_id, amount_minor, label FROM partner_remittance_items WHERE remittance_id IN (${ids.map(() => "?").join(",")})`,
        ids,
      )
    : [];
  const settlementIds = items.filter((i) => i.item_type === "settlement").map((i) => i.item_id);
  const settlements = settlementIds.length
    ? await q.rows<{ id: string; status: string; artisan: string; public_ref: string | null }>(
        `SELECT b.id, b.status, ap.display_name AS artisan, ap.public_ref FROM settlement_batches b
           JOIN artisan_profiles ap ON ap.organisation_id = b.artisan_id WHERE b.id IN (${settlementIds.map(() => "?").join(",")})`,
        settlementIds,
      )
    : [];
  const payouts = settlementIds.length
    ? await q.rows<{
        id: string;
        settlement_id: string;
        amount_lkr_minor: string;
        gbp_covered_minor: string;
        lkr_per_gbp: string;
        method: string;
        paid_on: string;
        transaction_ref: string;
        evidence_media_id: string | null;
        status: string;
        decision_note: string | null;
        recorded_by: string;
      }>(
        `SELECT id, settlement_id, amount_lkr_minor, gbp_covered_minor, lkr_per_gbp, method, DATE_FORMAT(paid_on, '%Y-%m-%d') AS paid_on,
                transaction_ref, evidence_media_id, status, decision_note, recorded_by
           FROM artisan_payouts WHERE settlement_id IN (${settlementIds.map(() => "?").join(",")}) ORDER BY created_at`,
        settlementIds,
      )
    : [];
  const sById = new Map(settlements.map((s) => [s.id, s]));
  return {
    canPrepare: isFinance,
    isOwner: user.role === "owner",
    canRecordPayouts: user.role === "owner" || isPartner,
    me: user.id,
    remittances: remittances.map((r) => {
      const mine = items.filter((i) => i.remittance_id === r.id);
      const total = (t: string) =>
        mine.filter((i) => i.item_type === t).reduce((a, i) => a + Number(i.amount_minor), 0);
      return {
        id: r.id,
        reference: r.reference,
        month: r.period_month,
        status: r.status,
        bankReference: r.bank_reference,
        sentOn: r.sent_on,
        evidenceId: r.evidence_media_id,
        note: r.note,
        artisanMinor: total("settlement"),
        feesMinor: total("fee"),
        expensesMinor: total("expense"),
        totalMinor: mine.reduce((a, i) => a + Number(i.amount_minor), 0),
        // The partner sees its own fees and expenses but only artisan names and amounts, never UK pricing.
        items: mine
          .filter((i) => isFinance || i.item_type === "settlement")
          .map((i) => {
            const s = sById.get(i.item_id);
            const ps = payouts.filter((p) => p.settlement_id === i.item_id);
            const verified = ps
              .filter((p) => p.status === "verified")
              .reduce((a, p) => a + Number(p.gbp_covered_minor), 0);
            const pending = ps
              .filter((p) => p.status === "recorded")
              .reduce((a, p) => a + Number(p.gbp_covered_minor), 0);
            return {
              type: i.item_type,
              id: i.item_id,
              label: i.label,
              amountMinor: Number(i.amount_minor),
              artisan: s ? `${s.artisan}${s.public_ref ? ` (${s.public_ref})` : ""}` : null,
              settlementStatus: s?.status ?? null,
              verifiedMinor: verified,
              pendingMinor: pending,
              outstandingMinor:
                i.item_type === "settlement" ? Math.max(Number(i.amount_minor) - verified, 0) : 0,
              payouts: ps.map((p) => ({
                id: p.id,
                amountLkrMinor: Number(p.amount_lkr_minor),
                gbpCoveredMinor: Number(p.gbp_covered_minor),
                rate: Number(p.lkr_per_gbp),
                method: p.method,
                paidOn: p.paid_on,
                reference: p.transaction_ref,
                evidenceId: p.evidence_media_id,
                status: p.status,
                note: p.decision_note,
                recordedByMe: p.recorded_by === user.id,
              })),
            };
          }),
      };
    }),
  };
}

/** Evidence files (transfer slips, payout receipts) for finance, the owner and the partner's payment staff. */
export async function openEvidence(user: User, mediaId: string) {
  if (!can(user, "finance") && !can(user, "ops.payouts") && user.role !== "owner")
    fail("File not found.");
  const [r] = await db().rows<{ mime_type: string; bytes: Buffer }>(
    `SELECT m.mime_type, b.bytes FROM media_assets m JOIN media_blobs b ON b.media_id = m.id
      WHERE m.id = ? AND (EXISTS (SELECT 1 FROM artisan_payouts p WHERE p.evidence_media_id = m.id)
                       OR EXISTS (SELECT 1 FROM partner_remittances r WHERE r.evidence_media_id = m.id))`,
    [mediaId],
  );
  if (!r) fail("File not found.");
  await tx((d) => audit(d, user.id, null, "evidence.open", "media", mediaId, "success"));
  return { mime: r!.mime_type, base64: r!.bytes.toString("base64") };
}

/** An artisan's own verified payments (LKR), for their statement. Never other artisans', never UK figures. */
export async function artisanPayoutsFor(artisanId: string) {
  return (
    await db()
      .rows<{
        paid_on: string;
        amount_lkr_minor: string;
        method: string;
        transaction_ref: string;
        settlement_id: string;
      }>(
        `SELECT DATE_FORMAT(paid_on, '%Y-%m-%d') AS paid_on, amount_lkr_minor, method, transaction_ref, settlement_id
           FROM artisan_payouts WHERE artisan_id = ? AND status = 'verified' ORDER BY paid_on DESC LIMIT 100`,
        [artisanId],
      )
      .catch(() => [])
  ).map((p) => ({
    paidOn: p.paid_on,
    amountLkrMinor: Number(p.amount_lkr_minor),
    method: p.method,
    reference: p.transaction_ref,
    settlementId: p.settlement_id,
  }));
}
