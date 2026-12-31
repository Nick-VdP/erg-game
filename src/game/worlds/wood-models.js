// What stands in the Drowned Wood, built from flat triangles. Most glows are dark until her light touches them (see uReach in render.js);
// what shines by itself has its haze held back.
import { R, add, clamp, h2, hex, lerp, mix3, mul, noise, norm, pick, rr, seed, smooth, sub } from "../maths.js";

const list = a => a.map(hex);
export const C = {
  bark: list(["#5b4b70", "#6d5874", "#463d62", "#7b6478"]), deep: hex("#2a2644"), pale: list(["#cdbfd4", "#b9acc8", "#e2d8df"]), moss: list(["#3c8062", "#5a9f6c", "#2c6a5a"]), leaf: list(["#1d5d60", "#2a7a70", "#174a5c", "#3a8a70"]),
  pad: list(["#1f6a5c", "#3a8f68"]), stem: hex("#e6d6e2"), tile: list(["#7b4a63", "#8c5868", "#64425f"]), slate: list(["#4a5a80", "#5a6c90", "#3f4c72"]), wall: list(["#a99bb0", "#978aa6"]), wood: hex("#7a5a5c"), dark: hex("#352c46"), iron: hex("#39384e"), brass: hex("#d9a24a"),
  mint: hex("#6dffb8"), cyan: hex("#4fe6ee"), pink: hex("#ff62c4"), violet: hex("#a986ff"), amber: hex("#ffb64c"), blue: hex("#62a8ff"), rose: hex("#ff8f8a"), lime: hex("#c8ff62"), cream: hex("#ffe9c0"),
};
const still = B => { B.ao = 1; B.sway = 0; };
const round = (n, f) => Array.from({ length: n }, (_, k) => f(k / n * 6.283, k));
/** Hangs in the wind: the further below y, the more it moves. */
const hanging = (B, y, len, wind = .5) => { B.sway = q => wind * clamp((y - q[1]) / len); };

/** Eight flat sides: the cheapest thing that can glow. */
export function bud(B, p, r, col, m = [3, 0, 0], tall = 1.4) {
  const t = add(p, [0, r * tall, 0]), b = add(p, [0, -r * tall, 0]), q = round(4, a => add(p, [Math.cos(a) * r, 0, Math.sin(a) * r]));
  for (let k = 0; k < 4; k++) { B.tri(q[k], q[(k + 1) % 4], t, col, m); B.tri(q[k], q[(k + 1) % 4], b, col, m); }
}
/** A bracket growing out of a trunk in direction a: domed above, flat below, and brightest along its edge. */
export function shelf(B, c, a, r, col, m = 2.4) {
  const o = [Math.cos(a), 0, Math.sin(a)], v = [-o[2], 0, o[0]], n = 5, tilt = rr(-.12, .12), at = (k, q, y) => { const t = (k / n - .5) * 3.1, e = r * q; return add(c, add([0, y * r + Math.sin(t) * tilt * r, 0], add(mul(o, Math.cos(t) * e - r * .1), mul(v, Math.sin(t) * e * 1.12)))); };
  const wob = Array.from({ length: n + 1 }, () => rr(.90, 1.10)), rim = wob.map((w, k) => at(k, w, 0)), mid = wob.map((w, k) => at(k, w * .72, .30)), top = add(c, [0, r * .46, 0]), low = add(c, [0, -r * .10, 0]), hat = mix3(mul(col, .7), C.bark[3], .45);
  for (let k = 0; k < n; k++) { B.quad(rim[k], rim[k + 1], mid[k + 1], mid[k], mix3(col, C.cream, .12), [m * .62, 0, 0]); B.tri(top, mid[k], mid[k + 1], hat, [m * .10, 0, 0]); B.tri(low, rim[k], rim[k + 1], col, [m, 0, 0]); }
}
/** A strand of moss or creeper, with a light at its end. */
export function strand(B, p, len, col, light, wind = .5) {
  hanging(B, p[1], len, wind);
  const w = rr(.07, .13) * (1 + len * .03), a = R() * 3.1, e = [Math.cos(a) * w, 0, Math.sin(a) * w], k = 3, bend = [rr(-.12, .12) * len, 0, rr(-.12, .12) * len], P = t => add(p, [bend[0] * t * t, -len * t, bend[2] * t * t]);
  for (let i = 0; i < k; i++) { const u = P(i / k), v = P((i + 1) / k), s = 1 - i / k * .5, t = 1 - (i + 1) / k * .5; B.quad(sub(u, mul(e, s)), add(u, mul(e, s)), add(v, mul(e, t)), sub(v, mul(e, t)), col); }
  if (light) bud(B, P(1), rr(.10, .17), light, [3.2, 0, 0], 1.7);
  B.sway = 0;
}
/** Leaves overhead: dark below, a little lighter on top. */
export function crown(B, c, r, col = pick(C.leaf), flat = .52, m) {
  B.ao = q => lerp(.45, 1, clamp((q[1] - c[1]) / (r * flat) * .5 + .5)); B.sway = .10;
  B.ico(c, [r * rr(.9, 1.15), r * flat, r * rr(.9, 1.15)], 1, .17, (p, n) => mix3(col, C.leaf[1], clamp((p[1] - c[1]) / r + .1)), m);
  still(B);
}
/** A root that leaves the trunk, dives, and sometimes comes up again. */
function root(B, p, a, r, reach, y, thick, col) {
  const w = rr(-.35, .35), at = (d, h, t) => [p[0] + Math.cos(a + w * t) * d, p[1] + h, p[2] + Math.sin(a + w * t) * d];
  const path = [at(r * .62, y, 0), at(r * .86, y * .60, .2), at(lerp(r, reach, .30), y * .27 + .3, .5), at(lerp(r, reach, .65), .28, .8), at(reach, -1.0, 1)];
  B.tube(path, [thick, thick * .92, thick * .72, thick * .52, thick * .30], 6, col, [0, 0]);
}
/**
 * One of the giants. p is on the water, r its radius there. o: sides, roots (how many), open(x, z): may something stand there,
 * glow: colour of the shelves on it, face: the direction they look, shelves: how many, moss: 0 to 1.
 */
