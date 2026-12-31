// The architecture of the storm: walls in layers with overhanging lips, halls with ribs, towers, bridges, pillars that open
// like fans, doors. A cloud is a skin: rows of corners, pushed out into round heads, with flat triangles between them.
// Every corner carries how deep it lies in a crease (ao) and how high it sits in its cloud (sway, .1 at the belly to 1 at the
// crown); the cloud paint in actors/storm.js makes light out of that.
import { clamp, cross, lerp, mix3, noise, norm, pick, rr, smooth, sub } from "../maths.js";

export const CLOUD = [[.94, .93, .95], [.90, .90, .94], [.97, .95, .94]];
const whole = (i, j, k) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); n = Math.imul(n ^ n >>> 13, 1103515245); return (n ^ n >>> 16) >>> 0; };
const jig = (i, j, k) => (whole(i, j, k) & 1023) / 1023 - .5;      // -.5 to .5, always the same for the same corner, so that neighbours fit
/** Heads packed against each other: 1 on top of one and 0 in the crease between two. at, if given, takes where on its head the place lies: [across, along], as a share of its size, and how large it is. */
export function heap(x, z, at = null) {
  const i = Math.floor(x), k = Math.floor(z); let best = 0;
  for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const n = whole(i + a, 77, k + c), dx = i + a + .5 + ((n & 255) / 255 - .5) * .7 - x, dz = k + c + .5 + ((n >>> 8 & 255) / 255 - .5) * .7 - z, r = .74 + .36 * (n >>> 24) / 255, d = (dx * dx + dz * dz) / (r * r); if (d < 1) { const h = Math.sqrt(1 - d) * r; if (h > best) { best = h; if (at) { at[0] = -dx / r; at[1] = -dz / r; at[2] = r; } } } }
  return best;
}
const on = [0, 0, 0];
/**
 * Large heads with small ones on top: [how far out, how deep in the crease, and how far to push the place across and along]. That push makes a dent in a
 * wall into a real head, round from the side as well, with a crease that goes in behind it. round: how far. Little for the soft walls of a canyon, all of it for a heap.
 */
export function heads(u, v, big, round = .2) {
  on[2] = 0; const flat = heap(u / big, v / big, on), q = Math.min(1, Math.hypot(on[0], on[1])), a = lerp(flat, on[2] * (Math.cos(q * 1.8) + .227) / 1.227, round), b = heap(u / big * 2.5 + 7, v / big * 2.5 + 3), push = q > .01 && on[2] ? (Math.sin(q * 1.8) / q - 1) * on[2] * big * .62 * round : 0;
  return [a + .40 * b * (.35 + a), lerp(.34, 1, smooth(.10, .78, a)) * lerp(.66, 1, smooth(.05, .62, b)), on[0] * push, on[1] * push];
}

/** While fn runs, corners keep the crease and height they were given. */
export function paintCloud(B, fn) { const { ao, sway, jit } = B; B.ao = p => p.ao ?? 1; B.sway = p => p.w ?? .5; B.jit = .02; fn(); B.ao = ao; B.sway = sway; B.jit = jit; }
export const mark = (p, ao, w, on = 1) => { p.ao = ao; p.w = clamp(.1 + .9 * w, .1, 1); p.on = on; return p; };
let dyed = [1, 1, 1]; export const white = () => { const c = pick(CLOUD); return [c[0] * dyed[0], c[1] * dyed[1], c[2] * dyed[2]]; };
/** Storm clouds are darker stuff. For everything built after this, until it is called again. */
export const dye = c => { dyed = c; };

