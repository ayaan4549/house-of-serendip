// Catalogue: products, collections, makers, prices and images stored in MySQL.
// Public reads return only published records; every write is staff-only, validated and audited.
import { createHash, randomUUID } from "node:crypto";
import { PRODUCTS, type Product } from "@/data/products";
import { MAKERS, type Maker } from "@/data/makers";
import {
  COLLECTIONS,
  type Collection,
  type CollectionStatus,
} from "@/modules/catalogue/collections";
import { bundledKey, mediaUrl } from "@/modules/catalogue/media-url";
import type { PublicCatalogue } from "@/modules/catalogue/catalogue-context";
import { audit, type User } from "./auth";
import { db, tx, type Db } from "./db";

export class CatalogueError extends Error {}
const fail = (m: string): never => {
  throw new CatalogueError(m);
};

let cache: { at: number; value: PublicCatalogue | null } | undefined;
export const invalidateCatalogue = () => {
  cache = undefined;
};

// ---------------- helpers ----------------
let hasParent: boolean | undefined;
/**
 * Whether database update 014 (subcollections) is installed. Until it is, collections behave as before
 * (all top level), so the storefront keeps working between deploying the code and installing the update.
 */
export async function collectionsHaveParents(): Promise<boolean> {
  if (hasParent) return true;
  const [r] = await db().rows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'collections' AND COLUMN_NAME = 'parent_id'",
  );
  hasParent = Number(r?.n) > 0;
  return hasParent;
}
/** SQL pieces for the parent slug of collection alias `c`. */
const parentSql = async () =>
  (await collectionsHaveParents())
    ? { col: "pc.slug AS parent_slug", join: "LEFT JOIN collections pc ON pc.id = c.parent_id" }
    : { col: "NULL AS parent_slug", join: "" };
async function platformOrg(d: Db): Promise<string> {
  const [r] = await d.rows<{ id: string }>(
    "SELECT id FROM organisations WHERE kind = 'platform' ORDER BY created_at LIMIT 1",
  );
  return r?.id ?? fail("Platform organisation missing. Complete setup first.");
}
async function priceList(d: Db, channel: "retail" | "wholesale"): Promise<string> {
  const [r] = await d.rows<{ id: string }>(
    "SELECT id FROM price_lists WHERE channel = ? AND currency = 'GBP' LIMIT 1",
    [channel],
  );
  if (r) return r.id;
  const id = randomUUID();
  await d.exec("INSERT INTO price_lists (id, channel, currency, name) VALUES (?,?, 'GBP', ?)", [
    id,
    channel,
    channel === "retail" ? "UK retail (GBP)" : "UK wholesale (GBP)",
  ]);
  return id;
}
async function addBundledMedia(
  d: Db,
  org: string,
  url: string | undefined,
): Promise<string | null> {
  const key = bundledKey(url);
  if (!key) return null;
  const id = randomUUID();
  await d.exec(
    "INSERT INTO media_assets (id, organisation_id, storage_key, mime_type, sha256, byte_size, status) VALUES (?,?,?,?,?,0,'approved')",
    [id, org, `${key}#${id.slice(0, 8)}`, "image/jpeg", "0".repeat(64)],
  );
  return id;
}
const skuFor = (slug: string) =>
  ("HOS-" + slug.toUpperCase().replace(/[^A-Z0-9]+/g, "-")).slice(0, 60);
const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);

// ---------------- collection structure ----------------
/** Creates any of the seven standard collections that are missing (structure only, no products). */
async function ensureCollections(d: Db, platform: string): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const c of COLLECTIONS as readonly Collection[]) {
    const [existing] = await d.rows<{ id: string }>("SELECT id FROM collections WHERE slug = ?", [
      c.slug,
    ]);
    if (existing) {
      ids.set(c.id, existing.id);
      continue;
    }
    const id = randomUUID();
    const hero = await addBundledMedia(d, platform, c.image);
    await d.exec(
      "INSERT INTO collections (id, slug, sort_order, status, hero_id) VALUES (?,?,?,?,?)",
      [id, c.slug, c.order, c.status, hero],
    );
    for (const [locale, t] of Object.entries(c.translations)) {
      if (!t) continue;
      await d.exec(
        "INSERT INTO collection_translations (collection_id, locale, title, introduction, description, image_alt) VALUES (?,?,?,?,?,?)",
        [id, locale, t.title, t.introduction, t.description, t.imageAlt ?? null],
      );
    }
    ids.set(c.id, id);
  }
  return ids;
}

/** Owner action for a new database: sets up the seven collections without any demo products. */
export async function createCollections(user: User): Promise<number> {
  if (user.role !== "owner") fail("Only the owner can do this.");
  const created = await tx(async (d) => {
    const [n] = await d.rows<{ n: number }>("SELECT COUNT(*) AS n FROM collections");
    await ensureCollections(d, await platformOrg(d));
    const [m] = await d.rows<{ n: number }>("SELECT COUNT(*) AS n FROM collections");
    return Number(m?.n) - Number(n?.n);
  });
  invalidateCatalogue();
  return created;
}

