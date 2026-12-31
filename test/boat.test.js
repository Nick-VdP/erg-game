// The boat, the jointed rower and the echo, without a page: that nothing of them is ever broken, out of place or drawn too early.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Group } from "../lib/three.module.min.js";
import { geometry } from "../src/game/render.js";
import { makeBoat } from "../src/game/boat.js";
import { Echo } from "../src/game/echo.js";
import { KINDS } from "../src/game/looks.js";

const box = g => { const a = g.attributes.position.array, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < a.length; i++) { assert.ok(Number.isFinite(a[i])); lo[i % 3] = Math.min(lo[i % 3], a[i]); hi[i % 3] = Math.max(hi[i % 3], a[i]); } return [lo, hi]; };
test("the rower stays whole and in the boat at every moment of the stroke, in every dress", () => {
  const looks = [{}, ...KINDS.flatMap(k => k.items.map(x => x.wear))], boat = makeBoat(null, geometry);
  for (const look of looks) { boat.dress(look); for (let u = 0; u < 2; u += look === looks[0] ? .02 : .5) { boat.set(u, Math.sin(u * 3) * .3); const [lo, hi] = box(boat.parts.crew.geometry); assert.ok(lo[0] > -1.1 && hi[0] < 1.1 && lo[1] > -.05 && hi[1] < 1.5 && lo[2] > -4.2 && hi[2] < 1.6, `${JSON.stringify(look)} ${u} ${lo} ${hi}`); } }
});
test("the echo comes after the water and the sky: drawn before them it would leave a black hole in both", () => {
  const fx = new Group(); fx.renderOrder = 2; const echo = new Echo({ R: { fx, BEND: "", raw: () => ({ uniforms: {} }) } }), orders = [];
  echo.boat.group.traverse(o => { if (o.isGroup) orders.push(o.renderOrder); }); assert.deepEqual(orders, [2]);
});
