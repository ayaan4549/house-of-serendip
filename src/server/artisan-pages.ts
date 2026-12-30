// Public artisan pages (/artisans/<slug>). Only the Super Admin writes or publishes them: what an artisan
// types in their own portal is offered here as a starting point and is never shown to visitors by itself.
import { audit, type User } from "./auth";
import { addSiteImage, CatalogueError, invalidateCatalogue } from "./catalogue";
import { mediaUrl } from "@/modules/catalogue/media-url";
import { db, tx, type Db } from "./db";
import { getMaker, type Maker } from "@/data/makers";

const fail = (m: string): never => {
  throw new CatalogueError(m);
};
const text = (v: unknown, name: string, max: number, required = false): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) fail(`${name} is required.`);
  if (s.length > max) fail(`${name} is too long (maximum ${max} characters).`);
  return s;
};
const requireOwner = (user: User) => {
  if (user.role !== "owner") fail("Only the Super Admin can manage artisan pages.");
};
const slugFor = (title: string, org: string) =>
  `${
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 70) || "maker"
  }-${org.slice(0, 4)}`;

let installed: boolean | undefined;
/** Whether database update 016 is installed. Until it is, the site keeps working without the new pages. */
export async function artisanPagesReady(): Promise<boolean> {
  if (installed) return true;
  const [r] = await db().rows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'artisan_pages'",
  );
  installed = Number(r?.n) > 0;
  return installed;
}

type Row = {
  organisation_id: string;
  public_slug: string | null;
  display_name: string;
  brand_name: string | null;
  craft: string | null;
  district: string | null;
  region_label: string | null;
  story: string | null;
  attribution_consent_at: Date | null;
  mode: "demo" | "verified";
  org_status: string;
  image_key: string | null;
  image_id: string | null;
  page_title: string | null;
  page_craft: string | null;
  page_region: string | null;
  about: string | null;
  makes: string | null;
  made_in: string | null;
  page_status: "draft" | "published" | null;
  consent_note: string | null;
  version: number | null;
  photo_key: string | null;
  photo_id: string | null;
};
async function rows(where: string, params: string[] = []): Promise<Row[]> {
  const ready = await artisanPagesReady();
  return db().rows<Row>(
    `SELECT ap.organisation_id, ap.public_slug, ap.display_name, ap.brand_name, ap.craft, ap.district, ap.region_label, ap.story,
            ap.attribution_consent_at, o.mode, o.status AS org_status, m.storage_key AS image_key, m.id AS image_id,
            ${
              ready
                ? `pg.title AS page_title, pg.craft AS page_craft, pg.region AS page_region, pg.about, pg.makes, pg.made_in, pg.status AS page_status,
                   pg.consent_note, pg.version, pm.storage_key AS photo_key, pm.id AS photo_id`
                : `NULL AS page_title, NULL AS page_craft, NULL AS page_region, NULL AS about, NULL AS makes, NULL AS made_in, NULL AS page_status,
                   NULL AS consent_note, NULL AS version, NULL AS photo_key, NULL AS photo_id`
            }
       FROM artisan_profiles ap JOIN organisations o ON o.id = ap.organisation_id LEFT JOIN media_assets m ON m.id = ap.image_media_id
       ${ready ? "LEFT JOIN artisan_pages pg ON pg.organisation_id = ap.organisation_id LEFT JOIN media_assets pm ON pm.id = pg.photo_media_id" : ""}
      WHERE ${where} ORDER BY ap.display_name`,
    params,
  );
}

/**
 * Whether visitors may see this artisan's page. A real artisan needs an approved account, their recorded
 * permission, and a page the Super Admin has published. Labelled examples show unless switched to draft.
 */
export function pageVisible(
  r: Pick<Row, "org_status" | "public_slug" | "mode" | "page_status" | "attribution_consent_at">,
): boolean {
  if (r.org_status !== "approved" || !r.public_slug) return false;
  if (r.mode === "demo") return r.page_status !== "draft";
  return r.page_status === "published" && r.attribution_consent_at !== null;
}
/** The example profiles come with example wording; a real artisan's text is only ever what was saved. */
const makesText = (r: Row): string =>
  r.page_status !== null
    ? (r.makes ?? "")
    : r.mode === "demo"
      ? (getMaker(r.public_slug ?? "")?.makes ?? "")
      : "";
const image = (key: string | null, id: string | null) =>
  key ? { image: mediaUrl(key, id ?? undefined) } : {};

