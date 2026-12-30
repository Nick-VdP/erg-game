// World 7. The Storm: open air. She is strong now and carries you; the less you pull, the higher she takes you.
// Clouds are the ground, the walls and the houses here. Their shapes are in storm-models.js, their light in actors/storm.js.
import { clamp, h2, lerp, mix3, noise, norm, seed, smooth } from "../maths.js";
import { CHUNK, MARK_EVERY, UNITS_PER_METRE, defineWorld } from "../course.js";
import * as T from "./storm-models.js";
const U = UNITS_PER_METRE;

// ---- the way through, in rowed metres
const PLAN = [
  [0, "sea"], [930, "gates"], [1490, "keepers"], [2060, "sea"], [2660, "rain"], [3290, "gates"], [3870, "lost"], [4440, "sea"], [5060, "rain"], [5760, "wall"], [6400, "keepers"], [6990, "gates"], [7590, "rain"],
  [8160, "wall"], [8720, "hollow"], [9290, "wall"], [9925, "eye"], [10890, "wall"], [11480, "lost"], [12060, "gates"], [12660, "top"],
].map(([m, kind]) => ({ s: m * U, kind })), BLEND = 90;
export const KINDS = ["sea", "gates", "keepers", "rain", "lost", "wall", "hollow", "eye", "top"], END = 15000 * U, EYE = [9925 * U, 10890 * U];
/** How much of each kind of place there is at s, adding up to 1. */
export function look(s) {
  const l = {}; for (const k of KINDS) l[k] = 0; let i = PLAN.length - 1; while (i > 0 && PLAN[i].s > s + BLEND / 2) i--;
  const t = i ? smooth(PLAN[i].s - BLEND / 2, PLAN[i].s + BLEND / 2, s) : 1; l[PLAN[i].kind] += t; if (i) l[PLAN[i - 1].kind] += 1 - t; return l;
}
export const kindAt = s => { let k = PLAN[0].kind; for (const p of PLAN) if (p.s <= s) k = p.kind; return k; };
const blend = (table, s) => { const l = look(s); let v = 0; for (const k of KINDS) if (l[k]) v += l[k] * table[k]; return v; };

// ---- the course. OVER: how high you fly above the clouds. WIDE: how far off the walls stand. WHOLE: how much of the sea of clouds is there; through the rest you see the dark sea
const OVER = { sea: 17, gates: 25, keepers: 21, rain: 30, lost: 27, wall: 21, hollow: 30, eye: 40, top: 11 }, WIDE = { sea: 60, gates: 19, keepers: 60, rain: 70, lost: 64, wall: 17, hollow: 74, eye: 130, top: 90 }, WHOLE = { sea: 1, gates: .96, keepers: .9, rain: .28, lost: .72, wall: .9, hollow: .86, eye: .9, top: 1 }, HILLS = { sea: 1, gates: .9, keepers: .9, rain: .8, lost: .8, wall: 1.1, hollow: 1.1, eye: .8, top: .22 };
const winding = s => { const l = look(s); return .35 + .75 * (l.gates + l.wall); };
const centre = s => 46 * Math.sin(s / 330 + .6) + 24 * Math.sin(s / 171 + 2.2) + 11 * winding(s) * Math.sin(s / 62 + .7);
const halfWidth = s => blend(WIDE, s) + 3 * (noise(s / 60, 5) - .5);
export const BREACH = 250 * U;           // where you come up through the sea of clouds
const height = s => s * .009 + 5 * Math.sin(s / 260 + 1) - 5 * Math.sin(1) - 44 * (1 - smooth(70, BREACH + 60, s));
export const floorAt = s => (s < 2000 ? s * .009 : height(s)) - blend(OVER, s);
const gap = (x, s) => { const d = Math.hypot((x - centre(s)) / 30, (s - 300) / 190); return smooth(1.25, .85, d + .28 * (noise(x / 13, s / 13) - .5)); };      // the hole you rise through

