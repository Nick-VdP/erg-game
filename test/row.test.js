import { test } from "node:test";
import assert from "node:assert/strict";
import { SimErg } from "../src/sim.js";
import { Row } from "../src/game/row.js";

/** A row with nothing to see or hear around it, and a rower whose packets can be held back. */
function setup({ at = { world: 0, metres: 100 }, plan = { kind: "time", size: 0 }, wishes = [] } = {}) {
  const calls = [], asked = [], nothing = new Proxy({}, { get: () => () => {} }), stage = { quiet: false, crossing: null, nextBig: Infinity, rest() {}, drive() {}, recovery() {}, graded() {}, burst(...a) { calls.push("burst"); }, event(name, d) { if (name === "challenge") asked.push(d); }, cross(i, style, arrive) { this.crossing = { arrive }; } };
  const game = { stage, sound: nothing, words: { call(text) { calls.push(text); return true; }, clear() {}, busy: false }, voice: { queue: [], say() {} }, hud: { update(v) { this.v = v; } }, echo: null }, went = [];
  const row = new Row(game, { at, visit: !!at.visit, plan, wishes, arrived: w => went.push(w), ending: part => went.push(part), finished: () => went.push("end") }), link = { away: false };
  const sim = new SimErg({ watts: 150, rate: 22, onPacket: (...p) => { if (!link.away) row.feed(...p); } });
  /** drawn: is the page seen, so that there are pictures? */
  const run = (seconds, drawn = true) => { for (let i = 0; i < seconds * 10; i++) { sim.advance(.1); if (link.away) row.packet = -100; if (drawn) for (let k = 0; k < 6; k++) row.tick(i / 10, 1 / 60); } };
  return { row, sim, link, run, stage, went, calls, asked, get hud() { return game.hud.v; } };
}
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);

test("a plan counts rowing only: not standing still, and not a dead connection", () => {
  const { row, sim, link, run } = setup(); run(120); near(row.plan.left, 480, 2, "after two minutes");
  sim.watts = 0; run(120); near(row.plan.left, 480, 8, "after a rest of two minutes"); const left = row.plan.left;
  sim.watts = 150; run(60); near(row.plan.left, left - 60, 3, "rowing again"); const then = row.plan.left;
  link.away = true; sim.watts = 0; run(900); near(row.plan.left, then, 1, "the PM5 fell asleep"); assert.equal(row.erg.state.rowing, false); assert.equal(row.plan.done, false);
  link.away = false; sim.watts = 150; run(30); near(row.plan.left, then - 30, 4, "awake again");
});
test("what was rowed while the connection was away, or the page hidden, counts for the plan as well", () => {
  const a = setup(); a.run(60); a.link.away = true; a.run(40); a.link.away = false; a.run(20); near(a.row.plan.left, 480, 3, "40 seconds away"); near(a.row.record().metres, a.sim.distance, 2, "metres");
  const b = setup(); b.run(60); b.run(300, false); b.run(1); near(b.row.plan.left, 239, 3, "five minutes hidden"); const w = setup({ plan: { kind: "waves", size: 0 } }); w.run(60); w.run(400, false); w.run(1); near(w.row.plan.parts.slice(0, w.row.plan.i).reduce((n, p) => n + p.seconds, 0) + w.row.plan.t, 461, 3, "waves, hidden");
});
test("an hour of rowing keeps a record that stays small", () => { const { row, run } = setup({ plan: { kind: "free" } }); run(3600); const r = row.record(); near(r.seconds, 3600, 5, "seconds"); assert.ok(JSON.stringify(r).length < 5000); assert.ok(r.bests.half > 6000); });
test("a row over the end of a world, and one over the end of the journey", () => {
  const a = setup({ at: { world: 0, metres: 14800 }, plan: { kind: "free" } }); a.run(90); assert.ok(a.stage.crossing); assert.deepEqual(a.row.record().to, [0, 15000]); a.stage.crossing.arrive(); a.stage.crossing = null; a.run(30); assert.deepEqual(a.went, [1]); assert.equal(a.row.record().to[0], 1); near(a.row.record().to[1], a.sim.distance - a.row.offset, 1, "metres into the next");
  const z = setup({ at: { world: 7, metres: 14900 }, plan: { kind: "free" } }), home = (q, after) => { q.stage.homeward(); q.stage.crossing.arrive(); q.stage.crossing = null; q.run(after); };
  z.run(120); assert.deepEqual(z.went, []); assert.equal(z.row.record().over, undefined); z.stage.keep("tide"); home(z, 30); assert.deepEqual(z.went, ["tide", "home"]); assert.deepEqual(z.row.record().to, [7, 15000]); z.run(90); assert.deepEqual(z.went, ["tide", "home", "end"]);
  const r = z.row.record(); assert.deepEqual(r.to, [7, 15000]); assert.equal(r.over, 1); assert.ok(r.metres > 300);
});
test("the story comes home even if nobody up there carries it, and a row on the way home begins there", () => {
  const a = setup({ at: { world: 7, metres: 14900 }, plan: { kind: "free" } }); a.run(400); assert.ok(a.stage.crossing); a.stage.crossing.arrive(); assert.ok(a.row.home);
  const b = setup({ at: { world: 0, metres: -235, home: true, visit: false }, plan: { kind: "free" } }); b.run(20); assert.deepEqual(b.went, []); assert.deepEqual(b.row.record().from, [7, 15000]); b.run(90); assert.deepEqual(b.went, ["end"]);
});
test("from the last thing the story asks for until the row is ended nothing pops up any more; the next row at home may be playful again", () => {
  const wish = { id: "metres", n: 500, text: "Row 500 m", pay: 20 }, show = q => { for (let i = 0; i < 40; i++) { q.run(30); q.row.show(1e6 + i * 30); q.row.play.pass({ big: true, kind: i % 3, off: 0 }); } };
  for (const [visit, plan, begin] of [[false, { kind: "free" }, {}], [true, { kind: "waves", size: 0 }, {}], [false, { kind: "goal", size: 0 }, { metres: 15000, ending: "tide" }], [false, { kind: "easy", size: 0 }, { world: 0, metres: -235, home: true }]]) {
    const q = setup({ at: { world: 7, metres: 14800, visit, ...begin }, plan, wishes: [{ ...wish }] }), { row, stage, calls, asked } = q;
    if (begin.metres === undefined) { q.run(40); assert.equal(asked.at(-1).kind, "gap"); assert.equal(calls.at(-1), "Stop rowing"); row.show(1e5); assert.equal(q.hud.n, 0); assert.equal(q.hud.ask, ""); q.run(40); stage.keep("tide"); }
    calls.length = 0; const before = asked.length; if (!begin.home) { q.run(40); stage.homeward(); stage.crossing.arrive(); stage.crossing = null; } show(q);
    assert.ok(row.closed && row.still && row.home && row.place > 3000); assert.deepEqual(calls, []); assert.equal(asked.length, before); assert.equal(stage.plain, true); assert.equal(row.play.boost, 0);
  }
  const later = setup({ at: { world: 0, metres: 0, home: true, visit: true }, plan: { kind: "free" } }); assert.equal(later.stage.plain, false); show(later); assert.ok(later.calls.length > 3);
});