export const between = (p, q, t) => mark([lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)], lerp(p.ao, q.ao, t), 0, lerp(p.on, q.on, t));
const mid = (p, q, t) => { const m = between(p, q, t); m.w = lerp(p.w, q.w, t); return m; };
/** One triangle of a skin, cut off cleanly where the cloud is torn (on below 0). */
export function torn(B, a, b, c, col = white, m) {
  const up = (a.on > 0) + (b.on > 0) + (c.on > 0); if (!up) return; if (up === 3) return B.tri(a, b, c, col(), m);
  while ((up === 1) !== (a.on > 0)) [a, b, c] = [b, c, a];      // turn it until a is the one that differs from the others
  const p = mid(a, b, a.on / (a.on - b.on)), q = mid(a, c, a.on / (a.on - c.on)), k = col(); if (up === 1) B.tri(a, p, q, k, m); else { B.tri(p, b, c, k, m); B.tri(p, c, q, k, m); }
}
/** The skin over rows of corners. keep(j, i): false for a patch that nobody will ever see. soft: how far the light forgets the single triangle and follows the round shape under it; without that a cloud looks like rock. */
export function skin(B, rows, { keep = null, col = white, m, soft = .66 } = {}) {
  const J = rows.length - 1, I = rows[0].length - 1, near = (j, i) => rows[clamp(j, 0, J)][clamp(i, 0, I)], round = rows.map((r, j) => r.map((_, i) => norm(cross(sub(near(j, i + 1), near(j, i - 1)), sub(near(j + 1, i), near(j - 1, i))))));
  const face = (a, b, c, na, nb, nc) => { let k = B.N.length; torn(B, a, b, c, col, m); for (; k < B.N.length; k += 12) { const n = norm([0, 1, 2].map(e => B.N[k + e] / 127 * (1 - soft) + (na[e] + nb[e] + nc[e]) / 3 * soft)); for (let q = 0; q < 12; q += 4) for (let e = 0; e < 3; e++) B.N[k + q + e] = n[e] * 127; } };
  paintCloud(B, () => { for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { if (keep && !keep(j, i)) continue; const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i], d = rows[j + 1][i + 1], A = round[j][i], E = round[j][i + 1], C = round[j + 1][i], D = round[j + 1][i + 1]; if ((i + j) % 2) { face(a, b, c, A, E, C); face(b, d, c, E, D, C); } else { face(a, b, d, A, E, D); face(a, d, c, A, D, C); } } });
}
/** Threads that the wind pulls out of an edge from p to q. away: the way they point. */
function threads(B, p, q, away, long) {
  const t = rr(.2, .8), c = [0, 1, 2].map(k => lerp(p[k], q[k], t) + away[k] * long * rr(.5, 1.2) + rr(-.25, .25) * long), tip = mark(c, .95, 0); tip.w = lerp(p.w, q.w, .5); B.tri(p, q, tip, white());
}

// ---- walls beside the way, in layers. Each layer has a rounded face, a sharp lip and a dark underside; wind has drawn the lines
/**
 * One side of a canyon over the stretch from s0. side: -1 left, 1 right. centre(s), line(s): how far from the middle its lips may come at most; foot(s), tall(s): where it begins and how high it is;
 * layers; nose: how far the lips stand out; back: how far each layer stands behind the one below; puff, big: how far its heads bulge and how large they are; on(s): below 0 there is no wall; rim: how far its top runs back.
 */
