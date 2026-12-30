// Supplier (artisan) accounts, applications, agreements, product submissions and messages.
// Every supplier-side function takes the signed-in User and scopes every query to user.organisationId;
// no supplier function accepts an organisation id from the browser.
import { createHash, randomUUID } from "node:crypto";
import { passwordHash } from "../../backend/auth";
import { audit, type User } from "./auth";
import { can, canAny } from "../lib/permissions";
import { CatalogueError, invalidateCatalogue, sniffImage } from "./catalogue";
import { artisanPagesReady } from "./artisan-pages";
import { db, tx, type Db } from "./db";

const fail = (m: string): never => {
  throw new CatalogueError(m);
};
const text = (v: unknown, name: string, max: number, required = true): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) fail(`${name} is required.`);
  if (s.length > max) fail(`${name} is too long (maximum ${max} characters).`);
  return s;
};
const LOCALES = ["en", "si", "ta"] as const;
type Locale = (typeof LOCALES)[number];
const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
const sha = (v: string) => createHash("sha256").update(v).digest();

export function requireSupplier(user: User | null): User {
  if (!user || user.role !== "supplier") fail("Please sign in with your supplier account.");
  return user!;
}
/** Gives an artisan their public reference (HS-XXXXXXXX, derived from the internal id, never the NIC). */
export async function ensurePublicRef(d: Db, org: string) {
  await d.exec(
    "UPDATE artisan_profiles SET public_ref = CONCAT('HS-', UPPER(SUBSTRING(REPLACE(organisation_id, '-', ''), 1, 8))) WHERE organisation_id = ? AND public_ref IS NULL",
    [org],
  );
}

export async function notify(
  d: Db,
  org: string,
  key: string,
  params: Record<string, string | number> = {},
) {
  await d.exec(
    "INSERT INTO notifications (id, organisation_id, message_key, safe_parameters) VALUES (?,?,?,?)",
    [randomUUID(), org, key, JSON.stringify(params)],
  );
}

// ---------------- registration ----------------
export type ProfileInput = {
  displayName: string;
  legalName: string;
  tradingName: string;
  brandName: string;
  district: string;
  phone: string;
  craft: string;
  registrationRef: string;
  story: string;
  locale: string;
  publicConsent: boolean;
};

function profileFields(p: ProfileInput) {
  const locale = (LOCALES as readonly string[]).includes(p.locale) ? (p.locale as Locale) : "en";
  return {
    displayName: text(p.displayName, "Your name or workshop name", 180),
    legalName: text(p.legalName, "Legal name", 180, false),
    tradingName: text(p.tradingName, "Trading name", 180, false),
    brandName: text(p.brandName, "Brand name", 180, false),
    district: text(p.district, "District", 100, false),
    phone: text(p.phone, "Phone", 40, false),
    craft: text(p.craft, "Craft", 120, false),
    registrationRef: text(p.registrationRef, "Business registration number", 120, false),
    story: text(p.story, "Your story", 4000, false),
    locale,
    publicConsent: p.publicConsent === true,
  };
}

export async function registerSupplier(
  emailInput: string,
  password: string,
  profile: ProfileInput,
  identity?: { nic: string; dob: string; fullName: string },
): Promise<void> {
  const email = String(emailInput ?? "")
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    fail("Enter a valid email address.");
  if (typeof password !== "string" || password.length < 12 || Buffer.byteLength(password) > 256)
    fail("Use a password of at least 12 characters.");
  const f = profileFields(profile);
  const hash = await passwordHash(password);
  await tx(async (d) => {
    const [taken] = await d.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM accounts WHERE email = ?",
      [email],
    );
    // Same message whether or not the email exists, so registration cannot be used to discover accounts.
    if (Number(taken?.n))
      fail("We could not create that account. If you already registered, please sign in.");
    const org = randomUUID(),
      account = randomUUID();
    await d.exec(
      "INSERT INTO organisations (id, kind, name, status, mode) VALUES (?, 'artisan', ?, 'pending', 'verified')",
      [org, f.displayName],
    );
    await d.exec(
      "INSERT INTO accounts (id, email, password_hash, status, locale) VALUES (?,?,?, 'active', ?)",
      [account, email, hash, f.locale],
    );
    await d.exec(
      "INSERT INTO memberships (account_id, organisation_id, role_code, status) VALUES (?,?, 'supplier', 'active')",
      [account, org],
    );
    await d.exec(
      `INSERT INTO artisan_profiles (organisation_id, display_name, country, verification_status, legal_name, trading_name, brand_name, district,
                  preferred_language, private_contact, business_registration_ref, story, craft, attribution_consent_at)
                  VALUES (?,?, 'LK', 'unverified', ?,?,?,?,?,?,?,?,?, ${f.publicConsent ? "UTC_TIMESTAMP(6)" : "NULL"})`,
      [
        org,
        f.displayName,
        f.legalName || null,
        f.tradingName || null,
        f.brandName || null,
        f.district || null,
        f.locale,
        JSON.stringify({ phone: f.phone }),
        f.registrationRef || null,
        f.story || null,
        f.craft || null,
      ],
    );
    await d.exec(
      "INSERT INTO supplier_applications (id, artisan_id, revision, status, application_snapshot) VALUES (?,?,1,'draft',?)",
      [randomUUID(), org, JSON.stringify({ ...f, phone: undefined })],
    );
    if (identity?.nic) {
      const { attachSelfIdentity } = await import("./srilanka");
      await attachSelfIdentity(
        d,
        account,
        org,
        identity.nic,
        identity.dob,
        identity.fullName || f.legalName || f.displayName,
      );
    }
    await audit(d, account, org, "supplier.register", "organisation", org, "success");
  });
}

