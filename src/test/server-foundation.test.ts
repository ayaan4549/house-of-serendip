import { describe, expect, it } from "vitest";
import { MIGRATIONS, splitStatements } from "@/server/migrations";
import { base32, matchTotp, requireRole, type User } from "@/server/auth";
import { totp } from "../../backend/auth";
import { stagingActive, stagingConfigIssue } from "@/lib/staging-gate";
import { dbConfigured, dbSettings } from "@/server/db";

describe("migrations", () => {
  it("splits every migration into complete statements", () => {
    const all = MIGRATIONS.flatMap(([, sql]) => splitStatements(sql));
    const creates = all.filter((s) => s.startsWith("CREATE TABLE")).length;
    expect(creates).toBe(88 + 17 + 2 + 5 + 1 + 1);
    for (const s of all) {
      expect(s.endsWith(";")).toBe(false);
      expect(s.split("(").length).toBe(s.split(")").length); // balanced brackets: no statement cut in half
    }
  });
  it("keeps migrations in order and never includes down files", () => {
    expect(MIGRATIONS.map(([v]) => v)).toEqual([...MIGRATIONS.map(([v]) => v)].sort());
    for (const [, sql] of MIGRATIONS) expect(sql).not.toMatch(/DROP TABLE/i);
  });
});

describe("authenticator codes", () => {
  it("encodes base32 per RFC 4648", () => expect(base32(Buffer.from("foobar"))).toBe("MZXW6YTBOI"));
  it("accepts the current code once and rejects replay", () => {
    const secret = Buffer.from("12345678901234567890");
    const now = 59_000; // RFC 6238 test time
    expect(totp(secret, Math.floor(now / 30_000))).toBe("287082");
    const step = matchTotp(secret, "287082", null, now);
    expect(step).not.toBeNull();
    expect(matchTotp(secret, "287082", step, now)).toBeNull();
    expect(matchTotp(secret, "000000", null, now)).toBeNull();
    expect(matchTotp(secret, "28708", null, now)).toBeNull();
  });
});

describe("role checks", () => {
  const user = (role: User["role"]): User => ({
    id: "a",
    email: "x@y.z",
    role,
    organisationId: "o",
    organisationName: "O",
    locale: "en",
  });
  it("denies anonymous and wrong roles", () => {
    expect(() => requireRole(null, ["owner"])).toThrow();
    expect(() => requireRole(user("supplier"), ["owner", "staff"])).toThrow();
    expect(requireRole(user("staff"), ["owner", "staff"]).role).toBe("staff");
  });
});

describe("staging gate", () => {
  const host = "moral-lemonchiffon-crow-01.hostingersite.com";
  const env = { HOS_STAGING: "1", HOS_STAGING_HOST: host, HOS_STAGING_PASSWORD: "x".repeat(40) };
  it("is off unless explicitly enabled, so production is unaffected", () => {
    expect(stagingActive({})).toBe(false);
    expect(stagingActive(env)).toBe(true);
  });
  it("recognises the public host forwarded by Hostinger's proxy", () => {
    const req = new Request("http://127.0.0.1:3000/", { headers: { "x-forwarded-host": host } });
    expect(stagingConfigIssue(req, env)).toBeNull();
    expect(
      stagingConfigIssue(req, { ...env, HOS_STAGING_HOST: "https://" + host + "/" }),
    ).toBeNull();
    expect(stagingConfigIssue(new Request("http://127.0.0.1:3000/"), env)).toBe(
      "request-host-mismatch",
    );
    expect(stagingConfigIssue(req, { ...env, HOS_STAGING_PASSWORD: "tooshort" })).toBe(
      "password-configuration",
    );
  });
});

describe("database configuration", () => {
  it("requires all four connection settings", () => {
    expect(dbConfigured({})).toBe(false);
    expect(
      dbConfigured({ HOS_DB_HOST: "h", HOS_DB_NAME: "n", HOS_DB_USER: "u", HOS_DB_PASSWORD: "p" }),
    ).toBe(true);
  });
});

describe("secret cleaning", () => {
  it("strips quotes and stray whitespace that hosting panels add", async () => {
    const { cleanSecret, stagingConfigIssue } = await import("@/lib/staging-gate");
    const pw = "A".repeat(40);
    expect(cleanSecret(`"${pw}"\n`)).toBe(pw);
    expect(cleanSecret(` '${pw}' `)).toBe(pw);
    const req = new Request("https://moral-lemonchiffon-crow-01.hostingersite.com/");
    expect(
      stagingConfigIssue(req, {
        HOS_STAGING_HOST: "moral-lemonchiffon-crow-01.hostingersite.com",
        HOS_STAGING_PASSWORD: `"${pw}"\n`,
      }),
    ).toBeNull();
  });
});

describe("catalogue image checks", () => {
  it("accepts only real JPEG, PNG and WebP bytes", async () => {
    const { sniffImage } = await import("@/server/catalogue");
    expect(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1]))).toBe("image/jpeg");
    expect(sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe(
      "image/png",
    );
    expect(
      sniffImage(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")])),
    ).toBe("image/webp");
    expect(sniffImage(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImage(Buffer.from("%PDF-1.7"))).toBeNull();
  });
  it("maps bundled showcase images both ways", async () => {
    const { bundledKey, mediaUrl } = await import("@/modules/catalogue/media-url");
    const { PRODUCTS } = await import("@/data/products");
    const key = bundledKey(PRODUCTS[0]!.image);
    expect(key).toMatch(/^bundled:/);
    expect(mediaUrl(key! + "#abcd1234")).toBe(PRODUCTS[0]!.image);
    expect(mediaUrl("db:x", "11111111-1111-1111-1111-111111111111")).toBe(
      "/media/11111111-1111-1111-1111-111111111111",
    );
  });
});
