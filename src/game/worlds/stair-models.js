// What stands on the Water Stair: limestone, gardens, old locks, and the falling water itself. Built from flat triangles.
import { R, add, clamp, hex, lerp, mix3, mul, norm, pick, rr, sub } from "../maths.js";
import * as M from "../models.js";

export const PAL = {
  chalk: ["#bfa980", "#b39a70", "#cbb58e", "#a99069"].map(hex), ochre: ["#b28058", "#a06f50", "#be9470"].map(hex), stone: ["#a99a8c", "#998b82", "#b9a893", "#8d817d"].map(hex), sand: hex("#cfab70"), straw: hex("#cdae55"), pool: hex("#4fc0b0"),
  grass: ["#4f8b2f", "#639a35", "#437c37", "#84993c"].map(hex), sage: ["#728a58", "#889a66"].map(hex), fern: ["#3c7d30", "#2f6e38", "#569436"].map(hex), cypress: ["#245f41", "#2e6e4a", "#1e523b"].map(hex), pine: ["#3c8a48", "#4c9a4a", "#2f7a48"].map(hex), olive: ["#8aa06c", "#9db07e", "#768e62"].map(hex), orange: ["#2f7d42", "#3f8f46", "#27703f"].map(hex),
  magenta: ["#d62f86", "#ea4f9c", "#b8246f"].map(hex), lilac: ["#9a7be0", "#b79bec", "#835fcf"].map(hex), blush: ["#ffb3b0", "#ff8f96", "#ffd2c6"].map(hex), poppy: ["#e2412c", "#f0573a", "#c9331f"].map(hex), white: hex("#fff4e2"), marble: ["#ecdcc0", "#e2cfae", "#f3e6cd"].map(hex), bronze: hex("#d08a2c"), iron: hex("#4a4650"), bark: hex("#7d5b45"), timber: ["#80583c", "#8f6848", "#6d4a33"].map(hex), fruit: hex("#ff8a1e"),
  roofs: ["#2f8d95", "#cf5a3c", "#d99a2e", "#7c5fae"].map(hex),
};
const leafy = (B, p, h, wind) => { B.ao = q => lerp(.5, 1, clamp((q[1] - p[1]) / (h * .75))); B.sway = q => wind * clamp((q[1] - p[1]) / h) ** 2; };
const plain = B => { B.ao = 1; B.sway = 0; };
/** A frame to build in: at(x, y, z) turned by turn round p. */
const frame = (p, turn) => { const c = Math.cos(turn), s = Math.sin(turn); return (x, y, z) => [p[0] + x * c + z * s, p[1] + y, p[2] - x * s + z * c]; };
const block = (B, at, x0, x1, y0, y1, z0, z1, col, caps = [0, 1], m) => B.loft([[at(x0, y0, z0), at(x1, y0, z0), at(x1, y0, z1), at(x0, y0, z1)], [at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y1, z1)]], col, caps, m);
const round = (at, y, r, n = 8, off = .5) => Array.from({ length: n }, (_, k) => { const a = (k + off) / n * 6.283; return at(Math.cos(a) * r, y, Math.sin(a) * r); });

// ---- what grows
export function cypress(B, p, h, far) {
  leafy(B, p, h, .3);
  const c = pick(PAL.cypress), n = far ? 5 : 7, a0 = R() * 6, ring = (y, r) => Array.from({ length: n }, (_, k) => { const a = a0 + k / n * 6.283 + y; return add(p, [Math.cos(a) * r * h * rr(.85, 1.15), y * h, Math.sin(a) * r * h * rr(.85, 1.15)]); });
  if (!far) B.tube([p, add(p, [0, h * .09, 0])], h * .02, 4, PAL.bark, [0, 0]);
  B.loft(far ? [ring(.05, .05), ring(.34, .095), ring(1, .006)] : [ring(.05, .045), ring(.2, .088), ring(.45, .098), ring(.74, .06), ring(1, .006)], () => mix3(c, pick(PAL.cypress), .4), [1, 0]);
  plain(B);
}
/** The stone pine: a bare leaning trunk and a flat umbrella of needles. */
export function umbrella(B, p, h, far) {
  leafy(B, p, h, .25);
  const lean = [rr(-.12, .12) * h, 0, rr(-.12, .12) * h], fork = add(p, [lean[0] * .7, h * .62, lean[2] * .7]), top = add(p, [lean[0], h * .84, lean[2]]), c = pick(PAL.pine);
  B.tube([p, add(p, [lean[0] * .2, h * .3, lean[2] * .2]), fork], [h * .034, h * .026, h * .022], far ? 3 : 5, PAL.bark, [0, 0]);
  const n = far ? 3 : 5;
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(), q = h * rr(.13, .2), e = add(top, [Math.cos(a) * q, rr(-.03, .03) * h, Math.sin(a) * q]); if (!far) B.tube([fork, e], [h * .016, h * .008], 3, PAL.bark, [0, 0]); B.ico(e, [h * rr(.17, .23), h * rr(.065, .09), h * rr(.17, .23)], far ? 0 : 1, .13, mix3(c, pick(PAL.pine), .4)); }
  B.ico(add(top, [0, h * .06, 0]), [h * .2, h * .08, h * .2], far ? 0 : 1, .12, mix3(c, PAL.grass[1], .25));
  plain(B);
}
export function olive(B, p, h, far) {
  leafy(B, p, h, .35);
  const c = pick(PAL.olive), n = far ? 2 : 4, fork = add(p, [rr(-.1, .1) * h, h * .32, rr(-.1, .1) * h]);
  B.tube([p, add(p, [rr(-.06, .06) * h, h * .16, 0]), fork], [h * .075, h * .05, h * .045], far ? 3 : 5, PAL.bark, [0, 0]);
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(), q = h * rr(.16, .27), e = add(p, [Math.cos(a) * q, h * rr(.55, .75), Math.sin(a) * q]); if (!far) B.tube([fork, e], [h * .03, h * .012], 3, PAL.bark, [0, 0]); B.ico(e, [h * rr(.2, .27), h * rr(.15, .21), h * rr(.2, .27)], far ? 0 : 1, .16, mix3(c, pick(PAL.olive), .4)); }
  plain(B);
}
export function orange(B, p, h, far) {
  M.round(B, p, h, { pal: PAL.orange, det: far ? 0 : 1, n: far ? 3 : 4, trunk: PAL.bark });
  for (let i = 0; i < (far ? 3 : 11); i++) { const a = R() * 6.283, y = rr(.5, .9), q = h * .27 * Math.sin(clamp((y - .38) / .62) * 3.0 + .15), r = h * (far ? .05 : .028); B.ico(add(p, [Math.cos(a) * q, h * y, Math.sin(a) * q]), r, 0, 0, PAL.fruit, [.15, .2, 0]); }
}
export function agave(B, p, r) {
  const c = pick(PAL.sage); for (let i = 0, n = 9; i < n; i++) { const a = i / n * 6.283 + rr(-.1, .1), u = [Math.cos(a), 0, Math.sin(a)], v = [-u[2], 0, u[0]], w = r * .13, m = add(p, add(mul(u, r * .45), [0, r * .42, 0])), tip = add(p, add(mul(u, r * rr(.85, 1.1)), [0, r * rr(.5, .95), 0])); B.tri(add(p, mul(v, w)), add(p, mul(v, -w)), m, c); B.tri(add(m, mul(v, w * 1.2)), add(m, mul(v, -w * 1.2)), tip, mix3(c, PAL.straw, .2)); B.tri(add(p, mul(v, w)), m, add(m, mul(v, w * 1.2)), c); B.tri(add(p, mul(v, -w)), add(m, mul(v, -w * 1.2)), m, c); }
}
export function fern(B, p, r) {
  leafy(B, p, r, .15);
  for (let i = 0, n = 7; i < n; i++) { const a = i / n * 6.283 + R() * .6, u = [Math.cos(a), 0, Math.sin(a)], v = mul([-u[2], 0, u[0]], r * .15), q = r * rr(.8, 1.1), m = add(p, add(mul(u, q * .5), [0, r * .6, 0])), e = add(p, add(mul(u, q), [0, r * .28, 0])), c = pick(PAL.fern); B.tri(p, add(m, v), sub(m, v), c); B.tri(add(m, v), sub(m, v), e, mix3(c, PAL.grass[1], .4)); }
  plain(B);
}
/** Plants that hang down from a to b, long strands of leaves with flowers at their ends. */
export function hanging(B, a, b, fall, flowers, thick = 1) {
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / .55 * thick)), top = Math.max(a[1], b[1]), d = norm(sub(b, a));
  B.sway = q => .28 * clamp((top - q[1]) / Math.max(1, fall));
  for (let i = 0; i < n; i++) {
    const p = add(mix3(a, b, (i + R()) / n), [rr(-.12, .12), 0, rr(-.12, .12)]), l = fall * rr(.35, 1), c = pick(PAL.fern), many = Math.max(2, Math.round(l / .42));
    for (let k = 0; k < many; k++) { const y = p[1] - (k + .5) / many * l, s = lerp(.26, .13, k / many) * rr(.8, 1.3), off = rr(-.1, .1), end = flowers && k > many * .45; B.tri([p[0] + off - d[0] * s, y + s, p[2] - d[2] * s], [p[0] + off + d[0] * s, y + s * .8, p[2] + d[2] * s], [p[0] + rr(-.1, .1) - d[2] * .14, y - s * 1.3, p[2] + d[0] * .14], end && R() < .8 ? pick(flowers) : mix3(c, pick(PAL.fern), .5)); }
  }
  plain(B);
}
/** A cushion of blossom that spills over whatever it stands on. */
export function cushion(B, p, r, pal, spill = [0, 0]) {
  leafy(B, add(p, [0, -r, 0]), r * 2, .06);
  for (let i = 0; i < 4; i++) { const t = i / 3, q = r * lerp(1, .5, t); B.ico(add(p, [spill[0] * t * r * 1.5 + rr(-.45, .45) * r, r * .25 - t * r * 1.5 * Math.hypot(...spill), spill[1] * t * r * 1.5 + rr(-.45, .45) * r]), [q * .75, q * .55, q * .75], 1, .16, () => (R() < .78 ? pick(pal) : pick(PAL.fern))); }
  plain(B);
}
export function flowers(B, p, r, pal, n = 16, put) {
  const c = pick(pal); for (let i = 0; i < n; i++) { const a = R() * 6.283, q = Math.sqrt(R()) * r, e = put ? put(p[0] + Math.cos(a) * q, p[2] + Math.sin(a) * q) : add(p, [Math.cos(a) * q, 0, Math.sin(a) * q]), h = rr(.18, .4), s = rr(.07, .13); if (!e) continue; B.tri(add(e, [-.03, 0, 0]), add(e, [.03, 0, 0]), add(e, [0, h, 0]), PAL.fern[0]); B.ico(add(e, [0, h, 0]), [s, s * .75, s], 0, .1, c); }
}

