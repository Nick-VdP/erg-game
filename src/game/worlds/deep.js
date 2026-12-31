// World 5. The Deep: down after her through everything that ever sank, and up again with her.
import { R, clamp, fbm, h2, hex, lerp, mix3, noise, pick, smooth } from "../maths.js";
import { MARK_EVERY, UNITS_PER_METRE, defineWorld, spread } from "../course.js";
import * as D from "./deep-models.js";

const U = UNITS_PER_METRE, at = m => m * U;
// ---- places, in world units
export const FOUND = at(7500), END = at(15000), EDGE = at(1720);
export const WHALE = at(2110), CALF = at(11560), TOWER = at(236), GREAT_SHIP = at(3400), HULL = [at(3560), at(3622)], STATUES = [at(4560), at(10600)], ANGLER = at(5190), SLEEPER = at(14186);
const hums = spread([1010, 4330, 6200, 6790]), arches = spread([2560, 2700, 2860, 2985, 4950, 5075, 5290, 9790, 9930, 10070, 10190]);
const reefs = spread([1330, 1560, 5620, 8590, 8850, 12900, 13130]), schools = spread([1470, 5715, 9010, 11830, 13040]), pools = spread([6080, 6190, 6330, 6455, 7930, 8130, 8290]);

// ---- what the sea floor is like from here on, in rowed metres. Cold and asleep on the way down, the same kinds awake on the way up.
export const STRETCHES = [
  [0, "street"], [560, "kelp"], [1180, "reef"], [1720, "blue"], [2440, "canyon"], [3060, "ships"], [3690, "meadow"], [4260, "ruins"], [4840, "canyon"], [5400, "reef"], [5960, "vents"], [6540, "meadow"], [7060, "bones"],
  [7800, "vents"], [8380, "reef"], [9080, "ships"], [9700, "canyon"], [10300, "ruins"], [10880, "meadow"], [11380, "blue"], [12060, "kelp"], [12720, "reef"], [13300, "ice"], [13950, "crevasse"], [14450, "ice"], [1e9, "ice"],
];
/** The kinds that meet at s and how far the second has taken over: { a, b, t }. */
export function meet(s) {
  const m = s / U; let i = 0;
  while (STRETCHES[i + 1][0] <= m) i++;
  const wide = k => (STRETCHES[k][1] === "blue" ? 16 : 55), [from, kind] = STRETCHES[i], next = STRETCHES[i + 1];
  if (i && m < from + wide(i)) return { a: STRETCHES[i - 1][1], b: kind, t: smooth(-wide(i), wide(i), m - from) };
  return { a: kind, b: next[1], t: smooth(-wide(i + 1), wide(i + 1), m - next[0]) };
}
const blend = (s, f) => { const { a, b, t } = meet(s); return t <= 0 ? f(a) : t >= 1 ? f(b) : lerp(f(a), f(b), t); };
const kindAt = (s, r) => { const { a, b, t } = meet(s); return r < t ? b : a; };

// ---- the course: wide, slow turns, straight where she lies and at the end
const wander = s => 30 * Math.sin(s / 190 + .6) + 15 * Math.sin(s / 83 + 2) + 4 * Math.sin(s / 41);
// and beside the whales, who do not bend easily
const centre = s => { const k = smooth(110, 460, Math.abs(s - FOUND)), e = smooth(200, 520, END - s); let x = wander(s); for (const w of [WHALE, CALF]) if (s > w - 200 && s < w + 480) x = lerp(x, lerp(wander(w - 200), wander(w + 480), (s - w + 200) / 680), smooth(w - 200, w - 60, s) * smooth(w + 480, w + 330, s)); if (k < 1) x = lerp(wander(FOUND), x, k); if (e < 1) x = lerp(wander(END), x, e); return x; };
const WIDTH = { street: 10, kelp: 13, reef: 13, blue: 20, canyon: 10.5, ships: 18, meadow: 19, ruins: 11.5, vents: 15, bones: 17, ice: 20, crevasse: 11 };
const halfWidth = s => blend(s, k => WIDTH[k]) + (noise(s / 60, 3) - .5) * 3 + 17 * Math.exp(-(((s - SLEEPER + 20) / 46) ** 2));      // the crevasse widens where somebody sleeps in the ice
/** Where he stands: on a ledge of ice at the end of the bend, straight ahead of whoever comes. */
export const sleeper = () => ({ s: SLEEPER, x: centre(SLEEPER) - 37, y: waterY(SLEEPER) - 10 });
// How deep: [metres, height]. Down over the edge, down the canyons, and from her on up to the ice.
const DEPTHS = [[0, 0], [500, -5], [1250, -15], [1660, -19], [2060, -82], [2440, -86], [3060, -104], [3700, -108], [4260, -112], [4840, -118], [5400, -138], [5960, -140], [7060, -146], [7560, -146], [7800, -141], [8380, -132], [9080, -122], [9700, -118], [10300, -88], [10880, -82], [11380, -76], [12060, -52], [12720, -40], [13300, -28], [13950, -16], [14450, -6], [14900, 1], [15000, 6], [15400, 40]];
const waterY = s => { const m = s / U; let i = 0; while (i < DEPTHS.length - 2 && DEPTHS[i + 1][0] <= m) i++; const [m0, y0] = DEPTHS[i], [m1, y1] = DEPTHS[i + 1]; return y0 + (y1 - y0) * smooth(m0, m1, m); };

