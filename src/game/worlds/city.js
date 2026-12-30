// World 4. Lantern City: canals, crowds and a thousand lamps. It loves her as much as you do, and would like to keep her.
import { R, clamp, h2, lerp, noise, pick, rr, seed, smooth } from "../maths.js";
import { CHUNK, MARK_EVERY, UNITS_PER_METRE, defineWorld } from "../course.js";
import * as M from "../models.js";
import * as T from "./city-models.js";
const { C, TOP, warm, within } = T, U = UNITS_PER_METRE;

// ---- the plan of the city, in rowed metres. Loud places and quiet ones take turns: she dims in the first and comes back in the second.
const PLAN = [
  [0, "sleep"], [262, "market"], [860, "back"], [985, "grand"], [1640, "back"], [2180, "glass"], [2720, "market"], [3300, "garden"], [3960, "grand"], [4700, "opera"], [5240, "back"], [5800, "harbour"], [6620, "back"], [6980, "grand"], [7560, "garden"],
  [8180, "market"], [8780, "back"], [9300, "opera"], [9840, "glass"], [10380, "harbour"], [11180, "back"], [11680, "grand"], [12430, "garden"], [12980, "market"], [13480, "back"], [14060, "heart"], [15600, "back"],
].map(([m, kind]) => ({ s: m * U, kind })), BLEND = 46;
const CAST = { 2720: [.86, .80, 1.35], 5240: [.9, 1.15, 1.0], 6620: [1.25, .85, 1.15], 6980: [.62, .95, 1.25], 7560: [1.3, .85, 1.25], 8180: [.62, 1.0, 1.25], 8780: [.85, 1.2, .9], 9300: [.75, .95, 1.4], 9840: [.72, 1.1, 1.35], 10380: [1.55, .9, .95], 11180: [1.1, 1.0, 1.1], 12430: [.9, 1.2, .8], 12980: [1.15, 1.05, .8], 13480: [1.0, .9, 1.2] };      // from metre: how the sky is tinted
export const KINDS = ["sleep", "market", "back", "grand", "glass", "garden", "opera", "harbour", "heart"], END = 15000 * U;
const WIDE = { sleep: 9.4, market: 10.6, back: 8.6, grand: 20, glass: 11.5, garden: 25, opera: 21, harbour: 37, heart: 23 }, QUAY = { sleep: 2.6, market: 5.0, back: 1.6, grand: 5.6, glass: 5.0, garden: 11, opera: 6, harbour: 7, heart: 7.5 };
/** How much of each kind of place there is at s, adding up to 1. */
export function look(s) {
  let i = 0; while (i + 1 < PLAN.length && PLAN[i + 1].s <= s) i++;
  const l = { sleep: 0, market: 0, back: 0, grand: 0, glass: 0, garden: 0, opera: 0, harbour: 0, heart: 0 }, next = PLAN[i + 1], t = next ? smooth(next.s - BLEND, next.s, s) : 0;
  l[PLAN[i].kind] += 1 - t; if (next) l[next.kind] += t;
  return l;
}
const kindAt = s => { let k = PLAN[0].kind; for (const p of PLAN) if (p.s - BLEND / 2 <= s) k = p.kind; return k; };
const blend = (table, s) => { const l = look(s); let v = 0; for (const k of KINDS) v += l[k] * table[k]; return v; };

// ---- the course: long bends, narrow streets that wind, and corners where the next place opens all at once
const CORNERS = [[972, 1], [2180, -.5], [3965, 1], [5800, -1], [6980, .8], [9300, -.7], [10380, -1], [11685, .9], [14060, -1]].map(([m, by]) => ({ s: m * U, by: by * 36 }));
const winding = s => { const l = look(s); return l.back + .7 * l.sleep + .5 * l.market + .5 * l.glass + .35 * l.garden; };
const centre = s => { let x = 28 * Math.sin(s / 268 + 1) + 12 * Math.sin(s / 127 + 2.2) + 5.2 * winding(s) * Math.sin(s / 39 + .7); for (const c of CORNERS) x += c.by * smooth(c.s - 44, c.s + 44, s); return x; };
const basin = s => smooth(190, 60, Math.abs(s - END - 30));      // the round water at the heart of the city, where the tower stands
const halfWidth = s => blend(WIDE, s) + .7 * (noise(s / 40, 5) - .5) + 32 * basin(s);

// ---- where the big things stand
const at = (m, side, kind, r, o) => ({ s: m * U, side, kind, r, ...o });
export const PLACES = [
  at(268, 0, "gate", 5), at(905, 0, "tunnel", 60), at(1125, -1, "church", 14), at(1330, 1, "square", 15), at(1545, 1, "canal", 6), at(1755, -1, "canal", 6), at(2030, 1, "canal", 6),
  at(2730, 0, "gate", 5), at(2985, -1, "square", 13), at(3620, -1, "palms", 17), at(4395, -1, "church", 14), at(4940, -1, "opera", 33), at(5520, -1, "mural", 23), at(5400, 1, "canal", 6), at(6530, -1, "light", 12), at(6790, -1, "canal", 6),
  at(7170, 1, "canal", 6), at(7330, -1, "square", 15), at(7840, -1, "palms", 17), at(8190, 0, "gate", 5), at(8480, 1, "square", 13), at(8900, 1, "canal", 6), at(9140, -1, "canal", 6), at(9540, -1, "opera", 33),
  at(11100, -1, "light", 12), at(11330, -1, "canal", 6), at(11560, 1, "canal", 6), at(11920, -1, "church", 14), at(12260, -1, "canal", 6), at(12700, -1, "palms", 17), at(12990, 0, "gate", 5), at(13230, -1, "square", 13), at(13615, -1, "mural", 23), at(13850, 1, "canal", 6), at(14385, 0, "moon", 0),
];
const places = (s0, s1) => PLACES.filter(p => p.s + p.r > s0 && p.s - p.r < s1);
export const operas = (s0, s1) => PLACES.filter(p => p.kind === "opera" && p.s >= s0 && p.s < s1).map(p => ({ ...p, i: p.s }));
export const TUNNEL = [905 * U - 60, 905 * U + 60];
/** Where the tower of quarter number i stands. */
export const towerAt = i => { const s = i * MARK_EVERY * U + 40, side = i % 2 ? -1 : 1; return { s, side, x: centre(s) + side * (halfWidth(s) + quay(s, side) + 17) }; };
const nearTower = (s, r) => { const i = Math.round((s - 40) / (MARK_EVERY * U)); return i >= 1 && i < 15 && Math.abs(s - i * MARK_EVERY * U - 40) < r; };
/** The bridges, for as long as there is a street to cross. */
export const BRIDGES = (() => {
  const every = { sleep: 170, market: 118, back: 92, glass: 176, grand: 350, heart: 0 }, out = [];
  PLAN.forEach((p, i) => { const step = every[p.kind], end = PLAN[i + 1]?.s ?? p.s; if (step) for (let s = p.s + (p.kind === "grand" ? 190 : step * .62); s < end - 30; s += step * (.86 + .28 * h2(s, 3))) if (!places(s - 12, s + 12).length && !places(s + 80, s + 81).some(p => p.kind === "mural") && !places(s + 40, s + 41).some(p => p.kind === "mural") && !nearTower(s, 9)) out.push({ s, kind: p.kind, i: out.length }); });
  return out;
})();