// ---- limestone
/** A shallow bowl of limestone with still blue water in it, one of many that step down to the river. dir: which way it bulges. */
export function basin(B, p, r, h, dir) {
  const n = 15, k1 = p[0], k2 = p[2], shape = Array.from({ length: n }, (_, k) => { const a = k / n * 6.283, f = 1 + .20 * Math.sin(a * 2 + k1) + .10 * Math.sin(a * 5 + k2); return [Math.cos(a) * f, Math.sin(a) * f * .85, a]; });
  const ring = (q, y, wave = 0) => shape.map(([u, v, a]) => { const x = u * Math.cos(dir) - v * Math.sin(dir), z = u * Math.sin(dir) + v * Math.cos(dir), w = q * (1 + wave * Math.sin(a * 7 + k1)); return add(p, [x * r * w, y, z * r * w]); }), crust = () => mix3(pick(PAL.chalk), pick(R() < .22 ? PAL.ochre : PAL.chalk), .6);
  B.jit = .08; B.ao = q => lerp(.62, 1, clamp((q[1] - p[1] + h) / h));
  B.loft([ring(.70, -h * 1.6, .1), ring(.92, -h * .55, .08), ring(1.0, -.14, .03), ring(1.04, .05)], crust, [0, 0]); B.ao = 1; B.loft([ring(1.04, .05), ring(.93, .07), ring(.88, -.09)], () => mix3(PAL.chalk[2], PAL.white, .5), [0, 0]);
  B.jit = .04; B.fan(ring(.90, -.05), add(p, [0, -.05, 0]), () => mix3(PAL.pool, hex("#2fa7a6"), R() * .8), [.10, .8, .1]);
}
/** Steps cut beside a fall, so that whoever hauled a boat up here could walk. from, to: places on the shore. */
export function steps(B, from, to, wide, n) {
  const d = norm([to[0] - from[0], 0, to[2] - from[2]]), side = [d[2], 0, -d[0]];
  for (let i = 0; i < n; i++) { const a = mix3(from, to, i / n), b = mix3(from, to, (i + 1.08) / n), y = a[1], w = wide * rr(.92, 1.06), low = to[1] - .8, c = pick(PAL.marble), q = (p, k, h) => [p[0] + side[0] * k, h, p[2] + side[2] * k]; if (R() < .05) continue; B.loft([[q(a, -w, low), q(a, w, low), q(b, w, low), q(b, -w, low)], [q(a, -w, y), q(a, w, y), q(b, w, y), q(b, -w, y)]], () => mix3(c, pick(PAL.stone), .35), [0, c]); }
}

