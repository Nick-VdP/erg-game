import { test } from "node:test";
import assert from "node:assert/strict";
import { PLANS, Plan, chosen, expected, parts, suits, title } from "../src/game/plans.js";
import { FILL, FULL, Play } from "../src/game/play.js";
import { Story } from "../src/game/story.js";
import { defineWorld } from "../src/game/course.js";

const seen = (plan, type) => { const list = []; plan.addEventListener(type, e => list.push(e.detail)); return list; };
/** Row for some seconds at 4 m/s, a stroke every 2.5 s. */
function row(plan, seconds, { watts = 120, usual = 120, busy = false, clear = false, rowing = true } = {}) {
  plan.at ??= 0; plan.m ??= 0;
  for (let i = 0; i < seconds * 10; i++) { plan.at++; if (rowing) plan.m += .4; plan.tick(.1, { metres: plan.m, rowing, busy: typeof busy === "function" ? busy() : busy, clear }); if (rowing && plan.at % 25 === 0) plan.stroke(typeof watts === "function" ? watts(plan) : watts, usual); }
}

test("a choice that was kept badly is made whole again", () => {
  assert.equal(chosen(undefined).kind, "free"); assert.equal(chosen({ kind: "nonsense", size: 9 }).kind, "free");
  assert.equal(chosen({ kind: "time", size: 99 }).value, 45); assert.equal(chosen({ kind: "distance", size: -1 }).value, 2);
  for (const p of PLANS) for (let i = 0; i < Math.max(1, p.sizes.length); i++) assert.ok(title(chosen({ kind: p.kind, size: i })).length < 20);
});
test("a free row asks for nothing and ends nothing", () => {
  const p = new Plan({ kind: "free" }), goal = seen(p, "goal"), part = seen(p, "part");
  row(p, 100); assert.equal(p.view(), null); assert.equal(goal.length + part.length, 0); assert.ok(p.allows({ type: "strong" }));
});
test("a time counts only while there is rowing, is celebrated once, and rowing on is fine", () => {
  const p = new Plan({ kind: "time", size: 0 }), goal = seen(p, "goal");
  row(p, 300); row(p, 200, { rowing: false }); row(p, 290); assert.equal(goal.length, 0); assert.ok(p.view().left <= 11);
  row(p, 20); assert.equal(goal.length, 1); assert.equal(goal[0].call, "10 minutes, done"); assert.ok(goal[0].pay > 0);
  row(p, 200); assert.equal(goal.length, 1); assert.equal(p.view(), null);
});
test("a distance is reached by metres", () => {
  const p = new Plan({ kind: "distance", size: 0 }), goal = seen(p, "goal");
  row(p, 499); assert.equal(goal.length, 0); assert.equal(p.view().unit, "m"); row(p, 2); assert.equal(goal[0].call, "2 km, done");
});
test("every training plan starts and ends easily, and lasts as long as it says", () => {
  for (const kind of ["easy", "steady", "waves"]) for (const size of [0, 1, 2]) {
    const c = chosen({ kind, size }), all = parts(c); assert.equal(all[0].part, "warm"); assert.equal(all.at(-1).part, "cool");
    if (kind !== "waves") assert.equal(expected(c).seconds, c.value * 60); else assert.equal(all.filter(p => p.part === "hard").length, c.value);
  }
});
test("waves: each strong minute is announced, caught by pulls a little stronger than usual, and followed by an easy one", () => {
  const p = new Plan({ kind: "waves", size: 0 }), part = seen(p, "part"), soon = seen(p, "soon"), wave = seen(p, "wave"), goal = seen(p, "goal");
  row(p, 16 * 60, { watts: q => (q.part === "hard" ? 135 : q.part === "cool" ? 90 : 120) });
  assert.deepEqual(part.map(x => x.part), ["warm", "hard", "recover", "hard", "recover", "hard", "recover", "hard", "cool"]);
  assert.equal(soon.length, 4); assert.equal(wave.filter(w => w.caught).length, 4); assert.equal(p.caught, 4); assert.equal(goal.length, 1); assert.equal(p.allows({ type: "strong" }), false, "nothing hard after a cool-down"); assert.equal(p.allows({ type: "soft" }), true);
  const q = new Plan({ kind: "waves", size: 0 }), w2 = seen(q, "wave"); row(q, 16 * 60); assert.equal(w2.filter(w => w.caught).length, 0);
});
test("no wish asks for a challenge that tonight's plan would leave out", () => { assert.ok(suits("free", "strong") && suits("steady", "hold") && suits("easy", "even")); assert.ok(!suits("easy", "strong") && !suits("steady", "strong") && !suits("waves", "even")); });
test("a cool-down pays for easing off, up to a limit, and never for pulling on", () => {
  const p = new Plan({ kind: "easy", size: 0 }), eased = seen(p, "eased"); row(p, 15 * 60, { watts: q => (q.part === "cool" ? 80 : 120) }); assert.ok(eased.length > 10); assert.ok(p.eased <= 120);
  const q = new Plan({ kind: "easy", size: 0 }), no = seen(q, "eased"); row(q, 15 * 60); assert.equal(no.length, 0);
});
test("priorities: the plan leaves out challenges that ask for the opposite, but never the one that ends a world", () => {
  const strong = { type: "strong" }, soft = { type: "soft" }, p = new Plan({ kind: "waves", size: 0 });
  row(p, 10); assert.equal(p.allows(strong), false); assert.equal(p.allows(soft), true); assert.equal(p.allows(strong, true), true);
  row(p, 222); assert.equal(p.allows(soft), false, "the strong minute has been announced"); assert.equal(p.allows(soft, true), true);
  row(p, 14); assert.equal(p.part, "hard"); for (const type of ["strong", "even", "hold"]) assert.equal(p.allows({ type }), true); assert.equal(p.allows(soft), false); assert.equal(p.allows({ type: "rest" }, true), true);
});
test("priorities: while a challenge runs the plan changes nothing and calls nothing, then goes on", () => {
  const p = new Plan({ kind: "waves", size: 0 }), part = seen(p, "part"), soon = seen(p, "soon");
  row(p, 225); row(p, 60, { busy: true }); assert.equal(part.length, 1); assert.equal(soon.length, 0);
  row(p, 1); assert.equal(p.part, "hard"); assert.equal(part.length, 2);
  row(p, 59); assert.equal(p.part, "hard"); row(p, 2); assert.equal(p.part, "recover");      // the strong minute itself is not shortened
});
test("priorities: the plan's own small tasks come only where the world has nothing coming up", () => {
  const p = new Plan({ kind: "easy", size: 1 }), ask = seen(p, "ask"); row(p, 800, { clear: false }); assert.equal(ask.length, 0);
  row(p, 1, { clear: true }); assert.equal(ask.length, 1); assert.equal(ask[0].type, "soft");
});
test("in a whole world with a plan, the crossing challenge always starts, even over another one", () => {
  const w = defineWorld({ id: "test", name: "Test", metres: 3000, challenges: (a, b) => [{ s: 1000, type: "strong", n: 5, call: "x" }, { s: 5650, type: "even", n: 40, call: "long" }, { s: 5740, type: "strong", n: 10, call: "end" }].filter(c => c.s >= a && c.s < b) });
  const play = new Play(), plan = new Plan({ kind: "easy", size: 2 }), story = new Story(w, 0), asked = [], over = [];
  story.addEventListener("ask", e => { asked.push(e.detail.call); play.ask(e.detail); }); play.addEventListener("challengeOver", e => over.push(e.detail.call));
  for (let m = 0; m <= 3000; m += .4) { plan.tick(.1, { metres: m, rowing: true, busy: !!play.challenge, clear: false }); story.at(m, (c, ending) => !ending && (!!play.challenge || !plan.allows(c))); play.tick(.1); }
  assert.deepEqual(asked, ["long", "end"]); assert.deepEqual(over.slice(0, 1), ["long"]);
});
test("strong pulls in a strong minute count as clean and do not raise what is usual; an easy part lets the boost go with long recoveries", () => {
  const p = new Play(); let t = 0; const pull = (power, rest = 1.9) => { p.drive(t); t += .9; p.recovery(t); p.stroke({ power, driveTime: .9 }); t += rest; };
  for (let i = 0; i < 6; i++) pull(120); const usual = p.average; p.hard = true; for (let i = 0; i < 10; i++) pull(150); assert.equal(p.average, usual); assert.equal(p.clean, 16);
  const q = new Play(); let u = 0, boost = 0; q.gentle = true; q.addEventListener("boost", () => boost++); const soft = rest => { q.drive(u); u += .9; q.recovery(u); q.stroke({ power: 100, driveTime: .9 }); u += rest; };
  q.charge = FULL - 5 * FULL / FILL; for (let i = 0; i < 12; i++) soft(1.5); assert.ok(q.ready); assert.equal(boost, 0); for (let i = 0; i < 4; i++) soft(2.2); assert.equal(boost, 1);
});

test("when a world ends, a challenge well on its way counts and any other is over; nothing is carried into the next world", () => {
  for (const [got, type] of [[6, "challengeDone"], [2, "challengeOver"]]) { const p = new Play(), seen = []; for (const t of ["challengeDone", "challengeOver"]) p.addEventListener(t, () => seen.push(t)); p.ask({ type: "even", n: 10 }); p.challenge.got = got; p.finish(); p.finish(); assert.deepEqual(seen, [type]); assert.equal(p.challenge, null); }
});
