// World 7. The Storm: open air. She is strong now and carries you; the less you pull, the higher she takes you.
// Clouds are the ground, the walls and the houses here. How they are built is in storm-clouds.js, what people have hung up between them in
// storm-models.js, their light in actors/storm.js. Every kind of place has an architecture of its own: heaps, canyons in layers, halls with ribs.
import { clamp, h2, lerp, mix3, noise, norm, seed, smooth } from "../maths.js";
import { CHUNK, MARK_EVERY, UNITS_PER_METRE, defineWorld } from "../course.js";
import * as C from "./storm-clouds.js";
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
export const WHOLE = { sea: 1, gates: .96, keepers: .9, rain: .28, lost: .72, wall: .9, hollow: .86, eye: .9, top: 1 };
const OVER = { sea: 17, gates: 25, keepers: 21, rain: 30, lost: 27, wall: 21, hollow: 30, eye: 40, top: 11 }, WIDE = { sea: 60, gates: 19, keepers: 60, rain: 70, lost: 64, wall: 17, hollow: 74, eye: 46, top: 90 }, HILLS = { sea: 1, gates: .9, keepers: .34, rain: .8, lost: .62, wall: 1, hollow: .9, eye: .8, top: .13 }, ROLLS = { sea: .22, gates: 0, keepers: 1, rain: .2, lost: .5, wall: 0, hollow: .35, eye: .3, top: .34 };      // HILLS: how far the sea of clouds is heaped up; ROLLS: how far the wind has rolled it into long waves
const winding = s => { const l = look(s); return .35 + .75 * (l.gates + l.wall); };
const centre = s => 46 * Math.sin(s / 330 + .6) + 24 * Math.sin(s / 171 + 2.2) + 11 * winding(s) * Math.sin(s / 62 + .7);
const lens = s => { const t = clamp((s - EYE[0]) / (EYE[1] - EYE[0])); return Math.sin(t * Math.PI) ** .7; };      // the eye: a round hall that opens around you and closes again
const bay = s => { const l = look(s), d = s - Math.round(s / (MARK_EVERY * U)) * MARK_EVERY * U - 40; return (l.gates + l.wall) * 17 * Math.exp(-((d / 52) ** 2)); };      // the canyons widen where a landmark hangs
const halfWidth = s => blend(WIDE, s) + 3 * (noise(s / 60, 5) - .5) + 110 * lens(s) * look(s).eye + bay(s);
export const BREACH = 250 * U;           // where you come up through the sea of clouds
const climb = s => s * .009 + 5 * Math.sin(s / 260 + 1) - 5 * Math.sin(1), height = s => climb(s) - 44 * (1 - smooth(70, BREACH + 60, s));
export const floorAt = s => climb(s) - blend(OVER, s);
const gap = (x, s) => { const d = Math.hypot((x - centre(s)) / 30, (s - 265) / 235); return smooth(1.42, 1.02, d + .28 * (noise(x / 13, s / 13) - .5)); };      // the hole you rise through

const tear = (x, s) => { const whole = blend(WHOLE, s); let v = whole > .99 ? 1 : (noise(x / 74 + 9, s / 74) * .62 + noise(x / 27, s / 27 + 5) * .38 - (1 - whole) * .86) * 9; if (s < 700) v = Math.min(v, (1 - gap(x, s)) * 9 - .2); if (s > LOOKOUT[0] - 260 && s < LOOKOUT[1] + 200) v = Math.min(v, (window(x, s) - .5) * 6); if (s > EDGE - 40) v = Math.min(v, (EDGE - s + 40 * noise(x / 30, 4)) / 14); return v; };
export const LOOKOUT = [10470 * U, 10760 * U], EDGE = END - 150;      // where the clouds open in the eye and you see the way you came; and where the storm ends
const window = (x, s) => { const m = (LOOKOUT[0] + LOOKOUT[1]) / 2, d = Math.hypot((x - centre(s)) / 72, (s - m) / (m - LOOKOUT[0])); return smooth(.75, 1.15, d + .3 * (noise(x / 21, s / 21) - .5)); };
/** Long waves of cloud, across the way and a little aslant: a sharp crest, a wide trough, and never quite the same height. */
const rolls = (x, s) => { const f = (s + .34 * x) / 46 + 1.1 * noise(x / 120 + 3, s / 120), w = 1 - Math.abs(Math.sin(f * Math.PI)); return (w ** 1.35) * (.5 + .8 * noise(x / 60, s / 90 + 7)); };
/** The sea of clouds: [height, crease, how high in the cloud, and how whole it is]. */
function sea(x, s) {
  const u = Math.abs(x - centre(s)), k = blend(HILLS, s), r = blend(ROLLS, s), far = smooth(26, 190, u), torn = tear(x, s), [h, c] = C.heads(x + 400, s, 23), field = smooth(.26, .62, noise(x / 66 + 5, s / 66)), big = noise(x / 90 + 30, s / 90), w = r > .02 ? rolls(x, s) : 0, rim = s < 620 ? 5 * smooth(1.7, 1.12, Math.hypot((x - centre(s)) / 30, (s - 265) / 235)) : 0;
  const up = (h - .45) * 10.5 * lerp(.42, 1.1, field) * (1 + .8 * far) * k + (big - .5) * 14 * far * Math.max(k, .3 * r) + 13 * r * (w - .3) + rim; return [floorAt(s) + up - 1.5 * k - 3 * (1 - clamp(torn)), lerp(1, c, Math.min(1, k * 1.2)) * lerp(1, .62 + .38 * smooth(0, .5, w), r), clamp(.30 + .042 * up + .15 * h * k), torn];
}
export const seaAt = (x, s) => sea(x, s)[0];

