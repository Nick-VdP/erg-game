import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.document ??= { hidden: false }; globalThis.devicePixelRatio ??= 3;
const { Sharpness, due } = await import("../src/game/sharp.js");
/** Lets a phone draw for so many minutes. cost(i, minute): milliseconds one picture of sharpness i takes; the screen shows it at its next beat. Returns every change: [minute, sharpness]. */
function draw(s, minutes, cost, beat = 1000 / 120) {
  const seen = [[0, s.i]]; let ms = 0, n = 0;
  while (ms < minutes * 60000) { const c = cost(s.i, ms / 60000) * (1 + .12 * Math.sin(n++ * 1.7)), took = Math.max(1, Math.ceil(c / beat)) * beat; ms += took; s.took(took); if (seen.at(-1)[1] !== s.i) seen.push([Math.round(ms / 6000) / 10, s.i]); }
  return seen;
}
test("a phone that easily keeps up gets the sharpest picture, and keeps it", () => { const seen = draw(new Sharpness(), 60, i => 4 + i); assert.equal(seen.at(-1)[1], 5); assert.equal(seen.length, 3); });
test("a phone on the edge settles, and does not go back and forth", () => {
  const seen = draw(new Sharpness(), 60, i => 6 + i * 4.2); assert.ok(seen.length <= 11, `${seen.length} changes: ${JSON.stringify(seen)}`);
  assert.equal(seen.at(-1)[1], 2); assert.ok(seen.filter(([m]) => m > 10).length <= 4, JSON.stringify(seen));
});
test("a phone that gets hot goes down, and up again once it has cooled", () => {
  const s = new Sharpness(), hot = draw(s, 20, (i, m) => (6 + i * 2.4) * (m > 5 ? 1.7 : 1)); assert.ok(hot.some(([m, i]) => m < 5 && i === 4), JSON.stringify(hot)); assert.ok(s.i <= 2, JSON.stringify(hot));
  draw(s, 40, i => 6 + i * 2.4); assert.ok(s.i >= 4, `${s.i}`);
});
test("one stumble changes nothing", () => { const s = new Sharpness(); for (let i = 0; i < 90; i++) s.took(i % 6 ? 8.3 : 40); assert.equal(s.i, 3); for (let i = 0; i < 90; i++) s.took(8.3); assert.equal(s.i, 3); });
test("a phone held at thirty pictures a second to save its battery is not made to look blurred for it", () => {
  const seen = draw(new Sharpness(), 60, () => 30, 1000 / 30); let blurred = 0; for (let k = 0; k < seen.length; k++) if (seen[k][1] < 3) blurred += (seen[k + 1]?.[0] ?? 60) - seen[k][0]; assert.ok(blurred < 2, `${blurred} minutes: ${JSON.stringify(seen)}`);
});
test("a chosen sharpness stays", () => { const s = new Sharpness(); s.set(1); draw(s, 5, () => 60); assert.equal(s.i, 1); s.set("auto"); draw(s, 1, () => 4); assert.ok(s.i > 1); });
test("a fast screen draws every other picture, unless the player wants them all", () => {
  const drawn = (hz, full) => { let n = 0, last = 0; for (let i = 1; i <= hz; i++) if (due(i / hz - last, full)) { n++; last = i / hz; } return n; };
  assert.deepEqual([60, 90, 120, 144].map(hz => drawn(hz)), [60, 90, 60, 72]); assert.equal(drawn(120, true), 120);
});
