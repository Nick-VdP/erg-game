// Everything that stands beside or on the river, built from flat triangles.
import { R, add, clamp, cross, dot, hex, len, lerp, mix3, mul, norm, pick, rr, sub } from "./maths.js";

export const PAL = {
  grass: ["#78994c", "#8aa554", "#668d4e", "#a0ac5c"].map(hex), sand: hex("#e6c98d"), earth: hex("#b5835a"), rock: ["#9a8f97", "#aa9ea2", "#867d8c"].map(hex), red: ["#b06a48", "#9c5a44", "#c2805a"].map(hex),
  pine: ["#2f7a5b", "#3b8a5c", "#28694f", "#4a975c"].map(hex), leaf: ["#5f9640", "#78a746", "#4a8544", "#94b14b"].map(hex), gold: ["#e8a43a", "#df8a35", "#eab94e", "#c9a94a"].map(hex), rust: ["#d8703a", "#c4553a", "#e08a3c"].map(hex),
  blossom: ["#f6a6a0", "#f48d8f", "#fbc1b2"].map(hex), trunk: hex("#7a5442"), birch: hex("#efe3d2"), cream: hex("#fff0d9"), wood: hex("#a9744a"), dark: hex("#6d4632"), roof: ["#d9583f", "#c44a3a", "#e2694a"].map(hex), lamp: hex("#ffcf73"),
};

// Leaves are darker low down and inside, and move in the wind toward the top.
const leafy = (B, p, h, wind) => { B.ao = q => lerp(.5, 1, clamp((q[1] - p[1]) / (h * .75))); B.sway = q => wind * clamp((q[1] - p[1]) / h) ** 2; };
const plain = B => { B.ao = 1; B.sway = 0; };