// ---------------- supplier self-service ----------------
export async function updateOwnProfile(user: User, profile: ProfileInput): Promise<void> {
  requireSupplier(user);
  const f = profileFields(profile);
  await tx(async (d) => {
    await d.exec(
      `UPDATE artisan_profiles SET display_name = ?, legal_name = ?, trading_name = ?, brand_name = ?, district = ?, preferred_language = ?,
                  private_contact = ?, business_registration_ref = ?, story = ?, craft = ?,
                  attribution_consent_at = ${f.publicConsent ? "COALESCE(attribution_consent_at, UTC_TIMESTAMP(6))" : "NULL"}
                  WHERE organisation_id = ?`,
      [
        f.displayName,
        f.legalName || null,
        f.tradingName || null,
        f.brandName || null,
        f.district || null,
        f.locale,
        JSON.stringify({ phone: f.phone }),
        f.registrationRef || null,
        f.story || null,
        f.craft || null,
        user.organisationId,
      ],
    );
    await d.exec("UPDATE accounts SET locale = ? WHERE id = ?", [f.locale, user.id]);
    // Withdrawing permission takes their public page down; only the Super Admin can publish it again.
    if (!f.publicConsent && (await artisanPagesReady()))
      await d.exec(
        "UPDATE artisan_pages SET status = 'draft', version = version + 1 WHERE organisation_id = ? AND status = 'published'",
        [user.organisationId],
      );
    await audit(
      d,
      user.id,
      user.organisationId,
      "supplier.profile_update",
      "organisation",
      user.organisationId,
      "success",
    );
  });
  invalidateCatalogue();
}

/** `identityVerifiedInPerson`: assisted onboarding, where an operations officer checked the NIC in person. */
export async function submitApplication(
  user: User,
  identityVerifiedInPerson = false,
): Promise<void> {
  requireSupplier(user);
  await tx(async (d) => {
    const [a] = await d.rows<{ id: string; status: string }>(
      "SELECT id, status FROM supplier_applications WHERE artisan_id = ? ORDER BY revision DESC LIMIT 1 FOR UPDATE",
      [user.organisationId],
    );
    if (!a || !["draft", "additional-information"].includes(a.status))
      fail("Your application has already been sent.");
    const [docs] = await d.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM supplier_verification_documents WHERE artisan_id = ? AND application_id = ?",
      [user.organisationId, a!.id],
    );
    if (!Number(docs?.n) && !identityVerifiedInPerson)
      fail("Please upload at least one identity or business document first.");
    const [p] = await d.rows<Record<string, unknown>>(
      "SELECT display_name, legal_name, trading_name, brand_name, district, business_registration_ref, craft, story FROM artisan_profiles WHERE organisation_id = ?",
      [user.organisationId],
    );
    await d.exec(
      "UPDATE supplier_applications SET status = 'submitted', submitted_at = UTC_TIMESTAMP(6), application_snapshot = ? WHERE id = ?",
      [JSON.stringify(p ?? {}), a!.id],
    );
    await d.exec(
      "INSERT INTO supplier_application_events (id, artisan_id, application_id, actor_id, previous_status, next_status) VALUES (?,?,?,?,?, 'submitted')",
      [randomUUID(), user.organisationId, a!.id, user.id, a!.status],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "supplier.application_submit",
      "supplier_application",
      a!.id,
      "success",
    );
  });
}

const MAX_FILE = 4 * 1024 * 1024;
function sniffDocument(bytes: Buffer): string | null {
  return (
    sniffImage(bytes) ??
    (bytes.subarray(0, 5).toString("latin1") === "%PDF-" ? "application/pdf" : null)
  );
}

/** Identity/business documents are stored privately and never served publicly. */
export async function uploadVerificationDocument(
  user: User,
  kind: string,
  base64: string,
): Promise<void> {
  requireSupplier(user);
  const docKind = text(kind, "Document type", 60);
  const bytes = Buffer.from(base64, "base64");
  if (!bytes.length || bytes.length > MAX_FILE) fail("Files must be smaller than 4 MB.");
  const mime = sniffDocument(bytes) ?? fail("Upload a PDF, JPEG, PNG or WebP file.");
  await tx(async (d) => {
    const [a] = await d.rows<{ id: string }>(
      "SELECT id FROM supplier_applications WHERE artisan_id = ? ORDER BY revision DESC LIMIT 1",
      [user.organisationId],
    );
    if (!a) fail("Application not found.");
    const media = randomUUID();
    await d.exec(
      "INSERT INTO media_assets (id, organisation_id, storage_key, mime_type, sha256, byte_size, status) VALUES (?,?,?,?,?,?, 'private')",
      [
        media,
        user.organisationId,
        `db:${media}`,
        mime,
        createHash("sha256").update(bytes).digest("hex"),
        bytes.length,
      ],
    );
    await d.exec("INSERT INTO media_blobs (media_id, bytes) VALUES (?,?)", [media, bytes]);
    await d.exec(
      "INSERT INTO supplier_verification_documents (id, artisan_id, application_id, media_id, document_kind, verification_status) VALUES (?,?,?,?,?, 'pending')",
      [randomUUID(), user.organisationId, a!.id, media, docKind],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "supplier.document_upload",
      "media",
      media,
      "success",
      { kind: docKind },
    );
  });
}

export async function acceptAgreement(user: User, agreementId: string): Promise<void> {
  requireSupplier(user);
  await tx(async (d) => {
    const [a] = await d.rows<{ terms_hash: Buffer }>(
      "SELECT terms_hash FROM agreement_versions WHERE id = ? AND artisan_id = ? FOR UPDATE",
      [agreementId, user.organisationId],
    );
    if (!a) fail("Agreement not found.");
    const [done] = await d.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM agreement_acceptances WHERE agreement_id = ? AND side = 'supplier'",
      [agreementId],
    );
    if (Number(done?.n)) fail("You have already accepted this agreement.");
    await d.exec(
      "INSERT INTO agreement_acceptances (id, artisan_id, agreement_id, actor_id, accepted_at, accepted_hash, side) VALUES (?,?,?,?, UTC_TIMESTAMP(6), ?, 'supplier')",
      [randomUUID(), user.organisationId, agreementId, user.id, a!.terms_hash],
    );
    await d.exec(
      `UPDATE agreement_versions SET signed_at = UTC_TIMESTAMP(6) WHERE id = ? AND artisan_id = ?
                  AND (SELECT COUNT(*) FROM agreement_acceptances x WHERE x.agreement_id = agreement_versions.id) = 2`,
      [agreementId, user.organisationId],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "agreement.accept",
      "agreement",
      agreementId,
      "success",
      { side: "supplier" },
    );
  });
}