// ---- what people built, long ago
/** A post on the tow-path. Ropes have sawn into it for centuries: deep round grooves, polished pale. old: some of the last rope still hangs on it. */
export function post(B, p, grooves = 2, old) {
  const n = 9, h = .9 + grooves * .5, at = frame(p, .2), rings = [round(at, -.4, .56, n), round(at, .5, .52, n)];
  for (let k = 0; k < grooves; k++) { const y = .56 + k * .5, tilt = (r, yy) => Array.from({ length: n }, (_, m) => { const a = (m + .5) / n * 6.283; return at(Math.cos(a) * r, yy + Math.cos(a) * .10, Math.sin(a) * r); }); rings.push(tilt(.53, y), tilt(.33, y + .12), tilt(.36, y + .22), tilt(.52, y + .32)); }
  rings.push(round(at, h - .1, .53, n), round(at, h + .12, .6, n), round(at, h + .3, .36, n)); B.loft(rings, q => (Math.hypot(q[0] - p[0], q[2] - p[2]) < .43 ? pick(PAL.marble) : mix3(pick(PAL.stone), PAL.bark, .8)), [0, 1]);
  if (old) { const c = hex("#c9a468"); for (let k = 0; k < 3; k++) { const y = 1.12 + k * .15; B.tube(Array.from({ length: 10 }, (_, m) => { const a = m / 9 * 6.283; return at(Math.cos(a) * .47, y + Math.cos(a) * .1 + m * .012, Math.sin(a) * .47); }), .085, 5, c, [1, 1]); } B.tube([at(.1, 1.1, .5), at(.2, .6, .7), at(.5, .1, 1.0), at(1.4, .06, 1.5), at(2.3, .05, 1.2)], .085, 5, c, [1, 1]); }
}
/** A long narrow rowing boat, very like yours, put up on trestles to dry, keel to the sky. Nobody came back for it. */
export function oldBoat(B, p, turn) {
  const at = frame(p, turn), n = 14, L = 5.0, hull = ["#7fb0b4", "#8cbcbc", "#719fa8"].map(hex), sec = t => { const u = 2 * t - 1, z = u * L, w = .72 * Math.sqrt(Math.max(.01, 1 - Math.abs(u) ** 2.6)), k = .62 * (1 - .35 * u * u); return [at(-w, 1.35, z), at(-w * .94, 1.35 + k * .45, z), at(-w * .5, 1.35 + k, z), at(w * .5, 1.35 + k, z), at(w * .94, 1.35 + k * .45, z), at(w, 1.35, z)]; };
  for (let i = 0; i < n; i++) { const a = sec(i / n), b = sec((i + 1) / n); for (let k = 0; k < 5; k++) B.quad(a[k], a[k + 1], b[k + 1], b[k], () => (k === 0 || k === 4 ? hex("#c2573f") : R() < .16 ? PAL.timber[1] : pick(hull))); B.quad(a[0], a[5], b[5], b[0], PAL.timber[2]); }
  for (const z of [-2.5, 2.3]) for (const s of [-1, 1]) { B.tube([at(s * 1.0, -.2, z + .5), at(s * .35, 1.4, z)], .09, 4, PAL.timber[2], [0, 1]); B.tube([at(s * 1.0, -.2, z - .5), at(s * .35, 1.4, z)], .09, 4, PAL.timber[2], [0, 1]); B.tube([at(-.95, 1.28, z), at(.95, 1.28, z)], .09, 4, PAL.timber[1], [1, 1]); }
  cushion(B, at(.2, 1.7, 3.0), .8, PAL.lilac, [.6, 0]); hanging(B, at(-.75, 1.5, 1.4), at(-.75, 1.5, 3.8), 1.4, PAL.lilac, 1.6); hanging(B, at(.75, 1.5, 1.4), at(.75, 1.5, 3.8), 1.4, PAL.lilac, 1.6); for (const z of [-3.6, -1, 1.2]) grass(B, at(1.1, 0, z)); fern(B, at(-1.3, 0, -1), 1.1);
}
const grass = (B, p) => M.grass(B, p, .9, 9);
export function urn(B, p, k = 1, plant) {
  const at = frame(p, 0); B.loft([round(at, 0, .22 * k), round(at, .1 * k, .13 * k), round(at, .45 * k, .34 * k), round(at, .75 * k, .3 * k), round(at, .85 * k, .4 * k)], () => pick(PAL.marble), [0, 1]); if (plant) cushion(B, add(p, [0, 1.0 * k, 0]), .55 * k, plant);
}
export function column(B, p, h, broken) {
  const at = frame(p, 0); block(B, at, -.62, .62, -.6, .25, -.62, .62, pick(PAL.marble)); B.loft([round(at, .25, .46, 9), round(at, h * .5, .43, 9), round(at, h, .37, 9)], () => pick(PAL.marble), [0, 1]);
  if (broken) { const q = add(p, [rr(.8, 1.6), .1, rr(-1, 1)]); B.tube([q, add(q, [1.5, .12, .6])], .4, 9, () => pick(PAL.marble), [1, 1]); } else block(B, at, -.6, .6, h, h + .35, -.6, .6, pick(PAL.marble), [1, 1]);
}
/** What is left of a hall that looked out over the pools: a row of columns, some whole, some not. places: where they stand. */
export function colonnade(B, places, h, key) {
  const whole = places.map((_, i) => ((i * 7 + key) % 5) > 1); places.forEach((p, i) => column(B, p, whole[i] ? h : h * rr(.25, .6), !whole[i]));
  for (let i = 1; i < places.length; i++) if (whole[i] && whole[i - 1]) { const a = add(places[i - 1], [0, h + .35, 0]), b = add(places[i], [0, h + .35, 0]), y = Math.max(a[1], b[1]), q = (p, x, dy) => [p[0] + x, y + dy, p[2]]; B.loft([[q(a, -.55, 0), q(a, .55, 0), q(b, .55, 0), q(b, -.55, 0)], [q(a, -.62, .75), q(a, .62, .75), q(b, .62, .75), q(b, -.62, .75)]], () => pick(PAL.marble), [1, 1]); if (R() < .6) hanging(B, q(a, .6, .7), q(b, .6, .7), 1.8, PAL.magenta, .9); }
}
/** One length of balustrade between two points. */
export function balustrade(B, a, b) {
  const d = sub(b, a), l = Math.hypot(d[0], d[2]), n = Math.max(2, Math.round(l / .8)), turn = Math.atan2(d[0], d[2]);
  for (let i = 0; i <= n; i++) { const p = mix3(a, b, i / n); B.loft([round(frame(p, turn), 0, .15, 5), round(frame(p, turn), .32, .09, 5), round(frame(p, turn), .7, .13, 5)], pick(PAL.marble), [0, 0]); }
  const mid = mix3(a, b, .5); for (const [y, w, h] of [[.02, .5, .16], [.8, .42, .18]]) { const side = [Math.cos(turn) * w / 2, 0, -Math.sin(turn) * w / 2], q = (p, k, yy) => [p[0] + side[0] * k, p[1] + yy, p[2] + side[2] * k]; B.loft([[q(a, -1, y - h / 2), q(a, 1, y - h / 2), q(b, 1, y - h / 2), q(b, -1, y - h / 2)], [q(a, -1, y + h / 2), q(a, 1, y + h / 2), q(b, 1, y + h / 2), q(b, -1, y + h / 2)]], pick(PAL.marble), [1, 1]); }
}
/** A white bridge with blossom hanging from it, high enough to row under. */
export function garland(B, x0, x1, y0, y1, z, pal) {
  const n = 18, mid = Math.max(y0, y1), P = t => [lerp(x0, x1, t), lerp(y0, y1, t) + (mid + 7.2 - lerp(y0, y1, t)) * Math.sin(Math.PI * clamp(t * 1.12 - .06)) ** .62, z], under = t => { const p = P(t), k = Math.abs(t - .5) * 2; return [p[0], k > .80 ? Math.min(y0, y1) - 1.2 : p[1] - lerp(.75, 2.6, k ** 3), z]; };
  const long = (i, a) => { const l = 2.4 + 1.6 * Math.sin(i * 1.3), t = (i + .5) / n; return t > .47 && t < .90 ? Math.max(1.1, Math.min(l, a[1] - mid - 4.8)) : l; };      // to the right of the middle the viewer passes: there it hangs less low
  for (let i = 0; i < n; i++) {
    const a = P(i / n), b = P((i + 1) / n), c = under(i / n), d = under((i + 1) / n), o = [0, 0, 1.6], m = () => pick(PAL.marble);
    B.quad(sub(a, o), add(a, o), add(b, o), sub(b, o), m); B.quad(sub(c, o), add(c, o), add(d, o), sub(d, o), () => pick(PAL.stone)); for (const s of [-1, 1]) B.quad(add(a, mul(o, s)), add(b, mul(o, s)), add(d, mul(o, s)), add(c, mul(o, s)), m);
    for (const s of [-1, 1]) { balustrade(B, add(a, [0, 0, s * 1.45]), add(b, [0, 0, s * 1.45])); if (i > 1 && i < n - 2) hanging(B, add(mix3(a, c, .1), [0, 0, s * 1.75]), add(mix3(b, d, .1), [0, 0, s * 1.75]), long(i, a), pal, 1.3); }
    if (i % 3 === 1) cushion(B, add(a, [0, .3, 1.5]), .8, pal, [0, .5]);
  }
}
/** A round open temple, for an island. */
export function temple(B, p, r) {
  const at = frame(p, .3), n = 8; for (const [y, q] of [[-.8, 1.25], [.25, 1.12]]) B.loft([round(at, y, r * q, 12), round(at, y + .3, r * q, 12)], () => pick(PAL.marble), [0, 1]); B.loft([round(at, -1.4, r * 1.3, 12), round(at, -.5, r * 1.25, 12)], () => pick(PAL.stone), [0, 0]);
  for (let k = 0; k < n; k++) { const a = k / n * 6.283; if (k === 3) { column(B, at(Math.cos(a) * r, .5, Math.sin(a) * r), 1.4, false); continue; } B.loft([round(frame(at(Math.cos(a) * r, 0, Math.sin(a) * r), 0), .5, .3, 7), round(frame(at(Math.cos(a) * r, 0, Math.sin(a) * r), 0), 4.6, .24, 7)], pick(PAL.marble), [0, 0]); }
  B.loft([round(at, 4.6, r * 1.14, 12), round(at, 5.2, r * 1.18, 12)], () => pick(PAL.marble), [1, 0]); B.loft([round(at, 5.2, r * 1.1, 12), round(at, 6.5, r * .82, 12), round(at, 7.4, r * .4, 12), round(at, 7.7, .1, 12)], PAL.roofs[0], [0, 0]); B.ico(at(0, 8, 0), .3, 1, 0, PAL.bronze, [.8, .5, 0]);
}
/** Masonry along the water of the old locks: from a to b on the bank, up to height top, reaching back by deep. */
export function quay(B, a, b, low, top, out, deep) { const q = (p, k, y) => [p[0] + out[0] * k, y, p[2] + out[1] * k], c = pick(PAL.stone); B.jit = .08; B.loft([[q(a, 0, low), q(b, 0, low), q(b, deep, low), q(a, deep, low)], [q(a, 0, (low + top) / 2), q(b, 0, (low + top) / 2), q(b, deep, (low + top) / 2), q(a, deep, (low + top) / 2)], [q(a, .1, top), q(b, .1, top), q(b, deep, top), q(a, deep, top)]], () => mix3(c, pick(PAL.stone), .5), [0, mix3(c, PAL.sand, .35)]); B.jit = .05; }
/** What is left of a pair of lock gates: one leaf hangs open, the other has lost its planks. Both far enough open for the oars, and for the viewer. */
export function oldGate(B, p, side, whole) {
  const at = frame(p, side > 0 ? 2.02 : 1.08), W = 5.4; for (const y of [.5, 2.1, 3.7]) block(B, at, 0, W, y, y + .3, -.16, .16, pick(PAL.timber), [1, 1]); block(B, at, -.2, .25, -2, 4.4, -.22, .22, PAL.timber[2]); block(B, at, W - .3, W, -1.5, 4.1, -.18, .18, PAL.timber[2]);
  for (let i = 0; i < 8; i++) if (whole || R() < .45) block(B, at, .35 + i * .6, .88 + i * .6, rr(-1.2, .3), rr(3.2, 4), .16, .26, pick(PAL.timber), [1, 1]); block(B, at, -3.2, W - .6, 4.3, 4.7, -.22, .22, PAL.timber[1], [1, 1]);
}
/** Tall arches that once carried water along the hillside. Broken where they are broken. */
export function aqueduct(B, p, turn, spans, h, gone) {
  const at = frame(p, turn), W = 7; B.jit = .07;
  for (let i = 0; i <= spans; i++) block(B, at, i * W - 1, i * W + 1, -14, h, -1.1, 1.1, () => pick(PAL.stone), [0, 1]);
  for (let i = 0; i < spans; i++) { if (gone.includes(i)) continue; const n = 8, r = W / 2 - 1, arc = Array.from({ length: n + 1 }, (_, k) => { const a = Math.PI * (1 - k / n); return [i * W + W / 2 + Math.cos(a) * r, h + Math.sin(a) * r]; }); for (let k = 0; k < n; k++) { const [x0, y0] = arc[k], [x1, y1] = arc[k + 1]; for (const z of [-1, 1]) B.quad(at(x0, y0, z), at(x1, y1, z), at(x1, h + r + 1.2, z), at(x0, h + r + 1.2, z), pick(PAL.stone)); B.quad(at(x0, y0, -1), at(x0, y0, 1), at(x1, y1, 1), at(x1, y1, -1), pick(PAL.stone)); } for (const e of [-1, W / 2 + r]) block(B, at, i * W + (e < 0 ? 0 : e), i * W + (e < 0 ? 1 : W), h, h + r + 1.2, -1, 1, () => pick(PAL.stone)); block(B, at, i * W - .2, i * W + W + .2, h + r + 1.2, h + r + 2, -1.3, 1.3, () => pick(PAL.marble), [1, 1]); }
  B.jit = .05;
}
/** The roof of rock that hangs over the water, and from its outer edge a waterfall. One length of it, between two cross-sections. */
export function overhang(B, a, b, first, last) {
  const cut = o => { const { c, half: h, wall: s, y, z, k } = o, P = (u, v) => [c - s * u * h, y + v * k + (k < 1 ? (1 - k) * 4 : 0), z]; return [P(-1.12, -1.5), P(-1.06, 3), P(-.92, 6.6), P(-.4, 8.6), P(.3, 9.1), P(.74, 8.9), P(.93, 8.6), P(1.05, 9.8), P(.85, 12), P(.2, 14.5), P(-.7, 17), P(-1.7, 18)].map((p, i) => add(p, i && i !== 6 ? [Math.sin(z * .7 + i * 2) * .45, Math.sin(z * .5 + i * 3) * .5, 0] : [0, 0, 0])); };
  B.jit = .09; B.loft([cut(a), cut(b)], (q, n) => (q[1] > a.y + 10.6 && Math.abs(n[1]) > .5 ? pick(PAL.fern) : mix3(pick(PAL.ochre), pick(PAL.chalk), .45)), [first, last]); B.jit = .05;
}
export function boulders(B, p, r) { for (let i = 0; i < 4; i++) M.rock(B, add(p, [rr(-1.4, 1.4) * r, rr(-.1, .2) * r, rr(-1.4, 1.4) * r]), r * rr(.4, 1), { pal: PAL.chalk, moss: R() < .4 }); }