// ---- clouds that stand. Every place has a number, so it always comes out the same
const slots = (s0, step, key, fn) => { for (let j = Math.ceil(s0 / step); j * step < s0 + CHUNK; j++) { seed(j * 7919 + key * 104729 + 11); fn(j * step, j, k => h2(j * 1.37 + key * 31.7, k + .5)); } };
/** You always come from behind and down the middle, so the far sides of things beside the way are left out. side: which side of the way they are on. */
const facing = side => n => n[2] > -.28 || -side * .82 * n[0] + .57 * n[2] > -.28;
const canyon = s => { const l = look(s); return l.gates + .9 * l.hollow; }, inside = s => look(s).wall;
/** Both sides of a canyon, in layers, and towers that look over them. */
function walls(B, s0) {
  for (const side of [-1, 1]) {
    if (canyon(s0) + canyon(s0 + CHUNK) > .1) C.cliff(B, s0, CHUNK, side, { centre, line: s => halfWidth(s) - 1 + 34 * (1 - smooth(.1, .95, canyon(s))), foot: s => floorAt(s) - 7, tall: s => (blend(OVER, s) + 8 + 30 * smooth(.18, .85, noise(s / 62 + side * 31, 4))) * lerp(.35, 1, smooth(.1, .9, canyon(s))), layers: 3, nose: 7, back: 4.6, puff: 4.6, big: 8, on: s => (canyon(s) - .06) * 4, key: 1 + side });
    slots(s0, 47, 24 + side, (s, j, r) => { const w = canyon(s) + inside(s); if (w < .4) return; const R = lerp(17, 27, r(1)), h = (blend(OVER, s) + lerp(34, 84, r(3))) * lerp(.5, 1, w); C.mass(B, [centre(s) + side * (halfWidth(s) + 30 + R + 12 * r(2)), floorAt(s) - 8, -(s - s0)], h, R, { body: r(4) < .72 ? "tower" : "heap", lean: [side * 8 * r(5), 0], big: 12, puff: 6.4, seen: facing(side) }); });
  }
}
/** Inside the storm: a vault with ribs, and in some of its bays a window torn into the side. */
const RIBS = 25;
function halls(B, s0) {
  if (inside(s0) + inside(s0 + CHUNK) + inside(s0 + CHUNK / 2) < .1) return;
  const open = (s, a) => { const i = Math.floor(s / RIBS), d = h2(i, 41); if (d > .36) return 1; const right = d < .18, c = right ? .42 : Math.PI - .42; return (Math.hypot((s - (i + .5) * RIBS) / 8.4, (a - c) / .46) - 1 + .35 * (noise(s / 3.1, a * 6) - .5)) * 3; };
  C.vault(B, s0, CHUNK, { centre, mid: height, wide: s => halfWidth(s) + 9 + 26 * (1 - smooth(.1, .9, inside(s) + look(s).hollow)), high: s => 39 + 27 * look(s).hollow + 46 * (1 - smooth(.1, 1, inside(s) + look(s).hollow)), low: blend(OVER, s0) + 10, ribs: RIBS, on: (s, a) => Math.min((inside(s) - .10) * 5, open(s, a)) });
}
function standing(B, s0) {       // heaps that rise out of the sea of clouds, great towers further off, and shreds close by
  slots(s0, 21, 1, (s, j, r) => { const l = look(s), k = l.sea + .45 * l.keepers + .5 * l.lost + .3 * l.rain + .2 * l.hollow + .4 * l.eye; if (r(1) > k * .72) return; const side = r(2) < .5 ? -1 : 1, R = lerp(5, 17, r(3) ** 1.5), x = centre(s) + side * (R * 1.6 + lerp(17, 120, r(4) ** 1.3)), q = sea(x, s); if (q[3] > .5) C.cumulus(B, [x, q[0] - R * .35, -(s - s0)], R * lerp(1.0, 1.7, r(5)), R, facing(side)); });
  slots(s0, 118, 2, (s, j, r) => { const l = look(s), k = l.sea + .7 * l.keepers + .6 * l.rain + .5 * l.lost; if (r(1) > k * .9) return; const side = j % 2 ? 1 : -1, R = lerp(17, 26, r(3)), h = lerp(62, 112, r(4)), x = centre(s) + side * lerp(108, 185, r(5)), anvil = r(6) < .6; C.mass(B, [x, floorAt(s) - 10, -(s - s0)], h, R, { body: anvil ? "anvil" : "tower", cell: 2.9, big: anvil ? 12 : 11, puff: 6, drift: side * (r(7) < .5 ? -1 : 1), seen: facing(side) }); });
  slots(s0, 17, 3, (s, j, r) => { if (s < 90 || r(1) > .5) return; const side = r(2) < .5 ? -1 : 1, R = lerp(.7, 2.1, r(3) ** 1.6), x = centre(s) + side * lerp(10, 27, r(4)), y = height(s) + lerp(-10, 8, r(5)); C.wisp(B, [x, y, -(s - s0)], R); });      // shreds of cloud close by, so the flight can be felt
}
/** The way up through the sea of clouds: the walls of the hole, all heads. */
function well(B, s0) {
  const N = 460, V = 13, at = (i, v) => { const a = i % N / N * 6.283, c = Math.cos(a), z = Math.sin(a), y = v / V, [h, cr] = C.heads(a * 143, y * 24 + 5, 10), d = 1 + .13 * (1 - Math.sin(Math.min(1, y * 1.15) * Math.PI) ** .6), s = 265 + z * (235 * d - 5 * h), x = centre(s) + c * (30 * d - 5 * h); return C.mark([x, floorAt(s) - 19 + 22 * y + 3 * h * y, -(s - s0)], .4 + .6 * cr, .1 + .55 * y); };
  const rows = Array.from({ length: N + 1 }, (_, i) => Array.from({ length: V + 1 }, (_, v) => at(i, v))); C.skin(B, rows, { keep: j => { const s = 265 + Math.sin((j + .5) / N * 6.283) * 235; return s >= s0 && s < s0 + CHUNK; } });
}
export const PEAKS = [[345, -1, 78, 50, 30], [500, 1, 74, 36, 24], [640, -1, 118, 80, 46], [765, 1, 98, 58, 36], [2180, -1, 84, 40, 28], [2470, 1, 104, 68, 42], [4590, 1, 86, 48, 32], [4850, -1, 112, 70, 44]].map(([m, side, off, h, r]) => ({ s: m * U, side, off, h, r }));
function mountains(B, s0) { for (const p of PEAKS) if (p.s >= s0 && p.s < s0 + CHUNK) { seed(p.s); T.peak(B, [centre(p.s) + p.side * p.off, floorAt(p.s) - 10, -(p.s - s0)], p.h, p.r); } }

