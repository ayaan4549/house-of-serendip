// Server-only MySQL/MariaDB access. Credentials come exclusively from runtime environment
// variables set in Hostinger; they are never bundled, logged or returned to the browser.
import {
  createPool,
  type Pool,
  type PoolConnection,
  type RowDataPacket,
  type ResultSetHeader,
} from "mysql2/promise";

const REQUIRED = ["HOS_DB_HOST", "HOS_DB_NAME", "HOS_DB_USER", "HOS_DB_PASSWORD"] as const;

type Settings = { host: string; port: number; database: string; user: string; password: string };

/** Reads Hostinger's automatic DATABASE_URL, or the individual HOS_DB_* settings. */
export function dbSettings(env: Record<string, string | undefined> = process.env): Settings | null {
  const url = env["DATABASE_URL"] ?? "";
  if (/^mysql:\/\//i.test(url)) {
    try {
      const u = new URL(url);
      const database = decodeURIComponent(u.pathname.replace(/^\//, ""));
      if (u.hostname && u.username && database) {
        return {
          host: u.hostname,
          port: Number(u.port || 3306),
          database,
          user: decodeURIComponent(u.username),
          password: decodeURIComponent(u.password),
        };
      }
    } catch {
      /* fall through to individual settings */
    }
  }
  if (!REQUIRED.every((k) => typeof env[k] === "string" && env[k]!.length > 0)) return null;
  return {
    host: env["HOS_DB_HOST"]!,
    port: Number(env["HOS_DB_PORT"] ?? 3306),
    database: env["HOS_DB_NAME"]!,
    user: env["HOS_DB_USER"]!,
    password: env["HOS_DB_PASSWORD"]!,
  };
}

export function dbConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return dbSettings(env) !== null;
}

let pool: Pool | undefined;
export function getPool(): Pool {
  const settings = dbSettings();
  if (!settings) throw new Error("Database is not configured");
  pool ??= createPool({
    ...settings,
    connectionLimit: 3,
    waitForConnections: true,
    queueLimit: 50,
    charset: "utf8mb4_unicode_ci",
    timezone: "Z",
    dateStrings: false,
    multipleStatements: false,
    supportBigNumbers: true,
    bigNumberStrings: true,
  });
  return pool;
}

export type Param = string | number | boolean | Date | Buffer | null;
export type Db = {
  rows<T>(sql: string, params?: readonly Param[]): Promise<T[]>;
  exec(sql: string, params?: readonly Param[]): Promise<ResultSetHeader>;
};

const wrap = (c: Pool | PoolConnection): Db => ({
  async rows<T>(sql: string, params: readonly Param[] = []) {
    const [r] = await c.execute<RowDataPacket[]>(sql, params as Param[]);
    return r as unknown as T[];
  },
  async exec(sql: string, params: readonly Param[] = []) {
    const [r] = await c.execute<ResultSetHeader>(sql, params as Param[]);
    return r;
  },
});

export const db = (): Db => wrap(getPool());

/** Runs work in one transaction; rolls back on any error. */
export async function tx<T>(work: (d: Db) => Promise<T>): Promise<T> {
  const c = await getPool().getConnection();
  try {
    await c.beginTransaction();
    const result = await work(wrap(c));
    await c.commit();
    return result;
  } catch (error) {
    await c.rollback().catch(() => undefined);
    throw error;
  } finally {
    c.release();
  }
}

/** For DDL, which MySQL cannot run inside prepared statements. Never pass user input. */
export async function rawStatement(sql: string): Promise<void> {
  await getPool().query(sql);
}
