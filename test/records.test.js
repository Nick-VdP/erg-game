import { test } from "node:test";
import assert from "node:assert/strict";
import { bests, broken, clock, far, fine, goodWeeks, monday, pace, remark, totals, trend, weeks } from "../src/game/records.js";
import { ahead, grant, usual, wishesFor } from "../src/game/wishes.js";
import { KINDS, buy, earned, state, wear, wearing } from "../src/game/looks.js";
import { MEDALS, PRIZE, award } from "../src/game/medals.js";
import { FRESH } from "../src/game/journey.js";
import { pack } from "../src/game/log.js";
import { defineWorld } from "../src/game/course.js";

const DAY = 86400000, start = new Date(2026, 0, 5, 19).getTime();          // a Monday evening
const row = (o = {}) => ({ at: start, world: 0, metres: 5000, seconds: 1500, strokes: 550, rate: 22, watts: 130, clean: 70, score: 9000, crystals: 500, best: 22, slow: 150, big: 3, won: 2, ...o });
const even = (n, m = 33, rate = 22) => pack({ step: 10, metres: Array(n).fill(m), rate: Array(n).fill(rate), watts: Array(n).fill(130), heart: null });

test("times and distances read the way a rower says them", () => { assert.equal(clock(125.4), "2:05"); assert.equal(clock(3725), "1:02:05"); assert.equal(fine(119.96), "2:00.0"); assert.equal(far(950), "950 m"); assert.equal(far(5230), "5.2 km"); assert.equal(far(12700), "13 km"); assert.equal(pace(row()), 150); });
test("weeks start on Monday, and two rows on one day are one day", () => {
  assert.equal(monday(start), new Date(2026, 0, 5).getTime());
  const rows = [row({ at: start - DAY }), row(), row({ at: start + 3600000 }), row({ at: start + 6 * DAY }), row({ at: start + 7 * DAY })], w = weeks(rows, start + 8 * DAY, 3);
  assert.deepEqual(w.map(x => x.rows), [1, 3, 1]); assert.deepEqual(w.map(x => x.days), [1, 2, 1]); assert.equal(w[1].metres, 15000);
  assert.equal(goodWeeks(rows, 2), 1); assert.equal(goodWeeks(rows, 1), 3);
});
test("weeks hold together when the clocks change", () => { for (let d = 0; d < 400; d++) { const at = new Date(2026, 0, 1 + d, 12).getTime(), w = weeks([row({ at })], at, 4); assert.equal(w[3].rows, 1); } });
test("records are found inside rows; a first row breaks none; a first time over a distance counts", () => {
  const a = row({ bests: { 500: 130, 1000: 265 } }), b = row({ at: start + DAY, metres: 5200, bests: { 500: 128.2, 1000: 266, 2000: 540 }, best: 20 });
  assert.deepEqual(broken(a, []), []); const got = broken(b, [a]); assert.deepEqual(got.map(x => x.id), ["500", "2000", "far"]); assert.equal(got[0].value, "2:08.2"); assert.equal(got[1].first, true); assert.ok(Math.abs(got[0].by - 1.8) < 1e-9);
  assert.equal(bests([a, b])[1000].value, 265);
});
test("the sentence after a row is one sentence, about this row, and never a reproach", () => {
  assert.match(remark(row(), []), /first row/); assert.match(remark(row({ metres: 100 }), [row()]), /still counts/);
  assert.equal(remark(row({ rate: 20 }), [row()]), "The same pace as last time, with two strokes a minute less.");
  assert.match(remark(row({ seconds: 1450 }), [row()]), /^Five seconds faster per 500 m than last time, without/);
  assert.match(remark(row({ strokes: 480, seconds: 1550 }), [row()]), /Every stroke carried you 10.4 m/);
  assert.match(remark(row({ seconds: 1600, strokes: 600 }), [row()]), /An easy row/);
  assert.match(remark(row({ rate: 23, ...pack({ step: 10, metres: [...Array(60).fill(36), ...Array(60).fill(32)], rate: Array(120).fill(23), watts: Array(120).fill(130) }) }), [row()]), /began faster/);
  for (let i = 0; i < 300; i++) { const r = row({ seconds: 1300 + i, rate: 18 + i % 9, clean: i % 100, strokes: 400 + i }), s = remark(r, [row(), row()]); assert.ok(s.length < 100 && !/undefined|NaN/.test(s), s); }
});
test("totals and trends leave out what is too short to say anything", () => { assert.equal(totals([row(), row()]).metres, 10000); assert.equal(trend([row(), row({ metres: 90 })], pace).length, 1); });

