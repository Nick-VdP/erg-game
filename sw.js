// Keeps a whole copy of the game on the phone, so that it opens at once in a shed with one bar, or with none.
// A copy only ever changes as a whole, so old and new files never meet. Every visit asks for what is new and puts it aside;
// once all of it is there, the game opens from it. If that takes longer than PATIENCE, this visit still gets the old copy
// and the next one the new.
const SET = "erg-game-set-", WHICH = "erg-game-which", BEFORE = "erg-game", PATIENCE = 3000, TOO_LONG = 240000;
// What is spoken lies apart. Such a file never changes (its name is made from what it says, and in which voice), so it is kept
// as soon as it has been asked for once, never asked for again, and no copy waits for it: without it the line is only written.
const VOICE = "erg-game-voice", SAID = "src/game/voice-lines.js";
const root = new URL("./", self.location.href).href, WHOLE = root + "whole";      // a note in a copy that has everything

/** The files a file asks for by itself, so that there is no list of files to keep. */
const LINKS = { js: /(?:\bfrom|\bimport|\bURL\()\s*\(?\s*"(\.{1,2}\/[^"]+)"/g, css: /url\(\s*["']?([^"')]+)["']?\s*\)/g, html: /(?:src|href)="([^"]+)"/g };
const kind = url => (url === root ? "html" : /\.(js|css)$/.exec(url)?.[1]);
const asks = (url, text) => [...text.matchAll(LINKS[kind(url)])].map(m => new URL(m[1], url)).filter(u => u.origin === self.location.origin && !u.hash).map(u => u.href);

// ---- which copy the game opens from
let now;                                 // its name, or null if there is none yet
const sets = async () => (await caches.keys()).filter(k => k.startsWith(SET)).sort();
async function current() {        // read again whenever it is gone: when this file itself is new, two helpers are at work for a moment, and the older one may just have gone over to another copy
  for (let i = 0; i < 2 && !(now && await caches.has(now)); i++) now = await (await (await caches.open(WHICH)).match(root))?.text() ?? null;
  return now && await caches.has(now) ? caches.open(now) : null;
}
const stored = async url => { try { return await (await current())?.match(url); } catch { return undefined; } };       // whatever is wrong with the copy, there is still the network
/** Goes over to a copy that has become whole. Only as the game opens, never in the middle of a visit. */
async function change() {
  await current();
  for (const name of await sets()) {
    const set = await caches.open(name); if (name === now || !await set.match(WHOLE)) continue;
    await set.delete(WHOLE); await (await caches.open(WHICH)).put(root, new Response(name)); now = name;
    for (const k of [BEFORE, ...await sets()]) if (k !== name) await caches.delete(k);
    const list = await (await set.match(root + SAID))?.text(); if (list) { const said = await caches.open(VOICE); for (const q of await said.keys()) if (!list.includes(`"${q.url.slice((root + "voice/").length)}"`)) await said.delete(q); }       // lines that nobody says any more
  }
}

/** Whatever is wrong with the place where it is kept, a full phone above all, it is heard. */
async function spoken(url) { const said = await caches.open(VOICE).catch(() => null), had = await said?.match(url).catch(() => null); if (had) return had; const r = await fetch(url); if (r.status === 200) await said?.put(url, r.clone()).catch(() => {}); return r; }

/** Asks for everything the game is made of. first: the page has just loaded it all, so the browser's own copies will do. */
async function collect(first) {
  const had = await current(); if (first && had) return;
  const old = had ? (await had.keys()).map(r => r.url) : [], name = (await sets()).find(k => k !== now) ?? SET + Date.now(), next = await caches.open(name);
  let going = true;
  const round = async () => {
    const asked = new Map(), used = new Set(); let news = 0;
    const ask = async url => {
      const kept = await next.match(url) ?? await had?.match(url), tag = kept?.headers.get("etag"), date = kept?.headers.get("last-modified");
      // the number gets past copies on the way here, which may still be the old ones
      const r = await fetch(first ? url : `${url}?${Date.now()}`, { cache: first ? "default" : "no-store", signal: AbortSignal.timeout(TOO_LONG), headers: first ? {} : { ...(tag && { "If-None-Match": tag }), ...(date && { "If-Modified-Since": date }) } });
      if (r.status === 304) return kept;
      if (!r.ok || r.redirected) throw new Error(`${r.status} ${url}`);
      const body = await r.arrayBuffer(), headers = {}; for (const h of ["content-type", "etag", "last-modified"]) if (r.headers.has(h)) headers[h] = r.headers.get(h);
      if (!kept || !same(await kept.clone().arrayBuffer(), body)) news++;
      const fresh = new Response(body, { headers }); if (going) await next.put(url, fresh.clone()); return fresh;
    };
    const get = url => { if (!asked.has(url)) asked.set(url, ask(url)); return asked.get(url); };
    const walk = async url => { if (used.has(url)) return; used.add(url); const r = await get(url); if (kind(url)) await Promise.all(asks(url, await r.clone().text()).map(walk)); };
    for (const url of old) get(url).catch(() => {});         // all at once. What the game no longer asks for may be gone
    await walk(root); return { used, news };
  };
  try {
    // until nothing changes any more: the new files may be arriving on the server just now
    let r = await round(); for (let i = 0; r.news && !first; i++) { if (i > 4) throw new Error("still changing"); r = await round(); }
    going = false;
    const aside = (await next.keys()).map(q => q.url); if (!aside.length) { await caches.delete(name); return; }      // nothing new
    for (const url of r.used) if (!aside.includes(url)) await next.put(url, await had.match(url));
    for (const url of aside) if (!r.used.has(url)) await next.delete(url);
    await next.put(WHOLE, new Response(""));
  } finally { going = false; }
}
const same = (a, b) => { a = new Uint8Array(a); b = new Uint8Array(b); return a.length === b.length && a.every((v, i) => v === b[i]); };
let busy = null;
const update = first => busy ??= collect(first).catch(() => {}).finally(() => { busy = null; });      // what has come so far stays aside for the next time

self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(update(true)); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const { request } = e, url = new URL(request.url), key = url.origin + url.pathname.replace(/index\.html$/, "");
  if (request.method !== "GET" || !key.startsWith(root)) return;
  if (key.startsWith(root + "voice/")) e.respondWith(spoken(key)); else if (request.mode !== "navigate") e.respondWith(stored(key).then(r => r ?? fetch(request)));
  else if (key === root) e.respondWith((async () => {
    await change().catch(() => {}); const news = update(false); e.waitUntil(news);
    if (now) { await Promise.race([news, new Promise(r => setTimeout(r, PATIENCE))]); await change().catch(() => {}); }
    return await stored(root) ?? fetch(request);
  })());
});