// ---------------- one-time showcase import ----------------
/** Copies the built-in showcase (7 collections, makers, products, images, prices) into the database as demo records. */
export async function importShowcase(user: User): Promise<{ products: number }> {
  return tx(async (d) => {
    const [n] = await d.rows<{ n: number }>("SELECT COUNT(*) AS n FROM products");
    if (Number(n?.n) > 0) fail("The catalogue has already been imported.");
    const platform = await platformOrg(d);
    const retail = await priceList(d, "retail");
    await priceList(d, "wholesale");
    const makerOrg = new Map<string, string>();
    const ensureMaker = async (m: Maker | undefined, fallbackId: string) => {
      const key = m?.id ?? fallbackId;
      if (makerOrg.has(key)) return makerOrg.get(key)!;
      const org = randomUUID();
      await d.exec(
        "INSERT INTO organisations (id, kind, name, status, mode) VALUES (?, 'artisan', ?, 'approved', 'demo')",
        [org, m?.title ?? key],
      );
      const image = await addBundledMedia(d, org, m?.image);
      await d.exec(
        `INSERT INTO artisan_profiles (organisation_id, display_name, verification_status, story, public_slug, craft, region_label, image_media_id)
                    VALUES (?,?, 'demo', ?,?,?,?,?)`,
        [org, m?.title ?? key, m?.story ?? null, key, m?.craft ?? null, m?.region ?? null, image],
      );
      makerOrg.set(key, org);
      return org;
    };
    for (const m of MAKERS) await ensureMaker(m, m.id);
    const collectionIds = await ensureCollections(d, platform);
    for (const p of PRODUCTS) {
      const artisan = await ensureMaker(
        MAKERS.find((m) => m.id === p.makerId),
        p.makerId,
      );
      const id = randomUUID(),
        variant = randomUUID();
      await d.exec(
        "INSERT INTO products (id, artisan_id, collection_id, slug, status, mode, featured, unique_item) VALUES (?,?,?,?, 'published', 'demo', ?, ?)",
        [
          id,
          artisan,
          collectionIds.get(p.category) ?? fail(`Unknown collection ${p.category}`),
          p.slug,
          !!p.featured,
          !!p.unique,
        ],
      );
      await d.exec(
        "INSERT INTO product_translations (product_id, locale, title, description) VALUES (?, 'en', ?, ?)",
        [id, p.name, p.description],
      );
      await d.exec(
        "INSERT INTO product_details (product_id, locale, short_text, variation, materials, dimensions, colours) VALUES (?, 'en', ?,?,?,?,?)",
        [
          id,
          p.short,
          p.variation ?? null,
          JSON.stringify(p.materials ?? []),
          p.dimensions ?? null,
          p.colours ?? null,
        ],
      );
      await d.exec(
        "INSERT INTO variants (id, artisan_id, product_id, sku, attributes) VALUES (?,?,?,?, '{}')",
        [variant, artisan, id, skuFor(p.slug)],
      );
      const images = [p.image, ...(p.gallery ?? []).map((g) => g.src)].filter(
        (v, i, a) => v && a.indexOf(v) === i,
      );
      let order = 0;
      for (const src of images) {
        const media = await addBundledMedia(d, artisan, src);
        if (media)
          await d.exec(
            "INSERT INTO product_media (product_id, artisan_id, media_id, sort_order) VALUES (?,?,?,?)",
            [id, artisan, media, order++],
          );
      }
      await d.exec(
        `INSERT INTO prices (id, variant_id, price_list_id, currency, amount_minor, status, approved_by, approved_at, min_quantity, valid_from)
                    VALUES (?,?,?, 'GBP', ?, 'approved', ?, UTC_TIMESTAMP(6), 1, UTC_TIMESTAMP(6))`,
        [randomUUID(), variant, retail, p.pricePence, user.id],
      );
    }
    await audit(
      d,
      user.id,
      user.organisationId,
      "catalogue.import_showcase",
      "catalogue",
      null,
      "success",
      { products: PRODUCTS.length },
    );
    invalidateCatalogue();
    return { products: PRODUCTS.length };
  });
}

// ---------------- reads ----------------
type ProductRow = {
  brand_name: string | null;
  attribution_consent_at: Date | null;
  supplier_status: string;
  id: string;
  slug: string;
  status: string;
  mode: "demo" | "verified";
  featured: number;
  unique_item: number;
  collection_slug: string;
  maker_slug: string | null;
  artisan_id: string;
  artisan_name: string;
  title: string;
  description: string;
  short_text: string | null;
  variation: string | null;
  materials: unknown;
  dimensions: string | null;
  colours: string | null;
  variant_id: string;
  sku: string;
  weight_g: number | null;
  length_mm: number | null;
  width_mm: number | null;
  height_mm: number | null;
  retail_minor: string | null;
  wholesale_minor: string | null;
  available: string | null;
  updated_at: Date;
};

const PRODUCT_SQL = `
  SELECT p.id, p.slug, p.status, p.mode, p.featured, p.unique_item, p.updated_at, c.slug AS collection_slug, ap.public_slug AS maker_slug, p.artisan_id,
         ap.display_name AS artisan_name, ap.brand_name, ap.attribution_consent_at, po.status AS supplier_status, t.title, t.description, pd.short_text, pd.variation, pd.materials, pd.dimensions, pd.colours, v.id AS variant_id, v.sku, v.weight_g, v.length_mm, v.width_mm, v.height_mm,
         (SELECT pr.amount_minor FROM prices pr JOIN price_lists pl ON pl.id = pr.price_list_id AND pl.channel = 'retail'
           WHERE pr.variant_id = v.id AND pr.status = 'approved' AND pr.min_quantity = 1 AND pr.valid_from <= UTC_TIMESTAMP(6)
             AND (pr.valid_until IS NULL OR pr.valid_until > UTC_TIMESTAMP(6)) ORDER BY pr.valid_from DESC LIMIT 1) AS retail_minor,
         (SELECT pr.amount_minor FROM prices pr JOIN price_lists pl ON pl.id = pr.price_list_id AND pl.channel = 'wholesale'
           WHERE pr.variant_id = v.id AND pr.status = 'approved' AND pr.min_quantity = 1 AND pr.valid_from <= UTC_TIMESTAMP(6)
             AND (pr.valid_until IS NULL OR pr.valid_until > UTC_TIMESTAMP(6)) ORDER BY pr.valid_from DESC LIMIT 1) AS wholesale_minor,
         (SELECT SUM(b.available_qty) FROM inventory_lots l JOIN lot_balances b ON b.lot_id = l.id WHERE l.variant_id = v.id) AS available
    FROM products p
    JOIN collections c ON c.id = p.collection_id
    JOIN artisan_profiles ap ON ap.organisation_id = p.artisan_id
    JOIN organisations po ON po.id = p.artisan_id
    JOIN product_translations t ON t.product_id = p.id AND t.locale = 'en'
    LEFT JOIN product_details pd ON pd.product_id = p.id AND pd.locale = 'en'
    JOIN variants v ON v.id = (SELECT v2.id FROM variants v2 WHERE v2.product_id = p.id ORDER BY v2.created_at LIMIT 1)`;