/** Artisans for the public site: only what the Super Admin has published. */
export async function publicMakers(): Promise<Maker[]> {
  return (await rows("ap.public_slug IS NOT NULL AND o.status = 'approved'"))
    .filter(pageVisible)
    .map((r) => {
      const own = r.page_status !== null;
      const photo = image(r.photo_key, r.photo_id);
      return {
        mode: r.mode,
        id: r.public_slug!,
        title: (own ? r.page_title : r.display_name) ?? "",
        craft: (own ? r.page_craft : r.craft) ?? "",
        region: (own ? r.page_region : r.region_label) ?? "",
        story: (own ? r.about : r.story) ?? "",
        ...(makesText(r) ? { makes: makesText(r) } : {}),
        ...(r.made_in ? { madeIn: r.made_in } : {}),
        // Examples keep their illustrative picture unless another one is uploaded.
        ...("image" in photo || r.mode === "verified" ? photo : image(r.image_key, r.image_id)),
      };
    });
}

/** Everything the Super Admin needs to list and edit artisan pages. */
export async function adminArtisanPages(user: User) {
  requireOwner(user);
  const [list, products] = await Promise.all([
    rows("o.status <> 'archived'"),
    db().rows<{ artisan_id: string; n: number; live: number }>(
      "SELECT artisan_id, COUNT(*) AS n, SUM(status = 'published') AS live FROM products WHERE status <> 'archived' GROUP BY artisan_id",
    ),
  ]);
  const count = new Map(products.map((p) => [p.artisan_id, p]));
  return {
    ready: await artisanPagesReady(),
    artisans: list.map((r) => {
      const own = r.page_status !== null;
      const photo = image(r.photo_key, r.photo_id);
      return {
        id: r.organisation_id,
        name: r.display_name,
        mode: r.mode,
        account: r.org_status,
        slug: r.public_slug,
        visible: pageVisible(r),
        products: Number(count.get(r.organisation_id)?.live ?? 0),
        consentAt: r.attribution_consent_at?.toISOString() ?? null,
        page: {
          version: Number(r.version ?? 0),
          status: r.page_status ?? (r.mode === "demo" ? "published" : "draft"),
          title: (own ? r.page_title : r.brand_name || r.display_name) ?? "",
          craft: (own ? r.page_craft : r.craft) ?? "",
          region: (own ? r.page_region : r.region_label || r.district) ?? "",
          about: (own ? r.about : r.mode === "demo" ? r.story : "") ?? "",
          makes: makesText(r),
          madeIn: r.made_in ?? "",
          consentNote: r.consent_note ?? "",
          photo:
            ("image" in photo
              ? photo.image
              : r.mode === "demo"
                ? image(r.image_key, r.image_id).image
                : undefined) ?? null,
          ownPhoto: r.photo_id !== null,
        },
        /** What the artisan wrote themselves: private until the Super Admin copies it across. */
        theirWords: r.mode === "verified" ? (r.story ?? "") : "",
      };
    }),
  };
}

/** False when a photo belongs to a real artisan who has withdrawn permission: it must not be served at all. */
export async function photoAllowed(mediaId: string): Promise<boolean> {
  if (!(await artisanPagesReady())) return true;
  const [r] = await db().rows<{ n: number }>(
    `SELECT COUNT(*) AS n FROM artisan_pages pg JOIN artisan_profiles ap ON ap.organisation_id = pg.organisation_id
       JOIN organisations o ON o.id = pg.organisation_id
      WHERE pg.photo_media_id = ? AND o.mode = 'verified' AND ap.attribution_consent_at IS NULL`,
    [mediaId],
  );
  return Number(r?.n) === 0;
}

export type ArtisanPageInput = {
  id: string;
  version: number;
  title: string;
  craft: string;
  region: string;
  about: string;
  makes: string;
  madeIn: string;
  consent: boolean;
  consentNote: string;
  publish: boolean;
};

async function lockArtisan(d: Db, id: string) {
  const [a] = await d.rows<{
    mode: "demo" | "verified";
    status: string;
    slug: string | null;
    consent: Date | null;
    name: string;
  }>(
    `SELECT o.mode, o.status, ap.public_slug AS slug, ap.attribution_consent_at AS consent, ap.display_name AS name
       FROM artisan_profiles ap JOIN organisations o ON o.id = ap.organisation_id WHERE ap.organisation_id = ? FOR UPDATE`,
    [id],
  );
  if (!a) fail("Artisan not found.");
  if (a!.status === "archived") fail("This artisan is archived and cannot be changed.");
  return a!;
}
async function requireReady() {
  if (!(await artisanPagesReady()))
    fail("Install database update 016 in Super Admin → System first.");
}