// ---- the sea floor, counted from the height the boat keeps to
const rough = (x, s) => noise(x * .11 + 4, s * .11) - .5;
const wall = (x, s, d, tall) => { const o = x < centre(s) ? 20 : 60, n = k => noise(s * .045 + k * 7 + o, k * 3.3 + x * .01); return tall * (smooth(-.6, 3.4, d) * (11 + 9 * n(1)) + smooth(5 + 3 * n(4), 9 + 3 * n(4), d) * (8 + 10 * n(2)) + smooth(14, 20 + 6 * n(5), d) * (8 + 12 * n(3))); };
const FLOOR = {
  street: (x, s, d) => -12.5 + 1.0 * smooth(-1.2, -.2, d) + .3 * rough(x, s) + smooth(48, 130, d) * 24 * fbm(x * .014, s * .014),
  kelp: (x, s, d) => -13 + 2.4 * rough(x, s) + smooth(-4, 40, d) * (2 + 9 * fbm(x * .02 + 9, s * .02)) + smooth(50, 140, d) * 18 * fbm(x * .015, s * .015 + 4),
  reef: (x, s, d) => -13 + 2 * rough(x, s) + smooth(-7, 10, d) * 6 * noise(x * .07, s * .07 + 3) + smooth(8, 64, d) * 30 * fbm(x * .024 + 3, s * .024) ** 1.5,
  blue: (x, s, d) => -96 + 3 * rough(x, s) - 110 * smooth(80, 150, d) + (x < centre(s) && whales(s) ? 0 : smooth(8, 36, d) * 96 * smooth(.60, .92, noise(x * .026 + 2, s * .026 + 11))),
  canyon: (x, s, d) => -17 + 2.4 * rough(x, s) + wall(x, s, d, 1),
  ships: (x, s, d) => -13 + 2.6 * noise(s * .05 + x * .02, x * .025) + 1.2 * rough(x, s) + smooth(14, 120, d) * 20 * fbm(x * .013 + 7, s * .013),
  meadow: (x, s, d) => -12 + 2.6 * noise(x * .035, s * .035 + 5) + smooth(20, 120, d) * 16 * fbm(x * .014 + 2, s * .014),
  ruins: (x, s, d) => -13.5 + 1.2 * smooth(-1, -.3, d) + 1.5 * smooth(8, 8.7, d) + 1.5 * smooth(17, 17.8, d) + 2 * smooth(27, 28, d) + smooth(50, 130, d) * 26 * fbm(x * .015 + 5, s * .015) + .3 * rough(x, s),
  vents: (x, s, d) => -14 + 3 * rough(x, s) + smooth(2, 70, d) * 20 * fbm(x * .02 + 8, s * .02) ** 1.4,
  bones: (x, s, d) => -17 + 1.3 * rough(x, s) + smooth(10, 80, d) * (9 + 14 * fbm(x * .02, s * .02 + 2)) + BED * Math.exp(-((x - centre(s)) ** 2 + (s - FOUND) ** 2) / 75),
  ice: (x, s, d) => -96 + 3 * rough(x, s) - 110 * smooth(80, 150, d),
  crevasse: (x, s, d) => -52 + 4 * rough(x, s) + wall(x, s, d, 2.1),
};
/** She lies on a little heap of silt, this high above the floor. */
export const BED = 4.6;
const pooled = (x, s) => { let k = 0; for (const p of pools(s - 40, s + 40)) { const o = poolAt(p); k = Math.max(k, smooth(o.r * 1.5, o.r * .95, Math.hypot(x - o.x, s - o.s))); } return k; };
/** Where the whale swims beside you, once cold and once with her calf. Nothing stands on that side there. */
export const whales = s => (s > WHALE - 130 && s < WHALE + 520) || (s > CALF - 130 && s < CALF + 620);
/** Chimneys that smoke. The smoke is in the actors. */
export const smokers = (s0, s1) => { const out = []; for (let i = Math.floor(s0 / 43); i * 43 < s1; i++) { const s = i * 43 + 17 * h2(i, 71), side = h2(i, 72) < .5 ? -1 : 1; if (s >= s0 && s < s1 && kindAt(s, .5) === "vents" && !pools(s - 12, s + 12).length) out.push({ i, s, h: 9 + 6 * h2(i, 73), x: centre(s) + side * (halfWidth(s) + 2 + 16 * h2(i, 74) ** 1.6) }); } return out; };
/** The lakes on the sea floor: water too heavy to mix with the rest, with a shore of its own. */
export const poolAt = p => { const side = p.i % 2 ? 1 : -1, great = p.i === 1 || p.i === 5, r = great ? 25 : 9 + 4 * h2(p.i, 61), x = centre(p.s) + (great ? 0 : side * (7 + 6 * h2(p.i, 62))); p.great = great; return { ...p, x, r, y: waterY(p.s) - 14.4 }; };
const land = (x, s, d = deep.bank(x, s)) => { const y = waterY(s) + blend(s, k => FLOOR[k](x, s, d)), k = pooled(x, s); if (Math.abs(s - SLEEPER) < 40) { const q = sleeper(), on = smooth(21, 14, Math.hypot(x - q.x, (s - q.s) * .9)); return lerp(y, q.y - .4, on); } return k > 0 ? lerp(y, waterY(s) - 15.4, k) : y; };

