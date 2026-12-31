// What a new player is shown: once, one thing at a time, and never to somebody who knows it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SimErg } from "../src/sim.js";
import { HOW, Lessons } from "../src/game/lessons.js";
import { POWERS } from "../src/game/play.js";
import { advice, elsewhere } from "../src/game/rower.js";
import { Row } from "../src/game/row.js";

/** Rows through the real Row with nothing around it, and keeps what was said and shown. */
function rowed(seen, { minutes = 6, wobble = .15, plan = { kind: "free" }, metres = 0, answers = true } = {}) {
  let t = 1000, until = 0, weight = 0, row; const was = performance.now, calls = [], shown = [], lessons = new Lessons(() => seen);
  Object.defineProperty(performance, "now", { value: () => t * 1000, configurable: true });
  try {
    const words = { get busy() { return t < until; }, get idle() { return t - until; }, clear() {}, call(text, kind, seconds = 2.6, w = 1, sub = "") { if (!text || (w < weight && t < until)) return false; calls.push({ t: t - 1000, text, sub }); weight = w; until = t + Math.min(2.2, seconds); return true; } };
    const sound = new Proxy({}, { get: () => () => {} }), stage = { pos: {}, graded() {}, drive() {}, recovery() {}, rest() {}, burst() {}, event() {}, cross() {} };
    row = new Row({ stage, sound, voice: { queue: [], say() {} }, words, lessons, hud: { update(v) { shown.push({ t: t - 1000, ...v }); } }, echo: {} }, { at: { world: 0, metres }, plan }); row.show(t);
    const sim = new SimErg({ onPacket: (id, bytes, at) => row.feed(id, bytes, 1000 + at), watts: 90, rate: 23, wobble, seed: 5 });
    while (t < 1000 + minutes * 60) { t += .1; const p = row.play; sim.watts = 90 * (answers && (p.challenge?.type === "strong" || (p.ready && !p.glides)) ? 1.27 : 1); sim.rate = answers && p.ready && p.glides ? 18 : 23; sim.advance(.1); row.tick(t, .1); const s = row.place * 2; stage.s ??= s; for (const q of row.w.treasure(stage.s, s)) p.pass(q); stage.nextBig = row.w.treasure(s, s + 80).find(q => q.big)?.s - s || Infinity; stage.s = s; row.show(t); }
    return { calls, shown, row };
  } finally { Object.defineProperty(performance, "now", { value: was, configurable: true }); }
}
test("the first row: what a clean stroke is, then what it fills, crystals, a big one, the boost, and the first thing the world asks for; each with its meaning", () => {
  const seen = {}, { calls, shown } = rowed(seen), said = text => calls.find(c => c.text === text);
  assert.ok(shown[0].legend && !shown.at(-1).legend, "names of the numbers, only while nothing has happened yet"); assert.ok(shown.find(v => v.line?.n === 5).t < 6); assert.ok(said("Clean rowing").t < 45); assert.ok(shown.some(v => v.tip?.at === "boost"));
  assert.match(said("Crystals").sub, /steers itself/); assert.ok(shown.some(v => v.n === 3 && /Big crystal/.test(v.ask))); assert.match(calls.find(c => /glides!/.test(c.text)).sub, /start the boost/); assert.match(said("Swell!").sub, /×2/); assert.ok(shown.some(v => v.line && !v.line.n && v.waits === "long glides"), "the same line shows how long a long glide is"); assert.equal(calls.find(c => /strong pulls/.test(c.text)).sub, HOW.strong);
  // one thing at a time
  const told = calls.filter(c => c.sub).map(c => c.t); for (let i = 1; i < told.length; i++) assert.ok(told[i] - told[i - 1] > 2.2, `${told[i]}`);
});
test("after a few rows nothing is explained any more", () => {
  const seen = {}; for (let i = 0; i < 6; i++) rowed(seen, { metres: i * 1100 }); const { calls, shown } = rowed(seen, { metres: 7000 });
  assert.deepEqual(calls.filter(c => c.sub && !/Wish/.test(c.text)).map(c => c.text), []); assert.ok(!shown.some(v => v.line || v.legend || v.tip)); assert.ok(shown.some(v => v.waits), "what the boost waits for is always shown");
});
test("whoever never gets the hang of it is left alone: after 24 strokes in this row, and after three rows for good", () => {
  const seen = {}; for (let row = 0; row < 3; row++) { const l = new Lessons(() => seen); assert.ok(l.beat); for (let i = 0; i < 23; i++) assert.equal(l.graded({ clean: false, patient: i % 2 > 0 }), null); assert.equal(l.line({ pulling: false, since: 1, drive: .9, long: 0 }).text, "Slower forward"); assert.equal(l.graded({ clean: false, patient: true }), "left"); assert.ok(!l.beat); }
  assert.ok(!new Lessons(() => seen).beat);
});
test("the line: pull, slowly forward, and from the mark on the next pull is a clean one", () => {
  const l = new Lessons(), at = (pulling, since, long = 0) => l.line({ pulling, since, drive: 1, long }); assert.equal(at(true, .5).word, "Pull"); assert.equal(at(false, .5).word, "Slowly forward"); assert.ok(at(false, 1.5).share < at(false, 1.5).mark, "not a moment too early"); assert.equal(at(false, 1.7).part, "now"); assert.equal(at(false, 9).share, 1);
  for (const o of [[true, 0], [true, 2], [false, 0]]) { const v = at(...o); assert.ok(v.share >= 0 && v.share <= v.mark && v.pull < v.mark && v.mark < 1); }
});
test("the display gets everything it draws: what the row is for tonight as well, and the boost only where there is one", () => {
  const { shown } = rowed({}, { minutes: 3, plan: { kind: "time", size: 0 } }), v = shown.at(-1); assert.equal(v.plan.unit, "s"); assert.ok(Math.abs(v.plan.left - 420) < 4, `${v.plan.left}`); assert.equal(rowed({}, { minutes: 1 }).shown.at(-1).plan, null);
  for (const k of ["pace", "watts", "rate", "heart", "charge", "ready", "boosting", "score", "multiplier", "goal", "left", "progress", "echo", "waits", "big", "boosts", "power", "powerLeft", "got", "n", "ask", "plan", "line", "tip", "legend"]) assert.ok(k in v, k); assert.equal(v.boosts, true);
});
test("words that explain are few, plain and never loud", () => { for (const s of [...Object.values(HOW), ...POWERS.map(p => p.says)]) assert.ok(s.split(" ").length <= 6 && !/[!.]/.test(s), s); });
test("whatever goes wrong with the connection, the answer is something to do", () => {
  const said = [["NotFoundError", "Bluetooth adapter not available."], ["NotFoundError", "User denied the browser permission to scan for Bluetooth devices."], ["NotFoundError", "User cancelled the requestDevice() chooser."], ["NotFoundError", "No Services matching UUID ce060030 found in Device."], ["SecurityError", "Access to the feature \"bluetooth\" is disallowed by permissions policy."], ["NetworkError", "Connection attempt failed."]].map(([name, message]) => advice({ name, message }));
  assert.equal(new Set(said).size, 6); for (const s of [...said, advice({ name: "NetworkError" }, 2)]) assert.ok(/[Tt]urn on|[Aa]llow|[Cc]hoose|[Pp]ick|[Oo]pen|[Cc]onnect/.test(s) && s.split(" ").length <= 22 && !/Error|GATT|UUID|User/.test(s), s);
  // a PM5 that fell asleep or went out of reach meanwhile is still a PM5; and a phone without Bluetooth is no PM5 that hides
  for (const [name, message] of [["NotFoundError", "User selected a device that doesn't exist anymore."], ["NetworkError", "Bluetooth Device is no longer in range."], ["NetworkError", "Connection Error: Connection attempt failed."]]) assert.match(advice({ name, message }), /did not answer/, message);
  assert.match(advice({ name: "NotFoundError", message: "Bluetooth Low Energy not available." }), /Turn on/); assert.match(advice({ name: "NetworkError", message: "Bluetooth permission has been blocked." }), /blocked/);
  const at = { host: "a.test", pathname: "/g/" }, phone = elsewhere("Mozilla/5.0 (Android 15; Mobile; rv:133.0) Firefox/133.0", 5, at); assert.match(phone.link, /^intent:\/\/a\.test\/g\/#Intent;scheme=https;package=com\.android\.chrome;end$/); assert.equal(elsewhere("(iPhone; CPU iPhone OS 18_1)", 5, at).link, null); assert.match(elsewhere("(Macintosh; Intel Mac OS X)", 5, at).says, /iPad/); assert.match(elsewhere("(X11; Linux) Firefox", 0, at).says, /Edge/);
});
