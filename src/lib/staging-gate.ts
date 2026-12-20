// Staging branch only; never merge this gate into the public site.
import { createHash, timingSafeEqual } from "node:crypto";
type StagingEnv = Record<string, string | undefined>;
const hostPattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+hostingersite\.com$/;
const locked = () =>
  new Response("House of Serendip private staging is not configured.", { status: 503 });
const denied = () =>
  new Response("Private staging — owner authentication required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="House of Serendip private staging", charset="UTF-8"',
    },
  });
const digest = (v: string) => createHash("sha256").update(v).digest();
// Only a fixed diagnostic category is logged; never log env values or credentials.
/** Staging protection applies only to deployments explicitly marked HOS_STAGING=1. */
export function stagingActive(env: StagingEnv = process.env): boolean {
  return env["HOS_STAGING"] === "1";
}
// Hostinger's proxy may hand Node an internal URL; compare the public host it forwards as well.
function requestHosts(request: Request): string[] {
  const hosts = [new URL(request.url).hostname];
  for (const name of ["x-forwarded-host", "host"]) {
    const value = (request.headers.get(name) ?? "")
      .split(",")[0]!
      .trim()
      .toLowerCase()
      .replace(/:\d+$/, "");
    if (value) hosts.push(value);
  }
  return hosts;
}
/** Hostinger may store values with surrounding quotes or a trailing newline; strip both. */
export function cleanSecret(value: string | undefined): string {
  return (value ?? "")
    .trim()
    .replace(/^(["'])(.*)\1$/s, "$2")
    .trim();
}
/** Safe diagnostics: shape of the configured password, never its content. */
export function passwordShape(value: string | undefined): string {
  const raw = value ?? "",
    clean = cleanSecret(value);
  return `raw length ${raw.length}, cleaned length ${clean.length}, whitespace inside ${/\s/.test(clean)}`;
}
export function stagingConfigIssue(
  request: Request,
  env: StagingEnv,
): "host-configuration" | "request-host-mismatch" | "password-configuration" | null {
  const host = (env["HOS_STAGING_HOST"] ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  const password = cleanSecret(env["HOS_STAGING_PASSWORD"]);
  if (!hostPattern.test(host)) return "host-configuration";
  if (!requestHosts(request).includes(host)) return "request-host-mismatch";
  if (!/^\S{32,128}$/.test(password)) return "password-configuration";
  return null;
}
let lastReportedIssue: ReturnType<typeof stagingConfigIssue> = null;
export function stagingGate(request: Request, env: StagingEnv = process.env): Response | null {
  const password = cleanSecret(env["HOS_STAGING_PASSWORD"]);
  // Fail closed; logs disclose only configuration category once per changed issue.
  const issue = stagingConfigIssue(request, env);
  if (issue) {
    if (env === process.env && issue !== lastReportedIssue) {
      lastReportedIssue = issue;
      console.warn(
        "[hos-staging] configuration blocked:",
        issue,
        issue === "password-configuration" ? `(${passwordShape(env["HOS_STAGING_PASSWORD"])})` : "",
      );
    }
    return locked();
  }
  const auth = request.headers.get("authorization") ?? "";
  if (!/^Basic [A-Za-z0-9+/=]{1,512}$/.test(auth)) return denied();
  const supplied = Buffer.from(auth.slice(6), "base64").toString("utf8");
  return timingSafeEqual(digest(supplied), digest("owner:" + password)) ? null : denied();
}
export async function stagingHealth(
  request: Request,
  env: StagingEnv = process.env,
  transport: typeof fetch = fetch,
) {
  const gate = stagingGate(request, env);
  if (gate) return gate;
  if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const origin =
    "https://" +
    (env["HOS_STAGING_HOST"] ?? "")
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/+$/, "");
  let database = "unavailable";
  try {
    const r = await transport(origin + "/api/health", {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (r.ok && (r.headers.get("content-type") ?? "").includes("application/json")) {
      const payload: unknown = await r.json();
      if (payload && typeof payload === "object" && !Array.isArray(payload)) {
        // Managed Hostinger PocketBase v0.40.4-h6 returns { code: 200, message, data }.
        // Retain compatibility with upstream's documented status field, but reject conflicting codes.
        const value = payload as { code?: unknown; status?: unknown };
        const code = value.code ?? value.status;
        if (
          code === 200 &&
          (value.code === undefined || value.code === 200) &&
          (value.status === undefined || value.status === 200)
        )
          database = "reachable";
      }
    }
  } catch {
    /* No provider output, credentials or internal error exposed. */
  }
  return Response.json(
    {
      environment: "private staging",
      database,
      commerce: "disabled",
      payments: "disabled",
      email: "disabled",
    },
    { status: database === "reachable" ? 200 : 503 },
  );
}