export function giant(B, p, r, h, o = {}) {
  const n = o.sides ?? 14, ribs = 4 + Math.floor(R() * 3), key = R() * 40, lean = [rr(-.05, .05), rr(-.05, .05)], base = r / 1.32, mossy = o.moss ?? .5;
  const wide = (a, y) => { const low = Math.exp(-Math.max(0, y) / (r * .75)), rib = .5 + .5 * Math.cos(a * ribs + key); return base * (1 + .22 * low + .30 * rib * low + .10 * Math.cos(a * ribs + key + y * .03)) * (1 - .30 * clamp(y / h)); };
  const point = (a, y, k = 1) => { const q = wide(a, y) * k; return [p[0] + Math.cos(a) * q + lean[0] * y, p[1] + y, p[2] + Math.sin(a) * q + lean[1] * y]; };
  const colour = q => { const a = Math.atan2(q[2] - p[2], q[0] - p[0]), y = q[1] - p[1], v = noise(a * 2.4 + key, y * .12 + key); return y < 7 * mossy && noise(a * 1.7 + key * 3, y * .5) > .42 + y * .06 ? pick(C.moss) : mix3(mix3(C.bark[2], C.bark[0], v), C.bark[3], v > .62 ? .6 : 0); };
  const ys = o.far ? [-1.5, 3, 14, h] : n > 11 ? [-1.5, .5, 2.2, 4.6, 8, 13, 20, 30, h] : [-1.5, 1.4, 5, 12, 24, h];
  B.ao = q => lerp(.62, 1, clamp((q[1] - p[1]) / 2.5));
  B.loft(ys.map((y, i) => round(n, a => { const q = point(a + (i % 2) * .16, y); return i ? [q[0], q[1] + rr(-.03, .03) * y, q[2]] : q; })), colour, [0, 0]);
  if (!o.far) for (let i = 0; i < Math.min(ribs, o.roots ?? ribs); i++) {
    const a = (6.283 * i - key) / ribs; let reach = r * rr(1.7, 2.3); while (o.open && reach > r && !o.open(p[0] + Math.cos(a) * reach, p[2] + Math.sin(a) * reach)) reach -= .6;
    if (reach > r * 1.15) root(B, p, a, r, reach, rr(.5, .8) * r + .6, r * rr(.15, .20), colour);
  }
  still(B);
  const face = o.face ?? Math.PI / 2;
  for (let g = 0, left = o.shelves ?? 0; left > 0; g++) {      // shelves climb the trunk in crooked rows
    let a = face + rr(-1.0, 1.0), y = rr(1.0, 4.2); const k = Math.min(left, 3 + Math.floor(R() * 4)); left -= k; const col = o.glow ?? C.cyan;
    for (let i = 0; i < k; i++) { const q = r * rr(.13, .24) * (1 - i / k * .5); shelf(B, point(a, y, .97), a, Math.min(1.15, q * .8 + .22), col, 1.9); a += rr(-.05, .28) * (g % 2 ? 1 : -1); y += rr(.8, 1.7); }
  }
  return point;
}
/** A bough that grows from one place to another, bent upward in between. */
export function bough(B, a, b, lift, r0, r1, o = {}) {
  const k = o.k ?? 6, P = t => { const q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + lift * 4 * t * (1 - t), lerp(a[2], b[2], t)]; return add(q, [0, 0, Math.sin(t * 5 + a[2]) * (o.wave ?? .5) * Math.sin(t * Math.PI)]); };
  B.tube(Array.from({ length: k + 1 }, (_, i) => P(i / k)), Array.from({ length: k + 1 }, (_, i) => lerp(r0, r1, i / k)), o.sides ?? 6, (p, n) => o.moss && n[1] > .35 ? pick(C.moss) : mix3(C.bark[2], C.bark[0], noise(p[0] * .3, p[1] * .3 + p[2] * .2)), [0, 0]);
  return P;
}
/** Two boughs that meet high over the water, as in a church, hung with flowers. */
export function nave(B, x0, x1, y0, top, z, glow) {
  const mid = (x0 + x1) / 2, leaf = pick(C.leaf);
  for (const [x, s] of [[x0, 1], [x1, -1]]) {
    const P = bough(B, [x, y0, z], [mid + s * .6, top, z + s * .5], (top - y0) * .34, 1.15, .42, { k: 7, wave: 1.1 });
    for (const t of [.35, .62, .9]) { const q = P(t); bough(B, q, add(q, [s * rr(1, 4), rr(2, 6), rr(-5, 5)]), .8, .32, .10, { k: 2, sides: 4 }); crown(B, add(q, [rr(-2, 2), rr(3.5, 6), rr(-3, 3)]), rr(3.4, 5.6), leaf); }
    for (let i = 0; i < 6; i++) { const q = P(rr(.3, 1)); strand(B, add(q, [0, -.3, rr(-.4, .4)]), rr(2.4, 7), pick(C.moss), i % 2 ? glow : null); }
  }
}
/** A root over the channel, bank to bank. */
export function rootArch(B, a, b, top, thick, glow) {
  const N = 9, w = rr(-3, 3), lump = rr(-1, 1), P = t => { const u = t * 2 - 1, y = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.7)), .62) * top; return [lerp(a[0], b[0], .5 + u * .5 * (.80 + .20 * Math.abs(u))), Math.max(-1.2, y - (y < .1 ? 1.2 : 0)), lerp(a[2], b[2], t) + Math.sin(t * Math.PI) * w + Math.sin(t * 9 + lump) * .35]; };
  B.tube(Array.from({ length: N + 1 }, (_, i) => P(i / N)), Array.from({ length: N + 1 }, (_, i) => thick * (1.12 - .5 * Math.sin(i / N * Math.PI)) * rr(.9, 1.1)), 6, (p, n) => n[1] > .3 && p[1] > 1.5 ? pick(C.moss) : mix3(C.bark[2], C.bark[1], noise(p[0] * .4, p[1] * .3)), [0, 0]);
  for (let i = 0; i < 7; i++) { const q = P(rr(.12, .88)), l = Math.min(rr(1, 3.4), q[1] - thick - 6); if (i < 4) l > .5 && strand(B, add(q, [0, -thick * .5, 0]), l, pick(C.moss), i % 2 ? glow : null, .35); else bud(B, add(q, [rr(-.3, .3), thick * .45, rr(-.3, .3)]), rr(.14, .24), glow, [2.6, 0, 0], .8); }
  return P;
}
/** A tree that stands on its own roots with the channel running through under it. half: how far the feet stand to the left and to the right of the boat's line. */
export function banyan(B, c, z, half, y, glow, shift = z => 0) {
  const top = [c, y, z], col = p => mix3(C.bark[2], C.bark[0], noise(p[0] * .3, p[1] * .2 + p[2] * .3));
  B.loft([round(12, a => [c + Math.cos(a) * 5.6, y - .6 + Math.cos(a * 3) * .7, z + Math.sin(a) * 5.2]), round(12, a => [c + Math.cos(a) * 4.6, y + 2, z + Math.sin(a) * 4.4]), round(12, a => [c + Math.cos(a) * 3.5, y + 8, z + Math.sin(a) * 3.4]), round(12, a => [c + Math.cos(a) * 3.0, y + 26, z + Math.sin(a) * 3])], col, [1, 0]);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const dz = (i - 3) * rr(2.6, 3.3), fx = c + shift(z + dz) + s * (half[s > 0 ? 1 : 0] + rr(0, 3) + Math.abs(i - 3) * .5), th = rr(.45, .95), a = [c + s * rr(2.4, 4.6), y + rr(-.4, 1.4), z + dz * .34], b = [fx, -1.3, z + dz], P = t => [lerp(a[0], b[0], Math.pow(t, .62)), lerp(a[1], b[1], Math.pow(t, 1.7)), lerp(a[2], b[2], t) + Math.sin(t * 6 + i) * .35];
    B.tube(Array.from({ length: 7 }, (_, k) => P(k / 6)), Array.from({ length: 7 }, (_, k) => th * (1.1 - .45 * Math.sin(k / 6 * 3.1))), 6, (p, n) => n[1] > .45 && R() < .7 ? pick(C.moss) : col(p), [0, 0]);
    if (i % 2) { const q = P(.45); shelf(B, add(q, [-s * th * .7, 0, th * .4]), s > 0 ? Math.PI * .75 : Math.PI * .25, rr(.5, .9), glow); }
  }
  for (let i = 0; i < 12; i++) { const a = R() * 6.28, q = rr(1, 5); strand(B, [c + Math.cos(a) * q, y - .3, z + Math.sin(a) * q], rr(1.2, 3.6), pick(C.moss), i % 2 ? glow : null, .35); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + R(), q = rr(7, 12); bough(B, add(top, [0, 10, 0]), add(top, [Math.cos(a) * q, rr(13, 20), Math.sin(a) * q]), 2, 1.1, .4, { k: 3, sides: 5 }); crown(B, add(top, [Math.cos(a) * q, rr(15, 22), Math.sin(a) * q]), rr(6, 9)); }
}
/** A mushroom of any size. The light sits under the hat. */
export function cap(B, p, h, r, col, o = {}) {
  const n = o.sides ?? 7, big = n > 9, lean = o.lean ?? [rr(-.10, .10) * h, rr(-.10, .10) * h], c = [p[0] + lean[0], p[1] + h, p[2] + lean[1]], m = o.m ?? 2.6, hat = o.hat ?? mix3(mul(col, .62), C.bark[0], .55), st = big ? 9 : 4;
  const S = t => [p[0] + lean[0] * t * t, p[1] + h * .93 * t, p[2] + lean[1] * t * t], w = r * (big ? .17 : .16);
  B.sway = big ? 0 : .05;
  B.tube(big ? [S(-.05), S(.12), S(.4), S(.75), S(1)] : [S(-.1), S(1)], big ? [w * 1.7, w * 1.2, w * .92, w * .88, w * 1.25] : [w * 1.2, w * .8], st, big ? q => mix3(mix3(C.bark[0], col, .28), C.stem, .02 + .24 * clamp((q[1] - p[1]) / h) ** 2) : mix3(C.stem, col, .25), [0, 0], [big ? .10 : .4, 0, 0]);
  const tilt = [lean[0] / h * .8, lean[1] / h * .8], ring = (q, y, j = 0) => round(n, (a, k) => { const e = q * (1 + (k % 2 ? j : -j)), x = Math.cos(a) * e, z = Math.sin(a) * e; return [c[0] + x, c[1] + y * r - (x * tilt[0] + z * tilt[1]), c[2] + z]; });
  const rim = ring(r, -.16, .04), mid = ring(r * .90, .10), up = ring(r * .55, .34), neck = ring(w * 1.2, -.04);
  B.loft([rim, mid, up], hat, [0, 0], [big ? .22 : m * .16, 0, 0]); B.fan(up, add(c, [0, r * .44, 0]), mix3(hat, C.cream, .10), [big ? .26 : m * .20, 0, 0]);
  if (big) {      // gills, and a frill around the stem
    const g = ring(r * .55, -.07); for (let k = 0; k < n; k++) { const j = (k + 1) % n; B.quad(rim[k], rim[j], g[j], g[k], k % 2 ? col : mix3(mul(col, .8), C.cream, .10), [k % 2 ? m * .85 : m * .45, 0, 0]); B.quad(g[k], g[j], neck[j], neck[k], k % 2 ? mix3(col, C.cream, .12) : col, [k % 2 ? m * .5 : m * .8, 0, 0]); }
    B.loft([round(9, a => add(S(.72), [Math.cos(a) * w * 2.3, -w * .5, Math.sin(a) * w * 2.3])), round(9, a => add(S(.78), [Math.cos(a) * w, 0, Math.sin(a) * w]))], mix3(C.stem, col, .45), [0, 0], [.35, 0, 0]);
    for (let k = 0; k < 9; k++) { const a = k * 2.4, q = r * (.28 + .5 * ((k * .37) % 1)), y = .40 - .34 * (q / r) ** 2, e = r * rr(.05, .11), o1 = [c[0] + Math.cos(a) * q, c[1] + (y + .05) * r, c[2] + Math.sin(a) * q]; bud(B, o1, e, C.cream, [m * .5, 0, 0], .45); }
  } else B.loft([rim, neck], col, [0, 0], [m, 0, 0]);
  B.sway = 0;
}
/** A handful of small ones that grew together. */
export function caps(B, p, size, n, col) { for (let i = 0; i < n; i++) { const a = i * 2.4 + R(), q = size * (i ? rr(.35, 1.0) : 0), h = size * (i ? rr(.35, .8) : 1.1); cap(B, add(p, [Math.cos(a) * q, 0, Math.sin(a) * q]), h, h * rr(.38, .55), col, { sides: 6 }); } }
/** Grass, reeds or fern: thin blades that may carry a light. */
export function blades(B, p, h, n, col, light) {
  B.ao = q => lerp(.5, 1, clamp((q[1] - p[1]) / h)); B.sway = q => .3 * clamp((q[1] - p[1]) / h) ** 2;
  for (let i = 0; i < n; i++) {
    const a = R() * 6.28, q = R() * h * .3, b = add(p, [Math.cos(a) * q, -.1, Math.sin(a) * q]), l = [Math.cos(a) * h * rr(.1, .5), h * rr(.6, 1.05), Math.sin(a) * h * rr(.1, .5)], w = h * .045 + .012, e = [w * Math.sin(a), 0, -w * Math.cos(a)], m = add(b, [l[0] * .4, l[1] * .62, l[2] * .4]), t = add(b, l), c = mix3(col, C.moss[1], R() * .5);
    B.tri(sub(b, e), add(b, e), add(m, e), c); B.tri(sub(b, e), add(m, e), sub(m, e), c); B.tri(sub(m, e), add(m, e), t, c); if (light && i % 3 === 0) bud(B, t, h * .055 + .02, light, [3, 0, 0], 2);
  }
  still(B);
}
/** Lily pads, and the flowers between them, which open where her light is. */
export function lotus(B, p, r, col) {
  const pad = (c, q) => { const a0 = R() * 6; for (let k = 0; k < 7; k++) { const a = a0 + k / 8 * 6.283, b = a0 + (k + 1) / 8 * 6.283; B.tri(c, add(c, [Math.cos(a) * q, .03, Math.sin(a) * q]), add(c, [Math.cos(b) * q, .03, Math.sin(b) * q]), mix3(C.pad[0], C.pad[1], R())); } };
  pad(p, r); if (R() < .6) pad(add(p, [r * rr(1.1, 1.7), .01, r * rr(-1, 1)]), r * rr(.5, .8));
  if (col) for (let g = 0; g < 2; g++) for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + g * .5, q = r * (g ? .34 : .56), u = [Math.cos(a), 0, Math.sin(a)], v = [-u[2] * q * .30, 0, u[0] * q * .30], c = add(p, [0, .05, 0]), m = add(c, [u[0] * q * .6, q * (g ? .55 : .3), u[2] * q * .6]), t = add(c, [u[0] * q, q * (g ? 1.15 : .62), u[2] * q]); for (const s of [-1, 1]) B.tri(c, add(m, mul(v, s)), t, g ? mix3(col, C.cream, .4) : col, [g ? 2.6 : 1.7, 0, 0]); }
}
/** A flower as tall as a house lamp, bowed over with a glowing bell. */
export function bellflower(B, p, h, col, side = 1, m = 1.7) {
  const a = rr(-.6, .6) + (side > 0 ? 0 : Math.PI), d = [Math.cos(a), 0, Math.sin(a)], P = t => add(p, [d[0] * h * .42 * t * t, h * (t - .22 * t ** 4), d[2] * h * .42 * t * t]);
  B.sway = q => .25 * clamp((q[1] - p[1]) / h) ** 2;
  B.tube([P(0), P(.35), P(.7), P(.9), P(1)], [.09, .07, .055, .045, .03].map(x => x * h * .22 + .02), 4, C.moss[2], [0, 0]);
  const c = P(1), r = h * .13, ring = (y, q, j = 0) => round(6, (u, k) => add(c, [Math.cos(u) * q, y * r + (k % 2 ? j : -j) * r, Math.sin(u) * q])); B.loft([ring(.1, r * .25), ring(-.6, r * .75), ring(-1.5, r * .85), ring(-2.2, r * 1.35, .22)], [mul(col, .8), col, mix3(col, C.cream, .22)], [1, 0], [m, 0, 0]);
  for (const t of [.2, .4]) { const q = P(t), u = R() * 6.28, l = h * .26; B.tri(q, add(q, [Math.cos(u) * l * .6, l * .55, Math.sin(u) * l * .6 + .15]), add(q, [Math.cos(u) * l, l * .25, Math.sin(u) * l]), C.moss[0]); B.tri(q, add(q, [Math.cos(u) * l * .6, l * .55, Math.sin(u) * l * .6 - .15]), add(q, [Math.cos(u) * l, l * .25, Math.sin(u) * l]), C.moss[1]); }
  still(B);
}
/** A hump of earth and moss that just reaches out of the water. */
export function isle(B, p, r, tall = .5) {
  const n = 11, ring = (q, y, j) => round(n, (a, k) => { const e = r * q * (1 + j * Math.sin(k * 2.7 + p[0])); return [p[0] + Math.cos(a) * e, p[1] + y, p[2] + Math.sin(a) * e]; });
  B.loft([ring(1.18, -1.0, .1), ring(1, .06, .12), ring(.72, tall * .7, .14), ring(.34, tall, .1)], (q, k) => q[1] < p[1] + .16 ? C.bark[2] : pick(C.moss), [0, C.moss[1]]);
}
export function stump(B, p, r, h, glow) {
  const n = 9, k0 = R() * 9; B.loft([round(n, a => add(p, [Math.cos(a) * r * 1.25, -1.2, Math.sin(a) * r * 1.25])), round(n, a => add(p, [Math.cos(a) * r, .6, Math.sin(a) * r])), round(n, (a, k) => add(p, [Math.cos(a) * r * .86, h * (.62 + .5 * h2(k, k0)), Math.sin(a) * r * .86]))], q => mix3(C.bark[2], C.bark[1], noise(q[0], q[1])), [0, C.dark]);
  for (let i = 0; i < 4; i++) { const a = rr(.2, 2.9); shelf(B, add(p, [Math.cos(a) * r * .9, rr(.4, h * .7), Math.sin(a) * r * .9]), a, rr(.3, .6), glow); }
  caps(B, add(p, [r * .3, h * .55, r * .2]), .7, 4, glow);
}
/** A dead tree in still water: nothing but lines. */
export function snag(B, p, h, th) {
  const lean = [rr(-.16, .16), rr(-.10, .10)], P = t => add(p, [lean[0] * h * t + Math.sin(t * 4 + p[0]) * h * .02, h * t - 1.2 * (1 - t), lean[1] * h * t]);
  B.tube([P(0), P(.3), P(.65), P(1)], [th, th * .75, th * .5, th * .12], 6, C.bark[2], [0, 0]);
  for (let i = 0; i < 6; i++) { const t = rr(.35, .92), a = R() * 6.28, l = h * rr(.16, .34) * (1.2 - t), q = P(t), e = add(q, [Math.cos(a) * l, l * rr(.3, .9), Math.sin(a) * l]), m = add(mix3(q, e, .5), [0, -l * .12, 0]); B.tube([q, m, e], [th * .34, th * .24, th * .05], 4, C.bark[2], [0, 0]); const f = add(m, [Math.cos(a + 1) * l * .4, l * .5, Math.sin(a + 1) * l * .4]); B.tube([m, f], [th * .18, th * .04], 3, C.bark[2], [0, 0]); }
}

