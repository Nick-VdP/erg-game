// What stands in the sky of the last world, built from flat triangles that come loose at their edges: cliffs and trees
// of coloured dust, reeds of light, old moons, rings of ice. Somebody painted this who has only ever seen rivers.
import { ICO, R, add, clamp, cross, hex, lerp, mix3, mul, norm, pick, rr, smooth, sub } from "../maths.js";

/** Colours for building, one set for every light. edge: where bank and river meet; tip: what shines on top. */
const set = (edge, sand, mid, far, light, deep, tip, ...grass) => ({ edge: hex(edge), sand: hex(sand), mid: hex(mid), far: hex(far), light: hex(light), deep: hex(deep), tip: hex(tip), grass: grass.map(hex) });
export const PALS = {
  teal: set("#ffdf9a", "#62c9b8", "#2a7f92", "#23417c", "#b4f2de", "#143a60", "#ffe9ac", "#3fbf9e", "#7fdcae", "#2f8fa0"),
  blue: set("#d6e8ff", "#7396ea", "#3c58b8", "#43307f", "#cfdcff", "#1d2c6c", "#fff2c8", "#55c9c6", "#7ba0f2", "#8f7be0"),
  wine: set("#ffcf98", "#c9786a", "#7c3a66", "#432260", "#f6b48c", "#33184a", "#ffe0a4", "#d98672", "#9c4a78", "#e8a870"),
  rose: set("#ffdccb", "#f294a4", "#ba528a", "#5b3186", "#ffcbbf", "#402162", "#fff0d6", "#f2a0b0", "#c066a8", "#ffbf90"),
  amber: set("#ffd684", "#d2914e", "#74607c", "#28467a", "#ffd696", "#182e56", "#ffe9b4", "#e0a850", "#5f8fa8", "#c97a5a"),
  violet: set("#e8d4ff", "#a288ea", "#6a45ae", "#33307c", "#ded0ff", "#2b2260", "#ffeccc", "#b08cf0", "#6fb4e6", "#e28cc8"),
  gold: set("#fff0bc", "#f0b45c", "#c06a48", "#5c3070", "#ffe2a0", "#472050", "#fff4cc", "#f2bc58", "#e58a50", "#d8d078"),
  mint: set("#eaffd6", "#7edcb0", "#2f9a8c", "#264f86", "#d2ffe2", "#17466a", "#fff6c4", "#7ee2a8", "#46bfa8", "#c0e884"),
  ice: set("#f2fbff", "#a8d8f0", "#5a90c8", "#3a4690", "#e6f6ff", "#22356e", "#ffffff", "#a8e0f0", "#7fb0f0", "#c8c0ff"),
  silver: set("#fff4dc", "#a9b4d6", "#66709f", "#3d2f66", "#f0ecff", "#262a54", "#fff4d2", "#b4bce0", "#8f86c0", "#d8c0b0"),
};

/** Whatever build() makes comes apart where keep(place) falls below 1: facets go missing, and some drift about, smaller. */
export function dissolve(B, keep, build, loose = 1.6) {
  const own = Object.hasOwn(B, "tri"), tri = B.tri;
  B.tri = (a, b, c, col, m) => {
    const q = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], k = keep(q);
    if (k >= 1 || R() < k) return tri.call(B, a, b, c, col, m);
    if (R() < .25 + .5 * k) { const f = .25 + .5 * k, o = [rr(-1, 1) * loose * (1 - k), rr(-1, .6) * loose * (1 - k), rr(-1, 1) * loose * (1 - k)], at = p => [q[0] + (p[0] - q[0]) * f + o[0], q[1] + (p[1] - q[1]) * f + o[1], q[2] + (p[2] - q[2]) * f + o[2]]; tri.call(B, at(a), at(b), at(c), col, m); }
  };
  build(); if (own) B.tri = tri; else delete B.tri;
}