// ---- the ground: straight stone quays. x and s at a place beside the canal: u along the quay from s, v away from the water
const edge = (s, side) => centre(s) + side * halfWidth(s);
const quay = (s, side) => blend(QUAY, s) + .5 * (noise(s / 21, side * 3 + 9) - .5);
export const beside = (s, side) => { const g = edge(s + .5, side) - edge(s - .5, side), k = 1 / Math.hypot(1, g), ex = edge(s, side); return (u, v) => [ex + (g * u + side * v) * k, s + (u - side * g * v) * k]; };
const frame = (s, side, s0) => { const f = beside(s, side); return ([u, y, v]) => { const q = f(u, v); return [q[0], y, -(q[1] - s0)]; }; };
const inCanal = (s, side) => PLACES.some(p => p.kind === "canal" && p.side === side && Math.abs(s - p.s) < 3.5);
function quays(B, s0) {
  const n = 20, step = CHUNK / n;
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const a = s0 + i * step, b = a + step; if (inCanal((a + b) / 2, side)) continue;
    const fa = beside(a, side), fb = beside(b, side), qa = quay(a, side), qb = quay(b, side), P = (f, v, y) => { const q = f(0, v); return [q[0], y, -(q[1] - s0)]; }, strip = (va, ya, vb, yb, col) => B.quad(P(fa, va, ya), P(fb, va, ya), P(fb, vb, yb), P(fa, vb, yb), col);
    B.ao = .7; strip(.12, -.7, .05, .2, pick(C.stone)); B.ao = .9; strip(.05, .2, 0, TOP - .3, pick(C.stone)); B.ao = 1; strip(-.12, TOP - .3, -.12, TOP, pick(C.noble)); strip(0, TOP - .3, -.12, TOP - .3, C.dark); strip(-.12, TOP, .5, TOP, pick(C.noble));
    const m = Math.max(1, Math.round(blend(QUAY, a) / 1.7)); for (let k = 0; k < m; k++) { const u = (k0, q) => .5 + (q - .5) * k0 / m; B.quad(P(fa, u(k, qa), TOP), P(fb, u(k, qb), TOP), P(fb, u(k + 1, qb), TOP), P(fa, u(k + 1, qa), TOP), pick(C.pave)); }
    if (i % 2 === 0) { const c = beside(a + step * 2, side), qc = quay(a + step * 2, side); for (const [v0, v1] of [[0, 14], [14, 46]]) B.quad(P(fa, qa + v0, TOP - .02), P(c, qc + v0, TOP - .02), P(c, qc + v1, TOP - .02), P(fa, qa + v1, TOP - .02), C.pave[2]); }
  }
}