export type SubmissionInput = {
  title: string;
  description: string;
  collection: string;
  materials: string;
  dimensions: string;
  proposedMinor: number;
  currency: string;
  quantity: number;
  /** Weight of one piece in grams (optional). */
  weightG?: number;
  colour?: string;
  /** Production lead time in days (optional). */
  leadTimeDays?: number;
};

/** A supplier proposes a product: it is created as "submitted" and never published without admin approval. */
/** Same product names from different suppliers stay distinct: the page address and SKU carry the product's own id. */
export const productSlug = (title: string, productId: string) =>
  `${slugify(title) || "product"}-${productId.slice(0, 6)}`;
export const supplierSku = (productId: string) => `SUP-${productId.slice(0, 8).toUpperCase()}`;

export async function submitProduct(user: User, input: SubmissionInput): Promise<string> {
  requireSupplier(user);
  const title = text(input.title, "Product name", 180),
    description = text(input.description, "Description", 5000);
  const materials = text(input.materials, "Materials", 600, false)
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean)
    .slice(0, 20);
  const dimensions = text(input.dimensions, "Size", 255, false);
  if (
    !Number.isSafeInteger(input.proposedMinor) ||
    input.proposedMinor <= 0 ||
    input.proposedMinor > 100_000_000
  )
    fail("Enter your price.");
  if (!Number.isSafeInteger(input.quantity) || input.quantity < 1 || input.quantity > 100_000)
    fail("Enter how many pieces you can supply.");
  const currency = ["LKR", "GBP", "USD"].includes(input.currency)
    ? input.currency
    : fail("Choose a currency.");
  return tx(async (d) => {
    const [o] = await d.rows<{ status: string }>("SELECT status FROM organisations WHERE id = ?", [
      user.organisationId,
    ]);
    if (o?.status !== "approved")
      fail("You can submit products once your supplier account is approved.");
    const [col] = await d.rows<{ id: string }>("SELECT id FROM collections WHERE slug = ?", [
      input.collection,
    ]);
    if (!col) fail("Choose a collection.");
    const product = randomUUID(),
      variant = randomUUID(),
      submission = randomUUID();
    const slug = productSlug(title, product);
    await d.exec(
      "INSERT INTO products (id, artisan_id, collection_id, slug, status, mode) VALUES (?,?,?,?, 'submitted', 'verified')",
      [product, user.organisationId, col!.id, slug],
    );
    await d.exec(
      "INSERT INTO product_translations (product_id, locale, title, description) VALUES (?, 'en', ?, ?)",
      [product, title, description],
    );
    await d.exec(
      "INSERT INTO product_details (product_id, locale, short_text, materials, dimensions) VALUES (?, 'en', ?, ?, ?)",
      [product, description.slice(0, 200), JSON.stringify(materials), dimensions || null],
    );
    await d.exec(
      "INSERT INTO variants (id, artisan_id, product_id, sku, attributes, weight_g) VALUES (?,?,?,?, '{}', ?)",
      [
        variant,
        user.organisationId,
        product,
        supplierSku(product),
        Number.isSafeInteger(input.weightG) &&
        (input.weightG ?? 0) > 0 &&
        (input.weightG ?? 0) < 1_000_000
          ? input.weightG!
          : null,
      ],
    );
    await d.exec(
      `INSERT INTO supplier_product_submissions (id, artisan_id, product_id, variant_id, revision, proposed_minor, currency, declared_quantity, proposed_details, status, submitted_by)
                  VALUES (?,?,?,?,1,?,?,?,?, 'submitted', ?)`,
      [
        submission,
        user.organisationId,
        product,
        variant,
        input.proposedMinor,
        currency,
        input.quantity,
        JSON.stringify({
          title,
          materials,
          dimensions,
          colour: text(input.colour ?? "", "Colour", 80, false) || undefined,
          leadTimeDays:
            Number.isSafeInteger(input.leadTimeDays) &&
            input.leadTimeDays! > 0 &&
            input.leadTimeDays! <= 365
              ? input.leadTimeDays
              : undefined,
        }),
        // The person who pressed submit: the artisan, or the operations employee acting for them.
        user.id,
      ],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "submission.create",
      "product",
      product,
      "success",
    );
    return product;
  });
}

/** Supplier photos stay private (status "pending") until an administrator approves the product. */
export async function addSubmissionPhoto(
  user: User,
  productId: string,
  base64: string,
): Promise<void> {
  requireSupplier(user);
  const bytes = Buffer.from(base64, "base64");
  if (!bytes.length || bytes.length > MAX_FILE) fail("Photos must be smaller than 4 MB.");
  const mime = sniffImage(bytes) ?? fail("Only JPEG, PNG or WebP photos can be uploaded.");
  await tx(async (d) => {
    const [p] = await d.rows<{ status: string }>(
      "SELECT status FROM products WHERE id = ? AND artisan_id = ? FOR UPDATE",
      [productId, user.organisationId],
    );
    if (!p) fail("Product not found.");
    if (!["submitted", "changes-requested", "under-review"].includes(p!.status))
      fail("Photos can only be added while the product is being reviewed.");
    const media = randomUUID();
    await d.exec(
      "INSERT INTO media_assets (id, organisation_id, storage_key, mime_type, sha256, byte_size, status) VALUES (?,?,?,?,?,?, 'pending')",
      [
        media,
        user.organisationId,
        `db:${media}`,
        mime,
        createHash("sha256").update(bytes).digest("hex"),
        bytes.length,
      ],
    );
    await d.exec("INSERT INTO media_blobs (media_id, bytes) VALUES (?,?)", [media, bytes]);
    const [o] = await d.rows<{ n: number }>(
      "SELECT COALESCE(MAX(sort_order) + 1, 0) AS n FROM product_media WHERE product_id = ?",
      [productId],
    );
    await d.exec(
      "INSERT INTO product_media (product_id, artisan_id, media_id, sort_order) VALUES (?,?,?,?)",
      [productId, user.organisationId, media, Number(o?.n ?? 0)],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "submission.photo",
      "product",
      productId,
      "success",
    );
  });
}

