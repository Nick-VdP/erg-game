import { test } from "node:test";
import assert from "node:assert/strict";
import { fullness } from "../src/game/draw.js";
import { Story } from "../src/game/story.js";
import { BROKEN, COPY, FRESH, KEY, Keeper, TELLING, VERSION, anew, end, migrate, settle, slim, whereabouts } from "../src/game/journey.js";
import { Curves, Log, fastest, metresAt, pack, thin, unpack, unpackCurve } from "../src/game/log.js";
import { WORLDS } from "../src/game/worlds/index.js";
import { readFileSync } from "node:fs";

const LENGTHS = [15000, 15000, 15000];
class Store { constructor(room = Infinity) { this.m = new Map(); this.room = room; } getItem(k) { return this.m.get(k) ?? null; } setItem(k, v) { let n = String(v).length; for (const [q, w] of this.m) if (q !== k) n += w.length; if (n > this.room) throw new Error("QuotaExceededError"); this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
const row = (i, extra = {}) => ({ at: 1.7e12 + i * 86400000, world: 0, metres: 5000, seconds: 1500, strokes: 550, clean: 70, score: 9000, crystals: 500, best: 22, ...extra });
const samples = (n, seed = 1) => pack({ step: 10, metres: Array.from({ length: n }, (_, i) => 33 + ((i * 7 + seed) % 9) / 10), rate: Array(n).fill(22), watts: Array(n).fill(140), heart: null });

test("the first version's save is carried over, spread over the worlds, with every row", () => {
  const j = migrate({ metres: 16200, crystals: 320, score: 1000, rows: [{ at: 1, metres: 9000, seconds: 2400, strokes: 900, clean: 60, score: 500, crystals: 200, best: 9 }, { at: 2, metres: 7200, seconds: 2000, strokes: 700, clean: 60, score: 500, crystals: 120, best: 9 }] }, LENGTHS);
  assert.equal(j.version, VERSION); assert.equal(j.world, 1); assert.equal(j.metres, 1200); assert.equal(j.total, 16200); assert.equal(j.crystals, 320); assert.equal(j.earned, 320); assert.equal(j.rows.length, 2); assert.equal(j.reached, 1);
});
test("version 2 is carried over", () => {
  const j = migrate({ version: 2, world: 1, metres: 400, total: 15400, crystals: 900, score: 5, finished: false, rows: [row(0)] }, LENGTHS);
  assert.deepEqual([j.world, j.metres, j.total, j.crystals, j.rows.length, j.settings.words], [1, 400, 15400, 900, 1, true]);
});
test("nonsense inside a save is repaired, what a newer game added is kept", () => {
  const j = migrate({ version: 9, world: 77, metres: "far", total: null, crystals: -4, rows: [null, 3, { at: 5 }, row(1)], look: [1], visit: { world: 5 }, echo: "?", future: { a: 1 } }, LENGTHS);
  assert.equal(j.world, 2); assert.equal(j.metres, 0); assert.equal(j.crystals, 0); assert.equal(j.rows.length, 1); assert.deepEqual(j.look, {}); assert.equal(j.visit, null); assert.equal(j.echo, "off"); assert.equal(j.version, 9); assert.deepEqual(j.future, { a: 1 });
  for (const bad of [null, 5, "x", [], {}, { hello: 1 }]) assert.equal(migrate(bad, LENGTHS), null);
});
test("a save that can't be read is replaced by the second copy, and kept aside", () => {
  const s = new Store(), k = new Keeper(s, LENGTHS), j = k.load(); j.total = j.metres = 1000; k.save(j); j.total = j.metres = 2000; k.save(j);
  s.setItem(KEY, '{"version":3,"metr'); const again = new Keeper(s, LENGTHS), got = again.load();
  assert.equal(got.metres, 1000); assert.equal(again.note, "copy"); assert.equal(s.getItem(BROKEN), '{"version":3,"metr');
  again.save(got); assert.equal(new Keeper(s, LENGTHS).load().metres, 1000);
  s.setItem(KEY, "null"); s.setItem(COPY, "oops"); const none = new Keeper(s, LENGTHS); assert.equal(none.load().total, 0); assert.equal(none.note, "broken");
});
test("a phone without storage still plays", () => { const k = new Keeper({ getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); }, removeItem() { throw new Error("no"); } }, LENGTHS), j = k.load(); assert.equal(j.world, 0); assert.equal(k.save(j), false); });
test("five years of rows fit twice over, and the newest keep all their detail", () => {
  const s = new Store(5_000_000), k = new Keeper(s, LENGTHS), j = k.load();
  for (let i = 0; i < 1300; i++) j.rows.push(row(i, { ...samples(270, i), plan: { kind: "waves", size: 1, done: true, caught: 5, of: 6 }, bests: { 500: 121.4, 1000: 250.2, 2000: 511, 5000: 1320 }, curve: "a".repeat(26), slow: 200, wishes: [["40 clean strokes", 1], ["Reach a light", 0], ["Gather 200 crystals", 1]] }));
  assert.equal(k.save(j), true); assert.equal(k.save({ ...j, crystals: 1 }), true); const size = s.getItem(KEY).length; assert.ok(size < 1_600_000, `${size} characters`);
  const back = new Keeper(s, LENGTHS).load(); assert.equal(back.rows.length, 1300); assert.equal(unpack(back.rows.at(-1)).metres.length, 270); assert.ok(unpack(back.rows[0]).metres.length <= 30); assert.equal(back.rows[0].bests[500], 121.4);
});
test("when the phone is nearly full, old detail goes before anything else does", () => {
  const s = new Store(400_000), k = new Keeper(s, LENGTHS), j = k.load(); for (let i = 0; i < 700; i++) j.rows.push(row(i, samples(300, i)));
  assert.equal(k.save(j), true); assert.equal(new Keeper(s, LENGTHS).load().rows.length, 700);
});
test("a backup brings everything back, and other files are refused with a sentence", () => {
  const k = new Keeper(new Store(), LENGTHS), j = { ...FRESH(), world: 1, metres: 300, total: 15300, crystals: 77, owned: ["hull:heron"], rows: [row(0, samples(100))] };
  const back = new Keeper(new Store(), LENGTHS).restore(k.backup(j)); assert.deepEqual(back, migrate(JSON.parse(JSON.stringify(j)), LENGTHS)); assert.equal(back.owned[0], "hull:heron");
  assert.throws(() => k.restore("hello"), /can't be read/); assert.throws(() => k.restore('{"a":1}'), /no journey/);
});

test("slices are packed and read back; thinning keeps the distance", () => {
  const d = { step: 10, metres: [31.4, 40, 0, 38.2, 39.9], rate: [22, 24, 0, 23, 22], watts: [140, 260, 0, 150, 149], heart: [120, 130, 131, 140, 150] }, r = { metres: 149.5, ...pack(d) }, u = unpack(r);
  assert.deepEqual(u, d); assert.equal(r.t.length, 25);
  const t = unpack(thin(r, 3)); assert.equal(t.step, 20); assert.equal(t.metres.length, 3); assert.ok(Math.abs(t.metres.reduce((a, b) => a + b) - 149.5) < .5);
  assert.equal(unpack({ t: "abc" }), null); assert.equal(unpack({ t: "<<<<<" }), null); assert.equal(unpack({}), null);
});
test("the log finds the fastest 500 m inside a row, also after a gap in the connection", () => {
  const log = new Log(); let m = 0; for (let t = 0; t <= 600; t += .1) { const v = t > 200 && t < 340 ? 5 : 3.5; m += v * .1; if (t < 400 || t > 420) log.add(t, { metres: m, rate: 22, watts: 130 }); }
  const b = log.bests(); assert.ok(Math.abs(b[500] - 100) < .6, `${b[500]}`); assert.ok(b[2000] > b[1000]); assert.equal(b[5000], undefined); assert.equal(b.half, undefined);
  assert.equal(fastest([0, 1, 2], 500), null); const s = log.slices(); assert.ok(s.metres.length >= 59); assert.ok(Math.abs(s.metres.reduce((a, x) => a + x) - m) < 45);
});
test("an echo is where the kept row was at that moment, and gone when that row was over", () => { const d = { step: 10, metres: [30, 40, 50] }; assert.equal(metresAt(d, 0), 0); assert.equal(metresAt(d, 15), 50); assert.equal(metresAt(d, 29.99) > 119, true); assert.equal(metresAt(d, 31), null); });
test("force curves of different lengths become one average", () => { const c = new Curves(); for (const n of [30, 45, 60]) c.add(Array.from({ length: n }, (_, i) => 100 * Math.sin(Math.PI * i / (n - 1)))); const u = unpackCurve(c.pack()); assert.equal(u.top, 100); assert.ok(u.points[0] < .05 && Math.max(...u.points) === 1); assert.equal(new Curves().pack(), null); });
test("slimming leaves the numbers of a row alone", () => { const rows = Array.from({ length: 300 }, (_, i) => row(i, samples(200, i))), s = slim(rows); assert.equal(s[0].metres, 5000); assert.ok(s[0].t.length < s.at(-1).t.length); });

test("a row moves the journey on; a visit does not; a row that stops at the end of a world begins the next one", () => {
  const j = FRESH(), r = (from, to, more = {}) => ({ ...row(0), from, to, bonus: 40, granted: 2, ...more });
  settle(j, r([0, 0], [0, 5000]), LENGTHS); assert.deepEqual([j.world, j.metres, j.total, j.crystals, j.granted], [0, 5000, 5000, 540, 2]);
  settle(j, r([0, 5000], [1, 200]), LENGTHS); assert.deepEqual([j.world, j.metres, j.reached], [1, 200, 1]);
  settle(j, r([0, 1000], [0, 6000], { visit: 1 }), LENGTHS); assert.deepEqual([j.world, j.metres, j.visit.metres, j.total], [1, 200, 6000, 15000]); assert.equal(whereabouts(j).visit, true); j.visit = null;
  settle(j, r([1, 200], [1, 15000]), LENGTHS); assert.deepEqual([j.world, j.metres, j.reached], [2, 0, 2]);
  settle(j, r([2, 0], [2, 15000], { over: 1 }), LENGTHS); assert.equal(j.finished, true); assert.equal(j.laps, 1); assert.equal("over" in j.rows.at(-1), false); assert.deepEqual(whereabouts(j), { world: 0, metres: 0, visit: true, home: true });
  const n = j.rows.length; anew(j); assert.deepEqual([j.world, j.metres, j.finished, j.laps, j.reached, j.rows.length], [0, 0, false, 1, 2, n]);
});
test("a row cut short is counted once, and one that can't be read never stands in the way", () => {
  const s = new Store(), k = new Keeper(s, LENGTHS), r = { ...row(0), at: 5e12, from: [0, 0], to: [0, 5000] }, put = q => s.setItem("erg-row", typeof q === "string" ? q : JSON.stringify(q));
  assert.equal(k.lostRow(), null); k.keepRow(r); assert.equal(k.lostRow().metres, 5000);
  for (const bad of ["", "{", "null", "[]", '{"strokes":30,"metres":300,"at":5}', { ...r, to: null }, { ...r, to: [9, 0] }, { ...r, to: [0, null] }, { ...r, crystals: "x" }]) { put(bad); assert.equal(k.lostRow(), null, JSON.stringify(bad)); }
  k.keepRow(r); assert.equal(k.lostRow([{ ...r, at: r.at + 4000 }]), null, "saved a moment later"); assert.ok(k.lostRow([{ ...r, at: r.at - 1000 }]), "the row before it is another one");
});
test("what one tab writes, the other takes over before it adds anything", () => {
  const s = new Store(), a = new Keeper(s, LENGTHS), b = new Keeper(s, LENGTHS), ja = a.load(), jb = b.load(); assert.equal(b.newer(), null);
  ja.crystals = 40; a.save(ja); assert.equal(a.newer(), null); assert.equal(b.newer().crystals, 40); assert.equal(b.newer(), null);
  settle(ja, { ...row(0), from: [0, 0], to: [0, 5000] }, LENGTHS); a.save(ja); jb.settings.size = 1.3; b.save(jb);             // a tab that has not noticed yet changes something of its own
  const both = new Keeper(s, LENGTHS).load(); assert.deepEqual([both.rows.length, both.metres, both.settings.size], [1, 5000, 1.3]); assert.equal(jb.rows.length, 1);
  b.text = null; b.save(FRESH(), true); assert.equal(new Keeper(s, LENGTHS).load().rows.length, 0, "erased is erased"); s.setItem(KEY, "{broken"); assert.equal(a.newer(), null);
});
test("a row that ends in the middle of the ending goes on from there; after it every row is at home, or a memory of an old place", () => {
  const j = Object.assign(FRESH(), { world: 2, metres: 14800, reached: 2 }), r = (to, more = {}) => ({ ...row(0), from: [2, 14800], to, bonus: 0, ...more });
  settle(j, r([2, 14930]), LENGTHS); j.ending = "tide"; const again = migrate(JSON.parse(JSON.stringify(j)), LENGTHS); assert.deepEqual(whereabouts(again), { world: 2, metres: 14930, visit: false, ending: "tide" });
  j.ending = "home"; assert.equal(whereabouts(j).home, true); assert.ok(whereabouts(j).metres < 0); settle(j, r([2, 15000], { over: 1 }), LENGTHS); assert.equal(j.finished, true); assert.equal(j.ending, null); assert.deepEqual(whereabouts(j), { world: 0, metres: 0, visit: true, home: true });
  settle(j, r([0, 700], { visit: 1, home: 1 }), LENGTHS); assert.deepEqual(whereabouts(migrate(JSON.parse(JSON.stringify(j)), LENGTHS)), { world: 0, metres: 700, home: true, visit: true });
  settle(j, r([1, 700], { visit: 1 }), LENGTHS); assert.equal(whereabouts(j).home, undefined); assert.equal(j.laps, 1);
  // the page closes right after the last line of the story: it is over, once, whether or not the row that was kept knows
  for (const over of [{}, { over: 1 }]) { const q = Object.assign(FRESH(), { world: 2, metres: 14930, reached: 2, ending: "home" }); end(q); const back = migrate(JSON.parse(JSON.stringify(q)), LENGTHS); settle(back, r([2, 15000], over), LENGTHS); assert.deepEqual([back.finished, back.laps, back.ending], [true, 1, null]); anew(back); assert.deepEqual([back.finished, back.laps], [false, 1]); }
});
test("a save of every version there has been still opens with everything in it, and the journey goes on from there", () => {
  // written by those versions themselves (named after their commits); the first two are what the player's phone really had: one row of 14 strokes. Add one here whenever the save changes
  const saves = JSON.parse(readFileSync(new URL("./fixtures/saves.json", import.meta.url))), lengths = WORLDS.map(w => w.metres); assert.ok(Object.keys(saves).length >= 5);
  for (const [name, kept] of Object.entries(saves)) {
    const s = new Store(), was = JSON.parse(kept[KEY]); for (const k in kept) s.setItem(k, kept[k]); const k = new Keeper(s, lengths), j = k.load();
    assert.equal(k.note, null, name); assert.deepEqual([j.world, j.metres, j.total, j.crystals, j.score, j.rows.length], [was.world ?? 0, was.metres, was.total ?? was.metres, was.crystals, was.score, was.rows.length], name); for (const f of ["look", "owned", "stars", "found", "medals", "seen", "settings"]) if (was[f]) assert.deepEqual(j[f], Array.isArray(was[f]) ? was[f] : { ...j[f], ...was[f] }, `${name}: ${f}`);
    j.rows.forEach((r, i) => { for (const f in was.rows[i]) assert.deepEqual(r[f], was.rows[i][f], `${name}: row ${i}, ${f}`); if (r.t) assert.ok(unpack(r), name); });
    const lost = k.lostRow(j.rows); assert.equal(!!lost, !!kept["erg-row"], name); if (lost) { const m = j.metres; settle(j, lost, lengths); assert.equal(j.rows.length, was.rows.length + 1); assert.ok(Math.abs(j.metres - m - lost.metres) < 2, name); }
    assert.equal(k.save(j), true); const again = new Keeper(s, lengths).load(); assert.deepEqual([again.metres, again.total, again.rows.length], [j.metres, j.total, j.rows.length], name); const at = whereabouts(again); assert.deepEqual([at.world, at.visit], [0, false], name);
  }
});
test("whoever set out before the story was told anew is asked once whether to begin again", () => {
  assert.equal(FRESH().telling, TELLING); assert.equal(migrate({ version: 3, world: 0, metres: 0, rows: [] }, LENGTHS).telling, TELLING, "nothing rowed yet: nothing to ask");
  const old = migrate({ version: 3, world: 0, metres: 560, rows: [row(0)] }, LENGTHS); assert.equal(old.telling, 0); old.telling = TELLING; assert.equal(migrate(JSON.parse(JSON.stringify(old)), LENGTHS).telling, TELLING);
});
test("whoever stops before she has come up begins at the beginning again, and nobody loses a passage that had only just begun", () => {
  const j = migrate(FRESH(), LENGTHS); j.world = 0; j.metres = 60; assert.equal(whereabouts(j).metres, 0); j.metres = 100; assert.equal(whereabouts(j).metres, 100); j.world = 1; j.metres = 60; assert.equal(whereabouts(j).metres, 60);
  const told = [], s = new Story({ beats: [], challenges: () => [], length: 2000, metres: 1000 }, 110, [{ id: "a", at: 80 }, { id: "b", at: 100 }, { id: "c", at: 130 }]); s.addEventListener("passage", e => told.push(e.detail.id)); s.at(111, false); s.at(131, false); s.at(140, false); assert.deepEqual(told, ["b", "c"]);
});
test("she never jumps from one size to another, is thinner at the end of the city than at its beginning, and whole at the end", () => {
  for (let m = 10; m <= 120000; m += 10) assert.ok(Math.abs(fullness(m / 120000) - fullness((m - 10) / 120000)) < .002, String(m)); assert.ok(fullness(59900 / 120000) < fullness(45000 / 120000) - .05); assert.ok(fullness(1) === 1 || Math.abs(fullness(1) - 1) < 1e-9); assert.equal(fullness(67500 / 120000).toFixed(2), fullness(59900 / 120000).toFixed(2));
});
