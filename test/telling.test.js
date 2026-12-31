// Whole stretches of the way through the real Row, Voice and Lessons, with a pretend stage: is there silence around the
// story, does only one thing at a time ask for attention, and is every passage told?
import { test } from "node:test";
import assert from "node:assert/strict";
import { SimErg } from "../src/sim.js";
import { Lessons } from "../src/game/lessons.js";
import { Row } from "../src/game/row.js";
import { CHAPTERS } from "../src/game/tale/index.js";
import { Voice } from "../src/game/voice.js";
import { ahead, wishesFor } from "../src/game/wishes.js";
import { WORLDS } from "../src/game/worlds/index.js";

/** Rows metres from a place and keeps whatever is told, shown and asked, with the second it came. new: a player who has never rowed before. */
function told({ world = 0, from = 0, metres = 1500, watts = 62, fresh = true, wobble = .1, plan } = {}) {
  let t = 1000, until = 0, row, was = {}; const real = performance.now, log = [], over = [], note = (kind, text) => log.push({ t: t - 1000, m: row?.place ?? from, kind, text }), seen = {};
  if (!fresh) for (const id of ["clean", "start", "big", "boost", "strong", "soft", "even", "hold", "magnet", "calm", "glide"]) seen[`learnt:${id}`] = 9;
  Object.defineProperty(performance, "now", { value: () => t * 1000, configurable: true });
  try {
    const nothing = new Proxy({}, { get: () => () => {} }), w = WORLDS[world], voice = new Voice(null); voice.begun = p => note("begins", p.id); voice.ended = p => note("ends", p.id); voice.free = p => p.cue || (!row.phase?.pulling && t >= until && !row.play.challenge);
    const words = { clear() { until = Math.min(until, t); }, get busy() { return t < until; }, get shown() { return t < until; }, call(text, kind, seconds = 2.6) { note("call", text); if (voice.now) over.push(`${Math.round(row.place)} m: "${text}" while ${voice.now.passage.id} is told`); until = t + seconds; return true; } };
    const hud = { update(v) { const now = { ask: v.ask && !v.ask.done ? `${v.ask.text ?? v.ask.type} ${v.ask.n}` : "", lesson: v.line?.text ?? "", tip: v.tip?.text ?? "" }; for (const k in now) { if (now[k] !== was[k] && now[k]) note(k, now[k]); if (now[k] && voice.now && !voice.now.passage.cue) over.push(`${Math.round(row.place)} m: ${k} "${now[k]}" while ${voice.now.passage.id} is told`); } if (now.ask && t < until) over.push(`${Math.round(row.place)} m: the note ${now.ask} on what was said before`); if ([now.ask, now.lesson, now.tip].filter(Boolean).length > 1) over.push(`two things at once: ${now.ask} | ${now.lesson} | ${now.tip}`); was = now; } };
    const stage = { pos: {}, quiet: false, hush: false, graded() {}, drive() {}, recovery() {}, rest() {}, burst() {}, event() {}, cross() { this.crossing = {}; } }, taken = new Set();
    row = new Row({ stage, sound: nothing, voice, words, hud, echo: {}, lessons: new Lessons(() => seen) }, { at: { world, metres: from }, plan, wishes: wishesFor([], ahead(w, from, metres, 2)) });
    const sim = new SimErg({ watts, rate: 21, wobble, seed: 5, onPacket: (id, bytes, at) => row.feed(id, bytes, 1000 + at) });
    while (row.erg.state.metres < metres && !stage.crossing && t < 1000 + 9000) { t += .1; const c = row.play.challenge; sim.watts = c?.type === "rest" ? 0 : c?.type === "strong" ? watts * 1.35 : watts; sim.advance(.1); voice.tick(t); row.tick(t, .1); const s = row.place * 2, near = w.treasure(Math.max(0, s - 4), s + 200).filter(q => !taken.has(q.id)); stage.nextBig = near.find(q => q.big)?.s - s || Infinity; for (const q of near) if (q.s - s < 3.2) { taken.add(q.id); row.play.pass(q); } row.show(t); }
    return { log, over, minutes: (t - 1000) / 60 };
  } finally { Object.defineProperty(performance, "now", { value: real, configurable: true }); }
}
const passing = log => log.filter(e => ["call", "ask", "lesson", "tip"].includes(e.kind));