async function mediaFor(productIds: string[]): Promise<Map<string, { id: string; url: string }[]>> {
  const out = new Map<string, { id: string; url: string }[]>();
  if (!productIds.length) return out;
  const rows = await db().rows<{ product_id: string; id: string; storage_key: string }>(
    `SELECT pm.product_id, m.id, m.storage_key FROM product_media pm JOIN media_assets m ON m.id = pm.media_id
      WHERE m.status = 'approved' AND pm.product_id IN (${productIds.map(() => "?").join(",")}) ORDER BY pm.sort_order`,
    productIds,
  );
  for (const r of rows) {
    const list = out.get(r.product_id) ?? [];
    list.push({ id: r.id, url: mediaUrl(r.storage_key, r.id) });
    out.set(r.product_id, list);
  }
  return out;
}
const materialsOf = (v: unknown): string[] => {
  try {
    const a = typeof v === "string" ? JSON.parse(v) : v;
    return Array.isArray(a) ? a.map(String) : [];
  } catch {
    return [];
  }
};

/** Published catalogue for the storefront; null while the collections have not been set up. */
export async function publicCatalogue(): Promise<PublicCatalogue | null> {
  if (cache && Date.now() - cache.at < 15_000) return cache.value;
  const [count] = await db().rows<{ n: number }>("SELECT COUNT(*) AS n FROM collections");
  if (!Number(count?.n)) {
    cache = { at: Date.now(), value: null };
    return null;
  }
  const cols = await db().rows<{
    id: string;
    slug: string;
    sort_order: number;
    status: CollectionStatus;
    hero_key: string | null;
    hero_id: string | null;
    title: string;
    introduction: string;
    description: string;
    image_alt: string | null;
    parent_slug: string | null;
  }>(
    `SELECT c.id, c.slug, c.sort_order, c.status, m.storage_key AS hero_key, m.id AS hero_id, t.title, t.introduction, t.description, t.image_alt,
            ${(await parentSql()).col}
       FROM collections c JOIN collection_translations t ON t.collection_id = c.id AND t.locale = 'en' LEFT JOIN media_assets m ON m.id = c.hero_id
       ${(await parentSql()).join}`,
  );
  const makers = await db().rows<{
    organisation_id: string;
    public_slug: string;
    display_name: string;
    craft: string | null;
    region_label: string | null;
    story: string | null;
    mode: "demo" | "verified";
    image_key: string | null;
    image_id: string | null;
  }>(
    `SELECT ap.organisation_id, ap.public_slug, ap.display_name, ap.craft, ap.region_label, ap.story, o.mode, m.storage_key AS image_key, m.id AS image_id
       FROM artisan_profiles ap JOIN organisations o ON o.id = ap.organisation_id LEFT JOIN media_assets m ON m.id = ap.image_media_id
      WHERE ap.public_slug IS NOT NULL AND o.status = 'approved'`,
  );
  const rows = await db().rows<ProductRow>(
    PRODUCT_SQL +
      " WHERE p.status = 'published' AND po.status = 'approved' AND c.status IN ('published','upcoming') ORDER BY p.featured DESC, t.title",
  );
  const media = await mediaFor(rows.map((r) => r.id));
  const products: Product[] = rows
    .filter((r) => r.retail_minor !== null)
    .map((r) => {
      const images = media.get(r.id) ?? [];
      return {
        mode: r.mode,
        slug: r.slug,
        name: r.title,
        category: r.collection_slug as Product["category"],
        pricePence: Number(r.retail_minor),
        image: images[0]?.url ?? "",
        short: r.short_text ?? "",
        description: r.description,
        materials: materialsOf(r.materials),
        makerId: r.maker_slug ?? "",
        variation: r.variation ?? "",
        featured: !!r.featured,
        unique: !!r.unique_item,
        ...(r.dimensions ? { dimensions: r.dimensions } : {}),
        ...(r.colours ? { colours: r.colours } : {}),
        gallery: images.map((m, i) => ({ src: m.url, label: `${r.title} — image ${i + 1}` })),
        ...(r.mode === "verified" ? { available: Number(r.available ?? 0) } : {}),
        // A genuine supplier brand is shown only with their recorded consent.
        ...(r.mode === "verified" && r.attribution_consent_at
          ? { makerBrand: r.brand_name || r.artisan_name }
          : {}),
      };
    });
  const value: PublicCatalogue = {
    source: "database",
    products,
    makers: makers.map((m) => ({
      mode: m.mode,
      id: m.public_slug,
      title: m.display_name,
      craft: m.craft ?? "",
      region: m.region_label ?? "",
      story: m.story ?? "",
      ...(m.image_key ? { image: mediaUrl(m.image_key, m.image_id ?? undefined) } : {}),
    })),
    collections: cols.map((c) => ({
      id: c.slug as Collection["id"],
      slug: c.slug,
      ...(c.parent_slug ? { parentSlug: c.parent_slug } : {}),
      order: Number(c.sort_order),
      status: c.status,
      image: c.hero_key ? mediaUrl(c.hero_key, c.hero_id ?? undefined) : undefined,
      imageMode: "illustrative" as const,
      makerIds: [...new Set(products.filter((p) => p.category === c.slug).map((p) => p.makerId))],
      translations: {
        en: {
          title: c.title,
          introduction: c.introduction,
          description: c.description,
          imageAlt: c.image_alt ?? undefined,
        },
      },
    })) as Collection[],
  };
  cache = { at: Date.now(), value };
  return value;
}