// Painted from the light side: pale where it looks up, deep below, with a shine along the upper edges.
const painted = (pal, y0, h, tone = 0) => (q, n) => { const up = Math.abs(n[1]) * (n[1] < 0 ? .3 : 1), t = clamp((q[1] - y0) / h); return mix3(mix3(pal.deep, pal.mid, smooth(0, .55, t + rr(-.12, .12))), mix3(pal.sand, pal.light, clamp(t + tone)), clamp(up * .62 + t * .30 - .12 + tone * .4)); };

/** Reeds with a grain of light on top. */
export function reeds(B, p, h, n, pal, shine = 3) {
  B.sway = q => .28 * clamp((q[1] - p[1]) / h) ** 2;
  for (let i = 0; i < n; i++) {
    const a = R() * 6.28, d = R() * h * .22, b = add(p, [Math.cos(a) * d, -.1, Math.sin(a) * d]), l = [rr(-.16, .16) * h, h * rr(.62, 1.05), rr(-.12, .12) * h], w = h * .020, col = mix3(pick(pal.grass), pal.light, R() * .3), m = add(b, [l[0] * .3, l[1] * .55, l[2] * .3]), t = add(b, l), e = [w, 0, rr(-.6, .6) * w];
    B.tri(sub(b, e), add(b, e), m, col, [.10, 0, .1]); B.tri(sub(m, mul(e, .6)), add(m, mul(e, .6)), t, col, [.28, 0, .1]);
    if (i % 2 === 0) { const r = h * rr(.022, .036); B.tri(add(t, [0, r * 3, 0]), add(t, [-r, 0, r * .4]), add(t, [r, 0, r * .4]), pal.tip, [shine, 0, .4]); B.tri(add(t, [0, -r * 1.6, 0]), add(t, [r, 0, r * .4]), add(t, [-r, 0, r * .4]), pal.tip, [shine, 0, .4]); }
  }
  B.sway = 0;
}
/** Low grass of light, for meadows. */
export function grass(B, p, h, n, pal, wide = 1.4) {
  B.sway = q => .22 * clamp((q[1] - p[1]) / h) ** 2;
  for (let i = 0; i < n; i++) { const b = add(p, [rr(-wide, wide), -.08, rr(-wide, wide)]), l = h * rr(.5, 1.1), lean = rr(-.4, .4) * l, w = l * .055, c = pick(pal.grass); B.tri(add(b, [-w, 0, 0]), add(b, [w, 0, 0]), add(b, [lean, l, rr(-.2, .2) * l]), (q) => (q[1] > b[1] + l * .2 ? mix3(c, pal.light, .25) : c), [.20 + .25 * R(), 0, .1]); }
  B.sway = 0;
}
/** A star the size of a hand or a house: two thin pyramids, base to base, with four short arms. */
export function star(B, p, r, col, m = [3, 0, .5], turn = 0) {
  const c = Math.cos(turn), s = Math.sin(turn), at = (x, y, z) => add(p, [(x * c + z * s) * r, y * r, (-x * s + z * c) * r]), ring = Array.from({ length: 8 }, (_, k) => { const a = k / 8 * 6.283, q = k % 2 ? .24 : .62; return at(Math.cos(a) * q, 0, Math.sin(a) * q); });
  for (let k = 0; k < 8; k++) { B.tri(ring[k], ring[(k + 1) % 8], at(0, 1, 0), col, m); B.tri(ring[(k + 1) % 8], ring[k], at(0, -1, 0), col, m); }
}
/** A cloud of dust, heaped up. */
export function heap(B, p, r, pal, { n = 9, det = 1, flat = .72, base = .3, glow = .06 } = {}) {
  dissolve(B, q => smooth(-.35, base, (q[1] - p[1]) / r) * 1.05, () => {
    for (let i = 0; i < n; i++) { const a = i * 2.4 + R(), d = r * Math.sqrt(i / n) * .95, q = r * rr(.30, .52) * (1 - .45 * i / n), y = r * (.52 * (1 - i / n) + rr(-.05, .12)); B.ico(add(p, [Math.cos(a) * d, y, Math.sin(a) * d * .8]), [q, q * flat, q], det, .13, painted(pal, p[1] - r * .1, r * 1.05, rr(-.12, .12)), [glow, 0, 0]); }
  }, r * .14);
}
/** A tree that is mostly cloud: a bent trunk, and crowns in layers. */
export function tree(B, p, h, pal, { crowns = 3, det = 1 } = {}) {
  const lean = rr(-.22, .22), bend = rr(-.12, .12), at = t => add(p, [h * (lean * t + bend * Math.sin(t * 5)), h * .74 * t, h * .08 * Math.sin(t * 4 + lean * 9)]);
  dissolve(B, q => smooth(-.05, .20, (q[1] - p[1]) / h) + .08, () => {
    B.tube([0, .12, .3, .5, .72, 1].map(at), [.105, .060, .046, .040, .030, .016].map(v => v * h), 6, (q, n) => mix3(pal.deep, pal.mid, clamp(.3 + .5 * (q[1] - p[1]) / h + .3 * n[0])), [0, 0], [.05, 0, 0]);
    for (let k = 0; k < 4; k++) { const t = .45 + k * .13, a = k * 2.2 + lean * 9, e = add(at(t), [Math.cos(a) * h * .24, h * .12, Math.sin(a) * h * .18]); B.tube([at(t), add(mul(add(at(t), e), .5), [0, h * .01, 0]), e], [.022 * h, .015 * h, .008 * h], 4, pal.mid, [0, 0], [.05, 0, 0]); }
  }, h * .05);
  for (let k = 0; k < crowns; k++) {
    const t = lerp(.60, 1.02, k / Math.max(1, crowns - 1)), a = k * 2.5 + lean * 7, off = k === crowns - 1 ? 0 : h * .20, c = add(at(Math.min(1, t)), [Math.cos(a) * off, h * (t > 1 ? .05 : .03), Math.sin(a) * off * .7]), w = h * lerp(.27, .20, k / crowns);
    dissolve(B, q => smooth(1.30, .72, Math.hypot(q[0] - c[0], (q[1] - c[1]) * 1.5, q[2] - c[2]) / w), () => { for (let i = 0; i < 5; i++) { const b = i * 1.257 + a, d = i ? w * .52 : 0, q = w * rr(.42, .58); B.ico(add(c, [Math.cos(b) * d, rr(-.06, .10) * w + (i ? 0 : w * .16), Math.sin(b) * d * .85]), [q, q * .60, q], det, .14, painted(pal, c[1] - w * .4, w, rr(-.1, .15)), [.09, 0, 0]); } }, w * .22);
    for (let i = 0; i < 5; i++) star(B, add(c, [rr(-1, 1) * w, rr(-.75, -.35) * w, rr(-.8, .8) * w]), h * rr(.007, .013), pal.tip, [3.4, 0, .5], R() * 6);
  }
}
/** A bit of ground that floats by itself: flat on top, going to pieces below. */
export function isle(B, p, r, pal) {
  const n = 9, turn = R() * 6, ring = (y, w) => Array.from({ length: n }, (_, k) => { const a = turn + k / n * 6.283, d = r * w * rr(.84, 1.14); return [p[0] + Math.cos(a) * d, p[1] + y * r + rr(-.03, .03) * r, p[2] + Math.sin(a) * d]; });
  dissolve(B, q => smooth(-1.25, -.35, (q[1] - p[1]) / r) + .05, () => { B.loft([ring(-1.15, .12), ring(-.62, .52), ring(-.22, .88), ring(0, 1)], (q, m) => mix3(pal.deep, pal.mid, clamp(1.1 + (q[1] - p[1]) / r + rr(-.1, .1))), [0, 0], [.05, 0, 0]); const top = ring(0, 1); B.fan(top, p, mix3(pal.sand, pal.grass[0], .5), [.10, 0, 0]); }, r * .3);
}
/** Rock of dust in layers that dip to one side, cut by gullies, with light lying on some of its ledges. It stands on nothing. */
export function crag(B, p, h, r, pal, { levels = 6, sides = 13, lean = 0, base = .34 } = {}) {
  let ox = 0, oz = 0, y = 0; const turn = R() * 6, dip = rr(0, 6.28), steep = rr(.12, .30), gully = Array.from({ length: sides }, (_, k) => (k % 2 ? rr(.92, 1.2) : rr(.66, .94))), rings = [], tones = [], thick = Array.from({ length: levels }, () => rr(.5, 1.6)), all = thick.reduce((a, b) => a + b, 0);
  const ring = (y, w, up) => Array.from({ length: sides }, (_, k) => { const a = turn + (k + rr(-.12, .12)) / sides * 6.283, d = w * gully[k] * rr(.95, 1.05); return [p[0] + ox + Math.cos(a) * d, p[1] + y + up * steep * w * Math.cos(a - dip) + rr(-.02, .02) * h, p[2] + oz + Math.sin(a) * d * .86]; });
  rings.push(ring(0, r * .5, 0)); tones.push(0);
  for (let i = 0; i < levels; i++) { const t = y / h, q = r * lerp(1.06, .46, t ** .8) * rr(.84, 1.12), dy = thick[i] / all * h; rings.push(ring(y + dy * .08, q, Math.min(1, t * 3)), ring(y + dy * .9, q * rr(.82, .95), Math.min(1, t * 3 + .4))); tones.push(t + .02, t + dy / h * .9); y += dy; ox += lean * dy + rr(-.05, .05) * r; oz += rr(-.05, .05) * r; }
  dissolve(B, k => smooth(-.02, base, (k[1] - p[1]) / h) + .04, () => {
    for (let i = 0; i < rings.length - 1; i++) { const ledge = i % 2 === 0, t = tones[i]; for (let k = 0; k < sides; k++) { const n = (k + 1) % sides, band = mix3(mix3(pal.deep, pal.mid, smooth(0, .5, t)), mix3(pal.mid, pal.sand, .7), smooth(.35, 1, t) * .8), lit = ledge && i && R() < .55; B.quad(rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k], ledge ? (lit ? mix3(pal.sand, pal.light, t) : mix3(pal.mid, pal.sand, t)) : mix3(mul(band, k % 2 ? 1.12 : .74), pick([pal.deep, pal.sand, pal.mid]), .16 * R()), lit ? [.24, 0, .1] : [.03 + .06 * t, 0, 0]); } }
    const top = rings.at(-1), c = mul(top.reduce(add, [0, 0, 0]), 1 / sides); B.fan(top, add(c, [0, h * .03, 0]), mix3(pal.sand, pal.light, .6), [.16, 0, .1]);
  }, r * .18);
}
/** Whatever build() makes, upside down: it hangs from height y as it would stand on it. */
export function hanging(B, y, build) {
  const tri = B.tri, flip = q => [q[0], 2 * y - q[1], q[2]];
  B.tri = (a, b, c, col, m) => tri.call(B, flip(a), flip(b), flip(c), typeof col === "function" ? (q, n) => col(flip(q), [n[0], -n[1], n[2]]) : col, m); build(); delete B.tri;
}
/** A bridge nobody built, right over the river. */
export function arch(B, x0, x1, y0, rise, r, pal, z) {
  const n = 13, S = 7, rings = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = Math.PI * t, x = lerp(x0, x1, .5 - .5 * Math.cos(a)), y = y0 + rise * Math.sin(a) ** .8, w = r * (1 + 1.3 * Math.abs(t * 2 - 1) ** 3) * rr(.86, 1.14), dir = [Math.sin(a), Math.cos(a) * rise / Math.abs(x1 - x0) * 2, 0], u = norm(cross(dir, [0, 0, 1])); return Array.from({ length: S }, (_, k) => { const b = k / S * 6.283 + i * .1, d = w * rr(.86, 1.14); return [x + u[0] * Math.cos(b) * d, y + u[1] * Math.cos(b) * d, z + Math.sin(b) * d * 1.15]; }); });
  dissolve(B, q => smooth(y0 - 1, y0 + rise * .30, q[1]) + .05, () => B.loft(rings, painted(pal, y0, rise + r * 1.4), [0, 0], [.07, 0, 0]), r * .5);
  for (let i = 0; i < 9; i++) { const t = rr(.2, .8), a = Math.PI * t, x = lerp(x0, x1, .5 - .5 * Math.cos(a)), y = y0 + rise * Math.sin(a) ** .8 - r, l = rr(1, 5); B.sway = q => .10 * clamp((y - q[1]) / 5); B.tri([x - .05, y + .5, z], [x + .05, y + .5, z], [x, y - l, z], pal.grass[0], [.3, 0, .1]); star(B, [x, y - l - .2, z], rr(.12, .24), pal.tip, [3.2, 0, .5]); B.sway = 0; }
}
/** Stars that fall like water, in threads of different light. gloss 1 tells the paint to let light run down them. over: it runs over an edge first, nearly level, before it falls. */
export function fall(B, a, b, drop, pal, { bow = 1.6, foot = 1, over = false } = {}) {
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / .8)), rows = Math.max(5, Math.round(drop / 1.9)), side = norm(cross(sub(b, a), [0, 1, 0]));
  const at = (i, j) => { const u = i / n, v = j / rows, q = mix3(a, b, .5 + (u - .5) * (1 + .22 * foot * v)), out = bow * (over ? v ** .55 : Math.sqrt(v)), y = over ? v ** 1.9 : v * v * .45 + v * .55, edge = i % n ? .1 : .02; return add(q, [side[0] * out + rr(-edge, edge), -drop * y, side[2] * out + rr(-edge, edge)]); }, grid = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: rows + 1 }, (_, j) => at(i, j)));
  const thread = Array.from({ length: n }, () => [mix3(pick([pal.light, pal.sand, pal.sand, pal.mid]), pal.tip, .35 * R()), .08 + .34 * R() ** 2, rr(.62, 1.5)]);
  dissolve(B, q => 1.15 - .8 * smooth(.35, 1, (a[1] - q[1]) / drop), () => { for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) if (j / rows < thread[i][2]) B.quad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1], mul(thread[i][0], rr(.85, 1.1)), [thread[i][1], 1, .1]); }, 1.5);
}
/** One of the shapes she once had, lying about. part: how much of her there is, from a thin slice (.06) to nearly all. It faces +z. */
export function oldMoon(B, p, r, part, turn, tilt, pal) {
  const c = Math.cos(turn), s = Math.sin(turn), ct = Math.cos(tilt), st = Math.sin(tilt), put = q => { const x = q[0] * ct - q[1] * st, y = q[0] * st + q[1] * ct; return add(p, [(x * c + q[2] * s) * r, y * r, (-x * s + q[2] * c) * r]); };
  const V = 12, W = Math.max(2, Math.round(part * 11)), inner = th => Math.cos(Math.PI * part) * Math.sin(th), pits = Array.from({ length: 9 }, () => [rr(-.8, .9), rr(-.8, .8), rr(.09, .26)]), dusk = mix3([.40, .36, .58], pal.mid, .3), pale = mix3([.97, .93, .86], pal.light, .2);
  const pane = (a, b, d) => { const m = mul(add(add(a, b), d), 1 / 3), y = Math.sqrt(Math.max(.001, 1 - m[1] * m[1])), u = clamp((m[0] - Math.cos(Math.PI * part) * y) / Math.max(.02, y * (1 - Math.cos(Math.PI * part)))); let k = rr(.90, 1.06); for (const q of pits) { const l = Math.hypot(m[0] - q[0], m[1] - q[1]) / q[2]; k *= l < 1 ? .72 : l < 1.3 ? 1.06 : 1; } B.tri(put(a), put(b), put(d), mul(mix3(dusk, pale, smooth(-.1, .8, u)), k), [.20 + .26 * u, 0, .2]); };      // many small panes, as she has: palest at the rim, dusky where she was cut
  const at = (i, j, back) => { const th = Math.PI * (i + (i % V ? rr(-.10, .10) : 0)) / V, x0 = inner(th), x1 = Math.sin(th), x = lerp(x0, x1, clamp(j / W + (j % W ? rr(-.05, .05) : 0))), y = Math.cos(th), z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return [x, y, back ? -z * .28 : z * .62]; };
  for (const back of [0, 1]) { const g = Array.from({ length: V + 1 }, (_, i) => Array.from({ length: W + 1 }, (_, j) => at(i, j, back))); for (let i = 0; i < V; i++) for (let j = 0; j < W; j++) { const a = g[i][j], b = g[i + 1][j], c = g[i + 1][j + 1], d = g[i][j + 1]; if (back) B.quad(put(a), put(b), put(c), put(d), pal.mid, [.12, 0, 0]); else if ((i + j) % 2) { pane(a, b, c); pane(a, c, d); } else { pane(a, b, d); pane(b, c, d); } } }
  for (let i = 0; i < V; i++) { const a = at(i, 0, 0), b = at(i + 1, 0, 0), d = at(i, 0, 1), e = at(i + 1, 0, 1); B.quad(put(a), put(b), put(e), put(d), pal.sand, [.18, 0, 0]); }      // where she was cut
}
/** A hoop of ice to row through: broken pieces on a circle, and a thin clear rim that rings. Stands at the origin, across the way. */
export function hoop(B, r, pal, n = 30) {
  for (let i = 0; i < n; i++) { const a = (i + rr(-.3, .3)) / n * 6.283, d = r * rr(.985, 1.05), w = rr(.35, 1.1) * r / 15, l = r * .11 * rr(.6, 1.2), c = [Math.cos(a) * d, Math.sin(a) * d, rr(-.6, .6)], u = [Math.cos(a), Math.sin(a), 0], v = [-u[1], u[0], 0], q = (x, y, z) => add(c, add(add(mul(v, x * l), mul(u, y * w)), [0, 0, z * w])); const t = [q(-1, 0, 0), q(1, rr(-.2, .2), 0)], m = [q(0, 1, rr(-.2, .2)), q(rr(-.3, .3), 0, 1), q(0, -1, 0), q(rr(-.3, .3), 0, -1)]; for (const e of t) for (let k = 0; k < 4; k++) B.tri(e, m[k], m[(k + 1) % 4], mix3(pal.sand, pal.light, R()), [.34, .8, .1]); }
}
export function rim(B, r, col) { const n = 64, at = (k, d, z) => [Math.cos(k / n * 6.283) * d, Math.sin(k / n * 6.283) * d, z]; for (let k = 0; k < n; k++) { B.quad(at(k, r * .965, .12), at(k + 1, r * .965, .12), at(k + 1, r * .985, 0), at(k, r * .985, 0), col, [1, 0, .6]); B.quad(at(k, r * .965, .12), at(k + 1, r * .965, .12), at(k + 1, r * .95, 0), at(k, r * .95, 0), col, [.5, 0, .6]); } }
/** The hard part of a comet. */
export function head(B, r, col, core) { B.ico([0, 0, 0], r, 1, .20, (q, n) => mix3(col, core, clamp(n[2] * -.4 + .4 + rr(-.1, .1))), [.9, .3, .3]); B.ico([0, 0, 0], r * .72, 1, .12, core, [4.5, 0, .5]); }
export { ICO };