// ---- the houses along the water: one row to look at, and three behind it that climb the hill
const LOT = { sleep: 6.6, market: 6.2, back: 6.3, grand: 11, glass: 13, garden: 14, opera: 11.5, harbour: 13, heart: 10 }, ROOFS = ["gable", "step", "bell", "hip", "gable", "step"];
export function lots(index, side) {
  const s0 = index * CHUNK, kind = kindAt(s0 + CHUNK / 2), n = Math.max(3, Math.round(CHUNK / LOT[kind])), r = (i, k) => h2(index * 5.3 + i * 1.7 + side * 31, k * 3.9), wide = Array.from({ length: n }, (_, i) => .78 + .5 * r(i, 1)), sum = wide.reduce((a, b) => a + b, 0), out = [];
  let u = s0;
  for (let i = 0; i < n; i++) {
    const w = wide[i] / sum * CHUNK, s = u + w / 2, g = edge(s + .5, side) - edge(s - .5, side); u += w;
    if (PLACES.some(p => p.r && (p.side === side || !p.side) && Math.abs(s - p.s) < p.r + w / 2 - 1) || (nearTower(s, 7) && kind !== "back")) continue;
    out.push({ i, s, w: w * Math.hypot(1, g), side, kind: kindAt(s), v: quay(s, side), r: k => r(i, k + 10) });
  }
  return out;
}
/** What kind of house stands on a lot. */
export function plan(l) {
  const { kind, r, w } = l, tall = 3 + Math.floor(r(1) * 2.6), o = { w, d: 8.5, floors: tall, fh: 3.5, shape: ROOFS[Math.floor(r(2) * 6)], wall: C.wall[Math.floor(r(3) * 10)], shutter: r(4) < .5 ? C.wall[Math.floor(r(5) * 10)] : null, beams: r(6) < .25, bay: r(12) < .2 ? (r(13) < .5 ? -1 : 1) : 0, turret: r(12) > .9 ? (r(13) < .5 ? -1 : 1) : 0, ivy: r(14) < .16 ? (r(15) < .5 ? -1 : 1) : 0, sign: r(16) < .6 ? 1 + Math.round(r(17)) : 0, wake: 0 };
  if (kind === "sleep") return { ...o, wake: .3, asleep: .28 };
  if (kind === "market") return { ...o, floors: Math.min(4, tall), shop: r(7) < .7, awning: C.wall[Math.floor(r(8) * 10)], balcony: r(9) < .35 ? 1 : 0 };
  if (kind === "back") return { ...o, fh: 3.3, balcony: r(9) < .2 ? 2 : 0, wake: .15, asleep: .5, ivy: r(14) < .4 ? (r(15) < .5 ? -1 : 1) : 0 };
  if (kind === "grand" || kind === "heart" || kind === "opera") return { ...o, fh: 4.2, floors: 3 + Math.floor(r(1) * 1.8), shape: r(2) < .55 ? "flat" : ["hip", "bell", "step"][Math.floor(r(2) * 9) % 3], wall: r(3) < .45 ? C.noble[Math.floor(r(5) * 5)] : C.wall[Math.floor(r(3) * 10)], arch: r(4) < .75, arcade: r(7) < .55, shop: r(7) > .8, awning: C.wall[Math.floor(r(8) * 10)], balcony: r(9) < .6 ? 1 + Math.floor(r(6) * 2) : 0, jet: .05, beams: 0 };
  if (kind === "harbour") return { ...o, floors: 2 + Math.floor(r(1) * 2.4), fh: 4, shape: r(2) < .6 ? "gable" : "step", wall: r(3) < .6 ? C.brick[Math.floor(r(5) * 4)] : o.wall, shop: r(7) < .3, jet: 0, d: 14 };
  return { ...o, floors: Math.min(4, tall), wall: kind === "glass" ? C.brick[Math.floor(r(3) * 4)] : o.wall };
}
const hill = (s, side, row) => TOP + [0, 2.4, 6.5, 12][row] * (.3 + 1.2 * noise(s / 150 + side * 9, 3));
function streets(B, s0, index) {
  for (const side of [-1, 1]) {
    for (const l of lots(index, side)) {
      seed(index * 577 + l.i * 31 + side * 7); const o = plan(l), f = frame(l.s, side, s0);
      if (l.kind === "glass" && l.r(20) < .62) { B.tf = p => f([p[0], p[1], p[2] + l.v]); T.furnace(B, Math.min(14, l.w - .3)); B.tf = null; continue; }
      if (l.kind === "garden") { B.tf = p => f([p[0], p[1], p[2] + l.v + 3]); T.house(B, { ...o, detail: 1, w: Math.min(9, l.w - 3) }); B.tf = null; continue; }
      if (l.r(21) < .07 && l.kind !== "back") { B.tf = p => f([p[0], p[1], p[2] + l.v]); T.tub(B, [0, TOP, 3], 4.6, true); for (const e of [-1, 1]) T.tub(B, [e * l.w * .3, TOP, 1.4], 2, true); T.lamppost(B, [0, TOP, .3]); B.tf = null; continue; }      // a gap with a tree
      B.tf = p => f([p[0], p[1], p[2] + l.v]); T.house(B, o); B.tf = null;
    }
    for (let row = 1; row < 4; row++) {      // the city goes on behind
      const n = [0, 7, 6, 5][row];
      for (let i = 0; i < n; i++) {
        const s = s0 + (i + .5) * CHUNK / n, r = k => h2(index * 3.1 + i * 7.7 + row * 17 + side, k), v = quay(s, side) + 10.5 + (row - 1) * 12 + r(1) * 2; if (nearTower(s, 11) && row < 3) continue;
        if (places(s, s).some(p => (p.side === side) && ((["opera", "church", "palms", "light"].includes(p.kind) && row < 3) || (p.kind === "canal" && Math.abs(s - p.s) < 9)))) continue;
        const y = hill(s, side, row), f = frame(s, side, s0); seed(index * 911 + i * 13 + row * 101 + side); const o = { w: CHUNK / n * (.8 + .3 * r(2)), d: 8, floors: 3 + Math.floor(r(3) * 3.2), fh: 3.6, y, wall: T.C.wall[Math.floor(r(4) * 10)], shape: ["gable", "hip", "gable", "flat"][Math.floor(r(5) * 4)], detail: row === 1 ? 1 : 0, wake: .1 };
        B.tf = p => f([p[0], p[1], p[2] + v]); T.house(B, { ...o, from: row === 1 ? Math.max(0, o.floors - 3) : 0 }); if (r(6) < .06) T.onion(B, [0, y + o.floors * 3.6, 4], 3, pick([C.gold, C.wall[3], C.wall[2]]), 10); B.tf = null;
      }
    }
  }
}