// ---- the village that went under
/** A house in the water up to its eaves. turn: which way its long side looks. */
export function house(B, p, turn, o = {}) {
  const c = Math.cos(turn), s = Math.sin(turn), tip = o.tip ?? rr(-.10, .10), at = (x, y, z) => { const u = x, v = y * Math.cos(tip) - z * Math.sin(tip), w = y * Math.sin(tip) + z * Math.cos(tip); return [p[0] + u * c + w * s, p[1] + v, p[2] - u * s + w * c]; };
  const L = o.long ?? rr(4, 6), D = o.deep ?? rr(3, 4), H = o.high ?? rr(3.4, 5), e = o.eaves ?? rr(-.2, 1.4), tile = o.tile ?? pick([C.tile, C.slate]), wall = pick(C.wall), warm = [2.4, 0, .12];
  const box = (x0, x1, y0, y1, z0, z1, col, m) => B.loft([[at(x0, y0, z0), at(x1, y0, z0), at(x1, y0, z1), at(x0, y0, z1)], [at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y1, z1)]], col, [0, 1], m);
  box(-L, L, -2, e, -D, D, wall);
  for (const x of [-L, L]) { B.tri(at(x, e, -D), at(x, e, D), at(x, e + H, 0), mul(wall, .92)); const k = x > 0 ? .06 : -.06; for (const [z, y] of [[0, e + H * .34]]) { B.quad(at(x + k, y - .5, z - .5), at(x + k, y - .5, z + .5), at(x + k, y + .6, z + .5), at(x + k, y + .6, z - .5), C.amber, warm); } }
  const rows = 6, over = .7, cols = 9;      // rows of tiles, every other row half a tile further on, with a few gone and moss from the eaves up
  for (const z of [-1, 1]) for (let i = 0; i < rows; i++) for (let k = 0; k <= cols; k++) {
    const t0 = i / rows, t1 = (i + 1) / rows + .03, u = v => lerp(-L - .5, L + .5, Math.min(1, Math.max(0, (v - (i % 2) * .5) / cols))), x0 = u(k), x1 = u(k + 1), y = t => e - over * .7 + (H + over * .7 + .14) * t, w = t => z * (D + over) * (1 - t), lift = .10; if (x1 - x0 < .01) continue;
    if (i && h2(k + i * 7, p[0] * 3 + z) < .035) continue;
    B.quad(at(x0, y(t0) + lift, w(t0)), at(x1, y(t0) + lift, w(t0)), at(x1, y(t1), w(t1)), at(x0, y(t1), w(t1)), h2(i * 3 + (k >> 1), p[2] + z) < .34 - i * .07 ? mix3(pick(C.moss), pick(tile), .35) : pick(tile));
  }
  const cx = L * .5 * (o.flip ? -1 : 1); box(cx - .5, cx + .5, e + H * .3, e + H + 1.5, -.5, .5, C.bark[1]); box(cx - .65, cx + .65, e + H + 1.5, e + H + 1.8, -.65, .65, C.wall[1]);
  for (const x of [-L * .45, L * .15]) for (const z of [-1, 1]) {      // little windows in the roof, lit by whoever still lives there
    const y = e + H * .24, w = z * D * .80; box(x - .75, x + .75, y, y + 1.35, Math.min(w, w - z * .9), Math.max(w, w - z * .9), wall); B.quad(at(x - .5, y + .18, w + z * .05), at(x + .5, y + .18, w + z * .05), at(x + .5, y + 1.12, w + z * .05), at(x - .5, y + 1.12, w + z * .05), C.amber, warm);
    B.quad(at(x - .95, y + 1.28, w + z * .25), at(x, y + 2.0, w + z * .25), at(x, y + 2.05, w - z * 1.4), at(x - .95, y + 1.35, w - z * 1.4), pick(tile)); B.quad(at(x + .95, y + 1.28, w + z * .25), at(x, y + 2.0, w + z * .25), at(x, y + 2.05, w - z * 1.4), at(x + .95, y + 1.35, w - z * 1.4), pick(tile));
  }
}
/** The church tower, in the water up to its bell. The bell itself is drawn apart, because it swings. */
export function spire(B, p) {
  const sq = (y, r, t = .0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => add(p, [x * r + y * t, y, z * r]));
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(add(p, [x * 2.3, 1.2, z * 2.3]), [1.2, 6.4, 1.2], pick(C.wall));
  for (const d of [0, 1]) for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI, b = (k + 1) / 6 * Math.PI, q = (u, r) => { const x = Math.cos(u) * r, y = 2.7 + Math.sin(u) * r * .9; return add(p, d ? [x, y, s * 2.9] : [s * 2.9, y, x]); }; B.quad(q(a, 1.75), q(b, 1.75), q(b, 2.9), q(a, 2.9), C.wall[k % 2]); }
  B.loft([sq(4.3, 3.0), sq(5.2, 3.0)], C.wall[0], [1, 0]); B.loft([sq(5.2, 3.5), sq(5.6, 3.5)], C.wall[1], [1, 1]);
  B.loft([sq(5.6, 3.2), sq(8.5, 2.0), sq(18.5, .12)], () => pick(C.slate), [0, 0]);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.loft([[-.5, .5, .5, -.5].map((u, i) => add(p, [x * 3 + u, 5.6, z * 3 + (i < 2 ? -.5 : .5)])), Array(4).fill(0).map(() => add(p, [x * 3, 8.4, z * 3]))], C.slate[1], [0, 0]);
  B.tube([add(p, [0, 18, 0]), add(p, [0, 21.2, 0])], .09, 4, C.brass, [1, 1]); B.quad(add(p, [-.9, 20.2, 0]), add(p, [.2, 20.0, 0]), add(p, [.2, 20.6, 0]), add(p, [-.9, 20.9, 0]), C.brass, [.6, .4, 0]);
  B.box(add(p, [0, 7.0, 2.1]), [2.9, 3.0, 1.6], C.wall[1]); B.loft([[[-1.8, 8.5, 1.2], [1.8, 8.5, 1.2], [1.8, 8.5, 3.1], [-1.8, 8.5, 3.1]].map(q => add(p, q)), [[-.1, 9.8, .6], [.1, 9.8, .6], [.1, 9.8, 3.1], [-.1, 9.8, 3.1]].map(q => add(p, q))], C.slate[0], [1, 1]); const f = add(p, [0, 7.1, 2.88]); B.fan(round(10, a => add(f, [Math.cos(a) * 1.05, Math.sin(a) * 1.05, .1])), add(f, [0, 0, .12]), C.cream, [1.5, 0, .1]); B.box(add(f, [0, .3, .2]), [.10, .75, .05], C.dark); B.box(add(f, [.25, 0, .2]), [.55, .10, .05], C.dark);
}
export function bell(B) {
  const ring = (y, r) => round(10, a => [Math.cos(a) * r, y, Math.sin(a) * r]); B.loft([ring(-.05, .5), ring(-.35, .75), ring(-1.3, .95), ring(-1.9, 1.35), ring(-2.0, 1.42)], C.brass, [1, 0], [.5, .8, .2]); B.box([0, .1, 0], [4, .3, .3], C.dark); B.ico([0, -2.05, 0], .3, 0, 0, C.iron);
}
/** A street lamp up to its neck in water. */
export function lampPost(B, p, h = 3.4) {
  const l = [rr(-.12, .12), rr(-.12, .12)], P = y => add(p, [l[0] * y, y, l[1] * y]); B.tube([P(-1.2), P(h)], [.14, .09], 5, C.iron, [0, 1]); B.tube([P(h * .30), P(h * .36)], .2, 5, C.iron, [1, 1]);
  const q = P(h + .42), r4 = (y, r) => round(4, a => add(q, [Math.cos(a + .78) * r, y, Math.sin(a + .78) * r])); B.loft([r4(-.42, .20), r4(.36, .36)], C.amber, [1, 0], [3.4, 0, .15]); B.loft([r4(.36, .46), r4(.78, .06)], C.iron, [1, 1]);
}

