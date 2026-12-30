// What the storm is built of: clouds first of all, and whatever people have hung up between them.
// Clouds are closed shapes of flat triangles. Every corner carries how deep it lies in a crease (ao) and how high it sits
// in its cloud (sway, .1 at the belly to 1 at the crown); the cloud paint in actors/storm.js makes light out of that.
import { ICO, clamp, hex, lerp, mix3, pick, rr, smooth } from "../maths.js";

export const PAL = {
  cloud: [[.94, .93, .95], [.90, .90, .94], [.97, .95, .94]], rock: ["#6f6a80", "#7d7488", "#5e5d74"].map(hex), snow: ["#f6f2f4", "#e9e8f2"].map(hex),
  wood: ["#a9744a", "#8a5a3c", "#c08a58"].map(hex), dark: hex("#4a3440"), cream: hex("#fff0d9"), roof: ["#d9583f", "#e08a3c", "#3f7d8c", "#c9455a"].map(hex), lamp: hex("#ffcf73"), rope: hex("#b99a6a"), iron: hex("#4b5468"),
  cloth: ["#e8503f", "#f2a33c", "#f6e3bd", "#2f8f9a", "#6a5cc0", "#e77a96", "#4e7fd0", "#f4f0e6"].map(hex),
};

// ---- the sea of clouds is made of heaps: round heads packed against each other, 1 on top of one and 0 in the crease between two
const whole = (i, j, k) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); n = Math.imul(n ^ n >>> 13, 1103515245); return (n ^ n >>> 16) >>> 0; };
export function heap(x, z) {
  const i = Math.floor(x), k = Math.floor(z); let best = 0;
  for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const n = whole(i + a, 77, k + c), dx = i + a + .5 + ((n & 255) / 255 - .5) * .7 - x, dz = k + c + .5 + ((n >>> 8 & 255) / 255 - .5) * .7 - z, r = .74 + .36 * (n >>> 24) / 255, d = (dx * dx + dz * dz) / (r * r); if (d < 1) { const h = Math.sqrt(1 - d) * r; if (h > best) best = h; } }
  return best;
}
/** While fn runs, corners keep the crease and height they were given. */
export function paintCloud(B, fn) { const { ao, sway, jit } = B; B.ao = p => p.ao ?? 1; B.sway = p => p.w ?? .5; B.jit = .02; fn(); B.ao = ao; B.sway = sway; B.jit = jit; }
const mark = (p, ao, w) => { p.ao = ao; p.w = clamp(.1 + .9 * w, .1, 1); return p; };
const white = () => pick(PAL.cloud);

/**
 * Clouds that stand are made of balls: [x, y, z, radius, flatness (1 round, less is flatter), detail]. What lies inside another ball is left out,
 * and corners near a neighbour lie in its crease. low: where the belly is cut off flat. foot, top: heights that count as belly and crown.
 */
export function balls(B, list, { low = -1e9, foot, top, jit = .045, col = white } = {}) {
  foot ??= Math.min(...list.map(q => q[1] - q[3] * (q[4] ?? 1))); top ??= Math.max(...list.map(q => q[1] + q[3] * (q[4] ?? 1)));
  const tris = [];
  list.forEach((q, i) => {
    const [x, y, z, r, k = 1, det = r < 2.6 ? 1 : 2] = q, g = ICO[det], near = list.filter((o, j) => j !== i && Math.hypot(o[0] - x, o[1] - y, o[2] - z) < o[3] + r), turn = rr(0, 6.28), c = Math.cos(turn), s = Math.sin(turn);
    const v = g.v.map(d => {
      const f = r * (1 + rr(-jit, jit)), p = [x + (d[0] * c + d[2] * s) * f, y + d[1] * f * k, z + (d[2] * c - d[0] * s) * f]; let out = r;
      for (const o of near) { const e = (Math.hypot(p[0] - o[0], (p[1] - o[1]) / (o[4] ?? 1), p[2] - o[2]) - o[3]) * (o[4] ?? 1); if (e < out) out = e; }
      if (p[1] < low) p[1] = low + (p[1] - low) * .10;
      p.in = out < -.02 * r; return mark(p, lerp(.30, 1, smooth(-.12, .48, out / Math.min(r, 7))), (p[1] - foot) / (top - foot));
    });
    for (const f of g.f) { const a = v[f[0]], b = v[f[1]], e = v[f[2]]; if (!(a.in && b.in && e.in)) tris.push([a, b, e]); }
  });
  paintCloud(B, () => { for (const [a, b, c] of tris) B.tri(a, b, c, col()); });
}
const around = (n, fn) => { const a0 = rr(0, 6.28); return Array.from({ length: n }, (_, i) => fn(a0 + (i + rr(-.18, .18)) / n * 6.2832, i)); };
/** A fair-weather heap: a big head, shoulders around it, and a flat belly. */
export function cumulus(B, at, R, o = {}) {
  const [x, y, z] = at, wide = rr(.85, 1.25), list = [[x, y + R * .42, z, R * .62], [x + rr(-.2, .2) * R, y + R * rr(.75, .95), z + rr(-.2, .2) * R, R * rr(.34, .46)]];
  list.push(...around(5, a => { const r = R * rr(.34, .52); return [x + Math.cos(a) * R * .72 * wide, y + r * rr(.35, .75), z + Math.sin(a) * R * .60, r]; }));
  if (R > 5) list.push(...around(5, a => { const r = R * rr(.17, .30); return [x + Math.cos(a) * R * 1.12 * wide, y + r * .45, z + Math.sin(a) * R * .95, r]; }), ...around(3, a => { const r = R * rr(.16, .26); return [x + Math.cos(a) * R * .55, y + R * rr(.7, .95), z + Math.sin(a) * R * .5, r]; }));
  balls(B, list, { low: y - R * .05, foot: y - R * .1, ...o });
}
/** A small shred of cloud. */
export function shred(B, at, R) { const [x, y, z] = at, n = 3 + Math.floor(R / 1.4), list = Array.from({ length: n }, (_, i) => { const u = (i / (n - 1) - .5) * 2, r = R * (.62 - .34 * Math.abs(u)) * rr(.8, 1.15); return [x + u * R * 1.35, y + r * rr(.3, .7), z + rr(-.3, .3) * R, r, .85, R > 1.6 ? 2 : 1]; }); balls(B, list, { low: y - R * .06 }); }