/** Jellyfish hang in the canyons, thinner in the open, and rise beside you under the ice: { i, s, x, y (over the boat's level), r, hue, rises }. */
export const jellies = (s0, s1) => { const out = []; for (let i = Math.floor(s0 / 6.5); i * 6.5 < s1; i++) { const s = i * 6.5 + 5 * h2(i, 81), k = kindAt(s, .5), many = k === "canyon" ? .95 : k === "blue" ? .16 : k === "meadow" ? .14 : k === "ice" ? .32 : k === "bones" ? .10 : 0; if (s < s0 || s >= s1 || h2(i, 82) > many || Math.abs(s - FOUND) < 220 || (s > ANGLER - 60 && s < ANGLER + 230)) continue; const side = h2(i, 83) < .5 ? -1 : 1, wide = halfWidth(s), out2 = h2(i, 84); out.push({ i, s, side, x: centre(s) + side * (7.2 + out2 * (k === "canyon" ? wide - 5 : 26)), y: -8 + 24 * h2(i, 85), r: .8 + 2.1 * h2(i, 86) ** 3, hue: h2(i, 87), rises: k === "ice" }); } return out; };

// How far the boat may sink and rise here, counted from its level: never into the ground, a bridge, an arch or a string of lanterns.
const LOWEST = { street: -4.2 }, HIGHEST = { street: 3.6, canyon: 5.4, reef: 5.4, ships: 6 };
const path = s => deep.path(s);
export const room = s => [Math.max(blend(s, k => LOWEST[k] ?? -40), Math.max(land(path(s), s), land(path(s + 7), s + 7)) - waterY(s) + 2.1), blend(s, k => HIGHEST[k] ?? 8)];

