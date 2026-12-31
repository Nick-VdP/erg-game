// The map: everything has its place, and nothing that lies ahead is painted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAPTERS } from "../src/game/tale/index.js";
import { WORLDS } from "../src/game/worlds/index.js";
import { FOUND, MOMENTS, WAYS } from "../src/game/map/moments.js";
import { PIECES, SEABED, TALL, WIDE, marks, place, pictures } from "../src/game/map/plan.js";
import { REACH, STRIP, STRIPS, horizon, paint } from "../src/game/map/paint.js";

/** A canvas that only counts what is filled. */
function counting() { let n = 0; const none = () => {}, g = new Proxy({}, { get: (_, k) => (k === "fill" ? () => { n++; } : /^create/.test(k) ? () => ({ addColorStop: none }) : none), set: () => true }); return { getContext: () => g, get n() { return n; } }; }

test("two pages of the same height, without a gap", () => {
  assert.equal(PIECES.length, 2); for (const all of PIECES) { assert.equal(all[0].y0, 0); assert.ok(Math.abs(all.at(-1).y1 - TALL) < 1e-6); for (let i = 1; i < all.length; i++) assert.ok(Math.abs(all[i].y0 - all[i - 1].y1) < 1e-6); }
});
test("the way goes down the first page, along the bottom, and up the second", () => {
  let last = null; WORLDS.forEach((w, k) => { for (let m = 0; m <= w.metres; m += 50) { const p = place(k, m); assert.ok(p.x >= 0 && p.x <= WIDE + 14 && p.y >= 0 && p.y <= TALL, `${w.id} ${m}`); if (last && p.page === last.page && p.y < SEABED && last.y < SEABED) assert.ok(p.page ? p.y <= last.y : p.y >= last.y, `${w.id} ${m}`); if (last) assert.ok(p.page >= last.page); last = p; } });
});
test("every world has four to ten pictures and every landmark its room", () => {
  WORLDS.forEach((w, k) => { assert.ok(MOMENTS[k].length >= 4 && MOMENTS[k].length <= 10); for (const q of MOMENTS[k]) { assert.ok(q.at > 0 && q.at < w.metres && (q.from ?? 0) < q.at, q.name); assert.equal(typeof q.draw, "function"); } });
  for (const q of marks.flat()) assert.ok(q.x > 8 && q.x < WIDE - 8 && q.fits > -50, `${WORLDS[q.k].id} ${q.i}`); for (const q of pictures.flat()) assert.ok(q.x > 0 && q.x < WIDE);
});
test("no picture says what has not been told yet: the lines that would give something away", () => {
  for (const id of ["stair-12", "stair-14", "city-07", "city-09", "city-15", "white-07", "white-11"]) { const k = CHAPTERS.findIndex(c => c.passages.some(p => p.id === id)), q = MOMENTS[k].find(q => q.tale === id); assert.ok(q.at >= CHAPTERS[k].passages.find(p => p.id === id).at + 5, `${q.name} at ${q.at}`); }
});
test("the words on the map are short", () => { for (const q of [...MOMENTS.flat(), ...WAYS, FOUND]) assert.ok(q.name.split(" ").length <= 6 && q.say.split(" ").length <= 16 && !/!/.test(q.name + q.say), q.say); });
test("beyond the mist nothing is painted at all, on neither page", () => {
  for (const [k, metres] of [[0, 0], [0, 14950], [2, 7300], [4, 5000], [4, 7600], [5, 14900], [7, 300]]) {
    const h = horizon({ k, metres }); let near = 0;
    for (const page of [0, 1]) for (let n = 0; n < STRIPS; n++) { const c = counting(), d = page === h.page ? Math.min(...[n * STRIP, (n + 1) * STRIP].map(y => (y - h.y) * h.dir)) : page > h.page ? 1e9 : -1; if (d > 0) { paint(c, page, n, 1, 0, { h, rowed: h, stars: {}, over: false }); if (d > REACH) assert.equal(c.n, 0, `${k} ${metres}: page ${page} strip ${n}`); } else if (!near++) { paint(c, page, n, 1, 0, { h, rowed: h, stars: {}, over: false }); assert.ok(c.n > 100); } }
  }
});