/** A bridge the river made itself: a bow of rock from one wall of the gorge to the other. */
export function rockArch(B, a, b, high, z) {
  const n = 11, path = Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [lerp(a[0], b[0], t) + rr(-.4, .4), lerp(a[1], b[1], t) + (high - lerp(a[1], b[1], t)) * Math.sin(Math.PI * t) ** .7 + rr(-.3, .3), z + rr(-.5, .5)]; });
  B.jit = .09; B.tube(path, path.map((_, i) => lerp(3.6, 1.9, Math.sin(Math.PI * i / (n - 1))) * rr(.9, 1.12)), 8, (q, m) => (m[1] > .62 ? pick(PAL.fern) : mix3(pick(PAL.ochre), pick(PAL.chalk), .4)), [1, 1]); B.jit = .05;
  for (let i = 2; i < n - 2; i++) hanging(B, add(path[i], [0, -.9, -1.2]), add(path[i + 1], [0, -.9, -1.2]), rr(2, 4.5), null, .8);
}
/** Four broken walls where the lock-keeper lived, and the tree that lives there now. */
export function ruin(B, p, turn) {
  const at = frame(p, turn), h = [2.6, 1.2, 3.4, 2.0], st = () => pick(PAL.stone); B.jit = .08;
  block(B, at, -3, 3, -1.5, h[0], -2.6, -2.1, st); block(B, at, -3, -2.5, -1.5, h[2], -2.6, 2.6, st); block(B, at, 2.5, 3, -1.5, h[1], -2.6, 2.6, st); block(B, at, -3, -.8, -1.5, h[2], 2.1, 2.6, st); block(B, at, .8, 3, -1.5, h[3], 2.1, 2.6, st); block(B, at, -1.1, 1.1, 2.7, 3.1, 2.0, 2.7, PAL.timber[0], [1, 1]);
  B.jit = .05; hanging(B, at(-2.9, h[2] + .1, 2.7), at(-.9, h[2] + .1, 2.7), 2.6, PAL.lilac, 1.4); orange(B, at(.4, 0, -.2), 5, false);
}