// how wide a tower is from foot (0) to crown (1)
export const SHAPES = {
  tower: t => 1.05 - .38 * t + .10 * Math.sin(t * 8), heap: t => Math.sqrt(Math.max(.02, 1 - (t * .97) ** 2)), pillar: t => .55 + .45 * (2 * t - 1) ** 2, fist: t => .62 + .42 * smooth(.35, .85, t),
};
/** A tower of cloud, h high, about R wide. lean: how far its crown stands off, [x, z]. big: how big its balls are. */
export function column(B, at, h, R, { shape = "tower", lean = [0, 0], big = .52, small = 1, anvil = 0, col } = {}) {
  const list = [], wide = SHAPES[shape], off = t => [lean[0] * t * t, lean[1] * t * t]; let y = 0;
  while (y < h - R * .2) {
    const t = y / h, w = R * wide(t), r = Math.max(R * .30, w * big), n = Math.max(3, Math.round(6.2832 * Math.max(.1, w - r * .6) / (r * 1.28))), o = off(t);
    for (const q of around(n, a => { const k = r * rr(.82, 1.18), d = Math.max(0, w - k * .72) * rr(.92, 1.08); return [at[0] + o[0] + Math.cos(a) * d, at[1] + y + rr(-.3, .3) * r, at[2] + o[1] + Math.sin(a) * d, k]; })) list.push(q);
    y += r * 1.12;
  }
  const o = off(1), w = R * wide(1); list.push([at[0] + o[0], at[1] + h - w * .55, at[2] + o[1], w * .82], ...around(4, a => [at[0] + o[0] + Math.cos(a) * w * .62, at[1] + h - w * rr(.55, .8), at[2] + o[1] + Math.sin(a) * w * .62, w * rr(.42, .58)]));
  for (let i = 0; i < small * h / R * 3.2; i++) { const t = rr(.12, .96), a = rr(0, 6.28), q = R * wide(t), e = off(t); list.push([at[0] + e[0] + Math.cos(a) * q * 1.02, at[1] + t * h, at[2] + e[1] + Math.sin(a) * q * 1.02, R * rr(.14, .26)]); }      // buds on its sides
  if (anvil) { const A = R * anvil, Y = at[1] + h; list.push([at[0] + o[0], Y, at[2] + o[1], A * .62, .26, 2], ...around(9, a => [at[0] + o[0] + Math.cos(a) * A * .66, Y + rr(-.02, .05) * A, at[2] + o[1] + Math.sin(a) * A * .66, A * rr(.32, .42), .30, 2]), ...around(6, a => [at[0] + o[0] + Math.cos(a) * w * .8, Y - A * .10, at[2] + o[1] + Math.sin(a) * w * .8, A * .22, .8, 2])); }
  balls(B, list, { foot: at[1], top: at[1] + h + R * .3, col });
}
/** An arch of cloud from one foot over to the other. */
export function arch(B, a, b, rise, thick, { feet = 1.5 } = {}) {
  const list = [], n = Math.round((Math.hypot(b[0] - a[0], b[2] - a[2]) + rise * 1.5) / (thick * .82));
  for (let i = 0; i <= n; i++) { const t = i / n, u = .5 - .5 * Math.cos(t * Math.PI), r = thick * lerp(feet, .92, Math.sin(t * Math.PI) ** .6) * rr(.86, 1.14), y = lerp(a[1], b[1], t) + rise * Math.sin(t * Math.PI) ** .82; const p = [lerp(a[0], b[0], u) + rr(-.14, .14) * r, y + rr(-.12, .12) * r, lerp(a[2], b[2], u) + rr(-.35, .35) * r]; list.push([...p, r]); if (i % 2) list.push([p[0] + rr(-.6, .6) * r, p[1] + rr(.2, .7) * r, p[2] + rr(-.8, .8) * r, r * rr(.36, .55)]); if (i % 3 === 0) list.push([p[0], p[1] - r * .3, p[2] + pick([-1, 1]) * r * .9, r * rr(.4, .6)]); }
  balls(B, list, { foot: Math.min(a[1], b[1]) - thick, top: Math.max(a[1], b[1]) + rise + thick });
}