export function pine(B, p, h, o = {}) {
  leafy(B, p, h, .35);
  const c0 = o.col || pick(PAL.pine), n = o.tiers || Math.round(rr(4, 5.4)), sd = o.sides || 7, r0 = h * rr(.2, .25);
  B.tube([p, add(p, [0, h * .3, 0])], [h * .03, h * .022], o.tiers ? 3 : 5, PAL.trunk, [0, 0]);
  const lean = [rr(-.02, .02) * h, 0, rr(-.02, .02) * h];
  for (let i = 0; i < n; i++) {
    const t = i / n, y0 = p[1] + h * (.13 + .8 * t * .92), r = r0 * (1 - t * .78) * rr(.92, 1.08), hh = h * (.34 - .10 * t) * (o.tiers ? 1.3 : 1), a0 = R() * 6, c = add([p[0], y0, p[2]], mul(lean, t)), top = add(c, [0, hh, 0]);
    const ring = Array.from({ length: sd }, (_, k) => { const a = a0 + k / sd * 6.283, q = r * (k % 2 ? 1.08 : .9) * rr(.93, 1.07); return [c[0] + Math.cos(a) * q, c[1] - (k % 2 ? .05 : -.01) * h * rr(.5, 1), c[2] + Math.sin(a) * q]; });
    const cc = mix3(c0, PAL.leaf[1], t * .28);
    for (let k = 0; k < sd; k++) { B.tri(ring[k], ring[(k + 1) % sd], top, cc); if (!o.tiers) B.tri(ring[k], ring[(k + 1) % sd], add(c, [0, hh * .12, 0]), mul(c0, .6)); }
  }
  plain(B);
}
/** What lies inside another part of the tree is never seen, and left out. */
const buried = (balls, b) => q => balls.some(e => e !== b && ((q[0] - e.c[0]) / e.r[0]) ** 2 + ((q[1] - e.c[1]) / e.r[1]) ** 2 + ((q[2] - e.c[2]) / e.r[2]) ** 2 < .74);
export function round(B, p, h, o = {}) {
  leafy(B, p, h, .45);
  const pal = o.pal || PAL.leaf, c0 = pick(pal), d = o.det ?? 1, tk = o.trunk || PAL.trunk, fork = add(p, [rr(-.04, .04) * h, h * .5, rr(-.04, .04) * h]);
  B.tube(d ? [p, add(p, [0, h * .25, 0]), fork] : [p, fork], d ? [h * .045, h * .032, h * .022] : [h * .04, h * .022], d ? 5 : 3, tk, [0, 0]);
  const n = o.n || Math.round(rr(3, 5)), balls = [];
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R(), q = i === 0 ? 0 : h * rr(.13, .2), y = i === 0 ? h * .78 : h * rr(.5, .7), r = (i === 0 ? .25 : rr(.17, .23)) * h; balls.push({ c: [p[0] + Math.cos(a) * q, p[1] + y, p[2] + Math.sin(a) * q], r: [r, r * .86, r], col: mix3(c0, pick(pal), .3) }); }
  // o.mid: from a little further off only the crown needs all its facets
  for (const [i, b] of balls.entries()) {
    const det = i && o.mid ? 0 : d;
    if (i && det) B.tube([add(p, [0, h * .3, 0]), b.c], [h * .02, h * .01], 4, tk, [0, 0]);
    B.ico(b.c, b.r, det, det ? .1 : .16, b.col, undefined, undefined, buried(balls, b));
  }
  plain(B);
}
export function poplar(B, p, h, o = {}) {
  leafy(B, p, h, .5);
  const pal = o.pal || PAL.gold, c = pick(pal), L = [rr(-.02, .02) * h, rr(-.02, .02) * h];
  B.tube([p, add(p, [0, h * .35, 0])], [h * .028, h * .02], o.far ? 3 : 5, PAL.birch, [0, 0]);
  const balls = [[.40, .155, .17], [.58, .150, .21], [.79, .095, .21]].map(([y, r, q]) => ({ c: [p[0] + L[0] * y * 2, p[1] + h * y, p[2] + L[1] * y * 2], r: [h * r, h * q, h * r] }));
  for (const b of balls) B.ico(b.c, b.r, o.far ? 0 : 1, .13, mix3(c, pick(pal), .35), undefined, undefined, buried(balls, b));
  plain(B);
}
export function bush(B, p, r, pal) {
  leafy(B, p, r, .06);
  const c = pick(pal || PAL.leaf);
  for (let i = 0; i < 2 + R() * 2; i++) B.ico(add(p, [rr(-.7, .7) * r, r * rr(.2, .45), rr(-.7, .7) * r]), [r * rr(.6, .9), r * rr(.5, .75), r * rr(.6, .9)], 1, .1, mix3(c, pick(pal || PAL.leaf), .4));
  plain(B);
}
export function rock(B, p, r, o = {}) {
  const c = pick(o.pal || PAL.rock);
  B.ao = q => lerp(.6, 1, clamp((q[1] - p[1]) / r + .5));
  B.ico(p, [r * rr(.8, 1.25), r * rr(.6, .95) * (o.tall || 1), r * rr(.8, 1.2)], 1, .17, (q, n) => o.moss && q[1] > p[1] + r * .3 && Math.abs(n[1]) > .55 ? mix3(PAL.grass[2], c, .15) : c);
  plain(B);
}
export function grass(B, p, h, n, col) {
  leafy(B, p, h, .25);
  for (let i = 0; i < n; i++) {
    const a = R() * 6.28, q = R() * h * .35, b = add(p, [Math.cos(a) * q, -.05, Math.sin(a) * q]), l = [rr(-.35, .35) * h, h * rr(.6, 1), rr(-.25, .25) * h], w = h * .045, e = [w, 0, w * rr(-.5, .5)], c = mix3(col || pick(PAL.grass), pick(PAL.leaf), R() * .5), m = add(b, [l[0] * .35, l[1] * .6, l[2] * .35]);
    B.tri(sub(b, e), add(b, e), add(m, mul(e, .7)), c); B.tri(sub(b, e), add(m, mul(e, .7)), sub(m, mul(e, .7)), c); B.tri(sub(m, mul(e, .7)), add(m, mul(e, .7)), add(b, l), mix3(c, PAL.gold[2], .25));
  }
  plain(B);
}
const REED = hex("#7da043"), STEM = hex("#8da04c"), TAIL = hex("#7b4526");
export function cattail(B, p, h) {
  grass(B, p, h * .9, 6, REED);
  leafy(B, p, h, .3);
  for (let i = 0; i < 3; i++) {
    const b = add(p, [rr(-.25, .25), 0, rr(-.25, .25)]), t = add(b, [rr(-.12, .12) * h, h * rr(.85, 1.15), rr(-.1, .1) * h]), d = norm(sub(t, b));
    B.tube([b, t], [.013, .01], 3, STEM, [0, 0]);
    B.tube([sub(t, mul(d, .04)), add(t, mul(d, .05)), add(t, mul(d, .27)), add(t, mul(d, .33))], [.012, .042, .042, .012], 5, TAIL, [1, 1]);
  }
  plain(B);
}
const PAD = [hex("#4f9b4a"), hex("#8bbf4d")], PETAL = ["#ffb9c1", "#ffc9cd", "#ffe9e2", "#fff4ee"].map(hex);
export function lily(B, p, r, flower) {
  const n = 8, a0 = R() * 6;
  for (let k = 0; k < n - 1; k++) { const a = a0 + k / n * 6.283, b = a0 + (k + 1) / n * 6.283; B.tri(p, add(p, [Math.cos(a) * r, .02, Math.sin(a) * r]), add(p, [Math.cos(b) * r, .02, Math.sin(b) * r]), mix3(PAD[0], PAD[1], R() * .7)); }
  if (flower) for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 6; k++) {
    const a = k / 6 * 6.283 + ring * .5, q = r * (ring ? .32 : .5), u = [Math.cos(a), 0, Math.sin(a)], v = [-u[2], 0, u[0]], c = add(p, [0, .04, 0]), tip = add(c, add(mul(u, q), [0, q * (ring ? .95 : .55), 0]));
    for (const s of [-1, 1]) B.tri(c, add(add(c, mul(u, q * .6)), add(mul(v, s * q * .28), [0, q * .35, 0])), tip, PETAL[ring * 2 + (s > 0 ? 1 : 0)]);
  }
}
export function log(B, x, z, turn) {
  const bark = ["#8a5a40", "#79503b", "#9a6a4a"].map(hex), cut = hex("#f0c98d"), c = Math.cos(turn), sn = Math.sin(turn), at = (u, y, w = 0) => [x + u * c - w * sn, y, z + u * sn + w * c];
  const a = at(-2, .02), b = at(2, .34), d = norm(sub(b, a)), ax = norm(cross([0, 1, 0], d)), ay = cross(d, ax), L = len(sub(b, a)), n = 9;
  const ring = (t, r, j) => Array.from({ length: n }, (_, k) => { const q = k / n * 6.283; return add(add(a, mul(d, t)), add(mul(ax, Math.cos(q) * r * rr(1 - j, 1 + j)), mul(ay, Math.sin(q) * r * rr(1 - j, 1 + j)))); });
  const rs = [ring(0, .40, .05), ring(L * .25, .41, .08), ring(L * .5, .37, .08), ring(L * .78, .36, .08), ring(L, .33, .05)];
  B.jit = .09;
  B.loft(rs, (p, nn) => p[1] > .42 && Math.abs(nn[1]) > .75 && R() < .55 ? PAL.grass[2] : pick(bark), [0, 0]);
  for (const [i, t] of [[0, 0], [4, L]]) { const e = add(a, mul(d, t)), r1 = rs[i].map(p => mix3(e, p, .82)), r2 = rs[i].map(p => mix3(e, p, .42)); B.loft([rs[i], r1], bark[1], [0, 0]); B.loft([r1, r2], cut, [0, 0]); B.fan(r2, e, hex("#dfa968")); }
  const s0 = add(a, mul(d, L * .62));
  B.tube([s0, add(s0, [.12, .62, .12]), add(s0, [.42, 1.0, .2])], [.11, .085, .05], 6, bark[0], [0, cut]);
  for (const [dx, dz, r] of [[.06, .02, .17], [-.14, .03, .13], [.1, -.1, .12]]) B.ico(add(s0, [.42 + dx, 1.05 + Math.abs(dx), .2 + dz]), [r, r * .6, r], 0, .1, pick(PAL.leaf));
  B.jit = .05;
  rock(B, at(2.55, .1, -.2), .85, { moss: true }); rock(B, at(3.35, .05, .5), .52); rock(B, at(-2.55, .05, .2), .42);
}
export function rocks(B, x, z) {
  rock(B, [x, .15, z], 1.25, { moss: true, tall: 1.25 }); rock(B, [x + 1.3, .05, z + .7], .8); rock(B, [x - 1.1, .05, z - .8], .7, { moss: true }); rock(B, [x + .5, .0, z - 1.4], .5); rock(B, [x - 1.6, 0, z + .5], .4);
}