/** The bell gate that stands on the lip at every thousandth metre. half: from the middle to the inner face. The bell itself swings, so it is drawn apart. */
export function gate(B, i, half) {
  const at = (x, y, z) => [x, y, z], st = () => pick(PAL.marble), dark = () => mix3(pick(PAL.stone), PAL.marble[1], .4), h = 15.5, r = half, W = 4.6, roof = PAL.roofs[i % 4], n = 16;
  B.jit = .06;
  for (const s of [-1, 1]) {
    const x0 = s * r, x1 = s * (r + W), a = Math.min(x0, x1), b = Math.max(x0, x1);
    block(B, at, a - .5, b + .5, -16, 1.6, -3.2, 3.2, dark); block(B, at, a, b, 1.6, h, -2.6, 2.6, st); block(B, at, a - .35, b + .35, h, h + .8, -3, 3, st, [1, 1]);
    // a buttress that steps down, and a niche with something growing in it
    block(B, at, s > 0 ? b : a - 2.4, s > 0 ? b + 2.4 : a, -16, 8.5, -1.6, 1.6, dark); hanging(B, [a, h - .2, 2.75], [b, h - .2, 2.75], 5.5, i % 2 ? PAL.magenta : PAL.lilac, 1.2); hanging(B, [a, h - .2, -2.75], [b, h - .2, -2.75], 4.5, i % 2 ? PAL.magenta : PAL.lilac, 1.2);
  }
  const arc = Array.from({ length: n + 1 }, (_, k) => { const a = Math.PI * (1 - k / n); return [Math.cos(a) * r, h + .8 + Math.sin(a) * r * .92]; }), top = h + .8 + r * .92 + 2.0, over = x => top - Math.max(0, Math.abs(x) - r * .55) * .62;
  for (let k = 0; k < n; k++) { const [a0, b0] = arc[k], [a1, b1] = arc[k + 1], c = k % 2 ? PAL.marble[2] : PAL.marble[1]; for (const z of [-2.2, 2.2]) B.quad(at(a0, b0, z), at(a1, b1, z), at(a1 * 1.0, over(a1), z), at(a0, over(a0), z), c); B.quad(at(a0, b0, -2.2), at(a0, b0, 2.2), at(a1, b1, 2.2), at(a1, b1, -2.2), dark()); B.quad(at(a0, over(a0), -2.6), at(a0, over(a0), 2.6), at(a1, over(a1), 2.6), at(a1, over(a1), -2.6), st()); }
  for (const s of [-1, 1]) { block(B, at, s > 0 ? r : -r - W, s > 0 ? r + W : -r, h + .8, over(r) + .1, -2.2, 2.2, st); B.loft([round((x, y, z) => at(x + s * (r + W / 2), y, z), over(r) + .1, 2.3, 4), round((x, y, z) => at(x + s * (r + W / 2), y, z), over(r) + 5.2, .1, 4)], roof, [1, 0]); }
  // the little house for the bell, open to all sides
  const y = top; block(B, at, -4.4, 4.4, y - 1.4, y + .5, -2.6, 2.6, st, [1, 1]); for (const x of [-3.4, 3.4]) for (const z of [-1.7, 1.7]) block(B, at, x - .6, x + .6, y + .5, y + 9.5, z - .6, z + .6, st); block(B, at, -4.4, 4.4, y + 9.5, y + 10.6, -2.8, 2.8, st, [1, 1]);
  B.loft([[at(-5, y + 10.6, -3.4), at(5, y + 10.6, -3.4), at(5, y + 10.6, 3.4), at(-5, y + 10.6, 3.4)], [at(-2.2, y + 14, -1.2), at(2.2, y + 14, -1.2), at(2.2, y + 14, 1.2), at(-2.2, y + 14, 1.2)], [at(-.1, y + 19.5, -.1), at(.1, y + 19.5, -.1), at(.1, y + 19.5, .1), at(-.1, y + 19.5, .1)]], roof, [dark(), 0]); B.ico(at(0, y + 19.8, 0), .55, 1, 0, PAL.bronze, [1.6, .5, .5]);
  B.jit = .05; return y + 9.2;
}
/** The bell, hanging from the origin. */
export function bell(B) {
  const at = (x, y, z) => [x, y, z], c = [hex("#d9942f"), hex("#e8a83c"), hex("#c07c22")]; B.loft([round(at, -.3, .35, 12), round(at, -.8, 1.15, 12), round(at, -2.6, 1.5, 12), round(at, -4.0, 1.95, 12), round(at, -4.7, 2.6, 12), round(at, -5.1, 2.65, 12)], () => pick(c), [1, PAL.iron], [.5, .75, .5]); B.ico([0, -5.3, 0], .55, 1, 0, PAL.iron); block(B, at, -3.4, 3.4, -.35, .15, -.3, .3, PAL.timber[2], [1, 1]);
}
/** A waterwheel round the origin, its axle along x. */
export function wheel(B, r) {
  const n = 14; for (const x of [-1, 1]) for (let k = 0; k < n; k++) { const a = k / n * 6.283, b = (k + 1) / n * 6.283, P = (q, v) => [x, Math.sin(v) * q, Math.cos(v) * q]; B.tube([P(r, a), P(r, b)], .16, 4, pick(PAL.timber), [0, 0]); if (k % 2 === 0) B.tube([P(.3, a), P(r, a)], .13, 4, pick(PAL.timber), [0, 0]); }
  for (let k = 0; k < n; k++) { const a = k / n * 6.283, c = Math.cos(a), s = Math.sin(a), P = (x, q, t) => [x, s * q + c * t, c * q - s * t]; B.loft([[P(-1, r * .8, 0), P(1, r * .8, 0), P(1, r * .8, .14), P(-1, r * .8, .14)], [P(-1, r * 1.12, .2), P(1, r * 1.12, .2), P(1, r * 1.12, .34), P(-1, r * 1.12, .34)]], pick(PAL.timber), [1, 1]); } B.tube([[-1.9, 0, 0], [1.9, 0, 0]], .32, 7, PAL.iron, [1, 1]);
}

