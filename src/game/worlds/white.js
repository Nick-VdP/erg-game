// World 6. The White: a frozen sea where everything stays as it was left.
import { R, clamp, fbm, h2, hex, lerp, mix3, noise, pick, rr, seed, smooth } from "../maths.js";
import { UNITS_PER_METRE as U, defineWorld, spread } from "../course.js";
import * as M from "../models.js";
import * as I from "./white-models.js";
const { PAL } = I;

export const END = 15000 * U, EDGE = 14915 * U;

// ---- one kind of place after another, from a rowed metre on
const PLAN = [
  [0, "snow"], [170, "waves"], [700, "glass"], [1120, "waves"], [1860, "harbour"], [2720, "snow"], [3230, "glass"], [4330, "bergs"], [5040, "flowers"], [5620, "snow"], [6080, "ridges"], [6560, "bergs"], [7080, "needles"], [7620, "snow"], [8150, "yard"], [8780, "glass"],
  [10560, "snow"], [11120, "flowers"], [11640, "snow"], [12120, "waves"], [13040, "glass"], [13360, "bergs"], [13860, "ridges"], [14420, "snow"], [16000, "snow"],
].map(([m, kind]) => ({ s: m * U, kind }));
/** The kind of place at s, the next one, and how far it has turned into that. */
export function at(s) { let i = 0; while (i < PLAN.length - 2 && PLAN[i + 1].s - 34 <= s) i++; const a = PLAN[i], b = PLAN[i + 1]; return { a: a.kind, b: b.kind, t: smooth(b.s - 34, b.s + 34, s), i }; }
export const kindAt = s => { const k = at(s); return k.t > .5 ? k.b : k.a; };
const blend = (table, s) => { const k = at(s); return lerp(table[k.a], table[k.b], k.t); };

// ---- places of the story
export const BIRDS = 330 * U, BOLT = 1640 * U, BEAM = 2570 * U, WHALE = 3930 * U, WALL = 6450 * U, CAVE = [6750 * U, 6870 * U], YARD = 8480 * U, HERE = 10000 * U, SUN = [10930 * U, 11085 * U], HERD = 11760 * U, GREAT = 12900 * U;
export const PODS = spread([862, 905, 3340, 13110, 13150, 13215, 13262]), FALLS = spread([4400, 4436, 4478, 4640, 4668, 4697, 4730, 4766, 4800, 4920, 13390, 13450, 13476, 13505, 13540, 13574, 13610, 13650, 13700, 13760]), FLAGS = spread([262, 1905, 2010, 2130, 2262, 2385, 2492, 2790, 2905, 3050, 5700, 5812, 5930, 7700, 7850, 10650, 10800, 11700, 14460, 14580]);
/** Everyone who ever towed her left a boat. The great ones stand at every 1000 metres; the others lie in between. */
export const BOATS = [];
for (let k = 0; k < 9; k++) BOATS.push({ s: (k + 1) * 1000 * U + 12, side: k % 3 === 1 ? 1 : -1, d: k === 5 ? 9.4 : 8.4, kind: k, turn: [.3, -.42, .5, .25, -.3, .22, .45, -.35, .55][k], lean: [.05, -.08, .06, .10, .02, -.05, .05, .09, 0][k], great: true });
for (const [m, kind] of [[1330, 0], [1790, 1], [2330, 1], [2850, 2], [3190, 2], [3620, 1], [4290, 3], [4690, 3], [5340, 3], [5760, 4], [6210, 4], [6640, 5], [7270, 6], [7660, 6], [7880, 7], [8860, 7]]) BOATS.push({ s: m * U, side: h2(m, 1) < .5 ? -1 : 1, d: 8.6 + 2 * h2(m, 2), kind, turn: (h2(m, 3) - .5) * 1.4, lean: (h2(m, 4) - .5) * .4 });
for (let i = 0; i < 30; i++) { const s = 8190 * U + i * 37 + 12 * h2(i, 5), side = i % 2 ? 1 : -1; BOATS.push({ s, side, d: 9 + 13 * h2(i, 6) + (i % 4 > 1 ? 5 : 0), kind: [1, 2, 3, 6, 7, 1, 7, 6, 4, 3, 5, 2][Math.floor(h2(i, 7) * 12)], turn: (h2(i, 8) - .5) * 2.2, lean: (h2(i, 9) - .5) * .5 }); }
BOATS.sort((a, b) => a.s - b.s).forEach((b, i) => { b.id = i; });
export const boatsIn = (s0, s1) => BOATS.filter(b => b.s >= s0 && b.s < s1);
const SHIPS = [[1925, -1, 27, 2, .10, 15.5], [2052, 1, 24, 2, -.13, 16], [2150, -1, 34, 3, .06, 16.5], [2262, 1, 30, 2, .16, 16], [2352, -1, 25, 2, -.10, 15], [2450, 1, 36, 3, .08, 17], [2600, -1, 28, 2, .20, 16]];
/** Houses along the quays, their fronts to the ice. */
export const HOUSES = []; for (const side of [-1, 1]) for (let i = 0; i < 34; i++) { const s = 1885 * U + i * 24.4 * (1 + .02 * side), row = i % 5 === 2 ? 1 : 0; if (Math.abs(s - BEAM) > 24 || side < 0) HOUSES.push({ s, side, d: 9 + 9 * row + 3 * h2(i, side + 3), size: lerp(.92, 1.35, h2(i, side + 5)), col: Math.floor(h2(i, side + 7) * 4), turn: side * -Math.PI / 2 + (h2(i, side + 9) - .5) * .3, id: HOUSES.length }); }