const between = (p, q, t) => { const m = [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)]; m.ao = lerp(p.ao, q.ao, t); m.w = lerp(p.w, q.w, t); m.on = lerp(p.on, q.on, t); return m; };
/** One triangle of a sheet, cut off cleanly where the sheet is torn. */
function torn(B, a, b, c) {
  const up = [a, b, c].filter(p => p.on > 0).length; if (!up) return; if (up === 3) return B.tri(a, b, c, white());
  while ((up === 1) !== (a.on > 0) || (up === 1 ? false : a.on > 0)) [a, b, c] = [b, c, a];      // turn it until a is the one that differs from the others
  const p = between(a, b, a.on / (a.on - b.on)), q = between(a, c, a.on / (a.on - c.on)), col = white(); if (up === 1) B.tri(a, p, q, col); else { B.tri(p, b, c, col); B.tri(p, c, q, col); }
}

/**
 * A sheet of cloud over the stretch s0 to s1: the sea below, or the ceiling of the storm. y(x, s) gives [height, crease, how high in the cloud, whole], and where whole falls below 0 it is torn open.
 * Rows and columns grow coarser with distance from the course; bands: [[half width, rows per stretch, column width], ...], each with half the rows of the one before.
 */
export function sheet(B, centre, s0, len, y, bands) {
  const out = [], jig = (i, j, k) => (whole(i, j, k) & 1023) / 1023 - .5;
  bands.forEach(([w1, rows, cw], b) => {
    const w0 = b ? bands[b - 1][0] : 0, step = len / rows, cols = Math.round((w1 - w0) / cw), j0 = Math.round(s0 / step);
    const spot = (i, j, side) => {      // i counts outward from the inner edge of the band
      const edge = i === 0 || i === cols; let s = j * step, u = w0 + i * (w1 - w0) / cols; if (!edge) { s += jig(i + b * 97, j, side) * step * .55; u += jig(j, i + b * 97, side + 5) * cw * .55; }
      return [centre(j * step) + side * u, s];
    };
    const corner = (i, j, side) => { const [x, s] = spot(i, j, side), h = y(x, s), p = mark([x, h[0], -(s - s0)], h[1], h[2]); p.on = h[3] ?? 1; return p; };
    for (const side of [-1, 1]) {
      const rowOf = j => { const r = Array.from({ length: cols + 1 }, (_, i) => corner(i, j, side)); if (b < bands.length - 1 && j % 2) { const p = corner(cols, j - 1, side), q = corner(cols, j + 1, side); r[cols] = between(p, q, .5); } return r; };      // on the edge to a coarser band, every other corner lies on its line
      let last = rowOf(j0);
      for (let j = 0; j < rows; j++) { const next = rowOf(j0 + j + 1); for (let i = 0; i < cols; i++) out.push([last[i], last[i + 1], next[i], next[i + 1], (i + j) % 2]); last = next; }
    }
  });
  paintCloud(B, () => { for (const [a, b, c, d, k] of out) { const t = (p, q, r) => torn(B, p, q, r); if (k) { t(a, b, c); t(b, d, c); } else { t(a, b, d); t(a, d, c); } } });
}

/** A mountain top that stands out of the sea of clouds. */
export function peak(B, at, h, r, { snow = .45, sides = 13, rings = 7 } = {}) {
  const key = rr(0, 99), net = [], lean = [rr(-.12, .12) * r, rr(-.12, .12) * r];
  for (let j = 0; j <= rings; j++) { const t = j / rings; net.push(Array.from({ length: sides }, (_, i) => { const a = (i + (j % 2) * .5) / sides * 6.2832, ridge = .74 + .36 * Math.abs(Math.sin(a * 2.5 + key)) + .16 * Math.sin(a * 5 + key * 3 + t * 4), k = r * (1 - t) ** 1.12 * ridge + .05; return [at[0] + Math.cos(a) * k + lean[0] * t, at[1] + h * (t + (t > 0 && t < 1 ? rr(-.035, .035) : 0)), at[2] + Math.sin(a) * k + lean[1] * t]; })); }
  const face = (p, n) => { const y = (p[1] - at[1]) / h, k = y + n[1] * .45 - .30 + Math.sin(p[0] * .7 + p[2] * .9) * .05; return k > snow ? pick(PAL.snow) : mix3(pick(PAL.rock), PAL.snow[1], .12); };
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const k = (i + 1) % sides, a = net[j][i], b = net[j][k], c = net[j + 1][i], d = net[j + 1][k]; if (j % 2) { B.tri(a, b, d, face); B.tri(a, d, c, face); } else { B.tri(a, b, c, face); B.tri(b, d, c, face); } }
}