export type AdminProduct = {
  id: string;
  slug: string;
  status: string;
  mode: string;
  title: string;
  description: string;
  short: string;
  variation: string;
  materials: string[];
  dimensions: string;
  colours: string;
  collection: string;
  artisanId: string;
  artisanName: string;
  featured: boolean;
  unique: boolean;
  sku: string;
  /** Packed for delivery: grams and centimetres. Null until entered. */
  parcel: {
    weightG: number | null;
    lengthCm: number | null;
    widthCm: number | null;
    heightCm: number | null;
  };
  retailMinor: number | null;
  wholesaleMinor: number | null;
  available: number;
  images: { id: string; url: string }[];
  updatedAt: string;
};

export async function adminCatalogue() {
  const rows = await db().rows<ProductRow>(PRODUCT_SQL + " ORDER BY p.updated_at DESC");
  const media = await mediaFor(rows.map((r) => r.id));
  const products: AdminProduct[] = rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    status: r.status,
    mode: r.mode,
    title: r.title,
    description: r.description,
    short: r.short_text ?? "",
    variation: r.variation ?? "",
    materials: materialsOf(r.materials),
    dimensions: r.dimensions ?? "",
    colours: r.colours ?? "",
    collection: r.collection_slug,
    artisanId: r.artisan_id,
    artisanName: r.artisan_name,
    featured: !!r.featured,
    unique: !!r.unique_item,
    sku: r.sku,
    parcel: {
      weightG: r.weight_g === null ? null : Number(r.weight_g),
      lengthCm: r.length_mm === null ? null : Number(r.length_mm) / 10,
      widthCm: r.width_mm === null ? null : Number(r.width_mm) / 10,
      heightCm: r.height_mm === null ? null : Number(r.height_mm) / 10,
    },
    retailMinor: r.retail_minor === null ? null : Number(r.retail_minor),
    wholesaleMinor: r.wholesale_minor === null ? null : Number(r.wholesale_minor),
    available: Number(r.available ?? 0),
    images: media.get(r.id) ?? [],
    updatedAt: r.updated_at.toISOString(),
  }));
  const collections = (
    await db().rows<{
      slug: string;
      status: string;
      title: string;
      introduction: string;
      description: string;
      parent_slug: string | null;
      sort_order: number;
      products: string;
      artisans: string;
      hero_key: string | null;
      hero_id: string | null;
    }>(
      `SELECT c.slug, c.status, t.title, t.introduction, t.description, ${(await parentSql()).col}, c.sort_order,
              (SELECT COUNT(*) FROM products p WHERE p.collection_id = c.id) AS products,
              (SELECT COUNT(DISTINCT p.artisan_id) FROM products p WHERE p.collection_id = c.id) AS artisans,
              m.storage_key AS hero_key, m.id AS hero_id
         FROM collections c JOIN collection_translations t ON t.collection_id = c.id AND t.locale = 'en'
         ${(await parentSql()).join} LEFT JOIN media_assets m ON m.id = c.hero_id
        ORDER BY c.sort_order, c.slug`,
    )
  ).map((c) => ({
    slug: c.slug,
    status: c.status,
    title: c.title,
    introduction: c.introduction,
    description: c.description,
    parentSlug: c.parent_slug,
    order: Number(c.sort_order),
    products: Number(c.products),
    artisans: Number(c.artisans),
    image: c.hero_key ? mediaUrl(c.hero_key, c.hero_id ?? undefined) : null,
  }));
  const artisans = await db().rows<{ id: string; name: string; mode: string; status: string }>(
    "SELECT ap.organisation_id AS id, ap.display_name AS name, o.mode, o.status FROM artisan_profiles ap JOIN organisations o ON o.id = ap.organisation_id ORDER BY ap.display_name",
  );
  return { products, collections, artisans };
}

// ---------------- writes ----------------
export type ProductInput = {
  id?: string;
  title: string;
  description: string;
  short: string;
  variation: string;
  materials: string[];
  dimensions: string;
  colours: string;
  collection: string;
  artisanId: string;
  featured: boolean;
  unique: boolean;
  /** Packed weight (g) and size (cm) for delivery charges; 0 means not entered. */
  parcel?: { weightG: number; lengthCm: number; widthCm: number; heightCm: number } | undefined;
};

const text = (v: unknown, name: string, max: number, required = true): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) fail(`${name} is required.`);
  if (s.length > max) fail(`${name} is too long (maximum ${max} characters).`);
  return s;
};

