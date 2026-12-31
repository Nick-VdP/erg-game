import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { runInNewContext } from "node:vm";

const HERE = new URL("../", import.meta.url), AT = "https://game.test/erg/", source = readFileSync(new URL("sw.js", HERE), "utf8");
const read = path => { const f = new URL(path || "index.html", HERE); return existsSync(f) ? readFileSync(f, "utf8") : null; };

/** The helper with everything around it replaced: a phone's caches, and a network that can change, break or fail. */
function phone() {
  const boxes = new Map(), net = { files: new Map(), down: false, left: Infinity, asked: 0, slow: null, full: false }, on = {};
  const box = () => { const m = new Map(); return { match: async k => m.get(k.url ?? k)?.clone(), put: async (k, r) => { if (net.full) throw new Error("QuotaExceededError"); m.set(k.url ?? k, r); }, delete: async k => m.delete(k.url ?? k), keys: async () => [...m.keys()].map(url => ({ url })) }; };
  const caches = { open: async k => boxes.get(k) ?? boxes.set(k, box()).get(k), has: async k => boxes.has(k), keys: async () => [...boxes.keys()], delete: async k => boxes.delete(k) };
  const fetch = async (what, o = {}) => {
    net.asked++; await (net.slow ?? new Promise(setImmediate)); if (net.down || --net.left < 0) throw new TypeError("no network");
    const path = new URL(what.url ?? what).pathname.replace("/erg/", ""), text = net.files.has(path) ? net.files.get(path) : read(path); if (text === null) return new Response("", { status: 404 });
    const etag = `"${text.length}-${[...text].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)}"`; return o.headers?.["If-None-Match"] === etag ? new Response(null, { status: 304 }) : new Response(text, { headers: { etag } });
  };
  const start = () => runInNewContext(source, { self: { location: new URL("sw.js", AT), addEventListener: (k, f) => { on[k] = f; }, skipWaiting() {}, clients: { claim: async () => {} } }, caches, fetch, URL, Response, AbortSignal, Promise, Map, Set, Date, Uint8Array, setTimeout: (f, ms) => (net.slow ? setTimeout(f, 5) : setTimeout(f, ms).unref()) });
  start();
  const fire = async (kind, request) => { let given; const waits = []; on[kind]({ request, waitUntil: p => waits.push(p), respondWith: p => { given = p; } }); const r = given && await given; return { r, waits }; };
  const load = async files => { const out = []; for (const f of files) out.push(await (await fire("fetch", { method: "GET", mode: "cors", url: AT + f })).r.text()); return out; };
  return { net, boxes, on, start, load, install: async () => { const { waits } = await fire("install"); await Promise.all(waits); },
    /** Opens the page and loads these files. wait: until the update that began with it is over too. */
    async visit(files, wait = true) { const { r, waits } = await fire("fetch", { method: "GET", mode: "navigate", url: AT + "?q=0" }), out = [await r.text()]; if (wait) await Promise.all(waits); return [...out, ...await load(files)]; } };
}
const TWO = ["src/game/row.js", "src/game/sharp.js"], put = (p, v) => { for (const f of TWO) p.net.files.set(f, `${read(f)}\n// ${v}`); }, marks = texts => texts.slice(1).map(t => /\/\/ (\w+)$/.exec(t)?.[1]);

