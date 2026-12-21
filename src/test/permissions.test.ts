import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  JOB_TITLES,
  baseRoleFor,
  can,
  hasOpsWorkspace,
  hasUkWorkspace,
  workspaceFor,
} from "@/lib/permissions";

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

const staff = (role: string, permissions?: string[], id = "u-" + role) => ({
  id,
  email: `${id}@houseofserendip.com`,
  role: role as never,
  organisationId: "platform",
  organisationName: "",
  locale: "en" as const,
  ...(permissions ? { permissions: permissions as never } : {}),
});

beforeEach(() => {
  calls.length = 0;
  answer = () => [];
});

describe("permission model", () => {
  it("gives the owner everything and other roles their defaults", () => {
    expect(can({ role: "owner" }, "finance")).toBe(true);
    expect(can({ role: "warehouse" }, "warehouse")).toBe(true);
    expect(can({ role: "warehouse" }, "finance")).toBe(false);
    expect(can({ role: "sl_officer" }, "ops.manage")).toBe(false);
    expect(can({ role: "sl_head" }, "ops.manage")).toBe(true);
    expect(can({ role: "supplier" }, "catalogue")).toBe(false);
    expect(can({ role: "retail" }, "fulfilment")).toBe(false);
  });
  it("uses the owner's explicit grants instead of role defaults", () => {
    const cs = { role: "uk_staff", permissions: ["customers"] };
    expect(can(cs, "customers")).toBe(true);
    expect(can(cs, "fulfilment")).toBe(false);
    expect(can({ role: "staff", permissions: ["content"] }, "catalogue")).toBe(false);
  });
  it("lets one person hold several jobs and picks the right base role", () => {
    expect(baseRoleFor(["sl-head"])).toBe("sl_head");
    expect(baseRoleFor(["artisan-coordinator", "quality-control"])).toBe("sl_officer");
    expect(baseRoleFor(["finance-officer"])).toBe("finance");
    expect(baseRoleFor(["warehouse-officer", "fulfilment-officer"])).toBe("warehouse");
    expect(baseRoleFor(["customer-service", "content-manager"])).toBe("uk_staff");
    expect(Object.keys(JOB_TITLES)).toHaveLength(11);
  });
  it("sends each person to their own workspace", () => {
    expect(workspaceFor({ role: "supplier" })).toBe("/artisan");
    expect(workspaceFor({ role: "retail" })).toBe("/account");
    expect(workspaceFor({ role: "owner" })).toBe("/admin");
    expect(workspaceFor({ role: "sl_officer" })).toBe("/operations");
    expect(workspaceFor({ role: "uk_staff", permissions: ["customers"] })).toBe("/admin");
    expect(hasUkWorkspace({ role: "sl_head" })).toBe(false);
    expect(hasOpsWorkspace({ role: "warehouse" })).toBe(false);
  });
});

describe("server-side enforcement", () => {
  it("refuses finance, warehouse and cost work without the permission", async () => {
    const fin = await import("@/server/finance");
    const ops = await import("@/server/operations");
    const cs = staff("uk_staff", ["customers"]);
    await expect(fin.financeSummary(cs, "2026-01-01", "2026-01-31")).rejects.toThrow(/permission/);
    await expect(ops.countStock(cs, "lot", 1)).rejects.toThrow(/permission/);
    await expect(ops.approveCostVersion(staff("staff"), "v")).rejects.toThrow(/permission/);
    await expect(ops.addFxRate(staff("sl_head"), "LKR", "400", "2026-12-01", "")).rejects.toThrow(
      /permission/,
    );
  });
  it("keeps a quality-control officer out of artisan registration and shipments", async () => {
    const sl = await import("@/server/srilanka");
    const qc = staff("sl_officer", ["ops.receiving", "ops.inspection"]);
    await expect(sl.registerArtisanAssisted(qc, {} as never)).rejects.toThrow(/permission/);
    await expect(sl.dispatchShipment(qc, "i", "2026-12-01")).rejects.toThrow(/permission/);
    await expect(sl.addOpsExpense(qc, {} as never)).rejects.toThrow(/permission/);
  });
  it("lets the Head manage local officers but never grant UK or management permissions", async () => {
    const team = await import("@/server/team");
    const head = staff("sl_head");
    answer = (sql) => (/FROM memberships m/.test(sql) ? [{ role_code: "sl_officer" }] : []);
    await expect(
      team.setStaffAccess(head, "acc-x", ["quality-control"], ["finance"]),
    ).rejects.toThrow(/owner/);
    await expect(
      team.setStaffAccess(head, "acc-x", ["quality-control"], ["ops.manage"]),
    ).rejects.toThrow(/owner/);
    await expect(
      team.setStaffAccess(head, "acc-x", ["uk-ops-manager"], ["ops.receiving"]),
    ).rejects.toThrow(/Sri Lanka/);
    answer = (sql) => (/FROM memberships m/.test(sql) ? [{ role_code: "finance" }] : []);
    await expect(
      team.setStaffAccess(head, "acc-y", ["quality-control"], ["ops.receiving"]),
    ).rejects.toThrow(/only manage/);
    await expect(
      team.inviteTeamMember(staff("sl_officer"), "a@b.lk", ["quality-control"]),
    ).rejects.toThrow(/permission/);
  });
  it("never records the same goods receipt twice", async () => {
    const sl = await import("@/server/srilanka");
    answer = (sql) =>
      /FROM goods_collections WHERE operation_id/.test(sql) ? [{ id: "first-receipt" }] : [];
    const id = await sl.recordCollection(staff("sl_officer"), {
      orgId: "org",
      locationId: "loc",
      importId: "",
      date: "2026-12-21",
      note: "",
      operationId: "11111111-2222-3333-4444-555555555555",
      lines: [{ productId: "p", expected: 1, received: 1, damaged: 0 }],
    });
    expect(id).toBe("first-receipt");
    expect(calls.some((c) => /INSERT INTO goods_collections/.test(c.sql))).toBe(false);
  });
});