// ---- who lives here
export function goat(B, coat = 0) {
  const c = [hex("#f3e6d2"), hex("#c9a07a"), hex("#6f5748")][coat], d = hex("#5d4a40"), q = (x0, x1, y0, y1, z0, z1, col) => block(B, (x, y, z) => [x, y, z], x0, x1, y0, y1, z0, z1, col, [1, 1]);
  B.ico([0, .95, 0], [.36, .38, .72], 1, .08, c); for (const x of [-.2, .2]) for (const z of [-.45, .45]) q(x - .07, x + .07, 0, .75, z - .07, z + .07, d); B.tube([[0, 1.1, -.55], [0, 1.55, -.85]], [.2, .15], 5, c, [0, 0]); B.ico([0, 1.68, -1.0], [.16, .17, .3], 1, .05, c); B.tri([-.05, 1.55, -1.22], [.05, 1.55, -1.22], [0, 1.2, -1.15], PAL.white);
  for (const s of [-1, 1]) { B.tube([[s * .08, 1.8, -.9], [s * .16, 2.1, -.75], [s * .24, 2.2, -.45]], [.06, .045, .015], 4, PAL.iron, [0, 0]); B.tri([s * .12, 1.75, -.88], [s * .34, 1.68, -.85], [s * .15, 1.65, -.84], c); } B.tri([-.06, 1.15, .66], [.06, 1.15, .66], [0, 1.35, .86], c);
}
export function salmon(B) {
  const s = [hex("#ee6a4e"), hex("#ffd2bd"), hex("#d8432f")], ring = (z, r, k) => [[0, r * k, z], [r * .55, 0, z], [0, -r * k, z], [-r * .55, 0, z]]; B.loft([ring(-.62, .05, 1), ring(-.3, .2, 1), ring(.1, .22, 1), ring(.5, .07, 1)], q => (q[1] > .06 ? s[2] : q[1] < -.06 ? s[1] : s[0]), [hex("#4f8a5a"), 1], [.12, .6, .2]); B.tri([0, 0, .45], [0, .24, .78], [0, .02, .62], s[2]); B.tri([0, 0, .45], [0, -.24, .78], [0, -.02, .62], s[2]); B.tri([0, .18, -.05], [0, .36, .12], [0, .16, .2], s[2]);
}
/** A swift: a dark sickle that glides. */
export function swift(B) { const c = hex("#3a3f55"), d = hex("#565c78"); for (const s of [-1, 1]) { B.tri([0, 0, -.12], [s * .42, .08, -.10], [s * .06, 0, .12], c); B.tri([s * .42, .08, -.10], [s * .95, .02, .22], [s * .25, .04, .06], d); } B.tube([[0, 0, -.28], [0, .01, 0], [0, 0, .3]], [.03, .08, .02], 4, c, [1, 1]); B.tri([0, 0, .25], [.09, 0, .46], [-.09, 0, .46], d); }
export function egret(B) { const w = PAL.white; for (const s of [-1, 1]) { B.tri([0, .02, -.3], [s * .9, .25, -.2], [s * .12, .02, .35], w, [.2, 0, 0]); B.tri([s * .9, .25, -.2], [s * 1.7, .12, .15], [s * .5, .12, .18], w, [.2, 0, 0]); } B.tube([[0, .1, -.95], [0, .02, -.5], [0, 0, 0], [0, 0, .5]], [.03, .06, .15, .04], 5, w, [1, 1], [.15, 0, 0]); B.tri([-.03, .1, -.95], [.03, .1, -.95], [0, .06, -1.25], PAL.fruit); B.tube([[0, 0, .4], [0, -.02, 1.0]], .02, 3, PAL.iron, [0, 0]); }

// ---- falling water: strips with their own measure of how far the water has come, so that the light can run down them
/** Collects triangles of falling water. Each corner: place, then u (across) and v (along the flow) in units; kind 0 curtain, 1 lines on smooth water, 2 foam on the pool, 3 thin veil. */
export class Water {
  constructor() { this.P = []; this.D = []; }
  tri(a, b, c, kind, whole = 1) { const r = Math.random(); for (const p of [a, b, c]) { this.P.push(p[0], p[1], p[2]); this.D.push(p[3], p[4], kind + r * .99, p[5] ?? whole); } }      // p[5]: above 1 at the edge of a patch of foam, where it frays
  quad(a, b, c, d, kind, whole) { if (Math.random() < .5) { this.tri(a, b, c, kind, whole); this.tri(a, c, d, kind, whole); } else { this.tri(a, b, d, kind, whole); this.tri(b, c, d, kind, whole); } }
  /** rows of places, each row the same length: a sheet of water running from the first row to the last */
  sheet(rows, kind, whole = 1) { for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < rows[j].length - 1; i++) this.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i], kind, whole); }
  pack() { return { position: new Float32Array(this.P), flow: new Float32Array(this.D) }; }
}
/** One fall of the stair, round its lip at the origin (z runs back up). w is the world. */
export function mainFall(W, w, f, tongue) {
  const jit = k => (Math.random() - .5) * k, half = f.half + .7, y = s => w.waterY(f.s + s) - f.top, n = 7;
  // to both sides of the tongue it falls straight
  for (const side of [-1, 1]) {
    const from = tongue + .1, cols = Math.max(2, Math.round((half - from) / .8)), off = Array.from({ length: cols + 1 }, () => [jit(.3), jit(.35)]), rows = [];
    for (const [z, h] of [[2.8, .06], [.9, .08]]) rows.push(off.map((o, i) => { const u = lerp(from, half, i / cols); return [f.x + side * u, h, z, u * side, -z]; }));
    for (let j = 0; j <= n; j++) { const t = j / n; rows.push(off.map((o, i) => { const u = lerp(from, half, i / cols); return [f.x + side * (u + jit(.12)), .06 - (f.drop + .25) * t * t, -(.15 + (1.35 + o[0]) * t + jit(.12)), u * side, f.drop * t * t + t * 1.5]; })); }
    W.sheet(rows, 0);
    // the flanks of the tongue
    const flank = []; for (let s = -.4; s <= f.run + .4; s += 1.1) { const top = y(s), fall = f.drop + top; flank.push([0, .35, .7, 1].map(t => [f.x + side * (tongue - .5 + t * (1.5 + .10 * fall) + jit(.1)), Math.max(-f.drop + .06, top + .1 - fall * t * t), -s + jit(.2), s * side, fall * t * t + t])); }
    if (flank.length > 1) W.sheet(flank, 0);
    // foam where it lands
    const foam = []; for (let k = 0; k <= 5; k++) foam.push(Array.from({ length: cols + 2 }, (_, i) => { const u = lerp(from + 1.2, half + 3.5, i / (cols + 1)); return [f.x + side * (u + jit(.4)), -f.drop + .13, -(1.0 + k * 1.9 + jit(.6)), u * side, k * 1.9, 1 + (i === 0 || i > cols ? 1 : i === cols ? .35 : 0)]; }));
    W.sheet(foam, 2);
  }
  const foot = []; for (let k = 0; k <= 6; k++) foot.push(Array.from({ length: 9 }, (_, i) => { const u = lerp(-1, 1, i / 8) * (tongue + .5 + k * .9); return [f.x + u + jit(.4), -f.drop + .14, -(f.run - 2.5 + k * 2.2 + jit(.6)), u, k * 2.0, 1 + (i % 8 ? k ? 0 : .6 : 1)]; }));
  W.sheet(foot, 2);
  // lines on the water that is being drawn toward the edge, and down the tongue
  const lines = []; for (let s = -34; s <= f.run + 3; s += s < -4 ? 3 : 1.5) { const h = s < -1 ? lerp(w.halfWidth(f.s + s) - .6, tongue - .2, clamp((s + 6) / 5)) : tongue - .2; lines.push(Array.from({ length: 9 }, (_, i) => { const u = lerp(-1, 1, i / 8) * h; return [w.centre(f.s + s) + u, y(s) + .12, -s, u, s]; })); }
  W.sheet(lines, 1);
}

