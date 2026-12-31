// What stands and flies in the storm besides the clouds themselves (those are in storm-clouds.js): mountain tops, whatever
// people have hung up between the clouds, whatever has wings, and what can only be seen from afar.
import { R as random, clamp, hex, lerp, mix3, mul, norm, pick, rr, smooth } from "../maths.js";
import { mark, mass, paintCloud, white } from "./storm-clouds.js";

export const PAL = {
  rock: ["#6f6a80", "#7d7488", "#5e5d74"].map(hex), snow: ["#f6f2f4", "#e9e8f2"].map(hex),
  wood: ["#a9744a", "#8a5a3c", "#c08a58"].map(hex), dark: hex("#4a3440"), cream: hex("#fff0d9"), roof: ["#d9583f", "#e08a3c", "#3f7d8c", "#c9455a"].map(hex), lamp: hex("#ffcf73"), rope: hex("#b99a6a"), iron: hex("#4b5468"),
  cloth: ["#e8503f", "#f2a33c", "#f6e3bd", "#2f8f9a", "#6a5cc0", "#e77a96", "#4e7fd0", "#f4f0e6"].map(hex),
};

export const sign = () => (rr(0, 1) < .5 ? -1 : 1);
/** A mountain top that stands out of the sea of clouds: ridges run down from the summit, snow lies between them. */
export function peak(B, at, h, r, { snow = .27, sides = 18, rings = 11, tops = 3 } = {}) {
  const horn = (x, z, h, r) => {
    const key = rr(0, 99), net = [], lean = [rr(-.16, .16) * r, rr(-.16, .16) * r], n = 5 + Math.floor(rr(0, 3));
    for (let j = 0; j <= rings; j++) { const t = j / rings; net.push(Array.from({ length: sides }, (_, i) => { const a = (i + rr(-.2, .2)) / sides * 6.2832, crest = Math.abs(((a * n / 6.2832 + key + .22 * Math.sin(t * 7 + key)) % 1) - .5) * 2, k = r * ((1 - t) ** 1.25 * (.70 + .52 * crest) + .008) * (1 + rr(-.05, .05)); return [x + Math.cos(a) * k + lean[0] * t, at[1] + h * (t ** .92 + (t > 0 && t < 1 ? rr(-.03, .03) + .035 * crest : 0)), z + Math.sin(a) * k + lean[1] * t]; })); }
    const face = (p, q) => { const y = (p[1] - at[1]) / h; return y * .9 + Math.abs(q[1]) * .55 - .34 + .06 * Math.sin(p[0] * .5 + p[2] * .7) > snow ? pick(PAL.snow) : mix3(pick(PAL.rock), PAL.rock[2], clamp(1 - y)); };
    for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const k = (i + 1) % sides, a = net[j][i], b = net[j][k], c = net[j + 1][i], d = net[j + 1][k]; if ((i + j) % 2) { B.tri(a, b, d, face); B.tri(a, d, c, face); } else { B.tri(a, b, c, face); B.tri(b, d, c, face); } }
  };
  horn(at[0], at[2], h, r); for (let i = 1; i < tops; i++) { const a = rr(0, 6.28), k = rr(.45, .7); horn(at[0] + Math.cos(a) * r * .75, at[2] + Math.sin(a) * r * .75, h * k, r * rr(.5, .7)); }
}

// ---- what people have built up here. Built around the origin, or at: [x, y, z] and turned
const placed = (B, at, turn, k, fn) => { const c = Math.cos(turn), s = Math.sin(turn), was = B.tf; B.tf = p => { const q = [at[0] + (p[0] * c + p[2] * s) * k, at[1] + p[1] * k, at[2] + (p[2] * c - p[0] * s) * k]; return was ? was(q) : q; }; fn(); B.tf = was; };
export { placed };
const LAMP = [2.8, 0, .35];
/** A weather keeper's hut on its deck of planks. Its foot is at the origin, the door faces +z. */
export function hut(B, { col = pick(PAL.cloth), roof = pick(PAL.roof), flag = pick(PAL.cloth), tall = 0 } = {}) {
  for (let i = 0; i < 7; i++) B.box([-3 + i * 1.0, -.12, .5], [.94, .2, rr(6.4, 7.2)], pick(PAL.wood));
  for (const [x, z] of [[-3.1, -2.6], [3.1, -2.6], [-3.1, 3.4], [3.1, 3.4]]) B.tube([[x, .9, z], [x * .8, -4.5, z * .7]], .13, 4, PAL.wood[1], [1, 1]);
  B.tube([[-3.2, 1, 3.6], [0, .82, 3.8], [3.2, 1, 3.6]], .05, 4, PAL.rope, [1, 1]); for (const s of [-1, 1]) B.tube([[s * 3.2, 1, -2.7], [s * 3.3, .85, .5], [s * 3.2, 1, 3.6]], .05, 4, PAL.rope, [1, 1]);
  const h = 2.5 + tall, w = 2.0; B.box([0, h / 2, -.6], [w * 2, h, 3.2], col); for (const s of [-1, 1]) for (const z of [-2.2, 1.0]) B.box([s * w, h / 2, z], [.2, h, .2], PAL.cream);
  const e = 2.45, y = h - .05, top = h + 1.7; for (const s of [-1, 1]) for (const [a, b, c] of [[-2.7, -.9, roof], [-.9, .3, mul(roof, 1.12)], [.3, 1.5, roof]]) B.quad([s * e, y, a], [0, top, a], [0, top, b], [s * e, y, b], c); for (const z of [-2.2, 1.0]) B.tri([-w, h, z], [w, h, z], [0, top - .2, z], col);
  B.box([.95, 1.35, 1.03], [.95, .95, .12], PAL.lamp, 0, LAMP); B.box([.95, 1.35, 1.1], [.08, .98, .06], PAL.cream); B.box([-.85, .95, 1.03], [.85, 1.8, .1], PAL.dark); for (const s of [-1, 1]) B.box([s * (w + .03), 1.4, -.6], [.08, .8, .8], PAL.lamp, 0, LAMP);
  B.tube([[-1.1, h + .6, -1.5], [-1.1, top + .7, -1.5]], .16, 5, PAL.iron, [1, 1]); B.box([-1.1, top + .85, -1.5], [.5, .1, .5], PAL.iron);
  B.tube([[2.9, 0, 3.2], [2.9, 4.6, 3.2]], .06, 4, PAL.wood[0], [1, 1]); for (let i = 0; i < 3; i++) { const u = i * .75, v = u + .75; B.quad([2.9 + u, 4.5 - i * .08, 3.2 + .12 * i], [2.9 + v, 4.42 - i * .08, 3.32 + .12 * i], [2.9 + v, 3.72 + i * .05, 3.32 + .12 * i], [2.9 + u, 3.7 + i * .05, 3.2 + .12 * i], i % 2 ? PAL.cream : flag); }
  B.tube([[-2.8, 0, 3.0], [-2.8, 2.6, 3.0], [-2.3, 2.75, 3.0]], .05, 4, PAL.iron, [1, 1]); B.ico([-2.3, 2.4, 3.0], [.24, .32, .24], 1, 0, PAL.lamp, [4, 0, .4]);
}