// ---- things people built
export function cabin(B, p, turn) {
  const c = Math.cos(turn), s = Math.sin(turn), at = (x, y, z) => [p[0] + x * c + z * s, p[1] + y, p[2] - x * s + z * c], planks = [hex("#b98256"), hex("#a9744a"), hex("#c79065")];
  const box = (x0, x1, y0, y1, z0, z1, col, m) => B.loft([[at(x0, y0, z0), at(x1, y0, z0), at(x1, y0, z1), at(x0, y0, z1)], [at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y1, z1)]], col, [0, 1], m);
  box(-2.3, 2.3, -.8, .35, -1.8, 1.8, PAL.rock[1]);
  for (let i = 0; i < 5; i++) box(-2.05 - (i % 2) * .05, 2.05 + (i % 2) * .05, .35 + i * .42, .35 + (i + 1) * .42, -1.6, 1.6, planks[i % 3]);
  for (const x of [-2.05, 2.05]) B.tri(at(x, 2.45, -1.6), at(x, 2.45, 1.6), at(x, 4.0, 0), planks[1]);
  const roof = pick(PAL.roof);
  for (const z of [-1, 1]) { B.quad(at(-2.5, 2.2, z * 2.05), at(2.5, 2.2, z * 2.05), at(2.5, 4.15, 0), at(-2.5, 4.15, 0), roof); B.quad(at(-2.5, 2.05, z * 2.05), at(2.5, 2.05, z * 2.05), at(2.5, 2.2, z * 2.05), at(-2.5, 2.2, z * 2.05), PAL.cream); }
  box(1.0, 1.6, 3.0, 4.9, -.9, -.3, PAL.rock[0]);
  for (const x of [-1.2, 1.1]) { box(x - .42, x + .42, 1.15, 1.95, 1.58, 1.68, PAL.cream); box(x - .32, x + .32, 1.24, 1.86, 1.66, 1.71, PAL.lamp, [2.6, 0, .4]); }
  box(-.35, .35, .35, 1.9, 1.58, 1.68, PAL.dark);
}
export function jetty(B, x, z, side, length) {
  for (let i = 0; i < length / .5; i++) B.box([x - side * i * .5, .52, z], [.44, .09, 1.5], mix3(PAL.wood, PAL.cream, R() * .35));
  for (let i = 0; i <= length; i += 1.8) for (const d of [-.72, .72]) B.tube([[x - side * i, -.8, z + d], [x - side * i, .95, z + d]], .09, 5, PAL.dark, [0, 1]);
}
/** A wooden bridge right across the river, high enough to row under. */
export function bridge(B, x0, x1, y0, y1, z) {
  const n = 22, rise = 3.4, P = t => [lerp(x0, x1, t), lerp(y0, y1, t) + rise * 4 * t * (1 - t) + 2.6 * Math.min(1, Math.min(t, 1 - t) * 6), z], red = hex("#d2563c"), redD = hex("#a8402f");
  for (let i = 0; i < n; i++) {
    const a = P(i / n), b = P((i + 1) / n);
    for (const s of [-1, 1]) {
      const o = [0, 0, s * 1.5];
      B.quad(add(add(a, o), [0, -.35, 0]), add(add(b, o), [0, -.35, 0]), add(add(b, o), [0, .12, 0]), add(add(a, o), [0, .12, 0]), red);
      B.tube([add(add(a, o), [0, 1.15, 0]), add(add(b, o), [0, 1.15, 0])], .1, 5, red, [0, 0]);
      if (i % 2 === 0) B.tube([add(a, o), add(add(a, o), [0, 1.3, 0])], .1, 5, redD, [0, 1]);
    }
    B.quad(add(a, [0, .1, -1.5]), add(a, [0, .1, 1.5]), add(b, [0, .1, 1.5]), add(b, [0, .1, -1.5]), i % 2 ? PAL.wood : mix3(PAL.wood, PAL.cream, .3));
    B.quad(add(a, [0, -.3, -1.5]), add(a, [0, -.3, 1.5]), add(b, [0, -.3, 1.5]), add(b, [0, -.3, -1.5]), PAL.dark);
  }
  for (const t of [.14, .86]) for (const s of [-1.3, 1.3]) { const q = P(t); B.tube([[q[0], -1.5, z + s], [q[0], q[1], z + s]], .22, 6, PAL.dark, [0, 0]); }
  for (const t of [.3, .7]) { const q = add(P(t), [0, 1.2, 1.5]); B.tube([q, add(q, [0, .9, 0])], .06, 4, PAL.dark, [0, 0]); B.ico(add(q, [0, 1.15, 0]), .26, 0, 0, PAL.lamp, [4, 0, .6]); }
}
/** Without its sails: they turn, so the actors draw them. MILL says where: how high the hub is, and how far out along the way it looks. */
export const MILL = { up: 8.1, out: 2.1 };
export function sails(B) {
  B.ico([0, 0, 0], .35, 1, 0, PAL.dark);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), at = (u, v, w = 0) => [u * c - v * s, u * s + v * c, w]; B.tube([[0, 0, 0], at(5.2, 0)], .1, 4, PAL.dark, [0, 1]); for (let i = 0; i < 4; i++) B.quad(at(1 + i, .08, .02), at(1.94 + i, .08, .02), at(1.94 + i, 1 + i * .05, .16), at(1 + i, .95 + i * .05, .16), i % 2 ? PAL.cream : mix3(PAL.cream, PAL.roof[2], .25)); }
}
export function windmill(B, p, turn) {
  const st = [hex("#f0dfc6"), hex("#e6d0b4"), hex("#f7e9d2")], ring = (y, r) => Array.from({ length: 8 }, (_, k) => { const a = (k + .5) / 8 * 6.283; return [p[0] + Math.cos(a) * r, p[1] + y, p[2] + Math.sin(a) * r]; });
  B.loft([ring(-1, 2.6), ring(3, 2.2), ring(8, 1.6)], () => pick(st), [0, 0]); B.loft([ring(8, 1.95), ring(9.1, 1.5), ring(10.8, .1)], pick(PAL.roof), [PAL.dark, 1]);
  for (const [y, a] of [[2.4, .3], [5.2, .1]]) B.box(add(add(p, [0, y, 0]), mul([Math.sin(turn + a), 0, Math.cos(turn + a)], 2.05 - y * .07)), [.7, 1.1, .35], PAL.lamp, turn + a, [2.6, 0, .5]);
}
export function stones(B, p) {
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, q = add(p, [Math.cos(a) * 4, .9, Math.sin(a) * 4]); B.ao = 1; B.ico(q, [.55 * rr(.8, 1.2), rr(1.5, 2.3), .4], 1, .12, pick(PAL.rock)); }
  B.box(add(p, [3.4, 3.4, 1.6]), [.9, .5, 3.6], PAL.rock[1], .1);
}