// ---- the course: wide, slow bends, and straight where you should look at something else
const bends = s => 32 * Math.sin(s / 171 + 2.2) + 13 * Math.sin(s / 79 + .7), ahead = [[HERE + 60, 320, 330], [GREAT + 30, 260, 230], [EDGE + 260, 640, 460]];
const centre = s => { let x = bends(s); for (const [q, reach, flat] of ahead) { const k = q > EDGE ? smooth(q - reach - flat, q - flat, s) : smooth(reach + 120, reach - 100, Math.abs(s - q)); if (k > 0) x = lerp(x, bends(q > EDGE ? EDGE - 330 : q), k); } return x; };
const WIDE = { snow: 14, waves: 11, glass: 96, bergs: 10.5, harbour: 24, flowers: 12.5, needles: 13, ridges: 10.5, yard: 25 };
const halfWidth = s => {
  const i = at(s).i, near = (b, w0, w1) => lerp(WIDE[w0], WIDE[w1], smooth(b - 75, b + 75, s)); let w = near(PLAN[i + 1].s, PLAN[i].kind, PLAN[i + 1].kind); if (i && s < PLAN[i].s + 75) w = near(PLAN[i].s, PLAN[i - 1].kind, PLAN[i].kind);
  w += w < 40 ? 3.2 * (noise(s / 38, 5) - .4) : 26 * (noise(s / 90, 6) - .5); w = lerp(w, 92, smooth(GREAT - 330, GREAT - 170, s) * smooth(13200 * U, 13040 * U, s)); return lerp(w, 150, smooth(EDGE - 440, EDGE - 190, s));
};
/** Toward the edge the ice rises like a ramp, so that nothing but sky is seen behind it. */
const waterY = s => 13 * smooth(EDGE - 520, EDGE + 40, s) ** 1.4;
const SNOW = { snow: .62, waves: .40, glass: .12, bergs: .26, harbour: .46, flowers: .52, needles: .30, ridges: .50, yard: .5 };
/** How much snow lies on the ice (0 to 1), or below zero: how clear it is, down to the bottom. */
const dry = s => { const clear = Math.max(smooth(WHALE - 170, WHALE - 60, s) * smooth(WHALE + 330, WHALE + 220, s) * .8, smooth(HERE - 90, HERE - 20, s) * smooth(HERE + 420, HERE + 330, s)), still = smooth(9000 * U, 9120 * U, s) * smooth(10500 * U, 10400 * U, s); return lerp(blend(SNOW, s) * (1 - .8 * still), -1, clear); };
const kept = s => Math.abs(s - WHALE) < 200 || (s > 9150 * U && s < 10500 * U) || Math.abs(s - GREAT) < 220 || Math.abs(s - WALL) < 60 || s > EDGE - 120;