/** A line of small flags from a to b. */
export function flags(B, a, b, sag, n) {
  const at = u => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)]; B.tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), .04, 3, PAL.rope, [0, 0]);
  for (let i = 0; i < n; i++) { const p = at((i + .5) / n), q = at((i + .95) / n); B.tri(p, q, [(p[0] + q[0]) / 2 + rr(-.2, .2), p[1] - .95, (p[2] + q[2]) / 2 + rr(-.2, .2)], pick(PAL.cloth), [.12, 0, 0]); }
}
/** Lamps on a line from a to b. */
export function lamps(B, a, b, sag, n) {
  const at = u => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)]; B.tube(Array.from({ length: 13 }, (_, i) => at(i / 12)), .05, 3, PAL.dark, [0, 0]);
  for (let i = 0; i < n; i++) { const p = at((i + .5) / n), c = i % 4 === 2 ? hex("#ff9a5a") : PAL.lamp; B.tube([p, [p[0], p[1] - .5, p[2]]], .03, 3, PAL.dark, [0, 0]); B.ico([p[0], p[1] - 1.0, p[2]], [.42, .55, .42], 1, 0, c, [3.6, 0, .4]); }
}
/** Ice that grows in the wind on top of the storm: fans of thin blades, all bent the same way. */
export function frost(B, at, h) {
  const n = 5 + Math.floor(rr(0, 4)), ice = [[.72, .86, 1.0], [.60, .76, .98], [.86, .94, 1.0]];
  for (let i = 0; i < n; i++) { const a = rr(-1.1, 1.1), k = h * (1 - .35 * Math.abs(a)) * rr(.7, 1.1), w = k * rr(.10, .16), z = rr(-.12, .12) * h, bend = k * .30, p = t => [at[0] + Math.sin(a) * k * t * .62, at[1] + k * t * (1 - .12 * t), at[2] + z + bend * t * t], side = [Math.cos(a) * w, -Math.sin(a) * w * .5, .1 * w], c = pick(ice), m = [.10, .8, .1]; let l = p(0), r = p(0); for (const t of [.35, .7, 1]) { const q = p(t), e = t === 1 ? 0 : 1 - .45 * t, nl = [q[0] - side[0] * e, q[1] - side[1] * e, q[2]], nr = [q[0] + side[0] * e, q[1] + side[1] * e, q[2] + side[2]]; if (t === 1) B.tri(l, r, q, c, m); else { B.tri(l, r, nr, c, m); B.tri(l, nr, nl, c, m); } l = nl; r = nr; } }
}

// ---- what is only seen from afar
const FAR = [0, 0, .45];
/** Towers of cloud all round the horizon, about 700 units away. */
export function banks(B) {
  for (let i = 0; i < 26; i++) { const a = -2.2 + 4.4 * (i + rr(-.3, .3)) / 26, d = rr(620, 860), k = random() < .25, R = rr(34, 74) * (k ? .7 : 1), h = R * (k ? rr(2, 3.4) : rr(.9, 2.2)); mass(B, [Math.sin(a) * d, -26, -Math.cos(a) * d], h, R, { body: k ? "anvil" : pick(["heap", "tower", "heap"]), cell: R * .17, m: FAR, seen: n => -Math.sin(a) * n[0] + Math.cos(a) * n[2] > -.2 }); }
}
/** The storm itself, as you see it for kilometres before you are in it. Its foot is at the origin, it is 250 units high. */
export function giant(B) {
  const dark = () => mix3([.50, .47, .62], [.62, .58, .70], random()), seen = n => n[2] > -.25;
  mass(B, [0, -20, 0], 236, 92, { body: "anvil", cell: 9, big: 56, puff: 24, col: dark, m: FAR, seen });
  for (const [x, h, r] of [[-150, 88, 58], [140, 104, 62], [-235, 54, 50], [240, 62, 52]]) mass(B, [x, -20, rr(-10, 40)], h, r, { body: "heap", cell: 8, big: 40, puff: 17, col: dark, m: FAR, seen });
}
/** One flash of lightning: a crooked line down from the origin, 1 unit long, with branches. */
export function bolt(B) {
  const glow = [8, 0, .6], line = (p, d, n, w) => { for (let i = 0; i < n; i++) { const q = [p[0] + d[0] / n + rr(-.045, .045), p[1] + d[1] / n, p[2] + d[2] / n + rr(-.02, .02)]; B.tube([p, q], [w, w * .82], 3, [1, .92, .74], [0, 0], glow); w *= .84; if (n > 5 && random() < .45) line(q, [rr(-.26, .26), -rr(.10, .26), rr(-.05, .05)], 4, w * .6); p = q; } };
  line([0, 0, 0], [rr(-.12, .12), -1, 0], 11, .015);
}

