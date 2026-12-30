// Always asks for the newest files, so an update never mixes with old ones; keeps a copy for when there is no network.
const STORE = "erg-game";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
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
