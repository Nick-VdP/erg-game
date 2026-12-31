// What stands in the Deep: a drowned street, kelp, corals, ships, an older city, vents, a whale's bones, ice.
import { R, add, clamp, cross, h2, hex, lerp, mix3, mul, noise, norm, pick, rr, smooth, sub } from "../maths.js";
import { CHUNK } from "../course.js";
import { rock } from "../models.js";

const hexes = (...a) => a.map(hex), TAU = 6.283;
export const PAL = {
  sand: hexes("#d9c9a2", "#bfae8d", "#e6d9b6"), silt: hexes("#b3ab90", "#a29b83", "#c1b99d"), dusk: hexes("#9298b4", "#838aa8", "#a2a6bf"), rock: hexes("#7d7a92", "#6c6a84", "#918ba3"), slate: hexes("#56627f", "#485370", "#66718f"),
  basalt: hexes("#3b3846", "#2f2d3b", "#494553"), paving: hexes("#a59a90", "#8f8781", "#b8ab9c"), marble: hexes("#cfc8bb", "#bdb5a9", "#a9a29b"), moss: hexes("#5d8a5a", "#6f8f55", "#4b7a5e"), crust: hexes("#c9768f", "#b8688f", "#d98f8c", "#a9629a"),
  strata: hexes("#5f5688", "#4c4674", "#73659a", "#4a5488", "#83709c"), vein: hexes("#39d6e8", "#7a7bff"), plankton: hexes("#38c8f0", "#8f7bff"), ember: hexes("#ff7a22", "#ffb13d"), bone: hexes("#efe6d2", "#ddd2bd", "#fbf4e4"), ice: hexes("#7cc4e2", "#58a9d2", "#a8dcee", "#3f8fc2"),
  coral: hexes("#ff5f6d", "#ff8a3d", "#ffc13d", "#e94fa0", "#b45cff", "#ff9fb0", "#3fd6b8", "#ff6fcf", "#4fa8ff"), kelp: hexes("#7f8f2c", "#96a136", "#6a7f34", "#b0a83c"), wood: hexes("#7b6a5b", "#6a5b50", "#8c7a68", "#5a4d47"), rope: hex("#b9a27c"), iron: hex("#4c4a56"), brass: hexes("#a8843c", "#8d6c30", "#c49c4b"),
  wall: hexes("#c0644c", "#d79a52", "#6f94a0", "#dcc9a4", "#b9727a", "#8f8f6d"), roof: hexes("#8c4a40", "#6d4a55", "#4d5a6d"), dark: hex("#1c2436"), cream: hex("#eadfc8"), lamp: hex("#ffb45a"), gold: hex("#ffc45a"), red: hex("#e23a3a"),
};
// How a thing glows is one number, and it says when. Below 3: always. ANSWERS(g): when the ring of light of a pull runs over it.
// SLEEPS(g): grey and dark until her light has reached it, then in its own colour, glowing by g.
export const ANSWERS = g => 3 + Math.min(g, 2.3), SLEEPS = g => 5.6 + Math.min(g, 2.3);
/** What makes its own light has another colour in every canyon and every meadow, so that no dark kilometre looks like the last one. s in units, from the start. */
const VEINS = [PAL.vein, hexes("#ff4f9e", "#8f5bff"), hexes("#ffb648", "#ff6f8e")], FIELDS = [PAL.plankton, hexes("#e9e2ff", "#ffcf8a", "#a98bff"), hexes("#3fe0c0", "#62b8ff", "#fff0a8")], MIST = hexes("#5dffa0", "#b8ffb0");
export const veins = s => VEINS[s < 8000 ? 0 : s < 15000 ? 1 : 2], plankton = s => FIELDS[s < 10000 ? 0 : s < 15000 ? 1 : 2];

/** Builds something in a frame of its own (floor at y = 0), then sizes, leans and turns it, and stands it at p. */
export function stand(B, p, turn, build, { size = 1, lean = 0, roll = 0 } = {}) {
  const was = B.tf, cy = Math.cos(turn), sy = Math.sin(turn), cx = Math.cos(lean), sx = Math.sin(lean), cz = Math.cos(roll), sz = Math.sin(roll);
  B.tf = q => {
    const x0 = q[0] * size, y0 = q[1] * size, z0 = q[2] * size, x1 = x0 * cz - y0 * sz, y1 = x0 * sz + y0 * cz, y2 = y1 * cx - z0 * sx, z2 = y1 * sx + z0 * cx, r = [p[0] + x1 * cy + z2 * sy, p[1] + y2, p[2] - x1 * sy + z2 * cy];
    return was ? was(r) : r;
  };
  build(); B.tf = was;
}
const shade = (B, h, low = .55) => { B.ao = q => lerp(low, 1, clamp(q[1] / h)); }, plain = B => { B.ao = 1; B.sway = 0; };
const ring = (n, y, r, rz = r, turn = 0, wob = 0) => Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * TAU + turn, w = wob ? rr(1 - wob, 1 + wob) : 1; return [Math.cos(a) * r * w, y, Math.sin(a) * rz * w]; });

// ---- the drowned street
export function lantern(B, p, r, col, glow) {      // paper on a frame, round or long
  const h = r * rr(1.0, 1.7), y = p[1], q = (k, f) => ring(6, 0, r * f).map(v => [p[0] + v[0], y + k * h, p[2] + v[2]]);
  B.loft([q(-.9, .45), q(-.35, 1), q(.35, 1), q(.9, .45)], col, [0, 0], [glow, 0, .25]);
  B.loft([q(.88, .5), q(1.08, .5)], PAL.dark, [0, 1]); B.loft([q(-1.05, .45), q(-.88, .5)], PAL.dark, [1, 0]);
}
export const LANTERNS = hexes("#ff8a3a", "#ffb04a", "#ff6a4a", "#ffc870");
/** A tall narrow house. Stands at the origin with its front toward +z. */
export function house(B, w, deep, h, o = {}) {
  const c = o.col || pick(PAL.wall), trim = PAL.cream, x = w / 2, z = deep / 2, roof = pick(PAL.roof), kind = o.gable ?? Math.floor(R() * 3), top = h + w * (kind === 2 ? .5 : .75), broken = o.broken ?? R() < .3;
  B.ao = q => lerp(.45, 1, clamp(q[1] / h));
  const face = q => mix3(c, PAL.moss[0], clamp(.62 - q[1] / h * .7) * (R() < .6 ? .8 : .25));
  B.loft([[[-x, -1, -z], [x, -1, -z], [x, -1, z], [-x, -1, z]], [[-x, h * .5, -z], [x, h * .5, -z], [x, h * .5, z], [-x, h * .5, z]], [[-x, h, -z], [x, h, -z], [x, h, z], [-x, h, z]]], face, [0, 0]);
  for (const s of [-1, 1]) {        // the gable, in steps or a plain point
    const Z = s * z, F = s * (z + .22);
    if (kind === 1) for (let i = 0; i < 4; i++) { const u = x * (1 - i / 4), y0 = h + (top - h) * i / 4, y1 = y0 + (top - h) / 4 + .25; B.quad([-u, y0, F], [u, y0, F], [u, y1, F], [-u, y1, F], c); B.quad([-u, y1, F], [u, y1, F], [u, y1, Z - s * .3], [-u, y1, Z - s * .3], trim); } else B.tri([-x, h, Z], [x, h, Z], [0, top, Z], c);
    if (!(broken && s > 0)) B.quad([s * x * 1.08, h - .3, -z - .2], [s * x * 1.08, h - .3, z + .15], [0, top + .1, z + .15], [0, top + .1, -z - .2], roof);
    else for (let i = 0; i < 4; i++) B.tube([[x, h - .1, lerp(-z, z, (i + .5) / 4)], [0, top, lerp(-z, z, (i + .5) / 4)]], .13, 3, PAL.wood[0], [0, 0]);
  }
  const rows = Math.max(2, Math.floor(h / 3.1)), cols = w > 5.4 ? 3 : 2, lit = o.lit ?? 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const X = (i - (cols - 1) / 2) * w / cols, Y = 1.9 + j * (h - 1.6) / rows, W = w / cols * .30, H = 1.0, on = R() < lit;
    if (j === 0 && i === 0) { B.quad([X - W, 0, z + .06], [X + W, 0, z + .06], [X + W, 2.5, z + .06], [X - W, 2.5, z + .06], PAL.dark); continue; }
    B.quad([X - W - .2, Y - H - .2, z + .04], [X + W + .2, Y - H - .2, z + .04], [X + W + .2, Y + H + .2, z + .04], [X - W - .2, Y + H + .2, z + .04], trim);
    B.quad([X - W, Y - H, z + .08], [X + W, Y - H, z + .08], [X + W, Y + H, z + .08], [X - W, Y + H, z + .08], on ? PAL.lamp : PAL.dark, on ? [o.glow ?? 1.6, 0, .2] : [0, .5, 0]);
  }
  B.box([x * .5, top - .2, -z * .3], [.9, 2.2, .9], PAL.rock[1]); plain(B);
}
/** The clock tower. It leaned over the street as it sank, and stopped there. */
export function clockTower(B) {
  shade(B, 34, .4); const st = () => pick(PAL.paving), sq = (y, r) => [[-r, y, -r], [r, y, -r], [r, y, r], [-r, y, r]];
  B.loft([sq(-4, 4.2), sq(10, 3.7), sq(24, 3.4)], st, [0, 0]); B.loft([sq(24, 4.3), sq(25.2, 4.3)], PAL.cream, [1, 1]); B.loft([sq(25.2, 3.6), sq(33, 3.6)], st, [0, 0]); B.loft([sq(33, 4.4), sq(34, 4.4)], PAL.cream, [1, 1]);
  B.loft([sq(34, 3.9), sq(38, 2.2), sq(46, .1)], PAL.roof[2], [0, 0]);
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const at = (u, y, o = 3.75) => [dx * o + dz * u, y, dz * o - dx * u], disc = r => Array.from({ length: 12 }, (_, k) => at(Math.cos(k / 12 * TAU) * r, 29.2 + Math.sin(k / 12 * TAU) * r));
    B.fan(disc(2.9), at(0, 29.2), PAL.cream, [.35, 0, .2]); const hand = (a, l, w) => { const o = 3.95, d = [Math.cos(a), Math.sin(a)]; B.tri(at(-d[1] * w, 29.2 + d[0] * w, o), at(d[1] * w, 29.2 - d[0] * w, o), at(d[0] * l, 29.2 + d[1] * l, o), PAL.dark); }; hand(2.2, 2.4, .22); hand(.9, 1.7, .28);
    for (const y of [6, 13, 20]) B.quad(at(-.6, y, 3.95), at(.6, y, 3.95), at(.6, y + 2.6, 3.8), at(-.6, y + 2.6, 3.8), PAL.dark);
  }
  plain(B);
}
/** A stone bridge over the street, from bank to bank: x0 to x1, its arch as high as rise. */
export function stoneBridge(B, x0, x1, y, z, rise, wide = 4) {
  const n = 12, c = (x0 + x1) / 2, r = (x1 - x0) / 2, st = () => (R() < .2 ? pick(PAL.moss) : pick(PAL.paving));
  for (let i = 0; i < n; i++) {
    const P = k => { const a = Math.PI * k / n; return [c - Math.cos(a) * r, y + Math.sin(a) * rise]; }, a = P(i), b = P(i + 1), T = p => y + rise + 1.4 + (1 - ((p[0] - c) / r) ** 2) * 1.2;
    for (const s of [-1, 1]) { const Z = z + s * wide / 2; B.quad([a[0], a[1], Z], [b[0], b[1], Z], [b[0], T(b) + .9, Z], [a[0], T(a) + .9, Z], st); }
    B.quad([a[0], a[1], z - wide / 2], [b[0], b[1], z - wide / 2], [b[0], b[1], z + wide / 2], [a[0], a[1], z + wide / 2], mul(PAL.paving[1], .8)); B.quad([a[0], T(a), z - wide / 2], [b[0], T(b), z - wide / 2], [b[0], T(b), z + wide / 2], [a[0], T(a), z + wide / 2], st);
  }
}
/** A string of lanterns hung between two points. dead: how many of them have gone out. */
export function garland(B, a, b, sag, n, glow) {
  const P = t => { const q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]; return q; };
  B.tube(Array.from({ length: 9 }, (_, i) => P(i / 8)), .07, 3, PAL.dark, [0, 0]);
  for (let i = 1; i < n; i++) { const p = P(i / n), r = rr(.45, .7), on = R() < .6; lantern(B, [p[0], p[1] - r * 1.3, p[2]], r, on ? pick(LANTERNS) : mul(pick(LANTERNS), .3), on ? glow * rr(.6, 1.1) : 0); }
}