// ---- what flies. The sway of a corner is how far out on a wing it lies; actors/storm.js beats it
const winged = (B, reach, fn) => { const was = B.sway; B.sway = p => clamp((Math.abs(p[0]) - .06) / reach, 0, 1) || .004; fn(); B.sway = was; };
/** A white crane with dark wing tips. Looks along -z, half a wingspan long is 1. */
export function bird(B) {
  const w = [.93, .92, .90], d = [.10, .11, .17], back = [.80, .82, .88];
  winged(B, .94, () => { for (const s of [-1, 1]) { const p = (x, y, z) => [s * x, y, z]; B.tri(p(.05, .02, -.20), p(.46, .07, -.25), p(.05, .02, .24), w); B.tri(p(.46, .07, -.25), p(.46, .05, .20), p(.05, .02, .24), back); B.tri(p(.46, .07, -.25), p(.80, .04, -.13), p(.46, .05, .20), w); B.tri(p(.80, .04, -.13), p(.74, .04, .15), p(.46, .05, .20), w); B.tri(p(.80, .04, -.13), p(1.0, .01, .06), p(.74, .04, .15), d); } });
  B.sway = .004; B.loft([[[0, .06, -.26], [.06, 0, -.24], [0, -.06, -.22], [-.06, 0, -.24]], [[0, .07, -.02], [.075, 0, 0], [0, -.07, 0], [-.075, 0, 0]], [[0, .03, .34], [.03, .01, .34], [0, -.01, .34], [-.03, .01, .34]]], w, [1, 1]);
  B.tube([[0, .01, -.24], [0, .03, -.46], [0, .05, -.60]], [.042, .026, .034], 5, w, [1, 1]); B.tube([[0, .05, -.60], [0, .03, -.78]], [.022, .004], 4, hex("#e08a3c"), [0, 0]); B.tri([-.09, .02, .48], [.09, .02, .48], [0, .02, .28], d); B.tube([[0, -.03, .30], [0, -.03, .70]], [.012, .008], 3, hex("#5a4a52"), [0, 0]); B.sway = 0;
}
/** A great glider: like a ray, dark above, pale below with a row of lights. Half a wingspan is 1. */
export function glider(B) {
  const top = [hex("#3b3f7a"), hex("#474c8c"), hex("#343868")], pale = [hex("#e4dff0"), hex("#d3cfe8")], n = 7, edge = u => [-.42 + .62 * u ** 1.5, .46 - .30 * u + .02 * Math.sin(u * 9)], thick = u => .15 * (1 - u) ** 1.3;
  winged(B, 1, () => { for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const u = i / n, v = (i + 1) / n, [a0, a1] = edge(u), [b0, b1] = edge(v), P = (x, y, z) => [s * x, y, z], ma = lerp(a0, a1, .42), mb = lerp(b0, b1, .42), ta = thick(u), tb = thick(v), end = i === n - 1;
    for (const [k, col] of [[1, top], [-.55, pale]]) { B.tri(P(u, 0, a0), P(v, 0, b0), P(u, ta * k, ma), pick(col)); if (!end) { B.tri(P(v, 0, b0), P(v, tb * k, mb), P(u, ta * k, ma), pick(col)); } B.tri(P(u, ta * k, ma), P(v, tb * k, end ? b1 : mb), P(u, 0, a1), pick(col)); if (!end) B.tri(P(v, tb * k, mb), P(v, 0, b1), P(u, 0, a1), pick(col)); }
    if (i > 0 && i < 6) B.ico(P(u + .03, -.55 * ta - .008, ma + .05), [.026, .012, .026], 0, 0, [.7, .95, 1], [3, 0, .3]);
  } });
  B.sway = .004; for (const s of [-1, 1]) B.tube([[s * .12, 0, -.40], [s * .17, -.02, -.54], [s * .10, -.05, -.62]], [.045, .035, .006], 4, top[1], [0, 1]); B.tube([[0, .03, .40], [0, .05, .8], [0, .03, 1.25], [0, .06, 1.7]], [.045, .025, .012, .004], 4, top[0], [0, 1]); for (const s of [-1, 1]) B.ico([s * .165, .035, -.34], .02, 0, 0, [1, .9, .7], [3, 0, .3]); B.sway = 0;
}
/** A moth that carries a grain of light. */
export function moth(B) {
  const w = [hex("#f1e4cf"), hex("#c9a878"), hex("#e8c98f")];
  winged(B, .9, () => { for (const s of [-1, 1]) { const p = (x, y, z) => [s * x, y, z]; B.tri(p(.04, 0, -.22), p(.95, .05, -.52), p(.72, .02, .06), w[0], [.35, 0, 0]); B.tri(p(.04, 0, -.22), p(.72, .02, .06), p(.04, 0, .16), w[2], [.35, 0, 0]); B.tri(p(.04, 0, .10), p(.66, .02, .10), p(.42, 0, .58), w[1], [.35, 0, 0]); } });
  B.sway = .004; B.tube([[0, 0, -.34], [0, 0, 0], [0, -.02, .42]], [.05, .085, .03], 5, w[1], [1, 1]); B.ico([0, -.16, .02], .11, 0, 0, [1, .86, .5], [7, 0, .3]); B.sway = 0;
}
/** One feather, 1 long, from the origin along +z: a pale vane, one half in the shade of the other, barred a little, cream where it grows and blue-grey at the tip. */
export function feather(B) {
  const pale = [.94, .93, .91], cool = [.62, .69, .86], cream = [.96, .82, .62], tip = [.52, .60, .80], quill = [.60, .42, .25], up = t => .10 * t * t, e = [[0, .02], [.14, .085], [.34, .118], [.54, .126], [.74, .108], [.90, .062], [1, 0]];
  for (const s of [-1, 1]) for (let i = 0; i < e.length - 1; i++) {
    const [t0, w0] = e[i], [t1, w1] = e[i + 1], a = [0, up(t0), t0], b = [0, up(t1), t1], p = [s * w0, up(t0) - .3 * w0, t0 + .05], q = [s * w1, up(t1) - .3 * w1, Math.min(1, t1 + .05)], t = (t0 + t1) / 2, half = s > 0 ? pale : mix3(pale, cool, .55), c = mix3(mix3(half, cream, .7 * smooth(.30, .02, t)), tip, .75 * smooth(.72, 1, t) + (i % 2 ? .16 : 0)), m = [.06, .1, 0];
    B.tri(a, b, p, c, m); if (i < e.length - 2) B.tri(b, q, p, c, m);
  }
  B.tri([-.011, .006, 0], [.011, .006, 0], [0, up(.92) + .006, .92], quill, [0, 0, 0]);
}

