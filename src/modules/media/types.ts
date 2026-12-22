// Only temporary browser-session references, never real upload endpoints.
export type MediaPurpose =
  "product" | "detail" | "lifestyle" | "artisan" | "craft-video" | "receipt";
export type MediaAsset = {
  id: string;
  kind: "image" | "video";
  purpose: MediaPurpose;
  src: string;
  label: string;
  bytes: number;
  status: "review" | "approved" | "rejected";
  lotId?: string;
};
export type MediaDraft = Omit<MediaAsset, "id" | "status">;
export const publicMedia = (assets: readonly MediaAsset[] = []) =>
  assets.filter((a) => a.status === "approved" && a.purpose !== "receipt");
export const heroMedia = (assets: readonly MediaAsset[] = []) =>
  publicMedia(assets).find((a) => a.kind === "image" && a.purpose === "product");
