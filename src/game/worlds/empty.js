// World 8. The Empty: the sky, as somebody would paint it who has only ever seen rivers. Somewhere ahead is a gap in the
// stars, exactly her size. Everything here is made of facets that come loose at their edges, and the river itself is light.
import { R, clamp, h2, hex, lerp, mix3, noise, norm, pick, rr, seed, smooth } from "../maths.js";
import { CHUNK, MARK_EVERY, UNITS_PER_METRE, defineWorld } from "../course.js";
import * as E from "./empty-models.js";
const U = UNITS_PER_METRE;

// ---- the way, in rowed metres: what kind of place it is, and in which light
const PLAN = [
  [0, "open", "dusk"], [230, "shallows", "teal"], [820, "meadow", "blue"], [1480, "cliffs", "wine"], [2120, "trees", "rose"], [2720, "harbour", "amber"], [3420, "open", "deep"], [4020, "meadow", "mint"], [4640, "lake", "indigo"],
  [5440, "cliffs", "teal"], [6060, "rings", "ice"], [6780, "shallows", "gold"], [7380, "trees", "violet"], [7960, "cliffs", "rose"], [8440, "meadow", "blue"], [9200, "shallows", "mint"], [9640, "reach", "gold"], [10560, "open", "wine"],
  [11060, "moons", "silver"], [12060, "banks", "dusk"], [12900, "open", "deep"], [13250, "dark", "dark"], [14350, "gap", "gap"],
].map(([m, kind, light]) => ({ s: m * U, kind, light })), BLEND = 80;
export const LENGTH = 15000 * U, CALL = 14870 * U, DARK = 13250 * U, HERD = 8470 * U, CHASE = 9940 * U, LAKE = 5040 * U, HARBOUR = 3090 * U, RETURN = 10700 * U, LOOK = 3700 * U, LITTLE = 11716 * U, BANKS = [12060 * U, 12900 * U];
const place = s => { let i = 0; while (i + 1 < PLAN.length && s >= PLAN[i + 1].s) i++; return i; };
export const kindAt = s => PLAN[place(s)].kind;
/** Something that depends on the kind of place, going over from one to the next. */
const over = (table, s) => { const i = place(s), t = PLAN[i], v = table[t.kind], n = PLAN[i + 1]; if (i && s < t.s + BLEND) return lerp(table[PLAN[i - 1].kind], v, smooth(-BLEND, BLEND, s - t.s)); return n && s > n.s - BLEND ? lerp(v, table[n.kind], smooth(-BLEND, BLEND, s - n.s)) : v; };
const WIDE = { open: 30, shallows: 13, meadow: 10.5, cliffs: 10.5, trees: 12, harbour: 27, lake: 128, rings: 34, reach: 19, moons: 21, banks: 15, dark: 34, gap: 34 };
const FLOWS = { open: 0, shallows: 1, meadow: 1, cliffs: 1, trees: 1, harbour: 1, lake: 1, rings: 0, reach: 1, moons: 1, banks: 1, dark: 0, gap: 0 };
const SHORE = { open: 0, shallows: 1, meadow: 1, cliffs: 1, trees: .9, harbour: .8, lake: 0, rings: 0, reach: .85, moons: 1, banks: 1, dark: 0, gap: 0 };
/** Where the comets are tied up. */
export const BERTHS = Array.from({ length: 9 }, (_, i) => ({ i, s: (2992 + i * 26) * U, side: i % 2 ? 1 : -1, r: lerp(.85, 1.5, h2(i, 71)) }));
export const berthAt = p => centre(p.s) + p.side * (halfWidth(p.s) - 9.5);
/** How much of the river of stars there is, 0 to 1. */
export const flows = s => over(FLOWS, s);