// ---- landmarks: great balloons, each with a pattern of its own. Its basket hangs at the origin
const WAYS = [(i, j) => i % 2, (i, j) => (i + j) % 2, (i, j) => (j % 3 === 1 ? 1 : 0), (i, j) => (Math.floor(i / 2) + (j > 4 ? 1 : 0)) % 2, (i, j) => (j < 3 ? 1 : (i + j) % 4 === 0 ? 1 : 0), (i, j) => ((i * 2 + j) % 5 < 2 ? 1 : 0), (i, j) => (j === 4 || j === 5 ? (i % 2 ? 1 : 2) : 0)];
export function balloon(B, i) {
  const two = [[0, 2], [3, 1], [4, 7], [1, 0], [6, 2], [5, 7], [3, 2], [0, 4], [1, 7], [4, 5], [2, 3], [6, 1], [7, 6], [5, 4], [7, 1]][(i - 1) % 15].map(k => PAL.cloth[k]), way = WAYS[i % WAYS.length], n = 16, rows = 11, keep = .32, R0 = 7.6;
  const wide = t => (t < .62 ? lerp(.20, 1, Math.sin(t / .62 * 1.5708) ** 1.15) : Math.sqrt(Math.max(0, 1 - ((t - .62) / .40) ** 2))), ring = t => Array.from({ length: n }, (_, k) => { const a = k / n * 6.2832, r = R0 * wide(t) * (k % 2 ? 1.03 : .985); return [Math.cos(a) * r, 6 + 18 * t, Math.sin(a) * r]; });
  let last = ring(0); for (let j = 1; j <= rows; j++) { const next = ring(j / rows); for (let k = 0; k < n; k++) { const c = way(k, j), col = c === 2 ? PAL.cream : two[c]; B.quad(last[k], last[(k + 1) % n], next[(k + 1) % n], next[k], col, [.95 * (1.1 - .75 * j / rows), .1, keep]); } last = next; } B.fan(last, [0, 24.3, 0], two[0], [.2, .1, keep]);
  const m = [0, 0, keep]; for (let k = 0; k < n; k++) { const a = ring(0)[k], b = ring(0)[(k + 1) % n]; B.tri(a, b, [(a[0] + b[0]) / 2, 5.0, (a[2] + b[2]) / 2], two[1], [.8, 0, keep]); }
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.tube([[x * .95, 1.3, z * .95], [x * 1.1, 5.9, z * 1.1]], .05, 3, PAL.rope, [0, 0], m);
  const sq = (y, r) => [[-r, y, -r], [r, y, -r], [r, y, r], [-r, y, r]]; for (let j = 0; j < 4; j++) B.loft([sq(-.6 + j * .48, .95 + j * .05), sq(-.12 + j * .48, 1.0 + j * .05)], j % 2 ? PAL.wood[2] : PAL.wood[0], [j ? 0 : 1, 0], m); B.loft([sq(1.32, 1.24), sq(1.55, 1.24)], PAL.wood[1], [1, 1], m);
  B.ico([0, 3.6, 0], [.42, .75, .42], 1, 0, PAL.lamp, [7, 0, keep]); for (const [x, z] of [[-1.35, .3], [1.35, -.3], [.2, 1.4]]) B.ico([x, .1, z], [.28, .42, .28], 1, .05, PAL.cream, m);
  const line = Array.from({ length: 9 }, (_, k) => [Math.sin(k * .5) * 1.4 * k * .3, -.6 - k * 4.4, k * .9]); B.tube(line, .06, 3, PAL.rope, [0, 0], m); const [x, y, z] = line.at(-1); B.tube([[x, y, z], [x, y - 2.2, z]], .14, 4, PAL.iron, [1, 1], m); for (const s of [-1, 1]) B.tube([[x, y - 2.2, z], [x + s * .9, y - 1.7, z], [x + s * 1.15, y - 1.0, z]], [.14, .11, .02], 4, PAL.iron, [0, 1], m);
}
/** A windmill that flies like a kite: its frame, tail and lamp, on a rope that goes down out of sight. The wind comes from +z. */
export function mill(B, i) {
  const c = PAL.cloth[(i * 3) % 7]; B.loft([[[-.9, -.8, 1.6], [.9, -.8, 1.6], [.9, .9, 1.6], [-.9, .9, 1.6]], [[-1.1, -1, 0], [1.1, -1, 0], [1.1, 1.1, 0], [-1.1, 1.1, 0]], [[-.5, -.4, -2.2], [.5, -.4, -2.2], [.5, .5, -2.2], [-.5, .5, -2.2]]], pick(PAL.wood), [1, 1]); B.quad([-1.2, 1.05, 1.7], [1.2, 1.05, 1.7], [.6, .6, -2.3], [-.6, .6, -2.3], c); B.tube([[0, 0, -2], [0, .3, -5.4]], .10, 4, PAL.wood[1], [1, 1]);
  for (const s of [-1, 1]) { B.tri([0, .4, -4.4], [s * 1.9, .9, -6.6], [0, .3, -6.0], c, [.1, 0, 0]); B.tri([0, .4, -4.4], [0, 2.4, -6.7], [s * .1, .3, -6.0], c, [.1, 0, 0]); } B.box([0, 0, 1.0], [2.3, .7, .7], PAL.lamp, 0, LAMP); B.ico([0, -1.5, .3], [.3, .4, .3], 1, 0, PAL.lamp, [5, 0, .3]); B.tube([[0, -1, -.6], [-3, -14, -4], [-9, -34, -9]], .07, 3, PAL.rope, [0, 0]);
}
/** Its five sails, turning around z. */
export function rotor(B, i) { const c = PAL.cloth[(i * 3 + 2) % 8]; B.ico([0, 0, .3], .5, 1, 0, PAL.cream); for (let k = 0; k < 5; k++) { const a = k * 1.2566, d = [Math.cos(a), Math.sin(a)], e = [-d[1], d[0]], at = (u, v, z) => [d[0] * u + e[0] * v, d[1] * u + e[1] * v, z]; B.tube([at(0, 0, .2), at(5.6, 0, .1)], [.10, .06], 4, PAL.wood[1], [0, 1]); B.quad(at(1.1, .1, .1), at(5.4, .1, .1), at(5.1, 1.7, -.35), at(1.5, .95, -.2), k % 2 ? PAL.cream : c, [.12, 0, 0]); } }
/** The lighthouse that slipped its rope: a tower on a lump of rock, with the keeper's house still beside it. The lamp is 21 up. */
export function lighthouse(B) {
  const ring = (y, r, n = 10) => Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * 6.283; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), red = PAL.cloth[0];
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = rr(3.4, 5.4); B.ico([Math.cos(a) * r, -3.4 - rr(0, 2.6), Math.sin(a) * r], [rr(2.6, 4), rr(2.4, 5.4), rr(2.6, 4)], 1, .16, pick(PAL.rock)); } B.ico([0, -6, 0], [4.4, 7.5, 4.4], 1, .16, PAL.rock[2]); B.ico([0, -1.5, 0], [7.4, 1.7, 7], 2, .06, hex("#7fa06a"), undefined, -1.8);
  for (let j = 0; j < 6; j++) B.loft([ring(-.4 + j * 3, 2.9 - j * .22), ring(2.6 + j * 3, 2.9 - (j + 1) * .22)], j % 2 ? red : PAL.cream, [0, 0]); B.loft([ring(17.6, 2.5), ring(18.1, 2.5)], PAL.iron, [1, 1]); for (let k = 0; k < 10; k++) { const q = ring(18.1, 2.3)[k]; B.tube([q, [q[0], 19.2, q[2]]], .05, 3, PAL.iron, [0, 0]); } B.loft([ring(19.2, 2.35), ring(19.3, 2.35)], PAL.iron, [0, 0]);
  B.loft([ring(18.1, 1.15, 8), ring(20.6, 1.15, 8)], PAL.lamp, [0, 0], [6, 0, .4]); B.loft([ring(20.6, 1.6, 8), ring(22.2, .2, 8)], red, [1, 1]); B.ico([0, 22.5, 0], .3, 0, 0, PAL.iron); for (const [y, a] of [[3, 1.2], [9, 1.9], [14, 1.4]]) B.box([Math.cos(a) * (2.75 - y * .07), y, Math.sin(a) * (2.75 - y * .07)], [.6, .9, .6], PAL.lamp, 0, LAMP);
  placed(B, [4.4, 0, 1.4], .7, .9, () => { B.box([0, 1.3, 0], [3.4, 2.6, 2.8], PAL.cream); for (const s of [-1, 1]) B.quad([s * 2, 2.5, -1.7], [0, 3.9, -1.7], [0, 3.9, 1.7], [s * 2, 2.5, 1.7], PAL.roof[2]); for (const z of [-1.4, 1.4]) B.tri([-1.7, 2.6, z], [1.7, 2.6, z], [0, 3.8, z], PAL.cream); B.box([.7, 1.4, 1.42], [.7, .8, .1], PAL.lamp, 0, LAMP); B.box([-.7, 1, 1.42], [.7, 1.8, .1], PAL.roof[3]); });
  for (const s of [-1, 1]) B.tube([[s * 5, -4, 0], [s * 6, -14, 3], [s * 5.2, -24, 4]], [.16, .14, .1], 4, PAL.iron, [0, 1]);      // the ends of its chains
}
/** A trunk of water that stands between sea and cloud. 1 high, from the origin up; bent, so that it writhes as it turns. */
export function spout(B) {
  const n = 18, rows = 34, wide = t => .050 + .075 * (1 - t) ** 7 + .17 * t ** 5 + .02 * t, axis = t => [.045 * Math.sin(t * 5.2) * (1 - t) + .02 * Math.sin(t * 13), t, .045 * Math.cos(t * 4.4) * (1 - t)], ring = (t, j) => Array.from({ length: n }, (_, k) => { const a = (k / n + j * .022) * 6.283, ridge = Math.sin(k / n * 6.283 * 3), r = wide(t) * (1 + .10 * ridge), c = axis(t); return mark([c[0] + Math.cos(a) * r, t, c[2] + Math.sin(a) * r], .72 + .28 * ridge, .25 + .6 * t); });
  paintCloud(B, () => { let last = ring(0, 0); for (let j = 1; j <= rows; j++) { const next = ring(j / rows, j); for (let k = 0; k < n; k++) { const q = (k + 1) % n; B.tri(last[k], last[q], next[k], white()); B.tri(last[q], next[q], next[k], white()); } last = next; } });
}

