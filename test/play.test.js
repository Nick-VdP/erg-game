import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { BIG, FULL, Play } from "../src/game/play.js";
import { bank, centre, halfWidth, obstacles, path, treasure } from "../src/game/river.js";
import { Erg } from "../src/erg.js";
import { SimErg } from "../src/sim.js";

/** Row n strokes: power as a number or a function of the stroke, pull and recovery in seconds. */
function row(play, n, { power = 120, pull = .9, recovery = 1.9 } = {}) {
  play.t ??= 0;
  for (let i = 0; i < n; i++) { play.drive(play.t); play.t += pull; play.recovery(play.t); play.stroke({ power: typeof power === "function" ? power(i) : power, driveTime: pull }); play.t += recovery; }
}
const count = (play, type) => { const seen = []; play.addEventListener(type, e => seen.push(e.detail)); return seen; };

test("easy, even rowing scores exactly as well as hard, even rowing", () => {
  const easy = new Play(), hard = new Play();
  row(easy, 30, { power: 60 }); row(hard, 30, { power: 260 });
  assert.equal(easy.score, hard.score);
  assert.equal(easy.clean, 30);
});
test("rushing the recovery is not clean, however strong the pull", () => {
  const p = new Play();
  row(p, 20, { power: 200, pull: .9, recovery: .9 });
  assert.ok(p.clean <= 1, `${p.clean} clean`);
});
test("ragged power breaks up a streak but never wipes it out", () => {
  const p = new Play();
  row(p, 20); const before = p.streak;
  row(p, 1, { power: 60 });
  assert.ok(p.streak > 0 && p.streak < before);
});
test("clean strokes fill the boost, and three strong pulls let it go once", () => {
  const p = new Play(), ready = count(p, "ready"), boost = count(p, "boost");
  row(p, FULL);
  assert.equal(ready.length, 1); assert.equal(boost.length, 0);
  row(p, 2, { power: 120 * BIG + 5 }); assert.equal(boost.length, 0);
  row(p, 1, { power: 120 * BIG + 5 }); assert.equal(boost.length, 1);
  assert.equal(p.charge, 0); assert.ok(p.multiplier >= 2);
  p.tick(31); assert.equal(p.boost, 0);
});
test("the strong pulls the game asks for do not raise what counts as even", () => {
  const p = new Play();
  row(p, FULL); const before = p.average;
  row(p, 3, { power: 170 });
  assert.equal(p.average, before);
});
test("a longer streak reaches crystals further out; a boost reaches all", () => {
  const p = new Play();
  assert.equal(p.pass({ off: 2.6 }), false);
  row(p, 10); assert.equal(p.pass({ off: 2.6 }), true);
  const q = new Play(); q.boost = 5; assert.equal(q.pass({ off: 2.9 }), true);
});
test("a big crystal needs three clean strokes in a row, then runs out", () => {
  const p = new Play();
  assert.equal(p.pass({ big: true, kind: 0 }), false);
  row(p, 3); assert.equal(p.pass({ big: true, kind: 0 }), true);
  assert.equal(p.power, "tailwind"); p.tick(41); assert.equal(p.power, null);
});
test("the first stroke, which comes without timing, and a stroke without power do no harm", () => {
  const p = new Play();
  p.drive(0); p.recovery(.8); p.stroke({ power: 71, driveTime: null });
  p.drive(2.8); p.recovery(3.7); p.stroke({ power: null, driveTime: .9 });
  row(p, 5); assert.ok(Number.isFinite(p.average) && Number.isFinite(p.score));
});
test("a simulated steady rower fills the boost within a minute; a ragged one scores less", () => {
  const run = wobble => { const erg = new Erg(), p = new Play(), sim = new SimErg({ onPacket: (...a) => erg.feed(...a), wobble }); let drive = 0;
    erg.addEventListener("drive", e => p.drive(e.detail.t)); erg.addEventListener("recovery", e => p.recovery(e.detail.t)); erg.addEventListener("stroke", e => p.stroke(e.detail)); sim.advance(60); return p; };
  const steady = run(.03), ragged = run(.3);
  assert.ok(steady.ready); assert.ok(steady.score > ragged.score * 1.3, `${steady.score} and ${ragged.score}`);
});

test("the boat keeps to the water and clear of what lies in it, for 60 km", () => {
  for (let s = 0; s < 120000; s += 7) assert.ok(bank(path(s), s) < -3.6, `too close to the bank at ${s}`);
  for (const o of obstacles(0, 120000)) assert.ok(Math.abs(path(o.s) - o.x) > 5.4, `too close to ${o.kind} at ${o.s}`);
});
test("the river never turns back, and is the same every time", () => {
  for (let s = 0; s < 120000; s += 5) assert.ok(Math.abs(centre(s + 1) - centre(s)) < 1.1);
  assert.deepEqual(treasure(1000, 1200), treasure(900, 1300).filter(t => t.s >= 1000 && t.s < 1200));
  assert.ok(halfWidth(5000) === halfWidth(5000));
});

const real = new URL("../recordings/first-row.txt", import.meta.url);
test("a real first row plays through", { skip: !existsSync(real) }, () => {
  const erg = new Erg(), p = new Play(), graded = count(p, "graded");
  erg.addEventListener("drive", e => p.drive(e.detail.t)); erg.addEventListener("recovery", e => p.recovery(e.detail.t)); erg.addEventListener("stroke", e => p.stroke(e.detail));
  for (const l of readFileSync(real, "utf8").trim().split("\n")) { const [t, id, h] = l.split(" "); erg.feed(parseInt(id, 16), Uint8Array.from(h.match(/../g), x => parseInt(x, 16)), +t); }
  assert.equal(p.strokes, 14);
  console.log(`real row: ${p.clean} of ${p.strokes} clean, best streak ${p.best}, score ${p.score}: ${graded.map(g => (g.clean ? "clean" : g.even ? "rushed" : "uneven")).join(" ")}`);
});