// ---- things that grow
export function kelp(B, p, h, o = {}) {
  const c0 = pick(PAL.kelp), n = o.far ? 5 : 9, a0 = R() * TAU, bx = rr(-.13, .13) * h, bz = rr(-.10, .10) * h, wave = rr(.7, 1.5), P = t => [p[0] + bx * t * t + Math.sin(t * 7 + a0) * wave * Math.sqrt(t), p[1] + h * t, p[2] + bz * t * t + Math.cos(t * 6 + a0) * wave * Math.sqrt(t)];
  B.sway = q => .85 * (h / 44) * clamp((q[1] - p[1]) / h) ** 1.3; B.ao = q => lerp(.38, 1, clamp((q[1] - p[1]) / (h * .6)));
  B.tube(Array.from({ length: n + 1 }, (_, i) => P(i / n)), Array.from({ length: n + 1 }, (_, i) => lerp(.15, .06, i / n)), 3, mul(c0, .6), [0, 0]);
  const m = Math.round(h * (o.far ? .46 : .86));
  for (let i = 1; i <= m; i++) {      // long leaves that stream upward from a float, thin enough for light to come through
    const t = i / m, q = P(t), a = a0 + i * 2.4, l = lerp(2.2, 4.4, R()) * (o.far ? 1.45 : 1) * (1 - .25 * t), w = l * .115, up = rr(.15, .75), d = [Math.cos(a), 0, Math.sin(a)], s = [-d[2], 0, d[0]], mid = add(q, [d[0] * l * .5, l * up * .55, d[2] * l * .5]), tip = add(q, [d[0] * l * .95, l * up * .7 - l * rr(0, .25), d[2] * l * .95]), c = mix3(c0, pick(PAL.kelp), .5), g = [.12 + .42 * t * t, .35, 0];
    B.tri(q, add(mid, mul(s, w)), tip, c, g); B.tri(q, add(mid, mul(s, -w)), tip, mul(c, 1.25), g);
    if (!o.far && i % 2 === 0) B.ico(add(q, mul(d, .28)), [.15, .24, .15], 0, 0, PAL.kelp[3], [.3, 0, 0]);
  }
  plain(B);
}
export function weed(B, p, h, n, pal = PAL.moss, m = [.06, 0, 0]) {      // low blades in a clump
  B.sway = q => .10 * clamp((q[1] - p[1]) / h) ** 1.5; B.ao = q => lerp(.5, 1, clamp((q[1] - p[1]) / h));
  for (let i = 0; i < n; i++) { const a = R() * TAU, q = R() * h * .3, b = add(p, [Math.cos(a) * q, -.1, Math.sin(a) * q]), w = h * .06, e = [Math.cos(a + 1.5) * w, 0, Math.sin(a + 1.5) * w], mid = add(b, [rr(-.15, .15) * h, h * .6, rr(-.15, .15) * h]), tip = add(mid, [rr(-.25, .25) * h, h * rr(.25, .45), rr(-.25, .25) * h]), c = mix3(pick(pal), pick(pal), R()); B.tri(sub(b, e), add(b, e), mid, c, m); B.tri(sub(mid, e), add(mid, e), tip, c, m); }
  plain(B);
}
const bright = () => pick(PAL.coral);
/** One coral of some kind, about r wide and high, standing at p. m: how it glows. */
export const CORAL = {
  brain(B, p, r, c, g) { const d = mul(c, .7); B.ico(add(p, [0, r * .25, 0]), [r, r * .72, r], 1, .07, () => (R() < .5 ? c : d), [SLEEPS(g * .5), 0, 0], p[1] - r * .1); },
  table(B, p, r, c, g) {
    B.tube([p, add(p, [rr(-.1, .1) * r, r * .5, rr(-.1, .1) * r])], [r * .16, r * .26], 5, mul(c, .6), [0, 0], [SLEEPS(0), 0, 0]);
    for (let i = 0; i < 2 + R() * 2; i++) { const y = r * (.5 + i * .34), q = r * rr(.8, 1.25) * (1 - i * .22), o = [rr(-.3, .3) * r, 0, rr(-.3, .3) * r], n = 9, e = ring(n, 0, q, q, R() * 6, .16).map(v => add(add(p, o), [v[0], y + r * .12 + rr(-.04, .06) * r, v[2]])), mid = add(add(p, o), [0, y, 0]), under = add(mid, [0, -r * .10, 0]); B.fan(e, mid, () => mix3(c, PAL.cream, R() * .3), [SLEEPS(g * .55), 0, 0]); for (let k = 0; k < n; k++) B.tri(e[k], e[(k + 1) % n], under, mul(c, .5), [SLEEPS(g * .2), 0, 0]); }
  },
  stag(B, p, r, c, g) {
    const tip = mix3(c, PAL.cream, .65), grow = (a, d, l, w, k) => { const b = add(a, mul(d, l)); B.tube([a, b], [w, w * .72], 4, mix3(mul(c, .75), c, 1 - k / 3), [0, k === 0], [SLEEPS(g * (.25 + .25 * (3 - k))), 0, 0]); if (k === 0) { B.ico(b, w * .95, 0, 0, tip, [SLEEPS(g), 0, 0]); return; } for (let i = 0; i < (k > 1 ? 3 : 2); i++) grow(b, norm(add(mul(d, .8), [rr(-1, 1) * .8, rr(.1, .7), rr(-1, 1) * .8])), l * rr(.62, .85), w * .7, k - 1); };
    for (let i = 0; i < 3; i++) grow(add(p, [rr(-.2, .2) * r, -.1, rr(-.2, .2) * r]), norm([rr(-.6, .6), 1, rr(-.6, .6)]), r * .42, r * .08, 2);
  },
  fan(B, p, r, c, g) {        // a flat lace that stands across the current
    const turn = rr(-.7, .7), n = 11, ux = Math.cos(turn), uz = Math.sin(turn), at = (a, q) => add(p, [Math.cos(a) * q * ux, .1 + Math.sin(a) * q * 1.25, Math.cos(a) * q * uz]); B.sway = q => .05 * clamp((q[1] - p[1]) / r);
    for (let k = 0; k < n; k++) { const a = lerp(.25, 2.9, k / n), b = lerp(.25, 2.9, (k + .72) / n), q = r * rr(.85, 1.15); B.tri(at(1.57, 0), at(a, q), at(b, q * rr(.9, 1.05)), k % 2 ? c : mul(c, .72), [SLEEPS(g * .8), 0, 0]); B.tri(at(a, q * .55), at(b, q * .55), at(b + .22, q * .8), mix3(c, PAL.cream, .3), [SLEEPS(g), 0, 0]); }
    B.tube([p, at(1.57, r * .5)], [r * .07, r * .03], 4, mul(c, .5), [0, 0], [SLEEPS(0), 0, 0]); plain(B);
  },
  tubes(B, p, r, c, g) { for (let i = 0; i < 6; i++) { const a = i * 1.1 + R(), q = r * rr(.05, .5), h = r * rr(.6, 1.5), w = r * rr(.13, .2), b = add(p, [Math.cos(a) * q, -.1, Math.sin(a) * q]), t = add(b, [Math.cos(a) * h * .22, h, Math.sin(a) * h * .22]); B.tube([b, mix3(b, t, .5), t], [w * .7, w * .85, w], 6, c, [0, 0], [SLEEPS(g * .4), 0, 0]); B.tube([sub(t, [0, .06, 0]), sub(t, [0, .05, 0])], [w * .84, w * .8], 6, PAL.cream, [0, mix3(c, PAL.gold, .5)], [SLEEPS(g * 1.6), 0, 0]); } },
  anemone(B, p, r, c, g) { B.tube([p, add(p, [0, r * .45, 0])], [r * .3, r * .42], 7, mul(c, .55), [0, 1], [SLEEPS(0), 0, 0]); B.sway = q => .07 * clamp((q[1] - p[1]) / r - .4); for (let i = 0; i < 16; i++) { const a = i * 2.4, q = r * .38 * Math.sqrt((i + 1) / 16), b = add(p, [Math.cos(a) * q, r * .42, Math.sin(a) * q]), t = add(b, [Math.cos(a) * r * (.15 + q / r), r * rr(.4, .62), Math.sin(a) * r * (.15 + q / r)]); B.tube([b, t], [r * .06, r * .035], 3, c, [0, 0], [SLEEPS(g * .6), 0, 0]); B.ico(t, r * .065, 0, 0, mix3(c, PAL.cream, .6), [SLEEPS(g * 1.7), 0, 0]); } plain(B); },
  whip(B, p, r, c, g) { B.sway = q => .12 * clamp((q[1] - p[1]) / (r * 2.4)); for (let i = 0; i < 6; i++) { const a = R() * TAU, h = r * rr(1.3, 2.7), P = t => add(p, [Math.cos(a) * h * .34 * t * t + Math.sin(t * 4 + i) * .12 * r, h * t, Math.sin(a) * h * .34 * t * t]); B.tube([0, .3, .6, 1].map(P), [r * .05, r * .04, r * .035, r * .02], 3, mul(c, .7), [0, 0], [SLEEPS(g * .3), 0, 0]); for (const t of [.5, .66, .82, 1]) B.ico(P(t), r * .075, 0, 0, c, [SLEEPS(g * 1.8), 0, .1]); } plain(B); },
  cup(B, p, r, c, g) { const n = 9, a = ring(n, 0, r * .2), b = ring(n, r * .5, r * .7, r * .7, 0, .06), d = ring(n, r * 1.05, r * .95, r * .95, 0, .1), mv = q => q.map(v => add(p, v)); B.loft([mv(a), mv(b), mv(d)], c, [0, 0], [SLEEPS(g * .4), 0, 0]); B.fan(mv(ring(n, r * .82, r * .8)), add(p, [0, r * .35, 0]), mix3(c, PAL.gold, .5), [SLEEPS(g * 1.1), 0, 0]); },
};
const KINDS = Object.values(CORAL), LOW = [CORAL.brain, CORAL.table, CORAL.cup, CORAL.anemone, CORAL.tubes], HIGH = [CORAL.stag, CORAL.fan, CORAL.whip, CORAL.tubes];
export const coral = (B, p, r, g = .8, kinds = KINDS) => pick(kinds)(B, p, r, bright(), g * rr(.7, 1.2));
/** A tower of rock grown over on every side. */
export function bommie(B, p, r, h, g = .8) {
  const n = 5, off = Array.from({ length: n }, () => [rr(-.12, .12) * r, rr(-.12, .12) * r]), prof = [1.15, .8, .95, .7, .2];
  B.ao = q => lerp(.5, 1, clamp((q[1] - p[1]) / h));
  B.loft(Array.from({ length: n }, (_, i) => ring(9, h * i / (n - 1) - .8, r * prof[i], r * prof[i], i * .4, .16).map(v => add(p, [v[0] + off[i][0], v[1], v[2] + off[i][1]]))), () => (R() < .45 ? pick(PAL.crust) : pick(PAL.rock)), [0, 1], [SLEEPS(0), 0, 0]); B.ao = 1;
  for (let i = 0; i < 11; i++) { const t = R(), a = R() * TAU, k = Math.min(3, Math.floor(t * 4)), q = r * lerp(prof[k], prof[k + 1], t * 4 - k) * .95; coral(B, add(p, [Math.cos(a) * q, h * t - .7, Math.sin(a) * q]), rr(.18, .34) * r + .4, g, t > .7 ? HIGH : KINDS); }
}
/** Feathers that stand in the mud and light up when touched, even by a wave. */
export function seaPen(B, p, h, c, far) {
  B.sway = q => .16 * clamp((q[1] - p[1]) / h); const a = R() * TAU, L = [Math.cos(a) * h * .16, 0, Math.sin(a) * h * .16], P = t => add(p, [L[0] * t * t, h * t, L[2] * t * t]), u = [Math.cos(a + 1.5), 0, Math.sin(a + 1.5)], n = far ? 2 : 4;
  B.tube([P(0), P(1)], [h * .028, h * .012], 3, mul(c, .4), [0, 0], [ANSWERS(.4), 0, 0]);
  for (let i = 0; i < n; i++) { const t = .34 + .6 * i / n, w = h * .24 * Math.sin(Math.PI * (.25 + .7 * i / n)), q = P(t), t2 = P(Math.min(1, t + .62 / n)); for (const s of [-1, 1]) B.tri(q, t2, add(P(Math.min(1.02, t + .75 / n)), mul(u, s * w)), i % 2 ? c : mix3(c, PAL.cream, .25), [ANSWERS(1.5), 0, .1]); }
  plain(B);
}
/** A lily of the sea: a stalk with a crown of arms. */
export function seaLily(B, p, h, c) {
  const a0 = R() * TAU, top = add(p, [rr(-.12, .12) * h, h * .7, rr(-.12, .12) * h]); B.sway = q => .22 * clamp((q[1] - p[1]) / h) ** 1.4;
  B.tube([p, mix3(p, top, .5), top], [h * .022, h * .016, h * .03], 4, mul(c, .45), [0, 0], [ANSWERS(.3), 0, 0]);
  for (let i = 0; i < 9; i++) { const a = a0 + i / 9 * TAU, d = [Math.cos(a), 0, Math.sin(a)], s = [-d[2], 0, d[0]], m = add(top, [d[0] * h * .17, h * .14, d[2] * h * .17]), e = add(top, [d[0] * h * .24, h * .34, d[2] * h * .24]), w = h * .035; B.tri(top, add(m, mul(s, w)), add(m, mul(s, -w)), c, [ANSWERS(1.1), 0, 0]); B.tri(add(m, mul(s, w)), add(m, mul(s, -w)), e, mix3(c, PAL.cream, .35), [ANSWERS(2.1), 0, .1]); }
  plain(B);
}
export function starfish(B, p, r, c) { const a0 = R() * 6; for (let k = 0; k < 5; k++) { const a = a0 + k / 5 * TAU, P = (q, b, y) => add(p, [Math.cos(b) * q, y, Math.sin(b) * q]); B.tri(P(r * .3, a - .6, .05), P(r, a, .02), add(p, [0, r * .22, 0]), c, [SLEEPS(.4), 0, 0]); B.tri(P(r * .3, a + .6, .05), P(r, a, .02), add(p, [0, r * .22, 0]), mul(c, .8), [SLEEPS(.4), 0, 0]); } }