const tear = (x, s) => { const whole = blend(WHOLE, s); let v = whole > .99 ? 1 : (noise(x / 74 + 9, s / 74) * .62 + noise(x / 27, s / 27 + 5) * .38 - (1 - whole) * .86) * 9; if (s < 700) v = Math.min(v, (1 - gap(x, s)) * 9 - .2); return v; };
/** The sea of clouds: [height, crease, how high in the cloud, and how whole it is]. Its heads are balls, see carpet(). */
function sea(x, s) {
  const u = Math.abs(x - centre(s)), k = blend(HILLS, s), far = smooth(26, 190, u), torn = tear(x, s), a = T.heap(x / 29 + 3, s / 29), big = noise(x / 90 + 30, s / 90);
  return [floorAt(s) + k * ((a - .5) * 8 * (1 + far) + (big - .5) * 14 * far) - 3 * k - 3 * (1 - clamp(torn)), clamp(.45 + .5 * a + (1 - k) * .3), clamp(.18 + .35 * a + .2 * big + (1 - k) * .4), torn];
}
export const seaAt = (x, s) => sea(x, s)[0];
/** The heads of the sea of clouds, small near the way and piled up further out. */
function carpet(B, s0) {
  const G = 14, list = [], c0 = centre(s0 + CHUNK / 2), f0 = floorAt(s0 + CHUNK / 2);
  for (let j = Math.ceil(s0 / G); j * G < s0 + CHUNK; j++) for (let i = Math.floor((c0 - 165) / G); i * G < c0 + 165; i++) {
    const r = k => h2(i * 1.73 + k * 7.1, j * 2.31 + k), s = (j + .7 * r(1)) * G, x = (i + .8 * r(2)) * G, u = Math.abs(x - centre(s)), hills = blend(HILLS, s), torn = tear(x, s); if (torn < .1 || r(3) > .55 + hills * .5) continue;
    const far = smooth(20, 150, u), q = G * lerp(.42, .92, r(4) ** 1.2) * lerp(.8, 1.35, far) * (torn < 1 ? .7 : 1), y = floorAt(s) + hills * (lerp(-4, 3, r(5)) + far * 13 * noise(x / 60, s / 60)) - q * .2; list.push([x, y, -(s - s0), q, lerp(.35, .86, Math.min(1, hills)), u < 74 ? 2 : 1]);
    if (u < 74 && hills > .5) for (let n = 0; n < 2; n++) if (r(6 + n) < .6) { const a = 6.28 * r(8 + n), e = q * lerp(.24, .42, r(10 + n)); list.push([x + Math.cos(a) * q * .9, y + q * lerp(.05, .5, r(12 + n)), -(s - s0) + Math.sin(a) * q * .9, e, .95, e > 3 ? 2 : 1]); }
  }
  T.balls(B, list, { foot: f0 - 7, top: f0 + 15 });
}

// ---- clouds that stand. Every place has a number, so it always comes out the same
const slots = (s0, step, key, fn) => { for (let j = Math.ceil(s0 / step); j * step < s0 + CHUNK; j++) { seed(j * 7919 + key * 104729 + 11); fn(j * step, j, k => h2(j * 1.37 + key * 31.7, k + .5)); } };
function walls(B, s0, weight, tall) {      // both sides of a canyon: a row beside you, and a higher one behind it
  for (const side of [-1, 1]) {
    slots(s0, 25, 20 + side, (s, j, r) => { const w = weight(s); if (w < .12) return; const R = lerp(12, 18, r(1)), x = centre(s) + side * (halfWidth(s) + R + 7 * r(2)), y = floorAt(s) - 8, h = (blend(OVER, s) + lerp(6, tall * .8, r(3) ** 1.3)) * lerp(.4, 1, w); T.column(B, [x, y, -(s - s0)], h + 8, R, { shape: r(4) < .5 ? "tower" : r(4) < .7 ? "heap" : r(4) < .85 ? "pillar" : "fist", lean: [-side * 6 * r(6), 0], big: lerp(.45, .62, r(7)) }); });
    slots(s0, 46, 24 + side, (s, j, r) => { const w = weight(s); if (w < .12) return; const R = lerp(24, 32, r(1)), x = centre(s) + side * (halfWidth(s) + 32 + R + 12 * r(2)), y = floorAt(s) - 8, h = (blend(OVER, s) + lerp(tall * .7, tall * 1.7, r(3))) * lerp(.4, 1, w); T.column(B, [x, y, -(s - s0)], h, R, { shape: r(4) < .7 ? "tower" : "heap", big: .6, small: .4 }); });
  }
}
function heads(B, s0) {       // heaps that rise out of the sea of clouds
  slots(s0, 16, 1, (s, j, r) => { const l = look(s), k = l.sea + .8 * l.keepers + .5 * l.lost + .35 * l.rain + .7 * l.hollow + .5 * l.eye; if (r(1) > k * .8) return; const side = r(2) < .5 ? -1 : 1, R = lerp(5, 18, r(3) ** 1.6), x = centre(s) + side * (R * 1.7 + lerp(16, 120, r(4) ** 1.3)), q = sea(x, s); if (q[3] > .5) T.cumulus(B, [x, q[0] - R * .1, -(s - s0)], R); });
  slots(s0, 118, 2, (s, j, r) => { const l = look(s), k = l.sea + .7 * l.keepers + .6 * l.rain + .5 * l.lost; if (r(1) > k * .9) return; const side = j % 2 ? 1 : -1, R = lerp(17, 27, r(3)), h = lerp(60, 110, r(4)), x = centre(s) + side * lerp(105, 185, r(5)); T.column(B, [x, floorAt(s) - 10, -(s - s0)], h, R, { shape: r(6) < .55 ? "pillar" : "tower", anvil: r(6) < .55 ? lerp(2.3, 3, r(7)) : 0, big: .56, small: .6 }); });
  slots(s0, 11, 3, (s, j, r) => { if (s < 90 || r(1) > .55) return; const side = r(2) < .5 ? -1 : 1, R = lerp(.9, 3, r(3) ** 1.7), x = centre(s) + side * lerp(9, 26, r(4)), y = height(s) + lerp(-9, 7, r(5)); T.shred(B, [x, y, -(s - s0)], R); });      // shreds of cloud close by, so the flight can be felt
}
/** The way up through the sea of clouds: heads all round the hole, three deep. */
function well(B, s0) {
  const list = []; for (let i = 0; i < 54; i++) for (let k = 0; k < 3; k++) { const r = q => h2(i * 1.9 + k * 13, q), a = (i + .5 * r(1)) / 54 * 6.283, q = lerp(5, 10, r(2)), d = 1.12 + .10 * k + .1 * r(3), s = 300 + Math.sin(a) * 190 * d, x = centre(s) + Math.cos(a) * 30 * d + Math.sign(Math.cos(a)) * q * .5; if (s < s0 || s >= s0 + CHUNK) continue; list.push([x, floorAt(s) + lerp(3, -13, (k + r(4)) / 3), -(s - s0), q]); }
  if (list.length) T.balls(B, list, { foot: floorAt(s0) - 20, top: floorAt(s0) + 14 });
}
export const PEAKS = [[340, -1, 62, 46, 30], [520, 1, 50, 30, 21], [610, -1, 96, 74, 46], [760, 1, 86, 56, 38], [2150, -1, 58, 34, 25], [2420, 1, 82, 62, 40], [4560, 1, 66, 44, 30], [4830, -1, 90, 66, 44]].map(([m, side, off, h, r]) => ({ s: m * U, side, off, h, r }));
function mountains(B, s0) { for (const p of PEAKS) if (p.s >= s0 && p.s < s0 + CHUNK) { seed(p.s); T.peak(B, [centre(p.s) + p.side * p.off, floorAt(p.s) - 10, -(p.s - s0)], p.h, p.r); } }

