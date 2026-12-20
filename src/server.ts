import "./lib/error-capture";
<<<<<<< HEAD
import { stagingGate, stagingHealth } from "./lib/staging-gate";
=======
import { discoveryEnabled, publicPath, robotsText, sitemapXml, llmsText, SITE_ORIGIN } from "./lib/discovery";
>>>>>>> origin/review/hostinger-discovery-performance

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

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
<<<<<<< HEAD
  headers.set("X-Robots-Tag", "noindex, nofollow");
  headers.set("Cache-Control", "private, no-store");
=======
  headers.set("X-Robots-Tag", discoverable && response.status === 200 ? "index, follow" : "noindex, nofollow");
>>>>>>> origin/review/hostinger-discovery-performance
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "DENY");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
<<<<<<< HEAD
      const gate = stagingGate(request);
      if (gate) return withStagingHeaders(gate);
      if (new URL(request.url).pathname === "/__hos-staging/health") return withStagingHeaders(await stagingHealth(request));
=======
      const url = new URL(request.url);
      const enabled = discoveryEnabled(url, process.env["HOS_PUBLIC_DISCOVERY"] === "true");
      if (request.method === "GET" || request.method === "HEAD") {
        const resources: Record<string, [string, string]> = {
          "/robots.txt": [robotsText(enabled), "text/plain; charset=utf-8"],
          "/sitemap.xml": [sitemapXml(), "application/xml; charset=utf-8"],
          "/llms.txt": [llmsText(), "text/plain; charset=utf-8"],
        };
        if (Object.hasOwn(resources, url.pathname)) {
          const [body, type] = resources[url.pathname]!;
          if (!enabled && url.pathname !== "/robots.txt") {
            return withStagingHeaders(new Response(null, { status: 404 }));
          }
          return withStagingHeaders(new Response(request.method === "HEAD" ? null : body, {
            headers: { "Content-Type": type, "Cache-Control": "no-store" },
          }), enabled);
        }
      }
>>>>>>> origin/review/hostinger-discovery-performance
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      if (enabled && url.pathname === "/" && !url.search && normalized.ok) {
        normalized.headers.set("Link", `<${SITE_ORIGIN}/sitemap.xml>; rel="sitemap", <${SITE_ORIGIN}/llms.txt>; rel="alternate"; type="text/plain"`);
      }
      return withStagingHeaders(normalized, enabled && publicPath(url.pathname) && !url.search && request.method === "GET");
    } catch (error) {
      console.error(error);
      return withStagingHeaders(new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      }));
    }
  },
};
