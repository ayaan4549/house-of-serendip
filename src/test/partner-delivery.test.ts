import { beforeEach, describe, expect, it, vi } from "vitest";
import { deliveryFor, isGreatBritainPostcode, parseTariff, tradeMinimum } from "@/lib/delivery";

// Programmable fake database: `answer` decides what each SELECT returns; every statement is recorded.
const calls: { sql: string; params: readonly unknown[] }[] = [];
let answer: (sql: string, params: readonly unknown[]) => unknown[] = () => [];
vi.mock("@/server/db", () => {
  const fake = {
    rows: async (sql: string, params: readonly unknown[] = []) => {
      calls.push({ sql, params });
      return answer(sql, params);
    },
    exec: async (sql: string, params: readonly unknown[] = []) => {
      calls.push({ sql, params });
      return { affectedRows: 1, insertId: 1 };
    },
  };
  return {
    db: () => fake,
    tx: async (w: (d: typeof fake) => Promise<unknown>) => w(fake),
    dbConfigured: () => true,
  };
});
let settings: Record<string, string> = {};
vi.mock("@/server/settings", () => ({ getSettings: async () => settings }));

const user = (role: string, id = "u-" + role, perms?: string[]) => ({
  id,
  email: `${id}@houseofserendip.com`,
  role: role as never,
  organisationId: "org-platform",
  organisationName: "",
  locale: "en" as const,
  ...(perms ? { permissions: perms } : {}),
});
const PDF = Buffer.from("%PDF-1.4 test").toString("base64");
const wrote = (fragment: string) => calls.some((c) => c.sql.includes(fragment));

beforeEach(() => {
  calls.length = 0;
  answer = () => [];
  settings = {};
});

const TARIFF = [
  { name: "Small parcel", maxWeightG: 2000, maxLengthCm: 45, priceMinor: 495 },
  { name: "Medium parcel", maxWeightG: 10000, maxLengthCm: 61, priceMinor: 895 },
  { name: "Large parcel", maxWeightG: 20000, maxLengthCm: 120, priceMinor: 1995 },
];
const item = (weightG: number, longestCm: number, quantity = 1) => ({
  quantity,
  weightG,
  lengthMm: longestCm * 10,
  widthMm: 100,
  heightMm: 50,
});

describe("delivery charges", () => {
  it("charges the cheapest band that takes the total weight and the longest item", () => {
    expect(deliveryFor(TARIFF, [item(600, 30, 2)])).toMatchObject({
      ok: true,
      band: "Small parcel",
      priceMinor: 495,
    });
    expect(deliveryFor(TARIFF, [item(600, 30, 4)])).toMatchObject({ ok: true, priceMinor: 895 });
    expect(deliveryFor(TARIFF, [item(500, 30), item(500, 90)])).toMatchObject({
      ok: true,
      priceMinor: 1995,
    });
  });
  it("refuses to guess: no tariff, a piece without weight or size, or an oversized order", () => {
    expect(deliveryFor([], [item(500, 30)]).ok).toBe(false);
    expect(deliveryFor(TARIFF, [{ ...item(500, 30), weightG: null }]).ok).toBe(false);
    expect(deliveryFor(TARIFF, [item(25000, 30)])).toMatchObject({
      ok: false,
      problem: expect.stringMatching(/quote/),
    });
  });
  it("validates the owner's tariff", () => {
    expect(parseTariff(JSON.stringify(TARIFF))).toHaveLength(3);
    expect(() =>
      parseTariff('[{"name":"","maxWeightG":1,"maxLengthCm":1,"priceMinor":1}]'),
    ).toThrow(/name/);
    expect(() =>
      parseTariff('[{"name":"A","maxWeightG":-1,"maxLengthCm":1,"priceMinor":1}]'),
    ).toThrow(/weight/);
    expect(() => parseTariff("not json")).toThrow();
  });
  it("counts the trade minimum on the basis the owner sets", () => {
    const rule = { minimumMinor: 15000, includesDelivery: false, includesVat: false };
    expect(tradeMinimum(rule, 14500, 895, 0).met).toBe(false);
    expect(tradeMinimum({ ...rule, includesDelivery: true }, 14500, 895, 0).met).toBe(true);
    expect(tradeMinimum(rule, 15000, 0, 0).met).toBe(true);
  });
  it("delivers to Great Britain only", () => {
    expect(isGreatBritainPostcode("G14 0DB")).toBe(true);
    expect(isGreatBritainPostcode("SW1A 1AA")).toBe(true);
    for (const pc of ["BT1 1AA", "JE2 3AB", "GY1 1AA", "IM1 1AA"])
      expect(isGreatBritainPostcode(pc)).toBe(false);
  });
});

