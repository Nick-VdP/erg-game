// Whole rows by people of different skill, through the real Row with a pretend stage: is it fair, is it good sport, and
// does it leave the big moments alone?
import { test } from "node:test";
import assert from "node:assert/strict";
import { SimErg } from "../src/sim.js";
import { Row, starsFor } from "../src/game/row.js";
import { WORLDS } from "../src/game/worlds/index.js";
import { APART } from "../src/game/play.js";
import { FRESH, settle } from "../src/game/journey.js";
import { FINDS, FIND_AFTER, find, foundIn, thing } from "../src/game/finds.js";
import { NIGHTS, nightOf } from "../src/game/nights.js";
import { CHAPTERS } from "../src/game/tale/index.js";
import { Voice, pieces } from "../src/game/voice.js";

/** Rows for some minutes from a place. wobble: how uneven, answers: does this player do what is asked? */
function rowed({ world = 0, metres = 0, minutes = 20, wobble = .2, watts = 70, rate = 23, answers = true, plan = { kind: "free" }, night = {}, quiet = () => false, stars = {} } = {}) {
  let t = 1000, until = 0, weight = 0, row, was2 = ""; const was = performance.now, log = [], note = (kind, text, w) => log.push({ t: t - 1000, kind, text, w, still: row?.still ?? false, world: row?.world ?? world });
  Object.defineProperty(performance, "now", { value: () => t * 1000, configurable: true });
  try {
    const words = { get busy() { return t < until; }, get idle() { return t - until; }, clear() {}, call(text, kind, seconds = 2.6, w = 1) { if (!text?.trim() || (w < weight && t < until)) return false; note("call", text, w); weight = w; until = t + Math.min(2.2, seconds); return true; } };
    const voice = new Voice(), sound = new Proxy({}, { get: () => () => {} }); voice.show = text => note("line", text);
    const stage = { pos: {}, graded() {}, drive() {}, recovery() {}, rest() {}, burst() {}, event() {}, cross(next, style, done) { this.crossing = { t: 0, done }; } };
    row = new Row({ stage, sound, voice, words, hud: { update(v) { const a = v.ask, boost = a && !a.done && !row.play.challenge && !row.teaching ? a.type : ""; if (boost !== was2) { was2 = boost; if (boost) note("boost", boost); } } }, echo: {} }, { at: { world, metres }, plan, night, stars });
    const sim = new SimErg({ onPacket: (id, bytes, at) => row.feed(id, bytes, 1000 + at), watts, rate, wobble, seed: 5 }), asked = [];
    row.play.addEventListener("challenge", e => asked.push({ t: t - 1000, ...e.detail }));
    while (t < 1000 + minutes * 60 && !row.over) {
      t += .1; const p = row.play; sim.watts = p.challenge?.type === "rest" && answers ? 0 : watts * (answers && (p.challenge?.type === "strong" || (p.ready && !p.glides)) ? 1.27 : 1); sim.rate = rate * (answers && (p.challenge?.type === "soft" || (p.ready && p.glides)) ? .8 : 1);
      sim.advance(.1); stage.quiet = quiet(row); voice.tick(t); row.tick(t, .1);
      if (stage.crossing && (stage.crossing.t += .1) > 2.4) { stage.crossing.done(); stage.crossing = null; }
      if (!stage.crossing) { const s = row.place * 2; stage.s ??= s; if (s < stage.s) stage.s = s; for (const q of row.w.treasure(stage.s, s)) p.pass(q); stage.nextBig = row.w.treasure(s, s + 80).find(q => q.big)?.s - s || Infinity; stage.s = s; row.show(t); }
    }
    return { row, log, asked, play: row.play, kept: row.record(1.7e12) };
  } finally { Object.defineProperty(performance, "now", { value: was, configurable: true }); }
}

