// End-to-end business acceptance test against a REAL, isolated, throwaway MariaDB database.
// Runs only when HOS_E2E_DATABASE_URL points at a scratch database; skipped in the normal suite.
// It never touches production: every record here is a local test record in that scratch database.
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";

const URL_ = process.env["HOS_E2E_DATABASE_URL"];
if (URL_) {
  process.env["DATABASE_URL"] = URL_;
  process.env["HOS_APP_SECRET"] = "e2e-local-only-secret-0123456789abcdef0123456789abcdef";
}
// Requests are not available outside the web server: treat the caller as a normal browser request.
vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeader: () => undefined,
  getRequest: () => new Request("https://houseofserendip.com/"),
  setResponseHeader: () => undefined,
  getCookie: () => undefined,
  setCookie: () => undefined,
  deleteCookie: () => undefined,
}));

type Role =
  | "owner"
  | "staff"
  | "warehouse"
  | "finance"
  | "uk_staff"
  | "sl_head"
  | "sl_officer"
  | "supplier"
  | "retail"
  | "wholesale";
const ctx: Record<string, string> = {};
const users: Record<
  string,
  {
    id: string;
    email: string;
    role: Role;
    organisationId: string;
    organisationName: string;
    locale: "en";
  }
> = {};
const log: string[] = [];
const pass = (s: string) => log.push(`PASS ${s}`);

async function staff(key: string, role: Role, org: string, perms?: string[]) {
  const { db } = await import("@/server/db");
  const id = randomUUID();
  const email = `${key}@e2e.invalid`;
  await db().exec(
    "INSERT INTO accounts (id, email, password_hash, email_verified_at, status) VALUES (?,?, 'x', UTC_TIMESTAMP(6), 'active')",
    [id, email],
  );
  await db().exec(
    "INSERT INTO memberships (account_id, organisation_id, role_code, status) VALUES (?,?,?, 'active')",
    [id, org, role],
  );
  if (perms)
    for (const p of perms)
      await db().exec("INSERT INTO staff_permissions (account_id, permission) VALUES (?,?)", [
        id,
        p,
      ]);
  const { effectivePermissions } = await import("@/server/auth");
  users[key] = {
    id,
    email,
    role,
    organisationId: org,
    organisationName: "House of Serendip",
    locale: "en",
  };
  (users[key] as Record<string, unknown>)["permissions"] = await effectivePermissions(
    id,
    role as never,
  );
  return users[key]!;
}
const U = (k: string) => users[k] as never;
/** A plain 400×400 test photo (solid colour JPEG). */
const PHOTO =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAGQAZADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDxSiiiug8UKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooA/9k=";