const { PAL, SLEEPS, ANSWERS } = D;
const hits = (n, at, w) => Math.abs(n - at) < w, ICE_LIGHT = [hex("#7fe4ff"), hex("#d6f6ff")];
const PAINT = {
  street: ({ d }) => (d < -1 ? pick(PAL.paving) : d < 2 ? mix3(pick(PAL.paving), PAL.sand[0], .4) : R() < .25 ? pick(PAL.moss) : mix3(pick(PAL.paving), PAL.moss[0], .35)),
  kelp: ({ x, s, steep }) => (steep > .3 ? pick(PAL.rock) : mix3(mix3(pick(PAL.sand), PAL.slate[0], .35), pick(PAL.moss), .25 + .6 * smooth(.3, .65, noise(x * .12, s * .12)))),
  reef: ({ x, s, steep }) => { const n = noise(x * .10 + 9, s * .10); if (s > 10800 && s < 11960 && hits(noise(x * .075 + 50, s * .075), .5, .014 + .016 * noise(x * .3, s * .3))) return [ICE_LIGHT[R() < .6 ? 0 : 1], [ANSWERS(1.9), 0, 0]];      // threads of cold light between the corals that sleep
    return steep > .16 || n > .62 ? [pick(n > .5 ? PAL.crust : PAL.rock), [SLEEPS(0), 0, 0]] : mix3(mix3(pick(PAL.sand), PAL.slate[0], .62), PAL.crust[0], .16 * n); },
  blue: ({ steep }) => mix3(pick(PAL.slate), PAL.sand[1], steep < .2 ? .2 : 0),
  canyon: ({ x, s, y, steep }) => { const n = (y - waterY(s)) / 3.1 + 2.2 * noise(s * .03, x * .02 + 3), c = PAL.strata[((Math.floor(n) % 5) + 5) % 5]; return steep < .14 ? mix3(c, PAL.sand[1], .4) : c; },
  ships: ({ x, s }) => (s > FOUND ? mix3(mix3(pick(PAL.dusk), PAL.slate[2], .60), PAL.vein[0], .10 * noise(x * .05, s * .05)) : mix3(mix3(pick(PAL.silt), PAL.slate[1], .68), PAL.moss[1], .25 * smooth(.5, .2, noise(x * .05, s * .05)) + .1)),
  meadow: ({ x, s }) => (noise(x * .13 + 2, s * .13) > .60 && R() < .55 ? [D.plankton(s)[R() < .7 ? 0 : 1], [ANSWERS(s < 10000 || s > 15000 ? .9 : .6), 0, 0]] : mix3(pick(PAL.dusk), PAL.slate[1], .62)),
  ruins: ({ d, steep }) => (steep > .2 ? PAL.marble[2] : d < 45 ? mix3(mix3(pick(PAL.marble), PAL.slate[1], .5), PAL.moss[1], R() < .2 ? .5 : .1) : mix3(pick(PAL.marble), pick(PAL.slate), .6)),
  vents: ({ x, s, steep }) => { const n = noise(x * .085 + 30, s * .085); return hits(n, .5, .022 + .02 * noise(x * .3, s * .3)) ? [PAL.ember[R() < .5 ? 0 : 1], [s < FOUND ? ANSWERS(2.3) : SLEEPS(2.2), 0, 0]] : mix3(mix3(PAL.basalt[0], pick(PAL.basalt), .5), PAL.slate[2], steep < .08 ? .55 : .15); },
  bones: ({ x, s }) => mix3(pick(PAL.dusk), PAL.bone[1], .22 + .3 * noise(x * .06, s * .06)),
  ice: () => pick(PAL.slate),
  crevasse: ({ steep, y, s }) => { const h = y - waterY(s), c = pick(PAL.ice); return [steep < .3 ? mix3(c, [1, 1, 1], .45) : mix3(c, PAL.ice[3], .3 * noise(y * .25, s * .05)), [clamp(.16 + h * .006, .03, .34), .6, 0]]; },
};
const paint = o => PAINT[kindAt(o.s, R())](o);

// ---- what the boat steers round
const STEP = 104, OBSTACLE = { kelp: "stack", canyon: "needle", ruins: "pillar", vents: "chimney", reef: "stack", crevasse: "icicle", ice: "icicle" };
const kept = s => s < 60 || pools(s - 40, s + 40).length > 0 || Math.abs(s - FOUND) < 330 || s > END - 420 || Math.abs(s - GREAT_SHIP) < 90 || (s > HULL[0] - 60 && s < HULL[1] + 60) || Math.abs(s - ANGLER) < 90 || Math.abs(s - EDGE) < 40 || Math.abs(s - SLEEPER) < 130 || arches(s - 26, s + 26).length > 0;
function obstacles(s0, s1) {
  const out = [];
  for (let i = Math.max(1, Math.ceil((s0 - 40) / STEP)); i * STEP < s1 + 40; i++) {
    const s = i * STEP + (h2(i, 4) - .5) * 44;
    if (s < s0 || s >= s1 || h2(i, 3) < .2) continue;
    const { a, b, t } = meet(s), kind = OBSTACLE[t > .5 ? b : a], side = h2(i, 5) < .5 ? -1 : 1;
    if (kind && !kept(s)) out.push({ s, x: centre(s) + side * (4.6 + 1.6 * h2(i, 6)), side, kind, id: i });
  }
  return out;
}

// ---- the bells that hang from nowhere, one every 1000 metres
export const bellAt = i => { const s = at(i * MARK_EVERY) + 40, side = i % 2 ? 1 : -1, tight = halfWidth(s) < 13; return { i, s, side, x: centre(s) + side * (tight ? 7.6 : 14), y: waterY(s) + (tight ? 11.5 : 5) }; };      // between narrow walls it hangs higher, or it would hang in the rock

