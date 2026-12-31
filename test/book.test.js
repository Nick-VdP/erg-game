import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAPTERS } from "../src/game/tale/index.js";
import { furthest, toldOf } from "../src/game/screens/book.js";
import { Teller } from "../src/game/screens/tell.js";
import { FRESH, anew } from "../src/game/journey.js";
import { cutOut } from "../src/game/paper.js";

const at = (world, metres, more = {}) => ({ ...FRESH(), world, metres, reached: world, ...more }), row = (from, to, more = {}) => ({ from, to, ...more });
test("the book holds what has been told, and nothing that is still to come", () => {
  assert.deepEqual(toldOf(0, furthest(FRESH())), []); assert.deepEqual(toldOf(0, furthest(at(0, 78))), [], "whoever has not met her yet is told it all again");
  for (const [world, metres] of [[0, 90], [0, 560], [1, 130], [4, 5000], [7, 14990]]) {
    const far = furthest(at(world, metres)); assert.deepEqual([far.k, far.metres, far.over], [world, metres, false]);
    CHAPTERS.forEach((c, k) => { const told = toldOf(k, far); if (k < world) assert.equal(told.length, c.passages.length); if (k > world) assert.equal(told.length, 0); for (const p of told) assert.ok(k < world || p.at < metres); });
  }
});
test("what has been told stays in the book when the journey begins again, and a visit adds nothing", () => {
  const rows = [row([0, 0], [1, 400]), row([1, 400], [1, 2000]), row([0, 0], [0, 900], { visit: 1 })];
  assert.deepEqual(furthest(at(0, 0, { rows })), { k: 1, metres: 2000, over: false });
  assert.deepEqual(furthest(at(0, 300, { rows: [row([0, 100], [0, 300])] })), { k: 0, metres: 300, over: false });
  assert.equal(furthest(at(0, 0, { rows, laps: 1 })).over, true);
  assert.deepEqual(furthest(at(1, 130, { rows: [{ metres: 500 }] })), { k: 1, metres: 130, over: false }, "rows of an old version do not say where they went");
});
test("whoever begins again to hear the new storyteller has a new book: what was rowed before was told in other words", () => {
  const rows = [row([0, 0], [1, 400], { at: 1000 }), row([1, 400], [1, 2000], { at: 2000 })], j = anew(at(1, 2000, { rows }), true); assert.deepEqual(furthest(j), { k: 0, metres: 0, over: false }); assert.deepEqual([0, 1].flatMap(k => toldOf(k, furthest(j))), []);
  rows.push(row([0, 0], [0, 900], { at: Date.now() + 1000 })); Object.assign(j, { metres: 900 }); assert.equal(furthest(j).metres, 900); assert.equal(furthest(anew(j)).metres, 900, "after that it keeps what it has");
  const end = anew(at(7, 15000, { rows, laps: 1, finished: true }), true); assert.equal(furthest(end).over, false); end.laps++; assert.equal(furthest(end).over, true);
});
test("one tap has a passage told, a second one stops it, and a chapter goes on by itself until its end", () => {
  const log = [], voice = { now: null, lines: { a: {}, b: {} }, tell(p) { log.push(p.id); this.now = { passage: p }; }, hush() { if (this.now) this.over(); }, over() { this.now = null; this.ended(); } }, sound = { speaks: true, start() { log.push("sound"); } }, was = globalThis.document;
  globalThis.document = { querySelectorAll: () => [] };
  try {
    const t = new Teller({ voice, sound, journey: at(0, 0) }), [a, b] = [{ id: "a" }, { id: "b" }]; assert.ok(t.can(a)); assert.ok(!t.can({ id: "c" }), "nothing was recorded for this one");
    t.press("one", [a]); voice.over(); assert.equal(t.of, null); t.press("all", [a, b]); voice.over(); assert.equal(t.of, "all"); voice.over(); assert.equal(t.of, null);
    t.press("all", [a, b]); t.press("all", [a, b]); assert.equal(t.of, null); t.press("all", [a, b]); t.press("one", [b]); assert.equal(t.of, "one"); assert.deepEqual(log, ["sound", "a", "sound", "a", "b", "sound", "a", "sound", "a", "sound", "b"]);
    sound.speaks = false; assert.ok(!t.can(a));
  } finally { globalThis.document = was; }
});
test("every piece of paper is cut a little differently, and always in the same way", () => { assert.equal(cutOut(4), cutOut(4)); assert.notEqual(cutOut(4), cutOut(5)); assert.match(cutOut(4, { torn: 7 }), /^polygon\([^;]+\)$/); });