/** Image bytes for the owner of the media or for staff; never public. */
export async function privateMedia(
  user: User,
  mediaId: string,
): Promise<{ mime: string; base64: string }> {
  const ops =
    !can(user, "suppliers") &&
    canAny(user, ["ops.artisans", "ops.products", "ops.shipments", "ops.receiving"]);
  const staff = can(user, "suppliers") || ops;
  const [r] = await db().rows<{
    mime_type: string;
    bytes: Buffer;
    organisation_id: string;
    org_kind: string;
  }>(
    "SELECT m.mime_type, b.bytes, m.organisation_id, o.kind AS org_kind FROM media_assets m JOIN media_blobs b ON b.media_id = m.id JOIN organisations o ON o.id = m.organisation_id WHERE m.id = ?",
    [mediaId],
  );
  // Sri Lanka operations may open artisan files only, never customer or company files.
  if (
    !r ||
    (!staff && r.organisation_id !== user.organisationId) ||
    (ops && r.org_kind !== "artisan")
  )
    fail("File not found.");
  if (staff) {
    // Every staff view of an artisan's private file (identity documents included) is recorded.
    await tx((d) =>
      audit(d, user.id, r!.organisation_id, "media.private-view", "media", mediaId, "success"),
    );
  }
  return { mime: r!.mime_type, base64: r!.bytes.toString("base64") };
}

export async function sendMessage(user: User, body: string, artisanId?: string): Promise<void> {
  const message = text(body, "Message", 4000);
  const isStaff = can(user, "suppliers");
  const artisan = isStaff
    ? (artisanId ?? fail("Choose a supplier."))
    : requireSupplier(user).organisationId;
  await tx(async (d) => {
    const [exists] = await d.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM artisan_profiles WHERE organisation_id = ?",
      [artisan],
    );
    if (!Number(exists?.n)) fail("Supplier not found.");
    await d.exec(
      "INSERT INTO supplier_messages (id, artisan_id, author_id, from_side, body) VALUES (?,?,?,?,?)",
      [randomUUID(), artisan, user.id, isStaff ? "platform" : "supplier", message],
    );
    if (isStaff) await notify(d, artisan, "message.new");
  });
}