test("while the story is told nothing else is said, asked or explained, in the whole of the first world and in stretches of all the others", () => {
  for (const o of [{ metres: 14950 }, { metres: 14950, fresh: false, watts: 95 }, ...[1, 2, 3, 4, 5, 6, 7].flatMap(world => [{ world, metres: 4000 }, { world, from: 9000, metres: 4500, fresh: false }])]) { const { over } = told(o); assert.deepEqual([...new Set(over)].slice(0, 5), [], `world ${o.world ?? 0} from ${o.from ?? 0}`); }
});
test("a stamp or a name makes room at once when a task begins", () => {
  for (const what of ["shown", "named"]) {
    const nothing = new Proxy({}, { get: () => () => {} }), words = { shown: false, named: false, clear() { this.shown = this.named = false; } }; words[what] = true;
    const row = new Row({ stage: nothing, sound: nothing, voice: new Voice(null), words, hud: nothing, echo: {}, lessons: new Lessons(() => ({})) }, { at: { world: 0, metres: 3000 } }); assert.ok(words[what]); row.play.ask({ type: "soft", n: 3, seconds: 60 }); assert.ok(!words[what], what);
  }
});
test("the last 330 metres of a world belong to what is seen there: no name, no stamp, no advice", () => {
  for (let world = 0; world < 7; world++) for (const fresh of [true, false]) { const { log } = told({ world, from: 14300, metres: 720, watts: 90, fresh, wobble: 0 }); assert.deepEqual(log.filter(e => e.m > 14670 && ["call", "tip", "lesson"].includes(e.kind)).map(e => `${Math.round(e.m)} m: ${e.text}`), [], `world ${world}`); }
});
test("the small tasks of a plan wait for the story too, and they do come", () => {
  for (const [kind, world, from] of [["easy", 1, 0], ["easy", 2, 3000], ["steady", 0, 3000], ["steady", 5, 1000]]) { const { over, log } = told({ world, from, metres: 6500, watts: 120, fresh: false, plan: { kind, size: 2 } }); assert.deepEqual([...new Set(over)].slice(0, 3), [], `${kind}, world ${world}`); assert.ok(log.some(e => e.kind === "ask" && e.text === (kind === "easy" ? "soft 6" : "hold 8")), `${kind}, world ${world}`); }
});
test("the first kilometres of a new player: at most three things a minute besides the story, and the first two passages before anything else", () => {
  const { log, minutes } = told({ metres: 1500 }), n = passing(log).length; assert.ok(n / minutes <= 3, `${(n / minutes).toFixed(1)} a minute`);
  const second = log.findIndex(e => e.kind === "ends" && e.text === "river-02"); assert.ok(second > 0); assert.deepEqual(passing(log.slice(0, second)), []); assert.ok(log[second].m < 170, `${log[second].m} m`);
});
test("after a passage there are a few seconds of silence, and before one as well", () => {
  const { log } = told({ metres: 14950 }); for (const [i, e] of log.entries()) if (e.kind === "ends") { const next = passing(log.slice(i + 1))[0]; if (next) assert.ok(next.t - e.t >= 3, `${e.text}, then "${next.text}" after ${(next.t - e.t).toFixed(1)} s`); }
});
test("every passage of every world is told once, by a slow rower and by a fast one", () => {
  for (const watts of [55, 190]) CHAPTERS.forEach((c, world) => { const { log } = told({ world, metres: 15010, watts, fresh: false }), begun = log.filter(e => e.kind === "begins").map(e => e.text); assert.deepEqual(begun, c.passages.filter(p => !p.cue).map(p => p.id), `${WORLDS[world].id}, ${watts} W`); });
});
test("a task that would have come in the middle of a passage comes after it, if it is still near", () => {
  const { log } = told({ world: 2, metres: 200 }), end = log.find(e => e.kind === "ends" && e.text === "wood-01"), ask = log.find(e => e.kind === "ask" && /^even/.test(e.text)); assert.ok(ask.t > end.t, "the first task of the wood waits");
});