// ---- hollow things to row through. centre(s): where the middle of the channel is; z(s): place in the stretch being built
/** A fallen giant, hollow from end to end. */
export function hollowLog(B, centre, z, S, half, glow) {
  const n = 18, rows = 11, key = S * .13, rad = 7.6, ring = (i, k, r) => { const s = S + lerp(-half, half, i / rows), a = k / n * 6.283 + 1.57, torn = (i === 0 || i === rows) ? (i ? 1 : -1) * 5 * (h2(k % n, key + i) - .3) : 0, q = r * (1 + .06 * Math.sin(a * 5 + s * .05)) * (1 + .05 * (h2(k % n, i + key) - .5)); return [centre(s) + Math.cos(a) * q, 1.9 + Math.sin(a) * q * .98, z(s + torn)]; };
  const hole = (i, k) => h2(i * 5 + key, (k % n) * 3) < .09 && Math.sin((k + .5) / n * 6.283 + 1.57) > .3 && i > 0 && i < rows - 1;
  for (let i = 0; i < rows; i++) for (let k = 0; k < n; k++) {
    if (Math.sin((k + .5) / n * 6.283 + 1.57) < -.55 || hole(i, k)) continue;
    const up = Math.sin((k + .5) / n * 6.283 + 1.57);
    B.ao = 1; B.quad(ring(i, k, rad + 1.5), ring(i, k + 1, rad + 1.5), ring(i + 1, k + 1, rad + 1.5), ring(i + 1, k, rad + 1.5), up > .5 && R() < .75 ? pick(C.moss) : mix3(C.bark[2], C.bark[1], R()));
    B.ao = .8; B.quad(ring(i, k, rad), ring(i, k + 1, rad), ring(i + 1, k + 1, rad), ring(i + 1, k, rad), mul(mix3(C.bark[2], C.bark[1], h2(k, i)), .62)); B.ao = 1;
    if (i === 0 || i === rows - 1) { const j = i ? rows : 0; B.quad(ring(j, k, rad), ring(j, k + 1, rad), ring(j, k + 1, rad + 1.5), ring(j, k, rad + 1.5), C.bark[3]); }
  }
  for (let i = 0; i < 84; i++) {      // what grows inside
    const s = S + rr(-half, half) * .92, a = rr(.25, 2.9), q = rad * .985, p = [centre(s) + Math.cos(a) * q, 1.9 + Math.sin(a) * q, z(s)];
    if (a > .7 && a < 2.45) { strand(B, p, rr(.8, 2.8), pick(C.moss), i % 2 ? glow : C.mint, .2); if (i % 3 === 0) isle(B, add(p, [0, .1, 0]), rr(.6, 1.2), -.35); } else if (i % 3) shelf(B, p, a > 1.57 ? rr(-.4, .4) : Math.PI + rr(-.4, .4), rr(.35, .95), i % 2 ? glow : C.mint); else caps(B, [p[0] + (a > 1.57 ? .5 : -.5), Math.max(p[1], .1), p[2]], rr(.4, .9), 3, i % 2 ? glow : C.mint);
  }
  for (let i = 0; i < 9; i++) { const s = S + rr(-half, half) * .9, x = centre(s) + rr(-3, 3); caps(B, [x, 1.9 + rad * 1.17, z(s)], rr(.9, 1.7), 4, glow); }
  for (let i = 0; i < 8; i++) { const s = S + rr(-half, half) * .8, sd = R() < .5 ? -1 : 1; blades(B, [centre(s) + sd * rr(4, 6.4), 1.9 + rad * 1.08, z(s)], rr(1, 2), 6, C.moss[0]); }
}

// ---- sights that exist once
/** An old rowing boat, high up between two boughs. The water stood there once. */
export function treeBoat(B, c, y, z) {
  for (const s of [-1, 1]) { giant(B, [c + s * 15.5, 0, z - s * 1.5], 4.2, 56, { sides: 12, glow: C.cyan, shelves: 9, face: s > 0 ? 2.2 : .94, roots: 4, open: x => Math.abs(x - c) > 7 }); const P = bough(B, [c + s * 13.6, 6.5, z - s * 1.5], [c - s * 5, y + 1.2 + s * .8, z + s * 1.4], 1.6, 1.25, .5, { k: 7, moss: true }); for (const t of [.45, .7, .95]) crown(B, add(P(t), [rr(-2, 2), rr(4, 7), rr(-3, 3)]), rr(3, 5)); }
  const hull = hex("#b9603f"), n = 9, tilt = .16, at = (t, k) => { const x = (t - .5) * 11, b = 1.45 * Math.pow(Math.max(0, 1 - Math.abs(t * 2 - 1) ** 2.4), .6) + .04, q = [[-b, 1.1], [-b * .7, .05], [b * .7, .05], [b, 1.1]][k]; return [c + x * Math.cos(.35) + q[0] * Math.sin(.35), y + 2.6 + q[1] + x * tilt + (Math.abs(t * 2 - 1) ** 3) * .8, z - x * Math.sin(.35) + q[0] * Math.cos(.35)]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) B.quad(at(i / n, k), at(i / n, k + 1), at((i + 1) / n, k + 1), at((i + 1) / n, k), k === 1 ? C.cream : hull);
  for (const t of [.3, .55]) B.quad(at(t, 0), at(t, 3), at(t + .06, 3), at(t + .06, 0), C.wood);
  for (let i = 0; i < 9; i++) strand(B, at(rr(.1, .9), 1), rr(2, 5.4), pick(C.moss), i % 2 ? C.cyan : null);
  caps(B, add(at(.8, 2), [0, .3, 0]), 1.2, 5, C.cyan);
}
/** A giant that people lived in: steps winding up it, doors, and windows with someone's lamp in them. */
export function stairTree(B, p, r, side) {
  const point = giant(B, p, r, 62, { sides: 16, shelves: 0, roots: 9 }), warm = [3, 0, .3], a0 = side > 0 ? 3.6 : -.5, dir = side > 0 ? -1 : 1, slab = (a, y, o, w, h, d, col, m, up = 0) => { const q = point(a, y, 1), n = [Math.cos(a), 0, Math.sin(a)]; B.box([q[0] + n[0] * o, q[1] + up, q[2] + n[2] * o], [d, h, w], col, -a, m); };
  for (let k = 0; k < 38; k++) { const a = a0 + dir * k * .17, y = .6 + k * .42; slab(a, y, .55, 1.25, .16, 1.5, mix3(C.wood, C.pale[0], .3)); if (k % 2) { const q = point(a, y, 1), n = [Math.cos(a), 0, Math.sin(a)]; B.tube([[q[0] + n[0] * 1.2, q[1], q[2] + n[2] * 1.2], [q[0] + n[0] * 1.2, q[1] + 1.1, q[2] + n[2] * 1.2]], .06, 4, C.wood, [0, 1]); } if (k % 9 === 4) { const q = point(a, y, 1), n = [Math.cos(a), 0, Math.sin(a)]; bud(B, [q[0] + n[0] * 1.3, q[1] + 1.5, q[2] + n[2] * 1.3], .26, C.amber, [4, 0, .5], 1.2); } }
  for (const [k, y, w, h] of [[1.5, 1.6, 1.1, 2], [13, 7.1, 1, 1.9], [30, 14.2, 1, 1.9]]) { const a = a0 + dir * k * .17; slab(a, y, .05, w + .4, h + .3, .3, C.pale[1], undefined, .9); slab(a, y, .16, w, h, .3, hex("#a5503c"), undefined, .85); }
  for (const [a, y] of [[1.2, 5.4], [1.9, 9.2], [.7, 11.5], [2.4, 13.4], [1.5, 16.5]]) { slab(a, y, .02, 1.35, 1.6, .3, C.pale[1]); slab(a, y, .12, .95, 1.2, .3, C.amber, warm); }
  const q = point(1.6, 19.5, 1); B.loft([round(10, a => [q[0] + Math.cos(a) * 3.6, q[1], q[2] + .6 + Math.sin(a) * 2.6]), round(10, a => [q[0] + Math.cos(a) * 3.6, q[1] + .4, q[2] + .6 + Math.sin(a) * 2.6])], C.wood); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; B.tube([[q[0] + Math.cos(a) * 3.4, q[1] + .3, q[2] + .6 + Math.sin(a) * 2.4], [q[0] + Math.cos(a) * 3.4, q[1] + 1.5, q[2] + .6 + Math.sin(a) * 2.4]], .07, 4, C.wood, [0, 1]); }
  for (let i = 0; i < 4; i++) crown(B, [p[0] + rr(-8, 8), rr(28, 44), p[2] + rr(-8, 8)], rr(6, 10));
}
/** Half a ring of old stone in still water. The water makes it whole. */
export function moonGate(B, c, z, r = 12.5) {
  const n = 21, q = (a, e, d) => [c + Math.cos(a) * e, Math.sin(a) * e - .2, z + d], stone = list(["#b9b2cf", "#a49dc0", "#cdc6dd"]);
  for (let i = -1; i <= n; i++) {
    const a = (i + .03) / n * Math.PI, b = (i + .97) / n * Math.PI, w = rr(2.0, 2.5), d = rr(1.0, 1.3), col = pick(stone); if (i === 15) continue;      // one stone has fallen out
    B.loft([[q(a, r, -d), q(a, r + w, -d), q(a, r + w, d), q(a, r, d)], [q(b, r, -d), q(b, r + w, -d), q(b, r + w, d), q(b, r, d)]], (p, nn) => nn[1] > .6 && p[1] > 4 && R() < .5 ? pick(C.moss) : col, [1, 1]);
    { const m = (a + b) / 2; if (i % 2 === 0) bud(B, q(m, r + w * .5, d + .05), .30, C.cream, [4, 0, .2], 1); B.quad(q(a, r - .02, d * .5), q(b, r - .02, d * .5), q(b, r - .02, -d * .5), q(a, r - .02, -d * .5), C.cream, [2.6, 0, .2]); }
  }
  for (let i = 0; i < 10; i++) { const a = rr(.35, 2.8); strand(B, q(a, r + .1, rr(-.8, .8)), rr(1, 4), pick(C.moss), i % 2 ? C.cream : null, .3); }
  for (const s of [-1, 1]) { isle(B, [c + s * (r + 1.4), 0, z], 3.4, .7); blades(B, [c + s * (r + 1), .4, z + 2], 2, 9, C.leaf[1], C.cyan); }
}
/**
 * The moths' tree: hollow, open at the top, and long enough to take a while to row through. Its walls follow the channel.
 * Only the part between s0 and s1 is built. half: how far the hollow reaches to both sides of S.
 */