describe.skipIf(!URL_)("business acceptance (real database, local test records)", () => {
  beforeAll(async () => {
    const { runPendingMigrations } = await import("@/server/migrations");
    const applied = await runPendingMigrations();
    expect(applied.length).toBe(16);
    const { db } = await import("@/server/db");
    const platform = randomUUID();
    await db().exec(
      "INSERT INTO organisations (id, kind, name, status, mode) VALUES (?, 'platform', 'House of Serendip', 'approved', 'verified')",
      [platform],
    );
    ctx["platform"] = platform;
    await staff("owner", "owner", platform);
    await staff("finance", "finance", platform);
    await staff("warehouse", "warehouse", platform);
    await staff("slhead", "sl_head", platform);
    await staff("sloff", "sl_officer", platform);
  }, 60_000);

  it("1. Super Admin set-up: collections, settings, delivery tariff", async () => {
    const { createCollections } = await import("@/server/catalogue");
    expect(await createCollections(U("owner"))).toBe(7);
    const { saveSettings, getSettings } = await import("@/server/settings");
    await saveSettings(U("owner"), {
      "delivery.tariff": JSON.stringify([
        { name: "Small parcel", maxWeightG: 2000, maxLengthCm: 45, priceMinor: 495 },
        { name: "Medium parcel", maxWeightG: 10000, maxLengthCm: 61, priceMinor: 895 },
      ]),
    });
    const s = await getSettings();
    expect(JSON.parse(s["delivery.tariff"])).toHaveLength(2);
    for (const k of [
      "artisanRegistration",
      "customerRegistration",
      "wholesaleApplications",
      "retailOrdering",
      "wholesaleOrdering",
      "onlinePayments",
    ] as const)
      expect(s[`launch.${k}`]).toBe("false");
    pass("collections created; delivery tariff saved; all six launch switches default off");
  });

  it("2. Sri Lanka: assisted artisan registration, identity check, consent, activation, NIC sign-in", async () => {
    const sl = await import("@/server/srilanka");
    const accountId = await sl.registerArtisanAssisted(U("sloff"), {
      fullName: "Test Artisan One",
      nic: "199012345678",
      dob: "1990-05-02",
      mobile: "+94 71 000 0000",
      email: "",
      address: "Test address, Galle",
      district: "Galle",
      province: "Southern",
      businessName: "Test Batik Works",
      businessReg: "",
      crafts: "Batik",
      language: "si",
    });
    ctx["artisanAccount"] = accountId;
    await sl.verifyIdentity(U("slhead"), accountId, "verified", "NIC card seen in person", "");
    await sl.recordConsent(U("sloff"), accountId, "privacy-2026-12");
    const code = await sl.issueActivationCode(U("slhead"), accountId);
    expect(code).toMatch(/\S{6,}/);
    const redeemed = await sl.redeemCode("199012345678", code, "Correct-horse-battery-9", "e2e");
    expect(redeemed).toBeTruthy();
    const { db } = await import("@/server/db");
    const [m] = await db().rows<{ organisation_id: string }>(
      "SELECT organisation_id FROM memberships WHERE account_id = ?",
      [accountId],
    );
    ctx["artisanOrg"] = m!.organisation_id;
    users["artisan"] = {
      id: accountId,
      email: "",
      role: "supplier",
      organisationId: m!.organisation_id,
      organisationName: "Test Batik Works",
      locale: "en",
    };
    // The NIC is stored only encrypted.
    const [raw] = await db().rows<Record<string, unknown>>(
      "SELECT * FROM artisan_identities WHERE account_id = ?",
      [accountId],
    );
    expect(JSON.stringify(raw)).not.toContain("199012345678");
    pass(
      "assisted registration, identity verification, consent, activation code and NIC sign-in; NIC stored encrypted only",
    );
  });

  it("3. Artisan approval, supplier agreement, product submission and approval at an agreed rate", async () => {
    const sup = await import("@/server/suppliers");
    const art = ctx["artisanOrg"]!;
    await sup.submitApplication(U("artisan"), true);
    await sup.decideSupplier(U("owner"), art, "approve", "", false);
    await sup.createAgreement(U("owner"), art, {
      arrangement: "consignment",
      currency: "GBP",
      effectiveFrom: "2026-12-01",
      terms: "Consignment supply. Test terms for the local acceptance test only.",
    });
    const { db: q } = await import("@/server/db");
    const [ag] = await q().rows<{ id: string }>(
      "SELECT id FROM agreement_versions WHERE artisan_id = ?",
      [art],
    );
    await sup.acceptAgreement(U("artisan"), ag!.id);
    const productId = await sup.submitProduct(U("artisan"), {
      title: "Test batik scarf",
      description: "Hand-waxed cotton batik scarf for the local acceptance test.",
      collection: "batik",
      materials: "Cotton",
      dimensions: "180 x 50 cm",
      proposedMinor: 1200,
      currency: "GBP",
      quantity: 20,
      weightG: 150,
    });
    const [sub] = await q().rows<{ id: string }>(
      "SELECT id FROM supplier_product_submissions WHERE product_id = ?",
      [productId],
    );
    const subId = sub!.id;
    await sup.decideSubmission(U("owner"), subId, "approve", "", 1000);
    const { db } = await import("@/server/db");
    const [p] = await db().rows<{ product_id: string; status: string }>(
      "SELECT product_id, status FROM supplier_product_submissions WHERE id = ?",
      [subId],
    );
    expect(p!.status).toBe("approved");
    ctx["product"] = p!.product_id;
    // The artisan dashboard shows their own agreed rate and never UK prices or margins.
    const dash = await sup.supplierDashboard(U("artisan"));
    expect(JSON.stringify(dash)).not.toMatch(/margin|landed|retail_minor|wholesale_minor/i);
    pass(
      "artisan approved; consignment agreement accepted; product submitted and approved at £10.00 agreed rate; dashboard hides UK pricing",
    );
  });

  it("4. Sri Lanka collection, inspection, goods received note, export shipment and dispatch", async () => {
    const sl = await import("@/server/srilanka");
    await sl.saveCollectionLocation(U("slhead"), {
      code: "GAL-01",
      name: "Galle collection centre",
      address: "Test address, Galle",
      contact: "",
      hours: "",
      instructions: "",
      active: true,
    });
    const { db } = await import("@/server/db");
    const [loc] = await db().rows<{ id: string }>(
      "SELECT id FROM locations WHERE code = 'LK-GAL-01'",
    );
    const importId = await sl.createShipmentSchedule(U("slhead"), {
      reference: "E2E-SHIP-01",
      mode: "air",
      deadline: "2027-01-10",
      plannedDispatch: "2027-01-15",
      eta: "2027-01-22",
      forwarder: "Test forwarder",
      cartons: 1,
      grossWeightG: 3500,
      packingNote: "",
      tracking: "",
    });
    ctx["import"] = importId;
    const collectionId = await sl.recordCollection(U("sloff"), {
      orgId: ctx["artisanOrg"]!,
      locationId: loc!.id,
      importId: "",
      date: "2027-01-05",
      note: "",
      operationId: randomUUID(),
      lines: [{ productId: ctx["product"]!, expected: 20, received: 20, damaged: 0 }],
    });
    const [line] = await db().rows<{ id: string }>(
      "SELECT id FROM goods_collection_lines WHERE collection_id = ?",
      [collectionId],
    );
    await sl.inspectCollectionLine(
      U("slhead"),
      line!.id,
      18,
      2,
      "2 with wax marks returned to artisan",
    );
    const grn = await sl.goodsReceivedNote(U("sloff"), collectionId);
    expect(JSON.stringify(grn)).toContain("Test Batik Works");
    await sl.addToExportShipment(U("slhead"), importId, ctx["product"]!, 18, 150, "6214.90");
    await sl.dispatchShipment(U("slhead"), importId, "2027-01-15");
    const [imp] = await db().rows<{ status: string }>(
      "SELECT status FROM import_shipments WHERE id = ?",
      [importId],
    );
    expect(imp!.status).toBe("dispatched");
    pass(
      "collection recorded (20), inspected (18 passed, 2 failed), GRN produced, 18 added to export shipment and dispatched",
    );
  });

  it("5. UK import: landed costs, approval by a second person, receiving, inspection, pricing and margins", async () => {
    const ops = await import("@/server/operations");
    const { db } = await import("@/server/db");
    const imp = ctx["import"]!;
    await expect(ops.setImportStatus(U("slhead"), imp, "received")).rejects.toThrow(/UK team/);
    await ops.setImportStatus(U("owner"), imp, "in-transit");
    await ops.setImportStatus(U("owner"), imp, "customs");
    const v = await ops.createCostVersion(U("owner"), imp, "actual");
    await ops.addExpense(U("owner"), imp, v, {
      kind: "freight",
      currency: "GBP",
      amountMinor: 2700,
      recoverableMinor: 0,
      method: "quantity",
      evidenceRef: "E2E-FREIGHT",
    });
    await ops.addExpense(U("owner"), imp, v, {
      kind: "import-vat",
      currency: "GBP",
      amountMinor: 3600,
      recoverableMinor: 3600,
      method: "value",
      evidenceRef: "E2E-C79",
    });
    await expect(
      ops.receiveGoods(U("warehouse"), imp, "GR-1", [
        { lineId: "x", received: 1, damaged: 0, missing: 0 },
      ]),
    ).rejects.toThrow(/Approve the landed costs/);
    await ops.approveCostVersion(U("finance"), v);
    const costs = await ops.landedCosts(db(), imp, v);
    // £10.00 agreed supplier rate + £27.00 freight shared over 18 units (£1.50); recoverable import VAT excluded.
    expect(costs).toHaveLength(1);
    expect(Math.round(Number((costs[0] as { landedUnitMinor: number }).landedUnitMinor))).toBe(
      1150,
    );
    const [line] = await db().rows<{ id: string }>(
      "SELECT id FROM import_shipment_lines WHERE import_id = ?",
      [imp],
    );
    await ops.receiveGoods(U("warehouse"), imp, "GR-E2E-1", [
      { lineId: line!.id, received: 18, damaged: 1, missing: 0 },
    ]);
    const [lot] = await db().rows<{ id: string }>(
      "SELECT l.id FROM inventory_lots l JOIN import_shipment_lines s ON s.variant_id = l.variant_id WHERE s.import_id = ? LIMIT 1",
      [imp],
    );
    ctx["lot"] = lot!.id;
    // UK quality inspection releases received units for sale.
    await ops.inspectLot(U("warehouse"), lot!.id, 17, 0);
    const [bal] = await db().rows<Record<string, number>>(
      "SELECT * FROM lot_balances WHERE lot_id = ?",
      [lot!.id],
    );
    log.push(`INFO lot balance after receiving: ${JSON.stringify(bal)}`);
    const m = ops.pricing(1150, 3000);
    expect(m).toMatchObject({ profitMinor: 1850 });
    expect(m.marginPct).toBeCloseTo(61.67, 1);
    expect(m.markupPct).toBeCloseTo(160.87, 1);
    const cat = await import("@/server/catalogue");
    await cat.setPrice(U("owner"), ctx["product"]!, "retail", 3000);
    await cat.setPrice(U("owner"), ctx["product"]!, "wholesale", 1800);
    const admin = await cat.adminCatalogue();
    const prod = admin.products.find((p) => p.id === ctx["product"])!;
    await cat.saveProduct(U("owner"), {
      id: prod.id,
      title: prod.title,
      description: prod.description,
      short: prod.short || "Batik scarf",
      variation: prod.variation || "",
      materials: prod.materials,
      dimensions: prod.dimensions || "180 x 50 cm",
      colours: prod.colours || "",
      collection: prod.collection,
      artisanId: ctx["artisanOrg"]!,
      featured: false,
      unique: false,
      parcel: { weightG: 200, lengthCm: 25, widthCm: 20, heightCm: 3 },
    });
    await cat.addProductImage(U("owner"), prod.id, PHOTO);
    await cat.setProductStatus(U("owner"), prod.id, "published");
    const after = (await cat.adminCatalogue()).products.find((p) => p.id === ctx["product"])!;
    expect(after.parcel).toEqual({ weightG: 200, lengthCm: 25, widthCm: 20, heightCm: 3 });
    pass(
      "in-transit/customs by UK only; landed cost £11.50/unit (supplier £10.00 + freight £1.50, recoverable VAT excluded) approved by finance; 18 received of which 1 damaged, 17 passed UK inspection; retail £30.00 = 61.67% margin / 160.87% markup; packed size saved; published",
    );
  });

  it("6. Retail customer: registration, sign-in, password reset, address, order with delivery, fulfilment, stock", async () => {
    const orders = await import("@/server/orders");
    const auth = await import("@/server/auth");
    const email = await import("@/server/email");
    const { db } = await import("@/server/db");
    const { createHash, randomBytes } = await import("node:crypto");
    await orders.registerCustomer(
      "retail",
      "buyer@e2e.invalid",
      "First-password-1234",
      "Test Buyer",
      "",
    );
    const [acc] = await db().rows<{ id: string }>(
      "SELECT id FROM accounts WHERE email = 'buyer@e2e.invalid'",
    );
    await expect(
      auth.login("buyer@e2e.invalid", "wrong-password-xyz", "", "e2e"),
    ).rejects.toThrow();
    // Account recovery: the request is recorded (email skipped locally: no key), then a reset link works once.
    await email.requestPasswordReset("buyer@e2e.invalid");
    const [logged] = await db()
      .rows<{ status: string }>(
        "SELECT status FROM email_outbox WHERE recipient = 'buyer@e2e.invalid' ORDER BY created_at DESC LIMIT 1",
      )
      .catch(() => [{ status: "n/a" }]);
    log.push(`INFO password-reset email record: ${logged?.status ?? "none"}`);
    const raw = randomBytes(32).toString("base64url");
    await db().exec(
      "INSERT INTO auth_challenges (token_hash, account_id, purpose, expires_at) VALUES (?,?, 'reset-password', DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 1 HOUR))",
      [createHash("sha256").update(raw).digest(), acc!.id],
    );
    await email.resetPassword(raw, "Second-password-5678");
    await expect(email.resetPassword(raw, "Third-password-9999")).rejects.toThrow();
    await expect(
      auth.login("buyer@e2e.invalid", "First-password-1234", "", "e2e"),
    ).rejects.toThrow();
    const session = await auth.login("buyer@e2e.invalid", "Second-password-5678", "", "e2e");
    const buyer = session.user;
    users["buyer"] = buyer as never;
    await db().exec("UPDATE accounts SET email_verified_at = UTC_TIMESTAMP(6) WHERE id = ?", [
      acc!.id,
    ]);
    await expect(
      orders.saveAddress(buyer, {
        name: "Test Buyer",
        line1: "1 Test St",
        line2: "",
        city: "Belfast",
        postcode: "BT1 1AA",
      }),
    ).rejects.toThrow(/England, Scotland and Wales/);
    const addr = await orders.saveAddress(buyer, {
      name: "Test Buyer",
      line1: "1 Test St",
      line2: "",
      city: "Glasgow",
      postcode: "G1 1AA",
    });
    const slug = (
      await db().rows<{ slug: string }>("SELECT slug FROM products WHERE id = ?", [ctx["product"]!])
    )[0]!.slug;
    ctx["slug"] = slug;
    const q = await orders.quoteBasket(buyer, [{ slug, quantity: 2 }]);
    log.push("INFO quote " + JSON.stringify(q));
    expect(q).toMatchObject({
      channel: "retail",
      goodsMinor: 6000,
      totalMinor: 6495,
      blocker: null,
    });
    const orderId = await orders.placeOrder(buyer, [{ slug, quantity: 2 }], addr);
    ctx["order"] = orderId;
    const [o] = await db().rows<{ status: string; shipping_minor: string }>(
      "SELECT status, shipping_minor FROM orders WHERE id = ?",
      [orderId],
    );
    expect(o).toMatchObject({ status: "awaiting-payment" });
    expect(Number(o!.shipping_minor)).toBe(495);
    await expect(orders.setOrderStatus(U("warehouse"), orderId, "paid", "", "")).rejects.toThrow(
      /Only the owner/,
    );
    await orders.setOrderStatus(U("owner"), orderId, "paid", "", "Bank transfer received (test)");
    for (const step of ["picking", "packed", "dispatched", "delivered"])
      await orders.setOrderStatus(
        U("warehouse"),
        orderId,
        step,
        step === "dispatched" ? "TRACK-E2E-1" : "",
        "",
      );
    const mine = await orders.myAccount(buyer);
    expect(mine.orders[0]).toMatchObject({
      status: "delivered",
      totalMinor: 6495,
      tracking: "TRACK-E2E-1",
    });
    const [bal] = await db().rows<{ available_qty: number; sold_qty: number }>(
      "SELECT available_qty, sold_qty FROM lot_balances WHERE lot_id = ?",
      [ctx["lot"]!],
    );
    expect(Number(bal!.sold_qty)).toBe(2);
    pass(
      "customer registered; wrong password refused; reset link works once and the old password stops working; NI address refused; £60.00 + £4.95 delivery = £64.95 order; paid → delivered with tracking; stock sold 2",
    );
  });

  it("7. Trade customer: application with business details, pending sign-in, manual approval, £150 minimum, trade order", async () => {
    const orders = await import("@/server/orders");
    const auth = await import("@/server/auth");
    const { db } = await import("@/server/db");
    await expect(
      orders.registerCustomer(
        "wholesale",
        "trade@e2e.invalid",
        "Trade-password-1234",
        "Test Buyer",
        "Test Gift Shop Ltd",
        {
          line1: "",
          city: "Edinburgh",
          postcode: "EH1 1AA",
          phone: "0131 000 0000",
          businessType: "Shop or boutique",
          website: "",
          companyNumber: "",
        },
      ),
    ).rejects.toThrow(/Business address/);
    await orders.registerCustomer(
      "wholesale",
      "trade@e2e.invalid",
      "Trade-password-1234",
      "Test Buyer",
      "Test Gift Shop Ltd",
      {
        line1: "2 Test Row",
        city: "Edinburgh",
        postcode: "EH1 1AA",
        phone: "0131 000 0000",
        businessType: "Shop or boutique",
        website: "example.invalid",
        companyNumber: "SC000000",
      },
    );
    const trade = (await auth.login("trade@e2e.invalid", "Trade-password-1234", "", "e2e")).user;
    await db().exec(
      "UPDATE accounts SET email_verified_at = UTC_TIMESTAMP(6) WHERE email = 'trade@e2e.invalid'",
    );
    const list = await orders.adminOrders(U("owner"));
    const app = list.trade.find((t) => t.legal_name === "Test Gift Shop Ltd")!;
    expect(app).toMatchObject({
      approval_status: "pending",
      emailVerified: true,
      details: {
        phone: "0131 000 0000",
        companyNumber: "SC000000",
        address: "2 Test Row, Edinburgh, EH1 1AA",
      },
    });
    expect((await orders.myAccount(trade)).trade).toMatchObject({ approval_status: "pending" });
    const addr = (await orders.myAccount(trade)).addresses[0]!.id;
    const slug = ctx["slug"]!;
    expect((await orders.quoteBasket(trade, [{ slug, quantity: 1 }])).channel).toBe("retail");
    await expect(orders.placeOrder(trade, [{ slug, quantity: 9 }], addr)).rejects.toThrow(
      /awaiting approval/,
    );
    await expect(orders.decideTradeAccount(U("warehouse"), app.id, true)).rejects.toThrow(
      /permission/,
    );
    await orders.decideTradeAccount(U("owner"), app.id, true);
    const small = await orders.quoteBasket(trade, [{ slug, quantity: 5 }]);
    expect(small).toMatchObject({ channel: "wholesale", goodsMinor: 9000 });
    expect(small.blocker).toMatch(/minimum trade order is £150.00.*£60.00 more/);
    await expect(orders.placeOrder(trade, [{ slug, quantity: 5 }], addr)).rejects.toThrow(
      /minimum trade order/,
    );
    const big = await orders.quoteBasket(trade, [{ slug, quantity: 9 }]);
    expect(big).toMatchObject({ goodsMinor: 16200, blocker: null });
    const orderId = await orders.placeOrder(trade, [{ slug, quantity: 9 }], addr);
    await orders.setOrderStatus(
      U("owner"),
      orderId,
      "paid",
      "",
      "Paid in full before dispatch (test)",
    );
    for (const step of ["picking", "packed", "dispatched", "delivered"])
      await orders.setOrderStatus(
        U("warehouse"),
        orderId,
        step,
        step === "dispatched" ? "TRACK-E2E-2" : "",
        "",
      );
    pass(
      `trade application stores business details (missing address refused); pending account signs in at retail prices and cannot order; warehouse cannot approve; owner approves; £90.00 refused under £150 minimum; £162.00 + £${(big.delivery.ok ? big.delivery.priceMinor / 100 : 0).toFixed(2)} delivery ordered, paid and delivered`,
    );
  });

  it("8. Monthly settlement, partner remittance, LKR artisan payouts, verification and reconciliation", async () => {
    const fin = await import("@/server/finance");
    const sl = await import("@/server/srilanka");
    const partner = await import("@/server/partner");
    const sup = await import("@/server/suppliers");
    const { db } = await import("@/server/db");
    const art = ctx["artisanOrg"]!;
    const month = new Date().toISOString().slice(0, 7);
    const batch = await fin.createSettlement(U("finance"), art, "GBP", month);
    const [tot] = await db().rows<{ t: string }>(
      "SELECT SUM(le.signed_minor) AS t FROM settlement_lines sl JOIN ledger_entries le ON le.id = sl.ledger_id WHERE sl.batch_id = ?",
      [batch],
    );
    // 11 units sold (2 retail + 9 trade) at the £10.00 agreed rate = £110.00, independent of selling price.
    expect(Number(tot!.t)).toBe(11000);
    await fin.approveSettlement(U("owner"), batch);
    await sl.addOpsExpense(U("sloff"), {
      category: "Domestic transport",
      description: "Galle to Colombo van (test)",
      amountMinor: 2500,
      currency: "GBP",
      date: `${month}-10`,
      receipt: "R-E2E-1",
      importId: "",
      receiptBase64: "",
    });
    const [exp] = await db().rows<{ id: string }>(
      "SELECT id FROM ops_expenses ORDER BY created_at DESC LIMIT 1",
    );
    await sl.decideOpsExpense(U("finance"), exp!.id, true, "");
    await sl.recordRemuneration(U("owner"), {
      kind: "management-fee",
      description: "Monthly management fee (test)",
      amountMinor: 5000,
      currency: "GBP",
      period: month,
      importId: "",
    });
    const [rem] = await db().rows<{ id: string }>(
      "SELECT id FROM partner_remuneration ORDER BY created_at DESC LIMIT 1",
    );
    const remId = rem!.id;
    await sl.progressRemuneration(U("owner"), remId, "approve", "");
    const remittance = await partner.prepareRemittance(U("finance"), month);
    let ov = await partner.remittanceOverview(U("finance"));
    const r0 = ov.remittances.find((r) => r.id === remittance)!;
    expect(r0).toMatchObject({
      artisanMinor: 11000,
      feesMinor: 5000,
      expensesMinor: 2500,
      totalMinor: 18500,
      status: "draft",
    });
    await expect(partner.approveRemittance(U("finance"), remittance)).rejects.toThrow(
      /Super Admin/,
    );
    await partner.approveRemittance(U("owner"), remittance);
    const send = {
      bankReference: "TT-E2E-1",
      sentOn: `${month}-20`,
      amountMinor: 18500,
      evidenceBase64: "",
    };
    await expect(partner.recordRemittanceSent(U("owner"), remittance, send)).rejects.toThrow(
      /agreement must be signed/,
    );
    const PDF = Buffer.from("%PDF-1.4\n% test agreement\n").toString("base64");
    await expect(
      partner.uploadBusinessDocument(U("owner"), {
        kind: "partner-agreement",
        title: "Partner agreement (test)",
        artisanId: "",
        status: "signed",
        signedOn: `${month}-01`,
        note: "",
        letterheadConfirmed: false,
        base64: PDF,
      }),
    ).rejects.toThrow(/letterhead/);
    const doc = await partner.uploadBusinessDocument(U("owner"), {
      kind: "partner-agreement",
      title: "Partner agreement (test)",
      artisanId: "",
      status: "signed",
      signedOn: `${month}-01`,
      note: "",
      letterheadConfirmed: true,
      base64: PDF,
    });
    await partner.setPartnerAgreement(U("owner"), "signed", doc);
    await partner.savePartner(U("owner"), {
      legalName: "Lakshan Expo Ceylon International (Pvt) Ltd",
      registrationNo: "PV00344273",
      registeredAddress: "No. 6A 1/1, Pirivena Mawatha, Mount Lavinia, 10370, Sri Lanka",
      role: "Operations",
      bankName: "Test Bank",
      bankAccountHolder: "Lakshan Expo Ceylon International (Pvt) Ltd",
      bankAccountLast4: "1234",
    });
    await expect(partner.recordRemittanceSent(U("owner"), remittance, send)).rejects.toThrow(
      /Verify the partner's business bank account/,
    );
    await partner.verifyPartner(U("owner"), "bank", true, "Bank letter and test transfer (test)");
    await expect(
      partner.recordRemittanceSent(U("owner"), remittance, { ...send, amountMinor: 18000 }),
    ).rejects.toThrow(/match the approved total/);
    await partner.recordRemittanceSent(U("owner"), remittance, send);
    const [b1] = await db().rows<{ status: string }>(
      "SELECT status FROM settlement_batches WHERE id = ?",
      [batch],
    );
    expect(b1!.status).toBe("remitted");
    expect((await sup.supplierDashboard(U("artisan"))).payouts).toHaveLength(0);
    // Partner pays the artisan in two instalments at 380 LKR/£.
    const EVID = Buffer.from("%PDF-1.4\n% bank slip\n").toString("base64");
    const p1 = await partner.recordArtisanPayout(U("slhead"), {
      settlementId: batch,
      amountLkrMinor: 2_280_000,
      lkrPerGbp: 380,
      method: "bank-transfer",
      paidOn: `${month}-21`,
      transactionRef: "BOC-E2E-1",
      evidenceBase64: EVID,
    });
    await expect(
      partner.recordArtisanPayout(U("slhead"), {
        settlementId: batch,
        amountLkrMinor: 3_800_000,
        lkrPerGbp: 380,
        method: "cash",
        paidOn: `${month}-21`,
        transactionRef: "CASH-X",
        evidenceBase64: EVID,
      }),
    ).rejects.toThrow(/more than the amount still owed/);
    await expect(partner.verifyArtisanPayout(U("slhead"), p1, true, "")).rejects.toThrow(
      /permission/,
    );
    await partner.verifyArtisanPayout(U("finance"), p1, true, "");
    const [b2] = await db().rows<{ status: string }>(
      "SELECT status FROM settlement_batches WHERE id = ?",
      [batch],
    );
    expect(b2!.status).toBe("remitted"); // £60.00 of £110.00 paid: not yet paid
    await expect(partner.reconcileRemittance(U("owner"), remittance)).rejects.toThrow(
      /not yet fully paid/,
    );
    const p2 = await partner.recordArtisanPayout(U("slhead"), {
      settlementId: batch,
      amountLkrMinor: 1_900_000,
      lkrPerGbp: 380,
      method: "mobile-wallet",
      paidOn: `${month}-22`,
      transactionRef: "EZ-E2E-2",
      evidenceBase64: EVID,
    });
    await partner.verifyArtisanPayout(U("finance"), p2, true, "");
    const [b3] = await db().rows<{ status: string }>(
      "SELECT status FROM settlement_batches WHERE id = ?",
      [batch],
    );
    expect(b3!.status).toBe("paid");
    await partner.reconcileRemittance(U("owner"), remittance);
    ov = await partner.remittanceOverview(U("finance"));
    expect(ov.remittances.find((r) => r.id === remittance)!.status).toBe("reconciled");
    const dash = await sup.supplierDashboard(U("artisan"));
    expect(dash.payouts.map((p) => p.amountLkrMinor).sort()).toEqual([1_900_000, 2_280_000]);
    const [fee] = await db().rows<{ status: string }>(
      "SELECT status FROM partner_remuneration WHERE id = ?",
      [remId],
    );
    expect(fee!.status).toBe("paid");
    const partnerView = await partner.remittanceOverview(U("slhead"));
    expect(partnerView.remittances[0]!.items.every((i) => i.type === "settlement")).toBe(true);
    pass(
      "settlement £110.00 (11 × £10.00 agreed rate); remittance £185.00 = artisans £110 + fee £50 + expense £25; finance cannot approve; transfer refused until agreement signed (letterhead required), bank verified and amount exact; settlement 'remitted' not paid; over-payment refused; recorder cannot verify; partial £60 keeps it unpaid; second payment completes it → paid; remittance reconciled; artisan sees both LKR payments; partner fee marked paid; partner sees artisan lines only",
    );
  });

  it("9. Staff invitation with authenticator, assisted recovery, reports, reconciliation, permissions, languages", async () => {
    const { db } = await import("@/server/db");
    const team = await import("@/server/team");
    const auth = await import("@/server/auth");
    const { createHmac } = await import("node:crypto");
    // Staff invitation: password + authenticator; sign-in needs the 6-digit code.
    const link = await team.inviteTeamMember(U("owner"), "new.finance@e2e.invalid", [
      "finance-officer",
    ]);
    const tokenMatch = /token=([A-Za-z0-9_-]+)/.exec(link) ?? /([A-Za-z0-9_-]{40,})/.exec(link);
    const token = tokenMatch![1]!;
    const setup = await team.startInvitation(token, "Finance-password-1234");
    const b32 = setup.secret;
    const bits = [...b32.replace(/=+$/, "")]
      .map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0"))
      .join("");
    const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
    const totp = (step: number) => {
      const msg = Buffer.alloc(8);
      msg.writeBigUInt64BE(BigInt(step));
      const h = createHmac("sha1", key).update(msg).digest();
      const o = h[h.length - 1]! & 15;
      return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
    };
    const step = Math.floor(Date.now() / 30_000);
    await team.confirmInvitation(token, totp(step - 1));
    await expect(
      auth.login("new.finance@e2e.invalid", "Finance-password-1234", "000000", "e2e"),
    ).rejects.toThrow();
    const staffSession = await auth.login(
      "new.finance@e2e.invalid",
      "Finance-password-1234",
      totp(step),
      "e2e",
    );
    expect(staffSession.user.role).toBe("finance");
    // Assisted recovery: an officer requests, the same person cannot approve, the head approves; new code works.
    const sl = await import("@/server/srilanka");
    await sl.requestAssistedRecovery(
      U("sloff"),
      ctx["artisanAccount"]!,
      "NIC card seen in person",
      "",
    );
    const [rec] = await db().rows<{ id: string }>(
      "SELECT id FROM assisted_recoveries ORDER BY created_at DESC LIMIT 1",
    );
    await expect(sl.decideAssistedRecovery(U("sloff"), rec!.id, true, "")).rejects.toThrow();
    const code = await sl.decideAssistedRecovery(U("slhead"), rec!.id, true, "");
    expect(code).toBeTruthy();
    expect(await sl.redeemCode("199012345678", code!, "Recovered-password-42", "e2e")).toBeTruthy();
    // Reports: revenue £222.00 (£60 retail + £162 trade), cost of sales 11 × £11.50 = £126.50.
    const fin = await import("@/server/finance");
    const month = new Date().toISOString().slice(0, 7);
    const sum = await fin.financeSummary(U("finance"), `${month}-01`, `${month}-31`);
    log.push(`INFO finance summary ${JSON.stringify(sum)}`);
    // Expenses: £25.00 Sri Lanka operations + £50.00 partner management fee → net profit £20.50.
    expect(sum).toMatchObject({
      revenueMinor: 22200,
      costOfSalesMinor: 12650,
      grossProfitMinor: 9550,
      expensesMinor: 7500,
    });
    // Delivery charged on dispatched orders is now shown separately and included in net profit.
    const [ship] = await (
      await import("@/server/db")
    )
      .db()
      .rows<{ s: string | null }>(
        "SELECT SUM(shipping_minor) AS s FROM orders WHERE mode = 'verified' AND status IN ('dispatched','delivered')",
      );
    expect(sum.deliveryNetMinor).toBe(Number(ship?.s ?? 0));
    expect(sum.netProfitMinor).toBe(2050 + sum.deliveryNetMinor);
    const rec2 = await fin.reconcile(U("finance"));
    log.push(`INFO reconciliation ${JSON.stringify(rec2).slice(0, 400)}`);
    const { executiveOverview } = await import("@/server/executive");
    const ex = await executiveOverview(U("owner"));
    log.push(`INFO executive overview keys ${Object.keys(ex).join(",")}`);
    const dash = await sl.operationsDashboard(U("slhead"));
    expect(dash).toBeTruthy();
    // Permissions are enforced server-side.
    await expect(fin.financeSummary(U("sloff"), `${month}-01`, `${month}-31`)).rejects.toThrow();
    await expect(
      import("@/server/partner").then((p) => p.partnerRecord(U("artisan"))),
    ).rejects.toThrow();
    await expect(
      import("@/server/partner").then((p) => p.listBusinessDocuments(U("artisan"))),
    ).rejects.toThrow();
    await expect(
      import("@/server/orders").then((o) => o.adminOrders(U("buyer"))),
    ).rejects.toThrow();
    await expect(
      import("@/server/operations").then((o) => o.approveCostVersion(U("warehouse"), "x")),
    ).rejects.toThrow();
    // Every artisan and operations word exists in English, Sinhala and Tamil.
    const sc = await import("@/modules/artisan/supplier-copy");
    const oc = await import("@/modules/operations/ops-copy");
    const missing: string[] = [];
    for (const lang of ["en", "si", "ta"] as const) {
      const t = sc.supplierText(lang);
      for (const k of Object.keys((sc as unknown as { W?: object }).W ?? {}))
        if (!t(k as never)) missing.push(`artisan ${lang} ${k}`);
      const o = oc.opsText(lang);
      for (const k of ["artisanPayments", "businessDocuments", "remuneration"] as const)
        if (!o(k as never)) missing.push(`ops ${lang} ${k}`);
      for (const st of ["remitted", "paid", "approved"])
        if (sc.statusText(lang, st) === st) missing.push(`status ${lang} ${st}`);
    }
    expect(missing).toEqual([]);
    pass(
      "staff invite → password + authenticator; wrong code refused, correct code signs in; assisted recovery needs head approval, new code works; finance summary revenue £222.00, cost of sales £126.50, gross profit £95.50, expenses £75.00 (incl. £50 partner fee), net profit £20.50; reconciliation, executive and operations dashboards load; officer/artisan/customer/warehouse refused restricted actions; artisan and ops wording present in English, Sinhala and Tamil",
    );
    // Print the acceptance log.
    (await import("node:fs")).writeFileSync(
      process.env["HOS_E2E_LOG"] ?? "/tmp/hos-e2e-log.txt",
      log.join("\n") + "\n",
    );
  });

  it("10. Collections: new collections, subcollections, reorder, safeguards, storefront, submissions and sitemap", async () => {
    const cat = await import("@/server/catalogue");
    const { db } = await import("@/server/db");
    const admin0 = await cat.adminCatalogue();
    const slugs = admin0.collections.map((c) => c.slug);
    for (const s of [
      "coconut-shell-crafts",
      "coir-natural-fibre",
      "traditional-masks",
      "brass-metalwork",
      "lace-embroidery",
      "paper-stationery",
      "bags-accessories",
      "gifts-gift-sets",
      "clothing",
    ])
      expect(slugs).toContain(s);
    expect(admin0.collections.filter((c) => c.products > 0).map((c) => c.slug)).toEqual(["batik"]);
    const sub = await cat.createCollection(U("owner"), {
      title: "Coconut Shell Bowls",
      slug: "",
      introduction: "Bowls",
      description: "Bowls shaped from coconut shell.",
      status: "upcoming",
      parentSlug: "coconut-shell-crafts",
    });
    expect(sub).toBe("coconut-shell-bowls");
    await expect(
      cat.createCollection(U("owner"), {
        title: "Coconut Shell Bowls",
        slug: "",
        introduction: "x",
        description: "x",
        status: "draft",
        parentSlug: "",
      }),
    ).rejects.toThrow(/already uses/);
    await expect(
      cat.saveCollection(U("owner"), "coconut-shell-crafts", {
        title: "Coconut Shell Crafts",
        introduction: "x",
        description: "x",
        status: "upcoming",
        parentSlug: "coconut-shell-bowls",
      }),
    ).rejects.toThrow(/inside itself/);
    await expect(
      cat.saveCollection(U("owner"), "coconut-shell-crafts", {
        title: "Coconut Shell Crafts",
        introduction: "Shaped from the coconut palm",
        description: "x",
        status: "archived",
      }),
    ).rejects.toThrow(/subcollections/);
    const before = (await cat.adminCatalogue()).collections.map((c) => c.slug);
    await cat.moveCollection(U("owner"), "gifts-gift-sets", "up");
    const after = (await cat.adminCatalogue()).collections.map((c) => c.slug);
    expect(after.indexOf("gifts-gift-sets")).toBe(before.indexOf("gifts-gift-sets") - 1);
    await cat.setCollectionImage(U("owner"), "traditional-masks", PHOTO);
    const pub = await cat.publicCatalogue();
    const bowls = pub!.collections.find((c) => c.slug === "coconut-shell-bowls")!;
    expect(bowls).toMatchObject({ parentSlug: "coconut-shell-crafts", status: "upcoming" });
    expect(pub!.collections.find((c) => c.slug === "traditional-masks")!.image).toMatch(/media/);
    const { collectionFamily, topCollections } = await import("@/modules/catalogue/collections");
    expect([...collectionFamily(pub!.collections, "coconut-shell-crafts")]).toEqual([
      "coconut-shell-crafts",
      "coconut-shell-bowls",
    ]);
    expect(topCollections(pub!.collections).map((c) => c.slug)).not.toContain(
      "coconut-shell-bowls",
    );
    // New, empty collections show no products (coming soon), and no fictional records were created.
    expect(pub!.products.filter((p) => p.category !== "batik")).toHaveLength(0);
    const [n] = await db().rows<{ n: number }>("SELECT COUNT(*) AS n FROM products");
    expect(Number(n!.n)).toBe(1);
    const dash = await (await import("@/server/suppliers")).supplierDashboard(U("artisan"));
    expect(dash.collections.map((c) => c.title)).toContain(
      "Coconut Shell Crafts › Coconut Shell Bowls",
    );
    const { sitemapXml } = await import("@/lib/discovery");
    const xml = sitemapXml(
      pub!.collections
        .filter((c) => c.status !== "archived" && c.status !== "draft")
        .map((c) => c.slug),
    );
    expect(xml).toContain("/collections/coconut-shell-bowls</loc>");
    expect(xml).toContain("/collections/lace-embroidery</loc>");
    pass(
      "8 new collections present (empty, coming soon; no products, prices or suppliers created); subcollection created with an automatic web address; duplicate address, nesting a collection inside its own subcollection and archiving a parent with visible subcollections all refused; reorder works; cover picture saved; storefront gets parent links, family filtering and top-level navigation; artisan form shows 'Coconut Shell Crafts › Coconut Shell Bowls'; sitemap lists new collections",
    );
  });

  it("11. Artisan self-registration online, approval, and a second artisan supplying the same collection", async () => {
    const sup = await import("@/server/suppliers");
    const auth = await import("@/server/auth");
    const cat = await import("@/server/catalogue");
    const { db } = await import("@/server/db");
    const profile = {
      displayName: "Test Weaver Two",
      legalName: "Test Weaver Two",
      tradingName: "",
      brandName: "",
      district: "Kandy",
      phone: "+94 77 000 0000",
      craft: "Batik",
      registrationRef: "",
      story: "",
      locale: "ta",
      publicConsent: false,
    };
    await expect(sup.registerSupplier("weaver2@e2e.invalid", "short", profile)).rejects.toThrow(
      /12 characters/,
    );
    await sup.registerSupplier("weaver2@e2e.invalid", "Weaver-password-2026", profile, {
      nic: "198561234567",
      dob: "1985-04-21",
      fullName: "Test Weaver Two",
    });
    await db().exec(
      "UPDATE accounts SET email_verified_at = UTC_TIMESTAMP(6) WHERE email = 'weaver2@e2e.invalid'",
    );
    const w = (await auth.login("weaver2@e2e.invalid", "Weaver-password-2026", "", "e2e")).user;
    expect(w.role).toBe("supplier");
    await expect(
      sup.submitProduct(w, {
        title: "x",
        description: "x",
        collection: "batik",
        materials: "",
        dimensions: "",
        proposedMinor: 900,
        currency: "GBP",
        quantity: 1,
      }),
    ).rejects.toThrow();
    await expect(sup.submitApplication(w, false)).rejects.toThrow(/document/);
    await sup.uploadVerificationDocument(w, "National identity card", PHOTO);
    await sup.submitApplication(w, false);
    await expect(
      sup.decideSupplier(U("owner"), w.organisationId, "approve", "", false),
    ).rejects.toThrow(/Verify this artisan's identity/);
    await (
      await import("@/server/srilanka")
    ).verifyIdentity(
      U("slhead"),
      w.id,
      "verified",
      "NIC checked against uploaded document and video call",
      "",
    );
    await sup.decideSupplier(U("owner"), w.organisationId, "approve", "", false);
    await sup.createAgreement(U("owner"), w.organisationId, {
      arrangement: "consignment",
      currency: "GBP",
      effectiveFrom: "2026-12-01",
      terms: "Consignment supply (local test).",
    });
    const [ag] = await db().rows<{ id: string }>(
      "SELECT id FROM agreement_versions WHERE artisan_id = ?",
      [w.organisationId],
    );
    await sup.acceptAgreement(w, ag!.id);
    const pid = await sup.submitProduct(w, {
      title: "Test batik cushion cover",
      description: "Batik cushion cover (local test).",
      collection: "batik",
      materials: "Cotton",
      dimensions: "45 x 45 cm",
      proposedMinor: 1500,
      currency: "GBP",
      quantity: 5,
    });
    const [sub] = await db().rows<{ id: string }>(
      "SELECT id FROM supplier_product_submissions WHERE product_id = ?",
      [pid],
    );
    await sup.decideSubmission(U("owner"), sub!.id, "approve", "", 1400);
    const batik = (await cat.adminCatalogue()).collections.find((c) => c.slug === "batik")!;
    expect(batik).toMatchObject({ products: 2, artisans: 2 });
    const prods = (await cat.adminCatalogue()).products.filter((p) => p.collection === "batik");
    expect(new Set(prods.map((p) => p.id)).size).toBe(2);
    expect(new Set(prods.map((p) => p.artisanId)).size).toBe(2);
    // Each artisan sees only their own products.
    const d1 = await sup.supplierDashboard(w);
    expect(JSON.stringify(d1)).not.toContain("Test batik scarf");
    pass(
      "online self-registration (weak password refused; NIC and date of birth captured); cannot submit products before approval; application refused until an ID document is uploaded, then submitted; approval refused until the Sri Lanka team verifies identity, then approved; agreement accepted; product approved at its own £14.00 rate; batik now has 2 products from 2 artisans with separate product IDs; each artisan sees only their own products",
    );
  });

  it("12. Returns, stock adjustments, stock count, refunds in reports and supplier settlement corrections", async () => {
    const orders = await import("@/server/orders");
    const ops = await import("@/server/operations");
    const fin = await import("@/server/finance");
    const { db } = await import("@/server/db");
    const lot = ctx["lot"]!;
    const bal = async () =>
      (
        await db().rows<{
          available_qty: string;
          sold_qty: string;
          returned_qty: string;
          damaged_qty: string;
          missing_qty: string;
        }>(
          "SELECT available_qty, sold_qty, returned_qty, damaged_qty, missing_qty FROM lot_balances WHERE lot_id = ?",
          [lot],
        )
      )[0]!;
    const b0 = await bal();
    await expect(
      orders.recordReturn(U("warehouse"), ctx["order"]!, ctx["slug"]!, 3, true),
    ).rejects.toThrow(/more than was sold/);
    await orders.recordReturn(U("warehouse"), ctx["order"]!, ctx["slug"]!, 1, true);
    const b1 = await bal();
    expect(Number(b1.available_qty)).toBe(Number(b0.available_qty) + 1);
    expect(Number(b1.sold_qty)).toBe(Number(b0.sold_qty) - 1);
    // Supplier earning reversed: a £10.00 deduction for the artisan.
    const [ded] = await db().rows<{ s: string }>(
      "SELECT SUM(signed_minor) AS s FROM ledger_entries WHERE artisan_id = ? AND kind = 'deduction'",
      [ctx["artisanOrg"]!],
    );
    expect(Number(ded!.s)).toBe(-1000);
    await expect(ops.adjustStock(U("warehouse"), lot, "damaged", 1, "")).rejects.toThrow(/reason/);
    await ops.adjustStock(U("warehouse"), lot, "damaged", 1, "Cracked in storage (test)");
    const b2 = await bal();
    expect(Number(b2.damaged_qty)).toBe(Number(b1.damaged_qty) + 1);
    await ops.countStock(U("warehouse"), lot, Number(b2.available_qty));
    const rec = await fin.reconcile(U("finance"));
    expect(rec.ok).toBe(true);
    const month = new Date().toISOString().slice(0, 7);
    const sum = await fin.financeSummary(U("finance"), `${month}-01`, `${month}-31`);
    // A return alone no longer reduces revenue: only refunds actually paid do (stage 13).
    expect(sum).toMatchObject({ returnsMinor: 3000, revenueMinor: 22200 });
    expect(rec.refunds?.returnsWithoutRefund.length).toBe(1);
    // The deduction carries into the next settlement (the earlier settlement was already paid).
    await expect(
      fin.createSettlement(U("finance"), ctx["artisanOrg"]!, "GBP", month),
    ).rejects.toThrow(/carried into the next month/);
    // Next month: the −£10.00 correction is netted against that month's earnings automatically.
    const next = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1))
      .toISOString()
      .slice(0, 7);
    const batch = await fin.createSettlement(U("finance"), ctx["artisanOrg"]!, "GBP", next);
    const [t] = await db().rows<{ t: string }>(
      "SELECT SUM(le.signed_minor) AS t FROM settlement_lines sl JOIN ledger_entries le ON le.id = sl.ledger_id WHERE sl.batch_id = ?",
      [batch],
    );
    expect(Number(t!.t)).toBe(-1000);
    const outcome =
      "same-month re-settlement refused with a clear message; next month's settlement carries the −£10.00 correction";
    log.push(`INFO settlement correction: ${outcome}`);
    const liab = await fin.supplierLiabilities();
    log.push(`INFO supplier balances after return: ${JSON.stringify(liab)}`);
    pass(
      `return over the sold quantity refused; 1 unit returned and restocked (available +1, sold −1); artisan earning reversed (−£10.00); adjustment without a reason refused; damage adjustment recorded; stock count matches; reconciliation clean; finance summary shows £30.00 returned goods, flagged as awaiting a refund decision; ${outcome}`,
    );
  });

  it("13. Customer refunds (partial, delivery, full) with approval, evidence, duplicates prevented, and demonstration records archived", async () => {
    const rf = await import("@/server/refunds");
    const fin = await import("@/server/finance");
    const { db } = await import("@/server/db");
    const order = ctx["order"]!;
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]).toString(
      "base64",
    );
    const today = new Date().toISOString().slice(0, 10);
    const view = await rf.listRefunds(U("warehouse"), order);
    const o = view.order!;
    const [ret] = o.returns;
    const line = o.lines.find((l) => l.slug === ctx["slug"])!;
    log.push(
      `INFO order money ${JSON.stringify({ goods: o.goodsMinor, delivery: o.deliveryMinor })}`,
    );
    const req = (over: Partial<import("@/server/refunds").RefundRequest>) => ({
      orderId: order,
      kind: "partial" as const,
      lines: [],
      goodsMinor: null,
      deliveryMinor: 0,
      reason: "Returned item (test)",
      returnId: "",
      operationId: randomUUID(),
      ...over,
    });
    // 1. Partial refund for the returned unit, linked to the return; a double submission is ignored.
    const op = randomUUID();
    const r1 = await rf.requestRefund(
      U("warehouse"),
      req({ lines: [{ lineId: line.id, quantity: 1 }], returnId: ret!.id, operationId: op }),
    );
    expect(
      await rf.requestRefund(
        U("warehouse"),
        req({ lines: [{ lineId: line.id, quantity: 1 }], returnId: ret!.id, operationId: op }),
      ),
    ).toBe(r1);
    await expect(
      rf.requestRefund(U("warehouse"), req({ goodsMinor: 100, returnId: ret!.id })),
    ).rejects.toThrow(/already covered/);
    await expect(rf.requestRefund(U("warehouse"), req({ kind: "full" }))).rejects.toThrow(
      /partial refund for the rest/,
    );
    // Only the owner approves and records payment; payment needs approval, the exact amount and evidence.
    await expect(rf.decideRefund(U("finance"), r1, true, "")).rejects.toThrow(/Only the owner/);
    const pay = {
      paidOn: today,
      method: "Bank transfer",
      reference: "TEST-RF-001",
      amountMinor: 3000,
      evidenceBase64: png,
    };
    await expect(rf.recordRefundPaid(U("owner"), r1, pay)).rejects.toThrow(
      /approve this refund before/,
    );
    await rf.decideRefund(U("owner"), r1, true, "Return received");
    await expect(
      rf.recordRefundPaid(U("owner"), r1, { ...pay, amountMinor: 2999 }),
    ).rejects.toThrow(/match the approved refund exactly/);
    await expect(
      rf.recordRefundPaid(U("owner"), r1, { ...pay, evidenceBase64: "" }),
    ).rejects.toThrow(/evidence/);
    await expect(
      rf.recordRefundPaid(U("owner"), r1, { ...pay, paidOn: "2099-01-01" }),
    ).rejects.toThrow(/future/);
    await rf.recordRefundPaid(U("owner"), r1, pay);
    await expect(rf.recordRefundPaid(U("owner"), r1, pay)).rejects.toThrow(/already been paid/);
    // 2. Delivery refund: more than the delivery paid is refused; the same payment reference cannot be reused.
    if (o.deliveryMinor > 0) {
      await expect(
        rf.requestRefund(U("owner"), req({ goodsMinor: 0, deliveryMinor: o.deliveryMinor + 1 })),
      ).rejects.toThrow(/more than the delivery/);
      const r2 = await rf.requestRefund(
        U("owner"),
        req({ goodsMinor: 0, deliveryMinor: o.deliveryMinor, reason: "Late delivery (test)" }),
      );
      await rf.decideRefund(U("owner"), r2, true, "");
      await expect(
        rf.recordRefundPaid(U("owner"), r2, { ...pay, amountMinor: o.deliveryMinor }),
      ).rejects.toThrow(/already recorded on refund/);
      await rf.recordRefundPaid(U("owner"), r2, {
        ...pay,
        amountMinor: o.deliveryMinor,
        reference: "TEST-RF-002",
      });
    }
    // 3. The rest of the goods: anything beyond what remains is refused; a request can be withdrawn.
    const left = o.goodsMinor - 3000;
    await expect(rf.requestRefund(U("owner"), req({ goodsMinor: left + 1 }))).rejects.toThrow(
      /more than the goods paid/,
    );
    const r3 = await rf.requestRefund(
      U("owner"),
      req({ goodsMinor: left, reason: "Goodwill (test)" }),
    );
    await expect(rf.requestRefund(U("owner"), req({ goodsMinor: 1 }))).rejects.toThrow(
      /more than the goods paid/,
    );
    await rf.cancelRefund(U("owner"), r3);
    // 4. Reports: revenue reduced by the £30.00 refund paid; delivery shown net of its refund.
    const month = today.slice(0, 7);
    const sum = await fin.financeSummary(U("finance"), `${month}-01`, `${month}-31`);
    log.push(
      `INFO finance after refunds ${JSON.stringify({ revenue: sum.revenueMinor, refunds: sum.refunds, deliveryNet: sum.deliveryNetMinor })}`,
    );
    expect(sum.revenueMinor).toBe(22200 - 3000);
    expect(sum.refunds).toMatchObject({
      goodsRefundsMinor: 3000,
      deliveryRefundsMinor: o.deliveryMinor,
    });
    const rec = await fin.reconcile(U("finance"));
    expect(rec.ok).toBe(true);
    expect(rec.refunds).toMatchObject({
      overRefunded: [],
      paidWithoutEvidence: [],
      returnsWithoutRefund: [],
    });
    const events = await db().rows<{ status: string }>(
      "SELECT status FROM order_events WHERE order_id = ? AND status LIKE 'refund%'",
      [order],
    );
    expect(events.map((e) => e.status)).toContain("refunded");
    const audits = await db().rows<{ action: string }>(
      "SELECT action FROM audit_events WHERE action LIKE 'refund.%'",
    );
    expect(new Set(audits.map((a) => a.action))).toEqual(
      new Set(["refund.request", "refund.approve", "refund.paid", "refund.cancel"]),
    );
    // Evidence opens for the owner and finance, never for warehouse staff.
    const [ev] = await db().rows<{ e: string }>(
      "SELECT evidence_media_id AS e FROM customer_refunds WHERE id = ?",
      [r1],
    );
    expect((await rf.openRefundEvidence(U("finance"), ev!.e)).mime).toBe("image/png");
    await expect(rf.openRefundEvidence(U("warehouse"), ev!.e)).rejects.toThrow();
    // 5. Demonstration records: archived without deletion, hidden publicly and locked.
    const cat = await import("@/server/catalogue");
    const demoOrg = randomUUID(),
      demoProduct = randomUUID();
    await db().exec(
      "INSERT INTO organisations (id, kind, name, status, mode) VALUES (?, 'artisan', 'Demo maker (test)', 'approved', 'demo')",
      [demoOrg],
    );
    await db().exec(
      "INSERT INTO artisan_profiles (organisation_id, display_name, verification_status, public_slug) VALUES (?, 'Demo maker (test)', 'demo', 'demo-maker-test')",
      [demoOrg],
    );
    const [col] = await db().rows<{ id: string }>(
      "SELECT id FROM collections WHERE slug = 'batik'",
    );
    await db().exec(
      "INSERT INTO products (id, artisan_id, collection_id, slug, status, mode) VALUES (?,?,?, 'demo-product-test', 'published', 'demo')",
      [demoProduct, demoOrg, col!.id],
    );
    expect(await cat.demoRecordsSummary()).toMatchObject({
      products: 1,
      suppliers: 1,
      ready: true,
    });
    await expect(cat.archiveDemoRecords(U("finance"))).rejects.toThrow(/Only the owner/);
    expect(await cat.archiveDemoRecords(U("owner"))).toEqual({ products: 1, suppliers: 1 });
    const [st] = await db().rows<{ p: string; o: string }>(
      "SELECT (SELECT status FROM products WHERE id = ?) AS p, (SELECT status FROM organisations WHERE id = ?) AS o",
      [demoProduct, demoOrg],
    );
    expect(st).toEqual({ p: "archived", o: "archived" });
    const pub = await cat.publicCatalogue();
    expect(JSON.stringify(pub)).not.toContain("demo-maker-test");
    expect(JSON.stringify(pub)).not.toContain("demo-product-test");
    const sup = await import("@/server/suppliers");
    await expect(sup.decideSupplier(U("owner"), demoOrg, "reinstate", "test")).rejects.toThrow(
      /archived/,
    );
    const [aud] = await db().rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM audit_events WHERE action = 'catalogue.archive_demo'",
    );
    expect(Number(aud!.n)).toBe(1);
    expect(await cat.demoRecordsSummary()).toMatchObject({ products: 0, suppliers: 0 });
    pass(
      `partial refund for the returned unit (£30.00) linked to its return; double submission ignored; same return refused twice; full refund refused once part is refunded; non-owner approval refused; payment before approval, wrong amount, missing evidence and future date refused; paid once only; delivery refund over the amount paid refused; reused payment reference refused; goods beyond what remains refused; withdrawal works; revenue £192.00 after the paid refund, delivery net shown; reconciliation clean; order history and audit trail recorded; evidence restricted to owner/finance; demonstration supplier and product archived (not deleted), hidden from the public catalogue, locked against reinstatement, audited`,
    );
    (await import("node:fs")).writeFileSync(
      process.env["HOS_E2E_LOG"] ?? "/tmp/hos-e2e-log.txt",
      log.join("\n") + "\n",
    );
  });

  it("14. Artisan pages: only the Super Admin edits them, permission is required, and withdrawing it hides everything", async () => {
    const pages = await import("@/server/artisan-pages");
    const cat = await import("@/server/catalogue");
    const sup = await import("@/server/suppliers");
    const { db } = await import("@/server/db");
    const id = ctx["artisanOrg"]!;
    const find = async () =>
      (await pages.adminArtisanPages(U("owner"))).artisans.find((a) => a.id === id)!;
    const live = async () => {
      cat.invalidateCatalogue();
      const c = (await cat.publicCatalogue())!;
      return {
        maker: c.makers.find((m) => m.mode === "verified"),
        product: c.products.find((p) => p.name === "Test batik scarf"),
      };
    };
    const input = async (over = {}) => ({
      id,
      version: (await find()).page.version,
      title: "Test Batik Works",
      craft: "Batik",
      region: "Galle",
      about: "About text written by the Super Admin.",
      makes: "Scarves and wall hangings.",
      madeIn: "Galle",
      consent: true,
      consentNote: "Signed form (test)",
      publish: true,
      ...over,
    });
    // Nobody else can use it: not other staff, not the artisan.
    for (const who of ["finance", "slhead", "artisan"]) {
      await expect(pages.adminArtisanPages(U(who))).rejects.toThrow(/Only the Super Admin/);
      await expect(pages.saveArtisanPage(U(who), await input())).rejects.toThrow(
        /Only the Super Admin/,
      );
      await expect(pages.setArtisanPhoto(U(who), id, PHOTO)).rejects.toThrow(
        /Only the Super Admin/,
      );
    }
    // Permission first: no publishing, note or photo without it.
    await expect(
      pages.saveArtisanPage(U("owner"), await input({ consent: false })),
    ).rejects.toThrow(/permission/);
    await expect(pages.saveArtisanPage(U("owner"), await input({ madeIn: "" }))).rejects.toThrow(
      /where their pieces are made/,
    );
    await expect(pages.saveArtisanPage(U("owner"), await input({ about: " " }))).rejects.toThrow(
      /About the artisan is required/,
    );
    await expect(
      pages.saveArtisanPage(U("owner"), await input({ consentNote: "" })),
    ).rejects.toThrow(/how and when/);
    await expect(pages.setArtisanPhoto(U("owner"), id, PHOTO)).rejects.toThrow(/Save the page/);
    await pages.saveArtisanPage(
      U("owner"),
      await input({ consent: false, publish: false, consentNote: "" }),
    );
    await expect(pages.setArtisanPhoto(U("owner"), id, PHOTO)).rejects.toThrow(/permission/);
    expect(await live()).toMatchObject({ maker: undefined });
    // A saved draft with permission is still private.
    await pages.saveArtisanPage(U("owner"), await input({ publish: false }));
    expect((await live()).maker).toBeUndefined();
    // Published: page, photo, and the product points to it.
    await pages.setArtisanPhoto(U("owner"), id, PHOTO);
    await pages.saveArtisanPage(U("owner"), await input());
    let now = await live();
    expect(now.maker).toMatchObject({
      title: "Test Batik Works",
      story: "About text written by the Super Admin.",
      makes: "Scarves and wall hangings.",
      madeIn: "Galle",
    });
    expect(now.product).toMatchObject({ makerId: now.maker!.id, makerBrand: "Test Batik Works" });
    const slug = now.maker!.id;
    const photo = now.maker!.image!.replace("/media/", "");
    expect((await cat.mediaBytes(photo))?.mime).toBe("image/jpeg");
    // Two people editing at once cannot overwrite each other, and a rename keeps the address.
    await expect(pages.saveArtisanPage(U("owner"), await input({ version: 1 }))).rejects.toThrow(
      /changed somewhere else/,
    );
    await pages.saveArtisanPage(U("owner"), await input({ title: "Renamed Works" }));
    expect((await live()).maker).toMatchObject({ id: slug, title: "Renamed Works" });
    // The artisan's own profile text never reaches the public page.
    const profile = {
      displayName: "Test Batik Works",
      legalName: "",
      tradingName: "",
      brandName: "",
      district: "Galle",
      phone: "",
      craft: "Batik",
      registrationRef: "",
      story: "Text typed by the artisan",
      locale: "en",
      publicConsent: true,
    };
    await sup.updateOwnProfile(U("artisan"), profile);
    expect(JSON.stringify(await live())).not.toContain("Text typed by the artisan");
    expect((await find()).theirWords).toBe("Text typed by the artisan");
    // Withdrawing permission hides name, page and photo, and ticking it again does not republish.
    await sup.updateOwnProfile(U("artisan"), { ...profile, publicConsent: false });
    now = await live();
    expect(now.maker).toBeUndefined();
    expect(now.product?.makerBrand).toBeUndefined();
    expect(await cat.mediaBytes(photo)).toBeNull();
    await sup.updateOwnProfile(U("artisan"), profile);
    expect((await live()).maker).toBeUndefined();
    // Republished, then suspended: the page goes too.
    await pages.saveArtisanPage(U("owner"), await input());
    expect((await live()).maker?.id).toBe(slug);
    await sup.decideSupplier(U("owner"), id, "suspend", "Test", false);
    expect((await live()).maker).toBeUndefined();
    await sup.decideSupplier(U("owner"), id, "reinstate", "", false);
    // A replaced photo is no longer served.
    await pages.setArtisanPhoto(U("owner"), id, null);
    expect(await cat.mediaBytes(photo)).toBeNull();
    const actions = await db().rows<{ action: string }>(
      "SELECT DISTINCT action FROM audit_events WHERE action LIKE 'artisan_page.%'",
    );
    expect(new Set(actions.map((a) => a.action))).toEqual(
      new Set([
        "artisan_page.save_draft",
        "artisan_page.publish",
        "artisan_page.photo",
        "artisan_page.photo_removed",
      ]),
    );
    pass("artisan pages are Super Admin only, need permission, and disappear when it is withdrawn");
  });
});

export { log };