export async function saveProduct(user: User, input: ProductInput): Promise<string> {
  const title = text(input.title, "Title", 180),
    description = text(input.description, "Description", 5000),
    short = text(input.short, "Short summary", 500);
  const variation = text(input.variation, "Variation note", 2000, false),
    dimensions = text(input.dimensions, "Dimensions", 255, false),
    colours = text(input.colours, "Colours", 255, false);
  const materials = (Array.isArray(input.materials) ? input.materials : [])
    .map((m) => text(m, "Material", 120))
    .slice(0, 20);
  const id = await tx(async (d) => {
    const [col] = await d.rows<{ id: string }>("SELECT id FROM collections WHERE slug = ?", [
      input.collection,
    ]);
    if (!col) fail("Choose a collection.");
    const [art] = await d.rows<{ id: string }>(
      "SELECT organisation_id AS id FROM artisan_profiles WHERE organisation_id = ?",
      [input.artisanId],
    );
    if (!art) fail("Choose a supplier.");
    let productId = input.id;
    if (productId) {
      const [p] = await d.rows<{ artisan_id: string }>(
        "SELECT artisan_id FROM products WHERE id = ? FOR UPDATE",
        [productId],
      );
      if (!p) fail("Product not found.");
      if (p!.artisan_id !== input.artisanId)
        fail("A product's supplier cannot be changed; create a new product instead.");
      await d.exec(
        "UPDATE products SET collection_id = ?, featured = ?, unique_item = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?",
        [col!.id, !!input.featured, !!input.unique, productId],
      );
      await d.exec(
        "UPDATE product_translations SET title = ?, description = ? WHERE product_id = ? AND locale = 'en'",
        [title, description, productId],
      );
    } else {
      productId = randomUUID();
      let slug = slugify(title) || "product";
      const [taken] = await d.rows<{ n: number }>(
        "SELECT COUNT(*) AS n FROM products WHERE slug = ?",
        [slug],
      );
      if (Number(taken?.n)) slug = `${slug}-${productId.slice(0, 6)}`;
      await d.exec(
        "INSERT INTO products (id, artisan_id, collection_id, slug, status, mode, featured, unique_item) VALUES (?,?,?,?, 'draft', 'verified', ?, ?)",
        [productId, input.artisanId, col!.id, slug, !!input.featured, !!input.unique],
      );
      await d.exec(
        "INSERT INTO product_translations (product_id, locale, title, description) VALUES (?, 'en', ?, ?)",
        [productId, title, description],
      );
      await d.exec(
        "INSERT INTO variants (id, artisan_id, product_id, sku, attributes) VALUES (?,?,?,?, '{}')",
        [randomUUID(), input.artisanId, productId, skuFor(slug)],
      );
    }
    if (input.parcel) {
      const pc = input.parcel;
      const ok = (v: number, max: number) => Number.isFinite(v) && v >= 0 && v <= max;
      if (
        !ok(pc.weightG, 1_000_000) ||
        !ok(pc.lengthCm, 1000) ||
        !ok(pc.widthCm, 1000) ||
        !ok(pc.heightCm, 1000)
      )
        fail("Check the packed weight (grams) and size (centimetres).");
      const mm = (cm: number) => (cm > 0 ? Math.round(cm * 10) : null);
      await d.exec(
        "UPDATE variants SET weight_g = ?, length_mm = ?, width_mm = ?, height_mm = ? WHERE id = (SELECT id FROM (SELECT v2.id FROM variants v2 WHERE v2.product_id = ? ORDER BY v2.created_at LIMIT 1) x)",
        [
          pc.weightG > 0 ? Math.round(pc.weightG) : null,
          mm(pc.lengthCm),
          mm(pc.widthCm),
          mm(pc.heightCm),
          productId,
        ],
      );
    }
    await d.exec(
      `INSERT INTO product_details (product_id, locale, short_text, variation, materials, dimensions, colours) VALUES (?, 'en', ?,?,?,?,?)
                  ON DUPLICATE KEY UPDATE short_text = VALUES(short_text), variation = VALUES(variation), materials = VALUES(materials),
                  dimensions = VALUES(dimensions), colours = VALUES(colours), updated_at = UTC_TIMESTAMP(6)`,
      [
        productId,
        short,
        variation || null,
        JSON.stringify(materials),
        dimensions || null,
        colours || null,
      ],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      input.id ? "product.update" : "product.create",
      "product",
      productId!,
      "success",
    );
    return productId!;
  });
  invalidateCatalogue();
  return id;
}

const STATUSES = ["draft", "published", "unpublished", "archived"] as const;
export async function setProductStatus(
  user: User,
  productId: string,
  status: string,
): Promise<void> {
  if (!(STATUSES as readonly string[]).includes(status)) fail("Unknown status.");
  await tx(async (d) => {
    const [p] = await d.rows<{ status: string; org_status: string }>(
      "SELECT p.status, o.status AS org_status FROM products p JOIN organisations o ON o.id = p.artisan_id WHERE p.id = ? FOR UPDATE",
      [productId],
    );
    if (!p) fail("Product not found.");
    if (status === "published") {
      if (p!.org_status !== "approved")
        fail("The supplier must be approved before their products can be published.");
      const [ready] = await d.rows<{ price: number; images: number }>(
        `SELECT (SELECT COUNT(*) FROM prices pr JOIN variants v ON v.id = pr.variant_id JOIN price_lists pl ON pl.id = pr.price_list_id AND pl.channel = 'retail'
                  WHERE v.product_id = ? AND pr.status = 'approved' AND (pr.valid_until IS NULL OR pr.valid_until > UTC_TIMESTAMP(6))) AS price,
                (SELECT COUNT(*) FROM product_media WHERE product_id = ?) AS images`,
        [productId, productId],
      );
      if (!Number(ready?.price)) fail("Set a retail price before publishing.");
      if (!Number(ready?.images)) fail("Add at least one photo before publishing.");
    }
    await d.exec("UPDATE products SET status = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?", [
      status,
      productId,
    ]);
    await audit(
      d,
      user.id,
      user.organisationId,
      "product.status",
      "product",
      productId,
      "success",
      { from: p!.status, to: status },
    );
  });
  invalidateCatalogue();
}