// ---- rock
export function spire(B, p, r, h, o = {}) {
  const n = 6, pal = o.pal || PAL.rock, twist = R() * 6, dx = rr(-.12, .12) * h, dz = rr(-.12, .12) * h;
  B.ao = q => lerp(.4, 1, clamp((q[1] - p[1]) / (h * .8)));
  B.loft(Array.from({ length: n }, (_, i) => { const t = i / (n - 1), q = r * (1 - t * .82) * rr(.82, 1.15); return ring(8, h * t, q, q, twist, .14).map(v => add(p, [v[0] + dx * t * t, v[1] - 1, v[2] + dz * t * t])); }), (q, nn) => (o.top && Math.abs(nn[1]) > .55 ? pick(o.top) : pick(pal)), [0, 1], o.m); plain(B);
}
/** Rock that bridges the canyon overhead, with threads of light hanging from it. */
export function rockArch(B, x0, x1, y, z, thick, glow = .9, o = {}) {
  const n = 9, rs = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, c = [lerp(x0, x1, t), y + Math.sin(t * Math.PI) * 5 + rr(-.5, .5), z + Math.sin(t * 5) * 1.6], r = thick * (1.35 - .75 * Math.sin(t * Math.PI)) * rr(.85, 1.15); return Array.from({ length: 7 }, (_, k) => { const a = k / 7 * TAU; return add(c, [0, Math.cos(a) * r * rr(.85, 1.12), Math.sin(a) * r * 1.35 * rr(.85, 1.12)]); }); });
  B.loft(rs, (q, nn) => (nn[1] > .6 ? mix3(PAL.sand[1], PAL.strata[2], .5) : pick(PAL.strata)), [0, 0]);
  B.sway = q => .5 * clamp((y + 3 - q[1]) / 26);
  for (let i = 0; i < 15; i++) { const t = lerp(.16, .84, (i + R()) / 15), x = lerp(x0, x1, t), l = rr(5, 13), zz = z + rr(-1, 1) * thick, top = y + Math.sin(t * Math.PI) * 5 - thick * .4, c = (o.veins ?? PAL.vein)[i & 1]; for (let k = 0; k < 4; k++) { const y0 = top - l * k / 4, w = .07; B.tri([x - w, y0, zz], [x + w, y0, zz], [x, y0 - l / 4, zz], c, [glow, 0, .1]); } B.ico([x, top - l, zz], .16, 0, 0, mix3(c, PAL.cream, .4), [glow * 2.1, 0, .2]); }
  plain(B);
}

// ---- ships
/** The hull of an old ship, bow toward -z, keel at y = 0. o.masts, o.torn (0 to 1: planks gone), o.lamps. */
export function ship(B, o = {}) {
  const L = o.length ?? 34, W = o.wide ?? 4.6, H = o.high ?? 6.4, n = 13, torn = o.torn ?? .12, wood = PAL.wood, wale = mix3(o.wale || PAL.wall[Math.floor(R() * 5)], PAL.wood[1], .42), mist = o.wisps ? MIST : PAL.plankton;
  const sec = t => { const f = Math.pow(Math.max(0, 1 - Math.abs(t * 2 - .92) ** 3.2 * (t < .46 ? 1.12 : .5)), .6), w = W * f + .15, up = (t < .3 ? (.3 - t) ** 2 * 22 : 0) + (t > .62 ? (t - .62) ** 2 * 24 : 0), kl = t < .22 ? (.22 - t) ** 2 * 46 : 0, z = (t - .5) * L; return [[w, H + up, z], [w * 1.12, H * .66 + up * .7, z], [w * .92, H * .34 + kl * .5, z], [w * .4, H * .1 + kl, z], [0, kl, z], [-w * .4, H * .1 + kl, z], [-w * .92, H * .34 + kl * .5, z], [-w * 1.12, H * .66 + up * .7, z], [-w, H + up, z]]; };
  B.ao = q => lerp(.4, 1, clamp(q[1] / H));
  for (let i = 0; i < n; i++) {
    const a = sec(i / n), b = sec((i + 1) / n);
    for (let k = 0; k < 8; k++) { if (R() < torn && i > 1) { B.tube([a[k], a[k + 1]], .16, 3, wood[3], [0, 0]); continue; } const c = k === 0 || k === 7 ? wale : wood[(i + k) % 4], low = k === 3 || k === 4 ? .5 : k === 2 || k === 5 ? .3 : .12; B.quad(a[k], a[k + 1], b[k + 1], b[k], mix3(c, pick(PAL.moss), low * R())); }
    for (const e of [0, 8]) { B.tube([add(a[e], [0, .1, 0]), add(b[e], [0, .1, 0])], .2, 4, wood[2], [0, 0]); if (h2(i, e + L) < .8) B.tube([add(a[e], [0, .36, 0]), add(b[e], [0, .36, 0])], .09, 3, mist[0], [0, 0], [ANSWERS(1.7), 0, .1]); }      // small things that glow have moved in along the rail
    if (i < n - 1 && R() > torn) B.quad(add(a[0], [-.2, -1.1, 0]), add(b[0], [-.2, -1.1, 0]), add(b[8], [.2, -1.1, 0]), add(a[8], [.2, -1.1, 0]), i % 2 ? wood[2] : wood[0]);
  }
  const s = sec(1), st = s[0][1], z = L / 2;        // the stern, with its row of windows
  B.fan(s, [0, H * .7, z], wood[1]);
  for (const x of [-1, 0, 1]) { B.box([x * W * .3, H * .9 + st * .2, z + .12], [W * .22, 1.5, .2], PAL.cream); B.box([x * W * .3, H * .9 + st * .2, z + .2], [W * .16, 1.15, .2], o.wisps ? mist[0] : PAL.lamp, 0, [o.wisps ? ANSWERS(2) : SLEEPS(2.2), 0, .2]); }
  B.tube([[0, st, z - .4], [0, st + 2.2, z + .2]], .12, 4, PAL.iron, [0, 0]); lantern(B, [0, st + 2.4, z + .4], .62, PAL.gold, SLEEPS(2.3));
  B.tube([[0, sec(0)[0][1] - .4, -z + .2], [0, sec(0)[0][1] + 3.4, -z - L * .2]], [.34, .12], 5, wood[1], [1, 1]);
  const masts = o.masts ?? 2, tops = [[0, sec(0)[0][1] + 2.6, -z - L * .14]];
  for (let i = 0; i < masts; i++) {
    const Z = lerp(-.24, .22, masts > 1 ? i / (masts - 1) : .5) * L, h = H + L * rr(.5, .72), whole = R() < .65, top = whole ? h : H + L * .22, dx = rr(-.05, .05) * h;
    tops.push([dx, top, Z]); if (i === masts - 1) tops.push([0, st + 2.2, z]); B.tube([[0, H * .4, Z], [dx, top, Z]], [.42, .22], 6, wood[0], [0, 1]);
    for (const f of whole ? [.62, .86] : [.8]) { const y = lerp(H, top, f), w = L * .20 * (1.3 - f * .5), tilt = rr(-.12, .12), X = dx * y / top; B.tube([[X - w, y - w * tilt, Z], [X + w, y + w * tilt, Z]], [.16, .16], 4, wood[2], [1, 1]); for (let k = 0; k < 5; k++) B.ico([X + lerp(-w, w, (k + .5) / 5), y + lerp(-w, w, (k + .5) / 5) * tilt + .24, Z], .13, 0, 0, mist[k & 1], [ANSWERS(2.2), 0, .1]); B.sway = q => .16 * clamp((y - q[1]) / 6); for (let k = 0; k < 6; k++) { if (R() < .35) continue; const u = lerp(-w, w, k / 6), v = lerp(-w, w, (k + 1) / 6), d = rr(2, 5.4); B.quad([X + u, y + u * tilt, Z], [X + v, y + v * tilt, Z], [X + v - .1, y - d * rr(.7, 1), Z + .7], [X + u + .1, y - d, Z + .7], mix3(PAL.cream, PAL.silt[1], .5)); } B.sway = 0; }
    if (o.wisps) { const w = Math.min(.62, L * .0165); B.ico([dx, top + w * 1.7, Z], [w, w * 2.3, w], 0, .05, mist[0], [2.3, 0, .55]); B.ico([dx, top + w * 1.3, Z], w * .75, 0, 0, mist[1], [2.6, 0, .6]); }      // the fire that sailors used to see on their masts before a storm
    if (whole) { for (const q of [-1, 1]) for (const e of [-3.4, 3.4]) B.tube([[q * W * .95, H, Z + e], [dx, top * .92, Z]], .05, 3, PAL.dark, [0, 0]); if (o.lamps) lantern(B, [dx, top + .7, Z], .55, PAL.gold, SLEEPS(2.3)); }
  }
  if (o.lamps && !o.wisps) for (let i = 0; i < tops.length - 1; i++) { const a = tops[i], b = tops[i + 1], n = Math.max(3, Math.round(Math.hypot(b[1] - a[1], b[2] - a[2]) / 2.6)); for (let k = 1; k < n; k++) { const u = k / n, q = mix3(a, b, u); B.ico([q[0], q[1] - 4 * u * (1 - u) * 1.4, q[2]], .24 + L * .0042, 0, 0, LANTERNS[(i + k) % 4], [SLEEPS(2.3), 0, .5]); } }
  plain(B);
}
/** A woman of wood who has been looking ahead for three hundred years. Hangs under a bowsprit, facing -z. */
export function figurehead(B) {
  const skin = hex("#cbb390"), dress = hexes("#3f7f8c", "#34707f", "#4c8e98"), hair = hex("#a0603a"), E = (y, z, a, b, n = 9) => ring(n, y, a, b).map(q => [q[0], q[1], q[2] + z]);
  shade(B, 9, .55);
  B.loft([E(-2.2, 2.6, .5, .6), E(.2, 1.6, 1.5, 1.4), E(2.4, .5, 1.45, 1.2), E(4.2, -.35, 1.0, .85), E(5.6, -.9, 1.25, .95), E(6.7, -1.2, 1.35, .8), E(7.2, -1.3, .6, .5)], () => pick(dress), [1, 1]);
  B.loft([E(6.6, -1.55, 1.0, .55), E(7.3, -1.35, .45, .42), E(7.9, -1.45, .4, .4)], skin, [0, 0]);
  B.loft([E(7.75, -1.75, .42, .5), E(8.3, -1.8, .74, .8), E(9.0, -1.72, .80, .86), E(9.6, -1.5, .55, .6)], skin, [1, 1]);
  B.tri([-.13, 8.62, -2.5], [.13, 8.62, -2.5], [0, 8.5, -2.86], mul(skin, .8)); B.tri([-.13, 8.62, -2.5], [0, 9.0, -2.5], [0, 8.5, -2.86], skin); B.tri([.13, 8.62, -2.5], [0, 9.0, -2.5], [0, 8.5, -2.86], skin);
  for (const s of [-1, 1]) { B.box([s * .3, 8.86, -2.5], [.24, .09, .1], PAL.dark, s * .3); B.box([s * .3, 9.03, -2.48], [.32, .07, .1], hair, s * .3); }
  B.box([0, 8.24, -2.5], [.3, .08, .1], hex("#9a4a40"));
  B.loft([E(8.9, -1.2, .95, .75), E(9.6, -1.35, .92, .85), E(10.1, -1.3, .5, .5)], hair, [0, 1]);
  for (const s of [-1, 1]) { B.tube([[s * .75, 9.5, -1.2], [s * 1.15, 8.2, -.5], [s * 1.0, 6.6, .3], [s * 1.6, 5.2, 1.4], [s * 1.2, 3.8, 2.4]], [.42, .5, .42, .34, .12], 5, hair, [1, 1]); B.tube([[s * 1.25, 6.5, -1.2], [s * 1.75, 5.2, -2.1], [s * .7, 5.3, -3.6]], [.42, .33, .2], 6, skin, [1, 1]); }
  B.ico([0, 5.5, -4.0], .62, 1, .03, PAL.gold, [SLEEPS(2.3), 0, .3]);        // she holds out a lamp, long dark
  for (let i = 0; i < 5; i++) { const a = -1.1 + i * .55; B.tri([Math.sin(a) * .5, 9.9, -1.5], [Math.sin(a) * .9 + .1, 9.95, -1.4], [Math.sin(a) * 1.05, 10.9, -1.5], PAL.gold); }
  plain(B);
}
/** One frame of the great hull you row through, z across the way. half: how wide, from keel (y0) to rail (y1). */
export const hullRib = (B, c, z, half, y0, y1, thick) => { const P = a => [c + Math.sin(a) * half * (1 + .1 * Math.cos(a * 2)), lerp(y0, y1, (1 - Math.cos(a)) / 2 / .82), z]; for (const s of [-1, 1]) B.tube(Array.from({ length: 9 }, (_, i) => P(s * i / 8 * 2.26)), Array.from({ length: 9 }, (_, i) => lerp(thick, thick * .6, i / 8)), 5, pick(PAL.wood), [1, 1]); return P; };
export function anchor(B, chain) {
  const c = PAL.iron, rust = hex("#8a5038"), col = () => (R() < .4 ? rust : c);
  B.tube([[0, 0, 0], [0, 7, 0]], [.42, .3], 6, col, [1, 1]); B.tube([[-2, 5.8, 0], [2, 5.8, 0]], .22, 5, col, [1, 1]);
  B.tube([[-3, 2.4, 0], [-2.4, .8, 0], [0, -.2, 0], [2.4, .8, 0], [3, 2.4, 0]], [.2, .4, .5, .4, .2], 5, col, [1, 1]); for (const s of [-1, 1]) B.tri([s * 3.7, 2, 0], [s * 2.3, 2.5, 0], [s * 3.1, 3.6, 0], rust);
  for (let i = 0; i < chain; i++) { const y = 7.6 + i * 1.15, t = i % 2; B.tube(ring(6, 0, .34, .62).map(v => (t ? [v[0], y + v[2], 0] : [0, y + v[2], v[0]])).concat([(t ? [ring(6, 0, .34, .62)[0][0], y + ring(6, 0, .34, .62)[0][2], 0] : [0, y + ring(6, 0, .34, .62)[0][2], ring(6, 0, .34, .62)[0][0]])]), .11, 4, col, [0, 0]); }
}
export function amphora(B, p, r, tip) { stand(B, p, R() * 6, () => B.loft([ring(7, 0, .15), ring(7, .6, .8), ring(7, 1.5, .95), ring(7, 2.2, .4), ring(7, 2.6, .5)], pick(PAL.wall.slice(0, 2)), [1, PAL.dark]), { size: r, lean: tip }); }