export function cliff(B, s0, len, side, { centre, line, foot, tall, layers = 3, nose = 8, back = 4, puff = 3, big = 8, step = 1.34, wave = .55, on = () => 1, rim = 30, key = 0, wisps = .3, soft = .66 }) {
  const n = Math.round(len / step), rows = [], lips = [], N = Math.max(8, Math.round((tall(s0) + tall(s0 + len)) / 2 / layers / 1.7)); step = len / n; const j0 = Math.round(s0 / step);
  for (let j = 0; j <= n; j++) {
    const J = j0 + j, s = J * step, y0 = foot(s), H = tall(s), o = on(s), row = [], x0 = centre(s), cut = k => (k <= 0 ? 0 : k >= layers ? 1 : (k + wave * (noise(s / 66 + k * 7.3 + key, k * 3.1 + side) - .5) * 2) / layers);
    const put = (u, y, ds, ao, w, id) => { const p = mark([x0 + side * (line(s) + u + jig(J, id, 3) * step * .16), y + jig(J, id, 5) * step * .16, -(s + ds + jig(J, id, 7) * step * .4 - s0)], ao, w, o); row.push(p); return p; };
    for (let k = 0; k < layers; k++) {
      const a = cut(k), b = cut(k + 1), reach = nose * smooth(.18, .85, noise(s / 31 + k * 11.7 + key, side * 5 + k * 2.3)), rough = smooth(.30, .62, noise(s / 44 + k * 5.1, key + side * 3 + k));
      for (let i = 0; i < N; i++) { const q = i ? .06 + .94 * (i - 1) / (N - 1) : 0, f = i ? 1 - .66 * smooth(.30, 1.04, q) : .08, y = y0 + H * lerp(a, b, q), [h, c, ds, dy] = heads(s + k * 13, y * 1.1 + k * 31 + key * 9, big), p = put(nose + back * k - reach * f - puff * lerp(.9, 1.25, rough) * h * (.45 + .55 * f), y + (i > 1 ? .30 * puff * h + dy : 0), i > 1 ? ds : 0, i ? c ** 1.2 * lerp(.75, 1, f) * lerp(.62, 1.2, noise(s / 13 + k * 7, y / 7 + key)) : .34, (y - y0) / H, k * (N + 1) + i); if (i === 1 && k) (lips[k] ??= []).push(p); }
    }
    const u1 = nose + back * (layers - 1); [[2, 1.2], [6, 3], [11, 4], [18, 4], [rim, -2]].forEach(([u, dy], i) => { const [h, c] = heads(s + 40, u + key * 5, big * 1.1); put(u1 + u, y0 + H + dy + (i < 4 ? puff * 1.1 * h : 0) - 1, 0, c, 1, 900 + i); });
    rows.push(row);
  }
  skin(B, rows, { soft });
  if (wisps) paintCloud(B, () => { for (const lip of lips) if (lip) for (let j = 0; j + 1 < lip.length; j++) if (lip[j].on > 0 && lip[j + 1].on > 0 && rr(0, 1) < wisps) threads(B, lip[j], lip[j + 1], [-side * .8, -.35, rr(-.9, .3)], rr(1.4, 4.2)); });
}

// ---- halls: a vault over the way, with a rib every so often, like the inside of something very large
/** centre(s), mid(s): the axis; wide(s), high(s): how far to the sides and up; low: how far down its sides reach; on(s, a): below 0 it is open (a: 0 right, 1.57 above, 3.14 left); ribs: how far apart. */
export function vault(B, s0, len, { centre, mid, wide, high, low, ribs = 25, depth = 5, on = () => 1, step = 1.34, sides = 64, key = 0 }) {
  const n = Math.round(len / step), rows = []; step = len / n; const j0 = Math.round(s0 / step), A0 = -.62, A1 = Math.PI + .62, spot = i => (i + .30 * jig(i, 5, 11 + key)) * ribs;
  for (let j = 0; j <= n; j++) {
    const J = j0 + j, s = J * step, x0 = centre(s), y0 = mid(s), W = wide(s), H = high(s), row = [], i0 = Math.floor(s / ribs); let rib = 0, minor = 0;
    for (let i = i0 - 1; i <= i0 + 2; i++) { const d = s - spot(i); rib += Math.exp(-((d / 3.1) ** 2)) * (.75 + .5 * (jig(i, 9, 2) + .5)); const e = s - (spot(i) + spot(i + 1)) / 2; minor += .30 * Math.exp(-((e / 2.2) ** 2)); }
    for (let i = 0; i <= sides; i++) {
      const a = lerp(A0, A1, i / sides), c = Math.cos(a), z = Math.sin(a), up = Math.max(0, z), D = z < 0 ? low : H, arc = a * (W + H) * .5;
      const [h, cr, ds, da] = heads(s + 90, arc + key * 50, 9), flow = Math.sin(a * 11 + s * .07 + 3 * noise(s / 40, a * 1.3 + key)) * (1 - up) * 1.1, loose = 1 + .22 * (noise(s / 58 + key, a * .9 + 4) - .5) * 2;
      const inward = (rib + minor) * depth * lerp(1.05, .75, up) * (.7 + .4 * h) + (1 - .6 * Math.min(1, rib)) * h * lerp(4.8, 5, up) + flow, e = a + (i && i < sides ? da * 2 / (W + H) : 0), ce = Math.cos(e), ze = Math.sin(e), X = Math.sign(ce) * Math.abs(ce) ** .72, Y = Math.sign(ze) * Math.abs(ze) ** .86;
      const p = [x0 + X * (W * loose - inward * Math.abs(c) ** .5) + jig(J, i, 3) * .3, y0 + Y * (D * loose - (z > 0 ? inward : 0)) + jig(J, i, 4) * .3, -(s + ds - s0) + jig(J, i, 6) * step * .2]; row.push(mark(p, lerp(.42, 1, Math.min(1, rib + minor * .8)) * (.55 + .45 * cr) * lerp(.52, 1.25, noise(s / 11 + key, arc / 8)), .16 + .5 * Math.min(1, rib) + .22 * cr * (1 - up) + .1 * h, on(s, a)));
    }
    rows.push(row);
  }
  skin(B, rows);
}

