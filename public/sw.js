// Service worker, versioned per deployment: registered as /sw.js?v=<build id>, so every new
// deploy installs a fresh worker that takes over at once and deletes the previous caches.
// Pages: network-first (offline fallback only). Hashed /_next/static assets: cache-first (immutable).
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE = "hikam-" + VERSION;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("message", (e) => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  // Never intercept APIs, admin, the worker itself, the manifest or RSC data requests.
  if (url.pathname.startsWith("/api") || url.pathname.startsWith("/admin") || url.pathname === "/sw.js" || url.pathname === "/manifest.json" || url.searchParams.has("_rsc") || req.headers.get("RSC")) return;

  if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|jpg|jpeg|webp|ico|woff2?)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const c = res.clone(); caches.open(CACHE).then((ca) => ca.put(req, c)); }
        return res;
      })),
    );
    return;
  }
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((ca) => ca.put(req, c)); } return res; })
        .catch(() => caches.match(req).then((r) => r || caches.match("/"))),
    );
  }
});
