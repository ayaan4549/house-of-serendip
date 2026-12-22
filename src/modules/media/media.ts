import { PRODUCTS } from "@/data/products";
import { propose, type Proposal, type Details } from "@/modules/artisan/portal";
import type { RetailState } from "@/modules/commerce/retail";
import type { StaffRole, Submission } from "@/modules/admin/model";
import { mediaSlug } from "./catalogue";
import type { MediaDraft, MediaAsset } from "./types";

export const MAX_ASSETS = 8;
export const MAX_VIDEO_BYTES = 12 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const sampleSources = new Set(PRODUCTS.map((p) => p.image));
const check: (condition: unknown, message: string) => asserts condition = (condition, message) => {
  if (!condition) throw new Error(message);
};
export function sampleMedia(category: string): MediaDraft {
  const p = PRODUCTS.find((p) => p.category === category);
  check(p, "invalid");
  return {
    kind: "image",
    purpose: "product",
    src: p.image,
    label: "Recovered illustrative test photograph",
    bytes: 0,
  };
}
function validateDraft(a: MediaDraft) {
  check(
    ["product", "detail", "lifestyle", "artisan", "craft-video", "receipt"].includes(a.purpose),
    "invalid",
  );
  check(
    a.label.length > 0 && a.label.length <= 100 && Number.isSafeInteger(a.bytes) && a.bytes >= 0,
    "invalid",
  );
  if (a.kind === "image") {
    check(
      a.purpose !== "craft-video" &&
        a.bytes <= MAX_IMAGE_BYTES &&
        (sampleSources.has(a.src) ||
          (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.src) && a.src.length <= 2_800_000)),
      "invalid",
    );
  } else {
    check(
      a.kind === "video" &&
        a.purpose === "craft-video" &&
        a.bytes > 0 &&
        a.bytes <= MAX_VIDEO_BYTES &&
        /^blob:https?:\/\/[^/]+\/[a-z0-9-]+$/i.test(a.src),
      "invalid",
    );
  }
}
function assets(drafts: readonly MediaDraft[], previous: readonly MediaAsset[] = []): MediaAsset[] {
  check(drafts.length + previous.length <= MAX_ASSETS, "invalid");
  drafts.forEach(validateDraft);
  const n = Math.max(0, ...previous.map((a) => Number(a.id.split("-").at(-1)) || 0));
  return drafts.map((a, i) => ({
    id: "MEDIA-" + (n + i + 1),
    kind: a.kind,
    purpose: a.purpose,
    src: a.src,
    label: a.label,
    bytes: a.bytes,
    status: "review",
    ...(a.lotId ? { lotId: a.lotId } : {}),
  }));
}
function audit(
  s: RetailState,
  p: Submission,
  actor: StaffRole,
  action: string,
  at: string,
): RetailState {
  return {
    ...s,
    revision: s.revision + 1,
    catalog: { ...s.catalog, [mediaSlug(p.id)]: p.id },
    workspace: {
      ...s.workspace,
      submissions: s.workspace.submissions.map((x) => (x.id === p.id ? p : x)),
      audit: [
        ...s.workspace.audit,
        { id: s.workspace.audit.length + 1, actor, action, target: p.id, at },
      ],
    },
  };
}
export function submitWithMedia(
  s: RetailState,
  role: StaffRole,
  supplierId: string,
  proposal: Proposal,
  drafts: MediaDraft[],
  consent: boolean,
  at: string,
): RetailState {
  check(role === "admin" || role === "supplier", "access");
  check(
    consent &&
      drafts.length &&
      drafts.some((a) => a.kind === "image" && a.purpose === "product") &&
      drafts.every((a) => a.purpose !== "receipt" && !a.lotId),
    "invalid",
  );
  check(s.workspace.submissions.filter((p) => p.media).length < 30, "invalid");
  const media = assets(drafts);
  const n = propose(
    s,
    supplierId,
    {
      ...proposal,
      details: { ...proposal.details, photo: true, video: media.some((a) => a.kind === "video") },
    },
    at,
  );
  const p = n.workspace.submissions.at(-1)!;
  return audit(
    n,
    { ...p, media, source: role === "admin" ? "admin-assisted" : "supplier" },
    role,
    "media-submission",
    at,
  );
}
type MediaCommand =
  | { kind: "add"; drafts: MediaDraft[] }
  | { kind: "moderate"; id: string; status: "approved" | "rejected" }
  | { kind: "remove"; id: string }
  | { kind: "first"; id: string }
  | { kind: "details"; details: Details; name: string };