const DOOR = 15.5;
export const hollowWidth = (u, y, out = 0) => {      // half the width of the hollow (out = 0) or of the whole tree (out = 1) at u (-1 to 1 along it) and height y
  const a = lerp(26, 33.5, out) * (1 - .42 * smooth(12, 62, y)) * (1 + .10 * out * Math.exp(-y / 7)), b = lerp(1, 1.13, out) * (1 - .30 * smooth(14, 66, y)), dh = DOOR + out * 2.4, door = y < dh ? (8.4 + out * 2.2) * Math.sqrt(1 - (y / dh) ** 2) : 0;
  return Math.max(door, Math.abs(u) < b ? a * Math.pow(1 - (u / b) ** 2, .5) : 0);
};
export function motherTree(B, centre, S, half, s0, s1) {
  const z = s => -(s - s0), cols = 26, ys = [-1.5, 1.5, 4.5, 8, 11.5, 14.5, 17.5, 22, 28, 36, 46, 60], ridge = (s, sd) => Math.cos(s * .46 + sd) * .5 + .5;
  const P = (sd, u, y, out) => { const s = S + u * half, w = hollowWidth(u, y, out), r = w > 11 ? ridge(s, sd * 2) * (out ? 3.2 * Math.exp(-Math.max(0, y) / 16) + .9 : 1.1) : 0; return [centre(s) + sd * Math.max(0, w + (out ? r : -r)), y, z(s)]; };
  const inside = u => { const s = S + u * half; return s >= s0 && s < s1; };
  for (const out of [0, 1]) for (const sd of [-1, 1]) for (let i = 0; i < cols; i++) {
    const e = out ? 1.10 : 1, u0 = lerp(-e, e, i / cols), u1 = lerp(-e, e, (i + 1) / cols); if (!inside((u0 + u1) / 2)) continue;
    for (let k = 0; k < ys.length - 1; k++) {
      B.ao = out ? q => lerp(.6, 1, clamp(q[1] / 5)) : q => lerp(.75, 1, clamp(q[1] / 8));
      B.quad(P(sd, u0, ys[k], out), P(sd, u1, ys[k], out), P(sd, u1, ys[k + 1], out), P(sd, u0, ys[k + 1], out), q => { const v = noise(q[2] * .5 + s0 * .5, q[1] * .10 + sd * 9); return out && q[1] < 9 && v > .52 ? pick(C.moss) : out ? mix3(C.bark[2], C.bark[0], v) : mul(mix3(C.bark[2], mix3(C.bark[1], C.amber, .10), v), .80); }, [0, 0, out ? .42 : 0]);      // it looms: the mist takes less of it than of the others
    }
  }
  B.ao = 1;
  for (const end of [-1, 1]) if (inside(end * .999)) for (const sd of [-1, 1]) for (let k = 0; k < 6; k++) B.quad(P(sd, end, ys[k], 0), P(sd, end, ys[k + 1], 0), P(sd, end * 1.10, ys[k + 1], 1), P(sd, end * 1.10, ys[k], 1), pick(C.bark));      // the sides of the doorways
  const n = Math.round(420 * (s1 - s0) / (half * 2));
  for (let i = 0; i < n; i++) {      // moths asleep, wings folded, all the way up; shelves lower down
    const u = rr(-.985, .985), sd = R() < .5 ? -1 : 1, y = 1.5 + 32 * R() ** 1.3, p = P(sd, u, y, 0); if (!inside(u) || hollowWidth(u, y) < 7.8) continue;
    const d = -sd * .12, h = rr(.55, 1.05), w = h * .55, x = p[0] + d, col = mix3(C.cream, C.pale[0], R()), m = [1.3, 0, 0];
    for (const e of [-1, 1]) { const top = [x, p[1] + h * .7, p[2] + e * .03], wing = [x + d, p[1] - h * .25, p[2] + e * w * 1.25], tail = [x + d * 1.6, p[1] - h * .62, p[2] + e * w * .55], mid = [x + d * 2.6, p[1] - h * .30, p[2]]; B.tri(top, wing, mid, col, m); B.tri(wing, tail, mid, mix3(col, C.amber, .4), m); }
    if (i % 9 === 0) shelf(B, P(sd, u, rr(1, 6), 0), sd > 0 ? Math.PI : 0, rr(.6, 1.5), C.amber); if (i % 7 === 0) strand(B, P(sd, u, rr(12, 22), 0), rr(3, 8), pick(C.moss), C.amber, .15);
  }
  for (const sd of [-1, 1]) for (let i = 0; i < 9; i++) {      // roots outside, and a wood of its own on top
    const u = lerp(-1.02, 1.02, (i + .5) / 9); if (!inside(u)) continue; const a = P(sd, u, 4.5, 1), b = P(sd, u, 0, 1), l = rr(6, 13);
    if (Math.abs(u) < .86) B.tube([a, [b[0] + sd * l * .28, 2.6, b[2] + rr(-1, 1)], [b[0] + sd * l * .65, .5, b[2] + rr(-2, 2)], [b[0] + sd * l, -1.2, b[2] + rr(-3, 3)]], [2.0, 1.7, 1.1, .4], 7, q => q[1] > 1.6 && R() < .5 ? pick(C.moss) : pick(C.bark), [0, 0]);
    for (const y of [30, 40]) { const q = P(sd, u, y, 1); crown(B, add(q, [sd * rr(1, 6), rr(0, 8), 0]), rr(8, 13), pick(C.leaf), .52, [0, 0, .36]); }
  }
  for (const end of [-1, 1]) if (inside(end * .999)) for (const sd of [-1, 1]) for (let i = 0; i < 8; i++) { const y = .8 + i * 1.6, q = mix3(P(sd, end, y, 0), P(sd, end * 1.10, y, 1), .72 + .2 * Math.sin(i * 1.9)); shelf(B, add(q, [sd * .5, 0, 0]), end < 0 ? Math.PI / 2 : -Math.PI / 2, rr(.7, 1.6) * (1.1 - i * .05), i % 2 ? C.amber : C.cream); }
}
/** Light that rises in the walls of the moths' tree, one band (0 to 7) for every stroke. Around S, at the origin. */
export function veins(B, centre, S, half, band) {
  const y0 = band * 5.2 + .4, y1 = y0 + 5.4;
  for (const sd of [-1, 1]) for (let i = 0; i < 9; i++) {
    let u = lerp(-.80, .80, i / 8) + (h2(i, sd) - .5) * .05; const at = y => { const v = u + Math.sin(y * .22 + i * 2 + sd) * .035, s = S + v * half; return [centre(s) + sd * (hollowWidth(v, y) - (Math.cos(s * .46 + sd * 2) * .5 + .5) * 1.1 - .14), y, -(s - S)]; };
    for (let k = 0; k < 3; k++) { const a = at(lerp(y0, y1, k / 3)), b = at(lerp(y0, y1, (k + 1) / 3)), w = .30 * (1.25 - band * .09); B.quad([a[0], a[1], a[2] - w], [a[0], a[1], a[2] + w], [b[0], b[1], b[2] + w], [b[0], b[1], b[2] - w], mix3(C.amber, C.cream, h2(i, band) * .5), [3.4, 0, .5]); }
    if ((i + band) % 2 === 0) bud(B, at(y0 + 3), .34, C.cream, [4.5, 0, .5], 1.3);
  }
}