/** The ring of water that a landing boat throws up: one unit wide and high, open at the top. */
export function crown(W) {
  const n = 30, ring = (y, r, out) => Array.from({ length: n + 1 }, (_, i) => { const a = (i % n) / n * 6.283, tip = out ? .35 + .65 * h01(i % n) : 1; return [Math.cos(a) * r * (out ? .9 + .1 * tip : 1), y * tip, Math.sin(a) * r * (out ? .9 + .1 * tip : 1), a * 4, (1 - y) * 4]; });
  W.sheet([ring(1, 1.2, true), ring(.32, 1.0), ring(0, .92)], 3);
}
const h01 = i => (Math.sin(i * 91.7) * 43758.5 % 1 + 1) % 1;

/** A stream that finds its own way down the side of the valley into the river. from: how far up it is first seen. Returns where it lands. */
export function sideFall(W, w, o, from) {
  const { s, side, wide } = o, half = w.halfWidth(s), c = w.centre(s), ground = d => w.land(c + side * (half + d), s), path = [], jit = k => (Math.random() - .5) * k;
  let d = from, y = ground(d) + .2, v = 0; path.push([d, y, 0]);
  for (let i = 0; i < 160 && d > -.8; i++) { const h = d > 0 ? ground(d - .35) + .2 : w.waterY(s) + .05, was = [d, y]; if (h < y - .9) { y -= Math.min(1.5, y - h); d -= .13; } else { y = Math.min(y, h); d -= .45; } v += Math.hypot(d - was[0], y - was[1]); path.push([d, Math.max(y, w.waterY(s) + .04), v]); }
  const n = 4, off = Array.from({ length: n + 1 }, () => [jit(.35), jit(.4)]);
  W.sheet(path.map(([q, h, u], k) => off.map((e, i) => { const x = lerp(-1, 1, i / n) * wide * (.35 + .65 * Math.min(1, k / 12)) * .5; return [c + side * (half + q + e[0]), h + (i === 0 || i === n ? -.14 : .04), -(x + e[1] * .5), x, u]; })), 0);
  const foam = []; for (let k = 0; k <= 3; k++) foam.push(Array.from({ length: 6 }, (_, i) => { const a = lerp(-1.35, 1.35, i / 5), r = .5 + k * 1.15 + jit(.3); return [c + side * (half - .6 - Math.cos(a) * r), w.waterY(s) + .12, -(Math.sin(a) * (r + wide * .35)), a * 2.5, k * 2.2]; })); W.sheet(foam, 2);
}
/** The waterfall that hangs before the cave, seen from behind. Its pieces carry a number from 0 to 1, in the order in which they open. */
export function curtain(W, w, p, top) {
  const { s0, s1 } = p.cave, a = s0 + 5, b = s1 - 5, n = Math.round((b - a) / 1.3), out = p.open, jit = k => (Math.random() - .5) * k;
  for (let i = 0; i < n; i++) { const at = k => { const s = lerp(a, b, k / n), h = w.halfWidth(s); return [w.centre(s) + out * h * .93, -(s - s0), h]; }, A = at(i), B = at(i + 1), u0 = i * 1.3, whole = .02 + .96 * i / n; let last = null; for (let j = 0; j <= 7; j++) { const t = j / 7, y = lerp(top, .04, t), o = jit(.35) + out * t * .5, row = [[A[0] + o, y, A[1], u0, t * t * 9], [B[0] + o, y, B[1], u0 + 1.3, t * t * 9]]; if (last) W.quad(last[0], last[1], row[1], row[0], 3, whole); last = row; } W.quad([A[0] - out * .2, .13, A[1], u0, 0], [B[0] - out * .2, .13, B[1], u0 + 1.3, 0], [B[0] - out * (1.8 + jit(.8)), .13, B[1], u0 + 1.3, 3.4], [A[0] - out * (1.8 + jit(.8)), .13, A[1], u0, 3.4], 2, whole); }
}