const w = defineWorld({ id: "t", name: "T", marks: ["Low", "Heron"], challenges: (a, b) => [1000, 3000, 9000].map(s => ({ s, type: "even", n: 5 })).filter(c => c.s >= a && c.s < b) });
test("three wishes: one well rowed, one gathered, one far; the same until the next row; fair for this player", () => {
  const at = ahead(w, 400, 2000, 2); assert.equal(at.mark, "Low Light"); assert.equal(at.markLeft, 600); assert.equal(at.challenges, 2);
  const first = wishesFor([], at); assert.equal(first.length, 3); assert.deepEqual(first, wishesFor([], at));
  for (let n = 1; n < 60; n++) {
    const rows = Array.from({ length: n }, (_, i) => row({ metres: 3000 + (i % 5) * 400, seconds: 900 + (i % 5) * 120, strokes: 330 + (i % 5) * 44 })), u = usual(rows);
    for (const x of wishesFor(rows, at)) {
      assert.ok(x.n >= 1 && x.pay > 0 && x.text.length < 34, x.text);
      const usually = { clean: u.strokes * u.clean, streak: u.best, calm: u.calm * u.strokes, crystals: u.crystals, big: u.big, won: u.won, mark: x.n, metres: u.metres, minutes: u.seconds / 60 }[x.id];
      assert.ok(x.n <= Math.max(usually * 1.1 + (x.id === "crystals" ? 5 : 3), x.id === "minutes" ? 5 : x.id === "metres" ? 500 : 1), `${x.text}, usually ${usually}`);
    }
  }
});
test("wishes shrink with a short plan, and are granted once", () => {
  const rows = Array.from({ length: 5 }, () => row()), at = ahead(w, 400, 5000, 2), long = wishesFor(rows, at), short = wishesFor(rows, at, { seconds: 600 });
  for (const x of short) { const y = long.find(q => q.id === x.id); if (y) assert.ok(x.n <= y.n); }
  const c = { clean: 0 }; assert.equal(grant(short, c).length, 0); const all = Object.fromEntries(short.map(x => [x.id, x.n])); assert.equal(grant(short, all).length, 3); assert.equal(grant(short, all).length, 0); assert.ok(short.every(x => x.done && x.got === x.n));
});

test("the boathouse sells looks only: price is paid once, too little buys nothing, records can't be bought", () => {
  const hull = KINDS[0].items, j = { ...FRESH(), crystals: hull[1].price + 100 }; assert.equal(state(j, "hull", hull[0]), "own"); assert.deepEqual(wear(j), {});
  assert.equal(buy(j, "hull", hull[2]), false); assert.equal(buy(j, "hull", hull[1]), true); assert.equal(j.crystals, 100); assert.equal(wearing(j, "hull").id, "kingfisher"); assert.equal(buy(j, "hull", hull[1]), false);
  const gold = hull.find(x => x.id === "gold"); assert.equal(state(j, "hull", gold), "earn"); assert.equal(buy(j, "hull", gold), false); j.total = 1e5; assert.equal(state(j, "hull", gold), "own"); assert.ok(earned(j).includes("hull:gold"));
  assert.equal(wear(j, { hull: "heron" }).hull, "#8fa3b3"); assert.equal(wear(j).hull, "#1f8f9c");
  j.look.hull = "gone"; assert.equal(wearing(j, "hull").id, "ferry");
});
test("there is as much in the boathouse as promised, and nothing in it touches the rules", () => {
  const n = Object.fromEntries(KINDS.map(k => [k.id, k.items.length])); assert.ok(n.hull === 8 && n.oars === 6 && n.outfit === 8 && n.bow === 6 && n.wake === 6 && n.skin >= 5 && n.hair >= 5);
  for (const k of KINDS) for (const i of k.items) { assert.ok(i.name && !(i.price && i.need)); for (const v of Object.values(i.wear)) assert.ok(typeof v === "string" || (v >= 0 && v < 1)); }
});
test("medals: about thirty, a third for calm rowing, each given once", () => {
  assert.equal(MEDALS.length, 35); assert.equal(MEDALS.filter(m => m.kind === "calm").length, 12); assert.equal(new Set(MEDALS.map(m => m.id)).size, 35);
  const j = { ...FRESH(), rows: [row({ slow: 200, clean: 91, best: 51, ...even(150) })], total: 5000 }, got = award(j, j.rows[0], 7).map(m => m.id);
  for (const id of ["patience", "still", "metronome", "fifty", "first", "five"]) assert.ok(got.includes(id), id);
  assert.equal(j.crystals, got.length * PRIZE); assert.equal(award(j, j.rows[0]).length, 0); assert.equal(got.includes("low"), false);
});
test("medals for resting and for going easy", () => {
  const j = { ...FRESH(), rows: [0, 1, 2].map(i => row({ at: start + i * DAY })) }; award(j, j.rows.at(-1));
  const r = row({ at: start + 5 * DAY, watts: 100, ...even(60, 30, 18) }); j.rows.push(r); const got = award(j, r).map(m => m.id); assert.ok(got.includes("rested") && got.includes("easy") && got.includes("low"), got.join());
});