// ---- the course. It bends gently, so that the gap is always somewhere ahead
const centre = s => 30 * Math.sin(s / 196 + 1.1) + 12 * Math.sin(s / 101 + 2.3);
const halfWidth = s => over(WIDE, s) + 2.6 * (noise(s / 34, 3) - .5) * clamp(over(FLOWS, s) * 1.2);
/** It climbs all the way, as slowly as a river falls. */
const climb = s => .0045 * s + 2.6 * Math.sin(s / 205) + 1.2 * Math.sin(s / 88 + 1), still = [LAKE, CALL + 60];
const height = s => { let y = climb(s); for (const c of still) y = lerp(climb(c), y, smooth(230, 560, Math.abs(s - c))); return y; };      // level over the lake, and at the end
/** The landmarks: figures half drawn in stars. */
export const FIGURES = ["heron", "salmon", "goat", "stag", "moth", "cat", "dragon", "whale", "jelly", "deer", "swan", "rower", "lamp"];
const NAMES = ["Heron", "Salmon", "Goat", "Stag", "Moth", "Cat", "Dragon", "Whale", "Jellyfish", "Reindeer", "Swan", "Rower", "Lamp", "", "Her Place"];
/** Where figure i stands: beside the way, on alternate sides, further out where the river is wide. */
export const figureAt = i => { const s = i * MARK_EVERY * U + 60, side = i % 2 ? 1 : -1, off = { 1: 21, 2: 12, 6: 22, 7: 0, 8: 36, 9: 30, 12: 0, 13: 24 }[i] ?? 22; return { i, s, side, x: centre(s) + side * off, y: height(s) }; };
const nearFigure = (s, r = 70) => { const i = Math.round((s - 60) / (MARK_EVERY * U)); return i > 0 && i < 14 && Math.abs(s - figureAt(i).s) < r; };

const STEP = 118;
function obstacles(s0, s1) {      // bars of dust in the river, to steer round
  const out = [];
  for (let i = Math.max(1, Math.ceil((s0 - 40) / STEP)); i * STEP < s1 + 40; i++) {
    const s = i * STEP + (h2(i, 4) - .5) * 50, side = h2(i, 5) < .55 ? -1 : 1, kind = kindAt(s);
    if (s < s0 || s >= s1 || h2(i, 3) < .3 || !["shallows", "reach", "trees", "banks"].includes(kind) || kindAt(s - 60) !== kind || kindAt(s + 60) !== kind || nearFigure(s, 40)) continue;
    out.push({ s, x: centre(s) + side * (5.9 + 1.6 * h2(i, 6)), side, kind: "bar", id: i });
  }
  return out;
}

// ---- the banks: stardust, blown into low dunes, going to pieces further out
const REACH = { open: 8, shallows: 9, meadow: 15, cliffs: 11, trees: 13, harbour: 7, lake: 6, rings: 8, reach: 8, moons: 13, banks: 12, dark: 8, gap: 8 };      // how wide a bank is before it goes to pieces
const LIFT = { shallows: .5, meadow: .7, cliffs: 2.2, trees: 1.0, harbour: .5, reach: .6, moons: .9, banks: .8 };
function land(x, s, d = empty.bank(x, s)) {
  if (d < 0) return height(s) - .5 * smooth(0, 1.4, -d);
  const kind = kindAt(s), l = LIFT[kind] ?? .5, dune = noise(x * .06 + 8, s * .06), h = .34 * (1 - Math.exp(-d / .5)) + l * smooth(1, 16, d) * (3.4 * dune + 1.1 * noise(x * .19, s * .19)) - smooth(.55, 1.7, d / over(REACH, s)) * (2.5 + 7 * noise(x * .07, s * .07 + 4));
  return height(s) + h;
}
function paint({ x, s, d, steep }) {
  const there = over(SHORE, s); if (there < .05 || d < -.9) return null;
  const patch = noise(x * .085 + 20, s * .085), e = d / over(REACH, s), whole = there * 1.35 - smooth(.25, 1.5, e) * 1.6 + (patch - .5) * 1.5 * smooth(.1, .6, e); if (R() > whole) return null;
  const pal = palAt(s), n = noise(x * .14, s * .14 + 9); let col = mix3(mix3(pal.sand, pal.mid, smooth(.5, 9, d + (n - .5) * 7)), pal.far, smooth(7, 20, d + (n - .5) * 10)); col = mix3(col, pick([pal.light, pal.deep, pal.mid]), .10 + .14 * R());
  if (kindAt(s) === "meadow") col = mix3(col, pick(pal.grass), .55 * smooth(.4, 3, d) * smooth(34, 14, d));
  if (d < .55) return [mix3(pal.edge, pal.sand, R() * .7), [.20 + .5 * R() ** 2, 0, .1]];
  return [mix3(col, pal.deep, clamp(steep * .9)), [.03 + .16 * R() ** 2 * smooth(24, 2, d), 0, 0]];
}

