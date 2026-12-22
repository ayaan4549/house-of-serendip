// Maps stored media keys to browser URLs. Bundled showcase images keep their built asset URL;
// uploaded images are served from the database at /media/<id>.
const BUNDLED = import.meta.glob("/src/assets/*.{jpg,jpeg,png,webp}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;
const byName = new Map(Object.entries(BUNDLED).map(([path, url]) => [path.split("/").pop()!, url]));

export function mediaUrl(storageKey: string, id?: string): string {
  if (storageKey.startsWith("bundled:"))
    return byName.get(storageKey.slice(8).split("#")[0]!) ?? "";
  return id ? `/media/${id}` : "";
}

/** Reverse lookup used once when importing the showcase catalogue. */
export function bundledKey(url: string | undefined): string | null {
  if (!url) return null;
  for (const [name, u] of byName) if (u === url) return "bundled:" + name;
  return null;
}