/** Clouds that rain: flat dark bellies high beside the way. The rain under them is drawn in the actors. */
export const nimbi = (s0, s1) => { const out = []; for (let j = Math.ceil(s0 / 74); j * 74 < s1; j++) { const s = j * 74 + 14 * h2(j, 71), l = look(s), k = l.rain; if (k < .5 || s < s0 || s >= s1) continue; const side = j % 2 ? 1 : -1, R = lerp(26, 40, h2(j, 72)); out.push({ i: j, s, side, R, x: centre(s) + side * lerp(58, 150, h2(j, 73)), y: height(s) + lerp(24, 44, h2(j, 74)) }); } return out; };
function rainclouds(B, s0) { for (const n of nimbi(s0, s0 + CHUNK)) { seed(n.i * 57 + 3); C.mass(B, [n.x, n.y, -(n.s - s0)], n.R * .8, n.R * 1.08, { body: "nimbus", flat: .8, cell: n.R * .095, big: n.R * .5, puff: n.R * .26 }); C.mass(B, [n.x + n.R * .9 * T.sign(), n.y + 3, -(n.s - s0) + 16], n.R * .62, n.R * .7, { body: "nimbus", cell: n.R * .09, big: n.R * .4, puff: n.R * .2 }); C.mass(B, [n.x - n.R * .85 * T.sign(), n.y - 1, -(n.s - s0) - 14], n.R * .5, n.R * .62, { body: "nimbus", cell: n.R * .09, big: n.R * .36, puff: n.R * .18 }); } }
/** The roof of the hollow: heavy pouches that hang down, and the fans of its pillars. */
const ROOF = 66, roofAt = s => height(s) + ROOF + 40 * (1 - look(s).hollow);
function roof(B, s0) { C.sheet(B, centre, s0, CHUNK, (x, s) => { const [h, c] = C.heads(x + 90, s, 21), u = Math.abs(x - centre(s)); return [roofAt(s) - 8.5 * h - .05 * Math.max(0, u - 30), .4 + .6 * c, .12 + .20 * h, (look(s).hollow - .25) * 6]; }, [[64, 16, 3.2], [136, 8, 8]]); }
/** Bridges of cloud from wall to wall. */
export const ARCHES = [1075, 1165, 1275, 1330, 1390, 3345, 3480, 3640, 3790, 5990, 6110, 6340, 7100, 7210, 7350, 7510, 8250, 8480, 8640, 9350, 9560, 9800, 11090, 11200, 11300, 11350, 11410, 12110, 12250, 12330, 12410, 12560].map((m, i) => ({ s: m * U, i }));
function arches(B, s0) { for (const a of ARCHES) if (a.s >= s0 && a.s < s0 + CHUNK) { seed(a.i * 31 + 7); const w = halfWidth(a.s) + 7, y = height(a.s), z = -(a.s - s0), up = lerp(17, 24, h2(a.i, 1)), thick = lerp(3.2, 5.4, h2(a.i, 2)); C.bridge(B, [centre(a.s) - w, y - 12, z + lerp(-9, 9, h2(a.i, 3))], [centre(a.s) + w, y - 12 + 8 * h2(a.i, 4), z + lerp(-9, 9, h2(a.i, 5))], up + 12 + thick * .6, thick, lerp(5, 9, h2(a.i, 6)), h2(a.i, 7) < .24 ? lerp(.16, .30, h2(a.i, 8)) : 0); } }
/** The walls of the eye: terraces that lean back, row above row, all the way up to the light. */
function hall(B, s0) { if (look(s0).eye + look(s0 + CHUNK).eye > .1) for (const side of [-1, 1]) C.cliff(B, s0, CHUNK, side, { centre, line: s => halfWidth(s) - 4, foot: s => floorAt(s) - 9, tall: s => lerp(40, 176, smooth(.1, 1, look(s).eye)) * (.86 + .28 * noise(s / 90 + side * 9, 2)), layers: 7, nose: 13, back: 17, puff: 5.5, big: 13, step: 2, wave: .30, on: s => (look(s).eye - .08) * 5, rim: 60, key: 5 + side, wisps: .16 }); }
/** Pillars that hold up the roof of the hollow, two by two. */
const PILLAR = 56, pillarAt = (j, side) => ({ s: j * PILLAR, x: centre(j * PILLAR) + side * (35 + 5 * h2(j, 3 + side)) }), free = s => Math.abs(s - LIGHTHOUSE.s) > 26 && Math.abs(s - 18046) > 24;
function pillars(B, s0) { for (const side of [-1, 1]) slots(s0, PILLAR, 50 + side, (s, j) => { if (look(s).hollow < .5 || !free(s)) return; const y = floorAt(s) - 8; C.fan(B, [pillarAt(j, side).x, y, -(s - s0)], roofAt(s) - y - 1, 5.6 + 1.6 * h2(j, side + 9), 27, { seen: facing(side) }); }); }
/** On the anvil, one after the other: heaps that broke through from below, a forest of frost, and plumes of the finest cloud, combed by the wind. */
const FROST = [13230 * U, 13800 * U], PLUMES = [14080 * U, 14580 * U], during = ([s0, s1], s) => smooth(s0 - 30, s0 + 50, s) * smooth(s1 + 30, s1 - 50, s);
function summit(B, s0) {
  slots(s0, 58, 60, (s, j, r) => { if (look(s).top < .6 || s > EDGE - 40 || during(FROST, s) + during(PLUMES, s) > .5) return; const side = r(1) < .5 ? -1 : 1, R = lerp(8, 19, r(2)), x = centre(s) + side * (R + lerp(20, 120, r(3))); C.cumulus(B, [x, floorAt(s) - R * .18, -(s - s0)], R * lerp(.6, 1.15, r(4)), R, facing(side)); });
  slots(s0, 7, 61, (s, j, r) => { const wood = during(FROST, s); if (look(s).top < .7 || r(1) > .55 + .45 * wood || s > EDGE - 10) return; for (const side of wood > .5 ? [-1, 1] : [r(2) < .5 ? -1 : 1]) { const u = lerp(7 + 3 * wood, 60, r(3 + side) ** (1.5 + .6 * wood)), x = centre(s) + side * u; for (let i = 0; i < 2 + 3 * r(4); i++) T.frost(B, [x + i * 1.9 * side, seaAt(x, s) - .4, -(s - s0) + 2 * r(5 + i)], lerp(2, 7, r(8 + i)) * (u < 14 && wood < .5 ? .7 : 1) * (1 + 1.5 * wood)); } });
  for (const side of [-1, 1]) for (const [k, step, off, size] of [[0, 23, 15, 1], [1, 37, 44, 1.7], [2, 71, 96, 3]]) slots(s0, step, 62 + side + k * 5, (s, j, r) => { const here = during(PLUMES, s); if (here < .25) return; for (let i = 0; i < 3; i++) { const tall = lerp(11, 21, r(1 + i) ** 1.4) * size * here * (i ? .7 : 1), x = centre(s) + side * (off + 13 * r(4 + i) * size); C.plume(B, [x, seaAt(x, s) - .8, -(s - s0) + (i - 1) * 4 * size], tall, tall * lerp(.15, .24, r(7 + i)), [-side * lerp(.35, .7, r(10 + i)), -.5]); } });      // they lean over the way, and with the wind
}
/** Somebody keeps a light on in the hollow of the storm: lines of lamps from pillar to pillar. */
const garlands = (B, s0) => slots(s0, PILLAR, 70, (s, j, r) => { if (look(s).hollow < .6) return; const y = q => height(q) + 21, a = pillarAt(j, -1), b = pillarAt(j, 1), z = q => -(q - s0); T.lamps(B, [a.x + 6, y(s), z(s)], [b.x - 6, y(s) + 3, z(s)], 6.5, 17); const n = s + PILLAR; if (look(n).hollow > .6) for (const side of [-1, 1]) { const p = pillarAt(j, side), q = pillarAt(j + 1, side); T.lamps(B, [p.x - side * 6, y(s) + (side > 0 ? 3 : 0), z(s)], [q.x - side * 6, y(n) + (side > 0 ? 3 : 0), z(n)], 7.5, 11); } });
/** The weather keepers live on pillars of cloud. [metre, side, how far off, how high beside you] */
export const HUTS = [[1520, 1, 27, -3], [1610, -1, 33, 3], [1660, 1, 46, 8], [1745, 1, 25, -5], [1800, -1, 30, 0], [1885, -1, 44, 9], [1930, 1, 29, 2], [2010, -1, 27, -4], [6440, -1, 27, -2], [6525, 1, 31, 4], [6600, -1, 42, 8], [6660, 1, 26, -4], [6745, -1, 28, 1], [6830, 1, 40, 7], [6880, -1, 26, -3], [6950, 1, 30, 2], [13960, 1, 21, -5.5]].map(([m, side, off, up], i) => ({ i, s: m * U, side, off, up }));
export const hutAt = h => ({ x: centre(h.s) + h.side * h.off, y: height(h.s) + h.up });
function village(B, s0) {
  for (const h of HUTS) if (h.s >= s0 && h.s < s0 + CHUNK) { const p = hutAt(h), z = -(h.s - s0), foot = floorAt(h.s) - 8; seed(h.i * 77 + 5); if (h.i < 16) C.plates(B, [p.x, foot, z], p.y - foot - .1, 8.4 + 2.4 * h2(h.i, 1), 4 + h.i % 3, { seen: facing(h.side) }); T.placed(B, [p.x, p.y, z], -h.side * 1.05 + .5 * (h2(h.i, 2) - .5), 1.25, () => T.hut(B, { tall: h.i % 3 === 1 ? 1.4 : 0, col: T.PAL.cloth[h.i % 7], roof: T.PAL.roof[(h.i * 3) % 4] })); }
}