/** The old rower, sitting. In metres, hips at the origin, facing +z, legs hanging. part: "body", "head" (from the neck) or "arm" (the right one, from the shoulder, along +z). */
export function elder(B, part = "body") {
  const coat = hex("#6f93a8"), coatD = hex("#55788e"), wool = hex("#c9503c"), legs = hex("#5b4c4a"), boot = hex("#7a4a30"), skin = hex("#d9a07c"), hair = hex("#f4f1ea"), hand = hex("#d09a78"), E8 = (y, z, a, b, n = 8) => Array.from({ length: n }, (_, k) => { const t = (k + .5) / n * 6.283; return [Math.cos(t) * a, y, z + Math.sin(t) * b]; });
  if (part === "arm") { B.tube([[0, 0, 0], [.03, -.05, .17], [.01, -.02, .31]], [.074, .064, .052], 6, coat, [1, 1]); B.tube([[.01, -.02, .30], [0, .0, .50]], [.050, .042], 6, coat, [1, 0]); B.ico([0, .01, .55], [.045, .035, .055], 1, .05, hand); return; }
  if (part === "head") {
    B.tube([[0, -.05, -.01], [0, .06, .01]], [.062, .058], 7, skin, [0, 0]); B.loft([E8(.04, .02, .055, .07), E8(.08, .025, .088, .10), E8(.16, .02, .102, .112), E8(.25, .01, .102, .108), E8(.31, .0, .080, .088)], skin, [1, 1]);
    B.tri([-.02, .14, .125], [.02, .14, .125], [0, .15, .175], mul(skin, .85)); B.tri([-.02, .14, .125], [0, .21, .12], [0, .15, .175], skin); B.tri([.02, .14, .125], [0, .21, .12], [0, .15, .175], skin); for (const s of [-1, 1]) { B.box([s * .042, .195, .118], [.020, .022, .012], hex("#2b1c1c"), s * .3); B.box([s * .044, .232, .120], [.050, .018, .016], hair, s * .3); }
    B.loft([E8(.12, -.045, .108, .085), E8(.20, -.030, .122, .105), E8(.28, -.012, .120, .112), E8(.34, -.005, .085, .090), E8(.365, -.005, .03, .03)], hair, [1, 1]); for (let i = 0; i < 9; i++) { const a = 3.4 + i * .36; B.ico([Math.cos(a) * .10, rr(.16, .30), Math.sin(a) * .10 - .01], rr(.028, .042), 0, .2, hair); }
    return;
  }
  B.loft([E8(-.05, 0, .19, .16), E8(.06, 0, .20, .165), E8(.24, .0, .195, .145), E8(.42, .02, .215, .140), E8(.53, .04, .205, .125), E8(.60, .05, .13, .10), E8(.63, .055, .08, .075)], (q, n) => (q[1] < .1 ? coatD : coat), [1, 1]);
  B.tube([[0, .60, .055], [0, .66, .06]], [.105, .085], 8, wool, [1, 1]); B.loft([[[-.05, .60, .15], [.03, .60, .155], [.03, .59, .17], [-.05, .59, .17]], [[-.07, .36, .165], [.01, .36, .17], [.01, .355, .185], [-.07, .355, .185]]], wool, [1, 1]);
  for (const s of [-1, 1]) { B.tube([[s * .09, .02, .04], [s * .115, .045, .44]], [.098, .082], 7, coatD, [1, 1]); B.tube([[s * .115, .045, .42], [s * .12, -.20, .47], [s * .12, -.40, .455]], [.076, .062, .055], 6, legs, [1, 0]); B.loft([[[s * .12 - .05, -.38, .40], [s * .12 + .05, -.38, .40], [s * .12 + .05, -.38, .51], [s * .12 - .05, -.38, .51]], [[s * .12 - .052, -.48, .40], [s * .12 + .052, -.48, .40], [s * .12 + .048, -.48, .62], [s * .12 - .048, -.48, .62]]], boot, [1, 1]); }
  B.tube([[-.215, .50, .03], [-.27, .27, .08], [-.17, .11, .30]], [.076, .064, .050], 6, coat, [1, 1]); B.ico([-.15, .105, .345], [.048, .035, .055], 1, .05, hand);      // one hand on the knee
}
/** The lantern on its post, at the origin. part: "post" or "light". */
export function lantern(B, part) {
  const y = 2.5, r6 = (h, r) => Array.from({ length: 6 }, (_, k) => { const a = k / 6 * 6.283; return [Math.cos(a) * r, y + h, Math.sin(a) * r]; }), iron = hex("#4a4650");
  if (part === "light") { B.loft([r6(-.42, .13), r6(-.05, .16)], hex("#ffae4a"), [1, 1], [3.2, 0, .7]); return; }
  B.tube([[-.5, -1.6, 0], [-.5, 2.75, 0]], .075, 6, hex("#8a6248"), [0, 1]); B.tube([[-.52, 2.6, 0], [0, 2.62, 0]], .035, 4, iron, [1, 1]); B.loft([r6(-.05, .20), r6(.08, .05)], iron, [1, 1]); B.loft([r6(-.48, .17), r6(-.42, .17)], iron, [1, 1]);
}
