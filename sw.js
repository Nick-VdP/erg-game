// Always asks for the newest files, so an update never mixes with old ones; keeps a copy for when there is no network.
const STORE = "erg-game";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
// The page's first visit was loaded without this helper, so it sends a list of what to keep.
self.addEventListener("message", e => { if (e.data?.keep) e.waitUntil(caches.open(STORE).then(store => Promise.allSettled([...new Set(e.data.keep)].map(async u => { const url = new URL(u, location.href); if (url.origin !== location.origin) return; const r = await fetch(url.href); if (r.ok) await store.put(url.origin + url.pathname, r); })))); });
self.addEventListener("fetch", e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const store = await caches.open(STORE), key = url.origin + url.pathname;
    try {
      const fresh = await fetch(url.href, { cache: "no-cache" });
      if (fresh.ok) store.put(key, fresh.clone());
      return fresh;
    } catch (err) {
      const kept = await store.match(key);
      if (kept) return kept;
      throw err;
    }
  })());
});
