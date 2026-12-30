// Forward-only migration runner. It refuses to touch a database that already holds
// unrelated tables, never runs down-migrations, and records a checksum for every file.
import { createHash } from "node:crypto";
import { db, rawStatement } from "./db";
import m001 from "../../docs/database/migrations/001_identity.up.sql?raw";
import m002 from "../../docs/database/migrations/002_catalogue_parties.up.sql?raw";
import m003 from "../../docs/database/migrations/003_consignment_inventory.up.sql?raw";
import m004 from "../../docs/database/migrations/004_orders_finance.up.sql?raw";
import m005 from "../../docs/database/migrations/005_backend_identity_media.up.sql?raw";
import m006 from "../../docs/database/migrations/006_site_content_roles.up.sql?raw";
import m007 from "../../docs/database/migrations/007_catalogue_media.up.sql?raw";
import m008 from "../../docs/database/migrations/008_supplier_messages.up.sql?raw";
import m009 from "../../docs/database/migrations/009_operations.up.sql?raw";
import m010 from "../../docs/database/migrations/010_email_reservations.up.sql?raw";
import m011 from "../../docs/database/migrations/011_sri_lanka_operations.up.sql?raw";
import m012 from "../../docs/database/migrations/012_permissions_lifecycle.up.sql?raw";
import m013 from "../../docs/database/migrations/013_partner_settlement_documents.up.sql?raw";
import m014 from "../../docs/database/migrations/014_collection_hierarchy.up.sql?raw";
import m015 from "../../docs/database/migrations/015_customer_refunds.up.sql?raw";
import m016 from "../../docs/database/migrations/016_artisan_pages.up.sql?raw";

export const MIGRATIONS: ReadonlyArray<readonly [string, string]> = [
  ["001_identity", m001],
  ["002_catalogue_parties", m002],
  ["003_consignment_inventory", m003],
  ["004_orders_finance", m004],
  ["005_backend_identity_media", m005],
  ["006_site_content_roles", m006],
  ["007_catalogue_media", m007],
  ["008_supplier_messages", m008],
  ["009_operations", m009],
  ["010_email_reservations", m010],
  ["011_sri_lanka_operations", m011],
  ["012_permissions_lifecycle", m012],
  ["013_partner_settlement_documents", m013],
  ["014_collection_hierarchy", m014],
  ["015_customer_refunds", m015],
  ["016_artisan_pages", m016],
];

/** Splits a migration file into statements; files contain no procedures or string semicolons. */
export function splitStatements(sql: string): string[] {
  return sql
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const checksum = (sql: string) => createHash("sha256").update(sql).digest("hex");

export type MigrationStatus = { applied: string[]; pending: string[]; foreignTables: string[] };

export async function migrationStatus(): Promise<MigrationStatus> {
  const tables = (
    await db().rows<{ t: string }>(
      "SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()",
    )
  ).map((r) => r.t);
  let applied: string[] = [];
  if (tables.includes("schema_migrations")) {
    applied = (
      await db().rows<{ version: string }>("SELECT version FROM schema_migrations ORDER BY version")
    ).map((r) => r.version);
  }
  // A database without our ledger must be completely empty before we touch it.
  const foreignTables = tables.includes("schema_migrations") ? [] : tables;
  return {
    applied,
    pending: MIGRATIONS.map(([v]) => v).filter((v) => !applied.includes(v)),
    foreignTables,
  };
}

export async function runPendingMigrations(): Promise<string[]> {
  const status = await migrationStatus();
  if (status.foreignTables.length) {
    throw new Error(
      "Refusing to migrate: the database already contains tables that do not belong to House of Serendip.",
    );
  }
  const done: string[] = [];
  for (const [version, sql] of MIGRATIONS) {
    if (status.applied.includes(version)) {
      const [row] = await db().rows<{ checksum: string }>(
        "SELECT checksum FROM schema_migrations WHERE version = ?",
        [version],
      );
      if (row && row.checksum !== checksum(sql))
        throw new Error(`Migration ${version} was changed after it was applied.`);
      continue;
    }
    for (const statement of splitStatements(sql)) await rawStatement(statement);
    await db().exec("INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)", [
      version,
      checksum(sql),
    ]);
    done.push(version);
  }
  return done;
}