// ---- what stands on the quays and lies in the water, by kind of place
const across = (B, s, s0, y, sag, n, o) => { const a = beside(s, -1)(0, quay(s, -1) - .4), b = beside(s + rr(-3, 3), 1)(0, quay(s, 1) - .4); T.strung(B, [a[0], y + rr(-.6, .6), -(a[1] - s0)], [b[0], y + rr(-.6, .6), -(b[1] - s0)], sag, n, o); };
const inWay = (s, side, r = 3) => PLACES.some(p => (p.side === side || !p.side) && Math.abs(s - p.s) < p.r + r) || BRIDGES.some(b => Math.abs(b.s - s) < 5.5);
const under = s => s > TUNNEL[0] - 6 && s < TUNNEL[1] + 4;
function things(B, s0) {
  const step = 2.4;
  for (const side of [-1, 1]) for (let j = Math.ceil(s0 / step); j * step < s0 + CHUNK; j++) {
    const s = j * step, r = k => h2(j * 1.37 + side * 11, k + .5), kind = kindAt(s), f = frame(s, side, s0), q = quay(s, side); if (inWay(s, side) || under(s)) continue;
    seed(j * 71 + side); B.tf = f;
    const lamp = { sleep: 6, market: 6, back: 10, grand: 5, glass: 6, garden: 6, opera: 5, harbour: 7, heart: 5 }[kind], mod = ((j % lamp) + lamp) % lamp;
    if (mod === (side > 0 ? 1 : 3)) T.lamppost(B, [0, TOP, .55], kind === "back" ? 3.1 : 3.9, -1, kind === "sleep" ? .1 + .8 * r(1) : r(1) * .7, kind === "back" ? 1.05 : 1.7);
    else if (kind === "market") {
      if (r(2) < .46) T.stall(B, [0, TOP, 1.5], rr(-.1, .1), pick(C.wall)); else if (r(2) < .56) T.crates(B, [0, TOP, 1.2]);
      if (r(3) < .30) T.skiff(B, [rr(-.5, .5), 0, -1.5], Math.PI / 2 + rr(-.1, .1), r(4) < .7 ? 1 : 0);
    } else if (kind === "grand" || kind === "heart") {
      if (mod === 0) { T.pole(B, [0, 0, -.8], pick(C.wall), 1); T.pole(B, [1.6, 0, -1.0], pick(C.wall)); } if (r(3) < .16) T.skiff(B, [0, 0, -2.2], Math.PI / 2 + rr(-.15, .15), 0); if (r(2) < .14) T.tub(B, [0, TOP, q - .9], 2.6, true); if (r(5) < .03) T.steps(B, 0, 3);
    } else if (kind === "opera") { if (r(2) < .2) T.tub(B, [0, TOP, q - 1], 2.4, true); if (mod === 0) T.pole(B, [0, 0, -.8], C.wall[2], 1); }
    else if (kind === "back" || kind === "sleep") { if (r(2) < .16) T.tub(B, [0, TOP, Math.min(q - .4, 1)], 1.5, r(4) < .6); else if (r(2) < .24) T.crates(B, [0, TOP, .9]); if (r(3) < .15) T.skiff(B, [0, 0, -1.2], Math.PI / 2 + rr(-.08, .08), r(4) < .3 ? 1 : 0); if (r(5) < .05) T.steps(B, 0, 2.4); if (r(6) < .06) T.pole(B, [0, 0, -.6], pick(C.wall)); }
    else if (kind === "glass") { if (r(2) < .34) T.glassware(B, [0, TOP, 1.3], rr(-.2, .2)); else if (r(2) < .45) T.crates(B, [0, TOP, 1.4]); if (r(3) < .1) T.skiff(B, [0, 0, -1.7], Math.PI / 2, 1); }
    else if (kind === "garden") { B.ico([0, TOP + .5, 1.2], [1.5, .9, .8], 1, .1, pick(C.leaf)); if (r(2) < .3) { T.flowers(B, [0, TOP + 1.2, .9], 2); } if (r(3) < .30) { M.round(B, [0, TOP, rr(4, 8)], rr(5, 8), { pal: r(4) < .4 ? C.bloom.slice(0, 2) : C.leaf, det: 1 }); B.sway = 0; if (r(5) < .6) for (let i = 0; i < 3; i++) T.lantern(B, [rr(-1.6, 1.6), rr(4.5, 6), rr(4, 6)], .28, pick([0, 3]), pick(C.paper), R(), .3); } }
    else if (kind === "harbour") { if (mod % 3 === 0) T.bollard(B, [0, TOP, .7]); if (r(2) < .2) T.crates(B, [0, TOP, 2.4]); if (r(5) < .035) T.crane(B, [0, TOP, 1.2], 0); if (r(3) < .08) T.skiff(B, [0, 0, -2], Math.PI / 2, 1); }
    B.tf = null;
  }
  // what hangs across the water
  const L = look(s0 + CHUNK / 2);
  for (let j = Math.ceil(s0 / 5.6); j * 5.6 < s0 + CHUNK; j++) {
    const s = j * 5.6, kind = kindAt(s), r = h2(j, 7); if (under(s) || BRIDGES.some(b => Math.abs(b.s - s) < 5)) continue; seed(j * 13 + 5);
    if (kind === "market") across(B, s, s0, 9.6 + 1.6 * r, 1.5 + r, 12, { r: .4, kinds: r < .25 ? [3, 0] : [0, 1, 2], warm: .9, t: u => .15 + .8 * Math.abs(u - .5) });
    else if (kind === "back" && r < .5) { const a = frame(s, -1, s0)([0, 7.2 + r * 5, quay(s, -1) - .1]), b = frame(s + rr(-4, 4), 1, s0)([0, 7.4 + r * 4, quay(s, 1) - .1]); T.washing(B, a, b, .8, 9 + Math.floor(r * 8)); }
    else if (kind === "back" && r > .86) across(B, s, s0, 8.4, 1.2, 6, { r: .28, kinds: [0, 3], cols: [C.moon, C.paper[2]], warm: .5 });
    else if ((kind === "opera" && r < .35) || (kind === "glass" && r < .3)) across(B, s, s0, 12, 2.6, 15, { r: .34, kinds: [0], cols: kind === "glass" ? C.glass : C.lamp, warm: .5 });
    else if (kind === "heart" && r < .4 && s < END - 150) across(B, s, s0, 14, 3, 17, { r: .4, kinds: [0, 3], warm: .6 });
  }
  if (L.garden > .4) garden(B, s0); if (L.harbour > .3) harbour(B, s0);
}
/** Rafts with gardens, lilies with candles. The boat keeps to the middle. */
function garden(B, s0) {
  for (let j = Math.ceil(s0 / 19); j * 19 < s0 + CHUNK; j++) {
    const side = j % 2 ? 1 : -1, s = j * 19 + 5 * h2(j, 1), hw = halfWidth(s); if (hw < 18) continue; seed(j * 37);
    const r = rr(3, 4.4), x = centre(s) + side * lerp(r + 6.6, hw - r - 1.5, h2(j, 2) ** 1.4); T.island(B, [x, 0, -(s - s0)], r, Math.floor(h2(j, 3) * 3));
    for (let k = 0; k < 9; k++) { const u = centre(s + 8) + rr(-1, 1) * (hw - 2), z = -(s - s0) + rr(-8, 8); if (Math.abs(u - centre(s0 - z)) < 6.4 || Math.hypot(u - x, z + s - s0) < r + .8) continue; for (let q = 0; q < 4; q++) M.lily(B, [u + rr(-1, 1), .08, z + rr(-1, 1)], rr(.35, .6), q === 0); if (k % 4 === 1) T.swan(B, [u + 1.6, 0, z + 1.4], rr(0, 6.28)); if (R() < .6) { T.shine(B, R(), () => B.ico([u, .3, z], [.12, .2, .12], 0, 0, C.lamp[2], [2.6, 0, .3])); } }
  }
}
/** Great ships on both sides of the way, and lights that float. */
function harbour(B, s0) {
  for (let j = Math.ceil((s0 - 24) / 58); j * 58 + 24 < s0 + CHUNK; j++) for (const side of [-1, 1]) {
    const s = j * 58 + 24 + (side > 0 ? 25 : 0) + 6 * h2(j, side + 4); if (s < s0 || s >= s0 + CHUNK || halfWidth(s - 18) < 31 || halfWidth(s + 18) < 31 || h2(j, side * 3) < .12 || places(s - 52, s + 34).some(p => p.kind === "light" && p.side === side)) continue;
    seed(j * 53 + side); const g = centre(s + 1) - centre(s - 1); T.ship(B, [centre(s) + side * (17.5 + 5 * h2(j, side + 8)), 0, -(s - s0)], -Math.atan(g / 2) + (h2(j, side) < .5 ? 0 : Math.PI) + rr(-.08, .08), pick([C.wall[0], C.wall[3], C.wall[4], C.wall[7], C.brick[1], C.wall[1]]), h2(j, side + 2) < .5);
  }
  for (let j = Math.ceil(s0 / 27); j * 27 < s0 + CHUNK; j++) { const s = j * 27, side = j % 2 ? 1 : -1; if (halfWidth(s) < 30) continue; seed(j); T.buoy(B, [centre(s) + side * 8.4, 0, -(s - s0)], side > 0 ? C.wall[0] : C.wall[3]); }
}