export function post(B, p) {
  B.tube([p, add(p, [0, 3.4, 0])], .24, 7, PAL.dark, [0, 1]); B.tube([add(p, [0, 2.7, 0]), add(p, [0, 3.0, 0])], .32, 7, hex("#d2563c"), [1, 1]);
  B.tube([add(p, [0, -.2, 1.8]), add(p, [0, 2.6, 0])], .12, 5, PAL.dark, [0, 0]);
}
/** The stone sides of a lock. The gates hang between them and are drawn apart, because they move. */
export const LOCK_HALF = 5.4;
export function lock(B, c, w, z) {
  const st = () => pick(PAL.rock);
  for (const s of [-1, 1]) {
    const inner = c + s * LOCK_HALF, outer = c + s * (w + 5);
    for (const [a, b, y] of [[-7, -2.5, 1.5], [-2.5, 2.5, 1.9], [2.5, 7, 1.5]]) { const x0 = Math.min(inner, outer), x1 = Math.max(inner, outer), q = (x, yy, zz) => [x, yy, z + zz]; B.jit = .08; for (let i = 0; i < 4; i++) { const u = lerp(x0, x1, i / 4), v = lerp(x0, x1, (i + 1) / 4); B.loft([[q(u, -1.4, a), q(v, -1.4, a), q(v, -1.4, b), q(u, -1.4, b)], [q(u, y, a), q(v, y, a), q(v, y, b), q(u, y, b)]], st, [0, 1]); } B.jit = .05; }
    B.box([inner + s * .35, 2.2, z], [.7, .7, .7], PAL.cream); for (const k of [-6, 6]) B.tube([[inner + s * .6, 1.4, z + k], [inner + s * .6, 2.3, z + k]], .16, 6, hex("#2b2f3a"), [0, 1]);
  }
}
/** The great weir: a wall right across the river between two old towers. */
export function weir(B, c, w, z) {
  const st = () => pick(PAL.rock), n = 14, W = w + 4;
  B.jit = .08;
  for (let i = 0; i < n; i++) { const a = lerp(-W, W, i / n), b = lerp(-W, W, (i + 1) / n), q = (x, y, d) => [c + x, y, z + d]; B.loft([[q(a, -1.4, 3.2), q(b, -1.4, 3.2), q(b, -1.4, -2.2), q(a, -1.4, -2.2)], [q(a, 1.5, 1.2), q(b, 1.5, 1.2), q(b, 1.5, -1.4), q(a, 1.5, -1.4)], [q(a, 1.9, .9), q(b, 1.9, .9), q(b, 1.9, -1.2), q(a, 1.9, -1.2)]], st, [0, 1]); }
  for (const s of [-1, 1]) {
    const x = c + s * (w + 3.2), R8 = (y, r) => Array.from({ length: 8 }, (_, k) => { const a = (k + .5) / 8 * 6.283; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; });
    B.loft([R8(-1, 3.4), R8(3, 2.9), R8(8.5, 2.5)], st, [0, 0]); B.loft([R8(8.5, 3.1), R8(9.4, 3.1)], PAL.cream, [1, 1]); B.loft([R8(9.4, 2.7), R8(13.2, .1)], pick(PAL.roof), [0, 1]);
    B.box([x - s * 2.6, 6.2, z + .4], [.3, 1.2, .8], PAL.lamp, 0, [2.6, 0, .5]);
  }
  B.jit = .05;
}
export function gate(B) {          // one leaf, hinged at the origin, reaching along +x
  const plank = [hex("#7a4f34"), hex("#8a5c3d"), hex("#6b452e")];
  for (let i = 0; i < 9; i++) B.box([.32 + i * .6, .35, 0], [.56, 3.1, .22], plank[i % 3]);
  for (const y of [-.7, .5, 1.6]) B.box([2.72, y, .17], [5.4, .22, .14], PAL.dark);
  B.box([2.4, 2.15, 0], [6.4, .26, .3], PAL.cream);
}
export function barge(B) {
  const hull = hex("#3f6f7d"), dark = hex("#2f5562"), n = 10, ring = t => { const x = lerp(-5, 5, t), b = 1.25 * Math.pow(Math.max(0, 1 - Math.abs(t * 2 - 1) ** 5), .5) + .12; return [[x, .75, b], [x, -.35, b * .85], [x, -.35, -b * .85], [x, .75, -b]]; };
  for (let i = 0; i < n; i++) { const a = ring(i / n), b = ring((i + 1) / n); for (let k = 0; k < 3; k++) B.quad(a[k], a[k + 1], b[k + 1], b[k], k === 1 ? dark : hull); B.quad(a[0], a[3], b[3], b[0], PAL.wood); B.quad(add(a[0], [0, .02, .02]), add(a[0], [0, -.18, .03]), add(b[0], [0, -.18, .03]), add(b[0], [0, .02, .02]), hex("#e8c25a")); }
  B.box([-1.6, 1.4, 0], [3.4, 1.3, 1.8], hex("#c8553d")); B.box([-1.6, 2.1, 0], [3.8, .16, 2.1], PAL.cream); for (const x of [-2.6, -1.6, -.6]) for (const z of [-.92, .92]) B.box([x, 1.5, z], [.5, .5, .06], PAL.lamp, 0, [1.2, 0, .3]);
  for (const [x, z] of [[1.4, .3], [2.4, -.3], [3.2, .25]]) B.box([x, 1.1, z], [.8, .7, .8], pick([PAL.wood, hex("#b98256"), hex("#8f6a4a")]), R());
  B.tube([[-3.0, 2.1, .4], [-3.0, 3.0, .4]], .14, 6, PAL.dark, [0, 1]);
}
/** The iron ring of an old mooring, with a bit of someone else's rope. */
export function ring(B) {
  B.ico([0, 0, 0], [1.3, 1.5, 1.1], 1, .15, PAL.rock[1]); const iron = hex("#4a4650"), N = 12, P = a => [Math.cos(a) * .42, 1.0 + Math.sin(a) * .42, 1.0];
  B.tube(Array.from({ length: N + 1 }, (_, i) => P(i / N * 6.283)), .07, 5, iron, [0, 0]); B.tube([[0, .6, 1.02], [.12, .1, 1.1], [.05, -.5, 1.15]], [.07, .06, .03], 5, hex("#d9b98a"), [1, 1]);
}