test("an uneven beginner gets about three clean strokes in four, a more even rower more, and nobody has to try hard", () => {
  const share = wobble => { const { play } = rowed({ wobble }); return play.clean / play.strokes; }, beginner = share(.24), better = share(.15), even = share(.05);
  assert.ok(beginner > .6 && beginner < .85, `${beginner}`); assert.ok(better > beginner + .05, `${better}`); assert.ok(even > .95, `${even}`);
  const { kept, play } = rowed({ answers: false, watts: 60 }); assert.ok(play.let >= 3, "boosts come without a strong pull"); assert.ok(kept.stars.length >= 2 && kept.stars.reduce((a, s) => a + s[2], 0) >= 3 && kept.crystals > 300);
});
test("strong pulls are never asked for twice within two minutes, except where the world is about them", () => {
  for (const [world, from] of [[0, 0], [0, 4800], [0, 9000], [2, 0], [2, 7600], [3, 0], [3, 9000]]) {
    const { log, asked } = rowed({ world, metres: from, watts: 120 }), hard = [...asked.filter(c => c.type === "strong").map(c => c.t), ...log.filter(e => e.kind === "boost" && e.text === "strong").map(e => e.t)].sort((a, b) => a - b);
    // the same boost may be called again after a challenge has come between
    const calls = hard.filter((t, i) => !i || t - hard[i - 1] > 60); assert.ok(calls.length > 1); for (let i = 1; i < calls.length; i++) assert.ok(calls[i] - calls[i - 1] > APART - 15, `${WORLDS[world].id} ${from}: ${calls[i] - calls[i - 1]}`);
  }
});
test("nobody is asked for strong pulls in an easy or a steady row, nor while cold", () => {
  for (const kind of ["easy", "steady"]) { const { log, asked } = rowed({ metres: 400, minutes: 24, plan: { kind, size: 1 } }); assert.equal(asked.filter(c => c.type === "strong").length, 0); assert.equal(log.filter(e => e.kind === "boost" && e.text === "strong").length, 0); assert.ok(asked.length > 2); }
  const { log, asked } = rowed({ world: 3, metres: 5950, minutes: 4 }); assert.equal(asked.filter(c => c.type === "strong" && c.t < 60).length, 0); assert.equal(log.filter(e => e.kind === "boost" && e.text === "strong" && e.t < 180).length, 0);
});
test("in a long silence the game thinks of something small itself, and never of strong pulls", () => {
  const { asked } = rowed({ world: 2, metres: 11250, minutes: 9 }), own = asked.filter(c => c.kind === "spare"); assert.ok(own.length >= 1); assert.ok(own.every(c => c.type !== "strong"));
});
test("big moments are left alone: no praise and no news in the last stretch of a world, on the way to the next, or where it is kept quiet; and what was told in a world is not told in the next", () => {
  for (const [world, metres] of [[0, 14000], [1, 14000], [4, 14000]]) {
    const { log, row } = rowed({ world, metres, minutes: 12, watts: 110 }); assert.equal(row.world, world + 1);
    const light = log.filter(e => (e.kind === "call" && e.still && e.w < 2 || e.kind === "boost" && e.still)); assert.deepEqual(light.map(e => e.text), []);
    const old = new Set(CHAPTERS[world].passages.flatMap(p => pieces(p.text))); assert.deepEqual(log.filter(e => e.kind === "line" && e.world > world && old.has(e.text)).map(e => e.text), []);
  }
  const { log } = rowed({ quiet: () => true, minutes: 8 }); assert.deepEqual(log.filter(e => (e.kind === "call" && !/ Light$/.test(e.text)) || e.kind === "boost").map(e => e.text), [], "only the name of a landmark");
});

test("three stars for the way to a landmark: getting there, something done, and clean rowing; never for strength", () => {
  assert.equal(starsFor({ strokes: 0, clean: 0, won: 0, run: 0 }), 1); assert.equal(starsFor({ strokes: 100, clean: 80, won: 0, run: 8 }), 2); assert.equal(starsFor({ strokes: 100, clean: 60, won: 1, run: 8 }), 2); assert.equal(starsFor({ strokes: 100, clean: 90, won: 0, run: 20 }), 3);
  const { kept } = rowed({ minutes: 14 }), j = FRESH(), lengths = WORLDS.map(w => w.metres); settle(j, kept, lengths); assert.equal(Object.keys(j.stars).length, 2); assert.ok(j.stars["0:1"] >= 1);
  assert.equal(j.stretch.i, 2); assert.ok(j.stretch.strokes > 5, "the way to the next landmark goes on in the next row");
  settle(j, { ...kept, stars: [[0, 1, 1], [0, 2, 3]] }, lengths); assert.equal(j.stars["0:1"], Math.max(1, kept.stars[0][2])); assert.equal(j.stars["0:2"], 3);
});
test("every real row brings one thing from the world it was in, none twice, and there is more than one journey brings", () => {
  assert.deepEqual(Object.keys(FINDS), WORLDS.map(w => w.id)); const names = Object.values(FINDS).flat().map(t => t[2]); assert.equal(new Set(names).size, 64);
  for (const w of Object.keys(FINDS)) for (let i = 0; i < 8; i++) { const t = thing(`${w}:${i}`); assert.ok(t.name.length <= 28 && t.about.split(" ").length <= 16 && !/!/.test(t.about), t.name); } assert.equal(thing("nowhere:3"), null);
  const j = FRESH(), r = { at: 5, metres: 3000, from: [0, 0], to: [0, 3000] }; assert.deepEqual(find(j, { ...r, metres: FIND_AFTER - 1 }), []);
  for (let i = 0; i < 8; i++) assert.equal(find(j, r).length, 1); assert.deepEqual(find(j, r), []); assert.equal(foundIn(j.found, "river").length, 8);
  assert.deepEqual(find(j, { ...r, from: [1, 14000], to: [2, 100] }, 2), ["stair:0", "stair:1"]); assert.deepEqual(find(j, { ...r, from: [1, 14000], to: [2, 1500] }), ["wood:0"]);
});
test("every night has something, never the same twice running, and all of it comes round within two weeks", () => {
  const at = new Date(2026, 0, 5, 19).getTime(), seen = Array.from({ length: 800 }, (_, i) => nightOf(at, i).id), last = {}; seen.forEach((id, i) => { assert.ok(id !== seen[i - 1]); if (id in last) assert.ok(i - last[id] <= 13); last[id] = i; }); assert.equal(Object.keys(last).length, NIGHTS.length);
  assert.equal(nightOf(at).id, nightOf(new Date(2026, 0, 5, 6).getTime()).id); assert.equal(nightOf(at, 1).id, nightOf(new Date(2026, 0, 6, 23, 59).getTime()).id);
  const plain = rowed({ minutes: 12 }), glitter = rowed({ minutes: 12, night: NIGHTS.find(n => n.id === "glitter") }), tide = rowed({ minutes: 12, night: NIGHTS.find(n => n.id === "tide") }); assert.equal(glitter.kept.bonus - plain.kept.bonus, glitter.kept.crystals); assert.ok(tide.play.let > plain.play.let); assert.equal(glitter.kept.night, "glitter");
});
