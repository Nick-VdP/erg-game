import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { BIG, FILL, FIRST, FULL, POINTS, WAIT, WARM, Play } from "../src/game/play.js";
import { WORLDS } from "../src/game/worlds/index.js";
import { Story } from "../src/game/story.js";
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
  const p = new Play(), ready = count(p, "ready"), boost = count(p, "boost"); p.time = WARM + 1;
  row(p, Math.ceil(FILL * (1 - FIRST / FULL)));
  assert.equal(ready.length, 1); assert.equal(boost.length, 0); assert.equal(p.glides, false);
  row(p, 2, { power: 120 * BIG + 5 }); assert.equal(boost.length, 0);
  row(p, 1, { power: 120 * BIG + 5 }); assert.equal(boost.length, 1);
  assert.equal(p.charge, 0); assert.ok(p.multiplier >= 2);
  for (let i = 0; i < 31; i++) { p.resting = 0; p.tick(1); } assert.equal(p.boost, 0);
});
test("the strong pulls the game asks for do not raise what counts as even", () => {
  const p = new Play(); p.time = WARM + 1;
  row(p, Math.ceil(FILL * (1 - FIRST / FULL))); assert.ok(p.ready); const before = p.average;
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
  assert.equal(p.power, "tailwind"); for (let i = 0; i < 41; i++) { p.resting = 0; p.tick(1); } assert.equal(p.power, null);
});
test("the first stroke, which comes without timing, and a stroke without power do no harm", () => {
  const p = new Play();
  p.drive(0); p.recovery(.8); p.stroke({ power: 71, driveTime: null });
  p.drive(2.8); p.recovery(3.7); p.stroke({ power: null, driveTime: .9 });
  row(p, 5); assert.ok(Number.isFinite(p.average) && Number.isFinite(p.score));
});
test("a simulated steady rower fills the boost within two minutes; a ragged one scores less", () => {
  const run = wobble => { const erg = new Erg(), p = new Play(), sim = new SimErg({ onPacket: (...a) => erg.feed(...a), wobble }); let drive = 0;
    erg.addEventListener("drive", e => p.drive(e.detail.t)); erg.addEventListener("recovery", e => p.recovery(e.detail.t)); erg.addEventListener("stroke", e => p.stroke(e.detail)); sim.advance(120); return p; };
  const steady = run(.03), ragged = run(.3);
  assert.ok(steady.ready || steady.let); assert.ok(steady.score > ragged.score * 1.3, `${steady.score} and ${ragged.score}`);
});

