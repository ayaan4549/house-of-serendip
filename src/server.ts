import "./lib/error-capture";
import { stagingActive, stagingGate, stagingHealth } from "./lib/staging-gate";
import {
  discoveryEnabled,
  publicPath,
  robotsText,
  sitemapXml,
  llmsText,
  SITE_ORIGIN,
} from "./lib/discovery";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

/** Changes with every deployment (server start), so installed apps are offered the new version. */
const SW_VERSION = process.env["HOS_BUILD_ID"] || Date.now().toString(36);

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntry: ServerEntry | undefined;

// Cache the loaded module, not a request-specific pending import.
async function getServerEntry(): Promise<ServerEntry> {
  if (serverEntry) return serverEntry;
  const m = await import("@tanstack/react-start/server-entry");
  serverEntry = (m.default ?? m) as ServerEntry;
  return serverEntry;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Keep staging pages out of search results and apply baseline response security even to errors.
function withStagingHeaders(response: Response, discoverable = false): Response {
  const headers = new Headers(response.headers);
  headers.set(
    "X-Robots-Tag",
    discoverable && response.status === 200 ? "index, follow" : "noindex, nofollow",
  );
  // Private staging responses must never be cached by shared proxies.
  if (stagingActive()) headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "DENY");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
// Background job: release stock held by unpaid orders whose reservation period has ended.
// Runs every 10 minutes in the long-lived Node process (also triggered when staff open Orders).
let jobsStarted = false;
function startBackgroundJobs(): void {
  if (jobsStarted) return;
  jobsStarted = true;
  const run = () =>
    import("./server/db")
      .then(async ({ dbConfigured }) => {
        if (!dbConfigured()) return;
        const { expireDueOrders } = await import("./server/notifications");
        await expireDueOrders();
      })
      .catch((e) => console.error("[hos] background job failed:", e));
  const timer = setInterval(run, 10 * 60_000);
  timer.unref?.();
  setTimeout(run, 30_000).unref?.();
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    startBackgroundJobs();
    try {
      const url = new URL(request.url);
      // The staging gate is active only on deployments that set HOS_STAGING=1.
      if (stagingActive()) {
        const gate = stagingGate(request);
        if (gate) return withStagingHeaders(gate);
        if (url.pathname === "/__hos-staging/health")
          return withStagingHeaders(await stagingHealth(request));
      }
      const enabled =
        !stagingActive() && discoveryEnabled(url, process.env["HOS_PUBLIC_DISCOVERY"] === "true");
      // Installable app (PWA): manifest, service worker and offline page. Never cached long, so
      // every deployment's new service worker is picked up promptly.
      if (
        (request.method === "GET" || request.method === "HEAD") &&
        (url.pathname === "/manifest.webmanifest" ||
          url.pathname === "/sw.js" ||
          url.pathname === "/offline")
      ) {
        const pwa = await import("./lib/pwa");
        const [body, type] =
          url.pathname === "/sw.js"
            ? [pwa.serviceWorkerJs(SW_VERSION), "text/javascript; charset=utf-8"]
            : url.pathname === "/offline"
              ? [pwa.offlineHtml(), "text/html; charset=utf-8"]
              : [pwa.manifestJson(), "application/manifest+json; charset=utf-8"];
        return withStagingHeaders(
          new Response(request.method === "HEAD" ? null : body, {
            headers: {
              "Content-Type": type,
              "Cache-Control":
                url.pathname === "/manifest.webmanifest" ? "public, max-age=3600" : "no-cache",
              ...(url.pathname === "/sw.js" ? { "Service-Worker-Allowed": "/" } : {}),
            },
          }),
        );
      }
      if (request.method === "GET" || request.method === "HEAD") {
        // The sitemap lists every visible collection from the database (falls back to the built-in list).
        let slugs: string[] | undefined;
        let artisans: string[] | undefined;
        if (enabled && (url.pathname === "/sitemap.xml" || url.pathname === "/llms.txt")) {
          slugs = await import("./server/catalogue")
            .then(async ({ publicCatalogue }) => {
              const c = await publicCatalogue();
              artisans = c?.makers.filter((m) => m.mode === "verified").map((m) => m.id);
              return c
                ? c.collections
                    .filter((x) => x.status === "published" || x.status === "upcoming")
                    .sort((a, b) => a.order - b.order)
                    .map((x) => x.slug)
                : undefined;
            })
            .catch(() => undefined);
        }
        const resources: Record<string, [string, string]> = {
          "/robots.txt": [robotsText(enabled), "text/plain; charset=utf-8"],
          "/sitemap.xml": [sitemapXml(slugs, artisans), "application/xml; charset=utf-8"],
          "/llms.txt": [llmsText(slugs), "text/plain; charset=utf-8"],
        };
        if (Object.hasOwn(resources, url.pathname)) {
          const [body, type] = resources[url.pathname]!;
          if (!enabled && url.pathname !== "/robots.txt") {
            return withStagingHeaders(new Response(null, { status: 404 }));
          }
          return withStagingHeaders(
            new Response(request.method === "HEAD" ? null : body, {
              headers: { "Content-Type": type, "Cache-Control": "no-store" },
            }),
            enabled,
          );
        }
      }
      // Uploaded catalogue photos are stored in the database and served here.
      const media = /^\/media\/([0-9a-f-]{36})$/.exec(url.pathname);
      if (media && (request.method === "GET" || request.method === "HEAD")) {
        const { dbConfigured } = await import("./server/db");
        const found = dbConfigured()
          ? await (await import("./server/catalogue")).mediaBytes(media[1]!)
          : null;
        if (!found) return withStagingHeaders(new Response("Not found", { status: 404 }));
        return withStagingHeaders(
          new Response(request.method === "HEAD" ? null : new Uint8Array(found.bytes), {
            headers: {
              "Content-Type": found.mime,
              "Cache-Control": "public, max-age=86400",
              "Content-Length": String(found.bytes.length),
              "X-Content-Type-Options": "nosniff",
            },
          }),
        );
      }
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      if (enabled && url.pathname === "/" && !url.search && normalized.ok) {
        normalized.headers.set(
          "Link",
          `<${SITE_ORIGIN}/sitemap.xml>; rel="sitemap", <${SITE_ORIGIN}/llms.txt>; rel="alternate"; type="text/plain"`,
        );
      }
      return withStagingHeaders(
        normalized,
        enabled && publicPath(url.pathname) && !url.search && request.method === "GET",
      );
    } catch (error) {
      console.error(error);
      return withStagingHeaders(
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
