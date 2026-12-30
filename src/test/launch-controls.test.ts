import { beforeEach, describe, expect, it, vi } from "vitest";

let copy: Record<string, string> = {};
let settings: Record<string, string> = {};
vi.mock("@/server/content", () => ({ publishedCopy: async () => copy }));
vi.mock("@/server/settings", () => ({ getSettings: async () => settings }));
vi.mock("@/lib/staging-gate", () => ({ stagingActive: () => false }));

const ALL_POLICIES = {
  policyPrivacy: "x",
  policyTerms: "x",
  policyDelivery: "x",
  policyReturns: "x",
  policyCookies: "x",
  companyName: "House of Serendip",
  companyAddress: "Glasgow",
};

beforeEach(() => {
  copy = {};
  settings = {};
});

describe("launch controls", () => {
  it("keeps every service closed while policies are missing, even with switches on", async () => {
    const { launchStatus, requireService } = await import("@/server/launch");
    settings = { "launch.customerRegistration": "true", "launch.retailOrdering": "true" };
    const s = await launchStatus();
    expect(s.open).toBe(false);
    expect(s.missing).toContain("Cookie policy");
    expect(Object.values(s.services).every((v) => v === false)).toBe(true);
    await expect(requireService("retailOrdering")).rejects.toThrow(
      /Online ordering will open once our privacy notice, terms and conditions/,
    );
  });
  it("publishing policies opens nothing without the owner's switch", async () => {
    const { launchStatus, requireService } = await import("@/server/launch");
    copy = ALL_POLICIES;
    const s = await launchStatus();
    expect(s.open).toBe(true);
    expect(Object.values(s.services).every((v) => v === false)).toBe(true);
    await expect(requireService("customerRegistration")).rejects.toThrow(/not open yet/);
  });
  it("opens only the services the owner switches on", async () => {
    const { launchStatus, requireService } = await import("@/server/launch");
    copy = ALL_POLICIES;
    settings = { "launch.artisanRegistration": "true", "launch.onlinePayments": "true" };
    const s = await launchStatus();
    expect(s.services.artisanRegistration).toBe(true);
    expect(s.services.retailOrdering).toBe(false);
    expect(s.services.wholesaleOrdering).toBe(false);
    expect(s.services.onlinePayments).toBe(false);
    await expect(requireService("artisanRegistration")).resolves.toBeUndefined();
  });
});

describe("online payments setting", () => {
  it("cannot be switched on without a separate approval", async () => {
    const actual = await vi.importActual<typeof import("@/server/settings")>("@/server/settings");
    expect(() => actual.cleanSetting("launch.onlinePayments", "true")).toThrow(/separate approval/);
    expect(actual.cleanSetting("launch.retailOrdering", "true")).toBe("true");
  });
  it("opens trade applications with the privacy notice and trading information alone", async () => {
    const { launchStatus, requireService } = await import("@/server/launch");
    copy = { policyPrivacy: "x", companyName: "House of Serendip", companyAddress: "Glasgow" };
    settings = { "launch.wholesaleApplications": "true", "launch.customerRegistration": "true" };
    const s = await launchStatus();
    expect(s.services.wholesaleApplications).toBe(true);
    expect(s.services.customerRegistration).toBe(true);
    expect(s.services.retailOrdering).toBe(false);
    expect(s.services.wholesaleOrdering).toBe(false);
    await expect(requireService("wholesaleApplications")).resolves.toBeUndefined();
    settings = {};
    await expect(requireService("wholesaleApplications")).rejects.toThrow(/not open yet/);
  });
  it("opens registrations with the privacy notice and trading information, but not ordering", async () => {
    const { launchStatus } = await import("@/server/launch");
    copy = { policyPrivacy: "x", companyName: "House of Serendip", companyAddress: "Glasgow" };
    settings = {
      "launch.customerRegistration": "true",
      "launch.artisanRegistration": "true",
      "launch.retailOrdering": "true",
    };
    const s = await launchStatus();
    expect(s.services.customerRegistration).toBe(true);
    expect(s.services.artisanRegistration).toBe(true);
    expect(s.services.retailOrdering).toBe(false);
    expect(s.messages.retailOrdering).toBe(
      "Online ordering will open once our terms and conditions, delivery policy, returns policy and cookie policy are published.",
    );
    expect(s.messages.wholesaleOrdering).toMatch(/Trade ordering will open once/);
  });
});