function scenery({ B, s0 }) {
  B.jit = .04; const l = look(s0 + CHUNK / 2), m = (s0 + CHUNK / 2) / U; C.dye(mix3([1, 1, 1], [.56, .50, .78], clamp(l.wall + l.hollow * .8 + (m > 6300 && m < 8200 ? .35 : 0)) * (m > 10800 ? .55 : 1)));
  C.sheet(B, centre, s0, CHUNK, sea, [[50, 28, 1.75], [130, 14, 4], [304, 7, 14]]); if (s0 < 540) well(B, s0);
  standing(B, s0); mountains(B, s0); village(B, s0); arches(B, s0); if (l.rain) rainclouds(B, s0); hall(B, s0); if (look(s0).hollow + look(s0 + CHUNK).hollow) { roof(B, s0); pillars(B, s0); garlands(B, s0); } if (l.top) summit(B, s0);
  walls(B, s0); halls(B, s0);
}

// ---- the light, by the metre. belly: the colour under the clouds. Everything else as in render.js
const KEYS = [
  [0, { sky: [[.17, .18, .34], [.19, .21, .41], [.14, .19, .42], [.07, .11, .31]], sun: [-.60, .14, -.78], sunCol: [.75, .55, .70], glow: [.5, .25, .22], amb: .95, haze: .9, lamp: 2.2, stars: .5, belly: [.12, .14, .32] }],
  [110, { sky: [[.36, .27, .42], [.33, .29, .49], [.20, .25, .50], [.09, .14, .38]], sun: [-.62, .15, -.77], sunCol: [1.6, .90, .75], glow: [.8, .4, .3], amb: .9, haze: .8, lamp: 1.7, stars: .3, belly: [.18, .17, .40] }],
  [200, { sky: [[1.0, .56, .36], [.90, .52, .52], [.40, .42, .70], [.14, .22, .54]], sun: [-.62, .18, -.76], sunCol: [4.8, 2.25, 1.0], glow: [1.1, .45, .18], amb: .72, haze: .5, lamp: 1.2, stars: .1, belly: [.21, .15, .46] }],
  [460, { sky: [[1.0, .64, .42], [.84, .60, .60], [.36, .46, .74], [.11, .22, .56]], sun: [-.90, .30, -.22], sunCol: [4.7, 2.35, 1.05], glow: [1, .45, .2], amb: .72, haze: .48, lamp: 1, belly: [.18, .18, .52] }],
  [900, { sky: [[1.0, .72, .48], [.80, .68, .70], [.32, .50, .78], [.08, .22, .58]], sun: [.88, .36, -.24], sunCol: [3.5, 2.05, 1.0], glow: [.9, .5, .25], amb: .74, haze: .5, lamp: .9, belly: [.19, .25, .60] }],
  [2000, { sky: [[.94, .78, .60], [.62, .74, .86], [.22, .50, .84], [.05, .22, .62]], sun: [-.84, .46, -.08], sunCol: [3.3, 2.2, 1.2], glow: [.7, .5, .3], amb: .80, haze: .55, lamp: .7, belly: [.22, .36, .76] }],
  [2600, { sky: [[.90, .74, .62], [.52, .66, .82], [.18, .42, .74], [.05, .18, .52]], sun: [-.60, .34, .30], sunCol: [3.2, 2.1, 1.2], glow: [.6, .4, .2], amb: .9, haze: .7, lamp: .8, belly: [.20, .30, .62] }],
  [2900, { sky: [[.80, .70, .62], [.40, .56, .70], [.13, .34, .56], [.04, .14, .38]], sun: [.42, .36, .78], sunCol: [3.4, 2.2, 1.2], glow: [.3, .2, .1], amb: .82, haze: .75, lamp: 1, belly: [.13, .22, .46] }],
  [3500, { sky: [[1.0, .62, .32], [.92, .60, .44], [.44, .42, .62], [.12, .18, .48]], sun: [.72, .28, -.62], sunCol: [3.7, 1.95, .85], glow: [1, .45, .15], amb: .9, haze: .6, lamp: 1, belly: [.36, .22, .52] }],
  [4100, { sky: [[.98, .64, .50], [.80, .54, .66], [.38, .38, .72], [.10, .16, .50]], sun: [-.80, .30, -.40], sunCol: [3.3, 1.75, 1.15], glow: [.9, .4, .3], amb: .95, haze: .7, lamp: 1.2, belly: [.36, .28, .66] }],
  [4800, { sky: [[1.0, .44, .30], [.82, .36, .44], [.34, .24, .52], [.08, .11, .36]], sun: [-.62, .17, -.76], sunCol: [3.7, 1.45, .75], glow: [1.1, .36, .18], amb: .9, haze: .7, lamp: 1.6, stars: .1, belly: [.27, .17, .46] }],
  [5400, { sky: [[.92, .52, .20], [.34, .26, .36], [.10, .13, .28], [.04, .05, .16]], sun: [.70, .16, .50], sunCol: [2.6, 1.35, .60], glow: [.4, .2, .05], amb: .8, haze: .9, lamp: 2.2, belly: [.11, .10, .26] }],
  [5820, { sky: [[.161, .124, .211], [.117, .101, .226], [.08, .08, .22], [.04, .04, .15]], sun: [.5, .6, -.5], sunCol: [.62, .52, .80], glow: [.25, .14, .1], amb: 0.86, haze: 0.94, lamp: 3.4, belly: [.10, .075, .20] }],
  [6400, { sky: [[.081, .149, .205], [.070, .125, .226], [.05, .09, .21], [.03, .05, .15]], sun: [-.6, .5, -.5], sunCol: [.46, .62, .80], glow: [.1, .16, .2], amb: 0.95, haze: 0.85, lamp: 3.6, belly: [.05, .10, .20] }],
  [7100, { sky: [[.285, .112, .248], [.203, .101, .296], [.11, .08, .28], [.04, .04, .17]], sun: [.7, .3, -.62], sunCol: [1.25, .55, .95], glow: [.5, .14, .3], amb: 0.90, haze: 0.77, lamp: 3.0, belly: [.16, .07, .26] }],
  [7850, { sky: [[.298, .322, .174], [.109, .203, .218], [.05, .13, .20], [.03, .06, .12]], sun: [-.6, .22, .55], sunCol: [1.5, 1.45, .70], glow: [.2, .25, .05], amb: 0.86, haze: 0.85, lamp: 2.8, belly: [.06, .12, .17] }],
  [8300, { sky: [[.124, .081, .198], [.094, .062, .211], [.06, .05, .20], [.03, .03, .13]], sun: [.3, .7, -.5], sunCol: [.42, .36, .72], glow: [.2, .1, .2], amb: 0.90, haze: 1.02, lamp: 3.6, belly: [.085, .05, .19] }],
  [9000, { sky: [[.045, .125, .20], [.045, .095, .20], [.035, .065, .19], [.02, .03, .12]], sun: [-.4, .7, -.4], sunCol: [.26, .46, .66], glow: [.05, .14, .18], amb: .99, haze: .62, lamp: 3.8, belly: [.025, .085, .18] }],
  [9600, { sky: [[.136, .093, .161], [.094, .070, .172], [.05, .05, .16], [.02, .02, .10]], sun: [.4, .6, -.6], sunCol: [.42, .38, .60], glow: [.35, .2, .05], amb: 0.82, haze: 1.10, lamp: 3.6, belly: [.07, .05, .15] }],
  [9905, { sky: [[.60, .38, .24], [.28, .20, .28], [.10, .10, .22], [.03, .04, .14]], sun: [-.5, .5, -.7], sunCol: [1.4, .95, .60], glow: [.8, .5, .15], amb: 1, haze: 1.2, lamp: 3, belly: [.12, .09, .20] }],
  [9995, { sky: [[1.0, .62, .26], [.92, .64, .44], [.32, .48, .70], [.03, .19, .56]], sun: [-.86, .44, -.12], sunCol: [4.4, 2.45, .82], glow: [1, .55, .15], amb: .78, haze: .42, lamp: .9, belly: [.30, .24, .56] }],
  [10600, { sky: [[1.0, .62, .30], [.86, .60, .46], [.24, .44, .70], [.03, .16, .52]], sun: [.86, .38, -.20], sunCol: [4.3, 2.35, .95], glow: [1, .5, .18], amb: .78, haze: .42, lamp: 1, belly: [.32, .21, .56] }],
  [11000, { sky: [[.86, .26, .22], [.46, .17, .30], [.16, .10, .32], [.05, .05, .20]], sun: [-.70, .16, -.70], sunCol: [2.7, .85, .55], glow: [.9, .22, .1], amb: .95, haze: .9, lamp: 2.4, belly: [.17, .08, .26] }],
  [11700, { sky: [[.42, .42, .72], [.24, .28, .62], [.09, .13, .42], [.03, .05, .24]], sun: [.6, .42, -.55], sunCol: [.85, .95, 1.45], glow: [.2, .2, .4], amb: 1.1, haze: .7, lamp: 3, stars: .4, belly: [.12, .13, .36] }],
  [12300, { sky: [[.22, .40, .62], [.12, .24, .52], [.05, .11, .36], [.02, .03, .19]], sun: [-.62, .50, -.45], sunCol: [.72, 1.0, 1.5], glow: [.1, .2, .35], amb: 1.1, haze: .6, lamp: 3.4, stars: .7, belly: [.06, .13, .36] }],
  [12900, { sky: [[.62, .74, .88], [.22, .40, .74], [.04, .12, .42], [.008, .025, .17]], sun: [.72, .24, -.60], sunCol: [3.2, 2.75, 2.2], glow: [.5, .5, .5], amb: .85, haze: .4, lamp: 1.6, stars: .75, belly: [.15, .24, .58] }],
  [13900, { sky: [[.98, .52, .26], [.36, .32, .52], [.05, .09, .32], [.008, .014, .11]], sun: [.72, .12, -.68], sunCol: [3.4, 1.55, .75], glow: [1, .4, .12], amb: .85, haze: .4, lamp: 2.4, stars: 1, belly: [.13, .13, .40] }],
  [14700, { sky: [[.20, .26, .48], [.08, .12, .33], [.018, .035, .15], [.006, .010, .06]], sun: [.60, .30, -.66], sunCol: [.42, .55, .95], glow: [.25, .15, .2], amb: 1.1, haze: .5, lamp: 3.6, stars: 1, nebula: .03, belly: [.05, .08, .24] }],
  [15000, { sky: [[.07, .13, .32], [.03, .06, .20], [.010, .018, .09], [.004, .006, .035]], sun: [.60, .30, -.66], sunCol: [.36, .50, .90], glow: [.03, .06, .11], amb: 1.1, haze: .4, lamp: 3.8, stars: 1, nebula: .08, belly: [.03, .06, .20] }],
];
export const mixKeys = (a, b, k) => { const o = {}; for (const f in a) o[f] = f === "sky" ? a.sky.map((c, i) => mix3(c, b.sky[i], k)) : Array.isArray(a[f]) ? mix3(a[f], b[f] ?? a[f], k) : lerp(a[f] ?? 0, b[f] ?? 0, k); for (const f in b) o[f] ??= typeof b[f] === "number" ? b[f] * k : b[f]; o.sun = norm(o.sun); return o; };
export function light(s) { const m = s / U; let i = KEYS.length - 1; while (i > 0 && KEYS[i][0] > m) i--; const n = KEYS[i + 1]; return n ? mixKeys(KEYS[i][1], n[1], smooth(KEYS[i][0], n[0], m)) : KEYS[i][1]; }