// ---- what stands there. Every place has a number, so it always comes out the same
const slots = (s0, step, key, fn) => { for (let j = Math.ceil(s0 / step); j * step < s0 + CHUNK; j++) { seed(j * 7919 + key * 104729 + 11); fn((j + .7 * (h2(j, key) - .5)) * step, j, k => h2(j * 1.37 + key * 31.7, k + .5)); } };
/** Nothing may stand where the viewer comes by, a little behind the boat and to its right. */
const clear = (s, side, off, r) => !(side < 0 && Math.abs(s - LITTLE) < 26 && off - r < 24) && off - r > (side > 0 ? 8.4 : 6.6) && !near(s);
const near = s => obstacles(s - 4, s + 4).length > 0;
const beside = (s, side, off) => centre(s) + side * off;
function scenery({ B, s0 }) {
  const at = (x, y, s) => [x, y, -(s - s0)], ground = (x, s, sink = .1) => at(x, land(x, s) - sink, s), K = k => (s, m = 20) => kindAt(s) === k && kindAt(s - m) === k && kindAt(s + m) === k; B.jit = .05;
  const is = Object.fromEntries(Object.keys(WIDE).map(k => [k, K(k)]));
  for (const o of obstacles(s0, s0 + CHUNK)) { seed(o.id * 31 + 5); const pal = palAt(o.s), y = height(o.s); E.dissolve(B, () => .93, () => { B.ico(at(o.x, y - .1, o.s), [2.3, .62, 4.2], 1, .16, (q, n) => mix3(pal.sand, Math.abs(n[1]) > .8 ? pal.edge : pal.mid, .55), [.26, 0, 0], y - .2); B.ico(at(o.x + .6, y, o.s + 2.4), [1.4, .42, 2.0], 1, .16, pal.edge, [.42, 0, 0], y - .2); }); E.reeds(B, at(o.x, y + .3, o.s - .6), rr(1.8, 3.2), 9, pal, 3.2); E.star(B, at(o.x + rr(-.8, .8), y + .85, o.s + 1.6), rr(.22, .4), pal.tip, [2.6, 0, .4], R() * 6); }
  // by the water: reeds, and stars that have run aground
  slots(s0, 5.5, 1, (s, j, r) => { for (const side of [-1, 1]) { if (over(SHORE, s) < .75 || is.harbour(s) && r(3 + side) < .5 || r(1 + side) > (is.meadow(s) ? .35 : is.cliffs(s) ? .22 : .62)) continue; const w = halfWidth(s), x = beside(s, side, w + rr(-.6, 2.2)); E.reeds(B, ground(x, s, .3), rr(1.6, is.shallows(s) || is.banks(s) ? 5.4 : 3.2), 7 + Math.floor(5 * r(5)), palAt(s), 3); } });
  slots(s0, 9, 2, (s, j, r) => { const w = halfWidth(s); if (over(SHORE, s) < .6 || r(1) < .4) return; const side = r(2) < .5 ? -1 : 1, off = w + rr(1, 16); E.star(B, ground(beside(s, side, off), s, -.2), lerp(.18, .75, r(4) ** 3), palAt(s).tip, [2.8, 0, .4], R() * 6); });
  slots(s0, 13, 3, (s, j, r) => { if (flows(s) < .9 || r(1) < .45 || near(s)) return; const side = r(2) < .5 ? -1 : 1, off = lerp(5.6, halfWidth(s) - 1.2, r(3)); if (off < 5.6 || side > 0 && off < 7.6) return; E.star(B, at(beside(s, side, off), height(s) + .12, s), rr(.16, .42), palAt(s).tip, [3.4, 0, .4], R() * 6); });      // drifting in the river
  // a meadow under the stars
  slots(s0, 2.2, 4, (s, j, r) => { if (!is.meadow(s, 8)) return; const pal = palAt(s); for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { const off = halfWidth(s) + .7 + 14 * r(i * 4 + side + 2) ** 1.5; E.grass(B, ground(beside(s + i, side, off), s + i * .7), lerp(.8, 2.3, r(i + 20)), 5, pal); } if (r(40) < .30) { const side = r(41) < .5 ? -1 : 1; E.star(B, ground(beside(s, side, halfWidth(s) + 1 + 15 * r(42)), s, -rr(.8, 2.2)), rr(.10, .24), pick([pal.tip, pal.edge, pal.light]), [3.2, 0, .4]); } });
  // cliffs of dust, close by and high, with stars running down them
  for (const side of [-1, 1]) {
    slots(s0, 15, 10 + side, (s, j, r) => { if (!is.cliffs(s) || nearFigure(s, 34) || r(9) < .22) return; const w = lerp(5, 9.5, r(1)), h = lerp(7, 24, r(2) ** 1.7), off = halfWidth(s) + w * .72 + 1.5 + 5 * r(3); if (clear(s, side, off, w)) E.crag(B, at(beside(s, side, off), height(s) - 3.5, s), h, w, palAt(s), { levels: 4 + Math.floor(h / 8), lean: -side * .10 * r(4) }); });
    slots(s0, 27, 12 + side, (s, j, r) => { if (!is.cliffs(s, 34)) return; const w = lerp(13, 21, r(1)), h = lerp(24, 52, r(2)); if (r(8) < .3) return; E.crag(B, at(beside(s, side, halfWidth(s) + 30 + w * .6 + 10 * r(3)), height(s) - 10, s), h, w, palAt(s), { levels: 7, sides: 10, lean: -side * .06 }); });
  }
  slots(s0, 74, 14, (s, j, r) => { if (!is.cliffs(s, 30) || nearFigure(s, 40)) return; const side = j % 2 ? 1 : -1, x = beside(s, side, halfWidth(s) + 13), y = height(s) + rr(17, 25), pal = palAt(s); E.crag(B, at(x + side * 7, height(s) - 4, s), y - height(s) + 6, 9.5, pal, { levels: 5 }); E.fall(B, at(x - side * 1.6, y, s + 4), at(x - side * 1.6, y, s - 4), y - height(s) + .4, pal, { bow: -side * 2.6 }); });
  slots(s0, 164, 15, (s, j, r) => { if (!is.cliffs(s, 40) || nearFigure(s, 60)) return; const w = halfWidth(s); E.arch(B, centre(s) - w - 9, centre(s) + w + 9, height(s) - 2, rr(15, 21), rr(2.1, 3.1), palAt(s), -(s - s0)); });
  // a wood of clouds
  slots(s0, 11, 20, (s, j, r) => { if (!is.trees(s) || nearFigure(s, 30)) return; for (const side of [-1, 1]) { if (r(side + 2) < .25) continue; const h = lerp(11, 24, r(side + 5) ** 1.3), off = halfWidth(s) + h * .22 + 1 + 8 * r(side + 8); if (clear(s, side, off, h * .08)) E.tree(B, ground(beside(s, side, off), s, 1), h, r(side + 11) < .36 ? otherAt(s) : palAt(s), { crowns: h > 17 ? 4 : 3 }); } });
  slots(s0, 17, 21, (s, j, r) => { const w = is.trees(s) ? 1 : is.meadow(s) ? .30 : is.shallows(s) ? .28 : is.banks(s) ? .16 : is.reach(s) ? .3 : 0; if (r(1) > w) return; const side = r(2) < .5 ? -1 : 1, h = lerp(24, 48, r(3)); if (nearFigure(s, 90) && side === figureAt(Math.round((s - 60) / (MARK_EVERY * U))).side) return; const x = beside(s, side, halfWidth(s) + 26 + 34 * r(4)), y = height(s) + lerp(-9, 5, r(5)), pal = palAt(s); E.isle(B, at(x, y, s), h * .30, pal); E.tree(B, at(x, y - .4, s), h, r(6) < .62 ? otherAt(s) : pal, { crowns: 4, det: 1 }); });
  // things a boat would find in any harbour: posts, a jetty, steps of light
  slots(s0, 24, 25, (s, j, r) => { if (!is.harbour(s, 30)) return; for (const side of [-1, 1]) { const w = halfWidth(s), pal = palAt(s); if (r(side + 3) < .6) jetty(B, at(beside(s, side, w + 1.6), height(s), s), -side, lerp(6, 13, r(side + 6)), pal); } });
  for (const p of BERTHS) if (p.s >= s0 && p.s < s0 + CHUNK) { const x = berthAt(p), y = height(p.s), pal = palAt(p.s); B.tube([at(x, y - 3, p.s), at(x, y + 1.9, p.s)], .16, 6, pal.sand, [0, 1], [.2, 0, 0]); B.tube([at(x, y + 1.3, p.s), at(x, y + 1.6, p.s)], .24, 6, pal.edge, [1, 1], [.5, 0, 0]); }
  // old shapes of hers
  slots(s0, 17, 30, (s, j, r) => { if (!is.moons(s) || nearFigure(s, 26)) return; const k = clamp((s / U - 11060) / 1000), side = j % 2 ? 1 : -1, part = clamp(.05 + k * .84 + .06 * (r(1) - .5), .05, .93), q = lerp(1.6, 6.4, r(2) ** 1.6), off = halfWidth(s) + q * .3 - 3 + 11 * r(3); if (!clear(s, side, off, q)) return; const flat = r(4) < .25; E.oldMoon(B, ground(beside(s, side, off), s, -q * (flat ? .25 : .62)), q, part, side * -.5 + .5 * (r(5) - .5), flat ? 1.4 * side : rr(-.55, .55), palAt(s)); });
  slots(s0, 46, 31, (s, j, r) => { if (!is.moons(s, 40) || nearFigure(s, 60)) return; const k = clamp((s / U - 11060) / 1000), side = j % 2 ? -1 : 1, q = lerp(11, 19, r(2)); E.oldMoon(B, at(beside(s, side, halfWidth(s) + 34 + 22 * r(3)), height(s) + q * .45, s), q, clamp(.08 + k * .8, .08, .9), side * -.55, rr(-.4, .4), palAt(s)); });
  if (156 >= s0 && 156 < s0 + CHUNK) { const pal = palAt(156); E.star(B, at(empty.path(156) - 1.2, height(156) + 5.0, 156), 1.05, pal.tip, [1.5, 0, .5], .4); }      // the first star, just above your head
  if (LITTLE >= s0 && LITTLE < s0 + CHUNK) { seed(12); const x = centre(LITTLE) - 7.4, y = height(LITTLE), pal = palAt(LITTLE); B.ico(at(x, y - .2, LITTLE), [2.4, .55, 3.2], 1, .14, (q, n) => mix3(pal.sand, pal.edge, .5), [.24, 0, 0], y - .3); E.reeds(B, at(x - 1.6, y + .1, LITTLE + 1), 2.1, 9, pal, 3); }      // how she was, on the first evening
  // and everywhere, further off: heaps of coloured dust, big enough to have weather
  for (const side of [-1, 1]) {
    slots(s0, 58, 40 + side, (s, j, r) => { if (["dark", "gap"].includes(kindAt(s + 60)) || kindAt(s) === "dark" || r(1) < (is.open(s) ? .55 : .25)) return; const q = lerp(20, 44, r(2)), off = Math.max(halfWidth(s) + 36, lerp(78, 150, r(3))) + q * .4; E.heap(B, at(beside(s, side, off), height(s) + lerp(-34, 26, r(4)) - q * .3, s), q, r(7) < .42 ? otherAt(s) : palAt(s + 200 * (r(5) - .5)), { n: 9, det: 1, flat: lerp(.5, .95, r(6)) }); });
    slots(s0, 150, 44 + side, (s, j, r) => { if (s > DARK - 200 || r(1) < .3) return; const q = lerp(60, 96, r(2)); E.heap(B, at(beside(s, side, lerp(210, 300, r(3))), height(s) + lerp(-60, 20, r(4)), s), q, r(7) < .5 ? otherAt(s) : palAt(s + 260), { n: 10, det: 2, flat: lerp(.55, 1.1, r(6)), glow: .08 }); });
  }
  slots(s0, 15, 50, (s, j, r) => { if (s < 60 || s > LENGTH - 420 || flows(s) > .4 && !(is.lake(s) && r(1) > .55)) return; const dark = kindAt(s) === "dark"; if (r(1) < (dark ? .82 : .3)) return; const side = r(2) < .5 ? -1 : 1, q = lerp(.5, 1.9, r(3) ** 2), off = lerp(8.6, 24, r(4)); E.dissolve(B, () => .82, () => B.ico(at(beside(s, side, off), height(s) + lerp(-5, 6, r(5)), s), [q, q * .7, q * 1.2], 1, .22, (p, n) => mix3(palAt(s).mid, palAt(s).light, clamp(n[1])), [dark ? .03 : .3, 0, 0]), q); });      // crumbs, where there is no river: something always goes by
  B.jit = .05;
}
/** Pale boards on thin legs that reach down into nothing. */
export function jetty(B, p, side, length, pal) {
  for (let i = 0; i < length / .62; i++) B.box(add3(p, side * i * .62, .55, rr(-.05, .05)), [.52, .09, 1.7], mix3(pal.edge, pal.sand, .3 + .5 * R()), 0, [.24, 0, 0]);
  for (let i = .2; i <= length; i += 2.6) for (const d of [-.8, .8]) B.tube([add3(p, side * i, -2.6, d), add3(p, side * i, 1.0, d)], [.02, .09], 5, pal.mid, [0, 1], [.12, 0, 0]);
}
const add3 = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z];