describe("checkout totals and the trade minimum (server)", () => {
  const product = {
    variant_id: "v1",
    title: "Batik scarf",
    mode: "verified",
    status: "published",
    supplier_status: "approved",
    min_qty: null,
    available: "10",
  };
  const answers =
    (
      channel: "retail" | "wholesale",
      unit: number,
      parcel: Partial<Record<string, number | null>>,
    ) =>
    (sql: string) => {
      if (sql.includes("FROM wholesale_profiles"))
        return channel === "wholesale" ? [{ approval_status: "approved" }] : [];
      if (sql.includes("FROM products p JOIN variants v"))
        return [
          {
            ...product,
            unit: String(unit),
            weight_g: 400,
            length_mm: 300,
            width_mm: 200,
            height_mm: 50,
            ...parcel,
          },
        ];
      return [];
    };
  it("adds the delivery charge to the total shown before ordering", async () => {
    settings = { "delivery.tariff": JSON.stringify(TARIFF), "wholesale.minimumMinor": "15000" };
    answer = answers("retail", 2500, {});
    const { quoteBasket } = await import("@/server/orders");
    const q = await quoteBasket(null, [{ slug: "scarf", quantity: 2 }]);
    expect(q).toMatchObject({ goodsMinor: 5000, totalMinor: 5495, blocker: null, minimum: null });
  });
  it("blocks a trade order below £150 and reports how much more is needed", async () => {
    settings = { "delivery.tariff": JSON.stringify(TARIFF), "wholesale.minimumMinor": "15000" };
    answer = answers("wholesale", 2000, {});
    const { quoteBasket } = await import("@/server/orders");
    const q = await quoteBasket(user("wholesale") as never, [{ slug: "scarf", quantity: 5 }]);
    expect(q.minimum).toMatchObject({ requiredMinor: 15000, countedMinor: 10000, met: false });
    expect(q.blocker).toMatch(/minimum trade order is £150.00.*£50.00 more/);
    const ok = await quoteBasket(user("wholesale") as never, [{ slug: "scarf", quantity: 8 }]);
    expect(ok.blocker).toBeNull();
  });
  it("blocks ordering when delivery cannot be calculated", async () => {
    settings = { "delivery.tariff": "[]" };
    answer = answers("retail", 2500, {});
    const { quoteBasket } = await import("@/server/orders");
    expect((await quoteBasket(null, [{ slug: "scarf", quantity: 1 }])).blocker).toMatch(
      /Delivery charges are not set up/,
    );
    settings = { "delivery.tariff": JSON.stringify(TARIFF) };
    answer = answers("retail", 2500, { weight_g: null });
    expect((await quoteBasket(null, [{ slug: "scarf", quantity: 1 }])).blocker).toMatch(
      /cannot calculate delivery/,
    );
  });
});