// ---- the ground
const crest = t => (t < .3 ? (t / .3) ** 1.3 : (1 - (t - .3) / .7) ** 2.2);      // steep toward you, a long back behind
const LAND = {
  snow: (x, s, d) => smooth(.6, 12, d) * (1.5 * noise(x * .05 + s * .03, s * .05) + .55 * Math.abs(noise(x * .16 + s * .11, s * .05) * 2 - 1)) + smooth(16, 110, d) * 13 * fbm(x * .013, s * .013),
  waves: (x, s, d, side) => { const q = (s + side * d * .5 + 14 * noise(x * .03, s * .03)) / 31, i = Math.floor(q), a = 2.2 + 8 * h2(i, side + 60); return smooth(.3, 11, d) * a * crest(q - i) + smooth(30, 120, d) * 9 * noise(x * .02, s * .02); },
  glass: (x, s, d) => smooth(1, 30, d) * 3 * noise(x * .05, s * .05),
  bergs: (x, s, d) => smooth(.5, 5, d) * (1.4 + 2.4 * noise(x * .1, s * .1)) + smooth(14, 60, d) * 24 * fbm(x * .02, s * .02),
  harbour: (x, s, d) => 1.1 * smooth(.2, .9, d) + smooth(24, 100, d) * 20 * fbm(x * .016 + 4, s * .016),
  yard: (x, s, d) => smooth(.5, 10, d) * 1.6 * noise(x * .07, s * .07) + smooth(16, 100, d) * 16 * fbm(x * .015 + 6, s * .015),
  flowers: (x, s, d) => smooth(.5, 9, d) * 1.6 * noise(x * .09, s * .09) + smooth(18, 100, d) * 15 * fbm(x * .015 + 9, s * .015),
  needles: (x, s, d) => smooth(.5, 7, d) * 1.2 * noise(x * .12, s * .12) + smooth(20, 100, d) * 12 * fbm(x * .02 + 2, s * .02),
  ridges: (x, s, d) => { const r = 1 - Math.abs(noise(x * .045 + 3, s * .05) * 2 - 1), q = 1 - Math.abs(noise(x * .11, s * .12 + 8) * 2 - 1); return smooth(.4, 9, d) * (r ** 3 * 6.5 + q ** 2 * 1.5) + smooth(26, 100, d) * 14 * fbm(x * .02, s * .02); },
};
function land(x, s, d = white.bank(x, s)) {
  const y = waterY(s); if (d < 0) return y - .5 * smooth(0, .8, -d);
  const k = at(s), side = x < centre(s) ? -1 : 1, h = kind => LAND[kind](x, s, d, side);
  return y + .3 * (1 - Math.exp(-d / .5)) + (k.t <= 0 ? h(k.a) : k.t >= 1 ? h(k.b) : lerp(h(k.a), h(k.b), k.t)) * smooth(EDGE + 20, EDGE - 60, s);
}
function paint({ x, s, d, y, steep }) {
  if (d < -.6 || s > EDGE - 1) return null;
  const kind = kindAt(s), n1 = noise(x * .1 + 3, s * .1), snow = mix3(pick(PAL.snow), pick(PAL.shade), clamp(.55 * n1 + steep * .8));
  if (kind === "waves" && d > .6) { const k = clamp((y - waterY(s)) / 8); if (steep > .13) return [mix3(PAL.ice[3], PAL.ice[k > .5 ? 0 : 1], clamp(k * 1.2 + .2 * R())), [.10 + .32 * k, .6, 0]]; if (k < .12 && R() < .5) return [PAL.ice[3], [.06, .6, 0]]; }
  if (steep > (kind === "ridges" ? .2 : .32)) return [mix3(PAL.ice[2], PAL.ice[0], R()), [.12, .5, 0]];
  return snow;
}