// ---- clouds that stand by themselves, turned like on a wheel. [how wide, how high, how rough], from the foot up
const BODY = {
  tower: [[.86, 0, .6], [1.02, .07, 1], [.90, .28, 1], [1.0, .44, 1.1], [.84, .60, 1], [.90, .74, 1.2], [.70, .90, 1.2], [.36, 1.0, 1], [0, 1.03, .5]],
  heap: [[.55, .02, 0], [1.02, 0, .2], [1.10, .10, .8], [1.02, .32, 1.2], [.84, .56, 1.3], [.60, .80, 1.3], [.28, .97, 1.1], [0, 1.02, .6]],
  anvil: [[.95, 0, .6], [.80, .10, .9], [.64, .30, 1], [.62, .48, 1.1], [.76, .62, 1.1], [1.08, .73, 1.1], [1.52, .82, 1], [2.0, .89, .8], [2.34, .935, .5], [2.30, .975, .5], [1.86, 1.01, .7], [1.34, 1.04, .9], [.98, 1.08, 1.1], [.72, 1.14, 1.2], [.36, 1.20, 1.1], [0, 1.22, .5]],
  shelf: [[0, -.34, .8], [.40, -.40, 1.4], [.78, -.30, 1.4], [1.04, -.08, 1.2], [1.14, .16, 1.1], [1.02, .42, 1.2], [.74, .62, 1.2], [.38, .74, 1], [0, .78, .6]],
};
/**
 * at: its foot. h: how high, R: how wide. lean: how far its crown stands off, [x, z]. big: how large its heads are; puff: how far they bulge; flat: how much narrower it is along the way; drift: how far the wind has blown its anvil to one side; round: how round its heads are, see heads().
 * seen(normal): false for sides nobody will ever see.
 */