// ---- crystals hang at different depths: some to sink to, some to climb to
function treasure(s0, s1) {
  const out = [], EVERY = 66;
  for (let i = Math.max(1, Math.floor((s0 - 40) / EVERY)); i * EVERY < s1; i++) {
    const from = i * EVERY + 20, up = from > FOUND, big = up && i % 7 === 5, n = big ? 1 : 6, form = Math.floor(h2(i, 14) * 6), wide = (h2(i, 12) - .5) * 3;
    if (Math.abs(from - FOUND) < 170 || from > END - 190 || (!up && h2(i, 19) < .28) || (big && kept(from))) continue;
    for (let k = 0; k < n; k++) {
      const s = from + k * 4.4, t = k / 5;
      if (s < s0 || s >= s1) continue;
      const lift = big ? 0 : [0, -6.2 * Math.sin(t * Math.PI), 5.6 * Math.sin(t * Math.PI), -6 * t, 5.4 * t - 1, -4.6][form];
      out.push({ id: i * 10 + k, s, off: big ? 0 : form === 0 ? Math.sin(t * 6.283) * 2.4 : wide, up: lift, big, kind: big ? Math.floor(i / 7) % 3 : 0 });
    }
  }
  return out;
}

// ---- light. The colour of the water is the sky here: first the way ahead, last straight up. below: how black it is beneath.
// shaft: beams from above. snow: what drifts down. pulse: what the ring of light of every pull shows of the place.
// Every dark stretch has a colour of its own, held from its first to its last metre, or four kilometres of dark would all be the same dark.
const L = (horizon, high, top, sunCol, o = {}) => ({ sky: [horizon, mix3(horizon, high, .35), high, top], sun: [.30, .92, -.52], sunCol, glow: [0, 0, 0], amb: 1, haze: 3.2, lamp: 1, caustic: 0, shaft: 0, snow: .4, below: .8, pulse: [.22, .62, .85], ...o });
const HERS = [1.0, .68, .38];      // what she adds to it
const LIGHT = [
  [0, L([.010, .034, .075], [.016, .060, .120], [.030, .11, .20], [.10, .20, .32], { haze: 3.0, amb: 1.3, glow: [.01, .03, .05] })],
  [330, L([.014, .062, .115], [.030, .13, .20], [.07, .27, .36], [.30, .55, .65], { haze: 3.2, amb: 1.15, shaft: .35, caustic: .15 })],
  [640, L([.022, .165, .175], [.07, .36, .32], [.24, .68, .55], [1.35, 1.75, 1.05], { haze: 3.3, shaft: 1, caustic: .5, glow: [.10, .22, .12], snow: .5 })],
  [1180, L([.020, .185, .255], [.06, .40, .46], [.20, .74, .82], [1.0, 1.3, 1.15], { haze: 2.9, shaft: .9, caustic: .8, glow: [.06, .20, .18], snow: .3 })],
  [1690, L([.012, .150, .290], [.04, .33, .52], [.14, .62, .85], [.95, 1.4, 1.45], { haze: 2.6, shaft: 1, caustic: .35, glow: [.03, .14, .20], below: 1 })],
  [2060, L([.006, .060, .185], [.015, .15, .36], [.05, .33, .62], [.25, .55, .9], { haze: 2.7, shaft: .8, amb: 1, glow: [.01, .06, .12], below: 1 })],
  [2440, L([.009, .030, .115], [.014, .062, .21], [.022, .12, .34], [.08, .18, .42], { haze: 3.2, amb: 1.25, shaft: .25 })],
  [2980, L([.009, .030, .115], [.014, .062, .21], [.022, .12, .34], [.08, .18, .42], { haze: 3.2, amb: 1.25, shaft: .25 })],
  // green-black among the ships
  [3110, L([.007, .040, .031], [.010, .080, .055], [.030, .175, .115], [.22, .52, .35], { haze: 3.4, amb: 1.4, shaft: .75, snow: .9, glow: [.0, .05, .02], pulse: [.25, 1.0, .55] })],
  [3640, L([.005, .032, .030], [.008, .066, .052], [.022, .145, .108], [.17, .42, .31], { haze: 3.4, amb: 1.45, shaft: .55, snow: .9, glow: [.0, .05, .02], pulse: [.25, 1.0, .55] })],
  // the bluest of blues, over the first meadow
  [3760, L([.005, .018, .080], [.008, .036, .145], [.014, .075, .25], [.05, .12, .30], { haze: 2.8, amb: 1.45, snow: .6, pulse: [.12, .55, 1.15] })],
  [4190, L([.006, .015, .074], [.010, .030, .135], [.018, .062, .23], [.05, .11, .28], { haze: 2.8, amb: 1.45, snow: .6, pulse: [.12, .55, 1.15] })],
  // wine red over the older city
  [4330, L([.036, .006, .016], [.050, .010, .027], [.074, .022, .058], [.30, .14, .20], { haze: 3.2, amb: 1.3, shaft: .35, snow: .6, glow: [.05, .01, .02], pulse: [1.15, .34, .50] })],
  [4780, L([.032, .005, .018], [.044, .009, .030], [.064, .019, .062], [.25, .11, .18], { haze: 3.2, amb: 1.3, shaft: .28, snow: .6, glow: [.05, .01, .02], pulse: [1.15, .34, .50] })],
  // violet, and then hardly anything
  [4910, L([.016, .006, .046], [.026, .010, .080], [.040, .018, .125], [.08, .03, .14], { haze: 4.0, amb: 1.7, snow: .7, pulse: [.75, .30, 1.15] })],
  [5250, L([.006, .004, .022], [.010, .006, .038], [.016, .010, .064], [.03, .015, .06], { haze: 5.0, amb: 1.65, snow: .8, pulse: [.65, .28, 1.05] })],
  // ice blue over the reef that sleeps
  [5470, L([.014, .064, .108], [.022, .105, .170], [.046, .19, .29], [.24, .50, .64], { haze: 2.9, amb: 1.3, shaft: .6, snow: .5, glow: [.02, .06, .08], pulse: [.35, .85, 1.05] })],
  [5890, L([.012, .054, .096], [.019, .090, .150], [.038, .165, .26], [.20, .42, .56], { haze: 3.0, amb: 1.3, shaft: .5, snow: .6, glow: [.02, .06, .08], pulse: [.35, .85, 1.05] })],
  // rust round the chimneys: down here it is the ground that is warm
  [6040, L([.082, .026, .012], [.086, .034, .024], [.066, .040, .060], [.26, .13, .10], { haze: 3.0, amb: 1.45, snow: 1, glow: [.10, .03, .01], pulse: [1.15, .50, .22] })],
  [6460, L([.072, .022, .014], [.072, .028, .030], [.052, .034, .066], [.22, .11, .10], { haze: 3.0, amb: 1.5, snow: 1, glow: [.10, .03, .01], pulse: [1.15, .50, .22] })],
  // violet dusk over the last meadow, where the flowers are nearly her colour
  [6610, L([.024, .012, .070], [.040, .021, .115], [.060, .036, .180], [.12, .07, .20], { haze: 2.8, amb: 1.5, snow: .8, pulse: [.70, .55, .95] })],
  [6980, L([.018, .010, .056], [.030, .018, .092], [.044, .030, .145], [.09, .06, .16], { haze: 2.8, amb: 1.55, snow: .8, pulse: [.70, .55, .95] })],
  [7120, L([.005, .012, .040], [.008, .022, .068], [.012, .040, .11], [.03, .06, .13], { haze: 2.9, amb: 1.6, snow: .7, pulse: [.40, .50, .75] })],
  [7420, L([.004, .010, .034], [.006, .018, .058], [.009, .030, .09], [.02, .04, .10], { haze: 3.0, amb: 1.65, snow: .7, pulse: [.40, .45, .60] })],
  [7510, L([.006, .012, .036], [.009, .020, .058], [.012, .032, .09], [.03, .05, .10], { haze: 2.6, amb: 1.4, lamp: 1.5, snow: .7 })],
  [7640, L([.060, .022, .046], [.056, .032, .095], [.034, .046, .16], [.13, .08, .13], { haze: 2.8, amb: 1.05, lamp: 1.7, glow: [.05, .02, .02], snow: 1 })],
  [8300, L([.088, .030, .055], [.075, .040, .105], [.040, .060, .19], [.16, .10, .14], { haze: 3.0, amb: 1.1, lamp: 1.7, glow: [.09, .03, .02], snow: .8 })],
  [8560, L([.026, .036, .130], [.040, .060, .215], [.050, .13, .36], [.20, .22, .34], { haze: 2.6, amb: 1.05, lamp: 1.9, glow: [.05, .02, .06], snow: .4 })],
  [9020, L([.018, .058, .130], [.030, .095, .20], [.045, .19, .34], [.24, .28, .34], { haze: 2.7, amb: 1.0, lamp: 1.9, glow: [.03, .03, .05], snow: .4 })],
  // deep blue and gold: the fleet, lamp by lamp
  [9160, L([.004, .040, .100], [.008, .078, .175], [.022, .17, .32], [.36, .46, .46], { haze: 2.6, amb: .84, lamp: 1.9, shaft: .6, glow: [.16, .09, .02], snow: .7 })],
  [9640, L([.006, .036, .104], [.011, .070, .175], [.026, .15, .32], [.32, .42, .46], { haze: 2.6, amb: .84, lamp: 1.9, shaft: .6, glow: [.16, .09, .02], snow: .7 })],
  [9720, L([.052, .028, .150], [.070, .055, .25], [.060, .13, .42], [.26, .20, .46], { haze: 3.0, amb: 1.15, lamp: 1.9, glow: [.08, .03, .09] })],
  [10180, L([.052, .028, .150], [.070, .055, .25], [.060, .13, .42], [.26, .20, .46], { haze: 3.0, amb: 1.1, lamp: 1.9, glow: [.08, .03, .09] })],
  // the first light from above that is more than a guess, and it falls on gold
  [10380, L([.010, .092, .128], [.022, .180, .215], [.075, .40, .43], [2.5, 1.50, .56], { haze: 2.5, amb: .62, lamp: 1.5, shaft: .7, glow: [.22, .13, .03] })],
  [10800, L([.010, .092, .145], [.022, .180, .245], [.070, .40, .47], [2.2, 1.40, .62], { haze: 2.5, amb: .66, lamp: 1.5, shaft: .7, glow: [.18, .12, .04] })],
  [10880, L([.012, .078, .190], [.026, .16, .32], [.060, .34, .56], [.32, .42, .50], { haze: 2.7, amb: 1.0, lamp: 1.6, shaft: .45, glow: [.03, .08, .10] })],
  [11400, L([.010, .140, .330], [.03, .32, .58], [.13, .64, .90], [.90, 1.25, 1.35], { haze: 2.3, amb: 1, lamp: 1.4, shaft: .9, glow: [.05, .16, .20], below: 1 })],
  [11930, L([.010, .150, .290], [.03, .33, .50], [.14, .66, .80], [1.0, 1.3, 1.2], { haze: 2.4, amb: 1, lamp: 1.3, shaft: 1, glow: [.07, .18, .16], below: 1 })],
  [12110, L([.022, .125, .070], [.075, .30, .125], [.38, .74, .27], [1.75, 1.55, .62], { haze: 3.0, amb: .95, lamp: 1.2, shaft: 1.3, caustic: .5, glow: [.32, .28, .05], snow: .6 })],
  [12740, L([.012, .150, .235], [.05, .36, .46], [.24, .80, .86], [1.55, 1.50, 1.05], { haze: 2.5, amb: .92, lamp: 1.2, shaft: 1, caustic: .8, glow: [.12, .24, .18], snow: .25 })],
  [13320, L([.010, .110, .260], [.035, .30, .54], [.20, .70, .95], [.85, 1.25, 1.45], { haze: 2.3, amb: 1, lamp: 1.3, shaft: .9, glow: [.05, .16, .24], snow: .4, below: .9 })],
  [14000, L([.014, .150, .330], [.05, .38, .62], [.28, .82, 1.02], [.95, 1.35, 1.5], { haze: 2.4, amb: .95, lamp: 1.3, shaft: 1, glow: [.08, .20, .26], below: .85 })],
  [14560, L([.016, .140, .300], [.055, .34, .56], [.30, .74, .94], [1.0, 1.4, 1.5], { haze: 2.3, amb: .82, lamp: 1.3, shaft: 1.1, glow: [.10, .20, .24], below: .85 })],
  [14960, L([.018, .125, .270], [.055, .29, .48], [.28, .60, .78], [1.2, 1.3, 1.2], { haze: 2.2, amb: .74, lamp: 1.4, shaft: 1.3, glow: [.22, .18, .10] })],
];
for (const [m, l] of LIGHT) if (m > 7460) l.pulse = HERS;
function light(s) {
  const m = s / U; let i = 0; while (i < LIGHT.length - 2 && LIGHT[i + 1][0] <= m) i++;
  const [m0, a] = LIGHT[i], [m1, b] = LIGHT[i + 1], k = smooth(m0, m1, m), o = {};
  for (const key in a) o[key] = key === "sky" ? a.sky.map((c, j) => mix3(c, b.sky[j], k)) : Array.isArray(a[key]) ? mix3(a[key], b[key], k) : lerp(a[key], b[key], k);
  return o;
}