// ---- what stands there
export const beside = (s, side, d) => centre(s) + side * (halfWidth(s) + d);
const every = (s0, s1, step, key, visit) => { for (let k = Math.ceil((s0 - step) / step); k * step < s1 + step; k++) { const s = (k + .8 * (h2(k, key) - .5)) * step; if (s >= s0 && s < s1) { seed(k * 991 + key * 37); visit(s, k); } } };
const taken = (s, side, r = 13) => BOATS.some(b => b.side === side && Math.abs(b.s - s) < r + (b.kind === 5 ? 5 : 0)), HOUSE_COLS = [[PAL.red], [PAL.yellow, hex("#e6a838")], [PAL.teal], [PAL.cream, hex("#efe0cc")]];
const chips = ({ B, put }, s, side, d, n = 3) => { for (let i = 0; i < n; i++) I.slab(B, put(beside(s, side, d + rr(-2, 2)), s + rr(-2, 2), .2), rr(.8, 2.2), rr(.9, 2.6), rr(.18, .4), rr(.4, 1.4), rr(0, 6)); };
const PLACES = {
  snow(t, a, b) {
    const { B, put } = t; every(a, b, 19, 1, (s, k) => { const side = h2(k, 2) < .5 ? -1 : 1; if (h2(k, 3) < .55 && !taken(s, side)) chips(t, s, side, rr(2, 14), 2); });
    every(a, b, 58, 4, (s, k) => { const side = k % 2 ? 1 : -1, x = beside(s, side, rr(20, 52)); if (s < EDGE - 420) I.berg(B, put(x, s, 1), rr(5, 11), rr(7, 17)); });
    if (a < 60) for (let i = 0; i < 26; i++) { const g = i * 2.4, r = rr(4, 11); I.slab(B, [centre(4) + Math.cos(g) * r, 0, -(4 + Math.sin(g) * r * .7) + 4], rr(1.4, 3.6), rr(1.4, 3.8), rr(.4, .8), rr(.1, 1.2), g + 1.57, .9); }      // where you came up
  },
  waves({ B, put }, a, b) {
    b = Math.min(b, a > 12000 * U ? GREAT - 210 : b); every(a, b, 23, 5, (s, k) => { const side = k % 2 ? 1 : -1, big = a > 1000 * U && a < 2000 * U ? 1.35 : 1, h = rr(4.2, 7.5) * big, wide = rr(13, 21) * big; if (!taken(s, side)) I.breaker(B, put(beside(s, side, wide * .38 + rr(-1, 2.5)), s, .2), wide, h, side * -.5 + rr(-.15, .15)); });
    every(a, b, 41, 6, (s, k) => { const side = k % 2 ? -1 : 1, h = rr(9, 14); I.breaker(B, put(beside(s, side, rr(24, 44)), s, .6), rr(28, 44), h, side * -.4 + rr(-.2, .2)); });
    every(a, b, 46, 8, (s, k) => { const side = h2(k, 9) < .5 ? -1 : 1; if (!taken(s, side)) I.crown(B, [centre(s) + side * rr(6.4, 8.2), waterY(s), -(s - (a - a % 48))], rr(.8, 1.4), rr(.7, 1.2)); });
  },
  glass({ B, s0 }, a, b) {
    every(a, b, 40, 7, (s, k) => { const side = h2(k, 8) < .5 ? -1 : 1, x = centre(s) + side * rr(28, 88), p = [x, 0, -(s - s0)]; if (s > 9100 * U && s < 10500 * U) return; if (h2(k, 9) < .4) I.berg(B, p, rr(3, 8), rr(3, 11)); else if (h2(k, 9) < .7) I.needles(B, p, rr(4, 9), 6); else for (let i = 0; i < 4; i++) I.slab(B, [x + rr(-3, 3), 0, p[2] + rr(-3, 3)], rr(1.5, 4), rr(1.5, 4.5), .4, rr(.7, 1.4), rr(0, 6)); });
    for (let s = Math.ceil(a / 3.6) * 3.6; s < b; s += 3.6) { const u = clamp((s - 9330 * U) / (HERE - 9330 * U)), k = Math.round(s / 3.6); if (u <= 0 || s > HERE - 6) continue; for (let r = -9; r <= 9; r++) { const x = r * 2.7 + 1.35 * (h2(k, 70) - .5), row = (Math.abs(r) + .5) / 10; if (row > .12 + u * 1.25 || h2(k * 3 + r, 71) > .35 + u) continue; seed(k * 57 + r); I.tally(B, [centre(s) + x, .035, -(s - s0)], 1.05); } }      // one for every day
  },
  bergs(t, a, b) {
    const { B, put, s0 } = t; for (const side of [-1, 1]) { every(a, b, 13, 10 + side, s => { const r = rr(5, 8.5); if (!taken(s, side, 7)) I.berg(B, put(beside(s, side, r * .82), s, .6), r, rr(9, 18), { lit: .8, n: 8 }); }); every(a, b, 24, 14 + side, s => { const r = rr(10, 16); I.berg(B, put(beside(s, side, r + 9), s, 1), r, rr(24, 44), { lit: .6, n: 9 }); }); every(a, b, 21, 16 + side, s => chips(t, s, side, .5, 2)); }
    const arch = (s, high, thick) => I.iceArch(B, centre(s) - halfWidth(s) - 4, centre(s) + halfWidth(s) + 4, high, -(s - s0), thick, .9);
    for (let s = Math.ceil(a / 9.6) * 9.6; s < b; s += 9.6) if (s > CAVE[0] && s < CAVE[1]) { seed(Math.round(s)); arch(s, 12 + 2.4 * Math.sin(s * .05), 3.4); }
    every(a, b, 118, 17, s => { if (s < CAVE[0] - 30 || s > CAVE[1] + 30) arch(s, rr(14, 19), rr(1.6, 2.6)); });
  },
  harbour(t, a, b) {
    const { B, put, s0, s1 } = t; for (const h of HOUSES) if (h.s >= s0 && h.s < s1) { seed(h.id + 70); I.house(B, put(beside(h.s, h.side, h.d), h.s, .3), h.turn, HOUSE_COLS[h.col], h.size); }
    for (const [m, side, len, masts, heel, d] of SHIPS) { const s = m * U; if (s >= s0 && s < s1) { seed(m); const x = centre(s) + side * d; I.ship(B, [x, 0, -(s - s0)], side * .12 + (side > 0 ? Math.PI : 0) + rr(-.15, .15), { len, masts, heel }); for (let i = 0; i < 7; i++) I.slab(B, [x + rr(-6, 6), 0, -(s - s0) + rr(-len * .5, len * .5)], rr(1, 2.4), rr(1, 2.6), .35, rr(.3, 1.2), rr(0, 6)); } }
    every(a, b, 17, 18, (s, k) => { const side = k % 2 ? 1 : -1; if (SHIPS.some(q => q[1] === side && Math.abs(q[0] * U - s) < q[2] * .7) || taken(s, side)) return; if (k % 4 < 2) M.jetty(B, beside(s, side, .5), -(s - s0), side, 7); else chips(t, s, side, 1.5, 3); });
    every(a, b, 15, 19, (s, k) => { const side = h2(k, 5) < .5 ? -1 : 1, p = put(beside(s, side, rr(1.6, 4)), s, .1); for (let i = 0; i < 3; i++) { const q = [p[0] + rr(-1, 1), p[1], p[2] + rr(-1, 1)]; if (k % 2) { B.tube([q, [q[0], q[1] + .5, q[2]], [q[0], q[1] + 1, q[2]]], [.36, .44, .36], 7, pick(PAL.wood), [0, pick(PAL.snow)]); } else B.box([q[0], q[1] + .4, q[2]], [.9, .8, .9], pick(PAL.wood), rr(0, 1)); } });
  },
  yard(t, a, b) { every(a, b, 22, 26, (s, k) => { const side = k % 2 ? 1 : -1; if (!taken(s, side, 8)) chips(t, s, side, rr(-4, 6), 3); }); every(a, b, 64, 27, (s, k) => I.berg(t.B, t.put(beside(s, k % 2 ? 1 : -1, rr(26, 48)), s, 1), rr(6, 11), rr(8, 17))); },
  flowers({ B, put }, a, b) { every(a, b, 2.5, 20, (s, k) => { const side = h2(k, 21) < .5 ? -1 : 1, q = h2(k, 22), h = q < .13 ? rr(5, 8) : q < .42 ? rr(2.4, 4.6) : rr(.8, 1.9); if (!taken(s, side, 7) || h < 2) I.flower(B, put(beside(s, side, rr(.6, 3) + h * rr(.4, 3)), s, 0), h, { pal: q < .62 ? PAL.rose : q < .82 ? PAL.lilac : PAL.sea, n: h > 4 ? 13 : 8 }); }); },
  needles({ B, put }, a, b) { every(a, b, 4, 24, (s, k) => { const side = h2(k, 25) < .5 ? -1 : 1, h = rr(3, 9) + (k % 5 ? 0 : 7); if (!taken(s, side, 7)) I.needles(B, put(beside(s, side, 1 + h * rr(.2, 1.6)), s, .1), h, 5, { pal: k % 7 === 3 ? [...PAL.lilac, ...PAL.lilac, PAL.ice[2]] : PAL.ice }); }); },
  ridges(t, a, b) {
    const { B, put } = t; every(a, b, 14, 28, (s, k) => { const side = k % 2 ? 1 : -1; if (taken(s, side)) return; const p = put(beside(s, side, rr(1.5, 5)), s, .3), q = put(beside(s + 14, side, rr(6, 20)), s + 14, .3); I.pile(B, p, q, rr(3.5, 7.5), 8, Math.min(p[1], q[1])); });
    every(a, b, 56, 29, (s, k) => { const side = k % 2 ? 1 : -1, p = put(beside(s, side, 1), s, .4); if (Math.abs(s - WALL) < 40 || taken(s, side, 20)) return; for (let i = 0; i < 4; i++) I.slab(B, [p[0] + side * i * 1.6, p[1], p[2] - i * 2.6 + 3], rr(4, 7), rr(10, 15) - i, rr(.7, 1.1), 1.02 + rr(-.1, .1), side * -1.45 + rr(-.2, .2), .8); });      // great plates that lean over the way
  },
};
function scenery(t) {
  const { s0, s1 } = t;
  for (let i = 0; i < PLAN.length - 1; i++) { const a = Math.max(s0, PLAN[i].s), b = Math.min(s1, PLAN[i + 1].s, EDGE - 40); if (a < b) PLACES[PLAN[i].kind](t, a, b); }
  return boatsIn(s0, s1).map(b => ({ x: centre(b.s) + b.side * b.d, s: b.s, r: 9 }));
}