/** Sets the current retail or wholesale price; the previous price is retired, never overwritten. */
export async function setPrice(
  user: User,
  productId: string,
  channel: "retail" | "wholesale",
  amountMinor: number,
): Promise<void> {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 || amountMinor > 100_000_000)
    fail("Enter a price greater than zero.");
  await tx(async (d) => {
    const [v] = await d.rows<{ id: string }>(
      "SELECT id FROM variants WHERE product_id = ? ORDER BY created_at LIMIT 1",
      [productId],
    );
    if (!v) fail("Product not found.");
    const list = await priceList(d, channel);
    await d.exec(
      `UPDATE prices SET status = 'retired', valid_until = UTC_TIMESTAMP(6)
                   WHERE variant_id = ? AND price_list_id = ? AND status = 'approved' AND (valid_until IS NULL OR valid_until > UTC_TIMESTAMP(6))`,
      [v!.id, list],
    );
    await d.exec(
      `INSERT INTO prices (id, variant_id, price_list_id, currency, amount_minor, status, approved_by, approved_at, min_quantity, valid_from)
                  VALUES (?,?,?, 'GBP', ?, 'approved', ?, UTC_TIMESTAMP(6), 1, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 1 MICROSECOND))`,
      [randomUUID(), v!.id, list, amountMinor, user.id],
    );
    await audit(d, user.id, user.organisationId, "price.set", "product", productId, "success", {
      channel,
      amountMinor,
    });
  });
  invalidateCatalogue();
}

// ---------------- images ----------------
const MAX_IMAGE = 4 * 1024 * 1024;
export function sniffImage(bytes: Buffer): string | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "image/jpeg";
  if (
    bytes.length > 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return "image/png";
  if (
    bytes.length > 12 &&
    bytes.subarray(0, 4).toString("latin1") === "RIFF" &&
    bytes.subarray(8, 12).toString("latin1") === "WEBP"
  )
    return "image/webp";
  return null;
}

export async function addProductImage(
  user: User,
  productId: string,
  base64: string,
): Promise<void> {
  const bytes = Buffer.from(base64, "base64");
  if (!bytes.length || bytes.length > MAX_IMAGE) fail("Photos must be smaller than 4 MB.");
  const mime = sniffImage(bytes) ?? fail("Only JPEG, PNG or WebP photos can be uploaded.");
  await tx(async (d) => {
    const [p] = await d.rows<{ artisan_id: string }>(
      "SELECT artisan_id FROM products WHERE id = ? FOR UPDATE",
      [productId],
    );
    if (!p) fail("Product not found.");
    const id = randomUUID();
    await d.exec(
      "INSERT INTO media_assets (id, organisation_id, storage_key, mime_type, sha256, byte_size, status) VALUES (?,?,?,?,?,?, 'approved')",
      [
        id,
        p!.artisan_id,
        `db:${id}`,
        mime,
        createHash("sha256").update(bytes).digest("hex"),
        bytes.length,
      ],
    );
    await d.exec("INSERT INTO media_blobs (media_id, bytes) VALUES (?, ?)", [id, bytes]);
    const [o] = await d.rows<{ n: number }>(
      "SELECT COALESCE(MAX(sort_order) + 1, 0) AS n FROM product_media WHERE product_id = ?",
      [productId],
    );
    await d.exec(
      "INSERT INTO product_media (product_id, artisan_id, media_id, sort_order) VALUES (?,?,?,?)",
      [productId, p!.artisan_id, id, Number(o?.n ?? 0)],
    );
    await d.exec("UPDATE products SET updated_at = UTC_TIMESTAMP(6) WHERE id = ?", [productId]);
    await audit(
      d,
      user.id,
      user.organisationId,
      "product.image_add",
      "product",
      productId,
      "success",
      { media: id, bytes: bytes.length },
    );
  });
  invalidateCatalogue();
}

export async function removeProductImage(
  user: User,
  productId: string,
  mediaId: string,
): Promise<void> {
  await tx(async (d) => {
    const r = await d.exec("DELETE FROM product_media WHERE product_id = ? AND media_id = ?", [
      productId,
      mediaId,
    ]);
    if (r.affectedRows !== 1) fail("Photo not found.");
    // The media record is kept (hidden) for audit history; it is no longer shown anywhere.
    await d.exec("UPDATE media_assets SET status = 'removed' WHERE id = ?", [mediaId]);
    await audit(
      d,
      user.id,
      user.organisationId,
      "product.image_remove",
      "product",
      productId,
      "success",
      { media: mediaId },
    );
  });
  invalidateCatalogue();
}

/** Bytes of an approved uploaded image, for the public /media/<id> route. */
export async function mediaBytes(id: string): Promise<{ mime: string; bytes: Buffer } | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [r] = await db().rows<{ mime_type: string; bytes: Buffer }>(
    "SELECT m.mime_type, b.bytes FROM media_assets m JOIN media_blobs b ON b.media_id = m.id WHERE m.id = ? AND m.status = 'approved'",
    [id],
  );
  return r ? { mime: r.mime_type, bytes: r.bytes } : null;
}