// ---- the older city
export function column(B, p, h, r, broken) {
  const st = () => (R() < .12 ? pick(PAL.moss) : pick(PAL.marble)), n = 8, q = (y, k) => ring(n, y, r * k).map(v => add(p, v)); B.ao = v => lerp(.55, 1, clamp((v[1] - p[1]) / h));
  B.box(add(p, [0, .3, 0]), [r * 2.9, .7, r * 2.9], st); B.loft([q(.6, 1.1), q(h * .5, .98), q(h, .84)], st, [0, broken ? PAL.marble[2] : 0]);
  if (!broken) { B.loft([q(h, .84), q(h + .6, 1.3)], st, [0, 0]); B.box(add(p, [0, h + .9, 0]), [r * 2.9, .6, r * 2.9], st); }
  plain(B);
}
export function bowl(B, p, r, asleep) {        // a fire bowl on top of a column: dark for a thousand years, then her light
  const m = v => v.map(q => add(p, q)); B.loft([m(ring(8, 0, r * .4)), m(ring(8, r * .5, r)), m(ring(8, r * .8, r * 1.1))], pick(PAL.brass), [1, 0]);
  B.sway = 0; for (let i = 0; i < 5; i++) { const a = i * 1.26, x = Math.cos(a) * r * .5, z = Math.sin(a) * r * .5; B.loft([m(ring(4, r * .6, r * .42).map(v => [v[0] + x, v[1], v[2] + z])), m(ring(4, r * rr(1.3, 2.1), .03).map(v => [v[0] + x * .6, v[1], v[2] + z * .6]))], asleep ? hex(i % 2 ? "#ff6a7d" : "#e8305a") : i % 2 ? PAL.gold : LANTERNS[0], [0, 0], [asleep ? ANSWERS(2.3) : SLEEPS(2.3), 0, .2]); }
}
/** The moon in the pavement, one shape of her after another. full: 0 new to 1 full. */
export function mosaic(B, p, r, full, asleep) {
  const n = 20, y = .06, at = (a, q) => add(p, [Math.cos(a) * q, y, Math.sin(a) * q]), k = 1 - 2 * full;
  for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; B.quad(at(a, r * 1.12), at(b, r * 1.12), at(b, r * 1.32), at(a, r * 1.32), i % 2 ? PAL.brass[2] : PAL.brass[0], [asleep ? ANSWERS(.8) : SLEEPS(1.2), 0, 0]); B.tri(p.map((v, j) => (j === 1 ? v + y * .8 : v)), at(a, r), at(b, r), mix3(PAL.slate[1], hex("#27407a"), .7), [SLEEPS(.1), 0, 0]); }
  for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i / 12 * Math.PI, b = -Math.PI / 2 + (i + 1) / 12 * Math.PI, P = (t, f) => add(p, [Math.cos(t) * r * .94 * f, y * 2, Math.sin(t) * r * .94]); B.quad(P(a, 1), P(b, 1), P(b, k), P(a, k), R() < .5 ? PAL.cream : hex("#ffe6ae"), [asleep ? ANSWERS(1.5) : SLEEPS(1.5), 0, .1]); }
}
/** Someone carved this long before anyone you know was born: a rower in a boat of stone, and what they tow. Bow toward -z. */
export function stoneRower(B) {
  const st = () => (R() < .10 ? pick(PAL.moss) : pick(PAL.marble)), E = (y, z, a, b, n = 8, x = 0) => ring(n, y, a, b).map(q => [q[0] + x, q[1], q[2] + z]);
  B.ao = q => lerp(.5, 1, clamp(q[1] / 12));
  for (let i = 0; i < 3; i++) B.box([0, .5 + i * 1.1, 3], [15 - i * 2.4, 1.1, 42 - i * 3.4], PAL.marble[(i + 1) % 3]);
  const n = 10, sec = t => { const b = 3.2 * Math.pow(Math.max(0, 1 - Math.abs(t * 2 - 1) ** 2.4), .8) + .1, up = Math.abs(t * 2 - 1) ** 3 * 2.4, z = -16 + t * 26; return [[b, 7.2 + up, z], [b * .85, 4.8 + up * .6, z], [0, 3.4 + up, z], [-b * .85, 4.8 + up * .6, z], [-b, 7.2 + up, z]]; };
  for (let i = 0; i < n; i++) { const a = sec(i / n), b = sec((i + 1) / n); for (let k = 0; k < 4; k++) B.quad(a[k], a[k + 1], b[k + 1], b[k], st); B.quad(add(a[0], [0, -.7, 0]), add(b[0], [0, -.7, 0]), add(b[4], [0, -.7, 0]), add(a[4], [0, -.7, 0]), PAL.marble[2]); }
  // the rower, leaning back at the end of a pull, facing what is towed (+z)
  B.loft([E(6.6, -4.4, 1.9, 1.5), E(9, -4.8, 1.7, 1.3), E(12, -5.8, 2.3, 1.5), E(13.6, -6.2, 2.1, 1.1), E(14.4, -6.3, .8, .7)], st, [0, 1]); B.loft([E(14.2, -6.2, .7, .7), E(15, -6, .95, 1.05), E(16.4, -6, 1.15, 1.25), E(17.5, -6.2, .8, .9)], st, [0, 1]);
  for (const s of [-1, 1]) { B.tube([[s * 2.1, 13.2, -6], [s * 3.1, 10.6, -5.2], [s * 1.7, 10.2, -2.4]], [.75, .6, .45], 6, st, [1, 1]); B.tube([[s * 1, 7.3, -4], [s * 1.3, 9.2, -.4], [s * 1.1, 6.6, 2.6]], [.95, .8, .6], 6, st, [1, 1]); B.tube([[s * 1.2, 10.2, -2.3], [s * 3.6, 9, -3], [s * 11, 4.6, -5]], [.24, .28, .28], 5, st, [1, 1]); B.box([s * 11.6, 4.3, -5.1], [2.8, 1.5, .4], st, 0); }
  for (let i = 0; i < 7; i++) { const t = i / 6; B.ico([0, lerp(8.4, 9.4, t) - Math.sin(t * 3.14) * 1.4, lerp(10, 15, t)], [.5, .5, .75], 0, .05, st); }
  B.loft([E(3.8, 20, 2.2, 2.2), E(6.8, 20, 1.5, 1.5)], st, [0, 1]);
  B.ico([0, 11, 20], 5, 2, .012, () => (R() < .3 ? hex("#ffd98f") : R() < .4 ? PAL.cream : hex("#f2c878")), [SLEEPS(.55), 0, .2]); plain(B);
}
export function temple(B, w, h) { const st = () => pick(PAL.marble); shade(B, h, .5); for (let i = 0; i < 3; i++) B.box([0, .4 + i * .8, 0], [w + 5 - i * 1.6, .8, 13 - i * 1.6], st); for (let i = 0; i < 6; i++) for (const z of [-4, 4]) { const x = lerp(-w / 2 + .8, w / 2 - .8, i / 5); B.loft([ring(7, 2.4, .8).map(q => add(q, [x, 0, z])), ring(7, h, .66).map(q => add(q, [x, 0, z]))], st, [0, 0]); } B.box([0, h + .7, 0], [w + 1.4, 1.5, 10.4], st); for (const z of [-5, 5]) B.tri([-w / 2 - .7, h + 1.4, z], [w / 2 + .7, h + 1.4, z], [0, h + 1.4 + w * .25, z], PAL.marble[1]); for (const s of [-1, 1]) B.quad([s * (w / 2 + .9), h + 1.4, -5.2], [s * (w / 2 + .9), h + 1.4, 5.2], [0, h + 1.5 + w * .25, 5.2], [0, h + 1.5 + w * .25, -5.2], PAL.marble[2]); B.box([0, h * .45, 0], [w * .55, h * .9, 5], PAL.slate[1]); for (const z of [-2.6, 2.6]) B.box([0, h * .36, z], [w * .16, h * .6, .2], PAL.gold, 0, [SLEEPS(1.8), 0, .2]); plain(B); }

// ---- the vents
export function chimney(B, p, h) {
  let y = p[1] - 1, x = p[0], z = p[2]; const n = 6; B.ao = q => lerp(.45, 1, clamp((q[1] - p[1]) / h));
  const rs = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, r = h * (.20 - .13 * t) * rr(.75, 1.25); const q = ring(7, 0, r, r, i, .18).map(v => [x + v[0], y + h * t, z + v[2]]); x += rr(-.05, .05) * h; z += rr(-.05, .05) * h; return q; });
  B.loft(rs, q => { const k = (q[1] - p[1]) / h; return k > .62 ? mix3(mix3(pick(PAL.basalt), PAL.slate[1], .2), hex("#c8502a"), clamp((k - .62) / .38) * (.55 + .3 * R())) : mix3(pick(PAL.basalt), PAL.slate[1], .30 * k); }, [0, 0]); const top = rs[n], c = mul(top.reduce(add, [0, 0, 0]), 1 / 7); B.fan(top, sub(c, [0, h * .05, 0]), pick(PAL.ember), [2.2, 0, .3]);
  for (let i = 0; i < 7; i++) { const k = 1 + Math.floor(R() * 4), q = rs[k][Math.floor(R() * 7)]; B.ico(q, h * .03, 0, .2, pick(PAL.ember), [ANSWERS(2.3), 0, 0]); } plain(B); return c;
}
export function tubeWorms(B, p, h, n) { B.sway = q => .05 * clamp((q[1] - p[1]) / h); for (let i = 0; i < n; i++) { const a = R() * TAU, q = Math.sqrt(R()) * h * .55, b = add(p, [Math.cos(a) * q, -.2, Math.sin(a) * q]), t = add(b, [Math.cos(a) * h * .2 * R(), h * rr(.5, 1.05), Math.sin(a) * h * .2 * R()]), w = h * .035; B.tube([b, t], [w, w * .9], 4, PAL.cream, [0, 0]); B.tube([t, add(t, [rr(-.05, .05) * h, h * .2, rr(-.05, .05) * h])], [w * 1.5, w * .5], 4, PAL.red, [1, 1], [SLEEPS(1.3), 0, 0]); } plain(B); }
/** A lake at the bottom of the sea. It shines a little by itself. */
export function brine(B, p, r) {
  const n = r > 20 ? 40 : 22, rim = Array.from({ length: n }, (_, k) => { const a = k / n * TAU, q = r * (1 + .12 * Math.sin(a * 3 + r) + .07 * Math.sin(a * 5)); return [Math.cos(a) * q, Math.sin(a) * q]; }), at = (k, f, y) => [p[0] + rim[k % n][0] * f, p[1] + y, p[2] + rim[k % n][1] * f], col = [hex("#0b2740"), hex("#154f74"), hex("#3fb0c8"), hex("#cfeef0")];
  for (let k = 0; k < n; k++) { B.tri([p[0], p[1], p[2]], at(k, .5, 0), at(k + 1, .5, 0), col[0], [.30, 1, 0]); B.quad(at(k, .5, 0), at(k + 1, .5, 0), at(k + 1, .86, 0), at(k, .86, 0), mix3(col[0], col[1], .35 + .15 * Math.sin(k)), [.32, 1, 0]); B.quad(at(k, .86, 0), at(k + 1, .86, 0), at(k + 1, 1, .02), at(k, 1, .02), col[2], [.7, .6, 0]); B.quad(at(k, 1, .02), at(k + 1, 1, .02), at(k + 1, 1.1, .12), at(k, 1.1, .12), R() < .6 ? col[3] : PAL.sand[2], [.16, 0, 0]); }
}

