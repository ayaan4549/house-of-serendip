import { describe, it, expect } from "vitest";
import {
  initialRetail,
  offer,
  setBasket,
  quote,
  placeOrder,
  manageOrder,
} from "@/modules/commerce/retail";
import { applyCommand } from "@/modules/admin/model";
import { loadMediaReviewExample } from "@/modules/media/example";
import { manageMedia, sampleMedia, submitWithMedia } from "@/modules/media/media";
import { mediaSlug, submittedProducts } from "@/modules/media/catalogue";
import { portalProjection } from "@/modules/artisan/portal";
import { acceptedFile } from "@/modules/media/local-files";
import { adminPriceList } from "@/modules/trade/trade";
const at = "2026-12-20T10:00:00Z";
const details = {
  description: "Example",
  materials: "Cotton",
  colours: "Cream",
  dimensions: "40cm",
  variation: "Example",
  origin: "Demo district",
  story: "Illustrative story",
  edition: "standard" as const,
  photo: true,
  video: false,
};
const proposal = {
  name: "Media example",
  craft: "batik" as const,
  quantity: 2,
  minimum: { currency: "GBP" as const, minor: 1000 },
  details,
};
const photo = sampleMedia("batik");
function ready() {
  const s = loadMediaReviewExample(initialRetail(), at);
  const p = s.workspace.submissions.at(-1)!;
  return { s, p };
}
function publish() {
  let { s, p } = ready();
  s = manageMedia(
    s,
    "admin",
    p.supplierId,
    p.id,
    { kind: "moderate", id: p.media![0]!.id, status: "approved" },
    at,
  );
  s = { ...s, workspace: applyCommand(s.workspace, "admin", { type: "publish", id: p.id }, at) };
  return { s, p, slug: mediaSlug(p.id) };
}
describe("Stage 7B media publication workflow", () => {
  it("supplier and admin-assisted submissions share the same owner-scoped review queue", () => {
    let s = submitWithMedia(initialRetail(), "supplier", "SUP-0001", proposal, [photo], true, at);
    const a = s.workspace.submissions.at(-1)!;
    s = submitWithMedia(s, "admin", "SUP-0002", proposal, [photo], true, at);
    const b = s.workspace.submissions.at(-1)!;
    expect(a.source).toEqual("supplier");
    expect(b.source).toEqual("admin-assisted");
    expect(a.status).toEqual("review");
    expect(b.status).toEqual("review");
    expect(portalProjection(s, "SUP-0001").products.find((p) => p.id === a.id)?.media).toHaveLength(
      1,
    );
    expect(portalProjection(s, "SUP-0001").products.some((p) => p.id === b.id)).toBe(false);
    expect(portalProjection(s, "SUP-0002").products.find((p) => p.id === b.id)?.media).toHaveLength(
      1,
    );
    expect(submittedProducts(s)).toHaveLength(0);
    expect(() =>
      manageMedia(s, "supplier", "SUP-0002", a.id, { kind: "remove", id: a.media![0]!.id }, at),
    ).toThrow("access");
  });
  it("requires consent, main image, allowed media and valid role; rejects external or SVG URLs", () => {
    expect(() =>
      submitWithMedia(initialRetail(), "supplier", "SUP-0001", proposal, [photo], false, at),
    ).toThrow();
    expect(() =>
      submitWithMedia(
        initialRetail(),
        "supplier",
        "SUP-0001",
        proposal,
        [{ ...photo, purpose: "detail" }],
        true,
        at,
      ),
    ).toThrow();
    expect(() =>
      submitWithMedia(
        initialRetail(),
        "supplier",
        "SUP-0001",
        proposal,
        [{ ...photo, src: "https://example.org/photo.jpg" }],
        true,
        at,
      ),
    ).toThrow();
    expect(() =>
      submitWithMedia(initialRetail(), "content", "SUP-0001", proposal, [photo], true, at),
    ).toThrow("access");
    expect(() =>
      submitWithMedia(
        initialRetail(),
        "supplier",
        "SUP-0001",
        proposal,
        Array(9).fill(photo),
        true,
        at,
      ),
    ).toThrow();
  });
  it("even approved stock and prices cannot publish before an admin approves the main photo", () => {
    const { s, p } = ready();
    expect(() => applyCommand(s.workspace, "admin", { type: "publish", id: p.id }, at)).toThrow(
      /main image/,
    );
    expect(() =>
      manageMedia(
        s,
        "supplier",
        p.supplierId,
        p.id,
        { kind: "moderate", id: p.media![0]!.id, status: "approved" },
        at,
      ),
    ).toThrow("access");
    expect(() => applyCommand(s.workspace, "supplier", { type: "publish", id: p.id }, at)).toThrow(
      "Permission",
    );
    expect(submittedProducts(s)).toHaveLength(0);
  });
  it("publishes only approved media and attributed product details; withdrawal or suspension hides it", () => {
    let { s, p, slug } = publish();
    const published = submittedProducts(s)[0]!;
    expect(published.slug).toEqual(slug);
    expect(published.makerBrand).toEqual("Demo Textile Studio");
    expect(published.gallery).toHaveLength(1);
    for (const forbidden of ["minimum", "agreed", "wholesale", "costMinor", "lotId", "email"])
      expect(JSON.stringify(published)).not.toContain('"' + forbidden + '":');
    expect(() =>
      manageMedia(s, "admin", p.supplierId, p.id, { kind: "remove", id: p.media![0]!.id }, at),
    ).toThrow("access");
    const suspended = applyCommand(
      s.workspace,
      "admin",
      { type: "verify", id: p.supplierId, status: "suspended" },
      at,
    );
    expect(submittedProducts({ ...s, workspace: suspended })).toHaveLength(0);
    s = {
      ...s,
      workspace: applyCommand(s.workspace, "admin", { type: "unpublish", id: p.id }, at),
    };
    expect(submittedProducts(s)).toHaveLength(0);
    expect(offer(s, slug)).toBeUndefined();
  });
  it("only administrator may add receipt proof to a received lot; never leaks into public gallery", () => {
    let { s, p } = publish();
    const lot = s.workspace.operations.lots.find((l) => l.productId === p.id)!;
    const receipt = { ...photo, purpose: "receipt" as const, lotId: lot.id };
    expect(() =>
      manageMedia(s, "supplier", p.supplierId, p.id, { kind: "add", drafts: [receipt] }, at),
    ).toThrow();
    expect(() =>
      manageMedia(
        s,
        "admin",
        p.supplierId,
        p.id,
        { kind: "add", drafts: [{ ...receipt, lotId: "FAKE" }] },
        at,
      ),
    ).toThrow();
    s = manageMedia(s, "admin", p.supplierId, p.id, { kind: "add", drafts: [receipt] }, at);
    expect(submittedProducts(s)[0]?.gallery).toHaveLength(1);
    expect(
      portalProjection(s, p.supplierId)
        .products.find((x) => x.id === p.id)
        ?.media?.some((a) => a.lotId === lot.id),
    ).toBe(true);
    expect(portalProjection(s, "SUP-0002").products.some((x) => x.id === p.id)).toBe(false);
  });
  it("uses the existing retail and wholesale prices and inventory, preserves attribution on orders", () => {
    let { s, p, slug } = publish();
    expect(offer(s, slug)?.available).toBe(4);
    expect(adminPriceList(s, "admin").some((x) => x.slug === slug)).toBe(true);
    expect(() => setBasket(s, slug, 5, at)).toThrow();
    s = setBasket(s, slug, 1, at);
    const q = quote(s, "", "standard");
    s = placeOrder(
      s,
      {
        requestId: "DEMO-CHECKOUT-" + s.revision,
        signature: q.signature,
        code: "",
        shipping: "standard",
        addressId: "glasgow",
      },
      at,
    );
    const o = s.orders.at(-1)!;
    expect(o.lines[0]?.supplierId).toBe(p.supplierId);
    expect(o.lines[0]?.productId).toBe(p.id);
    expect(o.lines[0]?.agreed.minor).toBe(1000);
    expect(offer(s, slug)?.available).toBe(3);
    s = manageOrder(s, "admin", o.id, { kind: "confirm" }, at);
    s = manageOrder(s, "admin", o.id, { kind: "process" }, at);
    s = manageOrder(
      s,
      "admin",
      o.id,
      { kind: "dispatch", lineId: o.lines[0]!.id, quantity: 1 },
      at,
    );
    s = manageOrder(s, "admin", o.id, { kind: "deliver" }, at);
    expect(portalProjection(s, p.supplierId).confirmed[0]?.minor).toBe(1000);
  });
  it("validates signatures and size independently of file type display", () => {
    expect(acceptedFile("image/jpeg", 100, new Uint8Array([255, 216, 255]))).toBe(true);
    expect(acceptedFile("image/jpeg", 100, new Uint8Array([60, 115, 118, 103]))).toBe(false);
    expect(acceptedFile("image/svg+xml", 50, new Uint8Array([60, 115, 118, 103]))).toBe(false);
    expect(acceptedFile("image/jpeg", 10_000_000, new Uint8Array([255, 216, 255]))).toBe(false);
    expect(acceptedFile("video/mp4", 100, new Uint8Array([0, 0, 0, 20, 102, 116, 121, 112]))).toBe(
      true,
    );
  });
});