// ---- places of the story, in rowed metres
const at = (list, more = () => ({})) => { const all = list.map((q, i) => ({ i, s: (Array.isArray(q) ? q[0] : q) * U, ...more(Array.isArray(q) ? q : [q]) })); return (s0, s1) => all.filter(o => o.s >= s0 && o.s < s1); };
/** Doors of cloud that the storm shuts in front of you: three strong pulls. The last one opens only when you stop pulling. */
export const doors = at([5914, 6264, 8394, 9714, 9929]), LAST_DOOR = 9929 * U;
export const bows = at([[2790, 26, .5], [2948, 32, 1], [3065, 27, .5], [3190, 30, .5], [7802, 30, .3]], q => ({ R: q[1], light: q[2] })), BOW = 1;                    // rainbows, round as they are up here. Number 1 closes while you rest
export const mills = at([[1575, 1, 48, 7], [1700, -1, 40, 6], [1790, 1, 52, 9], [1865, -1, 46, 5], [1960, 1, 50, 8], [6480, 1, 44, 6], [6570, -1, 50, 8], [6650, -1, 40, 4], [6720, 1, 48, 7], [6800, -1, 52, 9], [6900, 1, 42, 5]], q => ({ side: q[1], off: q[2], up: q[3] }));
export const spouts = at([[5150, 1, 92], [5285, -1, 62], [5440, 1, 58], [5620, -1, 84], [7680, -1, 70], [8010, 1, 78]], q => ({ side: q[1], off: q[2] }));
export const LIGHTHOUSE = { s: 9075 * U, side: -1, off: 34 }, PIANO = 4205 * U, HAT = 4318 * U, PAPER = 11840 * U, EDDY = [3880 * U, 4450 * U], TOYS = [11480 * U, 12060 * U], GLIDERS = [2385, 13330].map(m => m * U);
/** Where great balloon number i hangs. */
export const balloonAt = i => { const s = i * MARK_EVERY * U + 46, side = i % 2 ? 1 : -1, w = halfWidth(s); return i === 15 ? { s: END + 36, side: 1, x: centre(END) + 24, y: height(END) + 40 } : { s, side, x: centre(s) + side * Math.min(34, w - 9), y: height(s) + (w < 45 ? 3 : 1) }; };