// ---- the whale's bones
export const NAVE = { half: 15, top: 15.5, floor: -17 };        // the ribs are a hall: how wide, how high above and how far below the boat's level
export function vertebra(B, p, r) { B.ico(p, [r * .95, r * .85, r * .8], 1, .08, () => pick(PAL.bone), [.02, .15, 0]); B.tube([add(p, [0, r * .5, 0]), add(p, [0, r * 2.1, r * .5])], [r * .4, r * .16], 5, PAL.bone[1], [0, 1]); for (const s of [-1, 1]) B.tube([p, add(p, [s * r * 1.9, r * .35, 0])], [r * .42, r * .16], 5, PAL.bone[1], [0, 1]); }
export function rib(B, c, y, z, k, s, broken) {
  const { half, top, floor } = NAVE, P = t => { const a = t * 1.9; return [c + s * Math.sin(a * .92) * half * k * (1.06 - .10 * t), y + lerp(top, floor, (1 - Math.cos(t * Math.PI)) / 2 * .55 + t * .45) * (t < .5 ? lerp(1, k, 1 - t * 2) : 1), z + Math.sin(t * 3.1) * 2.2]; }, n = broken ? 5 : 9;
  B.ao = 1; B.tube(Array.from({ length: n + 1 }, (_, i) => P(i / 9)), Array.from({ length: n + 1 }, (_, i) => lerp(.78, .95, Math.sin(i / 9 * 3.1)) * (i === 9 ? .55 : 1) * (.7 + .3 * k)), 6, (q, nn) => mix3(pick(PAL.bone), PAL.moss[0], q[1] < y - 9 ? .22 : 0), [1, 1], [.02, .2, 0], .72);
}
/** The skull, seen from the front: you go in between the jaws. Back of the head at the origin, snout toward +z. */
export function skull(B) {
  const b = () => pick(PAL.bone), S = (z, w, y0, y1) => [[-w, y0 + (y1 - y0) * .3, z], [-w * .55, y1, z], [w * .55, y1, z], [w, y0 + (y1 - y0) * .3, z], [w * .6, y0, z], [-w * .6, y0, z]], m = [.02, .2, 0];
  B.loft([S(-2, 6.5, 9.5, 18), S(6, 10.5, 8.5, 20), S(14, 8.6, 9, 18.5), S(24, 5, 10.5, 16.5), S(38, 3.0, 11, 14), S(48, 1.2, 10, 11.4)], b, [1, 1], m);
  for (const s of [-1, 1]) {        // cheek, socket, lower jaw: down to the sand and together again far in front
    B.tube([[s * 9, 12, 4], [s * 13.5, 9.5, 8], [s * 12.5, 7.5, 15], [s * 8, 10, 19]], [2, 1.5, 1.2, 1.5], 6, b, [1, 1], m); B.ico([s * 10.6, 12.4, 10.5], [2.2, 2.4, 2.8], 1, .05, PAL.dark);
    B.tube([[s * 11, 8, 3], [s * 14.6, 0, 9], [s * 15, -9, 22], [s * 11.5, -14.4, 38], [s * 5, -15.6, 52], [s * .8, -15.6, 60]], [1.7, 2.1, 2.1, 1.7, 1.2, .8], 7, b, [1, 1], m);
  }
}

// ---- ice, seen from below
export function iceRoot(B, p, r, h, glow = .6) {        // p: where it hangs from
  const n = 6, twist = R() * 6, dx = rr(-.2, .2) * h, dz = rr(-.2, .2) * h, dims = Array.from({ length: n }, (_, i) => 1 - (i / (n - 1)) ** 1.5 * .94);
  B.loft(dims.map((k, i) => ring(8, 0, r * k * rr(.85, 1.15), undefined, twist + i * .2, .15).map(v => add(p, [v[0] + dx * (i / n) ** 2, -h * i / (n - 1), v[2] + dz * (i / n) ** 2]))), q => mix3(PAL.ice[3], mix3(pick(PAL.ice), [1, 1, 1], .2), clamp((q[1] - p[1] + h) / h * 1.2)), [0, 1], [glow * .42, .7, 0]);
}

// ---- somebody who was there before the ice, and stands in it still. Faces -z, his feet at y = 0; grey until her light has reached him
export const SLEEPER_TURN = -2.42, SLEEPER_EYE = [2.75, 14.6, -12.4], SLEEPER_TRUNK = [0, 2.2, -19.2];
const FUR = hexes("#9a4f2a", "#7e3d22", "#b3622f", "#6b3320"), IVORY = hexes("#fff0cf", "#f0dcb4");
export function mammoth(B) {
  const m = [SLEEPS(.03), 0, .1], fur = () => pick(FUR), hoop = ([z, w, y1, y0], n = 12) => Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * TAU, c = Math.cos(a), s = Math.sin(a); return [c * w * rr(.95, 1.05), (y1 + y0) / 2 + s * (y1 - y0) / 2 * rr(.96, 1.04), z]; });
  B.loft([[11, 1.6, 9.6, 6.6], [9.4, 3.8, 12.2, 4.6], [6, 4.9, 13.4, 4.0], [1, 5.3, 14.4, 3.9], [-3, 5.4, 16.6, 4.2], [-6.4, 4.7, 17.0, 5.4], [-9, 3.3, 15.8, 7.6]].map(q => hoop(q)), fur, [1, 1], m);
  B.loft([[-7.8, 2.6, 18.2, 9.6], [-10, 3.4, 20.6, 9.0], [-12.4, 3.1, 20.4, 8.8], [-14, 2.2, 17.6, 9.2]].map(q => hoop(q, 10)), fur, [1, 1], m);
  B.tube([[0, 12.4, -13.6], [0, 9.2, -15.6], [0, 6.0, -16.2], [0, 3.2, -15.9], [0, 1.5, -17.0], SLEEPER_TRUNK], [1.9, 1.55, 1.25, 1.0, .85, .6], 7, fur, [1, 1], m);
  for (const s of [-1, 1]) {
    B.tube([[s * 1.8, 10.4, -13.8], [s * 3.2, 7.0, -16.6], [s * 4.8, 5.4, -20.4], [s * 5.4, 6.6, -24.6], [s * 4.2, 10.0, -27.2], [s * 1.8, 13.0, -26.6]], [.95, .92, .82, .66, .44, .08], 7, () => pick(IVORY), [1, 1], [.16, .3, .2]);
    for (const [z, x] of [[-5.6, 3.1], [7.4, 3.0]]) B.tube([[s * x, 7.6, z], [s * x * 1.04, 3.6, z - .3], [s * x, 0, z - .2]], [2.2, 1.7, 1.9], 8, fur, [1, 1], m);
    B.tri([s * 3.0, 17.4, -9.8], [s * 5.6, 15.4, -7.6], [s * 3.4, 12.6, -8.8], fur, m); B.tri([s * 3.0, 17.4, -9.8], [s * 3.4, 12.6, -8.8], [s * 5.6, 15.4, -7.6], fur, m); B.ico([s * 2.95, 14.6, -12.2], [.34, .5, .5], 1, 0, PAL.dark, [0, .8, 0]);
    for (let i = 0; i < 74; i++) { const z = rr(-9.6, 10), low = i % 3 ? 5.4 : 9.4, x = s * (low < 6 ? 4.6 : 5.35) * (1 - .30 * Math.max(0, (Math.abs(z) - 5) / 6)), l = rr(2.6, 5.2) * (low < 6 ? 1 : .8), w = rr(.5, 1.1); B.tri([x, low + rr(-.4, .8), z - w], [x, low + rr(-.4, .8), z + w], [x + s * rr(-.3, .5), low - l, z + rr(-.4, .4)], fur, m); }
  }
  for (let i = 0; i < 26; i++) { const top = i < 12, z = top ? rr(-12.6, -9.4) : rr(-7.5, -1.5), y = top ? 20.0 : 16.4; B.tri([rr(-1.4, 1.4) - .6, y, z], [rr(-1.4, 1.4) + .6, y, z], [rr(-2, 2), y + rr(.8, 2.1), z + rr(.6, 2.6)], fur, m); }
  B.tube([[0, 11, 10.8], [0, 8, 12.2], [0, 5, 11.8]], [.5, .35, .7], 5, fur, [1, 1], m);
}
/** The clear ice round him: all but his tusks and the tip of his trunk is inside. */
export function clearIce(B) {
  const n = 11, rows = [[-3, 1.06], [5, 1], [14, .97], [21, .84], [26, .52]], at = (k, [y, f], j) => { const a = k / n * TAU, w = 11.5 + 2.2 * h2(k, 5), l = 17 + 2.4 * h2(k, 9); return [Math.cos(a) * w * f + (h2(k, j + 20) - .5) * 1.6, y + (j ? (h2(k, j + 40) - .5) * 3.4 : 0), -1.5 + Math.sin(a) * l * f + (h2(k, j + 30) - .5) * 1.6]; };
  const all = rows.map((r, j) => Array.from({ length: n }, (_, k) => at(k, r, j))); B.loft(all, [1, 1, 1], [0, 0]); B.fan(all.at(-1), [0, 29, -1], [1, 1, 1]);
}