// ---- what is asked, at a rowed metre (0: at the ice). Nobody speaks until she is found, so nothing before that has a line of its own.
const ASKS = [
  [430, "hum", "soft", 4, "4 long glides", "She was here"],
  [1462, "school", "even", 6, "6 even strokes", "They let you in"],
  [2121, "whale", "rest", 5, "Rest. Look left.", "It saw you"],
  [2830, "jelly", "even", 6, "6 even strokes", "They glow with you"],
  [3535, "hull", "hold", 5, "5 equal pulls", "Straight through"],
  [4330, "hum", "soft", 4, "4 long glides", "Further. Deeper."],
  [5152, "angler", "strong", 5, "Not her! 5 strong pulls", "Gone"],
  [6163, "lake", "rest", 5, "Rest. Listen.", "That was her"],
  [6790, "hum", "soft", 5, "5 long glides", "Closer"],
  [7473, "found", "rest", 5, "Stop. Be still.", "Her"],
  [7560, "haul", "hold", 6, "6 equal pulls", "Off the bottom", "Now lift. Steady, or the knot slips."],
  [8640, "reef", "even", 8, "8 even strokes", "Awake", "It was never grey down here. Only dark."],
  [9330, "ships", "hold", 6, "6 equal pulls", "All hands lit", "Those lamps drowned too. Remind them."],
  [9860, "jelly", "even", 6, "6 even strokes", "They'll come along"],
  [10170, "haul", "strong", 6, "6 strong pulls", "Over the ledge", "This is the heavy part. I remember it."],
  [10950, "hum", "soft", 5, "5 long glides", "She is humming"],
  [11572, "calf", "rest", 5, "Rest. Look left.", "They'll remember"],
  [12200, "kelp", "hold", 7, "7 equal pulls", "Look up"],
  [12960, "haul", "strong", 6, "6 strong pulls", "Nearly light"],
  [13760, "haul", "soft", 5, "5 long glides", "Easy"],
  [14420, "haul", "even", 7, "7 even strokes", "Almost there"],
  [0, "ice", "strong", 7, "7 strong. Break it!", "Through!", "Pull where it is brightest."],
];
const BEATS = [
  { at: 6, do: "dive" }, { at: 1720, do: "edge" }, { at: 2110, do: "whale" }, { at: 5100, do: "angler" }, { at: 7000, do: "near" },
  { at: 7700, say: "It was very quiet up here without you two." }, { at: 7930, say: "The rope broke. Not you. Ropes do that." }, { at: 9640, say: "From here on, everything is up." },
  { at: 10556, say: "That is older than writing. Look what is on the rope." }, { at: 11550, say: "Here comes a big one, with a small one." }, { at: 11780, say: "They only sing when she is in the water." }, { at: 12420, say: "Green. I had forgotten green." },
  { at: 13060, say: "You have not let go once. I noticed." }, { at: 14020, say: "There is no way out up there. You make one." }, { at: 14144, say: "He is waiting for summer. Leave him be." },
];
const BEFORE = [
  [0, "The rope broke, and every light went out with her. There is one way to look for her, and it is down."],
  [1200, "No voice. No rope. Only water, and something far below that hums."],
  [3000, "Easy strokes let the boat sink. When it is quiet enough, you can hear her."],
  [5400, "It is very dark now. The hum is stronger when you rest."],
  [7500, "Found, among the bones of something that sang. It is a long way up."],
  [10000, "Whatever she passes takes its colour back."],
  [13300, "The light above is white, and it does not move. Ice."],
];