// ---- the pale trees, one every thousand metres: bare until her light is carried up into them
/** Returns where the flowers sit: [x, y, z, when (0 to 1)]. Stands at the origin and leans over the water toward -side. */
export function paleTree(B, i, side) {
  const tips = [], bark = (p, n) => mix3(C.pale[0], C.pale[1], clamp(noise(p[0] * .5 + i, p[1] * .4) + (n[1] < -.2 ? .4 : 0))), keep = [.10, 0, .34];
  const grow = (a, d, l, r, depth, t0) => {
    const k = depth ? 3 : 5, P = [a]; let p = a, v = d; for (let j = 0; j < k; j++) { v = norm(add(v, [rr(-.20, .20), depth ? rr(-.04, .16) : .04, rr(-.20, .20)])); p = add(p, mul(v, l / k)); P.push(p); }
    B.tube(P, P.map((_, j) => lerp(r, r * .58, j / k)), depth > 1 ? 4 : depth ? 6 : 9, bark, [0, 0], keep);
    if (depth >= 2) for (let j = 1; j <= k; j++) if (R() < .9) tips.push([...add(P[j], [rr(-.6, .6), rr(-.3, .6), rr(-.6, .6)]), clamp(t0 + j * .06)]);
    if (depth < 4) for (let j = 0, m = depth ? 3 : 6; j < m; j++) { const u = depth ? rr(.45, 1) : lerp(.55, 1, j / (m - 1)), q = P[Math.min(k, Math.round(u * k))], g = j * 2.4 + rr(-.4, .4) + i, out = depth ? .62 : .95; grow(q, norm([v[0] * .55 + Math.cos(g) * out - side * .10, v[1] * .55 + (depth ? .22 : .30), v[2] * .55 + Math.sin(g) * out]), l * rr(.52, .68), r * .5, depth + 1, t0 + .20); }
  };
  grow([0, -1.5, 0], norm([-side * .10, 1, .04]), 19, 1.5, 0, 0);
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + i; root(B, [0, 0, 0], a, 1.5, rr(4, 6), 1.8, .5, C.pale[1]); }
  isle(B, [0, 0, 0], 4.6, .7); for (let k = 0; k < 5; k++) blades(B, [rr(-3, 3), .4, rr(-3, 3)], rr(1, 2), 8, C.leaf[1], C.cream);
  return tips;
}
/** One open flower, or a leaf of light. */
export function blossom(B) { for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283, u = [Math.cos(a), 0, Math.sin(a)], v = [-u[2] * .34, 0, u[0] * .34], m = [u[0] * .55, .10, u[2] * .55]; B.tri([0, -.12, 0], add(m, v), [u[0], .34, u[2]], [1, 1, 1], [1, 0, 0]); B.tri([0, -.12, 0], [u[0], .34, u[2]], sub(m, v), [.8, .8, .8], [1, 0, 0]); } }

// ---- the big one. Looks along +z, feet under water, shoulders about twelve units up. Parts turn around their own origin.
const FUR = list(["#5a4a6b", "#6a5678", "#483d5e"]), fur = (p, n) => mix3(FUR[2], n[1] > .3 ? FUR[1] : FUR[0], clamp(noise(p[2] * .5, p[1] * .4) + .2));
export const STAG = { hip: [1.25, 11.2, 3.5], thigh: 6.0, shin: 7.6, neck: [0, 12.7, 4.0], head: [0, 6.0, 2.2] };
const onHead = p => sub(p, STAG.head);
export const stag = {
  body(B) {
    const ring = (z, y, rx, ry) => round(10, a => [Math.cos(a) * rx, y + Math.sin(a) * ry, z]); B.jit = .06;
    B.loft([ring(-5.6, 12.7, .35, .45), ring(-4.9, 12.4, 1.45, 1.6), ring(-2.8, 12.1, 1.85, 2.0), ring(-.2, 11.7, 1.75, 2.0), ring(2.3, 11.8, 1.95, 2.5), ring(4.1, 12.2, 1.55, 2.3), ring(5.3, 12.8, .7, 1.3)], (p, n) => n[1] > .55 && p[1] > 13.2 ? pick(C.moss) : n[1] < -.4 ? C.pale[1] : fur(p, n), [1, 1]);
    B.tube([[0, 12.9, -5.4], [0, 12.4, -6.3], [0, 11.2, -6.7]], [.4, .38, .1], 5, C.pale[1], [1, 1]);
    for (let i = 0; i < 26; i++) { const z = rr(-4.4, 3.6), x = rr(-1, 1), p = [x, 13.7 - x * x * .5 + (z > 1.5 ? .35 : 0), z]; if (i % 3) blades(B, p, rr(.5, 1.1), 5, C.moss[0]); else cap(B, p, rr(.6, 1.4), rr(.35, .6), i % 2 ? C.cyan : C.mint, { sides: 6 }); }
    for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, z = rr(-4, 4); strand(B, [s * 1.7, 12.3, z], rr(1.4, 3.2), pick(C.moss), i % 3 ? null : C.cyan, .3); }
  },
  neck(B) {
    const at = (y, z, rx, ry) => round(8, a => [Math.cos(a) * rx, y + Math.sin(a) * ry * .55, z + Math.sin(a) * -ry * .8]); B.jit = .06;
    B.loft([at(-.9, -.4, 1.35, 2.1), at(1.6, .7, 1.05, 1.55), at(4.0, 1.7, .82, 1.15), at(5.8, 2.3, .74, .95)], (p, n) => n[2] > .5 ? C.pale[1] : fur(p, n), [1, 1]);
    for (let i = 0; i < 8; i++) strand(B, [rr(-.7, .7), rr(1.2, 4.4), rr(2.0, 2.8)], rr(1.2, 2.6), C.pale[1], null, .3);      // a beard of moss
  },
  head(B) {
    B.tf = onHead; B.jit = .06;
    const h = (z, y, rx, ry) => round(8, a => [Math.cos(a) * rx, y + Math.sin(a) * ry, z]); B.loft([h(1.3, 6.2, .55, .6), h(2.3, 6.4, .84, .95), h(3.7, 6.0, .70, .78), h(5.2, 5.4, .46, .50), h(5.9, 5.2, .36, .34)], (p, n) => p[2] > 5.1 ? C.dark : n[1] < -.5 ? C.pale[1] : fur(p, n), [1, 1]);
    for (const s of [-1, 1]) {
      B.tri([s * .7, 6.9, 1.9], [s * 2.3, 7.5, 1.4], [s * .8, 6.5, 2.5], FUR[1]); B.tri([s * .7, 6.9, 1.9], [s * 2.3, 7.5, 1.4], [s * .9, 7.2, 1.3], FUR[0]);
      for (const [path, r] of antler(s)) B.tube(path, r, 5, (p, n) => n[1] > .5 && R() < .3 ? C.moss[1] : mix3(C.pale[1], C.pale[2], clamp((p[1] - 7) / 8)), [0, 1], [.12, 0, .2]);
    }
  },
  eyes(B) { B.tf = onHead; for (const s of [-1, 1]) B.ico([s * .74, 6.55, 3.2], [.12, .22, .26], 1, 0, C.cream, [5, 0, .8]); },
  lights(B) { B.tf = onHead; for (const s of [-1, 1]) for (const [path] of antler(s)) { const t = path.at(-1); bud(B, t, .22, C.cream, [5, 0, .8], 1.5); for (let i = 0; i < 2; i++) bud(B, add(mix3(path.at(-2), t, .3 + i * .4), [rr(-.3, .3), -.3, rr(-.3, .3)]), .12, C.mint, [4.5, 0, .8], 1.8); } },
  thigh(B) { B.jit = .06; B.loft([[.1, .5, 1.1], [-1.4, .72, 1.15], [-3.8, .46, .66], [-6.0, .30, .38]].map(([y, rx, rz]) => round(7, a => [Math.cos(a) * rx, y, Math.sin(a) * rz])), fur, [1, 1]); },
  shin(B) { B.jit = .06; B.loft([[.2, .34, .42], [-1, .25, .30], [-5.6, .22, .26], [-7.6, .34, .42]].map(([y, rx, rz]) => round(6, a => [Math.cos(a) * rx, y, Math.sin(a) * rz])), (p, n) => (p[1] < -4.5 ? C.dark : fur(p, n)), [1, 1]); },
};
function antler(s) {
  const q = (x, y, z) => [s * x, 7.1 + y, 2.1 + z], beam = [q(.45, 0, 0), q(1.5, 1.6, -.9), q(3.3, 3.4, -1.3), q(4.6, 5.8, -.8), q(4.7, 8.2, .3)], th = [.34, .30, .25, .19, .07];
  return [[beam, th], [[q(.7, .5, -.2), q(1.2, 1.5, 1.3), q(1.4, 3.0, 2.3)], [.22, .16, .05]], [[beam[1], q(2.0, 3.4, .1), q(1.9, 5.4, 1.0)], [.22, .16, .05]], [[beam[2], q(5.2, 4.0, -1.0), q(6.6, 5.4, -.2)], [.20, .14, .05]], [[beam[2], q(3.2, 5.4, -1.8), q(2.8, 7.4, -1.6)], [.18, .13, .05]], [[beam[3], q(6.0, 6.8, -.4), q(6.8, 8.6, .4)], [.16, .11, .04]]];
}
/** The giant that fell across the channel. Turns around its foot, at the origin, and reaches along +x. */
export function fallen(B) {
  const n = 10, L = 41, ring = (x, r, k) => round(n, (a, i) => [x, 1.4 + Math.sin(x * .16) * .5 + Math.cos(a) * r * (1 + .07 * Math.sin(a * 4 + k)), Math.sin(a) * r * (1 + .07 * Math.cos(a * 3 + k))]);
  B.loft([ring(-3, 3.6, 0), ring(0, 2.9, 1), ring(6, 2.4, 2), ring(14, 2.2, 3), ring(22, 2.0, 4), ring(31, 1.7, 5), ring(L, 1.2, 6)], (p, nn) => nn[1] > .4 && R() < .8 ? pick(C.moss) : mix3(C.bark[2], C.bark[0], noise(p[0] * .4, p[2])), [C.deep, C.bark[3]]);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, l = rr(3, 6); B.tube([[-2.5, 1.4, 0], [-4, 1.4 + Math.cos(a) * l * .6, Math.sin(a) * l * .6], [-4.6 + rr(-1, 1), 1.4 + Math.cos(a) * l, Math.sin(a) * l]], [1, .6, .1], 5, C.bark[1], [0, 0]); }
  for (let i = 0; i < 22; i++) { const x = rr(2, L - 3), r = lerp(2.6, 1.5, x / L); if (i % 3 === 0) strand(B, [x, 1.4 - r * .8, rr(-1, 1)], rr(1.5, 4.5), pick(C.moss), i % 2 ? C.cyan : C.mint, .25); else if (i % 3 === 1) shelf(B, [x, rr(.8, 2.6), r * .97], Math.PI / 2, rr(.5, 1.1), C.cyan); else caps(B, [x, 1.3 + r, 0], rr(.8, 1.6), 4, i % 2 ? C.cyan : C.mint); }
  for (const x of [17, 26, 34]) B.tube([[x, 2, 0], [x + 2, 5, rr(-1, 1)], [x + 5, 8.4, rr(-2, 2)]], [.6, .4, .1], 5, C.bark[0], [0, 0]);
}
/** Half of a curtain of creepers. Hangs from y = 0 and reaches from its hem at the origin along +x, to be drawn aside. */
export function curtain(B, width = 13, len = 13) {
  for (let i = 0; i < 30; i++) { const x = rr(.2, width), z = rr(-1, 1), l = len * rr(.72, 1.0); strand(B, [x, 0, z], l, pick([...C.moss, C.leaf[1]]), i % 2 ? C.lime : null, .5); if (i % 2) for (let k = 1; k < 4; k++) blades(B, [x, -l * k / 4, z], .8, 4, C.moss[1], C.lime); }
}
export function lantern(B) {
  const ring = (y, r) => round(6, a => [Math.cos(a) * r, y, Math.sin(a) * r]); B.loft([ring(-.55, .30), ring(-.2, .52), ring(.25, .50), ring(.55, .28)], [1, 1, 1], [0, 0], [1, 0, 0]); B.loft([ring(.55, .30), ring(.70, .20)], [.10, .08, .07], [1, 1]); B.loft([ring(-.68, .16), ring(-.55, .30)], [.10, .08, .07], [1, 1]);
}
/**
 * Lantern City from far away, over the open water at the end of the wood: tower behind tower, dark, the nearest darkest, and
 * over all of them the one with the hook. The houses of skyline() stand in front of it. c: its middle; z: 0 where those begin.
 */