// ---- what lives here. All of them face -z, with the origin in their middle; the actors make them swim. How far a corner follows a wing beat is kept in B.sway.
const HIDE = hexes("#5d7da2", "#4f6d92", "#6d8cab"), BELLY = hexes("#c9d6dc", "#b3c4cf", "#dbe6ea");
/** A whale of about 128 long. Her fins reach out 34 to each side. */
export function whale(B) {
  const rows = [[-54, 1.6, 3.4, -4.5], [-50, 7, 5.6, -7.5], [-41, 12.2, 8.6, -13], [-28, 15.6, 11, -16.5], [-12, 16.4, 12.2, -15.5], [6, 14.8, 11.8, -12], [22, 11.6, 10, -8.2], [38, 7.8, 7.4, -4.6], [52, 4.4, 5, -1.8], [63, 2.3, 3.2, .2], [70, 1.5, 2.4, 1.0]], n = 18;
  const rings = rows.map(([z, w, y1, y0]) => Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * TAU, c = Math.cos(a), s = Math.sin(a), m = (y1 + y0) / 2, h = (y1 - y0) / 2, flat = s < 0 ? Math.abs(s) ** .8 * -1 : Math.abs(s) ** .9; return [Math.sign(c) * Math.abs(c) ** .85 * w, m + flat * h, z]; }));
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) {
    const j = (k + 1) % n, a = (k + 1) / n * TAU, low = Math.sin(a) < -.28, jaw = i < 5 && Math.sin(a) < -.05, spot = R() < .05;
    B.quad(rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k], () => (jaw || low ? (i < 6 && k % 2 ? BELLY[1] : R() < .5 ? BELLY[0] : BELLY[2]) : spot ? BELLY[1] : pick(HIDE)), [0, .28, 0]);
  }
  B.fan(rings[0], [0, -.6, -55.4], HIDE[0]);
  for (const s of [-1, 1]) {
    B.tube([[s * 2, -1.6, -54.4], [s * 8, -2.2, -49.6], [s * 13.2, -3.4, -40.6], [s * 16.2, -4.6, -31], [s * 16.6, -6.4, -26]], [.35, .5, .55, .5, .2], 4, HIDE[1], [1, 1]);      // the long line of the mouth
    B.ico([s * 15.6, -.6, -27], [2.6, 4.4, 5.6], 1, .05, () => pick(HIDE), [0, .28, 0]);
    const fin = (u, v) => [s * (13 + u * 34), -8 - 5 * u - 2 * Math.sin(u * 2), -20 + 17 * u + v * (6.2 * (1 - u * .72))]; B.sway = q => clamp((Math.abs(q[0]) - 13) / 34) ** 1.3;
    for (let i = 0; i < 6; i++) { const u = i / 6, v = (i + 1) / 6; for (const y of [0, -1]) { const d = p => [p[0], p[1] + y * 1.1 * (1 - u), p[2]]; B.quad(d(fin(u, -1)), d(fin(v, -1)), d(fin(v, .9)), d(fin(u, .9)), y ? BELLY[0] : pick(HIDE)); } if (i % 2 === 0) B.ico(fin(u + .1, -1), .55, 0, .2, HIDE[1]); } B.sway = 0;
    const fluke = (u, v) => [s * u * 21, 1.9 + u * 1.2, 68 + 9 * u + v * (7.4 * (1 - u ** 1.6) + .3)]; for (let i = 0; i < 5; i++) { const u = i / 5, v = (i + 1) / 5; for (const y of [0, -.8]) { const d = p => [p[0], p[1] + y * (1 - u), p[2]]; B.quad(d(fluke(u, -.6)), d(fluke(v, -.6)), d(fluke(v, 1)), d(fluke(u, 1)), y ? BELLY[1] : pick(HIDE)); } }
  }
  B.tri([0, 8.2, 28], [0, 13.4, 39], [0, 7, 42], HIDE[1]); B.tri([-1.2, 8.4, 30], [0, 13.4, 39], [0, 7, 42], HIDE[0]); B.tri([1.2, 8.4, 30], [0, 13.4, 39], [0, 7, 42], HIDE[0]);
  for (let i = 0; i < 26; i++) { const a = rr(.35, 2.8), z = rr(-46, 10), k = rows.findIndex(q => q[0] > z), q = rows[Math.max(0, k)]; B.ico([Math.cos(a) * q[1] * .97, (q[2] + q[3]) / 2 + Math.sin(a) * (q[2] - q[3]) / 2 * .97, z], rr(.35, .8), 0, .2, BELLY[2]); }
}
/** Her eye, looking along +x. part: "ball" turns to follow you, "lids" stay. */
export function whaleEye(B, part) {
  if (part === "ball") { B.ico([0, 0, 0], 2.5, 2, 0, hex("#141b2b"), [0, 1, 0]); B.tube([[2.05, 0, 0], [2.32, 0, 0]], [1.45, 1.25], 12, hex("#c98a3c"), [1, 1], [.55, .8, .35]); B.tube([[2.3, 0, 0], [2.42, 0, 0]], [.72, .66], 10, hex("#05060b"), [1, 1], [0, 1, .3]); B.ico([2.42, .62, .5], .24, 0, 0, [1, 1, 1], [3, 0, .6]); return; }
  const P = (r, a, x) => [x, Math.sin(a) * r * .78, Math.cos(a) * r]; for (let ring3 = 0; ring3 < 3; ring3++) for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, b = (k + 1) / 14 * TAU, r0 = 2.15 + ring3 * .95, r1 = r0 + 1.0, x0 = 1.35 - ring3 * .75, x1 = x0 - .75; B.quad(P(r0, a, x0), P(r0, b, x0), P(r0 + .4, b, x0 + .35), P(r0 + .4, a, x0 + .35), HIDE[1]); B.quad(P(r0 + .4, a, x0 + .35), P(r0 + .4, b, x0 + .35), P(r1, b, x1 + .1), P(r1, a, x1 + .1), HIDE[ring3 % 3]); }
}
/** A ray: 13 across, all wing. */
export function manta(B) {
  const back = hexes("#2f4668", "#283c5c", "#3a5478"), white = hex("#d5e2ea"), P = (u, v, s) => [s * u * 6.6, .55 * (1 - u) ** 2, lerp(-3.1 + 2.3 * u ** 1.4, 2.6 - 1.3 * u, v) + u * u * 1.5]; B.sway = q => clamp(Math.abs(q[0]) / 6.6) ** 1.5;
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const u = i / 6, w = (i + 1) / 6; for (let k = 0; k < 2; k++) for (const y of [0, -1]) { const d = p => [p[0], p[1] * (y ? -.8 : 1), p[2]]; B.quad(d(P(u, k / 2, s)), d(P(w, k / 2, s)), d(P(w, (k + 1) / 2, s)), d(P(u, (k + 1) / 2, s)), y ? white : pick(back), [0, .25, 0]); } }
  B.sway = 0; B.tube([[0, .2, 2.2], [0, .1, 5], [0, 0, 9.5]], [.2, .1, .03], 4, back[1], [1, 1]); for (const s of [-1, 1]) B.tube([[s * .9, .1, -2.9], [s * 1.0, -.1, -4.1], [s * .8, -.2, -4.5]], [.3, .24, .1], 4, back[0], [1, 1]);
}
/** A small white whale with a horn, about 6 long without it. */
export function narwhal(B) {
  const back = hexes("#8fa6b8", "#7b93a8", "#a4b8c6"), belly = hexes("#eaf1f4", "#dbe6ec"), rows = [[-3.1, .25, .2, -.35], [-2.8, .68, .62, -.55], [-2.0, .92, .84, -.82], [-.6, 1.0, .88, -.92], [.9, .78, .7, -.66], [2.2, .42, .42, -.32], [3.1, .16, .2, -.08]], n = 9;
  const rings = rows.map(([z, w, y1, y0]) => ring(n, 0, w, 1).map(q => [q[0], q[2] > 0 ? q[2] * y1 : -q[2] * y0, z])); B.loft(rings, (p, nn) => (p[1] < -.12 ? pick(belly) : R() < .22 ? belly[1] : pick(back)), [1, 1], [0, .3, 0]);
  B.tube([[.12, 0, -3.0], [.3, .15, -6.2]], [.09, .015], 5, hex("#f4ead2"), [0, 0], [.35, .4, .3]); for (const s of [-1, 1]) { B.ico([s * .74, .12, -2.35], .08, 0, 0, PAL.dark); B.sway = q => clamp((Math.abs(q[0]) - .7) / 1.2); B.tri([s * .8, -.4, -1.7], [s * 1.9, -.8, -.7], [s * .8, -.45, -.8], back[1]); B.sway = 0; B.tri([0, .05, 2.9], [s * 1.35, .1, 3.9], [0, .05, 3.6], back[0]); }
}
export function turtle(B) {
  const shell = hexes("#7d6a3a", "#8f7a42", "#6a5a34"), skin = hexes("#8aa070", "#7a9062");
  B.ico([0, .25, 0], [1.75, .85, 2.2], 1, .04, () => pick(shell), [0, .4, 0], -.15); B.ico([0, -.05, 0], [1.6, .35, 2.0], 1, .03, hex("#d8cf9e")); B.ico([0, .3, -2.8], [.52, .48, .72], 1, .04, skin[0]); for (const s of [-1, 1]) B.ico([s * .38, .45, -3.1], .1, 0, 0, PAL.dark);
  for (const s of [-1, 1]) { B.sway = q => clamp((Math.abs(q[0]) - 1.2) / 3.2) ** 1.2; const f = (u, v) => [s * (1.2 + u * 3.2), -.05, -1.5 + 1.8 * u * u + v * .55 * (1 - u * .7)]; for (let i = 0; i < 3; i++) B.quad(f(i / 3, -1), f((i + 1) / 3, -1), f((i + 1) / 3, 1), f(i / 3, 1), skin[i & 1]); B.sway = 0; B.tri([s * .9, 0, 1.7], [s * 1.9, -.1, 2.7], [s * .8, 0, 2.3], skin[1]); }
}
export function fish(B) {        // ten triangles: there are thousands
  const a = [0, 0, -.62], t = [0, .26, -.08], u = [0, -.28, -.05], l = [-.10, 0, -.05], r = [.10, 0, -.05], e = [0, 0, .46], back = [.45, .52, .60], side = [1, 1, 1], m = [.10, .9, 0];
  for (const w of [l, r]) { B.tri(a, t, w, back, m); B.tri(t, e, w, back, m); B.tri(a, u, w, side, m); B.tri(u, e, w, side, m); } B.tri(e, [0, .27, .74], [0, 0, .60], back, m); B.tri(e, [0, -.27, .74], [0, 0, .60], side, m);
}
/** An anglerfish. part: "body", "jaw" (hinged at the origin) or "bulb". Its lamp hangs ahead of it, at LURE. */
export const LURE = [0, 6.4, -13];
export function angler(B, part) {
  const c = hexes("#6a4f66", "#553f58", "#7d5f74"), skin = () => pick(c), tooth = hex("#dfe8d8"), spike = (p, d, l, w) => { const e = norm(cross(d, [1, .1, .2])), f = cross(d, e), q = k => add(p, add(mul(e, Math.cos(k * 2.1) * w), mul(f, Math.sin(k * 2.1) * w))); for (let k = 0; k < 3; k++) B.tri(q(k), q(k + 1), add(p, mul(d, l)), tooth, [.16, .5, 0]); };
  if (part === "bulb") { B.ico([0, 0, 0], .8, 1, .02, hex("#ffe2ae"), [3, 0, .7]); return; }
  const E = (z, a, y1, y0, n = 10) => Array.from({ length: n }, (_, k) => { const t = (k + .5) / n * TAU, s = Math.sin(t); return [Math.cos(t) * a, s > 0 ? s * y1 : -s * y0, z]; });
  if (part === "jaw") { B.loft([E(.5, 5.2, .1, -1.6), E(-3.5, 4.6, .2, -2.6), E(-7, 2.4, .5, -1.6)], skin, [0, 1]); for (let i = 0; i < 11; i++) { const a = lerp(-1.25, 1.25, i / 10); spike([Math.sin(a) * 4.7, .1, -Math.cos(a) * 6.6 + .4], norm([-Math.sin(a) * .2, 1, .15]), i % 2 ? 2.0 : 3.1, .28); } return; }
  B.loft([E(-5.6, 2.8, 1.8, .1), E(-3, 5, 4.2, .2), E(0, 6, 5.6, -2.4), E(5, 5.4, 5, -4.2), E(10, 3, 3, -2.4), E(14.5, 1, 1.2, -.6)], skin, [1, 1], [0, .3, 0]);
  B.loft([E(-3.2, 4.2, .2, -1.6), E(.6, 3.2, .6, -1.4)], hex("#5a1f33"), [0, 1]);
  for (let i = 0; i < 11; i++) { const a = lerp(-1.2, 1.2, i / 10); spike([Math.sin(a) * 4.6, .5, -Math.cos(a) * 5.2 + .2], norm([-Math.sin(a) * .15, -1, .12]), i % 2 ? 1.6 : 2.7, .26); }
  for (const s of [-1, 1]) { B.ico([s * 3.7, 3.3, -2.9], .85, 1, 0, hex("#cfe9c8"), [.9, 1, .4]); B.ico([s * 3.95, 3.35, -3.55], .36, 0, 0, PAL.dark); B.sway = q => .3 * clamp((Math.abs(q[0]) - 5) / 4); B.tri([s * 5.3, 0, 3], [s * 9.4, 2.4, 6.5], [s * 5, -1.6, 6], c[2]); B.tri([s * 5.3, 0, 3], [s * 9.4, -1.6, 7], [s * 5, -1.6, 6], c[0]); B.sway = 0; }
  B.tri([0, 1, 13.5], [0, 5, 20], [0, 0, 17], c[2]); B.tri([0, -1, 13.5], [0, -4.6, 20], [0, 0, 17], c[0]); for (let i = 0; i < 6; i++) spike([0, 5.4 - Math.abs(i - 1) * .3, -1 + i * 2], norm([0, 1, .5]), 2.4 - i * .2, .35);
  B.tube([[0, 4.6, -3], [0, 8.6, -5], [0, 9.4, -9], [0, 8.4, -12], [LURE[0], LURE[1] + .6, LURE[2]]], [.42, .3, .22, .16, .1], 5, c[2], [1, 1]);
}
/** A jellyfish, one across. B.sway: how far down its threads a corner is. */
export function jelly(B) {
  const n = 9, rings = [[.02, .92], [.42, .80], [.80, .42], [1, 0], [.90, -.18]].map(([r, y]) => ring(n, y, r)); for (let i = 0; i < 4; i++) for (let k = 0; k < n; k++) B.quad(rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k], [1, 1, 1], [i === 3 ? 1.3 : .5, 0, 0]);
  B.ico([0, .30, 0], [.42, .30, .42], 0, .1, [1, 1, 1], [2.6, 0, 0]); B.sway = q => clamp(-q[1] / 4.6);
  for (let k = 0; k < 9; k++) { const inner = k % 3 === 0, a = k / 9 * TAU, r = inner ? .26 : .84, l = inner ? 2.6 : 4.4, w = inner ? .15 : .035, e = [-Math.sin(a) * w, 0, Math.cos(a) * w], P = t => [Math.cos(a) * r * (1 - t * .3), -.12 - l * t, Math.sin(a) * r * (1 - t * .3)]; for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6, z = i % 2 ? 1.5 : 1; B.quad(sub(P(t0), mul(e, z)), add(P(t0), mul(e, z)), add(P(t1), mul(e, 1.7 - z * .6)), sub(P(t1), mul(e, 1.7 - z * .6)), [1, 1, 1], [inner ? 1.1 : .9, 0, 0]); } }
  B.sway = 0;
}
/** A bell on a chain that comes from somewhere above. Hangs from the origin. part "clapper" swings by itself. */
export function bell(B, part) {
  const brass = () => (R() < .22 ? hex("#4f8a7a") : pick(PAL.brass)), q = (y, r) => ring(10, y, r);
  if (part === "clapper") { B.tube([[0, -1.6, 0], [0, -6.6, 0]], .2, 5, PAL.iron, [0, 0]); B.ico([0, -7, 0], .85, 1, .05, PAL.iron); return; }
  B.loft([q(-.9, .7), q(-1.5, 1.6), q(-3, 2.05), q(-5.2, 2.6), q(-6.5, 3.5), q(-7.1, 3.9)], brass, [1, 0], [0, .7, .2]); B.loft([q(-7.1, 3.9), q(-6.4, 3.2), q(-4, 2.2)], PAL.dark, [0, 0]);
  B.loft([q(-6.75, 3.86), q(-7.0, 4.02)], PAL.plankton[0], [0, 0], [1.5, 0, .5]); B.loft([q(-3.4, 2.24), q(-3.9, 2.38)], PAL.gold, [0, 0], [SLEEPS(2.3), 0, .4]); B.loft([q(-4.3, 2.48), q(-4.6, 2.56)], PAL.gold, [0, 0], [SLEEPS(2), 0, .4]);
  B.tube([[-.9, -.9, 0], [-.7, .3, 0], [0, .8, 0], [.7, .3, 0], [.9, -.9, 0]], .26, 5, brass, [0, 0]);
  for (let i = 0; i < 34; i++) { const y = .9 + i * 1.7, t = i % 2, o = ring(6, 0, .5, .95).map(v => (t ? [v[0], y + v[2], 0] : [0, y + v[2], v[0]])); B.tube([...o, o[0]], .17, 4, PAL.iron, [0, 0], [0, .2, .15]); }
}

