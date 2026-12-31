// Every word that is spoken or called: short enough to be caught once, out of breath, and never two things at the same time.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SimErg } from "../src/sim.js";
import { Row } from "../src/game/row.js";
import { WORLDS } from "../src/game/worlds/index.js";
import HOME, { START, linesOf } from "../src/game/worlds/home.js";
import { TRUTH } from "../src/game/worlds/white.js";

const LENGTH = w => w.metres * 2, asks = w => w.challenges(0, LENGTH(w));
const spoken = [...WORLDS, HOME].flatMap(w => [...w.beats.map(b => b.say), ...asks(w).map(c => c.say), w.after.say, w.foundSay]).concat(TRUTH.map(t => t[1]), ...Array.from({ length: 12 }, (_, day) => linesOf(day).map(b => b.say))).filter(Boolean);

test("the voice: at most sixteen words, never loud, and always a whole sentence", () => { for (const s of spoken) assert.ok(s.split(/\s+/).length <= 16 && !/[!×…]/.test(s) && /[.?]$/.test(s), s); });
test("no line is told twice on the way, except the first one, which comes back", () => { const on = WORLDS.flatMap(w => [...w.beats.map(b => b.say), ...asks(w).map(c => c.say)]).filter(Boolean); assert.deepEqual(on.filter((s, i) => on.indexOf(s) !== i), []); });
test("a call says the same thing in the same words", () => {
  for (const w of WORLDS) for (const c of asks(w)) {
    assert.ok(c.call.length <= 24 && !/×/.test(c.call), c.call); const want = { even: /even strokes/, soft: /long glides/, hold: /equal pulls/, strong: /strong/, rest: /Rest|Stop|rest|run/ }[c.type]; assert.match(c.call, want); if (c.type !== "rest") assert.ok(c.call.includes(String(c.n)), c.call);
    // whoever hears "stop" before the call never gets there; so a rest has its line earlier, as a beat, and only the last one of all speaks for itself
    if (c.type === "rest" && c.kind !== "gap") assert.ok(!c.say, c.say);
  }
});
test("the menu: calm, and never a word about what is still to come", () => {
  for (const w of [...WORLDS, HOME]) for (const [, s] of w.before) assert.ok(s.split(/\s+/).length <= 24 && !/!/.test(s), s);
  const white = WORLDS.find(w => w.id === "white"), truth = white.beats.find(b => b.do === "truth").at; for (const [at, s] of white.before) if (/never lost|let her down/.test(s)) assert.ok(at > truth);
});
/** What the voice says while somebody rows so many metres of the river at night. */
function heard(at, visit, metres) {
  const said = [], nothing = new Proxy({}, { get: () => () => {} }), stage = { quiet: false, crossing: null, nextBig: Infinity, rest() {}, drive() {}, recovery() {}, graded() {}, burst() {}, event() {}, cross() {} };
  const row = new Row({ stage, sound: nothing, words: { call: () => true, clear() {}, busy: false }, voice: { queue: [], say(s) { if (s) said.push(s); } }, hud: { update() {} }, echo: null }, { at: { world: 0, metres: at, home: true }, visit, plan: { kind: "free" } });
  const sim = new SimErg({ watts: 150, rate: 22, onPacket: (...p) => row.feed(...p) }); for (let i = 0; row.erg.state.metres < metres && i < 9000; i++) { sim.advance(.1); row.tick(i / 10, .1); } return said;
}
test("the last words of the story stay the last that night, and on other nights there is now and then a line", () => {
  assert.deepEqual(heard(START, false, 500), ["I'll sit. You know the way.", "Let it run."]);
  const later = heard(0, true, 300); assert.equal(later.length, 1); assert.ok(HOME.beats.some(b => b.later && b.say === later[0])); assert.equal(new Set(Array.from({ length: 12 }, (_, day) => linesOf(day)[0].say)).size, 12);
});