// ---------------- collections ----------------
const COLLECTION_STATUSES = ["draft", "upcoming", "published", "archived"];
/** Collections may nest two levels below the top (collection → subcollection → sub-subcollection). */
const MAX_DEPTH = 3;

async function checkParent(
  d: Db,
  selfId: string | null,
  parentSlug: string,
): Promise<string | null> {
  if (!parentSlug) return null;
  const [parent] = await d.rows<{ id: string }>("SELECT id FROM collections WHERE slug = ?", [
    parentSlug,
  ]);
  if (!parent) fail("Parent collection not found.");
  // Walk up from the new parent: it must not be this collection or one of its subcollections.
  let cur: string | null = parent!.id;
  let depth = 1;
  while (cur) {
    if (cur === selfId)
      fail("A collection cannot be placed inside itself or one of its subcollections.");
    const rows: { parent_id: string | null }[] = await d.rows<{ parent_id: string | null }>(
      "SELECT parent_id FROM collections WHERE id = ?",
      [cur],
    );
    cur = rows[0]?.parent_id ?? null;
    depth++;
  }
  if (selfId) {
    // Depth of this collection's own subtree.
    let below = 0;
    let level = [selfId];
    while (level.length) {
      const kids = await d.rows<{ id: string }>(
        `SELECT id FROM collections WHERE parent_id IN (${level.map(() => "?").join(",")})`,
        level,
      );
      level = kids.map((k) => k.id);
      if (level.length) below++;
    }
    depth += below;
  }
  if (depth > MAX_DEPTH) fail(`Collections can be nested up to ${MAX_DEPTH} levels.`);
  return parent!.id;
}

/** Creates a collection or subcollection (structure only; products are added separately). */
export async function createCollection(
  user: User,
  input: {
    title: string;
    slug: string;
    introduction: string;
    description: string;
    status: string;
    parentSlug: string;
  },
): Promise<string> {
  const title = text(input.title, "Title", 180),
    introduction = text(input.introduction, "Introduction", 500),
    description = text(input.description, "Description", 5000);
  const slug = slugify(input.slug || title);
  if (!slug) fail("Enter a web address for the collection.");
  if (!COLLECTION_STATUSES.includes(input.status)) fail("Unknown status.");
  const id = randomUUID();
  await tx(async (d) => {
    const [taken] = await d.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM collections WHERE slug = ?",
      [slug],
    );
    if (Number(taken?.n)) fail("Another collection already uses this web address.");
    const parent = await checkParent(d, null, input.parentSlug);
    const [max] = await d.rows<{ m: number | null }>(
      "SELECT MAX(sort_order) AS m FROM collections",
    );
    if (await collectionsHaveParents())
      await d.exec(
        "INSERT INTO collections (id, slug, parent_id, sort_order, status) VALUES (?,?,?,?,?)",
        [id, slug, parent, Number(max?.m ?? 0) + 10, input.status],
      );
    else
      await d.exec("INSERT INTO collections (id, slug, sort_order, status) VALUES (?,?,?,?)", [
        id,
        slug,
        Number(max?.m ?? 0) + 10,
        input.status,
      ]);
    await d.exec(
      "INSERT INTO collection_translations (collection_id, locale, title, introduction, description) VALUES (?, 'en', ?,?,?)",
      [id, title, introduction, description],
    );
    await audit(d, user.id, user.organisationId, "collection.create", "collection", id, "success", {
      slug,
    });
  });
  invalidateCatalogue();
  return slug;
}

/** Moves a collection up or down among the collections that share its parent. */
export async function moveCollection(
  user: User,
  slug: string,
  direction: "up" | "down",
): Promise<void> {
  await tx(async (d) => {
    const withParents = await collectionsHaveParents();
    const [c] = await d.rows<{ id: string; parent_id: string | null; sort_order: number }>(
      `SELECT id, ${withParents ? "parent_id" : "NULL AS parent_id"}, sort_order FROM collections WHERE slug = ? FOR UPDATE`,
      [slug],
    );
    if (!c) fail("Collection not found.");
    const siblings = await d.rows<{ id: string; sort_order: number }>(
      withParents
        ? "SELECT id, sort_order FROM collections WHERE parent_id <=> ? ORDER BY sort_order, slug FOR UPDATE"
        : "SELECT id, sort_order FROM collections WHERE ? IS NULL ORDER BY sort_order, slug FOR UPDATE",
      [c!.parent_id],
    );
    const i = siblings.findIndex((x) => x.id === c!.id);
    const j = direction === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= siblings.length) return;
    // Renumber the siblings in their new order (10, 20, 30…) so ties can never block a move.
    const order = siblings.map((x) => x.id);
    [order[i], order[j]] = [order[j]!, order[i]!];
    const base = Math.min(...siblings.map((x) => Number(x.sort_order)));
    for (const [k, id] of order.entries())
      await d.exec("UPDATE collections SET sort_order = ? WHERE id = ?", [base + k * 10, id]);
    await audit(
      d,
      user.id,
      user.organisationId,
      "collection.reorder",
      "collection",
      c!.id,
      "success",
      { direction },
    );
  });
  invalidateCatalogue();
}

/** Sets a collection's cover picture (uploaded JPEG, PNG or WebP). */
export async function setCollectionImage(user: User, slug: string, base64: string): Promise<void> {
  const path = await addSiteImage(user, base64);
  const mediaId = path.replace("/media/", "");
  await tx(async (d) => {
    const r = await d.exec("UPDATE collections SET hero_id = ? WHERE slug = ?", [mediaId, slug]);
    if (r.affectedRows !== 1) fail("Collection not found.");
    await audit(d, user.id, user.organisationId, "collection.image", "collection", slug, "success");
  });
  invalidateCatalogue();
}