// ---- the light. sky: from the level of the river up (and down); neb: the colours of the clouds painted on it; river: shallow, middle, deep
const c3 = (...a) => a.map(h => hex(h));
const L = (sky, neb, river, o) => ({ sky: c3(...sky), neb: c3(...neb), river: c3(...river), sun: [.80, .34, -.30], sunCol: [1.7, 1.05, .62], glow: [.05, .03, .04], amb: 1.15, haze: .34, lamp: 2.6, stars: 1, ...o, sunCol: (o.sunCol ?? [1.7, 1.05, .62]).map(v => v * .56) });
const LIGHTS = {
  dusk: L(["#2c3f7a", "#26306c", "#171f52", "#0b1034"], ["#c8587c", "#3a7fb8", "#e9a35c"], ["#ffd9a0", "#3d5fa8", "#141c4e"], { sunCol: [1.9, 1.0, .72] }),
  teal: L(["#1f6f82", "#185572", "#123258", "#0a1536"], ["#2fb8a4", "#c67f34", "#5a3f9c"], ["#d8f0b8", "#1f8a8c", "#0c3358"], { sunCol: [2.0, 1.20, .60] }),
  blue: L(["#2a55a0", "#244284", "#182758", "#0b1236"], ["#4a7fe0", "#8c4fc0", "#5fd0c8"], ["#d0e8ff", "#3a6cc0", "#14235e"], { sun: [-.78, .36, -.34], sunCol: [1.5, .92, 1.1] }),
  wine: L(["#5a2a58", "#46225a", "#2a184a", "#120d30"], ["#e8784a", "#a8346c", "#4f58b8"], ["#ffc890", "#a03a58", "#381440"], { sunCol: [1.75, 1.0, .74] }),
  rose: L(["#a04a78", "#743a78", "#3f2560", "#1a123c"], ["#ff9f8c", "#8f4fc8", "#4fa8c8"], ["#ffd8c8", "#c05a88", "#46206a"], { sun: [-.80, .36, -.30], sunCol: [2.2, 1.10, .80] }),
  amber: L(["#2f5a86", "#28456f", "#1b2a54", "#0c1434"], ["#e89a40", "#2f8aa8", "#8a4a6c"], ["#ffdc98", "#5a7a94", "#142c52"], { sunCol: [2.3, 1.30, .52] }),
  deep: L(["#1c3a72", "#182c5e", "#101c44", "#080d2a"], ["#2f6ab0", "#5a3a98", "#b0603c"], ["#bcd8ff", "#2c4a94", "#0e1a48"], { sunCol: [1.3, .82, .66], amb: 1.05 }),
  violet: L(["#5c4aa8", "#46388c", "#2a215e", "#120f36"], ["#b46ae0", "#4f8fe0", "#e88aa0"], ["#ecd8ff", "#7a5cc8", "#2a1f64"], { sun: [-.78, .38, -.30], sunCol: [1.8, 1.05, 1.15] }),
  indigo: L(["#33479c", "#2a3580", "#1a1f56", "#0a0d30"], ["#e8b460", "#6a58d8", "#38a8c0"], ["#fff0c8", "#4a58b8", "#161c58"], { sunCol: [1.9, 1.25, .70] }),
  gold: L(["#b0683c", "#7e4450", "#43285c", "#1a143c"], ["#ffc05c", "#d8586c", "#6a5cc0"], ["#fff0c0", "#d08a48", "#5a2850"], { sunCol: [2.7, 1.55, .66] }),
  mint: L(["#2f8a7c", "#22686f", "#163e58", "#0a1a38"], ["#7ee8a0", "#2f8ac0", "#e0c060"], ["#eaffd0", "#2fa088", "#0f4058"], { sun: [-.80, .36, -.30], sunCol: [1.7, 1.45, .72] }),
  ice: L(["#5a8cc8", "#3f66a8", "#243a78", "#0e163e"], ["#a8e0ff", "#7a7ae8", "#e8a8c8"], ["#f0fbff", "#5a9ad0", "#1c3472"], { sunCol: [1.7, 1.35, 1.05] }),
  silver: L(["#4a5088", "#3c3c74", "#242350", "#0e0f2c"], ["#c8b8e8", "#6a4a90", "#d8a878"], ["#f4ecff", "#6a6aa0", "#22244e"], { sunCol: [1.7, 1.25, .92] }),
  dark: L(["#0a1022", "#080d1e", "#060a18", "#040610"], ["#10182c", "#140f24", "#0c1420"], ["#5a6a90", "#141c38", "#080c1e"], { sunCol: [.05, .05, .08], glow: [0, 0, 0], amb: .5, lamp: 3.6, stars: .05, haze: .2 }),
  gap: L(["#1a2450", "#151c44", "#0f1434", "#080b22"], ["#3a4a90", "#6a4a80", "#8a6a50"], ["#dfe4ff", "#3a4a88", "#10183e"], { sunCol: [.34, .30, .40], amb: .8, lamp: 3.6, stars: .7, haze: .2 }),
};
const MIX = 130;
function light(s) {
  const i = place(s), a = LIGHTS[PLAN[i].light], n = PLAN[i + 1], t = n ? smooth(n.s - MIX, n.s + 30, s) : 0, b = LIGHTS[n?.light ?? PLAN[i].light]; if (t <= 0) return a; const m = {};
  for (const k in a) m[k] = Array.isArray(a[k]) ? (Array.isArray(a[k][0]) ? a[k].map((c, j) => mix3(c, b[k][j], t)) : mix3(a[k], b[k], t)) : lerp(a[k], b[k], t);
  m.sun = norm(m.sun); return m;
}
const PAINTS = { dusk: "violet", teal: "teal", blue: "blue", wine: "wine", rose: "rose", amber: "amber", deep: "blue", violet: "violet", indigo: "gold", gold: "gold", mint: "mint", ice: "ice", silver: "silver", dark: "silver", gap: "silver" };
/** The colours to build with at s. */
export const palAt = s => E.PALS[PAINTS[PLAN[place(s)].light]];
/** And a second set for some of the trees and heaps, so that no place has only one colour. */
const SECOND = { dusk: "teal", teal: "gold", blue: "rose", wine: "violet", rose: "mint", amber: "teal", deep: "wine", violet: "mint", indigo: "teal", gold: "violet", mint: "rose", ice: "rose", silver: "amber", dark: "silver", gap: "silver" };
const otherAt = s => E.PALS[SECOND[PLAN[place(s)].light]];