// ---- lost things, about 1 to 2 units large, around the origin
const disc = (B, y0, r0, y1, r1, n, col, caps = [0, 0], m) => { const ring = (y, r) => Array.from({ length: n }, (_, k) => { const a = k / n * 6.283; return [Math.cos(a) * r, y, Math.sin(a) * r]; }); B.loft([ring(y0, r0), ring(y1, r1)], col, caps, m); };
export const LOST = {
  hat: B => { disc(B, 0, 1, .06, 1.02, 10, hex("#5b4636"), [1, 1]); disc(B, .06, .58, .62, .50, 10, hex("#6b5442"), [0, 1]); disc(B, .08, .60, .22, .59, 10, PAL.cloth[0]); },
  umbrella: B => { const n = 8, r = 1.5; for (let k = 0; k < n; k++) { const p = (q, y, a) => [Math.cos(a) * q, y, Math.sin(a) * q], a = k / n * 6.283, b = (k + 1) / n * 6.283, c = k % 2 ? PAL.cloth[0] : PAL.cream; B.tri([0, 1.0, 0], p(.9, .75, a), p(.9, .75, b), c); B.quad(p(.9, .75, a), p(r, .22, a), p(r, .22, b), p(.9, .75, b), c); } B.tube([[0, 1.2, 0], [0, -1.2, 0], [.18, -1.42, 0], [.36, -1.2, 0]], .04, 4, PAL.wood[1], [1, 1]); },
  letter: B => { B.quad([-.6, 0, -.4], [.6, .1, -.4], [.6, 0, .4], [-.6, .1, .4], PAL.cream, [.15, 0, 0]); B.tri([-.6, .06, -.4], [.6, .16, -.4], [0, .14, .1], hex("#ead9b8"), [.15, 0, 0]); B.ico([0, .16, .08], .09, 0, 0, PAL.cloth[0]); },
  kite: B => { const c = PAL.cloth; B.tri([0, 1.5, 0], [-.95, .3, 0], [0, .3, .16], c[3], [.12, 0, 0]); B.tri([0, 1.5, 0], [.95, .3, 0], [0, .3, .16], c[1], [.12, 0, 0]); B.tri([0, -1.4, 0], [-.95, .3, 0], [0, .3, .16], c[1], [.12, 0, 0]); B.tri([0, -1.4, 0], [.95, .3, 0], [0, .3, .16], c[3], [.12, 0, 0]); for (let i = 0; i < 6; i++) { const y = -1.6 - i * .5, x = .3 * Math.sin(i * 1.3); B.tri([x - .22, y, 0], [x + .22, y - .16, 0], [x + .22, y + .16, 0], c[i % 3], [.12, 0, 0]); } },
  chair: B => { const w = PAL.cloth[4]; B.box([0, 0, 0], [1.3, .3, 1.2], w); B.box([0, .75, -.55], [1.3, 1.3, .25], w); for (const s of [-1, 1]) { B.box([s * .66, .3, 0], [.22, .45, 1.15], w); for (const z of [-.45, .45]) B.tube([[s * .5, -.15, z], [s * .52, -.6, z]], .06, 4, PAL.wood[1], [0, 1]); } },
  shirt: B => { const c = PAL.cloth[7]; for (const z of [0, .12]) { B.quad([-.45, -.8, z], [.45, -.8, z + .1], [.42, .5, z], [-.42, .5, z + .06], c, [.1, 0, 0]); for (const s of [-1, 1]) B.quad([s * .42, .5, z], [s * 1.1, .18, z + .1], [s * .98, -.12, z + .1], [s * .40, .12, z], c, [.1, 0, 0]); } },
  book: B => { for (const s of [-1, 1]) { B.quad([0, 0, -.6], [s * .8, .30, -.6], [s * .8, .30, .6], [0, 0, .6], PAL.cloth[3]); B.quad([0, .06, -.55], [s * .74, .34, -.55], [s * .74, .34, .55], [0, .06, .55], PAL.cream, [.1, 0, 0]); B.quad([0, .10, -.5], [s * .5, .56, -.5], [s * .5, .56, .5], [0, .10, .5], PAL.cream, [.1, 0, 0]); } },
  pot: B => { const c = PAL.cloth[6]; B.ico([0, 0, 0], [.62, .5, .62], 1, 0, c); disc(B, .42, .3, .55, .22, 8, PAL.cream, [0, 1]); B.ico([0, .62, 0], .09, 0, 0, c); B.tube([[.5, -.05, 0], [.85, .15, 0], [1.0, .45, 0]], [.13, .09, .07], 5, c, [0, 1]); B.tube([[-.5, .25, 0], [-.95, .2, 0], [-.9, -.2, 0], [-.5, -.22, 0]], .06, 4, c, [0, 0]); },
  sock: B => { const c = PAL.cloth[1]; B.tube([[0, .8, 0], [0, .1, 0], [.12, -.18, 0], [.62, -.3, 0]], [.21, .19, .23, .15], 6, c, [1, 1]); B.tube([[0, .85, 0], [0, .62, 0]], .235, 6, PAL.cream, [1, 1]); },
};
export function piano(B) {
  const b = [.055, .045, .06], g = [0, .8, 0], out = [[-1.5, -1.2], [1.5, -1.2], [1.5, .3], [1.1, 1.5], [.4, 2.3], [-.5, 2.6], [-1.3, 2.2], [-1.5, 1.2]], at = (k, y) => out.map(([x, z]) => [x * k, y, z * k]);
  B.loft([at(1, 0), at(1, .5)], b, [1, 1], g); const lid = out.map(([x, z]) => [x, .55 + (1.5 - x) * .62, z]); B.fan(lid, [0, 1.48, .6], b, g); B.tube([[1.2, .5, .6], [.4, 1.2, .6]], .04, 3, PAL.wood[1], [0, 0]); B.box([0, .28, -1.45], [2.7, .16, .55], b, 0, g); B.box([0, .38, -1.48], [2.5, .06, .46], PAL.cream); for (let i = 0; i < 12; i++) if (i % 7 !== 2 && i % 7 !== 6) B.box([-1.1 + i * .2, .44, -1.36], [.09, .07, .26], b); B.quad([-.7, .55, -1.0], [.7, .55, -1.0], [.7, 1.2, -.85], [-.7, 1.2, -.85], b, g); B.box([0, .95, -.98], [.8, .5, .03], PAL.cream);
  for (const [x, z] of [[-1.2, -.9], [1.2, -.9], [-.3, 2.0]]) B.tube([[x, 0, z], [x, -1.1, z]], [.11, .06], 5, b, [0, 1], g);
}
/** A toy balloon on its string, white, to be coloured. */
export function toy(B) { B.ico([0, 0, 0], [.72, .86, .72], 1, 0, [1, 1, 1], [.35, .4, 0]); B.tri([-.12, -.98, 0], [.12, -.98, 0], [0, -.82, 0], [1, 1, 1]); B.tube([[0, -.95, 0], [.1, -1.7, .05], [-.06, -2.5, 0]], .014, 3, [.9, .9, .9], [0, 0]); }
/** The paper light a child let go of in Lantern City. */
export function paperLight(B) { const c = hex("#ffb45e"); disc(B, -.6, .42, 0, .66, 7, c, [0, 0], [3.2, 0, .3]); disc(B, 0, .66, .62, .40, 7, c, [0, 1], [2.2, 0, .3]); disc(B, -.68, .43, -.6, .43, 7, PAL.wood[1]); }