export function manageMedia(
  s: RetailState,
  role: StaffRole,
  supplierId: string,
  productId: string,
  cmd: MediaCommand,
  at: string,
): RetailState {
  const p = s.workspace.submissions.find((p) => p.id === productId);
  check(p && (role === "admin" || (role === "supplier" && p.supplierId === supplierId)), "access");
  const supplier = s.workspace.suppliers.find((x) => x.id === p.supplierId);
  check(
    role === "admin" || (supplier && ["approved", "pending"].includes(supplier.status)),
    "access",
  );
  check(p.media !== undefined, "invalid");
  const old = p.media;
  let next = [...old],
    result = s,
    name = p.name;
  if (cmd.kind === "add") {
    check(
      cmd.drafts.length > 0 &&
        cmd.drafts.every((a) =>
          a.purpose === "receipt"
            ? role === "admin" &&
              a.kind === "image" &&
              !!a.lotId &&
              s.workspace.operations.lots.some(
                (l) =>
                  l.id === a.lotId &&
                  l.productId === p.id &&
                  l.supplierId === p.supplierId &&
                  l.received > 0,
              )
            : !a.lotId && (role === "admin" ? p.status !== "published" : p.status === "review"),
        ),
      "access",
    );
    next.push(
      ...assets(cmd.drafts, old).map((a) =>
        a.purpose === "receipt" ? { ...a, status: "approved" as const } : a,
      ),
    );
  } else if (cmd.kind === "details") {
    check(
      role === "admin" &&
        (p.status === "review" || p.status === "approved") &&
        cmd.name.trim() &&
        cmd.name.length <= 80,
      "access",
    );
    const d = cmd.details;
    check(
      [d.description, d.materials, d.colours, d.dimensions, d.variation, d.origin, d.story].every(
        (v) => v.trim() && v.length <= 400,
      ),
      "invalid",
    );
    const existing = s.portal.details[p.id];
    check(existing && d.edition === existing.edition, "invalid");
    name = cmd.name.trim();
    result = {
      ...s,
      portal: {
        ...s.portal,
        details: {
          ...s.portal.details,
          [p.id]: {
            ...existing,
            description: d.description,
            materials: d.materials,
            colours: d.colours,
            dimensions: d.dimensions,
            variation: d.variation,
            origin: d.origin,
            story: d.story,
          },
        },
      },
    };
  } else {
    const a = old.find((x) => x.id === cmd.id);
    check(a && (a.purpose === "receipt" ? role === "admin" : p.status !== "published"), "access");
    if (cmd.kind === "moderate") {
      check(
        role === "admin" &&
          a.purpose !== "receipt" &&
          ["approved", "rejected"].includes(cmd.status),
        "access",
      );
      next = old.map((x) => (x.id === a.id ? { ...x, status: cmd.status } : x));
    } else if (cmd.kind === "first") {
      check(
        role === "admin" &&
          a.purpose === "product" &&
          a.kind === "image" &&
          a.status === "approved",
        "access",
      );
      next = [a, ...old.filter((x) => x.id !== a.id)];
    } else {
      check(
        role === "admin" ||
          (p.status === "review" && a.status === "review" && a.purpose !== "receipt"),
        "access",
      );
      next = old.filter((x) => x.id !== a.id);
    }
  }
  return audit(result, { ...p, name, media: next }, role, "media-" + cmd.kind, at);
}