// ---- light. Before she has told you: twilight and night, never the sun itself.
const L = (sky, sun, sunCol, o = {}) => ({ sky, sun, sunCol, glow: [0, 0, 0], amb: .9, haze: .7, lamp: 1.8, stars: 0, north: 0, ...o });
const LIGHT = [
  [0, L([[.78, .46, .50], [.46, .42, .66], [.16, .25, .54], [.03, .07, .26]], [-.70, .34, .42], [.80, .52, .70], { stars: .35, glow: [.45, .22, .16], amb: 1.0 })],
  [900, L([[1.0, .52, .44], [.72, .50, .64], [.27, .36, .66], [.05, .11, .36]], [-.78, .30, .36], [1.15, .66, .62], { stars: .15, glow: [.5, .25, .15] })],
  [1500, L([[.92, .66, .42], [.36, .37, .47], [.11, .15, .27], [.03, .05, .13]], [.80, .22, .30], [1.2, .84, .56], { glow: [.6, .4, .2], haze: 1.0, lamp: 2.2 })],
  [2000, L([[.86, .38, .40], [.44, .27, .48], [.14, .14, .40], [.03, .04, .18]], [.80, .26, .30], [1.05, .52, .48], { stars: .4, glow: [.4, .15, .1], lamp: 2.6 })],
  [2800, L([[.34, .26, .48], [.16, .18, .42], [.05, .08, .28], [.012, .02, .11]], [-.5, .5, .4], [.40, .42, .72], { stars: .8, lamp: 3.4, north: .2 })],
  [3400, L([[.07, .20, .27], [.035, .11, .20], [.012, .045, .12], [.004, .012, .05]], [-.35, .80, .1], [.16, .42, .36], { stars: 1, lamp: 3.6, north: 1, amb: 1.2 })],
  [4250, L([[.10, .30, .36], [.05, .17, .28], [.015, .06, .16], [.004, .014, .06]], [-.35, .80, .1], [.18, .44, .40], { stars: 1, lamp: 3.2, north: .7, amb: 1.2 })],
  [4600, L([[.36, .74, .84], [.14, .42, .68], [.04, .17, .46], [.01, .05, .22]], [.35, .72, .4], [.62, .92, 1.10], { lamp: 1.8, amb: 1.0, haze: .8 })],
  [5100, L([[.96, .56, .62], [.62, .50, .76], [.22, .34, .68], [.04, .11, .38]], [.74, .36, .3], [1.15, .70, .84], { glow: [.4, .2, .22], stars: .1 })],
  [5700, L([[.98, .66, .50], [.70, .60, .72], [.28, .42, .72], [.06, .15, .42]], [-.74, .34, .3], [1.2, .82, .70], { glow: [.4, .24, .14], lamp: 1.4 })],
  [6300, L([[.52, .50, .72], [.26, .32, .62], [.08, .15, .44], [.02, .05, .22]], [-.6, .5, .3], [.70, .76, 1.05], { stars: .3, lamp: 2.4 })],
  [6700, L([[.22, .62, .74], [.08, .32, .56], [.02, .12, .38], [.006, .04, .18]], [.3, .8, .2], [.46, .86, 1.05], { lamp: 2.2, haze: .9 })],
  [7300, L([[.30, .22, .50], [.14, .14, .42], [.04, .06, .26], [.01, .018, .11]], [-.5, .6, .3], [.42, .40, .80], { stars: 1, lamp: 3.4, north: .45 })],
  [8100, L([[.16, .20, .36], [.08, .12, .28], [.025, .05, .18], [.007, .015, .08]], [.4, .66, .3], [.26, .32, .56], { stars: 1, lamp: 3.8, north: .2, amb: 1.1 })],
  [9000, L([[.075, .11, .20], [.04, .07, .15], [.014, .03, .09], [.004, .009, .04]], [.4, .7, .3], [.12, .17, .32], { stars: 1.2, lamp: 4.0, amb: 1.15 })],
  [10200, L([[.075, .10, .19], [.04, .06, .14], [.014, .028, .09], [.004, .009, .04]], [.4, .7, .3], [.12, .16, .30], { stars: 1.2, lamp: 4.0, amb: 1.15 })],
  [10620, L([[.36, .22, .34], [.17, .16, .34], [.04, .07, .23], [.008, .02, .10]], [-.46, .10, -.9], [.24, .19, .30], { stars: .9, lamp: 3.4, glow: [.45, .15, .08] })],
  [10930, L([[.86, .38, .34], [.46, .32, .50], [.12, .18, .46], [.02, .05, .22]], [-.46, .018, -.9], [.62, .32, .34], { stars: .35, lamp: 2.4, glow: [1.0, .36, .14] })],
  [11085, L([[1.0, .54, .36], [.80, .56, .58], [.28, .38, .66], [.05, .13, .40]], [-.46, .085, -.9], [2.4, 1.22, .74], { stars: .05, lamp: 1.6, glow: [1.15, .52, .2] })],
  [11600, L([[1.0, .62, .46], [.84, .64, .66], [.38, .50, .76], [.08, .20, .50]], [-.50, .17, -.85], [2.7, 1.55, 1.02], { glow: [1.0, .5, .25], lamp: 1.2 })],
  [12600, L([[1.0, .74, .54], [.80, .72, .72], [.32, .56, .80], [.06, .24, .58]], [-.52, .24, -.82], [2.7, 1.80, 1.20], { glow: [.9, .55, .28], lamp: 1 })],
  [13600, L([[.98, .78, .60], [.68, .76, .82], [.22, .55, .82], [.04, .24, .60]], [.52, .30, -.80], [2.6, 1.86, 1.30], { glow: [.8, .55, .3], lamp: .9 })],
  [14915, L([[1.05, .66, .50], [.86, .62, .70], [.34, .48, .80], [.07, .18, .52]], [.40, .16, -.90], [2.9, 1.60, 1.02], { glow: [1.1, .55, .25], lamp: 1.2 })],
];
function light(s) {
  const m = s / U; let i = 0; while (i < LIGHT.length - 2 && LIGHT[i + 1][0] <= m) i++;
  const [m0, a] = LIGHT[i], [m1, b] = LIGHT[i + 1], k = smooth(m0, m1, m), o = {};
  for (const key in a) o[key] = key === "sky" ? a.sky.map((c, j) => mix3(c, b.sky[j], k)) : Array.isArray(a[key]) ? mix3(a[key], b[key], k) : lerp(a[key], b[key], k);
  return o;
}