const ask = (m, kind, type, n, call, done, say, more) => ({ s: m * U, kind, type, n, call, done, say, ...more });
const ASKS = [
  ask(436, "birds", "soft", 6, "6 long glides", "They like you", "Those birds live on long glides."),
  ask(790, "lift", "rest", 4, "Stop pulling", "Look down", null, { seconds: 26 }),
  ask(1262, "arches", "hold", 5, "5 equal pulls", "Threaded"),
  ask(1735, "mills", "soft", 5, "5 long glides", "They turn for you"),
  ask(2270, "gliders", "soft", 6, "6 long glides", "Good manners"),
  ask(2868, "bow", "rest", 4, "Stop pulling", "All the way round", null, { seconds: 26 }),
  ask(4140, "piano", "soft", 6, "6 long glides", "Play it again"),
  ask(4650, "lift", "rest", 5, "Stop pulling", "Higher", null, { seconds: 26 }),
  ask(5852, "door", "strong", 3, "3 strong pulls", "Through!", "It shuts its doors. It has always done that."),
  ask(6202, "door", "strong", 3, "3 strong pulls", "Through!"),
  ask(6545, "mills", "hold", 6, "6 equal pulls", "All lamps lit"),
  ask(7728, "lift", "rest", 4, "Stop pulling", "Over the rain", null, { seconds: 26 }),
  ask(8332, "door", "strong", 3, "3 strong pulls", "Through!"),
  ask(8985, "lighthouse", "hold", 5, "5 equal pulls", "It sees you"),
  ask(9652, "door", "strong", 3, "3 strong pulls", "Through!"),
  ask(9872, "last", "rest", 4, "Stop pulling", "She has it", null, { seconds: 24 }),
  ask(10330, "moths", "soft", 6, "6 long glides", "All of it, for her", "The moths came all that way. Look what they are carrying."),
  ask(11250, "arches", "hold", 5, "5 equal pulls", "Threaded"),
  ask(11700, "toys", "soft", 5, "5 long glides", "Up they go"),
  ask(13080, "sprites", "rest", 6, "Stop pulling", "Nobody sees these", null, { seconds: 28 }),
  ask(13600, "farewell", "soft", 6, "6 long glides", "Goodbye, birds", "Too thin for birds up here. Keep the feathers."),
  ask(14922, "stars", "rest", 3, "Pull once, then rest", "Listen", null, { each: 4.5, held: true, seconds: 60 }),
];

