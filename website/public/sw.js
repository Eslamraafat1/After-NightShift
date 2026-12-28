/* Offline page and pictures only. Prices, stock and accounts are never served from a cache. */
const CACHE = "after9-1"; const pages = ["/ar/offline", "/en/offline"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(pages)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const { request: r } = e; if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return; const path = new URL(r.url).pathname;
  if (r.mode === "navigate") { e.respondWith(fetch(r).catch(() => caches.match(path.startsWith("/en") ? pages[1] : pages[0]))); return; }
  if (path.startsWith("/_next/static/")) e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); } return res; })));
});