/** The signal tower on its crag: the thing on the horizon you are rowing toward. Stands at the origin.
 *  part: "body", or its lamp alone, "lit" or "dark". */
export function tower(B, tint = 0, part = "body") {
  if (part !== "body") {
    const lit = part === "lit", ring8 = (y, r) => Array.from({ length: 8 }, (_, k) => { const a = (k + .5) / 8 * 6.283; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), glass = lit ? hex("#ffd27a") : hex("#5f7480");
    B.loft([ring8(37.6, 2.3), ring8(41.6, 2.3)], glass, [0, 0], lit ? [5.5, 0, .75] : [0, .6, .2]);
    for (const [y, a] of [[23, 1.35], [28.5, 1.9], [31, 1.0], [25, 4.2]]) B.box([Math.cos(a) * 3.5, y, Math.sin(a) * 3.5], [.95, 2.1, .7], lit ? PAL.lamp : hex("#4b5a68"), -a + 1.57, lit ? [3.6, 0, .6] : undefined);
    for (const X of [-2.2, .4]) B.box([X - 7.2, 17, 3.05], [1, 1.8, .3], lit ? PAL.lamp : hex("#4b5a68"), 0, lit ? [3, 0, .6] : undefined);
    return;
  }
  const rk = [hex("#a08f93"), hex("#8d8092"), hex("#b3a19c")], c = [0, 0, 0];
  const ring = (y, r, n, j, ox = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * 6.283 + .2; return [ox + Math.cos(a) * r * rr(1 - j, 1 + j), y, Math.sin(a) * r * rr(1 - j, 1 + j)]; });
  B.loft([ring(-6, 27, 11, .12), ring(4, 19, 11, .14), ring(11, 14, 11, .12), ring(17, 9.5, 11, .08)], (p, n) => Math.abs(n[1]) > .72 ? pick(PAL.grass) : pick(rk), [0, pick(PAL.grass)]);
  const st = [hex("#f0dfc6"), hex("#e6d0b4"), hex("#f7e9d2")], roof = [PAL.roof[0], hex("#3f7f93"), hex("#d99a2e"), hex("#7b5aa0")][tint % 4], R8 = (y, r) => Array.from({ length: 8 }, (_, k) => { const a = (k + .5) / 8 * 6.283; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), stone = () => pick(st);
  B.loft([R8(15, 4.6), R8(19, 3.7), R8(34, 3.0)], stone, [0, 0]); B.loft([R8(34, 3.0), R8(36, 4.3), R8(37.6, 4.3)], stone, [0, hex("#d8c2a6")]);
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; B.box([Math.cos(a) * 3.8, 38.3, Math.sin(a) * 3.8], [1.3, 1.5, 1.3], st[k % 3], -a); }
  for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * 6.283; B.tube([[Math.cos(a) * 2.45, 37.6, Math.sin(a) * 2.45], [Math.cos(a) * 2.45, 41.8, Math.sin(a) * 2.45]], .28, 4, hex("#7b5a55"), [0, 0]); }
  B.loft([R8(41.6, 3.7), R8(43.4, 2.7), R8(49.5, .12)], roof, [mul(roof, .5), 1]);
  const Q = (X, Y, Z) => [X - 7.2, Y, Z];
  B.loft([[Q(-4, 13, 3), Q(4.6, 13, 3), Q(4.6, 13, -3), Q(-4, 13, -3)], [Q(-4, 20.5, 3), Q(4.6, 20.5, 3), Q(4.6, 20.5, -3), Q(-4, 20.5, -3)]], stone, [0, 0]);
  B.tri(Q(-4, 20.5, 3), Q(-4, 20.5, -3), Q(-4, 24.5, 0), st[1]);
  for (const z of [3.7, -3.7]) B.quad(Q(-4.6, 20, z), Q(4.8, 20, z), Q(4.8, 24.7, 0), Q(-4.6, 24.7, 0), roof);
  for (const [a, r, h] of [[2.6, 16, 7], [2.1, 18, 8], [.6, 16, 8], [1.1, 19, 7], [3.0, 20, 9], [.2, 20, 9], [1.6, 22, 7.5], [4.2, 17, 8], [5.1, 19, 9]]) pine(B, [c[0] + Math.cos(a) * r, r < 17 ? 7.5 : 3.5, Math.sin(a) * r], h, { tiers: 3, sides: 6 });
}

