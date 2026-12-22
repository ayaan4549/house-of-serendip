import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from "./media";
import type { MediaDraft, MediaPurpose } from "./types";

const jpeg = (b: Uint8Array) => b[0] === 255 && b[1] === 216 && b[2] === 255;
const png = (b: Uint8Array) => [137, 80, 78, 71, 13, 10, 26, 10].every((x, i) => b[i] === x);
const stringAt = (b: Uint8Array, i: number, n: number) => String.fromCharCode(...b.slice(i, i + n));
export function acceptedFile(type: string, bytes: number, b: Uint8Array) {
  if (!bytes || bytes < 0) return false;
  if (type === "image/jpeg") return bytes <= MAX_IMAGE_BYTES && jpeg(b);
  if (type === "image/png") return bytes <= MAX_IMAGE_BYTES && png(b);
  if (type === "image/webp")
    return bytes <= MAX_IMAGE_BYTES && stringAt(b, 0, 4) === "RIFF" && stringAt(b, 8, 4) === "WEBP";
  if (type === "video/mp4") return bytes <= MAX_VIDEO_BYTES && stringAt(b, 4, 4) === "ftyp";
  if (type === "video/webm")
    return bytes <= MAX_VIDEO_BYTES && [26, 69, 223, 163].every((x, i) => b[i] === x);
  return false;
}
export function releaseMedia(drafts: readonly { src: string }[]) {
  for (const a of drafts) if (a.src.startsWith("blob:")) URL.revokeObjectURL(a.src);
}
export async function localMedia(
  file: File,
  purpose: MediaPurpose,
  lotId?: string,
): Promise<MediaDraft> {
  const bytes = file.size;
  if (!acceptedFile(file.type, bytes, new Uint8Array(await file.slice(0, 16).arrayBuffer())))
    throw new Error("invalid");
  const video = file.type.startsWith("video/");
  if (video !== (purpose === "craft-video")) throw new Error("invalid");
  if (video) {
    // Video remains a local object URL. Validate that the browser can read metadata.
    const src = URL.createObjectURL(file);
    try {
      const el = document.createElement("video");
      el.preload = "metadata";
      const duration = await new Promise<number>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("invalid")), 5000);
        el.onloadedmetadata = () => {
          clearTimeout(timer);
          resolve(el.duration);
        };
        el.onerror = () => {
          clearTimeout(timer);
          reject(new Error("invalid"));
        };
        el.src = src;
      }).finally(() => {
        el.removeAttribute("src");
        el.load();
      });
      if (!Number.isFinite(duration) || duration <= 0 || duration > 60) throw new Error("invalid");
      return { kind: "video", purpose, src, label: "Local demonstration video", bytes };
    } catch (e) {
      URL.revokeObjectURL(src);
      throw e;
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (
      !image.naturalWidth ||
      !image.naturalHeight ||
      image.naturalWidth * image.naturalHeight > 30_000_000
    )
      throw new Error("invalid");
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("invalid");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Re-encode to strip metadata and bound image dimensions (no actual upload).
    const src = canvas.toDataURL("image/jpeg", 0.78);
    if (src.length > 2_800_000) throw new Error("invalid");
    return {
      kind: "image",
      purpose,
      src,
      label: "Local demonstration photograph",
      bytes,
      ...(lotId ? { lotId } : {}),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