test("a challenge counts what it asks for, pays once, and costs nothing when missed", () => {
  const p = new Play(), done = count(p, "challengeDone"), over = count(p, "challengeOver");
  row(p, 6); p.ask({ type: "strong", n: 3, kind: "x" }); row(p, 2); assert.equal(p.challenge.got, 0); row(p, 3, { power: 150 }); assert.equal(done.length, 1); assert.equal(p.challenge, null);
  p.ask({ type: "even", n: 4 }); row(p, 5); assert.equal(done.length, 2);
  p.ask({ type: "soft", n: 3 }); row(p, 4, { recovery: 2.4 }); assert.equal(done.length, 3);
  p.ask({ type: "hold", n: 3 }); row(p, 3); assert.equal(done.length, 4);
  p.ask({ type: "rest", n: 3 }); for (let i = 0; i < 60; i++) p.tick(.1); assert.equal(done.length, 5);
  assert.ok(p.score > 5 * POINTS); const before = p.score, streak = p.streak; p.ask({ type: "strong", n: 9, seconds: 5 }); p.tick(6); assert.equal(over.length, 1); assert.equal(p.score, before); assert.equal(p.streak, streak);
});
test("what counts as clean follows how even the player is", () => {
  const p = new Play(); row(p, 40); const strict = p.even; for (let i = 0; i < 40; i++) row(p, 1, { power: i % 2 ? 88 : 113 });
  assert.ok(strict <= .13 && p.even >= .16, `${strict} and ${p.even}`);
});
test("the boost is let go by long glides while cold and near other strong pulls, turn and turn about otherwise, and by itself for who does neither", () => {
  const full = p => { p.boost = 0; p.charge = FULL - FULL / FILL; row(p, 1); assert.ok(p.ready); return p.glides; }, p = new Play(), boost = count(p, "boost"); row(p, 6, { recovery: 1.6 });
  assert.equal(full(p), true, "cold"); row(p, 3, { power: 160, recovery: 1.6 }); assert.equal(boost.length, 0, "strong pulls are not what is asked now"); row(p, 20, { recovery: 1.6 }); assert.equal(boost.length, 1, "it comes by itself");
  p.time = WARM + 1; assert.equal(full(p), false); row(p, 3, { power: 160 }); assert.equal(boost.length, 2); p.time += 60; assert.equal(full(p), true, "a minute after strong pulls"); row(p, 4, { recovery: 3 }); assert.equal(boost.length, 3);
  p.time += 200; assert.equal(full(p), false); p.strongSoon = true; p.choose(); assert.equal(p.glides, true, "strong pulls are coming up"); p.hard = true; p.choose(); assert.equal(p.glides, false, "a strong minute");
  const easy = new Play(), own = count(easy, "boost"); row(easy, FILL + WAIT * 2, { recovery: 1.6 }); assert.ok(own.length >= 1 && easy.average === 120);
});
test("rushing earns nothing: a minute of clean rowing is worth the same at every stroke rate", () => {
  const second = recovery => { const p = new Play(), seen = count(p, "graded"); row(p, 8, { recovery }); assert.equal(p.clean, 8); return seen.at(-1).points / (.9 + recovery); };
  for (const recovery of [1.4, 2.0, 3.0]) assert.ok(Math.abs(second(recovery) / second(1.7) - 1) < .06, `${recovery}`);
});
test("a long recovery is longer than this player's usual one, but never longer than anyone needs", () => {
  const p = new Play(); row(p, 60, { recovery: 2.0 }); const was = p.slow; row(p, 10, { recovery: 2.0 }); assert.equal(p.slow, was, "their usual one is not a long one"); row(p, 5, { recovery: 2.4 }); assert.equal(p.slow, was + 4);
  const q = new Play(); row(q, 80, { recovery: 2.6 }); assert.ok(q.long <= 2.6 && q.slow > 70, `${q.slow}`);
});
test("clean strokes in a row are really in a row, except where the game says the streak is safe", () => {
  const p = new Play(); row(p, 12); row(p, 1, { power: 50 }); row(p, 5); assert.equal(p.best, 12); assert.equal(p.run, 5); assert.ok(p.streak > 12);
  p.power = "calm"; p.powerLeft = 40; row(p, 1, { power: 60 }); row(p, 5); assert.equal(p.run, 10);
});
test("strong pulls asked for by a challenge count as clean", () => { const p = new Play(); row(p, 6); p.ask({ type: "strong", n: 4 }); const c = p.clean; row(p, 4, { power: 150 }); assert.equal(p.clean, c + 4); });