// ---- the big things themselves
function pieces(t) {
  const { B, s0, s1 } = t;
  for (const p of PLACES) {
    if (p.kind === "tunnel") { tunnel(B, s0, s1); continue; }
    if (p.s < s0 || p.s >= s1) continue;
    seed(Math.round(p.s)); const s = p.s, f = p.side ? frame(s, p.side, s0) : null, q = p.side ? quay(s, p.side) : 0, back = v0 => o => f([o[0], o[1], o[2] + v0]);
    if (p.kind === "moon") { const y = 25, z = -(s - s0); within(B, T.set(centre(s), y, z, .2), () => T.paperMoon(B)); for (const e of [-1, 1]) { const q = beside(s, e)(0, 6), top = [q[0], 15, -(q[1] - s0)]; T.strung(B, [centre(s) + e * 8, y - 1.5, z], top, 1.5, 9, { warm: 0, r: .34 }); T.strung(B, [centre(s) + e * 5, y + 6, z], [top[0], 17, top[2] - 5], 1, 8, { warm: 0, r: .3 }); } for (const e of [-8, 8]) warm(B, [centre(s) + e, 9, z], 2); }
    else if (p.kind === "gate") T.marketGate(B, edge(s, -1), edge(s, 1), -(s - s0));
    else if (p.kind === "church") { B.tf = back(4.2); T.church(B); }
    else if (p.kind === "opera") { B.tf = back(5.2); T.opera(B); B.tf = null; within(B, o => f([o[0], o[1], o[2] - 7.4]), () => within(B, T.set(0, 0, 0, .55, .86), () => T.shell(B))); }
    else if (p.kind === "palms") { B.tf = back(q - 3); T.palmhouse(B); }
    else if (p.kind === "light") { B.tf = back(1); T.lighthouse(B, [0, 0, 2]); }
    else if (p.kind === "mural") { B.tf = back(q); within(B, T.set(9, 0, 9, .98), () => T.mural(B)); T.tub(B, [-6, TOP, 9], 4.2, true); T.tub(B, [-14, TOP, 8], 3.6, true); for (const u of [-17, -4]) T.lamppost(B, [u, TOP, .5], 3.4); for (let i = 0; i < 3; i++) within(B, T.set(-16 + i * 7, 0, 15), () => T.house(B, { w: 6.8, floors: 4, fh: 3.4, wall: pick(C.wall), shape: pick(ROOFS), shutter: pick(C.wall) })); }
    else if (p.kind === "square") { B.tf = back(q); T.fountain(B, [0, TOP, 3.2]); for (const u of [-10, -6, 6, 10]) T.tub(B, [u, TOP, 1.5 + Math.abs(u) * .3], 3.6, true); for (const u of [-1, 1]) { within(B, T.set(u * 12, 0, 8, u * .5), () => T.house(B, { w: 9, d: 7, floors: 4, fh: 3.6, wall: pick(C.wall), shape: pick(["step", "bell"]), shop: 1, awning: pick(C.wall), balcony: 2 })); } within(B, T.set(0, 0, 12), () => T.house(B, { w: 13, d: 8, floors: 4, fh: 4.2, wall: pick(C.noble), shape: "flat", arch: 1, arcade: 1, balcony: 2, jet: 0 })); for (let i = 0; i < 5; i++) T.strung(B, [Math.cos(i * 1.257) * 9, 8.5, 4 + Math.sin(i * 1.257) * 6], [0, 11.5, 4], 1.2, 7, { warm: .4, r: .3 }); }
    else if (p.kind === "canal") {      // a side canal, seen in passing
      B.tf = f; const n = 9; for (let i = 0; i < n; i++) { const a = 1 + i * 6, b = a + 6; B.quad([-3.6, -.02, a], [3.6, -.02, a], [3.6, -.02, b], [-3.6, -.02, b], [.012, .035, .085], [0, .9, 0]); T.shine(B, .2 + R() * .6, () => { for (let k = 0; k < 3; k++) { const u = rr(-2.8, 2.8), v = rr(a, b), h = rr(.8, 2.4); B.quad([u - .16, .02, v - h], [u + .16, .02, v - h], [u + .1, .02, v + h], [u - .1, .02, v + h], pick(C.lamp), [rr(.25, .6), 0, 0]); } }); for (const e of [-1, 1]) { B.quad([e * 3.6, -.5, a], [e * 3.6, -.5, b], [e * 3.6, TOP, b], [e * 3.6, TOP, a], pick(C.stone)); B.quad([e * 3.6, TOP, a], [e * 3.6, TOP, b], [e * 5, TOP, b], [e * 5, TOP, a], pick(C.pave)); } }
      for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const w = 6.4, v = q + 4.6 + i * 6.5; within(B, o => [e * (4.8 + o[2]), o[1], v + e * o[0]], () => T.house(B, { w, d: 7, floors: 3 + Math.floor(R() * 2), wall: pick(C.wall), shape: pick(ROOFS), shutter: R() < .5 ? pick(C.wall) : null, detail: i < 3 ? 2 : 1, lean: 0 })); if (i % 2) T.lamppost(B, [e * 4.2, TOP, v], 3.2, -1); }
      T.arch(B, -3.6, 3.6, 1.7, { wide: 2.6, rise: 2.5, lamps: 0 }); T.arch(B, -3.6, 3.6, 24, { wide: 2.4, rise: 3, lamps: 0 }); within(B, T.set(0, 0, 50), () => T.house(B, { w: 12, d: 6, floors: 4, wall: C.wall[1], shape: "bell", detail: 1 }));
      for (const v of [9, 15, 30]) T.strung(B, [-4.7, 8, q + v], [4.7, 8.4, q + v + 1], .8, 4, { r: .3, warm: .5 }); T.skiff(B, [-2.2, 0, q + 8], 0, 0);
    }
    B.tf = null;
  }
  for (const b of BRIDGES) {
    if (b.s < s0 || b.s >= s1) continue; seed(b.i * 97 + 3); const x0 = edge(b.s, -1) - .3, x1 = edge(b.s, 1) + .3, z = -(b.s - s0);
    if (b.kind === "grand") T.shopBridge(B, x0, x1, z); else T.arch(B, x0, x1, z, { wide: b.kind === "market" ? 3.6 : 2.8, rise: 6.4, badge: 1, lit: b.kind === "market", col: b.kind === "glass" ? C.brick : b.kind === "market" ? [C.wall[0], C.wall[1], C.wall[0]] : C.stone, rail: b.kind === "back" && b.i % 2, t: .6 });
  }
}
/** Under the old wall: a long dark arch. The grand canal begins behind it. */
function tunnel(B, s0, s1) {
  const [a, b] = TUNNEL, step = 4, n = 10;
  for (let s = Math.max(a, s0); s < Math.min(b, s1); s += step) {
    const e = s + step, arc = (q, k) => { const w = halfWidth(q) + .4, c = centre(q), t = Math.PI * k / n; return [c + Math.cos(t) * w, -.7 + Math.sin(t) * 7.9, -(q - s0)]; };
    for (let k = 0; k < n; k++) { B.ao = .65; B.quad(arc(s, k), arc(e, k), arc(e, k + 1), arc(s, k + 1), pick(C.stone)); B.ao = 1; }
    if (Math.round((s - a) / step) % 6 === 4) for (const side of [-1, 1]) { const w = halfWidth(s) - .4, p = [centre(s) + side * w * .86, 4.6, -(s - s0)]; T.lantern(B, p, .26, 1, C.lamp[1], .2, 0, 2.0); warm(B, [p[0] - side * .6, 4.2, p[2]], 2.2); }
    for (const side of [-1, 1]) { const x = centre(s) + side * (halfWidth(s) + .4), x2 = centre(e) + side * (halfWidth(e) + .4); B.quad([x, 7.4, -(s - s0)], [x2, 7.4, -(e - s0)], [x2 + side * 16, 7.4, -(e - s0)], [x + side * 16, 7.4, -(s - s0)], C.pave[2]); }
    B.quad([centre(s) - halfWidth(s), 7.5, -(s - s0)], [centre(s) + halfWidth(s), 7.5, -(s - s0)], [centre(e) + halfWidth(e), 7.5, -(e - s0)], [centre(e) - halfWidth(e), 7.5, -(e - s0)], C.pave[1]);
  }
  for (const [s, face] of [[a, 1], [b - .01, -1]]) {      // the wall at either end, with houses on its back
    if (s < s0 || s >= s1) continue; const c = centre(s), w = halfWidth(s) + .4, z = -(s - s0); seed(Math.round(s)); const rim = k => { const t = Math.PI * k / 14; return [c + Math.cos(t) * w, -.7 + Math.sin(t) * 7.9, z]; }, out = k => { const t = Math.PI * k / 14; return [c + clamp(Math.cos(t) * 1.5, -1, 1) * (w + 11), k > 0 && k < 14 ? Math.min(9, -.7 + Math.sin(t) * 26) : -.7, z]; };
    for (let k = 0; k < 14; k++) B.quad(rim(k), rim(k + 1), out(k + 1), out(k), pick(C.stone)); for (let k = 0; k < 14; k++) { const g = q => [q[0], q[1], z + face * .25], m = p => [c + (p[0] - c) * 1.06, p[1] * 1.08 + .1, z + face * .25]; B.quad(g(rim(k)), g(rim(k + 1)), m(rim(k + 1)), m(rim(k)), pick(C.noble)); }
    B.box([c, 9.2, z], [w * 2 + 23, .6, 1.4], C.trim); for (let i = 0; i < 6; i++) within(B, T.set(c + (i - 2.5) * 6.7, 8.2, z - face * .5, face > 0 ? Math.PI : 0), () => T.house(B, { w: 6.6, d: 7, floors: 2 + Math.floor(R() * 2), wall: pick(C.wall), shape: pick(ROOFS), shutter: pick(C.wall), wake: .1 }));
    T.lantern(B, [c, 6.7, z + face * .6], .8, 3, C.moon, .1, 0, 1.5); warm(B, [c, 6, z + face * 2], 2.4); for (const e of [-1, 1]) { T.lantern(B, [c + e * (w - .5), 5.6, z + face * .7], .4, 1, C.lamp[0], .2, 0, 2.2); warm(B, [c + e * (w - 1), 5, z + face * 1.8], 2.4); }
  }
}