// ---- what this place asks for. Few strokes, and long ones; only once does it want force.
const asks = [
  [130, "glide", "soft", 3, "3 long glides", "Like that", "Long and slow. See how far the light runs."],
  [1555, "bolt", "hold", 5, "5 equal pulls", "At last", "That lightning never landed. Pull steady, and it may."],
  [2470, "beam", "even", 6, "6 even strokes", "Round it goes", "That lamp stopped mid-turn. Give it a beat."],
  [3440, "north", "soft", 5, "5 long glides", "All yours", "The sky moves when you do. Try a slow one."],
  [WHALE / U, "whale", "rest", 6, "Rest. Look down.", "It came to see", "Stop a moment. There is somebody under you."],
  [4590, "falls", "hold", 5, "5 equal pulls", "It runs"],
  [5270, "flowers", "soft", 4, "4 long glides", "They noticed", "Go by slowly. They have never been looked at."],
  [6350, "wall", "strong", 5, "5 strong pulls", "Open", "The ice has shut the way. You may knock."],
  [7310, "needles", "even", 6, "6 even strokes", "In tune", "Every one of them has a note. Keep it even."],
  [YARD / U, "yard", "rest", 7, "Rest. Look back.", "All of them", "Stop here. You are facing that way anyway. Look."],
  [SUN[0] / U, "sun", "hold", 5, "5 equal pulls", "Good morning", "It has been night here for years. Bring it up."],
  [11650, "herd", "soft", 4, "4 long glides", "There they go", "Caught in the middle of a step. Gently, now."],
  [12745, "tunnel", "soft", 4, "4 quiet strokes", "And out", "Straight through. Quietly. It thinks it is still falling."],
  [13440, "falls", "hold", 6, "6 equal pulls", "All of it runs"],
  [EDGE / U - 78, "edge", "soft", 3, "3 long strokes", "Let it run", "Three long ones. Then keep your hands still."],
].map(([m, kind, type, n, call, done, say]) => ({ s: Math.round(m * U), kind, type, n, call, done, say, ...(kind === "edge" ? { seconds: 120 } : {}) }));
/** What is said at the empty boat. Only the actors know when: it waits for you to look. */
export const TRUTH = [[5, "That is your river down there."], [11, "See the light go across? That was you. Every evening."], [18.5, "She was never lost. I let her down to you."], [26, "I got too old to lift her. You never missed a day."]];
const NAMES = [...I.KINDS.map(k => `${k} Boat`), "Empty Boat", "First Sun", "Three Suns", "Great Wave", "Last Ridge", "The Edge"];