// ---- what is asked. Gentle nearly all of it: long recoveries, equal pulls, rest. Once, two thirds of the way, she wants to play
const asks = [
  [215, "glide", "soft", 3, "3 long glides", "There it goes", "It is still a river. You know what to do with a river."],
  [870, "wake", "even", 6, "6 even strokes", "Good evening"],
  [1560, "falls", "hold", 5, "5 equal pulls", "All of it runs"],
  [2230, "bloom", "soft", 5, "5 long glides", "In flower"],
  [2925, "comets", "hold", 6, "6 equal pulls", "Off they go", "Comets, tied up for the season. Those knots won't hold."],
  [LOOK / U - 8, "look", "rest", 5, "Rest. Look down.", "All that way"],
  [4800, "lake", "soft", 5, "5 long glides", "Round it goes"],
  [5600, "falls", "even", 6, "6 even strokes", "All of it runs"],
  [6190, "rings", "hold", 6, "6 equal pulls", "In tune"],
  [7470, "bloom", "soft", 5, "5 long glides", "In flower"],
  [HERD / U, "herd", "even", 8, "8 even strokes", "All of them", "You know these. They know you."],
  [CHASE / U, "chase", "strong", 6, "Catch her! 6 strong", "Side by side", "She isn't running away. She wants to play. Go on."],
  [11290, "moons", "soft", 5, "5 long glides", "All of her"],
  [LITTLE / U - 16, "little", "rest", 5, "Rest. Look left.", "Hello, you"],
  [12330, "bow", "soft", 5, "5 long glides", "They saw you"],
].map(([m, kind, type, n, call, done, say]) => ({ s: Math.round(m * U), kind, type, n, call, done, say }));
/** The last thing the story asks for. It goes on asking until the world ends; what comes of it is in actors/empty-ending.js. */
export const ASK = { s: CALL, kind: "gap", type: "rest", n: 8, call: "Stop rowing", done: " ", say: "That is far enough.", seconds: 900 };
asks.push(ASK);