export function farCity(B, c) {
  still(B); const shade = (k, a = pick(C.tile)) => mul(mix3(C.deep, a, .22), .42 + .16 * k), LAYERS = [[62, 190, 22, 42, .78], [140, 290, 40, 74, .68], [235, 390, 60, 104, .57], [340, 480, 78, 134, .46]];
  LAYERS.forEach(([far, wide, low, high, held], k) => {
    const keep = [0, 0, held], peak = u => 1 - .55 * (Math.abs(u) / wide) ** 1.6;
    for (let u = -wide; u < wide;) {
      const w = rr(7, 13) * (1 + k * .22), x = c + u + w / 2, z = -far - rr(0, 26), col = shade(k), what = R(), tall = lerp(low, high, R() ** 1.5) * peak(u), h = what < .52 ? tall * .52 : tall * .78; u += w * rr(.72, .98);
      if (what < .30) { B.box([x, h / 2 - 9, z], [w, h + 18, 8], col, 0, keep); for (let i = 0; i < 3; i++) B.box([x, h + 1 + i * 2, z], [w * (.74 - i * .24), 2.1, 3], col, 0, keep); }      // stepped fronts
      else if (what < .52) { const q = (a, y) => [a - .1, a + .1].map(e => [x + e * w, y, z]); B.box([x, h / 2 - 9, z], [w, h + 18, 8], col, 0, keep); B.loft([[[x - w * .56, h, z - 4], [x + w * .56, h, z - 4], [x + w * .56, h, z + 4], [x - w * .56, h, z + 4]], [[x - .2, h + w * .8, z - 4], [x + .2, h + w * .8, z - 4], [x + .2, h + w * .8, z + 4], [x - .2, h + w * .8, z + 4]]], col, [0, 1], keep); }      // pointed ones
      else if (what < .78) { const r = w * .26; B.loft([ring8(x, -18, z, r), ring8(x, h, z, r * .9)], col, [0, 1], keep); B.loft([[1.05, 0], [1.42, .5], [1.2, 1.1], [.6, 1.7], [.2, 2.3], [.03, 3.6]].map(([e, y]) => ring8(x, h + y * r, z, r * e)), col, [0, 0], keep); }      // an onion
      else { const e = w * .24; B.box([x, h / 2 - 9, z], [e * 2, h + 18, e * 2], col, 0, keep); B.loft([[[x - e * 1.25, h, z - e], [x + e * 1.25, h, z - e], [x + e * 1.25, h, z + e], [x - e * 1.25, h, z + e]], Array.from({ length: 4 }, () => [x, h + w * rr(1.2, 1.7), z])], col, [0, 0], keep); }      // a spire
    }
  });
  const X = c + 34, Zz = -330, keep = [0, 0, .54], col = shade(3); B.loft([[17, -18], [15, 20], [11.5, 40], [8.6, 80], [6.8, 132], [10, 136], [9.8, 140], [5, 141], [3.9, 152]].map(([q, y]) => ring8(X, y, Zz, q)), col, [0, 1], keep);      // the tower with the hook
  B.tube(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * 3.75; return [X - 16 + Math.cos(a) * 16, 152 + Math.sin(a) * 18, Zz]; }), [3.6, 3.5, 3.4, 3.2, 3.0, 2.9, 2.7, 2.5, 2.1, 1.5, .7], 6, col, [0, 1], keep);
}