function scenery(t) {
  const { B, s0, index } = t; B.lights = []; B.jit = .045;
  quays(B, s0); streets(B, s0, index); things(B, s0); pieces(t);
  B.tf = null; T.bake(B); B.lights = null;
}

// ---- the people. Drawn in the actors, but where they stand is part of the place
const BUSY = { sleep: .05, market: .8, back: .06, grand: .85, glass: .4, garden: .25, opera: 1.0, harbour: .5, heart: 1.7 };
/** Everyone who stands in one stretch: { x, y, s, kind (0 to 2), id }. */
export function crowd(index) {
  const s0 = index * CHUNK, out = []; let id = index * 1000;
  const add = (x, y, s, r, size = 1) => out.push({ x, y, s, kind: r < .18 ? 2 : r < .6 ? 1 : 0, id: id++, size });
  if (index < 0) return out;
  for (const side of [-1, 1]) {
    const n = Math.round(CHUNK * 2.2);
    for (let i = 0; i < n; i++) {
      const r = k => h2(index * 9.7 + i * 1.31 + side * 5, k + .3), s = s0 + r(1) * CHUNK, kind = kindAt(s), q = quay(s, side); if (r(2) > BUSY[kind] * smooth(-300, 900, s) / 2.2 * (kind === "heart" ? 1.2 : 1) || inCanal(s, side) || under(s)) continue;
      const v = kind === "market" ? (r(3) < .5 ? rr0(.35, .7, r(4)) : rr0(2.6, q - .3, r(4))) : rr0(.4, Math.min(q - .6, kind === "heart" ? 4.6 : 3), r(4) ** 1.5), p = beside(s, side)(0, v); add(p[0], TOP, p[1], r(5));
    }
    for (const l of lots(index, side)) { const o = plan(l); if (o.balcony && !["garden", "glass"].includes(l.kind)) { const f = beside(l.s, side), m = 1 + Math.floor(l.r(30) * 3); for (let i = 0; i < m; i++) { const p = f((i - (m - 1) / 2) * 1.0, l.v - (o.jet ?? .13) * o.balcony - .55); add(p[0], TOP + o.balcony * o.fh, p[1], l.r(31 + i)); } } }
  }
  for (const b of BRIDGES) if (b.s >= s0 && b.s < s0 + CHUNK) { const big = b.kind === "grand", x0 = edge(b.s, -1) - .3, x1 = edge(b.s, 1) + .3, a = (x1 - x0) / 2 + 4.2, n = big ? 26 : b.kind === "market" ? 14 : b.kind === "back" ? 2 : 6; for (let i = 0; i < n; i++) { const u = lerp(-.82, .82, (i + .6 * h2(b.i, i)) / n); for (const e of big ? [-1, 1] : [h2(i, b.i) < .8 ? -1 : 1]) add((x0 + x1) / 2 + u * a, T.deckAt(u, big ? 9 : 6.4), b.s + e * (big ? 3.55 : .95), h2(b.i + i, 8)); } }
  for (const p of PLACES) if (p.s >= s0 && p.s < s0 + CHUNK) { const f = p.side ? beside(p.s, p.side) : null, put = (u, y, v, r) => { const q = f(u, v); add(q[0], y, q[1], r); }; if (p.kind === "opera") for (let i = 0; i < 64; i++) { const k = i % 4; put(lerp(-18, 18, h2(i, 3)), TOP - .2 + k * .42, 1.9 + k * 1.05, h2(i, 5)); } if (p.kind === "opera") for (let i = 0; i < 5; i++) { const q = f((i - 2) * 1.5 - 2.4, -10.2 + .7 * Math.abs(i - 2)); add(q[0], .95, q[1], i === 2 ? .3 : i % 2 ? .9 : .4, i === 2 ? 1.45 : 1.2); } if (p.kind === "church") for (let i = 0; i < 26; i++) put(lerp(-10, 10, h2(i, 3)), TOP + .55 + .3 * (i % 3), 1.9 + .9 * (i % 3), h2(i, 5)); if (p.kind === "square") for (let i = 0; i < 34; i++) put(lerp(-13, 13, h2(i, 3)), TOP, lerp(.6, 7, h2(i, 9)), h2(i, 5)); }
  return out;
}
const rr0 = (a, b, r) => a + (b - a) * r;