describe("partner remittances and artisan payouts", () => {
  const owner = user("owner", "owner-1");
  const financeUser = user("finance", "fin-1");
  const partnerUser = user("sl_head", "lk-1");

  it("refuses to record a transfer before the agreement is signed or the bank account verified", async () => {
    const { recordRemittanceSent } = await import("@/server/partner");
    const input = {
      bankReference: "TT-1",
      sentOn: "2027-02-03",
      amountMinor: 10000,
      evidenceBase64: "",
    };
    answer = (sql) =>
      sql.includes("FROM operations_partner")
        ? [{ agreement_status: "draft-pending-signature", bank_verified: 1 }]
        : [];
    await expect(recordRemittanceSent(owner as never, "r1", input)).rejects.toThrow(
      /agreement must be signed/,
    );
    answer = (sql) =>
      sql.includes("FROM operations_partner")
        ? [{ agreement_status: "signed", bank_verified: 0 }]
        : [];
    await expect(recordRemittanceSent(owner as never, "r1", input)).rejects.toThrow(
      /Verify the partner's business bank account/,
    );
    await expect(recordRemittanceSent(financeUser as never, "r1", input)).rejects.toThrow(
      /Super Admin/,
    );
  });

  it("marks settlements as remitted, never paid, when funds go to the partner", async () => {
    const { recordRemittanceSent } = await import("@/server/partner");
    answer = (sql) => {
      if (sql.includes("FROM operations_partner"))
        return [{ agreement_status: "signed", bank_verified: 1 }];
      if (sql.includes("FROM partner_remittances WHERE id"))
        return [{ status: "approved", reference: "REM-2027-01", prepared_by: "fin-1" }];
      if (sql.includes("SUM(amount_minor) AS t")) return [{ t: "10000" }];
      if (sql.includes("SELECT item_type, item_id"))
        return [
          { item_type: "settlement", item_id: "s1" },
          { item_type: "fee", item_id: "f1" },
        ];
      return [];
    };
    await expect(
      recordRemittanceSent(owner as never, "r1", {
        bankReference: "TT-1",
        sentOn: "2027-02-03",
        amountMinor: 9999,
        evidenceBase64: "",
      }),
    ).rejects.toThrow(/match the approved total/);
    calls.length = 0;
    await recordRemittanceSent(owner as never, "r1", {
      bankReference: "TT-1",
      sentOn: "2027-02-03",
      amountMinor: 10000,
      evidenceBase64: "",
    });
    expect(wrote("SET status = 'remitted'")).toBe(true);
    expect(calls.some((c) => c.sql.includes("settlement_batches SET status = 'paid'"))).toBe(false);
    expect(wrote("supplier_settlement_payments")).toBe(false);
  });

  it("only records artisan payments for funds already sent, with evidence, within what is owed", async () => {
    const { recordArtisanPayout } = await import("@/server/partner");
    const payout = {
      settlementId: "s1",
      amountLkrMinor: 3_800_000,
      lkrPerGbp: 380,
      method: "bank-transfer",
      paidOn: "2027-02-05",
      transactionRef: "BOC-778",
      evidenceBase64: PDF,
    };
    await expect(
      recordArtisanPayout(user("sl_officer", "lk-2", []) as never, payout),
    ).rejects.toThrow(/permission/);
    await expect(
      recordArtisanPayout(owner as never, { ...payout, evidenceBase64: "" }),
    ).rejects.toThrow(/evidence/);
    answer = (sql) =>
      sql.includes("FROM settlement_batches b")
        ? [
            {
              artisan_id: "a1",
              status: "approved",
              total: "10000",
              remittance_id: "r1",
              rem_status: "approved",
            },
          ]
        : [];
    await expect(recordArtisanPayout(owner as never, payout)).rejects.toThrow(
      /once House of Serendip has sent the funds/,
    );
    answer = (sql) => {
      if (sql.includes("FROM settlement_batches b"))
        return [
          {
            artisan_id: "a1",
            status: "remitted",
            total: "10000",
            remittance_id: "r1",
            rem_status: "sent",
          },
        ];
      if (sql.includes("SUM(gbp_covered_minor)")) return [{ s: "5000" }];
      if (sql.includes("kind = 'platform'")) return [{ id: "org-platform" }];
      return [];
    };
    // 3,800,000 cents of LKR at 380 = £100.00, but only £50.00 is still owed.
    await expect(recordArtisanPayout(owner as never, payout)).rejects.toThrow(
      /more than the amount still owed/,
    );
    calls.length = 0;
    await recordArtisanPayout(owner as never, { ...payout, amountLkrMinor: 1_900_000 });
    const insert = calls.find((c) => c.sql.includes("INSERT INTO artisan_payouts"));
    expect(insert?.params[5]).toBe(5000); // £50.00 covered
  });

  it("needs a different person to check a payment, and marks paid only when payments cover the settlement", async () => {
    const { verifyArtisanPayout } = await import("@/server/partner");
    const base = (covered: string) => (sql: string) => {
      if (sql.includes("FROM artisan_payouts WHERE id"))
        return [
          {
            status: "recorded",
            recorded_by: "fin-1",
            settlement_id: "s1",
            artisan_id: "a1",
            remittance_id: "r1",
          },
        ];
      if (sql.includes("AS covered"))
        return [{ total: "10000", covered, currency: "GBP", refs: "BOC-778", rem: "REM-2027-01" }];
      if (sql.includes("COUNT(*) AS n FROM artisan_payouts")) return [{ n: 1 }];
      return [];
    };
    answer = base("10000");
    await expect(verifyArtisanPayout(financeUser as never, "p1", true, "")).rejects.toThrow(
      /different person/,
    );
    await expect(verifyArtisanPayout(partnerUser as never, "p1", true, "")).rejects.toThrow(
      /permission/,
    );
    answer = base("5000");
    calls.length = 0;
    await verifyArtisanPayout(owner as never, "p1", true, "");
    expect(wrote("SET status = 'paid'")).toBe(false);
    answer = base("10000");
    calls.length = 0;
    await verifyArtisanPayout(owner as never, "p1", true, "");
    expect(wrote("UPDATE settlement_batches SET status = 'paid'")).toBe(true);
    expect(wrote("INSERT INTO supplier_settlement_payments")).toBe(true);
  });

  it("stores Sri Lankan official documents only when they are on the approved letterhead", async () => {
    const { uploadBusinessDocument } = await import("@/server/partner");
    const doc = {
      kind: "operational-checklist",
      title: "Galle centre checklist",
      artisanId: "",
      status: "completed",
      signedOn: "",
      note: "",
      letterheadConfirmed: false,
      base64: PDF,
    };
    await expect(uploadBusinessDocument(owner as never, doc)).rejects.toThrow(/letterhead/);
    await expect(
      uploadBusinessDocument(financeUser as never, {
        ...doc,
        kind: "partner-agreement",
        letterheadConfirmed: true,
        status: "signed",
        signedOn: "2027-01-10",
      }),
    ).rejects.toThrow(/Only the Super Admin/);
    answer = (sql) => (sql.includes("kind = 'platform'") ? [{ id: "org-platform" }] : []);
    await expect(
      uploadBusinessDocument(owner as never, { ...doc, letterheadConfirmed: true }),
    ).resolves.toEqual(expect.any(String));
  });

  it("will not mark the partner agreement signed without a stored signed agreement", async () => {
    const { setPartnerAgreement } = await import("@/server/partner");
    answer = () => [];
    await expect(setPartnerAgreement(owner as never, "signed", "missing")).rejects.toThrow(
      /Upload the signed partner agreement/,
    );
  });
});
