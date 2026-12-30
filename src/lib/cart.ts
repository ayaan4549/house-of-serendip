// Pure cart rules for the local, demo-only cart. No orders are ever placed.
export type CartLine = { slug: string; qty: number };

export const MAX_QTY_PER_LINE = 10;

function clampQty(qty: number): number {
  if (!Number.isFinite(qty)) return 1;
  return Math.min(MAX_QTY_PER_LINE, Math.max(1, Math.floor(qty)));
}

export function addToCart(lines: CartLine[], slug: string, qty = 1): CartLine[] {
  const existing = lines.find((l) => l.slug === slug);
  if (existing) {
    return lines.map((l) => (l.slug === slug ? { slug, qty: clampQty(l.qty + qty) } : l));
  }
  return [...lines, { slug, qty: clampQty(qty) }];
}

export function setQty(lines: CartLine[], slug: string, qty: number): CartLine[] {
  if (qty <= 0) return removeFromCart(lines, slug);
  return lines.map((l) => (l.slug === slug ? { slug, qty: clampQty(qty) } : l));
}

export function removeFromCart(lines: CartLine[], slug: string): CartLine[] {
  return lines.filter((l) => l.slug !== slug);
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.qty, 0);
}

/** Subtotal in pence, ignoring lines whose product is unknown. */
export function cartSubtotalPence(
  lines: CartLine[],
  priceOf: (slug: string) => number | undefined,
): number {
  return lines.reduce((sum, l) => sum + (priceOf(l.slug) ?? 0) * l.qty, 0);
}

export function formatGBP(pence: number): string {
  const pounds = pence / 100;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: Number.isInteger(pounds) ? 0 : 2,
  }).format(pounds);
}

/** Reads untrusted stored JSON and keeps only well-formed lines. */
export function parseStoredCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const out: CartLine[] = [];
    for (const item of data) {
      if (
        item &&
        typeof item === "object" &&
        typeof (item as { slug?: unknown }).slug === "string" &&
        typeof (item as { qty?: unknown }).qty === "number"
      ) {
        const { slug, qty } = item as CartLine;
        if (qty > 0) out.push({ slug, qty: clampQty(qty) });
      }
    }
    return out;
  } catch {
    return [];
  }
}