// ---- the light: a night that never gets dark, warmer or colder from quarter to quarter
const SKY = {
  sleep: { sky: [[.15, .16, .34], [.085, .10, .27], [.032, .05, .17], [.010, .016, .075]], sunCol: [.15, .22, .44], glow: [.04, .04, .10], amb: 0.44, haze: 1.15, lamp: 2.6, stars: 1 },
  market: { sky: [[.62, .25, .22], [.32, .15, .30], [.085, .065, .23], [.016, .018, .095]], sunCol: [.26, .26, .46], glow: [.22, .08, .03], amb: 0.57, haze: 1.0, lamp: 2.0, stars: .5 },
  back: { sky: [[.085, .165, .27], [.055, .11, .235], [.024, .050, .150], [.007, .015, .065]], sunCol: [.18, .32, .54], glow: [.02, .06, .1], amb: 0.62, haze: 1.6, lamp: 2.9, stars: 1 },
  grand: { sky: [[.42, .21, .38], [.21, .13, .38], [.055, .06, .25], [.011, .018, .095]], sunCol: [.28, .30, .56], glow: [.16, .06, .10], amb: 0.61, haze: .85, lamp: 2.1, stars: .8 },
  glass: { sky: [[.66, .25, .12], [.32, .12, .20], [.085, .06, .20], [.014, .018, .085]], sunCol: [.28, .24, .42], glow: [.30, .10, .02], amb: 0.55, haze: 1.15, lamp: 2.0, stars: .5 },
  garden: { sky: [[.17, .30, .34], [.085, .17, .31], [.032, .07, .20], [.009, .018, .085]], sunCol: [.24, .38, .52], glow: [.04, .09, .10], amb: 0.66, haze: 1.0, lamp: 2.4, stars: 1 },
  opera: { sky: [[.50, .15, .28], [.28, .10, .33], [.09, .05, .24], [.014, .014, .085]], sunCol: [.32, .24, .50], glow: [.22, .05, .10], amb: 0.59, haze: .8, lamp: 2.0, stars: .6 },
  harbour: { sky: [[.26, .24, .50], [.14, .16, .42], [.045, .07, .26], [.010, .018, .095]], sunCol: [.28, .34, .62], glow: [.08, .07, .16], amb: 0.66, haze: .75, lamp: 2.4, stars: 1 },
  heart: { sky: [[.74, .34, .18], [.38, .17, .30], [.10, .07, .25], [.016, .018, .095]], sunCol: [.30, .28, .50], glow: [.28, .11, .04], amb: 0.58, haze: .72, lamp: 1.9, stars: .6 },
}, DUSK = { sky: [[.80, .30, .20], [.42, .16, .27], [.12, .085, .29], [.022, .030, .14]], sunCol: [.62, .30, .34], glow: [.55, .19, .08], amb: .50, haze: .68, lamp: 1.6, stars: .25 }, SUN = [.52, .55, -.42];
const mixed = (l, table) => { const out = { sun: SUN }; for (const k of KINDS) { const w = l[k], m = table[k]; if (!w) continue; for (const f of ["amb", "haze", "lamp", "stars"]) out[f] = (out[f] || 0) + m[f] * w; for (const f of ["sunCol", "glow"]) out[f] = m[f].map((v, i) => (out[f]?.[i] || 0) + v * w); out.sky = m.sky.map((c, j) => c.map((v, i) => (out.sky?.[j]?.[i] || 0) + v * w)); } return out; };
function light(s) {
  let i = 0; while (i + 1 < PLAN.length && PLAN[i + 1].s <= s) i++; const near = [PLAN[i], PLAN[i + 1] ?? PLAN[i]].map(p => CAST[p.s / U] ?? [1, 1, 1]), to = PLAN[i + 1] ? smooth(PLAN[i + 1].s - BLEND, PLAN[i + 1].s, s) : 0, cast = near[0].map((v, j) => lerp(v, near[1][j], to));
  const m = mixed(look(s), SKY), k = .85 * Math.max(smooth(3800 * U, 4050 * U, s) * smooth(4720 * U, 4500 * U, s), smooth(11600 * U, 11800 * U, s) * smooth(12500 * U, 12300 * U, s));      // two late dusks, both on the grand canal
  m.sky = m.sky.map((c, j) => c.map((v, q) => v * lerp(1, cast[q], [1, 1, .7, .4][j])));
  if (k <= 0) return m;
  const l = (a, b) => (Array.isArray(a) ? a.map((v, i) => l(v, b[i])) : lerp(a, b, k)); for (const f of ["sky", "sunCol", "glow", "amb", "haze", "lamp", "stars"]) m[f] = l(m[f], DUSK[f]); return m;
}