// ---------------- supplier dashboard (read only, own records only) ----------------
export async function supplierDashboard(user: User) {
  requireSupplier(user);
  const org = user.organisationId;
  const q = db();
  await ensurePublicRef(q, org);
  const [profile] = await q.rows<Record<string, unknown>>(
    `SELECT ap.display_name, ap.legal_name, ap.trading_name, ap.brand_name, ap.district, ap.preferred_language, ap.private_contact, ap.business_registration_ref,
            ap.story, ap.craft, ap.attribution_consent_at, ap.verification_status, o.status AS org_status, ap.public_ref,
            (SELECT ai.identity_status FROM artisan_identities ai WHERE ai.organisation_id = ap.organisation_id) AS identity_status
       FROM artisan_profiles ap JOIN organisations o ON o.id = ap.organisation_id WHERE ap.organisation_id = ?`,
    [org],
  );
  const [application] = await q.rows<{ id: string; status: string; submitted_at: Date | null }>(
    "SELECT id, status, submitted_at FROM supplier_applications WHERE artisan_id = ? ORDER BY revision DESC LIMIT 1",
    [org],
  );
  const documents = await q.rows<{
    document_kind: string;
    verification_status: string;
    created_at: Date;
  }>(
    "SELECT document_kind, verification_status, created_at FROM supplier_verification_documents WHERE artisan_id = ? ORDER BY created_at DESC",
    [org],
  );
  const agreements = await q.rows<{
    id: string;
    version_number: number;
    arrangement: string;
    currency: string;
    effective_from: Date;
    signed_at: Date | null;
    terms_snapshot: unknown;
    supplier_accepted: number;
  }>(
    `SELECT a.id, a.version_number, a.arrangement, a.currency, a.effective_from, a.signed_at, a.terms_snapshot,
            (SELECT COUNT(*) FROM agreement_acceptances x WHERE x.agreement_id = a.id AND x.side = 'supplier') AS supplier_accepted
       FROM agreement_versions a WHERE a.artisan_id = ? ORDER BY a.version_number DESC`,
    [org],
  );
  // Products: only the supplier's own proposal and agreed price. UK selling prices are deliberately not selected.
  const products = await q.rows<{
    id: string;
    title: string;
    status: string;
    proposed_minor: string | null;
    proposed_currency: string | null;
    declared_quantity: number | null;
    agreed_minor: string | null;
    agreed_currency: string | null;
    available: string | null;
    sold: string | null;
    reserved: string | null;
    feedback: string | null;
    photo: string | null;
  }>(
    `SELECT p.id, t.title, p.status, s.proposed_minor, s.currency AS proposed_currency, s.declared_quantity,
            (SELECT spa.unit_minor FROM supplier_price_agreements spa JOIN variants v ON v.id = spa.variant_id
              WHERE v.product_id = p.id AND spa.artisan_id = ? AND (spa.effective_until IS NULL OR spa.effective_until > UTC_TIMESTAMP(6)) ORDER BY spa.effective_from DESC LIMIT 1) AS agreed_minor,
            (SELECT spa.currency FROM supplier_price_agreements spa JOIN variants v ON v.id = spa.variant_id
              WHERE v.product_id = p.id AND spa.artisan_id = ? ORDER BY spa.effective_from DESC LIMIT 1) AS agreed_currency,
            (SELECT SUM(b.available_qty) FROM inventory_lots l JOIN lot_balances b ON b.lot_id = l.id JOIN variants v ON v.id = l.variant_id WHERE v.product_id = p.id AND l.artisan_id = ?) AS available,
            (SELECT SUM(b.sold_qty) FROM inventory_lots l JOIN lot_balances b ON b.lot_id = l.id JOIN variants v ON v.id = l.variant_id WHERE v.product_id = p.id AND l.artisan_id = ?) AS sold,
            (SELECT SUM(b.reserved_qty) FROM inventory_lots l JOIN lot_balances b ON b.lot_id = l.id JOIN variants v ON v.id = l.variant_id WHERE v.product_id = p.id AND l.artisan_id = ?) AS reserved,
            (SELECT e.reason FROM product_approval_events e WHERE e.submission_id = s.id AND e.artisan_id = ? ORDER BY e.created_at DESC LIMIT 1) AS feedback,
            (SELECT pm.media_id FROM product_media pm WHERE pm.product_id = p.id AND pm.artisan_id = p.artisan_id ORDER BY pm.sort_order LIMIT 1) AS photo
       FROM products p JOIN product_translations t ON t.product_id = p.id AND t.locale = 'en'
       LEFT JOIN supplier_product_submissions s ON s.product_id = p.id AND s.artisan_id = p.artisan_id
      WHERE p.artisan_id = ? ORDER BY p.updated_at DESC`,
    [org, org, org, org, org, org, org],
  );
  const shipments = await q.rows<{
    id: string;
    status: string;
    tracking_ref: string | null;
    received_at: Date | null;
    created_at: Date;
  }>(
    `SELECT c.id, c.status, s.tracking_ref, s.received_at, c.created_at FROM consignments c LEFT JOIN inbound_shipments s ON s.consignment_id = c.id AND s.artisan_id = c.artisan_id
      WHERE c.artisan_id = ? ORDER BY c.created_at DESC LIMIT 100`,
    [org],
  );
  const earnings = await q.rows<{
    month: string;
    currency: string;
    quantity: string;
    amount_minor: string;
  }>(
    `SELECT DATE_FORMAT(earned_on, '%Y-%m') AS month, currency, SUM(quantity) AS quantity, SUM(quantity * agreed_unit_minor) AS amount_minor
       FROM supplier_earning_events WHERE artisan_id = ? GROUP BY month, currency ORDER BY month DESC`,
    [org],
  );
  const settlements = await q.rows<{
    id: string;
    period_start: Date;
    period_end: Date;
    currency: string;
    status: string;
    paid_minor: string | null;
  }>(
    `SELECT b.id, b.period_start, b.period_end, b.currency, b.status,
            (SELECT SUM(p.amount_minor) FROM supplier_settlement_payments p WHERE p.batch_id = b.id AND p.artisan_id = b.artisan_id) AS paid_minor
       FROM settlement_batches b WHERE b.artisan_id = ? ORDER BY b.period_end DESC`,
    [org],
  );
  const notifications = await q.rows<{
    id: string;
    message_key: string;
    safe_parameters: unknown;
    read_at: Date | null;
    created_at: Date;
  }>(
    "SELECT id, message_key, safe_parameters, read_at, created_at FROM notifications WHERE organisation_id = ? ORDER BY created_at DESC LIMIT 50",
    [org],
  );
  const messages = await q.rows<{ from_side: string; body: string; created_at: Date }>(
    "SELECT from_side, body, created_at FROM supplier_messages WHERE artisan_id = ? ORDER BY created_at DESC LIMIT 100",
    [org],
  );
  const withParents = await (await import("./catalogue")).collectionsHaveParents();
  const collections = await q.rows<{ slug: string; title: string }>(
    withParents
      ? `SELECT c.slug, CONCAT(COALESCE(CONCAT(pt.title, ' › '), ''), t.title) AS title
           FROM collections c JOIN collection_translations t ON t.collection_id = c.id AND t.locale = 'en'
           LEFT JOIN collection_translations pt ON pt.collection_id = c.parent_id AND pt.locale = 'en'
          WHERE c.status IN ('published','upcoming') ORDER BY c.sort_order`
      : "SELECT c.slug, t.title FROM collections c JOIN collection_translations t ON t.collection_id = c.id AND t.locale = 'en' WHERE c.status IN ('published','upcoming') ORDER BY c.sort_order",
  );
  const iso = (v: Date | null) => (v ? v.toISOString() : null);
  // Balance = earnings at the agreed supplier price minus settlement payments already recorded.
  // Uses only the artisan's own earning events (never the business ledger, margins or retail prices).
  const outstanding = await q.rows<{ currency: string; amount_minor: string }>(
    `SELECT e.currency, SUM(e.quantity * e.agreed_unit_minor) - COALESCE((SELECT SUM(p.amount_minor) FROM supplier_settlement_payments p WHERE p.artisan_id = e.artisan_id AND p.currency = e.currency), 0) AS amount_minor
       FROM supplier_earning_events e WHERE e.artisan_id = ? GROUP BY e.artisan_id, e.currency`,
    [org],
  );
  const { stockLifecycle } = await import("./srilanka");
  const lifecycle = await stockLifecycle(org);
  // Goods received from this artisan at a Sri Lanka collection centre (only their own).
  const collected = await db()
    .rows<{
      label_code: string;
      title: string;
      collected_on: string;
      quantity: number;
      damaged_qty: number;
      passed_qty: number | null;
      shipped_qty: number;
    }>(
      `SELECT gl.label_code, t.title, DATE_FORMAT(gc.collected_on, '%Y-%m-%d') AS collected_on, gl.quantity, gl.damaged_qty, gl.passed_qty, gl.shipped_qty
         FROM goods_collection_lines gl JOIN goods_collections gc ON gc.id = gl.collection_id JOIN variants v ON v.id = gl.variant_id
         JOIN product_translations t ON t.product_id = v.product_id AND t.locale = 'en'
        WHERE gc.artisan_id = ? ORDER BY gc.collected_on DESC LIMIT 100`,
      [org],
    )
    .catch(() => []);
  return {
    profile: profile ? plainProfile(profile) : null,
    application: application
      ? { status: application.status, submittedAt: iso(application.submitted_at) }
      : null,
    documents: documents.map((x) => ({
      kind: x.document_kind,
      status: x.verification_status,
      uploadedAt: iso(x.created_at),
    })),
    agreements: agreements.map((a) => ({
      id: a.id,
      version: Number(a.version_number),
      arrangement: a.arrangement,
      currency: a.currency,
      effectiveFrom: iso(a.effective_from),
      signedAt: iso(a.signed_at),
      terms: termsOf(a.terms_snapshot),
      supplierAccepted: Number(a.supplier_accepted) > 0,
    })),
    products: products.map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      proposedMinor: num(p.proposed_minor),
      proposedCurrency: p.proposed_currency,
      declaredQuantity: p.declared_quantity === null ? null : Number(p.declared_quantity),
      agreedMinor: num(p.agreed_minor),
      agreedCurrency: p.agreed_currency,
      available: Number(p.available ?? 0),
      sold: Number(p.sold ?? 0),
      reserved: Number(p.reserved ?? 0),
      feedback: p.feedback,
      photo: p.photo ?? null,
    })),
    shipments: shipments.map((s) => ({
      id: s.id,
      status: s.status,
      trackingRef: s.tracking_ref,
      receivedAt: iso(s.received_at),
      createdAt: iso(s.created_at),
    })),
    earnings: earnings.map((e) => ({
      month: e.month,
      currency: e.currency,
      quantity: Number(e.quantity),
      amountMinor: Number(e.amount_minor),
    })),
    settlements: settlements.map((s) => ({
      id: s.id,
      periodStart: iso(s.period_start),
      periodEnd: iso(s.period_end),
      currency: s.currency,
      status: s.status,
      paidMinor: num(s.paid_minor) ?? 0,
    })),
    notifications: notifications.map((n) => ({
      id: n.id,
      key: n.message_key,
      read: !!n.read_at,
      createdAt: iso(n.created_at),
    })),
    messages: messages.map((m) => ({
      fromSide: m.from_side,
      body: m.body,
      createdAt: iso(m.created_at),
    })),
    collections,
    lifecycle,
    outstanding: outstanding.map((o) => ({
      currency: o.currency,
      amountMinor: Number(o.amount_minor),
    })),
    payouts: await (await import("./partner")).artisanPayoutsFor(org),
    collected: collected.map((c) => ({
      label: c.label_code,
      title: c.title,
      date: c.collected_on,
      received: Number(c.quantity),
      damaged: Number(c.damaged_qty),
      passed: c.passed_qty === null ? null : Number(c.passed_qty),
      shipped: Number(c.shipped_qty),
    })),
  };
}
/** Converts a profile row to plain text values; the private contact JSON is reduced to the phone number. */
function plainProfile(p: Record<string, unknown>): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const [k, v] of Object.entries(p)) {
    if (k === "private_contact") continue;
    out[k] = v === null || v === undefined ? null : v instanceof Date ? v.toISOString() : String(v);
  }
  out["phone"] = phoneOf(p["private_contact"]);
  return out;
}
const num = (v: string | null) => (v === null || v === undefined ? null : Number(v));
const phoneOf = (v: unknown) => {
  try {
    const o = typeof v === "string" ? JSON.parse(v) : v;
    return typeof o?.phone === "string" ? o.phone : "";
  } catch {
    return "";
  }
};
const termsOf = (v: unknown) => {
  try {
    const o = typeof v === "string" ? JSON.parse(v) : v;
    return typeof o?.text === "string" ? o.text : "";
  } catch {
    return "";
  }
};