/** An anchor as high as a church, with one arm in the clouds and the other in the air. Its chain goes up over the way and does not end. Its foot is the origin. */
export const ANCHOR_LAMP = [-14.6, 46.5, 8.2];
export function anchor(B) {
  const iron = ["#46537c", "#3c4870", "#52618c"].map(hex), rust = ["#8a5a50", "#76504e"].map(hex), frost = ["#eef2fb", "#dbe4f6"].map(hex), m = [.05, .35, 0], col = (p, n) => (n[1] > .52 ? pick(frost) : p[1] < 24 && Math.sin(p[1] * .9 + p[0] * .7) * Math.cos(p[2] * .8 + p[0] * .3) > .25 ? pick(rust) : pick(iron));
  const lean = .30, turn = -.52, cl = Math.cos(lean), sl = Math.sin(lean), ct = Math.cos(turn), st = Math.sin(turn), was = B.tf, stand = ([x, y, z]) => { const [a, b] = [x * cl - y * sl, x * sl + y * cl]; return [a * ct + z * st, b, -a * st + z * ct]; };
  B.tf = q => { const p = stand(q); return was ? was(p) : p; };
  B.tube([[0, 1, 0], [0, 6, 0], [0, 26, 0], [0, 43, 0], [0, 47, 0]], [3.1, 2.5, 2.0, 1.7, 2.2], 6, col, [1, 1], m);
  for (const s of [-1, 1]) {
    const arm = [0, .2, .4, .6, .8, 1].map(t => [s * 21 * Math.sin(t * 1.25) / .949, 2 + 17 * (1 - Math.cos(t * 1.25)) / .685, 0]); B.tube(arm, [3.0, 2.8, 2.4, 2.0, 1.6, .5], 6, col, [1, 1], m);
    const p = (u, v, z) => [s * (13.4 + 12.1 * u + v * 1.6), 10.8 + 13.2 * u - v * 3.0, z], leaf = [[0, 1.2], [.18, 5.6], [.42, 7.2], [.68, 5.2], [.88, 2.3], [1, 0]]; for (let i = 0; i + 1 < leaf.length; i++) for (const z of [-1, 1]) { const [u0, w0] = leaf[i], [u1, w1] = leaf[i + 1], a = p(u0, -.6, 0), b = p(u1, -.6, 0), c = p(u0, .8, z * w0), d = p(u1, .8, z * w1); B.quad(a, b, d, c, col, m); B.quad(p(u0, 1.6, 0), p(u1, 1.6, 0), d, c, col, m); }      // the palm, a leaf across the end of the arm
  }
  B.tube([[0, 39, -15], [0, 39, -5], [0, 39, 5], [0, 39, 15]], [1.0, 1.5, 1.5, 1.0], 6, col, [1, 1], m); for (const z of [-15.6, 15.6]) B.ico([0, 39, z], 2.0, 1, .04, col, m);
  const loop = (c, long, wide, thick, u, v, n = 10) => { const ring = Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return c.map((q, k) => q + u[k] * Math.cos(a) * long + v[k] * Math.sin(a) * wide); }); for (let i = 0; i < n; i++) B.tube([ring[i], ring[(i + 1) % n]], thick, 5, col, [0, 0], m); };
  loop([0, 51.5, 0], 5.2, 5.2, 1.05, [0, 1, 0], [1, 0, 0]); B.tf = was;
  for (let i = 0; i < 34; i++) { const a = i * 2.4, y = 4 + 20 * random(), r = 2.6; const p = stand([Math.cos(a) * r, y, Math.sin(a) * r]); B.ico(p, .35 + .55 * random(), 0, .2, pick([PAL.cream, hex("#d8cfc4")])); }      // it has been in the sea
  // the chain: from the ring over the way, back over your head and up
  const c0 = stand([0, 56, 0]), path = t => [c0[0] - 60 * t - 26 * t * t, c0[1] + 34 * t + 210 * t * t, c0[2] + 70 * t + 40 * t * t]; let t = .012;
  for (let i = 0; i < 46 && t < 1.25; i++) {
    const a = path(t), b = path(t + .01), d = norm([0, 1, 2].map(k => b[k] - a[k])), side = norm([d[2], 0, -d[0]]), up = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]], k = smooth(1.25, .75, t) * .82 + .18; loop(a, 5.4 * k, 3.1 * k, .92 * k, d, i % 2 ? side : up, 8); t += .01 * 8.3 * k / Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  B.tube([[ANCHOR_LAMP[0], ANCHOR_LAMP[1] + 4, ANCHOR_LAMP[2]], ANCHOR_LAMP], .10, 3, PAL.rope, [0, 0]); B.ico(ANCHOR_LAMP, [.8, 1.1, .8], 1, 0, PAL.lamp, [7, 0, .3]);      // the keepers have hung a lamp on it
}

