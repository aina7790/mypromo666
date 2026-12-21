const CACHE = "promo-page-v1";
const WAIT_MS = 3000;
const scopeUrl = new URL(self.registration.scope);
const PAGE_KEY = scopeUrl.href;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

function isPage(req) {
  if (req.method !== "GET" || req.mode !== "navigate") return false;
  const u = new URL(req.url);
  return u.origin === scopeUrl.origin && (u.pathname === scopeUrl.pathname || u.pathname === scopeUrl.pathname + "index.html");
}

async function download() {
  const r = await fetch(PAGE_KEY, { cache: "no-cache" });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const body = await r.blob();
  const resp = new Response(body, { headers: { "Content-Type": r.headers.get("Content-Type") || "text/html; charset=utf-8" } });
  const c = await caches.open(CACHE);
  await c.put(PAGE_KEY, resp.clone());
  return resp;
}

self.addEventListener("fetch", (e) => {
  if (!isPage(e.request)) return;
  const net = download();
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const cached = await caches.match(PAGE_KEY);
    if (!cached) {
      try { return await net; } catch (err) { return fetch(e.request); }
    }
    const fallback = new Promise((res) => setTimeout(() => res(cached.clone()), WAIT_MS));
    return Promise.race([net.then((r) => r.clone()).catch(() => cached.clone()), fallback]);
  })());
});