/** Saves an artisan's page, and publishes or hides it. */
export async function saveArtisanPage(user: User, input: ArtisanPageInput): Promise<void> {
  requireOwner(user);
  await requireReady();
  const f = {
    title: text(input.title, "Name on the page", 180, true),
    craft: text(input.craft, "Craft", 120),
    region: text(input.region, "Region", 180),
    about: text(input.about, "About the artisan", 4000, input.publish),
    makes: text(input.makes, "What they make", 2000),
    madeIn: text(input.madeIn, "Where it is made", 120),
    note: text(input.consentNote, "How permission was given", 500),
  };
  await tx(async (d) => {
    const a = await lockArtisan(d, input.id);
    const [now] = await d.rows<{ version: number }>(
      "SELECT version FROM artisan_pages WHERE organisation_id = ? FOR UPDATE",
      [input.id],
    );
    if (Number(now?.version ?? 0) !== input.version)
      fail("This page was changed somewhere else. Reload it and try again.");
    if (a.mode === "verified") {
      if (input.publish && a.status !== "approved")
        fail("Approve this artisan in Suppliers & agreements before publishing their page.");
      if (input.publish && !f.madeIn)
        fail("Enter where their pieces are made, for example Glasgow or Kandy.");
      if (input.publish && !input.consent)
        fail("Record the artisan's permission before publishing their page.");
      if (input.consent && !a.consent && !f.note)
        fail("Write down how and when the artisan gave permission.");
      await d.exec(
        `UPDATE artisan_profiles SET attribution_consent_at = ${input.consent ? "COALESCE(attribution_consent_at, UTC_TIMESTAMP(6))" : "NULL"} WHERE organisation_id = ?`,
        [input.id],
      );
    }
    const status = input.publish ? "published" : "draft";
    if (now)
      await d.exec(
        `UPDATE artisan_pages SET title = ?, craft = ?, region = ?, about = ?, makes = ?, made_in = ?, status = ?, consent_note = ?,
                version = version + 1, updated_by = ?, updated_at = UTC_TIMESTAMP(6) WHERE organisation_id = ?`,
        [f.title, f.craft, f.region, f.about, f.makes, f.madeIn, status, f.note, user.id, input.id],
      );
    else
      await d.exec(
        `INSERT INTO artisan_pages (organisation_id, title, craft, region, about, makes, made_in, status, consent_note, updated_by)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [input.id, f.title, f.craft, f.region, f.about, f.makes, f.madeIn, status, f.note, user.id],
      );
    // The address is fixed the first time, so shared links keep working if the name changes later.
    if (!a.slug)
      await d.exec("UPDATE artisan_profiles SET public_slug = ? WHERE organisation_id = ?", [
        slugFor(f.title, input.id),
        input.id,
      ]);
    await audit(
      d,
      user.id,
      user.organisationId,
      input.publish ? "artisan_page.publish" : "artisan_page.save_draft",
      "organisation",
      input.id,
      "success",
      {
        consent: a.mode === "verified" ? input.consent : null,
        hadConsent: a.consent !== null,
        note: f.note,
      },
    );
  });
  invalidateCatalogue();
}

/** Adds, replaces or removes (null) the photo on an artisan's page. The page must have been saved once. */
export async function setArtisanPhoto(
  user: User,
  id: string,
  base64: string | null,
): Promise<void> {
  requireOwner(user);
  await requireReady();
  const [page] = await db().rows<{ organisation_id: string }>(
    "SELECT organisation_id FROM artisan_pages WHERE organisation_id = ?",
    [id],
  );
  if (!page) fail("Save the page first, then add the photo.");
  if (base64) {
    const [a] = await db().rows<{ mode: string; consent: Date | null }>(
      "SELECT o.mode, ap.attribution_consent_at AS consent FROM artisan_profiles ap JOIN organisations o ON o.id = ap.organisation_id WHERE ap.organisation_id = ?",
      [id],
    );
    if (a?.mode === "verified" && !a.consent)
      fail("Record the artisan's permission and save the page before adding their photo.");
  }
  const mediaId = base64 ? (await addSiteImage(user, base64)).replace("/media/", "") : null;
  await tx(async (d) => {
    await lockArtisan(d, id);
    const [old] = await d.rows<{ photo: string | null }>(
      "SELECT photo_media_id AS photo FROM artisan_pages WHERE organisation_id = ? FOR UPDATE",
      [id],
    );
    await d.exec(
      "UPDATE artisan_pages SET photo_media_id = ?, version = version + 1, updated_by = ?, updated_at = UTC_TIMESTAMP(6) WHERE organisation_id = ?",
      [mediaId, user.id, id],
    );
    // A replaced photo stops being public straight away; its record stays for the history.
    if (old?.photo)
      await d.exec("UPDATE media_assets SET status = 'removed' WHERE id = ?", [old.photo]);
    await audit(
      d,
      user.id,
      user.organisationId,
      mediaId ? "artisan_page.photo" : "artisan_page.photo_removed",
      "organisation",
      id,
      "success",
    );
  });
  invalidateCatalogue();
}