const scenery = t => D.dress(t, { kindAt, kept, obstacles, arches, reefs, pools, poolAt, waterY, centre, halfWidth, TOWER, GREAT_SHIP, HULL, STATUES, FOUND, END, ANGLER, sleeper, whales, smokers });

const deep = defineWorld({
  id: "deep", name: "The Deep", metres: 15000, travel: "dive", surface: "none", range: 7, rise: 0, horizon: false, avoid: 3.4,
  centre, halfWidth, waterY, land, paint, scenery, obstacles, kept, light, treasure,
  view: { free: true, dist: 13.5, high: 4.3, pitch: -.15, fov: 46 },
  boosts: false,        // until she is found: then the actors switch it on
  boost: { name: "Moonrise", call: "3 big pulls!" },
  marks: ["Harbour", "Edge", "Jelly", "Mast", "Black", "Lake", "Silent", "Ember", "Coral", "Lamplit", "Whale", "Kelp", "Sunken", "Ice", "Morning"], markWord: "Bell",
  places: { hums, arches, reefs, schools, pools },
  challenges: (s0, s1) => ASKS.map(([m, kind, type, n, call, done, say]) => ({ s: m === 0 ? END - 190 : at(m), kind, type, n, call, done, say, ...(type === "rest" ? { seconds: 18 } : {}) })).filter(c => c.s >= s0 && c.s < s1),
  foundSay: "There she is.",      // said by the actors, at the moment the rope is tied
  beats: BEATS, before: BEFORE, after: { crossing: "white", say: "Breathe." },
});
export default deep;
export { hums, arches, reefs, schools, pools };