// ---- what the city asks for. Its own wishes are hard pulls with threefold points; the quiet streets ask for the opposite
const ASKS = [      // [metre, kind, type, n, call, done, what the voice says]
  [282, "wake", "strong", 5, "5 strong pulls ×3", "The whole market!", "They made lanterns when she stopped coming. Wake them. Five strong ones."],
  [1125, "show", "strong", 5, "5 strong pulls ×3", "They love you!"],
  [1790, "quiet", "soft", 5, "5 slow returns", "There she is", "Slow now. Watch what she does."],
  [2290, "forge", "strong", 6, "Feed the fire! 6 strong", "What a blaze!"],
  [2880, "dragon", "even", 6, "Row to the drums: 6", "It dances!", "A paper dragon. It only dances if you keep time."],
  [3440, "quiet", "soft", 5, "5 slow returns", "Listen"],
  [4085, "race", "strong", 8, "Race them! 8 strong ×3", "First!", "Racing crews. You don't have to win."],
  [4890, "aria", "even", 6, "6 strokes in time", "Bravo!", "They are singing to her. Keep the time."],
  [5085, "show", "strong", 5, "Encore! 5 strong ×3", "Bravissimo!"],
  [5600, "quiet", "soft", 5, "5 slow returns", "There she is"],
  [6020, "fire", "strong", 7, "7 strong pulls ×3", "What a night!"],
  [7110, "show", "strong", 6, "6 strong pulls ×3", "More! More!"],
  [7650, "glide", "rest", 6, "Oars still. Glide", "All of them", "Take your hands off the evening. Just glide."],
  [8330, "dragon", "even", 8, "Row to the drums: 8", "It dances!"],
  [8960, "quiet", "soft", 5, "5 slow returns", "There she is"],
  [9480, "aria", "even", 6, "6 strokes in time", "Bravo!"],
  [9690, "show", "strong", 7, "Encore! 7 strong ×3", "Bravissimo!"],
  [9980, "globe", "hold", 6, "6 pulls, all the same", "A moon of glass!", "They blow glass moons. It needs six pulls, all alike."],
  [10560, "fire", "strong", 8, "8 strong pulls ×3", "What a night!"],
  [11360, "quiet", "soft", 6, "6 slow returns", "There she is"],
  [11805, "race", "strong", 9, "Race them! 9 strong ×3", "Champion!"],
  [12600, "glide", "rest", 6, "Oars still. Glide", "All of them"],
  [13720, "quiet", "soft", 6, "6 slow returns", "Almost", "Slowly. While it is still quiet."],
].map(([m, kind, type, n, call, done, say]) => ({ s: m * U, kind, type, n, call, done, say, points: type === "strong" ? 450 : undefined }));
export const LAST = END - 322, BREAK = END - 96;      // the last wish of the city, and where the rope has to break at the latest
ASKS.push({ s: LAST, kind: "last", type: "strong", n: 8, call: "8 strong pulls ×3", done: " ", points: 0, seconds: 90 });
/** Where the racing crews row beside you, and where the paper dragon walks along: [from, to], in units. */
export const RACES = [[4030, 4430], [11745, 12200]].map(r => r.map(m => m * U)), DRAGONS = [[2840, 3170], [8290, 8690]].map(r => r.map(m => m * U));
export const CHILD = 2662 * U, GLOBE = 10128 * U;

const city = defineWorld({
  id: "city", name: "Lantern City", metres: 15000, centre, halfWidth, scenery, light, horizon: false, rise: .07,
  kept: s => s > END - 330 || PLACES.some(p => (p.kind === "tunnel" || p.kind === "gate" || p.kind === "opera") && Math.abs(s - p.s) < p.r),
  water: [[.10, .16, .24], [.030, .070, .150], [.010, .024, .070]], view: { pitch: -.105, fov: 46 },
  marks: ["Cat", "Bell", "Clock", "Swan", "Fiddler's", "Mirror", "Salt", "Baker's", "Curtain", "Ember", "Rope", "Star", "Flag", "Candle", "Hook"], markWord: "Tower",
  boost: { name: "Encore", call: "3 big pulls!" },
  challenges: (s0, s1) => ASKS.filter(c => c.s >= s0 && c.s < s1),
  before: [        // what the menu says until you have rowed this far
    [0, "A whole city, half asleep. It has had no moon for a long time, so it learned to make lanterns."],
    [1000, "They have seen her now. Every window on the grand canal is open."],
    [3300, "They cheer when you pull hard. She does not like the noise. You do, a little."],
    [5800, "There is a tower in the middle of the city. It looks like a lamp post without a lamp."],
    [8800, "They have offered you a house on the water. With a hook beside the door."],
    [11700, "She is quieter every evening. The city is louder. You sleep very well here."],
    [14000, "Tomorrow they want to thank you, at the great tower. They say to bring her."],
  ],
  beats: [
    { at: 3, say: "Quiet. They are asleep." }, { at: 78, say: "There. A window. One more pull." }, { at: 640, say: "Paper moons. Everybody has one." }, { at: 893, say: "Mind your head. It gets loud after this." },
    { at: 978, do: "hello" }, { at: 1045, say: "Well. That is a lot of people." }, { at: 1430, say: "Don't bow. You are rowing." }, { at: 1585, say: "See the big tower? A lamp post. They forgot the lamp." }, { at: 2040, say: "Cats never clap. Sensible animals." },
    { at: CHILD / U + 14, say: "A child let go of a light. It is following you." }, { at: 3640, say: "Nobody claps in a garden. Hear her?" }, { at: 4434, say: "Oars up. That is how rowers say it." }, { at: 5310, say: "You noticed she is dim. I hope you noticed." },
    { at: 5497, say: "Old painting. Look at the small one, holding half a rope." }, { at: 6480, say: "Best score of your life, I expect." }, { at: 6840, say: "You could stay. They would name a bridge after you." }, { at: 8120, say: "They clap for you. She pays for it." },
    { at: 9240, say: "There. That was her, not the lanterns." }, { at: 10150, say: "Pretty. Not her." }, { at: 11240, say: "It takes her longer now. Coming back." }, { at: 13590, say: "Same tower, same hook. They took very good care of her." },
    { at: 14110, say: "That hook is for her. They have polished it." }, { at: 14330, say: "Theirs is brighter than her now. Look behind you." }, { at: 14640, say: "I know what it is like, wanting to." },
  ],
  after: { crossing: "dark" },      // and nobody says anything
});
export default city;