const storm = defineWorld({
  id: "storm", name: "The Storm", metres: 15000, travel: "air", surface: "none", centre, halfWidth, waterY: height, scenery, light, horizon: false, rise: 0, range: 4,
  kept: s => ASKS.some(c => c.type === "rest" && s > c.s - 10 && s < c.s + 110) || s > EDGE - 60,
  view: { dist: 14, high: 1.4, pitch: .075, fov: 48, side: .17, off: 1.2, free: true },
  marks: ["First", "Harlequin", "Umbrella", "Marigold", "Widow's", "Thunder", "Lantern", "Drowned", "Hollow", "Quiet", "Copper", "Letter", "Frost", "Evening", "Last"], markWord: "Balloon",
  boost: { name: "Updraft", call: "3 big pulls!" },
  challenges: (s0, s1) => ASKS.filter(c => c.s >= s0 && c.s < s1),
  before: [      // what the menu says until you have rowed this far
    [0, "You rowed off the edge of the ice, and you did not fall. The rope points up now."],
    [1000, "She carries you above the clouds. The less you pull, the higher she takes you."],
    [3000, "Something very tall stands on the horizon. That is where she is going."],
    [5800, "You are inside the storm. It is loud, and she does not mind it at all."],
    [9950, "It is quiet in the eye of the storm. She opened the last door herself."],
    [12600, "You are on top of the storm. The stars are out, and it is still day."],
  ],
  beats: [
    { at: 18, say: "Look up. That is where the rope goes now." }, { at: 96, say: "Pull to steer. She does the rest." }, { at: 296, say: "This is what she looks at all night." }, { at: 768, say: "She has been waiting to show you something." },
    { at: 1512, say: "The weather keepers always leave a lamp on. I never asked why." }, { at: 2394, say: "Don't stare. They think you are the strange one." }, { at: 2720, say: "Long way down. You have been to the bottom of that." }, { at: 2846, say: "From below you only ever see half of one." }, { at: 3905, say: "Everything the wind ever took. It has to go somewhere." },
    { at: 4300, say: "There. My hat. Forty years." }, { at: 5180, say: "See the tall one? I always went round. She won't." }, { at: 5806, do: "strike" }, { at: 6158, do: "strike" }, { at: 7455, do: "strike" }, { at: 7478, say: "She used to hide behind you for less than this." }, { at: 8262, do: "strike" }, { at: 8598, do: "strike" }, { at: 9042, say: "A lighthouse. Slipped its rope, I suppose. It happens." },
    { at: 9425, do: "strike" }, { at: 9790, do: "strike" }, { at: 9850, say: "That last door is hers, not yours." }, { at: 10035, say: "Hear that? Nothing." }, { at: 10528, say: "Down there. Every light you left on." }, { at: 10660, say: "One of those is my kitchen." }, { at: 11815, say: "And that one, from the city. It got here first." },
    { at: 12710, say: "The top of the storm. I was never up here." }, { at: 13925, say: "The highest house there is. And the lamp is on." }, { at: 14500, say: "I could not lift her any more. Now look at the two of you." }, { at: 14898, say: "Three more pulls. After each one, do nothing at all." },
  ],
  after: { crossing: "dark" },      // and nobody says anything
});
export default storm;