test("the helper finds every file of the game by itself, and the game opens without a network", async () => {
  const p = phone(); await p.install(); p.net.down = true;
  const worlds = [...read("src/game/worlds/index.js").matchAll(/"\.\/(\w+)\.js"/g)].map(m => m[1]); assert.equal(worlds.length, 8);
  const [page, ...texts] = await p.visit(["src/game/main.js", "src/game/chunk.js", "src/game/sound/maker.js", "src/game/sound/make.js", "src/game/style.css", "src/erg.js", "manifest.webmanifest", "icon.svg", "lib/three.core.min.js", "lib/delaunator.min.js", "lib/fonts/averia-serif-libre-latin-400-normal.woff2", ...worlds.flatMap(w => [`src/game/worlds/${w}.js`, `src/game/actors/${w}.js`])]);
  assert.match(page, /main\.js/); assert.ok(texts.every(t => t.length > 20));
});
test("an update arrives whole, on the very next visit", async () => {
  const p = phone(); put(p, "one"); await p.install(); assert.deepEqual(marks(await p.visit(TWO)), ["one", "one"]);
  const before = p.net.asked; await p.visit(TWO); assert.ok(p.net.asked - before < 150, "one question for every file, no more"); assert.equal([...p.boxes.keys()].filter(k => /set/.test(k)).length, 1);
  put(p, "two"); assert.deepEqual(marks(await p.visit(TWO)), ["two", "two"]); assert.equal([...p.boxes.keys()].filter(k => /set/.test(k)).length, 1, "the old copy is gone");
});
test("a network that dies halfway leaves the old game whole, and the next visit goes on from there", async () => {
  const p = phone(); put(p, "one"); await p.install(); await p.visit([]);
  put(p, "two"); p.net.left = 50; assert.deepEqual(marks(await p.visit(TWO)), ["one", "one"]);
  p.net.down = true; p.start(); assert.deepEqual(marks(await p.visit(TWO)), ["one", "one"], "nor without any network, after the phone has forgotten everything but its caches");
  p.net.down = false; p.net.left = Infinity; assert.deepEqual(marks(await p.visit(TWO)), ["two", "two"]);
});
test("a slow network never keeps the player waiting: the old game now, the new one next time", async () => {
  const p = phone(); put(p, "one"); await p.install(); await p.visit([]); put(p, "two");
  let answer; p.net.slow = new Promise(r => { answer = r; }); assert.deepEqual(marks(await p.visit(TWO, false)), ["one", "one"]);
  p.net.slow = null; answer(); await new Promise(r => setTimeout(r, 600)); assert.deepEqual(marks(await p.visit([], false)), []); const seen = await p.load(TWO); assert.deepEqual(marks(["", ...seen]), ["two", "two"]);
});
test("a file that is gone, or missing, does not stand in the way of the rest", async () => {
  const p = phone(); await p.install(); await p.visit([]);
  p.net.files.set("src/game/sharp.js", null); put(p, "two"); p.net.files.set("src/game/sharp.js", null);      // the new game asks for a file that is not there
  assert.equal((await p.visit(TWO)).length, 3); assert.equal(marks(await p.visit(TWO))[0], undefined, "a broken update is not taken");
  p.net.files.set("src/game/main.js", read("src/game/main.js").replace(/import \{ Sharpness[^\n]*\n/, "")); assert.equal(marks(await p.visit([TWO[0]]))[0], "two", "one that no longer needs it is");
});
test("when the helper itself is new, the one that takes over in the middle of a visit serves the copy that the page was opened from", async () => {
  const p = phone(); put(p, "one"); await p.install(); await p.visit([]); await p.visit([]); const old = { ...p.on };
  p.start(); await p.install(); const young = { ...p.on };      // it has looked which copy there is, and then the old one goes over to the next
  put(p, "two"); Object.assign(p.on, old); await p.visit([]); Object.assign(p.on, young); p.net.down = true; assert.deepEqual(marks(["", ...await p.load(TWO)]), ["two", "two"], "and not whatever the network or the browser's own store gives"); assert.deepEqual(marks(await p.visit(TWO)), ["two", "two"]);
});

// ---- what is spoken
const said = (p, ...names) => { for (const n of names) p.net.files.set(`voice/${n}.ogg`, `the sound of ${n}`); p.net.files.set("src/game/voice-lines.js", `export const LINES = {\n${names.map(n => `  "${n}": {"file": "${n}.ogg", "seconds": 2, "parts": [0]}`).join(",\n")}\n};\n`); };
test("a recording is asked for once, and after that it is there without a network", async () => {
  const p = phone(); said(p, "aa", "bb"); await p.install(); await p.visit([]); const before = p.net.asked; assert.deepEqual(await p.load(["voice/aa.ogg"]), ["the sound of aa"]); assert.equal(p.net.asked, before + 1); await p.load(["voice/aa.ogg"]); assert.equal(p.net.asked, before + 1);
  p.net.down = true; p.start(); assert.deepEqual(await p.load(["voice/aa.ogg"]), ["the sound of aa"], "also after the helper has been asleep"); await assert.rejects(p.load(["voice/bb.ogg"]), "one that never came is an error, and the game only shows the words");
});
test("a phone without any room left still lets the recording be heard", async () => { const p = phone(); said(p, "aa"); await p.install(); await p.visit([]); p.net.full = true; assert.deepEqual(await p.load(["voice/aa.ogg"]), ["the sound of aa"]); });
test("no copy of the game waits for a recording, or asks for one", async () => {
  const p = phone(), voices = []; said(p, "aa"); p.net.files.set("voice/aa.ogg", null); await p.install(); await p.visit([]); p.net.down = true; const [page] = await p.visit([]); assert.match(page, /main\.js/);
  p.net.down = false; assert.equal((await p.load(["voice/aa.ogg"]))[0], ""); said(p, "aa"); assert.deepEqual(await p.load(["voice/aa.ogg"]), ["the sound of aa"], "a recording that was missing is not remembered as missing");
  const before = p.net.asked; await p.visit([]); await p.visit([]); for (const [name, box] of p.boxes) if (/set/.test(name)) for (const { url } of await box.keys()) if (/\/voice\//.test(url)) voices.push(url); assert.equal(voices.length, 0); assert.ok(p.net.asked - before < 400);
});
test("recordings that nobody needs any more go with the old game, and all others stay", async () => {
  const p = phone(); said(p, "aa", "bb"); await p.install(); await p.visit([]); await p.load(["voice/aa.ogg", "voice/bb.ogg"]); said(p, "bb", "cc"); await p.visit([]); const urls = (await p.boxes.get("erg-game-voice").keys()).map(q => q.url.split("/").at(-1)); assert.deepEqual(urls, ["bb.ogg"]);
  p.net.down = true; assert.deepEqual(await p.load(["voice/bb.ogg"]), ["the sound of bb"]);
});