/** The first houses of the city, as a shape against its own glow. Always the same for the same place. panes: a list that gets their windows, [x, y, s, width, height, colour]: the actors draw them, because they wake one after another. */
export function skyline(B, centre, s0, s1, from, panes = null) {
  const keep = [0, 0, .42]; still(B);
  for (let s = Math.max(from, s0); s < s1; s += 16) for (const sd of [-1, 1]) for (let row = 0; row < 5; row++) {
    seed(Math.round(s) * 10 + row * 2 + (sd > 0 ? 1 : 0)); const far = s - from, x = centre + sd * (16 + row * 11.5 + rr(-2, 2)), lift = row * 2.4 + far * .035, z = -(s - s0) - rr(0, 12), what = R(), col = mix3(mix3(C.deep, pick(C.tile), rr(.2, .5)), C.bark[1], .3), box = (cx, cy, w, h, d, c = col, m = keep) => B.box([x + cx, cy, z], [w, h, d], c, 0, m), lit = (cx, cy, w, h, c = C.amber) => panes?.push([x + cx, cy, s0 - z - 3.15, w, h, c]);
    if (what < .10) {      // a tower with an onion on it
      const h = lift + rr(15, 24), r = rr(2.2, 3); B.loft([ring8(x, -2, z, r), ring8(x, h, z, r * .92)], col, [0, 1], keep); B.loft([[1.05, 0], [1.4, .5], [1.2, 1.1], [.6, 1.7], [.2, 2.3], [.03, 3.2]].map(([q, y]) => ring8(x, h + y * r, z, r * q)), mix3(C.slate[0], C.pink, .15), [0, 0], keep); for (const y of [.55, .8]) lit(0, h * y, 1.1, 2.2); continue;
    }
    if (what < .16) { const h = lift + rr(14, 20), w = 3.4; box(0, h / 2 - 1, w, h + 2, 5); B.loft([[[x - w * .62, h, z - 2.2], [x + w * .62, h, z - 2.2], [x + w * .62, h, z + 2.2], [x - w * .62, h, z + 2.2]], Array.from({ length: 4 }, () => [x, h + rr(11, 13), z])], mul(col, .8), [0, 0], keep); lit(0, h * .84, 1.2, 1.8, C.cream); continue; }
    for (const u of [-2.9, 2.9]) {      // and rows of narrow houses with stepped or pointed fronts
      const w = rr(4.8, 5.6), h = lift + rr(6.5, 11), step = R() < .55, c = mix3(col, C.wall[0], rr(0, .16)); box(u, h / 2 - 1, w, h + 2, 6, c);
      if (step) for (let k = 0; k < 3; k++) box(u, h + .6 + k * 1.1, w * (.78 - k * .24), 1.3, 1.4, c); else B.loft([[[x + u - w * .56, h, z - 3], [x + u + w * .56, h, z - 3], [x + u + w * .56, h, z + 3.1], [x + u - w * .56, h, z + 3.1]], [[x + u - .1, h + w * .9, z - 3], [x + u + .1, h + w * .9, z - 3], [x + u + .1, h + w * .9, z + 3.1], [x + u - .1, h + w * .9, z + 3.1]]], c, [0, 1], keep);
      if (R() < .6) box(u + w * .28, h + 2.2, .7, 3, .7, mul(c, .8));
      for (let y = 2.2; y < h - .4; y += 2.7) for (const q of [-1.35, 0, 1.35]) if (R() < .46) lit(u + q, y, .78, 1.35, pick([C.amber, C.amber, C.cream, C.rose])); if (R() < .7) lit(u, h + .7, .8, .8);
    }
  }
}
const ring8 = (x, y, z, r) => round(9, a => [x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
/** A moth, looking along -z: two pairs of wings, a furry body, and feelers. */
export function moth(B) {
  const a = C.cream, b = mix3(C.cream, C.pale[1], .7), dark = mix3(C.pale[1], C.bark[1], .6), m = [1, 0, .2];
  for (const s of [-1, 1]) {
    const q = (x, z, y = 0) => [s * x, y, z], root = q(.03, -.12, .02), rim = [q(.40, -.42, .06), q(.60, -.30, .08), q(.58, -.10, .07), q(.42, .06, .05), q(.05, .06, .02)]; for (let i = 0; i < 4; i++) B.tri(root, rim[i], rim[i + 1], i === 1 ? dark : a, m);
    const low = [q(.38, .08, .04), q(.44, .26, .05), q(.28, .42, .04), q(.06, .30, .01)]; for (let i = 0; i < 3; i++) B.tri(q(.03, .04, .01), low[i], low[i + 1], i === 1 ? a : b, m);
    B.tri(q(.02, -.26, .02), q(.16, -.46, .08), q(.05, -.26, .02), dark);
  }
  B.tube([[0, 0, -.28], [0, .02, -.12], [0, 0, .24]], [.05, .075, .02], 5, C.pale[0], [1, 1], [.4, 0, .2]);
}

// ---- a paler wood, and what else a trunk can wear
/** Slim and white, with dark marks, and leaves like small coins. */
export function birch(B, p, r, h, far, leaf) {
  const lean = [rr(-.07, .07), rr(-.05, .05)], key = R() * 50, P = t => add(p, [lean[0] * h * t + Math.sin(t * 5 + key) * .35, h * t - 1.4 * (1 - t), lean[1] * h * t]), n = far ? 5 : 7, k = far ? 3 : 8;
  B.tube(Array.from({ length: k + 1 }, (_, i) => P(i / k)), Array.from({ length: k + 1 }, (_, i) => r * lerp(1.15, .42, i / k)), n, q => mix3(mul(C.pale[0], .82), C.pale[1], noise(q[1] * .2, key)), [0, 0]);
  if (!far) for (let i = 0; i < 16; i++) { const y = .6 + i * .95 + rr(-.3, .3), a = rr(-.6, 3.7), q = P((y + 1.4) / (h + 1.4)), R1 = r * lerp(1.15, .42, y / h) * 1.03, w = rr(.25, .6), g = rr(.07, .22), at = (u, v) => [q[0] + Math.cos(a + u) * R1, y + v, q[2] + Math.sin(a + u) * R1]; B.quad(at(-w, 0), at(0, -g), at(w, .04), at(0, g), C.deep); }
  const crowns = far ? 2 : 4; for (let i = 0; i < crowns; i++) { const t = lerp(.55, 1, (i + .5) / crowns), q = P(t), a = i * 2.4 + key, l = far ? 1 : rr(2, 4.6), e = add(q, [Math.cos(a) * l, rr(1.4, 3), Math.sin(a) * l]); if (!far) B.tube([q, mix3(q, e, .5), e], [r * .32, r * .22, r * .08], 4, C.pale[1], [0, 0]); B.sway = .12; B.ico(e, [rr(2.4, 3.8) * (far ? 1.5 : 1), rr(1.3, 2.1) * (far ? 1.5 : 1), rr(2.4, 3.8) * (far ? 1.5 : 1)], 1, .22, (c, m) => mix3(leaf, C.leaf[1], clamp(.35 - m[1] * .3))); B.sway = 0; }
}
/** Ivy that climbs round a trunk, with a light in every third leaf. */
export function ivy(B, point, glow, up = 15) {
  const a0 = R() * 6.28, turns = rr(.9, 1.7) * (R() < .5 ? -1 : 1), n = 34, P = t => point(a0 + turns * 6.28 * t, .4 + up * t, 1.03);
  B.tube(Array.from({ length: n + 1 }, (_, i) => P(i / n)), .10, 4, C.moss[2], [0, 0]);
  for (let i = 0; i < n * 2; i++) { const t = i / n / 2, q = P(t), a = a0 + turns * 6.28 * t, o = [Math.cos(a), 0, Math.sin(a)], v = [-o[2], 0, o[0]], s = rr(-.7, .7), y = rr(-.5, .6), l = rr(.28, .52), c = add(q, add(mul(v, s), add(mul(o, .12), [0, y, 0]))); if (i % 5 === 0) bud(B, add(c, mul(o, .12)), rr(.13, .22), glow, [3, 0, 0], 1.1); else { const t1 = add(c, add(mul(o, l * .5), [0, -l, 0])), w = mul(v, l * .55); B.tri(c, add(add(c, w), [0, -l * .4, 0]), t1, pick(C.moss)); B.tri(c, add(sub(c, w), [0, -l * .4, 0]), t1, pick(C.leaf)); } }
}
/** A hole in a trunk with something warm at home. */
export function burrow(B, point, a, y, r, glow) {
  const c = point(a, y, 1.0), o = [Math.cos(a), 0, Math.sin(a)], v = [-o[2], 0, o[0]], at = (u, q, d) => add(c, add(mul(v, Math.cos(u) * q), add([0, Math.sin(u) * q * 1.35, 0], mul(o, d)))), n = 9, rim = round(n, u => at(u, r * 1.28, .10)), lip = round(n, u => at(u, r, .34)), hole = round(n, u => at(u, r * .86, .20));
  B.loft([rim, lip], C.bark[3], [0, 0]); B.loft([lip, hole], C.bark[2], [0, 0]); B.loft([hole, round(n, u => at(u - .2, r * .52, .16))], [C.deep, C.deep], [0, 0]); B.fan(round(n, u => add(at(u - .2, r * .52, .17), [0, -r * .16, 0])), add(at(0, 0, .17), [0, -r * .16, 0]), glow, [1.5, 0, .1]);
  caps(B, at(-1.57, r * .9, .3), r * .7, 3, glow); for (let i = 0; i < 3; i++) strand(B, at(rr(.5, 2.6), r * 1.2, .35), rr(.7, 1.8), pick(C.moss), i ? null : glow, .2);
}
/** A trunk that fell long ago and lies half under water, with a garden on it. */
export function deadfall(B, p, l, r, turn, glow) {
  const d = [Math.cos(turn), 0, Math.sin(turn)], v = [-d[2], 0, d[0]], at = t => add(p, add(mul(d, l * (t - .5)), [0, lerp(-.5, r * .8, t) - .1, 0])), n = 8, k = 6, ring = i => round(n, a => add(at(i / k), add(mul(v, Math.cos(a) * r * lerp(1.05, .72, i / k) * rr(.94, 1.06)), [0, Math.sin(a) * r * lerp(1.05, .72, i / k), 0])));
  B.loft(Array.from({ length: k + 1 }, (_, i) => ring(i)), (q, m) => (m[1] > .45 ? pick(C.moss) : mix3(C.bark[2], C.bark[0], noise(q[0] * .5, q[2] * .5))), [C.bark[3], C.bark[3]]);
  for (let i = 0; i < 9; i++) { const t = rr(.2, .95), q = add(at(t), [0, r * lerp(1.0, .7, t), 0]), w = R(); if (w < .4) blades(B, q, rr(.8, 1.7), 7, pick(C.leaf), i % 2 ? glow : null); else if (w < .75) caps(B, q, rr(.5, 1.2), 4, glow); else strand(B, add(q, mul(v, r * .7)), rr(.8, 1.6), pick(C.moss), glow, .2); }
  for (const t of [.55, .8]) { const q = at(t), e = add(q, [rr(-1, 1), rr(2.4, 4), rr(-1, 1)]); B.tube([q, mix3(q, e, .6), add(e, mul(d, 1))], [r * .3, r * .2, .04], 4, C.bark[1], [0, 0]); }
}
/** An old road goes over the water here, or did. */
export function oldBridge(B, c, z, y0 = 8.2) {
  const stone = list(["#9b94b4", "#857ea2", "#aea7c4"]), W = 34, d = 2.3, top = x => y0 + 2.6 - (x / W) ** 2 * 5.2, piers = [-26, -11.5, 11.5, 26], under = x => { for (let i = 0; i < 3; i++) if (x > piers[i] + 1.6 && x < piers[i + 1] - 1.6) { const m = (piers[i] + piers[i + 1]) / 2, w = (piers[i + 1] - piers[i]) / 2 - 1.6, h = i === 1 ? y0 + .3 : y0 - 1.6; return h * Math.sqrt(Math.max(0, 1 - ((x - m) / w) ** 2)); } return -1.5; };
  B.jit = .10; const n = 46;
  for (let i = 0; i < n; i++) {
    const a = lerp(-W, W, i / n), b = lerp(-W, W, (i + 1) / n); if (i > 36 && i < 41) continue;      // a piece of it is gone
    const q = (x, y, s) => [c + x, y, z + s * d], col = () => pick(stone), ya = under(a), yb = under(b), ta = top(a), tb = top(b);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) B.quad(q(a, lerp(ya, ta, k / 3), s), q(b, lerp(yb, tb, k / 3), s), q(b, lerp(yb, tb, (k + 1) / 3), s), q(a, lerp(ya, ta, (k + 1) / 3), s), h2(i, k + s) < .16 ? pick(C.moss) : col());
    B.quad(q(a, ya, -1), q(b, yb, -1), q(b, yb, 1), q(a, ya, 1), stone[1]); B.quad(q(a, ta, -1), q(b, tb, -1), q(b, tb, 1), q(a, ta, 1), pick(C.moss));
    if (i % 5 && h2(i, 9) < .85) for (const s of [-1, 1]) B.box([c + (a + b) / 2, (ta + tb) / 2 + .45, z + s * (d - .2)], [b - a + .05, .95, .45], h2(i, s) < .3 ? pick(C.moss) : col());
  }
  B.jit = .05;
  for (let i = 0; i < 26; i++) { const x = rr(-W, W) * .95, s = R() < .7 ? 1 : -1, y = top(x) - rr(0, .6); if (under(x) > -1) strand(B, [c + x, y, z + s * (d + .06)], Math.min(rr(1.6, 5), y - 1), pick(C.moss), i % 2 ? C.cyan : null, .3); }
  for (const x of [-26, -11.5, 11.5, 26]) { isle(B, [c + x, 0, z + d + 1], 2.4, .5); blades(B, [c + x, .3, z + d + 1.8], 1.6, 8, C.leaf[1], C.cyan); if (Math.abs(x) < 20) lampPost(B, [c + x, top(x), z + d * .6], 2.2); }
}
/** A heron asleep on one leg. */
export function heron(B, p, turn) {
  const c = Math.cos(turn), s = Math.sin(turn), at = (x, y, w) => [p[0] + x * c + w * s, p[1] + y, p[2] - x * s + w * c], g = C.pale[0], d = C.slate[1];
  B.tube([at(0, -.8, 0), at(0, 1.5, 0)], .05, 4, C.dark, [0, 0]); B.tube([at(-.95, 1.7, 0), at(-.4, 1.75, 0), at(.25, 2.05, 0), at(.55, 2.35, 0)], [.08, .34, .38, .2], 6, (q, n) => (n[1] > .2 ? d : g), [1, 1]);
  B.tube([at(.5, 2.35, 0), at(.8, 2.75, 0), at(.62, 3.1, 0), at(.7, 3.4, 0)], [.16, .10, .09, .12], 5, g, [1, 1]); B.tube([at(.68, 3.4, 0), at(.95, 3.30, 0), at(1.25, 2.95, 0)], [.13, .08, .01], 4, C.amber, [1, 1]); B.tri(at(.6, 3.48, 0), at(.3, 3.40, .04), at(-.05, 3.18, 0), C.dark);
}
/** A leaf as wide as a jetty, with its rim turned up. */
export function greatPad(B, p, r) {
  const n = 15, a0 = R() * 6.28, ring = (q, y) => Array.from({ length: n }, (_, k) => { const a = a0 + (k + .5) / n * 6.0; return [p[0] + Math.cos(a) * r * q, p[1] + y, p[2] + Math.sin(a) * r * q]; }), a = ring(.5, .03), b = ring(.94, .05), c = ring(1, .05 + r * .10);
  for (let k = 0; k < n - 1; k++) { B.tri(p, a[k], a[k + 1], mix3(C.pad[0], C.pad[1], k % 2 * .8)); B.quad(a[k], a[k + 1], b[k + 1], b[k], mix3(C.pad[0], C.pad[1], k % 2 * .7 + .2)); B.quad(b[k], b[k + 1], c[k + 1], c[k], mix3(C.rose, C.pad[0], .55)); }
}
/** One petal of a great lotus, hinged at the origin, standing up and looking outward along +z. */
export function petal(B) { const P = (x, y, z) => [x, y, z], m = [1, 0, 0]; for (const s of [-1, 1]) { B.tri(P(0, 0, 0), P(s * .30, .55, .20), P(0, .60, .06), [1, 1, 1], m); B.tri(P(s * .30, .55, .20), P(0, 1.25, .04), P(0, .60, .06), [.86, .86, .9], m); } }