/** Fills one stretch with everything that stands still in it. w: the world's own places and measures. */
export function dress(t, w) {
  const { B, s0, s1, index, put } = t, shades = [], { centre, halfWidth, waterY, kindAt } = w, Z = s => -(s - s0), hit = s => s >= s0 && s < s1, asleep = s0 < w.FOUND;
  const him = w.sleeper(), free = (x, s, r = 0) => Math.abs(s - w.FOUND) > 150 && !(s > him.s - 110 && s < him.s + 34 && x < centre(s) + 14) && !w.pools(s - 36, s + 36).some(p => { const o = w.poolAt(p); return Math.hypot(x - o.x, s - o.s) < o.r + r + 1; });
  /** n tries at places d0 to d1 from the bank, more of them near it. go(x, s, d, p) builds one where the floor is of kind. */
  const sow = (kind, n, d0, d1, go, { thick = 1.5, r = 0, sink = .15 } = {}) => { for (let i = 0; i < n; i++) { const s = s0 + R() * CHUNK, side = R() < .5 ? -1 : 1, d = d0 + (d1 - d0) * R() ** thick, x = centre(s) + side * (halfWidth(s) + d), a = R(); if (kindAt(s, a) !== kind || !free(x, s, r)) continue; const p = put(x, s, sink); go(x, s, d, p, side); if (r) shades.push({ x, s, r: r * 3.4 }); } };
  const row = (kind, key, every, go) => { for (let j = Math.ceil(s0 / every); j * every < s1; j++) { const s = j * every; if (kindAt(s, .5) === kind) for (const side of [-1, 1]) go(s, side, j, k => h2(j * 2 + side, k + key)); } };

  // ---- 1. the drowned street: houses shoulder to shoulder, and the lanterns of the city above them, still warm
  const ember = 1.9 * clamp(1.1 - s0 / 1500);
  row("street", 1, 6.6, (s, side, j, r) => {
    if (Math.abs(s - w.TOWER) < 9 && side > 0) return;
    const wide = 5 + r(1) * 1.2, h = 8 + r(2) * 8, d = 5 + r(3) * 1.6, x = centre(s) + side * (halfWidth(s) + d);
    if (r(4) < .1) { rock(B, put(x, s), 2.2, { moss: true }); return; }
    stand(B, put(x, s, .4), -side * Math.PI / 2, () => house(B, wide, 7, h, { lit: s < 420 ? .10 : 0, glow: 1.4 }), { roll: (r(5) - .5) * .13, lean: (r(6) - .5) * .16 - (r(7) < .15 ? .22 : 0) }); shades.push({ x, s, r: 14 });
  });
  for (const [far, every, tall] of [[19, 11, 1.25], [36, 15, 1.6]]) row("street", far, every, (s, side, j, r) => { const x = centre(s) + side * (halfWidth(s) + far + r(1) * 6); stand(B, put(x, s, 1), -side * Math.PI / 2 + (r(2) - .5) * .8, () => house(B, 7 + r(3) * 3, 8, (9 + r(4) * 9) * tall, { broken: false }), { roll: (r(5) - .5) * .22 }); });
  if (kindAt(s0 + 24, .5) === "street") {
    for (let i = 0; i < 17; i++) { const s = s0 + R() * CHUNK, x = centre(s) + rr(-1, 1) * (halfWidth(s) + 1), r = rr(.45, .85), on = R() < .72; lantern(B, add(put(x, s, 0), [0, r * .7, 0]), r, on ? pick(LANTERNS) : mul(pick(LANTERNS), .35), on ? Math.max(.12, ember * rr(.4, 1)) : 0); }
    for (let i = 0; i < 2; i++) { const s = s0 + 12 + i * 24, c = centre(s), h = halfWidth(s) + 2.6; if (Math.abs(s - w.TOWER) > 20 && h2(index, i + 5) < .75) garland(B, [c - h, waterY(s) + rr(10, 13), Z(s)], [c + h, waterY(s) + rr(10, 13), Z(s) + rr(-4, 4)], rr(.6, 2), 9, Math.max(.2, ember)); }
    if (index % 4 === 2) { const s = s0 + 20, c = centre(s), h = halfWidth(s) + 1; stoneBridge(B, c - h, c + h, waterY(s) - 12.6, Z(s), 4.4); }
    sow("street", 10, -4, 2, (x, s, d, p) => weed(B, p, rr(.8, 1.8), 6)); sow("street", 5, -6, 0, (x, s, d, p) => amphora(B, p, rr(.5, .9), 1.4));
  }
  if (hit(w.TOWER)) { const s = w.TOWER, x = centre(s) + halfWidth(s) + 13; stand(B, put(x, s, 2), Math.PI / 2, () => clockTower(B), { lean: -.50 }); }

  // ---- 2. the kelp: as high as a church, with light falling through it
  sow("kelp", 46, -5.4, 26, (x, s, d, p) => { if (Math.abs(x - centre(s)) > 7.4) kelp(B, p, rr(26, 46)); }, { r: .7 });
  sow("kelp", 34, 26, 78, (x, s, d, p) => kelp(B, p, rr(26, 44), { far: true }), { thick: 1.1 });
  sow("kelp", 9, -8, 40, (x, s, d, p) => rock(B, p, rr(.8, 3.4), { moss: true }), { r: 1.4 }); sow("kelp", 26, -11, 14, (x, s, d, p) => weed(B, p, rr(.9, 2.2), 7)); sow("kelp", 6, -9, 4, (x, s, d, p) => starfish(B, add(p, [0, .15, 0]), rr(.5, .9), bright()));
  sow("kelp", 10, -9, 16, (x, s, d, p) => coral(B, p, rr(.7, 1.5), .7));

  // ---- 3. the reef: grey while it sleeps
  sow("reef", 5, 1, 34, (x, s, d, p) => bommie(B, p, rr(2.2, 4.4), rr(5, 13)), { r: 3, sink: .6 });
  sow("reef", 26, -9, 3, (x, s, d, p) => coral(B, p, rr(.6, 1.5), .8, LOW)); sow("reef", 30, -1, 16, (x, s, d, p) => coral(B, p, rr(1.2, 2.8), .8)); sow("reef", 24, 12, 62, (x, s, d, p) => coral(B, p, rr(2.4, 5.2), .7, [CORAL.table, CORAL.brain, CORAL.fan, CORAL.cup]), { thick: 1.1 });
  sow("reef", 10, -11, 0, (x, s, d, p) => starfish(B, add(p, [0, .15, 0]), rr(.5, .9), bright())); sow("reef", 14, -10, 14, (x, s, d, p) => weed(B, p, rr(.6, 1.3), 6, PAL.crust, [SLEEPS(.4), 0, 0]));
  for (const a of w.reefs(s0, s1)) {      // a gate of coral over the way
    const c = centre(a.s), h = halfWidth(a.s) + 3, y = waterY(a.s) - 13, r = i => { const t = i / 12, q = Math.PI * t; return [c - Math.cos(q) * h, y + Math.sin(q) * 25, Z(a.s) + Math.sin(q * 2) * 2.5]; };
    B.tube(Array.from({ length: 13 }, (_, i) => r(i)), Array.from({ length: 13 }, (_, i) => 1.7 + 2.0 * Math.abs(i / 6 - 1) ** 2 + rr(-.25, .25)), 7, () => (R() < .5 ? pick(PAL.crust) : pick(PAL.rock)), [0, 0], [SLEEPS(0), 0, 0]);
    for (let i = 1; i < 12; i++) for (let k = 0; k < 3; k++) { const p = r(i + rr(-.4, .4)); coral(B, add(p, [rr(-1.2, 1.2), i > 3 && i < 9 ? 1.3 : rr(-1, 1), rr(-1.6, 1.6)]), rr(.7, 1.7), 1, HIGH.concat(CORAL.cup, CORAL.anemone)); }
    B.sway = q => .3 * clamp((y + 24 - q[1]) / 16); for (let i = 3; i < 10; i++) { const p = r(i), l = rr(3, 7), c2 = bright(), y0 = p[1] - 1.4; B.tri([p[0] - .035, y0, p[2]], [p[0] + .035, y0, p[2]], [p[0], y0 - l, p[2]], mul(c2, .5), [SLEEPS(.3), 0, 0]); for (let k = 0; k < 9; k++) { const yy = y0 - l * (k + .5) / 9, e = k % 2 ? 1 : -1, z = p[2] + .12 * Math.cos(k * 2); B.tri([p[0], yy + .12, p[2]], [p[0], yy - .12, p[2]], [p[0] + e * .42, yy - .34, z], c2, [SLEEPS(1.2), 0, 0]); } }      // garlands of small leaves B.sway = 0;
  }

  // ---- 4. nothing below: needles of rock that come up out of the dark
  sow("blue", 2, 4, 56, (x, s, d, p, side) => { if (side > 0 && w.whales(s)) return; const top = waterY(s) + rr(-14, 16), h = top - p[1]; if (h < 8) return; spire(B, p, rr(5, 9) + h * .045, h, { pal: PAL.slate, top: PAL.sand }); for (let i = 0; i < 9; i++) coral(B, [p[0] + rr(-2.5, 2.5), top - rr(1, 5), p[2] + rr(-2.5, 2.5)], rr(.8, 2), .7); }, { thick: 1 });

  // ---- 5. the canyon
  sow("canyon", 20, -8, .5, (x, s, d, p) => rock(B, p, rr(.4, 1.5), { pal: PAL.strata }), { r: .8 });
  sow("canyon", 24, .6, 24, (x, s, d, p) => { const h = rr(.7, 1.6), c = pick(veins(s)); for (let i = 0; i < 4; i++) { const b = add(p, [rr(-.6, .6), 0, rr(-.6, .6)]), q = add(b, [0, h * rr(.6, 1.2), 0]); B.tube([b, q], [.07, .05], 3, mul(c, .4), [0, 0]); B.ico(q, [h * .30, h * .16, h * .30], 0, .05, c, [ANSWERS(1.7), 0, .1]); } });
  for (const side of [-1, 1]) for (let v = 0; v < 5; v++) {      // threads of light that follow the layers of the rock
    const h = -12 + v * 6.5 + 2.4 * h2(v, side + 3), pts = [], c = veins(s0)[v & 1]; for (let k = 0; k <= 8; k++) { const s = s0 + k * 6, y = waterY(s) + h + 2.6 * noise(s * .06, v * 3 + side); if (kindAt(s, .5) !== "canyon" || noise(s * .022 + v * 5, side * 4 + v) < .47) { pts.push(null); continue; } let d = -3; const X = q => centre(s) + side * (halfWidth(s) + q); while (d < 26 && t.w.land(X(d), s) < y) d += .5; pts.push(d >= 26 ? null : [X(d - .7), y, Z(s)]); }
    for (let k = 0; k < 8; k++) { const a = pts[k], b = pts[k + 1]; if (!a || !b || Math.abs(a[0] - b[0]) > 9) continue; B.tube([a, b], [.13, .13], 3, c, [0, 0], [1.15, 0, .1]); if (R() < .8) { const p = mix3(a, b, R()); B.ico(p, rr(.18, .36), 0, .1, mix3(c, PAL.cream, .3), [ANSWERS(1.9), 0, .1]); } }
  }
  sow("canyon", 12, -8, 12, (x, s, d, p) => weed(B, p, rr(.8, 1.9), 7, PAL.strata, [ANSWERS(.5), 0, 0])); sow("canyon", 8, 18, 60, (x, s, d, p) => spire(B, p, rr(3, 6), rr(8, 20), { pal: PAL.strata }), { thick: 1 });
  for (const a of w.arches(s0, s1)) { const c = centre(a.s), h = halfWidth(a.s) + 3.5; rockArch(B, c - h, c + h, waterY(a.s) + 8 + 5 * h2(a.i, 31), Z(a.s), 2.6 + 1.4 * h2(a.i, 32), asleep ? .8 : 1.1, { veins: veins(a.s) }); }

  // ---- 6. where the ships went
  row("ships", 40, 58, (s, side, j, r) => {
    if (side > 0 !== j % 2 > 0 || Math.abs(s - w.GREAT_SHIP) < 46 || (s > w.HULL[0] - 40 && s < w.HULL[1] + 40)) return;
    const len = 26 + 14 * r(1), turn = (r(3) - .5) * 2.2, d = Math.max(9 * r(2) + len * .10, Math.abs(Math.sin(turn)) * len * .72 + 9 - halfWidth(s)), x = centre(s) + side * (halfWidth(s) + d); stand(B, put(x, s, 1.6 + r(6)), turn + (r(7) < .5 ? Math.PI : 0), () => ship(B, { length: len, wide: len * .135, high: len * .19, masts: 1 + Math.floor(r(4) * 2.4), torn: .10 + .14 * r(8), lamps: true, wisps: asleep }), { roll: (r(5) - .5) * .9, lean: (r(9) - .5) * .16 }); shades.push({ x, s, r: 22 });
  });
  row("ships", 50, 84, (s, side, j, r) => { if (side > 0 === j % 2 > 0) return; const x = centre(s) + side * (halfWidth(s) + 44 + r(1) * 26), len = 44; stand(B, put(x, s, 2.5), r(2) * 6, () => ship(B, { length: len, wide: 6.4, high: 9, masts: 3, torn: .06, lamps: true, wisps: asleep }), { roll: (r(3) - .5) * .5 }); });
  sow("ships", 2, 0, 18, (x, s, d, p) => stand(B, p, R() * 6, () => anchor(B, R() < .5 ? 26 : 5), { size: rr(.8, 1.3), roll: rr(-.3, .3) }), { r: 1.5 }); sow("ships", 12, -13, 20, (x, s, d, p) => amphora(B, p, rr(.5, 1), rr(.6, 1.6))); sow("ships", 5, -12, 30, (x, s, d, p) => { const a = R() * 6, l = rr(5, 12); B.tube([p, add(p, [Math.cos(a) * l, rr(.2, 3), Math.sin(a) * l])], [.36, .22], 5, pick(PAL.wood), [1, 1]); });
  sow("ships", 14, -12, 30, (x, s, d, p) => weed(B, p, rr(.8, 2.4), 7, PAL.moss)); sow("ships", 14, -10, 22, (x, s, d, p) => coral(B, p, rr(.6, 1.7), .8)); sow("ships", 8, -6, 50, (x, s, d, p) => rock(B, p, rr(.6, 2.4), { moss: true }), { r: 1.2 });
  if (hit(w.GREAT_SHIP)) { const s = w.GREAT_SHIP, x = centre(s) + 9.5, p = [x, waterY(s) - 9.5, Z(s)], turn = 2.62; stand(B, [x + 21, waterY(s) - 13, Z(s) - 36], turn, () => { ship(B, { length: 82, wide: 10.5, high: 16, masts: 3, torn: .05, lamps: true, wisps: true, wale: hex("#7c3f3c") }); stand(B, [0, 12.6, -41.4], 0, () => figurehead(B), { size: 1.55, lean: .10 }); }, { roll: -.12, lean: .06 }); shades.push({ x: x + 20, s: s + 30, r: 40 }); }
  if (s1 > w.HULL[0] && s0 < w.HULL[1]) {      // through the belly of the greatest of them
    const GAP = 5.4, half = 13.5, dim = s => 1 - .32 * Math.abs((s - w.HULL[0]) / (w.HULL[1] - w.HULL[0]) * 2 - 1) ** 2.5, frame = s => ({ c: centre(s), h: half * dim(s), y0: waterY(s) - 14, y1: waterY(s) + 15 * dim(s) }), P = (s, a) => { const f = frame(s); return [f.c + Math.sin(a) * f.h * (1 + .1 * Math.cos(a * 2)), lerp(f.y0, f.y1, (1 - Math.cos(a)) / 2 / .82), Z(s)]; };
    for (let j = 0; w.HULL[0] + j * GAP < w.HULL[1]; j++) {
      const s = w.HULL[0] + j * GAP; if (!hit(s)) continue; const f = frame(s); hullRib(B, f.c, Z(s), f.h, f.y0, f.y1, .85);
      for (const side of [-1, 1]) for (let k = 0; k < 8; k++) if (h2(j * 3 + side, k) < (k < 3 ? .9 : .52)) { const a = side * (k + .04) / 8 * 2.26, b = side * (k + .93) / 8 * 2.26; B.quad(P(s, a), P(s, b), P(s + GAP, b), P(s + GAP, a), mix3(PAL.wood[(j + k) & 3], pick(PAL.moss), (k < 3 ? .5 : .2) * R())); }
      if (j % 2 === 0 && j > 0) { const a = P(s, -2.15), b = P(s, 2.15); B.tube([a, add(mix3(a, b, .5), [0, .7, 0]), b], .5, 5, PAL.wood[1], [1, 1]); if (j % 4 === 0) { const m = mix3(a, b, .5 + rr(-.15, .15)); B.tube([m, add(m, [0, -2.6, 0])], .05, 3, PAL.dark, [0, 0]); lantern(B, add(m, [0, -3.4, 0]), .62, PAL.gold, SLEEPS(2.3)); } }
    }
  }

  // ---- 7. a meadow that lights up where a wave touches it
  sow("meadow", 150, -18, 30, (x, s, d, p) => { const n = noise(x * .05, s * .05); if (n < .38) return; const q = plankton(s); seaPen(B, p, rr(1.3, 3.4), n > .62 ? q[1] : R() < .85 ? q[0] : q[2] ?? hex("#ff9ad0"), d > 14); }, { thick: 1.1 });
  sow("meadow", 15, -9, 26, (x, s, d, p) => seaLily(B, p, rr(4, 9.5), pick([...plankton(s), s < 10000 ? hex("#7fe6d8") : plankton(s)[0]]))); sow("meadow", 40, 26, 70, (x, s, d, p) => seaPen(B, p, rr(2.5, 5), plankton(s)[R() < .5 ? 0 : 1], true), { thick: 1 });
  sow("meadow", 7, -4, 50, (x, s, d, p) => rock(B, p, rr(.8, 3.6), { pal: PAL.slate }), { r: 1.6 }); sow("meadow", 3, 10, 60, (x, s, d, p) => spire(B, p, rr(2, 4), rr(8, 22), { pal: PAL.slate }), { thick: 1 });

  // ---- 8. the older city: nobody remembers its name, only what it loved
  row("ruins", 70, 12, (s, side, j, r) => { if (w.STATUES.some(q => Math.abs(q - s) < 25) && side > 0) return; const x = centre(s) + side * (halfWidth(s) + 2.4), h = 11 + 1.5 * r(9), broken = r(1) < .36, p = put(x, s, .2); if (r(2) < .08) { stand(B, add(p, [side * 2, 1, 0]), r(3) * 6, () => column(B, [0, 0, 0], 9, 1, true), { lean: 1.45 }); return; } column(B, p, broken ? h * (.25 + .5 * r(3)) : h, 1.05, broken); shades.push({ x, s, r: 5 }); if (!broken && j % 2 === 0) bowl(B, add(p, [0, h + 1.2, 0]), 1.15, asleep); });
  row("ruins", 80, 47, (s, side, j, r) => { if (w.STATUES.some(q => Math.abs(q - s) < 40) && side > 0) return; const x = centre(s) + side * (halfWidth(s) + 26 + 8 * r(1)); stand(B, put(x, s, .6), -side * Math.PI / 2 + (r(2) - .5) * .3, () => temple(B, 15 + 7 * r(3), 11 + 7 * r(4)), { roll: (r(5) - .5) * .06 }); });
  row("ruins", 90, 19, (s, side, j, r) => { const x = centre(s) + side * (halfWidth(s) + 44 + 14 * r(1)), h = 10 + 22 * r(2) ** 2; if (r(3) < .3) return; B.box(add(put(x, s, 1), [0, h / 2, 0]), [7 + 5 * r(4), h, 7 + 5 * r(5)], () => pick(PAL.marble), r(6)); });
  for (let j = Math.ceil(s0 / 25); j * 25 < s1; j++) { const s = j * 25; if (kindAt(s, .5) === "ruins") mosaic(B, put(centre(s), s, 0), 4.6, ((j % 13) + 13) % 13 / 12, asleep); }
  sow("ruins", 12, -7, 24, (x, s, d, p) => weed(B, p, rr(.8, 2), 6)); sow("ruins", 10, -8, 20, (x, s, d, p) => amphora(B, p, rr(.5, 1.1), rr(0, 1.5))); sow("ruins", 9, -7, 24, (x, s, d, p) => B.box(add(p, [0, .5, 0]), [rr(1, 2.6), rr(.8, 1.5), rr(1, 2)], pick(PAL.marble), R() * 3)); sow("ruins", 12, -4, 30, (x, s, d, p) => coral(B, p, rr(.6, 1.8), .8));
  w.STATUES.forEach(s => { if (hit(s)) { const x = centre(s) + halfWidth(s) + 11; stand(B, put(x, s, 1), .30, () => stoneRower(B), { size: 1.12 });      // on the right, where she does not hide it: one tows the other on either side
      shades.push({ x, s, r: 34 }); } });

  // ---- 9. chimneys, and lakes at the bottom of the sea
  sow("vents", 7, 0, 46, (x, s, d, p) => { const h = rr(6, 13) + d * .22; for (let i = 0; i < 3; i++) chimney(B, add(p, [rr(-.28, .28) * h * (i > 0), 0, rr(-.28, .28) * h * (i > 0)]), h * (i ? rr(.4, .75) : 1)); }, { thick: 1.15, r: 2.4, sink: .5 });
  sow("vents", 16, -9, 24, (x, s, d, p) => tubeWorms(B, p, rr(1.4, 3.6), 11)); sow("vents", 20, -11, 34, (x, s, d, p) => rock(B, p, rr(.4, 2), { pal: PAL.basalt }), { r: .8 }); sow("vents", 12, -8, 20, (x, s, d, p) => coral(B, p, rr(.6, 1.4), 1, [CORAL.whip, CORAL.anemone, CORAL.tubes]));
  for (const o of w.smokers(s0, s1)) chimney(B, put(o.x, o.s, .8), o.h);
  for (const p of w.pools(s0, s1)) { const o = w.poolAt(p); brine(B, [o.x, o.y, Z(o.s)], o.r); }

  // ---- 10. the whale
  sow("bones", 7, -9, 30, (x, s, d, p) => vertebra(B, add(p, [0, .5, 0]), rr(.6, 1.5))); sow("bones", 9, -8, 26, (x, s, d, p) => { const a = R() * 6, l = rr(3, 8); B.tube([p, add(p, [Math.cos(a) * l * .4, l, Math.sin(a) * l * .4]), add(p, [Math.cos(a) * l, l * 1.25, Math.sin(a) * l])], [.42, .36, .16], 5, pick(PAL.bone), [1, 1]); }, { r: .6 });
  sow("bones", 34, -14, 44, (x, s, d, p) => seaPen(B, p, rr(1, 2.4), plankton(s)[R() < .3 ? 1 : 2], d > 14)); sow("bones", 10, -10, 50, (x, s, d, p) => rock(B, p, rr(.5, 2.6), { pal: PAL.slate }), { r: 1.2 }); sow("bones", 3, 14, 70, (x, s, d, p) => spire(B, p, rr(3, 6), rr(10, 26), { pal: PAL.slate }), { thick: 1 });
  const first = w.FOUND - 98, GAP = 9.5, N = 24, c = centre(w.FOUND), y = waterY(w.FOUND), size = i => (i < 9 ? lerp(.84, 1.06, i / 9) : lerp(1.06, .34, ((i - 9) / 14) ** 1.25));
  for (let i = 0; i < N + 16; i++) { const s = first + i * GAP * (i < N ? 1 : .8) + (i >= N ? N * GAP * .2 : 0); if (!hit(s)) continue; const k = i < N ? size(i) : .3, tail = (i - 17) / 8, top = lerp(lerp(NAVE.floor + 3, NAVE.top, clamp(k * 1.1)), NAVE.floor + 3.4, smooth(0, .9, tail));      // behind her the tail sinks to the ground on the left, out of the way of whoever goes on
    vertebra(B, [c - 27 * smooth(0, .9, tail) - 4 * smooth(1, 3, tail) * Math.sin(i * .4), y + top + .8, Z(s)], 1.5 * (.45 + .55 * k)); if (i < 18) for (const side of [-1, 1]) rib(B, c, y, Z(s), k, side, h2(i * 2 + side, 77) < .10); }
  if (hit(first - 14)) stand(B, [c, y, Z(first - 14)], 0, () => skull(B));

  // ---- 11. ice from above: roots, then walls, then a roof
  sow("ice", 10, -8, 60, (x, s, d) => { const roof = waterY(s) + (s > w.END - 1300 ? 13 : 21); if (Math.abs(x - centre(s)) < 9) return; const h = rr(14, 36) * (.7 + d * .012); iceRoot(B, [x, roof + 4, Z(s)], h * rr(.24, .38), h, rr(.42, .66)); }, { thick: 1 });
  sow("crevasse", 6, -2, 12, (x, s, d) => { const h = rr(8, 22); if (Math.abs(x - centre(s)) > 8) iceRoot(B, [x, waterY(s) + 24, Z(s)], h * .2, h, .5); });
  if (hit(him.s)) { B.jit = .05; stand(B, [him.x, him.y, Z(him.s)], SLEEPER_TURN, () => mammoth(B), { size: 1.2 }); plain(B); }
  roof(B, w, s0, s1, index);

  for (const o of w.obstacles(s0, s1)) {
    const p = put(o.x, o.s, .6), h = waterY(o.s) + rr(-1, 9) - p[1];
    if (o.kind === "stack") bommie(B, p, 2.1, Math.min(h, 17), .8); else if (o.kind === "needle") spire(B, p, 2.2, h, { pal: PAL.strata }); else if (o.kind === "pillar") column(B, p, h, 1.3, true); else if (o.kind === "chimney") chimney(B, p, Math.min(h, 15)); else if (o.kind === "icicle") { const l = rr(16, 26); iceRoot(B, [o.x, waterY(o.s) + 20, Z(o.s)], 2.8, l, .5); }
    shades.push({ x: o.x, s: o.s, r: 7 });
  }
  return shades;
}