export async function markNotificationsRead(user: User): Promise<void> {
  requireSupplier(user);
  await db().exec(
    "UPDATE notifications SET read_at = UTC_TIMESTAMP(6) WHERE organisation_id = ? AND read_at IS NULL",
    [user.organisationId],
  );
}

// ---------------- administration ----------------
function requireAdmin(user: User): User {
  if (!can(user, "suppliers")) fail("You do not have permission to do that.");
  return user;
}

export async function adminSuppliers(user: User) {
  requireAdmin(user);
  const suppliers = await db().rows<{
    id: string;
    name: string;
    status: string;
    mode: string;
    application: string | null;
    email: string | null;
    district: string | null;
    pending: number;
    unread: number;
  }>(
    `SELECT o.id, ap.display_name AS name, o.status, o.mode,
            (SELECT a.status FROM supplier_applications a WHERE a.artisan_id = o.id ORDER BY a.revision DESC LIMIT 1) AS application,
            (SELECT ac.email FROM memberships m JOIN accounts ac ON ac.id = m.account_id WHERE m.organisation_id = o.id AND m.role_code = 'supplier' LIMIT 1) AS email,
            ap.district,
            (SELECT COUNT(*) FROM supplier_product_submissions s WHERE s.artisan_id = o.id AND s.status IN ('submitted','under-review')) AS pending,
            (SELECT COUNT(*) FROM supplier_messages sm WHERE sm.artisan_id = o.id AND sm.from_side = 'supplier' AND sm.read_at IS NULL) AS unread
       FROM organisations o JOIN artisan_profiles ap ON ap.organisation_id = o.id ORDER BY o.created_at DESC`,
  );
  return suppliers.map((s) => ({ ...s, pending: Number(s.pending), unread: Number(s.unread) }));
}

