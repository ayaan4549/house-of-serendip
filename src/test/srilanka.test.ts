import { beforeEach, describe, expect, it, vi } from "vitest";
import { maskNic, nicMatchesBirthDate, parseNic } from "@/lib/nic";

// Programmable fake database: `answer` decides what each SELECT returns.
const calls: { sql: string; params: readonly unknown[] }[] = [];
let answer: (sql: string) => unknown[] = () => [];
vi.mock("@/server/db", () => {
  const fake = {
    rows: async (sql: string, params: readonly unknown[] = []) => {
      calls.push({ sql, params });
      return answer(sql);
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

const user = (role: string, id = "u-" + role) => ({
  id,
  email: `${id}@houseofserendip.com`,
  role: role as never,
  organisationId: role === "supplier" ? "org-a" : "",
  organisationName: "",
  locale: "en" as const,
});

beforeEach(() => {
  calls.length = 0;
  answer = () => [];
  process.env["HOS_APP_SECRET"] = "test-secret-test-secret-test-secret-1234";
});

describe("NIC numbers", () => {
  it("treats the old and new formats of the same NIC as one person", () => {
    const old = parseNic("853400937V");
    const neu = parseNic("198534000937");
    expect(old?.canonical).toBe("198534000937");
    expect(neu?.canonical).toBe(old?.canonical);
    expect(parseNic(" 853400937x ")?.canonical).toBe("198534000937");
  });
  it("rejects malformed numbers and impossible birth days", () => {
    for (const bad of [
      "",
      "12345",
      "85340093V",
      "853400937Q",
      "19853400093",
      "198599900937",
      "abcdefghijkl",
    ])
      expect(parseNic(bad)).toBeNull();
  });
  it("cross-checks the date of birth, including the +500 day offset for women", () => {
    expect(nicMatchesBirthDate(parseNic("853400937V")!, "1985-12-05")).toBe(true);
    expect(nicMatchesBirthDate(parseNic("853400937V")!, "1985-12-06")).toBe(false);
    expect(nicMatchesBirthDate(parseNic("855800937V")!, "1985-03-20")).toBe(true);
  });
  it("masks all but the last three digits", () => {
    const m = maskNic("198534000937");
    expect(m).toMatch(/937$/);
    expect(m).not.toContain("1985340");
  });
});

describe("artisan passwords", () => {
  it("refuses passwords containing the NIC or date of birth", async () => {
    const { checkNewPassword } = await import("@/server/srilanka");
    expect(() => checkNewPassword("my-198534000937-pass", "198534000937", "1985-12-05")).toThrow();
    expect(() => checkNewPassword("hello-853400937-x", "198534000937", "1985-12-05")).toThrow();
    expect(() => checkNewPassword("garden19851205tea", "198534000937", "1985-12-05")).toThrow();
    expect(() => checkNewPassword("short", "198534000937", "1985-12-05")).toThrow();
    expect(() =>
      checkNewPassword("blue-elephant-river-42", "198534000937", "1985-12-05"),
    ).not.toThrow();
  });
});

describe("identity protection", () => {
  it("stores NIC as a keyed lookup and encrypted value, never in plain text", async () => {
    const { nicLookup, sealPii, openPii } = await import("@/server/auth");
    const a = nicLookup("198534000937");
    expect(Buffer.isBuffer(a) ? a.length : 0).toBe(32);
    expect(Buffer.from(a).toString("hex")).not.toContain("198534000937");
    const sealed = sealPii("198534000937");
    expect(sealed).not.toContain("198534000937");
    expect(openPii(sealed)).toBe("198534000937");
  });
  it("refuses a duplicate NIC even when typed in the other format", async () => {
    const { registerArtisanAssisted } = await import("@/server/srilanka");
    answer = (sql) =>
      /FROM artisan_identities/.test(sql) && /nic_lookup/.test(sql) ? [{ n: 1 }] : [];
    await expect(
      registerArtisanAssisted(user("sl_officer"), {
        fullName: "Test Artisan",
        nic: "853400937V",
        dob: "1985-12-05",
        mobile: "",
        email: "",
        address: "Test address",
        district: "Kandy",
        province: "Central",
        businessName: "",
        businessReg: "",
        crafts: "TEST",
        language: "si",
      }),
    ).rejects.toThrow(/already/i);
    expect(calls.some((c) => /INSERT INTO accounts/.test(c.sql))).toBe(false);
  });
  it("lets only the Head of Operations or owner reveal an NIC", async () => {
    const { revealIdentity } = await import("@/server/srilanka");
    await expect(revealIdentity(user("sl_officer"), "acc-1")).rejects.toThrow();
    await expect(revealIdentity(user("supplier"), "acc-1")).rejects.toThrow();
  });
});

describe("Sri Lanka operations permissions", () => {
  it("keeps ops staff out of supplier-only and owner-only work", async () => {
    const sl = await import("@/server/srilanka");
    for (const role of ["supplier", "customer", "trade_buyer"])
      await expect(sl.operationsDashboard(user(role))).rejects.toThrow();
    await expect(
      sl.recordRemuneration(user("sl_head"), {
        kind: "management-fee",
        description: "x",
        amountMinor: 100,
        currency: "GBP",
        period: "",
        importId: "",
      }),
    ).rejects.toThrow();
  });
  it("lets Sri Lanka staff dispatch, but only the UK mark a shipment arrived or received", async () => {
    const { setImportStatus } = await import("@/server/operations");
    await expect(setImportStatus(user("sl_officer"), "imp-1", "received")).rejects.toThrow(
      /UK team/,
    );
    await expect(setImportStatus(user("sl_head"), "imp-1", "customs")).rejects.toThrow(/UK team/);
  });
  it("never lets anyone approve their own expense, and keeps approval with the UK unless delegated", async () => {
    const { decideOpsExpense } = await import("@/server/srilanka");
    await expect(decideOpsExpense(user("sl_head"), "e1", true, "")).rejects.toThrow(/delegated/);
    await expect(decideOpsExpense(user("sl_officer"), "e1", true, "")).rejects.toThrow();
    answer = (sql) =>
      /FROM ops_expenses/.test(sql)
        ? [
            {
              category: "Packaging",
              description: "x",
              amount_minor: 100,
              currency: "LKR",
              gbp_minor: 1,
              incurred_on: "2026-12-01",
              import_id: null,
              status: "submitted",
              recorded_by: "u-owner",
              receipt_ref: null,
            },
          ]
        : [];
    await expect(decideOpsExpense(user("owner"), "e1", true, "")).rejects.toThrow(/other than/);
  });
  it("requires a different person to approve an assisted recovery", async () => {
    const { decideAssistedRecovery } = await import("@/server/srilanka");
    await expect(decideAssistedRecovery(user("sl_officer"), "r1", true, "")).rejects.toThrow();
    answer = (sql) =>
      /FROM assisted_recoveries/.test(sql)
        ? [{ account_id: "a", requested_by: "u-sl_head", status: "pending" }]
        : [];
    await expect(decideAssistedRecovery(user("sl_head"), "r1", true, "")).rejects.toThrow(
      /other than/,
    );
  });
});

describe("staging email safety", () => {
  it("only sends staging mail to allow-listed addresses", async () => {
    const { stagingRecipientAllowed } = await import("@/server/email");
    const env = { HOS_STAGING: "1" };
    expect(stagingRecipientAllowed("info@houseofserendip.com", env)).toBe(true);
    expect(stagingRecipientAllowed("artisan@gmail.com", env)).toBe(false);
    expect(
      stagingRecipientAllowed("artisan@gmail.com", {
        ...env,
        HOS_EMAIL_ALLOWLIST: "tester@gmail.com",
      }),
    ).toBe(false);
    expect(
      stagingRecipientAllowed("tester@gmail.com", {
        ...env,
        HOS_EMAIL_ALLOWLIST: "tester@gmail.com",
      }),
    ).toBe(true);
  });
});