/** The underside of the ice: a white ceiling from 14450 m on, open only where you will break through. */
export const ROOF = 17, HOLE = 15;
export const roofY = (x, s, w) => w.waterY(Math.min(s, w.END)) + ROOF + 34 * (1 - smooth(w.END - 1180, w.END - 820, s)) + (4.5 * noise(x * .06 + 5, s * .06) + 3 * noise(x * .19, s * .19 + 3)) * (1 - .55 * smooth(w.END - 330, w.END - 120, s)) - 2.2 * smooth(16, 60, Math.abs(x - w.centre(s)));
function roof(B, w, s0, s1) {
  if (s1 < w.END - 1160) return;
  const G = 6, n = 17, pt = (i, j) => { const s = (j + (h2(i, j + 9) - .5) * .8) * G, x = w.centre(j * G) + (i + (h2(i + 40, j) - .5) * .8) * G; return [x, roofY(x, s, w), -(s - s0)]; };
  for (let j = Math.floor(s0 / G); j * G < s1; j++) if (j * G >= s0) for (let i = -n; i < n; i++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1); for (const f of (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) { const m = mul(add(add(f[0], f[1]), f[2]), 1 / 3), s = s0 - m[2]; if (Math.hypot(m[0] - w.centre(w.END), s - w.END) < HOLE) continue; const thin = h2(m[0] * 3.1, s * 2.7) * (1 - .75 * smooth(w.END - 330, w.END - 170, s)); B.tri(f[0], f[1], f[2], mix3(mix3(pick(PAL.ice), PAL.ice[3], .6 * smooth(w.END - 330, w.END - 170, s)), [1, 1, 1], thin ** 3 * .5), [.10 + .34 * thin * thin, .4, 0]); } }
}
