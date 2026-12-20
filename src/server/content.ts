// Website content stored in the database. Public pages read only published values;
// drafts are visible to signed-in staff in the admin editor only.
import { WEBSITE_COPY } from "../modules/content/website-copy";
import { audit, type User } from "./auth";
import { db, tx } from "./db";

export type ContentKey = keyof typeof WEBSITE_COPY;
export const CONTENT_KEYS = Object.keys(WEBSITE_COPY) as ContentKey[];
export type SiteCopy = Record<ContentKey, string>;
export type ContentEntry = {
  key: ContentKey;
  fallback: string;
  draft: string | null;
  published: string | null;
  version: number;
  updatedAt: string | null;
  updatedBy: string | null;
  publishedAt: string | null;
};

let cache: { at: number; copy: SiteCopy } | undefined;
const CACHE_MS = 15_000;

/** Published copy merged over the built-in text, so the site never shows blanks. */
export async function publishedCopy(): Promise<SiteCopy> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.copy;
  const rows = await db().rows<{ content_key: string; published_value: string | null }>(
    "SELECT content_key, published_value FROM site_content WHERE locale = 'en' AND published_value IS NOT NULL",
  );
  const copy = { ...WEBSITE_COPY } as SiteCopy;
  for (const r of rows)
    if ((CONTENT_KEYS as string[]).includes(r.content_key) && r.published_value)
      copy[r.content_key as ContentKey] = r.published_value;
  cache = { at: Date.now(), copy };
  return copy;
}

export async function contentEntries(): Promise<ContentEntry[]> {
  const rows = await db().rows<{
    content_key: string;
    draft_value: string | null;
    published_value: string | null;
    version: number;
    updated_at: Date;
    email: string;
    published_at: Date | null;
  }>(
    `SELECT c.content_key, c.draft_value, c.published_value, c.version, c.updated_at, a.email, c.published_at
       FROM site_content c JOIN accounts a ON a.id = c.updated_by WHERE c.locale = 'en'`,
  );
  const byKey = new Map(rows.map((r) => [r.content_key, r]));
  return CONTENT_KEYS.map((key) => {
    const r = byKey.get(key);
    return {
      key,
      fallback: WEBSITE_COPY[key],
      draft: r?.draft_value ?? null,
      published: r?.published_value ?? null,
      version: Number(r?.version ?? 0),
      updatedAt: r?.updated_at?.toISOString() ?? null,
      updatedBy: r?.email ?? null,
      publishedAt: r?.published_at?.toISOString() ?? null,
    };
  });
}

function validKey(key: string): ContentKey {
  if (!(CONTENT_KEYS as string[]).includes(key)) throw new Error("Unknown content field");
  return key as ContentKey;
}
function validText(value: string): string {
  if (typeof value !== "string") throw new Error("Text is required");
  const text = value.replace(/\r\n/g, "\n").trim();
  if (!text) throw new Error("Text cannot be empty");
  if (text.length > 5000) throw new Error("Text is too long (maximum 5,000 characters)");
  return text;
}

/** Saves a draft; optimistic version check stops two editors overwriting each other. */
export async function saveDraft(
  user: User,
  keyInput: string,
  value: string,
  expectedVersion: number,
): Promise<void> {
  const key = validKey(keyInput),
    text = validText(value);
  await tx(async (d) => {
    const [row] = await d.rows<{ version: number }>(
      "SELECT version FROM site_content WHERE content_key = ? AND locale = 'en' FOR UPDATE",
      [key],
    );
    const current = Number(row?.version ?? 0);
    if (current !== expectedVersion)
      throw new Error("Someone else changed this text. Reload the page and try again.");
    if (row)
      await d.exec(
        "UPDATE site_content SET draft_value = ?, version = version + 1, updated_by = ?, updated_at = UTC_TIMESTAMP(6) WHERE content_key = ? AND locale = 'en'",
        [text, user.id, key],
      );
    else
      await d.exec(
        "INSERT INTO site_content (content_key, locale, draft_value, version, updated_by) VALUES (?, 'en', ?, 1, ?)",
        [key, text, user.id],
      );
    await d.exec(
      "INSERT INTO site_content_history (content_key, locale, action, value, version, actor_id) VALUES (?, 'en', 'draft', ?, ?, ?)",
      [key, text, current + 1, user.id],
    );
    await audit(d, user.id, user.organisationId, "content.draft", "site_content", null, "success", {
      key,
    });
  });
}

/** Publishes the current draft so it appears on the public website. */
export async function publish(
  user: User,
  keyInput: string,
  expectedVersion: number,
): Promise<void> {
  const key = validKey(keyInput);
  await tx(async (d) => {
    const [row] = await d.rows<{ version: number; draft_value: string | null }>(
      "SELECT version, draft_value FROM site_content WHERE content_key = ? AND locale = 'en' FOR UPDATE",
      [key],
    );
    if (!row || Number(row.version) !== expectedVersion)
      throw new Error("Someone else changed this text. Reload the page and try again.");
    if (!row.draft_value) throw new Error("There is no draft to publish.");
    await d.exec(
      `UPDATE site_content SET published_value = draft_value, published_by = ?, published_at = UTC_TIMESTAMP(6), version = version + 1,
                  updated_by = ?, updated_at = UTC_TIMESTAMP(6) WHERE content_key = ? AND locale = 'en'`,
      [user.id, user.id, key],
    );
    await d.exec(
      "INSERT INTO site_content_history (content_key, locale, action, value, version, actor_id) VALUES (?, 'en', 'publish', ?, ?, ?)",
      [key, row.draft_value, Number(row.version) + 1, user.id],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "content.publish",
      "site_content",
      null,
      "success",
      { key },
    );
  });
  cache = undefined;
}

/** Removes the published override so the page falls back to the built-in text. */
export async function unpublish(
  user: User,
  keyInput: string,
  expectedVersion: number,
): Promise<void> {
  const key = validKey(keyInput);
  await tx(async (d) => {
    const [row] = await d.rows<{ version: number }>(
      "SELECT version FROM site_content WHERE content_key = ? AND locale = 'en' FOR UPDATE",
      [key],
    );
    if (!row || Number(row.version) !== expectedVersion)
      throw new Error("Someone else changed this text. Reload the page and try again.");
    await d.exec(
      "UPDATE site_content SET published_value = NULL, published_by = NULL, published_at = NULL, version = version + 1, updated_by = ?, updated_at = UTC_TIMESTAMP(6) WHERE content_key = ? AND locale = 'en'",
      [user.id, key],
    );
    await d.exec(
      "INSERT INTO site_content_history (content_key, locale, action, value, version, actor_id) VALUES (?, 'en', 'unpublish', NULL, ?, ?)",
      [key, Number(row.version) + 1, user.id],
    );
    await audit(
      d,
      user.id,
      user.organisationId,
      "content.unpublish",
      "site_content",
      null,
      "success",
      { key },
    );
  });
  cache = undefined;
}