export async function adminSupplierDetail(user: User, artisanId: string) {
  requireAdmin(user);
  const q = db();
  const [profile] = await q.rows<Record<string, unknown>>(
    `SELECT ap.*, o.status AS org_status, o.mode FROM artisan_profiles ap JOIN organisations o ON o.id = ap.organisation_id WHERE ap.organisation_id = ?`,
    [artisanId],
  );
  if (!profile) fail("Supplier not found.");
  const documents = await q.rows<{
    id: string;
    media_id: string;
    document_kind: string;
    verification_status: string;
    created_at: Date;
  }>(
    "SELECT id, media_id, document_kind, verification_status, created_at FROM supplier_verification_documents WHERE artisan_id = ? ORDER BY created_at DESC",
    [artisanId],
  );
  const [application] = await q.rows<{ id: string; status: string }>(
    "SELECT id, status FROM supplier_applications WHERE artisan_id = ? ORDER BY revision DESC LIMIT 1",
    [artisanId],
  );
  const events = await q.rows<{
    next_status: string;
    reason: string | null;
    created_at: Date;
    email: string;
  }>(
    `SELECT e.next_status, e.reason, e.created_at, a.email FROM supplier_application_events e JOIN accounts a ON a.id = e.actor_id
      WHERE e.artisan_id = ? ORDER BY e.created_at DESC LIMIT 50`,
    [artisanId],
  );
  const agreements = await q.rows<{
    id: string;
    version_number: number;
    arrangement: string;
    currency: string;
    signed_at: Date | null;
    accepted: number;
  }>(
    `SELECT a.id, a.version_number, a.arrangement, a.currency, a.signed_at, (SELECT COUNT(*) FROM agreement_acceptances x WHERE x.agreement_id = a.id) AS accepted
       FROM agreement_versions a WHERE a.artisan_id = ? ORDER BY a.version_number DESC`,
    [artisanId],
  );
  const submissions = await q.rows<{
    id: string;
    product_id: string;
    title: string;
    status: string;
    proposed_minor: string;
    currency: string;
    declared_quantity: number;
    media: string | null;
  }>(
    `SELECT s.id, s.product_id, t.title, s.status, s.proposed_minor, s.currency, s.declared_quantity,
            (SELECT GROUP_CONCAT(pm.media_id ORDER BY pm.sort_order) FROM product_media pm WHERE pm.product_id = s.product_id) AS media
       FROM supplier_product_submissions s JOIN product_translations t ON t.product_id = s.product_id AND t.locale = 'en'
      WHERE s.artisan_id = ? ORDER BY s.created_at DESC`,
    [artisanId],
  );
  const messages = await q.rows<{ from_side: string; body: string; created_at: Date }>(
    "SELECT from_side, body, created_at FROM supplier_messages WHERE artisan_id = ? ORDER BY created_at DESC LIMIT 100",
    [artisanId],
  );
  await q.exec(
    "UPDATE supplier_messages SET read_at = UTC_TIMESTAMP(6) WHERE artisan_id = ? AND from_side = 'supplier' AND read_at IS NULL",
    [artisanId],
  );
  const iso = (v: Date | null) => (v ? v.toISOString() : null);
  const { password_hash: _drop, ...safeProfile } = profile as Record<string, unknown>;
  void _drop;
  return {
    profile: plainProfile(safeProfile),
    application: application ?? null,
    events: events.map((e) => ({
      status: e.next_status,
      reason: e.reason,
      at: iso(e.created_at),
      by: e.email,
    })),
    documents: documents.map((x) => ({
      id: x.id,
      mediaId: x.media_id,
      kind: x.document_kind,
      status: x.verification_status,
      uploadedAt: iso(x.created_at),
    })),
    agreements: agreements.map((a) => ({
      id: a.id,
      version: Number(a.version_number),
      arrangement: a.arrangement,
      currency: a.currency,
      signedAt: iso(a.signed_at),
      acceptances: Number(a.accepted),
    })),
    submissions: submissions.map((s) => ({
      id: s.id,
      productId: s.product_id,
      title: s.title,
      status: s.status,
      proposedMinor: Number(s.proposed_minor),
      currency: s.currency,
      quantity: Number(s.declared_quantity),
      media: s.media ? s.media.split(",") : [],
    })),
    messages: messages.map((m) => ({
      fromSide: m.from_side,
      body: m.body,
      createdAt: iso(m.created_at),
    })),
  };
}

const DECISIONS: Record<string, { app: string | null; org: string | null; note: string }> = {
  approve: { app: "approved", org: "approved", note: "application.approved" },
  reject: { app: "rejected", org: "pending", note: "application.rejected" },
  "request-info": {
    app: "additional-information",
    org: null,
    note: "application.more_information",
  },
  suspend: { app: null, org: "suspended", note: "account.suspended" },
  reinstate: { app: null, org: "approved", note: "account.reinstated" },
};

export async function decideSupplier(
  user: User,
  artisanId: string,
  decision: string,
  reasonInput: string,
  delegatedToHead = false,
): Promise<void> {
  if (!(
    delegatedToHead &&
    user.role === "sl_head" &&
    ["approve", "request-info", "reject"].includes(decision)
  ))
    requireAdmin(user);
  if (decision === "approve") {
    const [idn] = await db().rows<{ identity_status: string }>(
      "SELECT identity_status FROM artisan_identities WHERE organisation_id = ?",
      [artisanId],
    );
    if (idn && idn.identity_status !== "verified")
      fail("Verify this artisan's identity before approving them.");
  }
  const [org] = await db().rows<{ status: string }>(
    "SELECT status FROM organisations WHERE id = ? AND kind = 'artisan'",
    [artisanId],
  );
  if (org?.status === "archived")
    fail("This supplier record is archived (demonstration) and cannot be changed.");
  const rule = DECISIONS[decision] ?? fail("Unknown decision.");
  const reason = text(
    reasonInput,
    "Reason",
    2000,
    decision !== "approve" && decision !== "reinstate",
  );
  await tx(async (d) => {
    const [a] = await d.rows<{ id: string; status: string }>(
      "SELECT id, status FROM supplier_applications WHERE artisan_id = ? ORDER BY revision DESC LIMIT 1 FOR UPDATE",
      [artisanId],
    );
    if (!a) fail("Supplier not found.");
    if (
      decision === "approve" &&
      !["submitted", "under-review", "additional-information"].includes(a!.status)
    )
      fail("Only a submitted application can be approved.");
    if (rule.app) {
      await d.exec("UPDATE supplier_applications SET status = ? WHERE id = ?", [rule.app, a!.id]);
      await d.exec(
        "INSERT INTO supplier_application_events (id, artisan_id, application_id, actor_id, previous_status, next_status, reason) VALUES (?,?,?,?,?,?,?)",
        [randomUUID(), artisanId, a!.id, user.id, a!.status, rule.app, reason || null],
      );
    }
    if (rule.org)
      await d.exec("UPDATE organisations SET status = ? WHERE id = ? AND kind = 'artisan'", [
        rule.org,
        artisanId,
      ]);
    if (decision === "approve") {
      await d.exec(
        "UPDATE artisan_profiles SET verification_status = 'verified' WHERE organisation_id = ?",
        [artisanId],
      );
      await d.exec(
        "UPDATE supplier_verification_documents SET verification_status = 'verified' WHERE artisan_id = ? AND verification_status = 'pending'",
        [artisanId],
      );
      // Public brand page only with the supplier's consent.
      const [p] = await d.rows<{
        name: string;
        brand: string | null;
        consent: Date | null;
        slug: string | null;
      }>(
        "SELECT display_name AS name, brand_name AS brand, attribution_consent_at AS consent, public_slug AS slug FROM artisan_profiles WHERE organisation_id = ?",
        [artisanId],
      );
      if (p?.consent && !p.slug)
        await d.exec("UPDATE artisan_profiles SET public_slug = ? WHERE organisation_id = ?", [
          `${slugify(p.brand || p.name) || "maker"}-${artisanId.slice(0, 4)}`,
          artisanId,
        ]);
    }
    await notify(d, artisanId, rule.note, reason ? { reason } : {});
    await audit(
      d,
      user.id,
      user.organisationId,
      `supplier.${decision}`,
      "organisation",
      artisanId,
      "success",
      reason ? { reason } : undefined,
    );
  });
  invalidateCatalogue();
}