export async function saveCollection(
  user: User,
  slug: string,
  input: {
    title: string;
    introduction: string;
    description: string;
    status: string;
    parentSlug?: string | undefined;
  },
): Promise<void> {
  const title = text(input.title, "Title", 180),
    introduction = text(input.introduction, "Introduction", 500),
    description = text(input.description, "Description", 5000);
  if (!["draft", "upcoming", "published", "archived"].includes(input.status))
    fail("Unknown status.");
  await tx(async (d) => {
    const [c] = await d.rows<{ id: string }>(
      "SELECT id FROM collections WHERE slug = ? FOR UPDATE",
      [slug],
    );
    if (!c) fail("Collection not found.");
    if (input.parentSlug !== undefined && (input.parentSlug || (await collectionsHaveParents()))) {
      if (input.parentSlug === slug) fail("A collection cannot be placed inside itself.");
      const parent = await checkParent(d, c!.id, input.parentSlug);
      await d.exec("UPDATE collections SET parent_id = ? WHERE id = ?", [parent, c!.id]);
    }
    if (
      (input.status === "archived" || input.status === "draft") &&
      (await collectionsHaveParents())
    ) {
      // Hiding a collection must not leave visible subcollections stranded under it.
      const [kids] = await d.rows<{ n: number }>(
        "SELECT COUNT(*) AS n FROM collections WHERE parent_id = ? AND status IN ('published','upcoming')",
        [c!.id],
      );
      if (Number(kids?.n))
        fail(
          "Hide or move its subcollections first: this collection still has visible subcollections.",
        );
    }
    await d.exec("UPDATE collections SET status = ? WHERE id = ?", [input.status, c!.id]);
    await d.exec(
      "UPDATE collection_translations SET title = ?, introduction = ?, description = ? WHERE collection_id = ? AND locale = 'en'",
      [title, introduction, description, c!.id],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "collection.update",
      "collection",
      c!.id,
      "success",
      { status: input.status },
    );
  });
  invalidateCatalogue();
}

/** Uploads a website picture (homepage, story, wholesale, sharing image). Returns its public path. */
export async function addSiteImage(user: User, base64: string): Promise<string> {
  const bytes = Buffer.from(base64, "base64");
  if (!bytes.length || bytes.length > MAX_IMAGE) fail("Pictures must be smaller than 4 MB.");
  const mime = sniffImage(bytes) ?? fail("Only JPEG, PNG or WebP pictures can be uploaded.");
  const id = randomUUID();
  await tx(async (d) => {
    await d.exec(
      "INSERT INTO media_assets (id, organisation_id, storage_key, mime_type, sha256, byte_size, status) VALUES (?,?,?,?,?,?, 'approved')",
      [
        id,
        user.organisationId,
        `db:${id}`,
        mime,
        createHash("sha256").update(bytes).digest("hex"),
        bytes.length,
      ],
    );
    await d.exec("INSERT INTO media_blobs (media_id, bytes) VALUES (?, ?)", [id, bytes]);
  });
  return `/media/${id}`;
}

// ---------------- retiring demonstration records ----------------
/** What remains of the original showcase import (records marked as demonstrations). */
export async function demoRecordsSummary() {
  const q = db();
  const [p] = await q.rows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM products WHERE mode = 'demo' AND status <> 'archived'",
  );
  const [o] = await q.rows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM organisations WHERE kind = 'artisan' AND mode = 'demo' AND status <> 'archived'",
  );
  const [col] = await q.rows<{ t: string }>(
    "SELECT column_type AS t FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'organisations' AND column_name = 'status'",
  );
  return {
    products: Number(p?.n),
    suppliers: Number(o?.n),
    ready: String(col?.t ?? "").includes("archived"),
  };
}

/**
 * Archives every demonstration product and supplier so none can appear as genuine. Nothing is deleted:
 * records, history and audit trail stay; archived suppliers cannot be approved for sale or publish products.
 */
export async function archiveDemoRecords(
  user: User,
): Promise<{ products: number; suppliers: number }> {
  if (user.role !== "owner") throw new CatalogueError("Only the owner can do that.");
  const s = await demoRecordsSummary();
  if (!s.ready)
    throw new CatalogueError("Install database update 015 in Super Admin → System first.");
  const result = await tx(async (d) => {
    const products = await d.rows<{ id: string; slug: string; status: string }>(
      "SELECT id, slug, status FROM products WHERE mode = 'demo' AND status <> 'archived' FOR UPDATE",
    );
    const suppliers = await d.rows<{ id: string; name: string; status: string }>(
      "SELECT id, name, status FROM organisations WHERE kind = 'artisan' AND mode = 'demo' AND status <> 'archived' FOR UPDATE",
    );
    if (products.length)
      await d.exec(
        "UPDATE products SET status = 'archived' WHERE mode = 'demo' AND status <> 'archived'",
      );
    if (suppliers.length)
      await d.exec(
        "UPDATE organisations SET status = 'archived' WHERE kind = 'artisan' AND mode = 'demo' AND status <> 'archived'",
      );
    await audit(
      d,
      user.id,
      user.organisationId,
      "catalogue.archive_demo",
      "catalogue",
      null,
      "success",
      {
        products: products.map((p) => ({ id: p.id, slug: p.slug, was: p.status })),
        suppliers: suppliers.map((o) => ({ id: o.id, name: o.name, was: o.status })),
      },
    );
    return { products: products.length, suppliers: suppliers.length };
  });
  invalidateCatalogue();
  return result;
}