/** Everything you have rowed through, far below and very small: the river with its lights, the stair, the wood, the city, the ice. 440 long, along -z. */
export function below(B) {
  const w = 6, land = hex("#35705f"), wood = hex("#1f5a56"), sand = hex("#8a7a5c"), ice = hex("#c7dcec"), lit = [5, 0, .55], K = [0, 0, .5], way = z => 26 * Math.sin(z / 46) + 9 * Math.sin(z / 19), rim = z => 62 + 16 * Math.sin(z / 37) + 8 * Math.sin(z / 13), rise = (x, z) => 2.6 * Math.max(0, Math.abs(x - way(z)) / 34 - .25) * (1 + .5 * Math.sin(x * .11 + z * .07)) + (z < 130 ? 0 : z < 180 ? -(z - 130) * .05 : -2.5);
  for (let z = 0; z < 400; z += w) for (let x = -96; x < 96; x += w) {
    const mid = [x + w / 2, z + w / 2]; if (Math.abs(mid[0]) > rim(mid[1]) || (mid[1] > 300 && mid[1] < 336)) continue; const p = (a, b) => [a, rise(a, b), -b], c = mid[1] > 330 ? ice : mid[1] > 180 && mid[1] < 245 ? wood : mid[1] > 130 && mid[1] < 180 ? sand : mid[1] > 245 ? mix3(land, wood, .5) : land; B.quad(p(x, z), p(x + w, z), p(x + w, z + w), p(x, z + w), mix3(c, mul(c, 1.16), random()), K);
  }
  for (let z = -6; z < 300; z += 4) { const p = (q, s) => [way(q) + s * (2.5 + (z > 250 ? 1.4 : 0)), rise(way(q), q) + .5, -q]; B.quad(p(z, -1), p(z, 1), p(z + 4, 1), p(z + 4, -1), z > 130 && z < 180 && z % 8 === 2 ? [.85, .95, 1] : [.35, .62, .80], [.55, .5, .5]); }
  const dot = (x, y, z, r, c, m = lit) => B.ico([x, y, -z], r, 0, 0, c, m); for (let i = 0; i < 15; i++) dot(way(i * 8.6) + (i % 2 ? 4.6 : -4.6), 2.4, i * 8.6, .85, PAL.lamp); for (let i = 0; i < 26; i++) { const z = rr(184, 242); dot(way(z) + rr(-34, 34), 1.4, z, .4, [.45, .95, .85]); B.ico([way(z) + rr(-46, 46), .5, -z], [2.4, 3.4, 2.4], 0, .2, wood, K); }
  for (let i = 0; i < 90; i++) { const z = 274 + rr(-1, 1) * 23, x = way(z) + rr(-1, 1) * 32 * Math.sqrt(Math.max(.05, 1 - ((z - 274) / 24) ** 2)), h = rr(1.5, 4.5); B.box([x, h / 2 - 1.5, -z], [2.4, h, 2.4], pick([hex("#6b4a5e"), hex("#51405e"), hex("#7a5548")]), 0, K); if (i % 2) dot(x, h - .9, z + 1.4, .5, pick([PAL.lamp, hex("#ff9a4e"), hex("#ff6a5a"), PAL.lamp])); } B.box([way(274), 5, -274], [2.6, 14, 2.6], hex("#a08a5e"), 0, K); dot(way(274), 13, 274, 1.5, PAL.lamp);
  for (let i = 0; i < 24; i++) { const z = rr(338, 396); B.box([rr(-46, 46), -1.8, -z], [2.2, .5, .8], pick(PAL.wood), rr(0, 3), K); }
}
