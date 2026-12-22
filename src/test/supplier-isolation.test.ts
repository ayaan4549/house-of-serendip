import { beforeEach, describe, expect, it, vi } from "vitest";

// Recording fake database: captures every query and its parameters.
const calls: { sql: string; params: readonly unknown[] }[] = [];
vi.mock("@/server/db", () => {
  const fake = {
    rows: async (sql: string, params: readonly unknown[] = []) => {
      calls.push({ sql, params });
      return [];
    },
    exec: async (sql: string, params: readonly unknown[] = []) => {
      calls.push({ sql, params });
      return { affectedRows: 1 };
    },
  };
  return {
    db: () => fake,
    tx: async (work: (d: typeof fake) => Promise<unknown>) => work(fake),
    dbConfigured: () => true,
  };
});

const supplierA = {
  id: "acc-a",
  email: "a@x.lk",
  role: "supplier" as const,
  organisationId: "org-a",
  organisationName: "A",
  locale: "en" as const,
};
const supplierB = "org-b";

beforeEach(() => {
  calls.length = 0;
});

describe("supplier data isolation", () => {
  it("scopes every dashboard query to the signed-in supplier only", async () => {
    const { supplierDashboard } = await import("@/server/suppliers");
    await supplierDashboard(supplierA);
    const scoped = calls.filter((c) => /artisan_id|organisation_id/.test(c.sql));
    expect(scoped.length).toBeGreaterThan(8);
    for (const c of scoped) {
      expect(c.params.length).toBeGreaterThan(0);
      expect(c.params.every((p) => p === "org-a")).toBe(true);
      expect(c.params).not.toContain(supplierB);
    }
  });

  it("never reads selling prices, landed costs, margins or customer records for suppliers", async () => {
    const { supplierDashboard } = await import("@/server/suppliers");
    await supplierDashboard(supplierA);
    const all = calls.map((c) => c.sql).join("\n");
    for (const forbidden of [
      /\bprices\b/,
      /price_lists/,
      /lot_cost_versions/,
      /import_cost/,
      /expense/,
      /pricing_decisions/,
      /\borders\b/,
      /customer_profiles/,
      /addresses/,
      /ledger_entries/,
    ]) {
      expect(all).not.toMatch(forbidden);
    }
  });

  it("rejects non-supplier accounts from supplier functions", async () => {
    const s = await import("@/server/suppliers");
    const staff = { ...supplierA, role: "staff" as const };
    await expect(s.supplierDashboard(staff)).rejects.toThrow();
    await expect(
      s.submitProduct(staff, {
        title: "x",
        description: "y",
        collection: "batik",
        materials: "",
        dimensions: "",
        proposedMinor: 100,
        currency: "LKR",
        quantity: 1,
      }),
    ).rejects.toThrow();
    await expect(s.acceptAgreement(staff, "agreement")).rejects.toThrow();
  });

  it("only staff can approve suppliers or products", async () => {
    const s = await import("@/server/suppliers");
    await expect(s.decideSupplier(supplierA, "org-a", "approve", "")).rejects.toThrow(/permission/);
    await expect(s.decideSubmission(supplierA, "sub", "approve", "", 100)).rejects.toThrow(
      /permission/,
    );
    await expect(
      s.createAgreement(supplierA, "org-a", {
        arrangement: "consignment",
        currency: "GBP",
        effectiveFrom: "2027-01-01",
        terms: "t",
      }),
    ).rejects.toThrow(/permission/);
    await expect(s.adminSuppliers(supplierA)).rejects.toThrow(/permission/);
  });

  it("supplier writes bind the supplier's own organisation, never one from the browser", async () => {
    const s = await import("@/server/suppliers");
    await s.markNotificationsRead(supplierA);
    await s
      .addSubmissionPhoto(
        supplierA,
        "product-of-b",
        Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64"),
      )
      .catch(() => undefined);
    const productLookup = calls.find((c) =>
      c.sql.includes("FROM products WHERE id = ? AND artisan_id = ?"),
    );
    expect(productLookup?.params).toEqual(["product-of-b", "org-a"]);
    expect(calls.find((c) => c.sql.startsWith("UPDATE notifications"))?.params).toEqual(["org-a"]);
  });
});