const empty = defineWorld({
  id: "empty", name: "The Empty", metres: 15000, travel: "air", surface: "water", range: 2.2,
  centre, halfWidth, waterY: height, dry: s => 1 - flows(s), obstacles, land, paint, scenery, light, reachOut: 26, rise: 0, horizon: false,
  view: { dist: 13.5, high: 4.1, pitch: -.075, fov: 45, free: true },
  marks: NAMES, markWord: "", boost: { name: "Starwind", call: "3 big pulls!" },
  challenges: (s0, s1) => asks.filter(c => c.s >= s0 && c.s < s1),
  before: [
    [0, "No more wind, no more weather. Only stars, and somewhere ahead a dark spot, exactly her size."],
    [1000, "The way goes on as a river. You would not know what else to draw."],
    [3400, "The rope hangs loose between you now. She could be anywhere, and she is here."],
    [5400, "Everybody you met on the way is up here too, drawn in stars."],
    [9300, "The small light beside the dark spot is a lamp. Somebody has stayed up for you."],
    [11000, "She was a thin little thing once, and afraid of heights."],
    [13200, "It isn't far now. You could row slower. It would not help."],
  ],
  beats: [
    { at: 20, say: "Mind the first star. It is lower than it looks." }, { at: 100, say: "See the dark spot, among the stars? That is hers." }, { at: 1330, say: "Look at the rope. It hangs loose. She stays anyway." },
    // before a rest the voice never asks anybody to stop: the call does that
    { at: LOOK / U - 30, say: "You can see all of it from here." }, { at: 3820, say: "Look how dark it is down there without her." }, { at: 6830, say: "You row more quietly than you used to." }, { at: 9270, say: "The small light up there is mine. I came the long way round." }, { at: 10225, say: "I never once raced her. I was always so careful." },
    { at: RETURN / U - 20, say: "Look who is back. All by themselves.", do: "return" }, { at: LITTLE / U - 38, say: "On the left. That is how you found her." }, { at: 11966, say: "That one is new." }, { at: 12885, say: "After I let her down to you, my hands stayed shut for a week." }, { at: 14570, say: "There is my lamp. Don't wave. You are rowing." },
  ],
  after: { crossing: "dark" },
});
empty.level = height;      // nothing runs dry up here: dry() tells where there is no river at all
empty.markName = i => NAMES[(i - 1) % NAMES.length];
// what there is to gather lies along the way, and nothing at all once it gets dark
const all = empty.treasure; empty.treasure = (s0, s1) => all(s0, s1).filter(t => t.s > 150 && t.s < DARK - 60 && Math.abs(t.s - LOOK) > 60).map(t => ({ ...t, off: t.off * 1.7, up: (t.up || 0) * .34 }));
export default empty;
