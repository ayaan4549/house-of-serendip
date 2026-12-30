// Progressive Web App: manifest, offline page and service worker, served by src/server.ts.
//
// Security model (do not weaken):
// - Only static, public, content-hashed files are cached: /assets/* (built JS/CSS), /pwa/* icons,
//   /letterhead/* logo and fonts, /favicon.ico and the offline page.
// - Pages (HTML), server functions, /media/*, uploads and every non-GET request always go to the
//   network and are never stored. Private dashboards, identity documents, banking and financial data,
//   prices and stock are therefore never cached, and nothing can be submitted offline.
// - Cookies and sessions are untouched, so MFA, permissions and session expiry work exactly as in a tab.
export const PWA_THEME = "#0b3f3c";
export const PWA_BACKGROUND = "#f8f3ea";

export function manifestJson(): string {
  return JSON.stringify({
    id: "/",
    name: "House of Serendip",
    short_name: "Serendip",
    description:
      "Handmade craft from artisans across Sri Lanka, for homes and businesses in the UK.",
    lang: "en-GB",
    dir: "ltr",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    theme_color: PWA_THEME,
    background_color: PWA_BACKGROUND,
    categories: ["shopping", "business"],
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/pwa/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Shop", url: "/shop", icons: [{ src: "/pwa/shortcut-96.png", sizes: "96x96" }] },
      {
        name: "My account",
        url: "/account",
        icons: [{ src: "/pwa/shortcut-96.png", sizes: "96x96" }],
      },
      {
        name: "Artisan portal",
        url: "/artisan",
        icons: [{ src: "/pwa/shortcut-96.png", sizes: "96x96" }],
      },
      {
        name: "Sri Lanka Operations",
        url: "/operations",
        icons: [{ src: "/pwa/shortcut-96.png", sizes: "96x96" }],
      },
      {
        name: "Super Admin",
        url: "/admin",
        icons: [{ src: "/pwa/shortcut-96.png", sizes: "96x96" }],
      },
    ],
  });
}

/** Shown when a page is opened with no connection. Self-contained; English, Sinhala and Tamil. */
export function offlineHtml(): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="${PWA_THEME}">
<title>Offline — House of Serendip</title><style>
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Sinhala","Noto Sans Tamil",sans-serif;background:${PWA_BACKGROUND};color:#1d2b29}
main{max-width:34rem;margin:0 auto;padding:2.5rem 1.25rem;text-align:center}
img{width:88px;height:88px;border-radius:12px}h1{font-family:Georgia,serif;font-weight:400;color:#103E3C;font-size:1.8rem;margin:1rem 0 .5rem}
p{line-height:1.55;margin:.4rem 0}.lang{margin-top:1.4rem;padding-top:1rem;border-top:1px solid #d5ddd9}
button{margin-top:1.5rem;min-height:48px;padding:.75rem 1.5rem;border:0;border-radius:6px;background:#103E3C;color:#fff;font-size:1rem}
</style></head><body><main>
<img src="/pwa/icon-192.png" alt="House of Serendip">
<h1>You are offline</h1>
<p>House of Serendip needs an internet connection. Nothing has been sent or saved while you are offline.</p>
<p>Orders, stock movements, approvals and payments are only accepted when you are connected.</p>
<div class="lang" lang="si"><p><strong>ඔබ අන්තර්ජාලයට සම්බන්ධ නැත.</strong> නැවත සම්බන්ධ වූ පසු උත්සාහ කරන්න. නොබැඳි අතරතුර කිසිවක් සුරැකී නැත.</p></div>
<div class="lang" lang="ta"><p><strong>நீங்கள் இணைய இணைப்பில் இல்லை.</strong> மீண்டும் இணைந்த பின் முயற்சிக்கவும். இணைப்பில்லாத போது எதுவும் சேமிக்கப்படவில்லை.</p></div>
<button onclick="location.reload()">Try again · නැවත · மீண்டும்</button>
</main><script>addEventListener("online",function(){location.reload()})</script></body></html>`;
}

/** The service worker. `version` changes with every deployment, which triggers the update flow. */
export function serviceWorkerJs(version: string): string {
  return `// House of Serendip service worker ${version}
const VERSION = ${JSON.stringify(version)};
const STATIC_CACHE = "hos-static-" + VERSION;
const OFFLINE_URL = "/offline";
const PRECACHE = [OFFLINE_URL, "/pwa/icon-192.png", "/pwa/icon-512.png"];
// Only these public, static paths are ever cached.
const CACHEABLE = [/^\\/assets\\//, /^\\/pwa\\//, /^\\/letterhead\\//, /^\\/favicon\\.ico$/];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("hos-") && k !== STATIC_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page asks the waiting worker to take over after the person chooses "Update".
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // orders, approvals, stock and payments: network only, never queued
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    // Pages are never cached (they may contain private or live data). Offline: show the offline page.
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }
  if (!CACHEABLE.some((re) => re.test(url.pathname))) return; // server functions, media, data: network only
  event.respondWith(
    caches.open(STATIC_CACHE).then((cache) =>
      cache.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok && res.type === "basic") cache.put(req, res.clone());
            return res;
          }),
      ),
    ),
  );
});
`;
}