export function mass(B, at, h, R, { body = "tower", lean = [0, 0], big = Math.max(2.4, R * .72), puff = big * .52, cell = clamp(R * .15, 1.1, 2.7), seen = null, m, col, sides, flat = 1, drift = 0, round = .35, key = Math.floor(rr(0, 999)) } = {}) {
  const P = BODY[body], n = sides ?? clamp(Math.round(6.283 * R / cell), 10, 84), turn = rr(0, 6.28), rows = [], w0 = rr(0, 6), w1 = rr(0, 6), top = P.at(-1)[1], foot = Math.min(...P.map(p => p[1])), list = [];
  P.forEach((p, i) => { if (!i) return list.push(p); const o = P[i - 1], k = Math.max(1, Math.round(Math.hypot((p[0] - o[0]) * R, (p[1] - o[1]) * h) / (cell * 1.25))); for (let e = 1; e <= k; e++) list.push([0, 1, 2].map(c => lerp(o[c], p[c], e / k))); });
  list.forEach(([r, t, rough], j) => {
    const row = [], off = t * t, blown = body === "anvil" && t > .8 ? Math.max(0, r - .9) : 0; for (let i = 0; i <= n; i++) {
      const k = i % n, a = turn + (k + .3 * jig(k, j, key)) / n * 6.283, wide = R * r * (rough ? .86 : 1) * (1 + .10 * Math.sin(a * 2 + w0 + t * 2) + .07 * Math.sin(a * 3 + w1 - t * 3)), [H, c, da, dt] = heads(a * R * .9 + key, t * h + key * 3, big, round), b = a + (rough ? da / Math.max(R * .9, 1) : 0), out = wide + puff * rough * H * Math.min(1, r * 2.2) + (rough === 0 ? jig(k, j, key + 5) * R * .16 : 0) + blown * R * (.34 * Math.cos(a) * Math.sign(drift) + .62 * (noise(a * 1.9 + key, key) - .5) + .34 * (noise(a * 5.3 + key, 7) - .5) + .16 * jig(k, 3, key)), y = at[1] + t * h + (rough ? dt * Math.min(1, r * 1.6) : 0) + puff * rough * H * (1 - Math.min(1, r * 1.1)) * .9;
      row.push(mark([at[0] + lean[0] * off + drift * blown * R * .32 + Math.cos(b) * out, y + jig(k, j, key + 9) * cell * .25, at[2] + lean[1] * off + Math.sin(b) * out * flat], rough ? c : .9, (t - foot) / (top - foot)));
    } rows.push(row);
  });
  const keep = seen && ((j, i) => { const a = turn + (i + .5) / n * 6.283, o = list[j], q = list[j + 1], dy = (q[1] - o[1]) * h, dr = (q[0] - o[0]) * R, l = Math.hypot(dy, dr) || 1; return seen([Math.cos(a) * dy / l, -dr / l, Math.sin(a) * dy / l]); });
  skin(B, rows, { keep, m, col });
}
/** A fair-weather cloud: a big head, a smaller one on its shoulder, and others round its foot. */
export function cumulus(B, at, h, R, seen) {
  const turn = rr(0, 6.28), o = { body: "heap", big: clamp(R * .62, 3, 9), puff: clamp(R * .30, 1.3, 4.6), round: .85, seen }; mass(B, at, h, R * .74, o); mass(B, [at[0] + rr(-.25, .25) * R, at[1] + h * .52, at[2] + rr(-.25, .25) * R], h * .78, R * .46, o);
  for (let i = 0; i < 4; i++) { const a = turn + i * 1.571 + rr(-.35, .35), q = R * rr(.38, .56); mass(B, [at[0] + Math.cos(a) * R * .74, at[1], at[2] + Math.sin(a) * R * .66], h * rr(.34, .62), q, o); }
}
/** A cloud that carries rain: long, low and heavy, with a rag of a belly and heads of every size along its back. */
export function raincloud(B, at, R) {
  mass(B, at, R * .46, R, { body: "shelf", flat: .66, cell: R * .10, big: R * .36, puff: R * .15, round: .5 }); const high = Math.floor(rr(0, 4));
  for (let i = 0; i < 5; i++) { const u = lerp(-.78, .78, i / 4) + rr(-.09, .09), k = i === high ? 1 : rr(.34, .72) * (1 - .35 * Math.abs(u)); mass(B, [at[0] + u * R, at[1] + R * .06, at[2] + rr(-.26, .20) * R], R * .84 * k, R * (.22 + .24 * k), { body: "heap", cell: R * .085, big: R * (.12 + .16 * k), puff: R * (.05 + .09 * k), round: .8, seen: n => n[1] > -.5 }); }
  for (let i = 0; i < 4; i++) wisp(B, [at[0] + rr(-.8, .8) * R, at[1] - R * rr(.18, .30), at[2] + rr(-.3, .4) * R], R * rr(.06, .13));
}
/** Plates of smooth cloud piled up by the wind, one over the other; flat on top. */
export function plates(B, at, h, R, count, { lean = [0, 0], seen = null } = {}) {
  const n = clamp(Math.round(R * 1.7), 12, 24), turn = rr(0, 6), rows = []; let ox = 0, oz = 0;
  for (let k = 0; k < count; k++) {
    const t = k / count, y = at[1] + h * t, d = h / count, last = k === count - 1, r = R * (last ? 1 : rr(.62, 1.12)), neck = R * rr(.50, .66); ox += rr(-.10, .10) * R + lean[0] / count; oz += rr(-.08, .08) * R + lean[1] / count;
    for (const [w, u, ao] of [[neck, 0, .4], [r * .80, .16, .6], [r * 1.04, .34, 1], [r, .50, 1], [last ? r * .86 : r * .74, .74, 1], [last ? r * .5 : neck, 1, .62]]) rows.push(Array.from({ length: n + 1 }, (_, i) => { const e = i % n, a = turn + e / n * 6.283, j = jig(e, k * 7, 3), g = w * (1 + .10 * Math.sin(a * 2 + k) + .05 * j); return mark([at[0] + ox + Math.cos(a) * g, y + u * d * (last ? .8 : 1) + .06 * d * j, at[2] + oz + Math.sin(a) * g], ao, .15 + .85 * (k + u) / count); }));
  }
  const y = rows.at(-1)[0][1], c = mark([at[0] + ox, y, at[2] + oz], 1, 1); rows.push(rows.at(-1).map(() => c)); skin(B, rows, { keep: seen && ((j, i) => { const a = turn + (i + .5) / n * 6.283; return j % 6 > 3 || seen([Math.cos(a), 0, Math.sin(a)]); }) }); return y;
}
/** A pillar that carries a roof: it opens at its head like a fan, and a little at its foot. */
export function fan(B, at, h, R, spread, { ribs = 9, seen = null } = {}) {
  const n = ribs * 4, turn = rr(0, 6), wide = t => R * (.72 + .5 * (1 - smooth(0, .22, t))) + (spread - R) * smooth(.42, 1.04, t) ** 2.1, ts = [0, .06, .14, .24, .36, .48, .58, .67, .75, .82, .88, .93, .97, 1];
  const rows = ts.map((t, j) => Array.from({ length: n + 1 }, (_, i) => { const e = i % n, a = turn + e / n * 6.283, fl = Math.abs(Math.cos(e / 4 * Math.PI)), r = wide(t) * (1 + (.10 + .16 * smooth(.4, 1, t)) * (fl - .5)) + jig(e, j, 5) * .3; return mark([at[0] + Math.cos(a) * r, at[1] + h * t - (1 - fl) * -2.2 * smooth(.5, 1, t), at[2] + Math.sin(a) * r], lerp(.45, 1, fl), .2 + .6 * (1 - t) * fl + .2 * fl); }));
  skin(B, rows, { keep: seen && ((j, i) => { const a = turn + (i + .5) / n * 6.283; return ts[j] > .5 || seen([Math.cos(a), 0, Math.sin(a)]); }) });
}
/** A bridge of cloud from wall to wall: broad along the way, vaulted below, heaped above, and no two the same. a, b: its feet. gap: how much of its middle has been torn out. */
export function bridge(B, a, b, rise, thick, wide, gap = 0) {
  const S = 20, span = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(16, Math.round((span + rise) / 2.3)), key = Math.floor(rr(0, 999)), rows = [], skew = rr(-.22, .22);
  for (let i = 0; i <= n; i++) {
    const t = i / n, v = clamp(t + skew * Math.sin(t * Math.PI) * .5), u = .5 - .5 * Math.cos(t * Math.PI), e = Math.abs(2 * t - 1), y = lerp(a[1], b[1], t) + rise * Math.sin(v * Math.PI) ** .66 + 1.6 * jig(i, 1, key), dx = b[0] - a[0], up = norm([-(rise * Math.cos(v * Math.PI) * 2.2) * Math.sign(dx), Math.abs(dx) * Math.sin(v * Math.PI) + 2, 0]), c = [lerp(a[0], b[0], u), y, lerp(a[2], b[2], u) + 5 * (noise(t * 3 + key, 1) - .5)], fat = .70 + .75 * noise(t * 4.4 + key, 7), end = gap ? smooth(gap * .5, gap * .5 + .16, Math.abs(t - .5)) : 1, T = thick * (1 + 1.7 * e ** 2.4) * fat * lerp(.25, 1, end), W = wide * (.62 + 1.1 * e ** 2) * lerp(.7, 1.15, noise(t * 3 + key, 3)) * lerp(.4, 1, end), on = gap ? (Math.abs(t - .5) - gap * .5) * 20 + .6 : 1;
    rows.push(Array.from({ length: S + 1 }, (_, k) => { const j = k % S, f = j / S * 6.283, cb = Math.cos(f), sb = Math.sin(f), [h, cr] = heads(t * span * 1.2 + key, sb * W * 1.1 + key + (cb < 0 ? 40 : 0), Math.max(5, thick * 1.5)), out = cb > 0 ? T * (.62 * cb ** .6 + .62 * h * (.25 + .75 * cb)) : -T * (.42 * (-cb) ** .6 + .26 * h * -cb), along = (W + thick * .55 * h * Math.abs(sb)) * sb; return mark([c[0] + up[0] * out, c[1] + up[1] * out, c[2] + along], cr, cb > 0 ? .55 + .45 * cb : .12 + .3 * (1 + cb), on); }));
  }
  skin(B, rows); paintCloud(B, () => { for (let i = 3; i + 4 < rows.length; i++) for (const k of [Math.round(S * .28), Math.round(S * .72)]) if (rows[i][k].on > 0 && rows[i + 1][k].on > 0 && rr(0, 1) < .35) threads(B, rows[i][k], rows[i + 1][k], [0, -.8, k > S / 2 ? -.5 : .5], rr(1, 3)); });
}
/** A thin shred of cloud, drawn out by the wind along z. */
export function wisp(B, at, R) {
  const n = 7, S = 6, bend = rr(-.35, .35), rows = Array.from({ length: n + 1 }, (_, j) => { const t = j / n, w = Math.sin(Math.PI * t ** .75) ** .8 * rr(.8, 1.15), x = at[0] + bend * R * Math.sin(t * 3), y = at[1] + .22 * R * Math.sin(t * 2.4 + bend * 5); return Array.from({ length: S + 1 }, (_, k) => { const a = k % S / S * 6.283, up = Math.sin(a); return mark([x + Math.cos(a) * R * .55 * w, y + up * R * (up > 0 ? .34 : .14) * w, at[2] + (.5 - t) * R * 4.6], .92, .45 + .5 * up); }); });
  skin(B, rows); paintCloud(B, () => { for (let j = 1; j + 2 < n; j++) for (const k of [0, 3]) if (rr(0, 1) < .3) threads(B, rows[j][k], rows[j + 1][k], [k ? -.18 : .18, 0, 1], R * .7); });
}
/** A mare's tail: a plume of the finest cloud, as tall as a tower and as thin as a feather, that the wind has bent over. bend: which way it leans, [x, z], as a share of its height. */
export function plume(B, at, tall, wide, bend) {
  const n = 15, L = Math.hypot(...bend) || 1, out = [bend[1] / L, -bend[0] / L], turn = rr(-.35, .35), cs = Math.cos(turn), sn = Math.sin(turn), across = [out[0] * cs - out[1] * sn, out[0] * sn + out[1] * cs], fold = rr(.18, .4);
  const spine = t => { const a = t * 1.9; return [at[0] + bend[0] * tall * (.10 * t + .62 * (1 - Math.cos(a))), at[1] + tall * (Math.sin(a) * .92 + .10 * t), at[2] + bend[1] * tall * (.10 * t + .62 * (1 - Math.cos(a)))]; }, vane = t => wide * (.10 + .90 * smooth(0, .34, t)) * (1 - smooth(.52, 1, t) * .96);
  paintCloud(B, () => { for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const t = i / n, v = (i + 1) / n, p = spine(t), q = spine(v), w0 = vane(t) * rr(.82, 1.12), w1 = vane(v) * rr(.82, 1.12), lag = .10 + .05 * rr(0, 1), e = (c, w, u) => { const b = spine(Math.max(0, u - lag * (1 - u * .5))); return mark([b[0] + across[0] * s * w, b[1] - fold * w, b[2] + across[1] * s * w], .86, .5 + .5 * u); }, P = mark(p, 1, .45 + .5 * t), Q = mark(q, 1, .45 + .5 * v), a = e(p, w0, t), b = e(q, w1, v), split = rr(0, 1) < .3 ? mid(Q, b, .55) : b, m = [.10 + .22 * t, 0, .15];
    B.tri(P, Q, a, white(), m); B.tri(Q, split, a, white(), m);
  } });
}
/** One wing of a door that the storm shuts, from its torn seam in the middle of the way out to side * 34. The two wings fit into each other like teeth. */
export function door(B, side) {
  const dark = () => mix3([.56, .52, .68], [.68, .64, .76], rr(0, 1)), rows = [], n = 20, y0 = -27, y1 = 38, seam = j => 3.4 * Math.abs(((j * .37 + .2) % 1) * 2 - 1) - 1.7 + 1.1 * jig(j, 3, 8);
  for (let j = 0; j <= n; j++) {
    const t = j / n, y = lerp(y0, y1, t), layer = (t * 6.5) % 1, lip = layer < .12 ? layer / .12 : 1 - .72 * ((layer - .12) / .88) ** 1.3;
    rows.push(Array.from({ length: 13 }, (_, i) => { const u = i / 12, x = side * lerp(side * seam(j), 34, u ** 1.15), [h, c] = heads(x + 60, y * 1.2 + 9, 9), bow = 9 * (1 - (2 * Math.min(1, u * 1.15) - 1) ** 2); return mark([x + (i ? jig(i, j, 4) * .8 : 0), y + jig(i, j, 6) * .7, (i ? bow + 5.5 * lip * Math.min(1, u * 5) + 2.4 * h : .4) + jig(i, j, 9) * .5], (.42 + .58 * c) * lerp(.55, 1, lip), .12 + .5 * t + .3 * lip); }));
  }
  skin(B, rows, { col: dark }); paintCloud(B, () => { for (let j = 1; j < n; j++) if (rr(0, 1) < .8) threads(B, rows[j][1], rows[j + 1]?.[1] ?? rows[j][1], [-side * .8, 0, .9], rr(1.2, 3.2)); });
}