export async function createAgreement(
  user: User,
  artisanId: string,
  input: { arrangement: string; currency: string; effectiveFrom: string; terms: string },
): Promise<void> {
  requireAdmin(user);
  const terms = text(input.terms, "Agreement terms", 20000);
  const arrangement = ["consignment", "purchase"].includes(input.arrangement)
    ? input.arrangement
    : fail("Choose consignment or purchase.");
  const currency = ["GBP", "LKR", "USD"].includes(input.currency)
    ? input.currency
    : fail("Choose a currency.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveFrom)) fail("Enter the start date.");
  await tx(async (d) => {
    const [o] = await d.rows<{ status: string }>(
      "SELECT status FROM organisations WHERE id = ? AND kind = 'artisan' FOR UPDATE",
      [artisanId],
    );
    if (o?.status !== "approved") fail("Approve the supplier before creating an agreement.");
    const [v] = await d.rows<{ n: number }>(
      "SELECT COALESCE(MAX(version_number), 0) + 1 AS n FROM agreement_versions WHERE artisan_id = ?",
      [artisanId],
    );
    const id = randomUUID();
    const snapshot = JSON.stringify({
      text: terms,
      arrangement,
      currency,
      effectiveFrom: input.effectiveFrom,
    });
    const hash = sha(snapshot);
    await d.exec(
      `INSERT INTO agreement_versions (id, artisan_id, version_number, terms_hash, currency, arrangement, effective_from, terms_snapshot)
                  VALUES (?,?,?,?,?,?,?,?)`,
      [
        id,
        artisanId,
        Number(v?.n ?? 1),
        hash,
        currency,
        arrangement,
        input.effectiveFrom,
        snapshot,
      ],
    );
    await d.exec(
      "INSERT INTO agreement_acceptances (id, artisan_id, agreement_id, actor_id, accepted_at, accepted_hash, side) VALUES (?,?,?,?, UTC_TIMESTAMP(6), ?, 'platform')",
      [randomUUID(), artisanId, id, user.id, hash],
    );
    await notify(d, artisanId, "agreement.ready");
    await audit(d, user.id, user.organisationId, "agreement.create", "agreement", id, "success", {
      arrangement,
      currency,
    });
  });
}

/** Approves (with the agreed supplier price), rejects or returns a product submission. Selling prices stay with House of Serendip. */
export async function decideSubmission(
  user: User,
  submissionId: string,
  decision: string,
  reasonInput: string,
  agreedMinor?: number,
): Promise<void> {
  requireAdmin(user);
  const reason = text(reasonInput, "Reason", 2000, decision !== "approve");
  await tx(async (d) => {
    const [s] = await d.rows<{
      artisan_id: string;
      product_id: string;
      variant_id: string;
      status: string;
      currency: string;
    }>(
      "SELECT artisan_id, product_id, variant_id, status, currency FROM supplier_product_submissions WHERE id = ? FOR UPDATE",
      [submissionId],
    );
    if (!s) fail("Submission not found.");
    if (!["submitted", "under-review", "changes-requested"].includes(s!.status))
      fail("This submission has already been decided.");
    let next: string;
    if (decision === "approve") {
      if (!Number.isSafeInteger(agreedMinor) || agreedMinor! <= 0)
        fail("Enter the agreed supplier price.");
      const [ag] = await d.rows<{ id: string; currency: string }>(
        "SELECT id, currency FROM agreement_versions WHERE artisan_id = ? AND signed_at IS NOT NULL AND (effective_until IS NULL OR effective_until >= CURDATE()) ORDER BY version_number DESC LIMIT 1",
        [s!.artisan_id],
      );
      if (!ag) fail("The supplier needs a signed agreement before products can be approved.");
      await d.exec(
        "UPDATE supplier_price_agreements SET effective_until = UTC_TIMESTAMP(6) WHERE artisan_id = ? AND variant_id = ? AND effective_until IS NULL",
        [s!.artisan_id, s!.variant_id],
      );
      await d.exec(
        `INSERT INTO supplier_price_agreements (id, artisan_id, agreement_id, variant_id, currency, unit_minor, effective_from) VALUES (?,?,?,?,?,?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 1 MICROSECOND))`,
        [randomUUID(), s!.artisan_id, ag!.id, s!.variant_id, ag!.currency, agreedMinor!],
      );
      await d.exec(
        "UPDATE media_assets m JOIN product_media pm ON pm.media_id = m.id SET m.status = 'approved' WHERE pm.product_id = ? AND m.status = 'pending'",
        [s!.product_id],
      );
      next = "approved";
      await d.exec(
        "UPDATE products SET status = 'approved', updated_at = UTC_TIMESTAMP(6) WHERE id = ?",
        [s!.product_id],
      );
    } else if (decision === "reject") {
      next = "rejected";
      await d.exec(
        "UPDATE products SET status = 'rejected', updated_at = UTC_TIMESTAMP(6) WHERE id = ?",
        [s!.product_id],
      );
    } else if (decision === "changes") {
      next = "changes-requested";
      await d.exec(
        "UPDATE products SET status = 'changes-requested', updated_at = UTC_TIMESTAMP(6) WHERE id = ?",
        [s!.product_id],
      );
    } else return fail("Unknown decision.");
    await d.exec("UPDATE supplier_product_submissions SET status = ? WHERE id = ?", [
      next,
      submissionId,
    ]);
    await d.exec(
      "INSERT INTO product_approval_events (id, artisan_id, submission_id, actor_id, decision, reason) VALUES (?,?,?,?,?,?)",
      [randomUUID(), s!.artisan_id, submissionId, user.id, next, reason || null],
    );
    await notify(d, s!.artisan_id, `submission.${next}`);
    await audit(
      d,
      user.id,
      user.organisationId,
      `submission.${next}`,
      "product",
      s!.product_id,
      "success",
      agreedMinor ? { agreedMinor } : undefined,
    );
  });
  invalidateCatalogue();
}