for (const w of WORLDS) {
  test(`${w.id}: the course never turns back, and the boat keeps clear of banks and obstacles`, () => {
    let prev = w.path(0);
    for (let s = 0; s < w.length + 600; s += 5) {
      const x = w.path(s); assert.ok(Math.abs(x - prev) < 6, `turns too sharply at ${s}`); prev = x;
      assert.ok(Number.isFinite(w.waterY(s)) && w.halfWidth(s) > 0);
      if (w.surface !== "none") assert.ok(w.bank(x, s) < -3.6, `too close to the bank at ${s}: ${w.bank(x, s)}`);
    }
    for (const o of w.obstacles(0, w.length)) assert.ok(Math.abs(w.path(o.s) - o.x) > (o.clear ?? 5.4), `too close to ${o.kind} at ${o.s}`);
  });
  test(`${w.id}: the same place always comes out the same`, () => {
    assert.deepEqual(w.treasure(1000, 1200), w.treasure(900, 1300).filter(t => t.s >= 1000 && t.s < 1200));
    const whole = w.challenges(0, w.length).map(c => c.s), parts = []; for (let s = 0; s < w.length; s += 137) parts.push(...w.challenges(s, Math.min(w.length, s + 137)).map(c => c.s));
    assert.deepEqual(parts.sort((a, b) => a - b), whole.sort((a, b) => a - b));
  });
  test(`${w.id}: what it says fits: short lines, in order, inside the world`, () => {
    for (const b of w.beats) { assert.ok(b.at >= 0 && b.at <= w.metres); if (b.say) assert.ok(b.say.split(/\s+/).length <= 16, b.say); }
    for (const c of w.challenges(0, w.length)) { assert.ok(["strong", "even", "soft", "hold", "rest"].includes(c.type)); assert.ok(c.n >= 2 && c.n <= 14); assert.ok(c.call.length <= 24, c.call); if (c.say) assert.ok(c.say.split(/\s+/).length <= 20, c.say); }
    assert.ok(w.before.length && w.before[0][0] === 0); assert.ok(["mist", "white", "dark", "storm"].includes(w.after.crossing));
  });
}
test("what the voice says about a challenge comes before the call, except for a rest", () => {
  const w = { ...WORLDS[0], beats: [], length: 1e6, metres: 5e5, challenges: (a, b) => [{ s: 400, type: "strong", n: 5, say: "one" }, { s: 1000, type: "rest", n: 5, say: "two" }].filter(c => c.s >= a && c.s < b) }, s = new Story(w, 0), seen = [];
  s.addEventListener("line", e => seen.push(["line", e.detail.say])); s.addEventListener("ask", e => seen.push(["ask", e.detail.say, s.told === e.detail.s])); for (let m = 0; m < 600; m += .7) s.at(m, false);
  assert.deepEqual(seen, [["line", "one"], ["ask", "one", true], ["ask", "two", false]]);
});
test("every challenge is asked, also when the PM5's tenths of a metre land exactly on it", () => {
  for (const w of WORLDS) { const s = new Story(w, 0), asked = []; s.addEventListener("ask", e => asked.push(e.detail.s)); for (let i = 0; i <= w.metres * 10; i += 4) s.at(i / 10, false); assert.deepEqual(asked.sort((a, b) => a - b), w.challenges(0, w.length).map(c => c.s).sort((a, b) => a - b)); }
});
test("a story tells each line once, wherever the row starts and stops", () => {
  const w = WORLDS[0], heard = []; let at = 0;
  for (const stop of [300, 1010, 2500, w.metres]) { const s = new Story(w, at); s.addEventListener("beat", e => heard.push(e.detail)); for (; at < stop;) { at = Math.min(stop, at + 3.7); s.at(at, false); } }
  assert.deepEqual(heard, w.beats.filter(b => b.at > 0));
});

const real = new URL("../recordings/first-row.txt", import.meta.url);
test("a real first row plays through", { skip: !existsSync(real) }, () => {
  const erg = new Erg(), p = new Play(), graded = count(p, "graded");
  erg.addEventListener("drive", e => p.drive(e.detail.t)); erg.addEventListener("recovery", e => p.recovery(e.detail.t)); erg.addEventListener("stroke", e => p.stroke(e.detail));
  for (const l of readFileSync(real, "utf8").trim().split("\n")) { const [t, id, h] = l.split(" "); erg.feed(parseInt(id, 16), Uint8Array.from(h.match(/../g), x => parseInt(x, 16)), +t); }
  assert.equal(p.strokes, 14);
  console.log(`real row: ${p.clean} of ${p.strokes} clean, best streak ${p.best}, score ${p.score}: ${graded.map(g => (g.clean ? "clean" : g.even ? "rushed" : "uneven")).join(" ")}`);
});
test("a boost and a power-up wait while the player drinks", () => {
  const p = new Play(); row(p, 8); p.boost = 20; p.power = "magnet"; p.powerLeft = 20; p.drive(1000); p.recovery(1001); p.resting = 0;
  for (let i = 0; i < 600; i++) p.tick(.1);                    // a minute without a pull
  assert.ok(p.boost > 13 && p.boost < 15 && p.powerLeft > 13, `${p.boost} and ${p.powerLeft}`);
  p.drive(1062); for (let i = 0; i < 50; i++) p.tick(.1); assert.ok(p.boost < 10);
});