/** A ring of mountains and a few clouds, far enough away to stay put. */
export function horizon(B) {
  const snow = hex("#fff6f0"), rk = [hex("#8f86a8"), hex("#7d779c"), hex("#a093ac")], low = [hex("#5d8f78"), hex("#6f9b78")], N = 84, rows = 11, pts = [];
  const peaks = Array.from({ length: 23 }, (_, i) => ({ a: (i + rr(-.3, .3)) / 23 * 6.283, d: rr(860, 1000), r: rr(170, 330), h: i % 4 === 1 ? rr(150, 200) : rr(70, 135) }));
  const height = (x, z) => { let h = 0; for (const p of peaks) { const dx = x - Math.cos(p.a) * p.d, dz = z - Math.sin(p.a) * p.d, q = Math.hypot(dx, dz), g = Math.atan2(dz, dx), rg = 1 + .2 * Math.sin(g * 3 + p.a * 9) + .13 * Math.sin(g * 7 + p.d); h = Math.max(h, p.h * clamp(1 - q / (p.r * rg)) ** 1.12); } return h; };
  for (let j = 0; j <= rows; j++) { const row = []; for (let i = 0; i < N * 2; i++) { const a = (i + (j % 2) * .5 + rr(-.25, .25)) / (N * 2) * 6.283, d = 560 + j * 52 + rr(-14, 14), x = Math.cos(a) * d, z = Math.sin(a) * d; row.push([x, 26 + height(x, z) + rr(-4, 4) - (j === 0 ? 30 : 0), z]); } pts.push(row); }
  const face = (a, b, c) => { const m = mul(add(add(a, b), c), 1 / 3), h = m[1] - 26, line = 70 + rr(-12, 12); B.tri(a, b, c, h > line ? snow : h > 24 + rr(-8, 8) ? pick(rk) : pick(low), [0, 0, .42]); };
  for (let j = 0; j < rows; j++) for (let i = 0; i < N * 2; i++) { const k = (i + 1) % (N * 2), a = pts[j][i], b = pts[j][k], c = pts[j + 1][k], d = pts[j + 1][i]; if (j % 2) { face(a, b, c); face(a, c, d); } else { face(a, b, d); face(b, c, d); } }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + rr(-.1, .1), d = 1000, y = rr(150, 285), s = rr(18, 42), n = 5, ux = -Math.sin(a), uz = Math.cos(a); for (let k = 0; k < n; k++) { const t = (k / (n - 1) - .5) * 2, r = s * (1 - .65 * t * t) * rr(.55, .8); B.ico([Math.cos(a) * d + ux * t * s * 2.1, y + r * .35, Math.sin(a) * d + uz * t * s * 2.1], [r * 1.25, r * .8, r * 1.25], 1, .09, hex("#fff3ea"), [.1, 0, .72], y - s * .12); } }
}

/** A six-sided crystal around the origin. */
export function crystal(B, r, h, ramp, m) {
  const L0 = norm([-.62, .62, .48]), col = (p, n) => { const q = dot(n, p) < 0 ? mul(n, -1) : n, t = clamp(dot(q, L0) * .55 + .42) * 3.999, k = Math.floor(t); return mix3(ramp[k], ramp[k + 1], t - k); };
  const ring = y => Array.from({ length: 6 }, (_, k) => { const a = k / 6 * 6.283; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), a = ring(h * .24), b = ring(-h * .24), t = [0, h * .5, 0], d = [0, -h * .5, 0];
  for (let k = 0; k < 6; k++) { const j = (k + 1) % 6; B.tri(a[k], a[j], t, col, m); B.tri(b[k], b[j], d, col, m); B.tri(a[k], a[j], b[j], col, m); B.tri(a[k], b[j], b[k], col, m); }
}
export const RAMPS = [["#f04e00", "#fb7208", "#ff9614", "#ffb42c", "#ffd878"], ["#b01f78", "#d8348f", "#f2559f", "#ff86b4", "#ffc4d6"], ["#0a7d86", "#129a9a", "#2bbdb0", "#6bdcc6", "#c2f7e6"]].map(r => r.map(hex));