const white = defineWorld({
  id: "white", name: "The White", metres: 15000, travel: "ice", surface: "ice",
  centre, halfWidth, waterY, dry, kept, land, paint, scenery, light,
  water: [[.30, .66, .78], [.05, .24, .42], [.008, .045, .12]], rise: .02, horizon: false, view: { dist: 13.5, high: 4.3, pitch: -.13, fov: 45 },
  marks: NAMES, markWord: "", boost: { name: "North wind", call: "3 big pulls!" },
  challenges: (s0, s1) => asks.filter(c => c.s >= s0 && c.s < s1),
  before: [
    [0, "Through the ice, and out on top of it. Your boat stands on runners now. One pull goes a long way."],
    [1000, "Everything here stays as it was left, until she comes by."],
    [3000, "Boats stand in the ice, each with the end of a rope. None of those ropes broke."],
    [6000, "The boats are getting older. All of them towed the same thing."],
    [9000, "It has gone very quiet. Someone was here not long ago."],
    [10000, "She was never lost. The last one to tow her grew too old, and let her down to the one who rowed every day."],
    [11000, "The sun is up. It is the same ice, and you are the same two."],
    [13900, "The ice ends somewhere ahead. Behind it there is only sky."],
  ],
  beats: [
    { at: 5, say: "Well. You are through." }, { at: 318, say: "Everything here stays as it was left." }, { at: 372, say: "Until she comes by." },
    { at: 1003, say: "Good boat. Somebody got out here and never got back in." }, { at: 2004, say: "Another. Look at the end of its rope." }, { at: 2210, say: "They went home for supper. It is still on the table." },
    { at: 3004, say: "Cut. Not broken. Ropes don't do that by themselves." }, { at: 4004, say: "They sewed that one by hand. In the dark, I should think." }, { at: 5003, say: "A ferry. The same water, back and forth, every day. Imagine." },
    { at: 7003, say: "Grass. Somebody towed her with a boat made of grass." }, { at: 8004, say: "One tree. One axe. One long winter." }, { at: 9004, say: "I never found out what that is. It has a rope." },
    { at: 9140, say: "I will be quiet for a while." }, { at: HERE / U - 5, do: "truth" },
    { at: 10245, say: "You can be angry. I would be." }, { at: 10470, say: "I looked for someone strong. Then I looked for someone who keeps coming back." },
    { at: 11330, say: "Same ice. Looks different now, doesn't it." }, { at: 12010, say: "Three suns. Only one of them means it." }, { at: 12330, say: "That is not a hill." }, { at: 13300, say: "She doesn't pull at the rope any more. Have you noticed?" },
    { at: 14003, say: "The last of the ice. After it there is no more of anything." }, { at: 14480, say: "That is the edge. I was afraid of it every single time." },
  ],
  after: { crossing: "storm", say: "Look up. That is where the rope goes now." },
});
white.level = waterY;      // nothing runs dry here: dry() tells how much snow lies on the ice
white.markName = i => NAMES[(i - 1) % NAMES.length];
// nothing to gather where it is time to be quiet, nor beyond the edge
const all = white.treasure; white.treasure = (s0, s1) => all(s0, s1).filter(t => (t.s < 9200 * U || t.s > 10560 * U) && t.s < EDGE - 16 && Math.abs(t.s - WALL) > 12);
export default white;
