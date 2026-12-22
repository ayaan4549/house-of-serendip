import { describe, expect, it, vi } from "vitest";
import { EMAIL_TEMPLATES, escapeHtml, fill, toHtml } from "@/modules/email/templates";
import { cleanSetting, SETTING_DEFAULTS } from "@/server/settings";

describe("email templates", () => {
  it("fills placeholders and escapes HTML", () => {
    expect(fill("Hi {{name}}, {{missing}}order {{ ref }}", { name: "Amal", ref: "AB12" })).toBe(
      "Hi Amal, order AB12",
    );
    expect(escapeHtml(`<b onclick="x">&'`)).toBe("&lt;b onclick=&quot;x&quot;&gt;&amp;&#39;");
    const html = toHtml(
      fill(EMAIL_TEMPLATES["order.dispatched"].body, {
        name: "<script>",
        orderRef: "X",
        tracking: "T1",
      }),
    );
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
  it("only uses declared placeholders", () => {
    for (const [key, t] of Object.entries(EMAIL_TEMPLATES)) {
      const used = [...(t.subject + t.body).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]);
      for (const u of used) expect(t.placeholders as readonly string[], key).toContain(u);
    }
  });
});

describe("email and reservation settings", () => {
  it("defaults to info@houseofserendip.com and sending off", () => {
    expect(SETTING_DEFAULTS["email.from"]).toBe("info@houseofserendip.com");
    expect(SETTING_DEFAULTS["email.replyTo"]).toBe("info@houseofserendip.com");
    expect(SETTING_DEFAULTS["email.enabled"]).toBe("false");
  });
  it("only allows senders on the verified domain", () => {
    expect(cleanSetting("email.from", "Orders@HouseOfSerendip.com")).toBe(
      "orders@houseofserendip.com",
    );
    expect(() => cleanSetting("email.from", "someone@gmail.com")).toThrow(/houseofserendip\.com/);
    expect(() => cleanSetting("email.name.orders", 'Bad "name" <x>')).toThrow();
  });
  it("limits the reservation period", () => {
    expect(cleanSetting("orders.reservationHours", "48")).toBe("48");
    expect(() => cleanSetting("orders.reservationHours", "0")).toThrow();
    expect(() => cleanSetting("orders.reservationHours", "1000")).toThrow();
  });
});

describe("unpaid order expiry", () => {
  it("only ever selects orders still awaiting payment", async () => {
    const seen: string[] = [];
    vi.doMock("@/server/db", () => ({
      db: () => ({
        rows: async (sql: string) => {
          seen.push(sql);
          return [];
        },
        exec: async () => ({ affectedRows: 0 }),
      }),
      tx: async () => false,
    }));
    const { expireUnpaidOrders } = await import("@/server/orders");
    expect(await expireUnpaidOrders()).toEqual([]);
    expect(seen.join(" ")).toContain("status = 'awaiting-payment'");
    expect(seen.join(" ")).not.toMatch(/status\s*=\s*'paid'/);
    vi.doUnmock("@/server/db");
  });
});

describe("staging email safety", () => {
  it("only emails allow-listed addresses on staging", async () => {
    const { stagingRecipientAllowed } = await import("@/server/email");
    const staging = { HOS_STAGING: "1" };
    expect(stagingRecipientAllowed("info@houseofserendip.com", staging)).toBe(true);
    expect(stagingRecipientAllowed("real.customer@gmail.com", staging)).toBe(false);
    expect(
      stagingRecipientAllowed("tester@hotmail.com", {
        ...staging,
        HOS_EMAIL_ALLOWLIST: "tester@hotmail.com, @houseofserendip.com",
      }),
    ).toBe(true);
    expect(stagingRecipientAllowed("real.customer@gmail.com", {})).toBe(true);
  });
});