function scenery({ B, s0 }) {
  B.jit = .04;
  T.sheet(B, centre, s0, CHUNK, sea, [[44, 12, 4], [116, 6, 8], [300, 3, 15]]); carpet(B, s0); if (s0 < 700) well(B, s0);
  heads(B, s0); mountains(B, s0);
  walls(B, s0, s => { const l = look(s); return l.gates + l.wall; }, 46);
}

// ---- the light, by the metre. belly: the colour under the clouds. Everything else as in render.js
const KEYS = [
  [0, { sky: [[.56, .46, .62], [.42, .42, .64], [.22, .30, .56], [.10, .16, .40]], sun: [-.60, .14, -.78], sunCol: [1.5, .95, .80], glow: [.8, .4, .3], amb: .95, haze: 1.1, lamp: 1.6, stars: .25, belly: [.22, .23, .44] }],
  [200, { sky: [[1.0, .56, .38], [.88, .52, .54], [.40, .42, .70], [.14, .22, .54]], sun: [-.78, .22, -.58], sunCol: [3.4, 1.75, .95], glow: [1, .45, .22], amb: .95, haze: .7, lamp: 1.2, stars: .1, belly: [.34, .26, .56] }],
  [900, { sky: [[1.0, .70, .46], [.80, .68, .70], [.34, .50, .78], [.09, .23, .58]], sun: [.80, .32, -.50], sunCol: [3.4, 2.05, 1.1], glow: [.9, .5, .25], amb: .95, haze: .6, lamp: .9, belly: [.32, .34, .68] }],
  [2000, { sky: [[.94, .78, .60], [.62, .74, .86], [.22, .50, .84], [.05, .22, .62]], sun: [-.80, .46, -.30], sunCol: [3.1, 2.2, 1.35], glow: [.7, .5, .3], amb: .95, haze: .6, lamp: .7, belly: [.28, .40, .78] }],
];
const mixKeys = (a, b, k) => { const o = {}; for (const f in a) o[f] = f === "sky" ? a.sky.map((c, i) => mix3(c, b.sky[i], k)) : Array.isArray(a[f]) ? mix3(a[f], b[f] ?? a[f], k) : lerp(a[f] ?? 0, b[f] ?? 0, k); for (const f in b) o[f] ??= typeof b[f] === "number" ? b[f] * k : b[f]; o.sun = norm(o.sun); return o; };
export function light(s) { const m = s / U; let i = KEYS.length - 1; while (i > 0 && KEYS[i][0] > m) i--; const n = KEYS[i + 1]; return n ? mixKeys(KEYS[i][1], n[1], smooth(KEYS[i][0], n[0], m)) : KEYS[i][1]; }

const storm = defineWorld({
  id: "storm", name: "The Storm", metres: 15000, travel: "air", surface: "none", centre, halfWidth, waterY: height, scenery, light, horizon: false, rise: 0, range: 4,
  view: { dist: 14, high: 1.4, pitch: .075, fov: 48, side: .17, off: 1.2, free: true },
  beats: [], before: [[0, "The Storm"]], after: { crossing: "dark" },
});
export default storm;