/**
 * A sheet of cloud over the stretch s0 to s1: the sea below, or the ceiling of the storm. y(x, s) gives [height, crease, how high in the cloud, whole], and where whole falls below 0 it is torn open.
 * Rows and columns grow coarser with distance from the course; bands: [[half width, rows per stretch, column width], ...], each with half the rows of the one before.
 */
export function sheet(B, centre, s0, len, y, bands) {
  const out = [];
  bands.forEach(([w1, rows, cw], b) => {
    const w0 = b ? bands[b - 1][0] : 0, step = len / rows, cols = Math.round((w1 - w0) / cw), j0 = Math.round(s0 / step);
    const spot = (i, j, side) => {      // i counts outward from the inner edge of the band
      const edge = i === 0 || i === cols; let s = j * step, u = w0 + i * (w1 - w0) / cols; if (!edge) { s += jig(i + b * 97, j, side) * step * .55; u += jig(j, i + b * 97, side + 5) * cw * .55; }
      return [centre(j * step) + side * u, s];
    };
    const corner = (i, j, side) => { const [x, s] = spot(i, j, side), h = y(x, s); return mark([x, h[0], -(s - s0)], h[1], h[2], h[3] ?? 1); };
    for (const side of [-1, 1]) {
      const rowOf = j => { const r = Array.from({ length: cols + 1 }, (_, i) => corner(i, j, side)); if (b < bands.length - 1 && j % 2) { const p = corner(cols, j - 1, side), q = corner(cols, j + 1, side); r[cols] = mid(p, q, .5); } return r; };      // on the edge to a coarser band, every other corner lies on its line
      let last = rowOf(j0);
      for (let j = 0; j < rows; j++) { const next = rowOf(j0 + j + 1); for (let i = 0; i < cols; i++) out.push([last[i], last[i + 1], next[i], next[i + 1], (i + j) % 2]); last = next; }
    }
  });
  paintCloud(B, () => { for (const [a, b, c, d, k] of out) { if (k) { torn(B, a, b, c); torn(B, b, d, c); } else { torn(B, a, b, d); torn(B, a, d, c); } } });
}