// ---- what lies far below: the valley you are rowing down to, with a string of pools shining in it. Stands round the viewer, like a horizon.
export function valley(B, kind) {
  const N = 90, radii = [165, 205, 260, 340, 440, 560, 700, 880, 1100, 1360, 1660, 2000, 2450], floor = r => -78 - 14 * clamp((r - 200) / 900) + 44 * clamp((r - 1000) / 1450);
  const green = ["#4a8236", "#5f9238", "#3f7a38", "#7f9640", "#93984a", "#33703c", "#6a9c42"].map(hex), rock = ["#5f72aa", "#4f64a0", "#7a86b4"].map(hex), white = hex("#fff6e8"), string = z => -z * (.20 + .10 * Math.sin(z * .0021)) + Math.sin(z * .0062 + .5) * z * .12 + Math.sin(z * .013) * 22;
  if (kind === "land") {
    const pts = radii.map((r, j) => Array.from({ length: N }, (_, i) => { const a = (i + (j % 2) * .5 + rr(-.2, .2)) / N * 6.283, q = r * rr(.97, 1.03), ahead = Math.max(0, -Math.cos(a)), x = Math.sin(a) * q, z = Math.cos(a) * q, off = z < 0 ? Math.abs(x - string(-z)) : 999; return [x, floor(q) + rr(0, 1) * Math.min(26, r * .035) * clamp((off - q * .1) / (q * .12)) + (1 - ahead ** .5) * Math.max(0, r - 900) * .03, z]; }));
    for (let j = 0; j < radii.length - 1; j++) for (let i = 0; i < N; i++) { const k = (i + 1) % N, c = pick(green), e = () => mix3(c, pick(green), R() * .7), a = pts[j][i], b = pts[j][k], f = pts[j + 1][k], d = pts[j + 1][i]; if (j % 2) { B.tri(a, b, f, e()); B.tri(a, f, d, e()); } else { B.tri(a, b, d, e()); B.tri(b, f, d, e()); } }
    for (let i = 0; i < 1000; i++) { const a = R() * 6.283, r = 178 + 1500 * R() ** 1.7, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z < 0 && Math.abs(x - string(-z)) < r * .13) continue; const q = 1.6 + r * rr(.006, .017); B.ico([x + rr(-1, 1), floor(r) + q * .3 + 6 * clamp(r / 900), z], [q * rr(1, 1.9), q * .8, q * rr(1, 1.5)], 0, .2, pick([green[2], green[5], hex("#2c6236")])); }
    for (let i = 0; i < 9; i++) { const z = 380 + i * 160 + rr(-30, 30), side = i % 2 ? 1 : -1, x = string(z) + side * z * rr(.13, .18); for (let k = 0; k < 7; k++) { const q = z * .006, p = [x + rr(-1, 1) * z * .025, floor(z) + 7, -z + rr(-1, 1) * z * .02]; B.box(add(p, [0, q * .5, 0]), [q * rr(1.2, 2), q * 2, q * 1.4], white, R()); B.box(add(p, [0, q * 1.7, 0]), [q * 2, q * .6, q * 1.6], PAL.roofs[1], R()); } }
    return;
  }
  if (kind === "pools") {
    const blue = ["#2fc0bd", "#48d2c6", "#25a9b4"].map(hex); let last = null;
    for (let k = 0; k < 11; k++) {
      const z = 330 * 1.205 ** k, x = string(z), rx = z * rr(.075, .13), rz = z * rr(.052, .068), y = floor(z) + 12 - k * .35, n = 14, ring = (q, up) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, v = q * (1 + .14 * Math.sin(a * 3 + k) + .08 * Math.sin(a * 5 + k * 2)); return [x + Math.cos(a) * rx * v, y + up, -z + Math.sin(a) * rz * v]; });
      const inner = ring(1, 1.4), rim = ring(1.07, 1.7), skirt = ring(1.35, -14);
      B.loft([skirt, rim], () => pick(PAL.chalk), [0, 0]); B.loft([rim, inner], mix3(PAL.chalk[2], white, .35), [0, 0]); B.fan(inner, [x, y + 1.4, -z], () => pick(blue), [0, 1, 0]);
      // the thread of white water from one pool to the next
      if (last) { const m = 8; let a = null; for (let i = 0; i <= m; i++) { const t = i / m, zz = lerp(last, z - rz, t), q = [lerp(string(last), string(z - rz), t) + Math.sin(t * 9 + k) * zz * .012 * Math.sin(Math.PI * t), floor(zz) + 14, -zz], h = zz * .0045 * rr(.6, 1.5); if (a) B.quad(add(a.q, [-a.h, 0, 0]), add(a.q, [a.h, 0, 0]), add(q, [h, 0, 0]), add(q, [-h, 0, 0]), white, [.5, 0, 0]); a = { q, h }; } }
      last = z + rz * .92;
    }
    return;
  }
  // ranges along both sides, open toward the sea; and towers of cloud
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * 6.283 + rr(-.06, .06), open = Math.max(0, -Math.cos(a)) ** 8, d = rr(1950, 2350), h = rr(90, 230) * (1 - .8 * open), r = rr(180, 320), c = [Math.sin(a) * d, -60, Math.cos(a) * d], m = 7, a0 = R() * 6;
    const ring = Array.from({ length: m }, (_, k) => { const b = a0 + k / m * 6.283; return add(c, [Math.cos(b) * r * rr(.8, 1.2), 0, Math.sin(b) * r * rr(.8, 1.2)]); }), mid = ring.map(q => { const p = mix3(q, c, rr(.4, .55)); return [p[0], -60 + h * rr(.45, .62), p[2]]; }), top = [c[0], -60 + h + 55, c[2]];
    for (let k = 0; k < m; k++) { const j = (k + 1) % m; B.quad(ring[k], ring[j], mid[j], mid[k], pick([hex("#3f7a5c"), hex("#4a7f78"), rock[1]])); B.tri(mid[k], mid[j], top, h > 165 ? pick([...rock, white]) : pick(rock)); }
  }
  for (let i = 0; i < 17; i++) {
    const a = i / 17 * 6.283 + rr(-.12, .12), d = rr(1250, 1700), s = rr(38, 84), y = rr(130, 340), ux = Math.cos(a), uz = -Math.sin(a);
    for (let k = 0, n = 7; k < n; k++) { const t = (k / (n - 1) - .5) * 2, r = s * (1 - .55 * t * t) * rr(.6, 1); B.ico([Math.sin(a) * d + ux * t * s * 1.9, y + r * rr(.2, .85), Math.cos(a) * d + uz * t * s * 1.9], [r * 1.15, r * .95, r * 1.15], 1, .1, white, [.25, .02, .72], y - s * .10); }
  }
}
/** The night that waits below the last step: a sea of dark cloud. The lip is at the origin. */
export function nightfall(B, far = false) {      // far: seen in the sun from halfway up the stair, with the tops of trees in it. So dark that the day does not reach it
  const dark = (far ? ["#0b0c1c", "#101226", "#080915", "#141430"] : ["#1a1c3a", "#23264a", "#14162f", "#2c2c56"]).map(hex);
  for (let i = 0; i < 260; i++) { const a = (R() - .5) * 3.3, r = 26 + 560 * R() ** .8, q = rr(16, 34) * (1 + r / 420); B.ico([Math.sin(a) * r, (far ? -75 * R() : 0) + rr(-6, 5) - r * .02, -Math.cos(a) * r - 10], [q * rr(1.1, 1.8), q * rr(.35, .6), q], 1, .12, pick(dark), far ? [0, .48, 0] : undefined); }
  if (far) for (let i = 0; i < 90; i++) { const a = (R() - .5) * 3.0, r = 40 + 420 * R(), x = Math.sin(a) * r, z = -Math.cos(a) * r - 10, h = rr(18, 40), w = h * rr(.16, .26), c = pick(dark); for (let k = 0; k < 5; k++) { const u = k / 5 * 6.283, v = (k + 1) / 5 * 6.283; B.tri([x + Math.cos(u) * w, 0, z + Math.sin(u) * w], [x + Math.cos(v) * w, 0, z + Math.sin(v) * w], [x, h, z], c, [0, .48, 0]); } }
}
/** A half circle of light, one unit high: the rainbow stands in it. u runs from 0 (inside) to 1 (outside). */
export function bow() { const P = [], U = [], n = 48; for (let i = 0; i < n; i++) for (const [a, u] of [[i, 0], [i + 1, 0], [i + 1, 1], [i, 0], [i + 1, 1], [i, 1]]) { const v = lerp(-.12, Math.PI + .12, a / n), r = .86 + .14 * u; P.push(Math.cos(v) * r, Math.sin(v) * r, 0); U.push(u, a / n); } return { position: new Float32Array(P), at: new Float32Array(U) }; }
/** A lotus the size of a small boat. open: 0 a bud, 1 in flower. */
export function lotus(B, open) {
  for (let ring = 0; ring < 3; ring++) for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + ring * .45, u = [Math.cos(a), 0, Math.sin(a)], v = [-u[2], 0, u[0]], r = open ? [.95, .7, .42][ring] : [.24, .17, .1][ring], h = open ? [.28, .56, .72][ring] : [.85, .95, 1][ring], m = add(mul(u, r * .62 + (open ? 0 : .12)), [0, h * .5, 0]), tip = add(mul(u, open ? r : .03), [0, h, 0]), c = [hex("#ff8fa8"), hex("#ffa6b4"), hex("#ffd9cf")][ring], w = open ? .24 - ring * .05 : .13, g = [open ? .25 : 0, .1, 0]; B.tri([0, .06, 0], add(m, mul(v, w)), add(m, mul(v, -w)), mix3(c, PAL.white, .22), g); B.tri(add(m, mul(v, w)), add(m, mul(v, -w)), tip, c, g); }
  if (open) B.ico([0, .3, 0], [.17, .16, .17], 1, .08, hex("#ffd257"), [2.2, 0, 0]);
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, b = (k + .92) / 8 * 6.283; B.tri([0, .02, 0], [Math.cos(a) * 1.25, .03, Math.sin(a) * 1.25], [Math.cos(b) * 1.25, .03, Math.sin(b) * 1.25], pick(PAL.fern)); }
}
export function butterfly(B) { for (const s of [-1, 1]) { B.tri([0, 0, -.1], [s * .34, .02, -.28], [s * .30, .02, .04], [1, 1, 1]); B.tri([0, 0, .04], [s * .28, .02, .06], [s * .18, .02, .26], [.75, .75, .8]); } B.tube([[0, 0, -.16], [0, 0, .16]], .025, 3, PAL.iron, [1, 1]); }
