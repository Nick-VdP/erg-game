// What stands in the White: icebergs, waves that stopped, slabs, frost flowers, ships in the ice, and the boats of
// everyone who ever towed her. Built from flat triangles. Loaded by the background worker too: nothing of three.js here.
import { R, add, clamp, cross, hex, lerp, mix3, mul, noise, norm, pick, rr, smooth, sub } from "../maths.js";

const H = a => a.map(hex);
export const PAL = {
  snow: H(["#dde8f8", "#e6eefb", "#d3e0f5", "#efeefa"]), shade: H(["#a9c0ea", "#b7c9ee", "#9db4e4"]), blush: H(["#f6d9df", "#f3cfe0"]),
  ice: H(["#8fdcea", "#5fc3dc", "#38a3cb", "#1d7db3", "#115a93", "#0b3d70"]), clear: hex("#c9f5f6"), abyss: hex("#06182e"),
  rose: H(["#f59ab8", "#e86ea4", "#ffc0cc"]), lilac: H(["#a98bea", "#8069dc"]), sea: H(["#62e6d6", "#2fc6c2", "#189cae"]),
  wood: H(["#8c5f45", "#7a503b", "#9c6e50"]), old: H(["#6f625f", "#7d6e68", "#5f5454"]), dark: hex("#3a2c33"), rope: hex("#d9b583"), cut: hex("#fff0cf"), iron: hex("#4a5266"), bone: hex("#efe4cf"),
  red: hex("#d4523f"), yellow: hex("#f0b43c"), teal: hex("#2f8a94"), cream: hex("#fbeedb"), lamp: hex("#ffcf73"), reed: H(["#d9b061", "#c99b4c", "#e4c47d"]), skin: H(["#a87a58", "#94694c"]),
};
const tau = Math.PI * 2;
/** Turns and moves everything built in between: x to the right, y up, z toward the stern. */
export function placed(B, p, turn, build, { pitch = 0, roll = 0, size = 1 } = {}) {
  const cy = Math.cos(turn), sy = Math.sin(turn), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), was = B.tf;
  B.tf = q => { let [x, y, z] = q; x *= size; y *= size; z *= size; [x, y] = [x * cr - y * sr, x * sr + y * cr]; [y, z] = [y * cp - z * sp, y * sp + z * cp]; [x, z] = [x * cy + z * sy, -x * sy + z * cy]; const o = [x + p[0], y + p[1], z + p[2]]; return was ? was(o) : o; };
  build(B); B.tf = was;
}
const ring = (n, y, r, turn = 0, cx = 0, cz = 0, rough = 0) => Array.from({ length: n }, (_, k) => { const a = turn + k / n * tau, q = (Array.isArray(r) ? r[k % r.length] : r) * (1 + rr(-rough, rough)); return [cx + Math.cos(a) * q, y, cz + Math.sin(a) * q]; });

// ---- ice
/** One block of ice with large clean faces: a skyline with a step in it, snow on top that hangs over the edge, turquoise in the middle, and at its foot the dark groove the water left. lit: how much light comes through it. */
export function berg(B, p, r, h, { lit = .5, n = 11, lean = 0, long = 1, turn = 0, sharp = .5, tint = null } = {}) {
  const a0 = R() * 6, a1 = R() * 6, f = Array.from({ length: n }, (_, k) => rr(.84, 1.14) * (k % 2 ? 1.05 : .95)), tilt = [rr(-.16, .16) * sharp, rr(-.2, .2) * sharp], top = rr(.56, .84), knee = rr(.40, .56), step = rr(.18, .46), cs = Math.cos(turn), sn = Math.sin(turn), tall = Array.from({ length: n }, (_, k) => 1 - step * smooth(-.05, .30, Math.cos(a0 + k / n * tau - a1)) + rr(-.05, .05));
  const at = (k, w, y, up) => { const a = a0 + k / n * tau, q = r * f[k] * w, x = Math.cos(a) * q * long, z = Math.sin(a) * q; return [p[0] + x * cs + z * sn + lean * y, p[1] + y + (up ? (x * tilt[0] + z * tilt[1]) * 1.6 : 0), p[2] - x * sn + z * cs]; }, row = fn => Array.from({ length: n }, (_, k) => at(k, ...fn(k)));
  const rows = [row(() => [1.05, -.6]), row(() => [.93, h * .05]), row(k => [1.03, h * (.13 + .03 * Math.sin(k * 1.9))]), row(k => [lerp(1, top, .42) * (k % 2 ? 1.06 : .95), h * tall[k] * (knee + .09 * Math.sin(k * 2.4))]), row(k => [top * 1.04, h * tall[k] * .86, 1]), row(k => [top, h * tall[k], 1])], LIGHT = [.05, .12, .30, .24, .16];
  const face = (a, b, c, i) => { const c1 = [mix3(PAL.ice[4], PAL.ice[5], R()), mix3(PAL.ice[3], PAL.ice[4], R()), mix3(PAL.ice[2], PAL.ice[1], .55 * R()), R() < .16 ? mix3(PAL.ice[0], PAL.clear, .6) : mix3(PAL.ice[1], PAL.ice[0], .25 + .5 * R()), mix3(PAL.ice[0], PAL.shade[0], .5 * R())][i]; B.tri(a, b, c, tint ? mix3(c1, tint, .4) : c1, [lit * LIGHT[i], .55, 0]); };
  for (let i = 0; i < 5; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n, a = rows[i][k], b = rows[i][j], c = rows[i + 1][j], d = rows[i + 1][k]; if ((k + i) % 2) { face(a, b, c, i); face(a, c, d, i); } else { face(a, b, d, i); face(b, c, d, i); } }
  // the snow lies on it like a blanket, thick, and a little over the edge
  const lid = rows[5], mid = lid.reduce(add, [0, 0, 0]).map(v => v / n), up = Math.min(1.3, .11 * r), out = q => add([mid[0], q[1], mid[2]], mul([q[0] - mid[0], 0, q[2] - mid[2]], 1.06)), rim = lid.map(q => add(out(q), [0, -up * rr(.2, 1.1), 0])), edge = lid.map(q => add(out(q), [0, up * .55, 0])), inner = lid.map((q, k) => add(mix3(q, mid, .45), [0, up * rr(1.0, 1.7), 0]));
  for (let k = 0; k < n; k++) { const j = (k + 1) % n; B.quad(rim[k], rim[j], edge[j], edge[k], pick(PAL.shade)); B.quad(edge[k], edge[j], inner[j], inner[k], pick(PAL.snow)); B.tri(inner[k], inner[j], add(mid, [0, up * 1.6, 0]), pick(PAL.snow)); if (r > 3 && R() < .5) icicle(B, mix3(rim[k], rim[j], rr(.2, .8)), Math.min(h * .3, rr(.6, 2.4)), rr(.10, .20)); }
}
/** A berg that rolled over: one long slope of snow up to a sharp crest, and a sheer blue wall under it. Its wall faces +z before it is turned. */
export function wedge(B, p, r, h, { lit = .5, turn = 0 } = {}) {
  placed(B, p, turn, () => {
    const n = 7, crest = Array.from({ length: n + 1 }, (_, i) => { const u = i / n * 2 - 1; return h * (1 - .62 * Math.abs(u) ** 1.7) * rr(.86, 1.08) * (1 - .22 * u); }), X = (i, k) => (i / n * 2 - 1) * r * 1.35 * k, row = (y, z, k) => crest.map((q, i) => [X(i, k) + rr(-.05, .05) * r, y(q), z * r + rr(-.07, .07) * r]);
    const wall = [row(() => -.6, .62, 1.05), row(q => q * .34, .50, 1), row(q => q * .72, .44, .96), row(q => q, .30, .9)], back = [wall[3], row(q => q * .78, -.10, .98), row(q => q * .34, -.72, 1.08), row(() => -.6, -1.35, 1.15)];
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const c = j === 0 ? mix3(PAL.ice[4], PAL.ice[3], R()) : j === 1 ? mix3(PAL.ice[2], PAL.ice[1], R()) : mix3(PAL.ice[1], PAL.ice[0], R()), g = [lit * (j ? .30 : .08), .6, 0]; B.tri(wall[j][i], wall[j][i + 1], wall[j + 1][i + 1], c, g); B.tri(wall[j][i], wall[j + 1][i + 1], wall[j + 1][i], (i + j) % 3 ? c : mix3(c, PAL.clear, .45), g); for (const k of [0, 1]) B.tri(back[j][i + k], back[j][i + 1], back[j + 1][i + k], pick(R() < .8 ? PAL.snow : PAL.shade)); B.tri(back[j][i], back[j + 1][i], back[j + 1][i + 1], pick(R() < .75 ? PAL.snow : PAL.shade)); }
    for (const e of [0, n]) for (let j = 0; j < 3; j++) { B.quad(wall[j][e], wall[j + 1][e], back[2 - j][e], back[3 - j][e], mix3(PAL.ice[2], PAL.shade[0], R()), [lit * .14, .4, 0]); }
  });
}
/** Horns of ice on one foot: what the wind and the water left of a great one. */
export function horns(B, p, r, h, { lit = .5, n = 3 } = {}) {
  berg(B, p, r, h * .22, { lit, n: 8 }); const a0 = R() * 6;
  for (let i = 0; i < n; i++) {
    const q = i ? r * rr(.42, .62) : r * .12, a = a0 + i / Math.max(1, n - 1) * tau, l = h * (i ? rr(.45, .8) : 1), w = r * (i ? rr(.26, .36) : .46), o = [p[0] + Math.cos(a) * q, p[1] + h * .10, p[2] + Math.sin(a) * q], dx = rr(-.16, .16) * l, dz = rr(-.16, .16) * l, turn = R() * 6;
    B.loft([[0, 1], [.30, .74], [.62, .46], [.86, .20], [1, .02]].map(([t, k]) => Array.from({ length: 6 }, (_, j) => { const b = turn + j * 1.0472, m = w * k * (j % 2 ? 1.12 : .86); return [o[0] + Math.cos(b) * m + dx * t * t, o[1] + l * t, o[2] + Math.sin(b) * m + dz * t * t]; })), (v, nn) => { const t = clamp((v[1] - o[1]) / l); return nn[1] > .34 && R() < .75 ? pick(PAL.snow) : mix3(PAL.ice[3], t > .5 ? PAL.ice[0] : PAL.ice[1], clamp(t * 1.3 + rr(-.15, .15))); }, [0, 0], [lit * .30, .6, 0]);
  }
}
/** A flat-topped one, long and sheer, with the years of its snow in bands, and a corner that has broken off. */
export function table(B, p, r, h, { lit = .5, turn = 0 } = {}) {
  placed(B, p, turn, () => {
    const n = 13, a0 = R() * 6, a1 = R() * 6, f = Array.from({ length: n }, (_, i) => rr(.80, 1.14) * (i % 2 ? 1.04 : .96)), gone = f.map((_, i) => .30 * smooth(.62, .92, Math.cos(a0 + i / n * tau - a1))), jag = f.map((_, i) => 1 - gone[i] + rr(-.04, .05));
    const row = (y, k, loose = .035) => f.map((q, i) => { const a = a0 + i / n * tau, w = q * k * (1 + rr(-loose, loose)); return [Math.cos(a) * r * 1.7 * w, y * (y > 0 ? jag[i] : 1), Math.sin(a) * r * .8 * w]; }), bands = [[-.6, 1.04], [h * .06, .93], [h * .15, 1.02], [h * .30, .97], [h * .60, .99], [h * .67, 1.02], [h, .96]], rows = bands.map(q => row(...q));
    for (let j = 0; j < rows.length - 1; j++) { const a = rows[j], b = rows[j + 1], c = [PAL.ice[4], PAL.ice[3], PAL.ice[2], PAL.ice[1], PAL.clear, PAL.ice[0]][j], g = [lit * [.05, .12, .26, .22, .34, .16][j], .6, 0], tone = () => mix3(c, PAL.ice[1], .45 * R()); for (let k = 0; k < n; k++) { const i = (k + 1) % n; if ((k + j) % 2) { B.tri(a[k], a[i], b[i], tone(), g); B.tri(a[k], b[i], b[k], tone(), g); } else { B.tri(a[k], a[i], b[k], tone(), g); B.tri(a[i], b[i], b[k], tone(), g); } } }
    const t = rows.at(-1), up = Math.min(1.4, h * .12), out = (q, k, y) => [q[0] * k, q[1] + y, q[2] * k], rim = t.map(q => out(q, 1.04, -up * rr(.2, 1.0))), edge = t.map(q => out(q, 1.04, up * .5)), inner = t.map(q => [q[0] * .55, lerp(q[1], h, .5) + up * rr(.8, 1.3), q[2] * .55]);
    for (let k = 0; k < n; k++) { const i = (k + 1) % n; B.quad(rim[k], rim[i], edge[i], edge[k], pick(PAL.shade)); B.quad(edge[k], edge[i], inner[i], inner[k], pick(PAL.snow)); B.tri(inner[k], inner[i], [0, h + up * 1.3, 0], pick(PAL.snow)); if (r > 3 && R() < .5) icicle(B, mix3(rim[k], rim[i], rr(.2, .8)), Math.min(h * .3, rr(.6, 2.2)), rr(.10, .20)); }
  });
}
/** A drift the wind has left, like a wave ashore: a long back, a sharp crest, and a steep side in the shade. */
export function drift(B, p, l, h, turn) {
  placed(B, p, turn, () => {
    const n = 5, at = i => { const u = i / n * 2 - 1, k = Math.max(0, 1 - u * u) ** .75, z = .34 * l * u * u; return [[u * l * 1.06, -.3, z - h * 4.2 * k - .2], [u * l, h * k * rr(.85, 1.12), z], [u * l * 1.02, -.3, z + h * .9 * k + .1]]; }, q = Array.from({ length: n + 1 }, (_, i) => at(i));
    for (let i = 0; i < n; i++) for (const k of [0, 1]) B.quad(q[i][k], q[i + 1][k], q[i + 1][k + 1], q[i][k + 1], pick(k ? PAL.shade : PAL.snow));
  });
}
/** One iceberg or another, so that no two in a row are the same. deep: how far it may reach over the way it stands beside. */
export function anyBerg(B, p, r, h, side, o = {}) { const k = R(); if (k < .34) berg(B, p, r, h, o); else if (k < .58) wedge(B, p, r * .86, h * 1.05, { ...o, turn: side * -Math.PI / 2 + rr(-.35, .35) }); else if (k < .78) horns(B, p, r * .95, h * 1.35, o); else table(B, p, r * .74, h * .62, { ...o, turn: Math.PI / 2 + rr(-.25, .25) }); }
/** A plate of ice, standing or leaning: size [wide, high], thick, how it leans (0 flat, 1.57 upright), which way it faces. */
export function slab(B, p, w, h, thick, lean, turn, lit = .5, snow = true) {
  const n = 5 + Math.floor(R() * 2), pts = Array.from({ length: n }, (_, k) => { const a = k / n * tau + rr(-.2, .2); return [Math.cos(a) * w * .5 * rr(.8, 1.15), Math.sin(a) * h * .5 * rr(.8, 1.15)]; }), low = Math.min(...pts.map(q => q[1]));
  const cl = Math.cos(lean), sl = Math.sin(lean), ct = Math.cos(turn), st = Math.sin(turn), at = (u, v, t) => { v -= low; const y = v * sl + t * cl, z = v * cl - t * sl; return [p[0] + u * ct + z * st, p[1] + y - .3, p[2] - u * st + z * ct]; };
  const f0 = pts.map(q => at(q[0], q[1], 0)), f1 = pts.map(q => at(q[0], q[1], thick)), k0 = Math.floor(R() * 2), c0 = PAL.ice[k0 + 1], c1 = PAL.ice[k0], g = [lit * .24, .6, 0], mid = q => q.reduce(add, [0, 0, 0]).map(v => v / n);
  for (let k = 0; k < n; k++) { const j = (k + 1) % n; B.quad(f0[k], f0[j], f1[j], f1[k], PAL.clear, [lit * .35, .6, 0]); }
  B.fan(f0, mid(f0), c0, g); B.fan(f1, mid(f1), snow && cl > .45 ? pick(PAL.snow) : c1, snow && cl > .45 ? undefined : g);
}
/** Broken plates pushed up against each other along a line from a to b. */
export function pile(B, a, b, h, n, y = 0) {
  const d = sub(b, a), dir = Math.atan2(d[0], d[2]);
  for (let i = 0; i < n; i++) { const t = (i + R()) / n, q = add(a, mul(d, t)), k = Math.sin(Math.PI * clamp(t * .8 + .1)), big = h * k * rr(.45, 1.1); slab(B, [q[0] + rr(-1, 1) * h * .28, y - .15, q[2] + rr(-1, 1) * h * .28], big * rr(.7, 1.2), big, rr(.25, .6), rr(.35, 1.35), dir + (R() < .5 ? 0 : Math.PI) + rr(-.9, .9), rr(.3, .9)); }
}
/** A breaking wave that stopped. It runs along x, its hollow face toward +z; lip: how far it had come over. */
export function breaker(B, p, wide, h, turn, { lip = 1, lit = .6, drips = 1 } = {}) {
  placed(B, p, turn, () => {
    const n = Math.max(5, Math.round(wide / 2.2)), prof = [[-1.55, 0], [-1.0, .30], [-.55, .66], [-.18, .93], [.10, 1.0], [.38, .96], [.60, .80], [.66, .62], [.52, .70], [.28, .72], [.02, .56], [-.10, .34], [.02, .13], [.34, 0]];
    const rows = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = Math.sin(Math.PI * clamp(t * .94 + .03)) ** .55, hh = h * k * (1 + .12 * Math.sin(i * 1.9)), l = lip * smooth(.12, .5, k) * (.82 + .3 * Math.sin(i * 1.3 + wide)); return prof.map(([z, y], j) => { const over = j > 4 && j < 10 ? l : j === 4 ? .5 + .5 * l : 1, zz = j > 4 && j < 10 ? lerp(.05, z, over) : z, yy = j > 5 && j < 10 ? lerp(.86 - (j - 5) * .05, y, over) : y; return [(t - .5) * wide + rr(-.2, .2), yy * hh - .25, zz * hh * .95 + rr(-.1, .1)]; }); });
    const col = j => (j < 2 ? pick(PAL.shade) : j < 4 ? pick(PAL.snow) : j < 6 ? pick(PAL.snow) : j < 7 ? PAL.clear : j < 9 ? PAL.ice[0] : j < 10 ? PAL.ice[1] : j < 12 ? mix3(PAL.ice[2], PAL.ice[1], R()) : mix3(PAL.ice[3], PAL.ice[2], R())), glow = j => (j < 5 ? 0 : j < 8 ? .42 : j < 10 ? .40 : j < 12 ? .26 : .16) * lit;
    for (let i = 0; i < n; i++) for (let j = 0; j < prof.length - 1; j++) B.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], col(j), [glow(j), j > 5 ? .6 : 0, 0]);
    for (let i = 1; i < n * 2 * drips; i++) { const u = i / 2 / drips, k = Math.floor(u), a = rows[k]?.[7], b = rows[Math.min(n, k + 1)]?.[7]; if (!a || !b || a[1] < h * .3 || lip < .5) continue; const q = mix3(a, b, u - k), l = h * rr(.05, .24) * (R() < .15 ? 1.8 : 1); icicle(B, q, l, .035 * h + .02); }
  });
}
export function icicle(B, p, l, r) { const t = [p[0] + rr(-.04, .04), p[1] - l, p[2]], q = ring(3, p[1] + .05, r, R() * 6, p[0], p[2]); for (let k = 0; k < 3; k++) B.tri(q[k], q[(k + 1) % 3], t, k ? PAL.ice[0] : PAL.clear, [.30, .7, 0]); }
/** A frost flower: feathers of ice that grew out of one point. */
export function flower(B, p, h, { pal = PAL.rose, n = 9, lit = .5, wide = .8 } = {}) {
  const c0 = pick(pal), tip = mix3(PAL.snow[3], c0, .3);
  for (let i = 0; i < n; i++) {
    const a = i / n * tau + rr(-.25, .25), l = h * rr(.62, 1.05), out = wide * rr(.35, 1), d = norm([Math.cos(a) * out, 1, Math.sin(a) * out]), s = norm(cross(d, [Math.sin(a * 3 + 1), .2, Math.cos(a * 2)])), w = l * .085, b = [p[0], p[1] - .1, p[2]], at = (t, u) => { const bend = t * t * l * .22 * out; return add(add(b, mul(d, l * t)), add(mul(s, u), [Math.cos(a) * bend, -bend * .8, Math.sin(a) * bend])); };
    B.tri(at(0, -w * .35), at(0, w * .35), at(1, 0), mix3(c0, PAL.ice[1], .4), [lit * .35, .6, 0]);
    const m = h > 3 ? 5 : 3; for (let k = 1; k <= m; k++) { const t = k / (m + 1), long = w * 3.4 * Math.sin(Math.PI * (.22 + .72 * t)); for (const e of [-1, 1]) B.tri(at(t - .07, 0), at(t + .05, 0), at(t + .16, e * long), k % 2 ? tip : c0, [lit * (.35 + .4 * t), .5, 0]); }
  }
}
/** A tall needle of ice, six sided, or a handful of them. */
export function needles(B, p, h, n = 5, { pal = PAL.ice, lit = .6 } = {}) {
  for (let i = 0; i < n; i++) { const l = h * (i ? rr(.3, .75) : 1), a = R() * 6.28, q = i ? h * rr(.05, .16) : 0, lean = i ? rr(.05, .38) : rr(0, .06), b = [p[0] + Math.cos(a) * q, p[1] - .3, p[2] + Math.sin(a) * q], d = norm([Math.cos(a) * lean, 1, Math.sin(a) * lean]), r = l * rr(.045, .065) + .05, t = add(b, mul(d, l)), k0 = add(b, mul(d, l * rr(.72, .84))), x = norm(cross([0, 0, 1], d)), z = cross(x, d), hexa = (c, w) => Array.from({ length: 6 }, (_, k) => add(c, add(mul(x, Math.cos(k * 1.0472) * w), mul(z, Math.sin(k * 1.0472) * w)))), A = hexa(b, r * 1.1), C = hexa(k0, r); for (let k = 0; k < 6; k++) { const j = (k + 1) % 6, c = pal[Math.min(pal.length - 1, [0, 1, 2, 3, 2, 1][k])]; B.quad(A[k], A[j], C[j], C[k], c, [lit * .30, .8, 0]); B.tri(C[k], C[j], t, mix3(c, PAL.clear, .5), [lit * .5, .8, 0]); } }
}
/** The crown of a splash that never came down. */
export function crown(B, p, r, h) {
  const n = 11, a = ring(n, p[1] - .1, r * .72, 0, p[0], p[2]), m = ring(n, p[1] + h * .5, r * .9, 0, p[0], p[2], .05), g = [.22, .8, 0];
  for (let k = 0; k < n; k++) { const j = (k + 1) % n, t = add(mul(add(m[k], m[j]), .5), [(m[k][0] - p[0]) * .32, h * rr(.35, .75), (m[k][2] - p[2]) * .32]); B.quad(a[k], a[j], m[j], m[k], PAL.ice[k % 2 ? 0 : 1], g); B.tri(m[k], m[j], t, PAL.clear, [.35, .8, 0]); if (R() < .7) B.ico(add(t, [(t[0] - p[0]) * .16, rr(.1, .5), (t[2] - p[2]) * .16]), rr(.06, .16), 0, 0, PAL.clear, [.4, .8, 0]); }
}
/** Hills, bergs and peaks so far off that they stay put. */
export function skyline(B) {
  const face = (a, b, c, hi) => { const m = mul(add(add(a, b), c), 1 / 3), t = clamp(m[1] / hi); B.tri(a, b, c, t > .55 ? pick(PAL.snow) : t > .2 ? mix3(PAL.ice[0], PAL.shade[1], R()) : PAL.ice[1], [0, 0, .4]); };
  for (let i = 0; i < 46; i++) {
    const a = (i + rr(-.35, .35)) / 46 * tau, d = rr(900, 1250), hi = (i % 5 === 2 ? rr(90, 150) : rr(18, 60)), flat = R() < .55 ? rr(.45, .7) : .06, wide = rr(70, 190), ux = -Math.sin(a), uz = Math.cos(a), n = 7, c = [Math.cos(a) * d, 0, Math.sin(a) * d], row = (y, k, off) => Array.from({ length: n }, (_, j) => { const t = (j / (n - 1) - .5) * 2, q = y * (1 - .35 * Math.abs(t) ** 1.5) * (1 + .22 * Math.sin(j * 2.7 + i)); return [c[0] + ux * t * wide * k - Math.cos(a) * off, q, c[2] + uz * t * wide * k - Math.sin(a) * off]; });
    const r0 = row(-20, 1.12, 60), r1 = row(hi * .45, .95, 34), r2 = row(hi, flat + .2, 6), r3 = row(hi * .96, flat, -50);
    for (const [u, v] of [[r0, r1], [r1, r2], [r2, r3]]) for (let j = 0; j < n - 1; j++) { face(u[j], u[j + 1], v[j + 1], hi); face(u[j], v[j + 1], v[j], hi); }
  }
}

// ---- the boats of everyone who ever towed her. Bow toward -z, keel at y = 0, the newest first
/** An open hull. t runs from the bow (-1) to the stern (1). */
function hull(B, { len, beam, deep, bow = .5, stern = .4, fine = 2.2, col, inner = col, trim = null, n = 12, flat = .5, floor = .25, wild = 0 }) {
  const st = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1, a = Math.abs(t), up = (t < 0 ? bow : stern) * a ** 2.6, b = beam * Math.max(.02, 1 - a ** fine) ** .75, y0 = up * .8 * a ** 3 + rr(-wild, wild); return { z: t * len / 2, b, y0, y1: deep + up }; });
  const ringAt = ({ z, b, y0, y1 }) => [[b, y1, z], [b * .9, lerp(y0, y1, .45), z], [b * flat, y0 + .05, z], [0, y0, z], [-b * flat, y0 + .05, z], [-b * .9, lerp(y0, y1, .45), z], [-b, y1, z]], pc = c => (Array.isArray(c[0]) ? pick(c) : c);
  for (let i = 0; i < n; i++) {
    const a = ringAt(st[i]), b = ringAt(st[i + 1]); for (let k = 0; k < 6; k++) B.quad(a[k], a[k + 1], b[k + 1], b[k], trim && (k === 0 || k === 5) ? trim : pc(col), [0, .2, 0]);
    B.ao = .7; for (const s of [-1, 1]) { const p = st[i], q = st[i + 1], w = v => Math.max(0, v.b - .07), f = v => v.y0 + floor * deep; B.quad([s * w(p), p.y1, p.z], [s * w(p) * .72, f(p), p.z], [s * w(q) * .72, f(q), q.z], [s * w(q), q.y1, q.z], pc(inner)); B.quad([0, f(p), p.z], [s * w(p) * .72, f(p), p.z], [s * w(q) * .72, f(q), q.z], [0, f(q), q.z], pc(inner)); B.quad([s * p.b, p.y1, p.z], [s * w(p), p.y1 + .02, p.z], [s * w(q), q.y1 + .02, q.z], [s * q.b, q.y1, q.z], trim || pc(inner)); } B.ao = 1;
  }
  return st;
}
const bar = (B, a, b, r, col, n = 5) => B.tube([a, b], r, n, col, [1, 1]);
const thwarts = (B, zs, w, y, col) => zs.forEach(z => B.box([0, y, z], [w, .08, .34], col));
const oarAt = (B, a, b, col, blade) => { bar(B, a, b, .05, col); const d = norm(sub(b, a)); B.box(add(b, mul(d, .5)), [.09, .3, 1.1], blade || col, Math.atan2(d[0], d[2])); };
export const KINDS = ["Racing", "Fishing", "Whale", "Skin", "Ferry", "Long", "Grass", "Tree", "Strange"];
/** One of them, with the thing its rower left in it. */
export function boat(B, kind) {
  if (kind === 0) {        // a racing shell, sharp as a pencil
    hull(B, { len: 12.4, beam: .46, deep: .42, bow: .12, stern: .1, fine: 3, col: hex("#e9eef5"), inner: hex("#c5ccda"), trim: hex("#3a63c4"), n: 14 }); for (const [a, b] of [[-6.1, -1.5], [1.6, 6.1]]) B.quad([-.3, .5, a], [.3, .5, a], [.36, .5, b], [-.36, .5, b], hex("#dfe5ee"));
    for (const s of [-1, 1]) { bar(B, [s * .4, .5, -.4], [s * 1.5, .75, .2], .03, PAL.iron, 4); bar(B, [s * .4, .5, .7], [s * 1.5, .75, .2], .03, PAL.iron, 4); oarAt(B, [s * .5, .85, .5], [s * 4.3, .32, -1.5], hex("#eef1f6"), hex("#3a63c4")); }
    B.tube([[1.45, .92, .2], [1.75, .98, .55], [2.25, 1.0, 1.0], [2.75, .86, 1.5]], [.10, .15, .19, .16], 5, PAL.red, [1, 1], undefined, 2.0); B.tube([[1.45, .92, .2], [1.68, .72, .7], [2.05, .60, 1.3]], [.10, .15, .17], 5, hex("#e8775c"), [1, 1], undefined, 1.8);      // a scarf, frozen as it flew
  } else if (kind === 1) { // a dory
    hull(B, { len: 8.8, beam: 1.5, deep: 1.05, bow: .7, stern: .45, fine: 2.4, col: hexes3("#3f9aa0", "#378c94"), inner: PAL.wood, trim: PAL.cream, flat: .62 }); thwarts(B, [-1.8, .2, 2.1], 2.6, .78, PAL.wood[2]); oarAt(B, [.7, 1.2, 2.2], [1.1, 1.25, -3.0], PAL.wood[2], PAL.cream);
    for (const s of [-1, 1]) { const x = s * .24; B.tube([[x, .82, .2], [x, 1.5, .2]], [.15, .18], 7, PAL.yellow, [1, PAL.dark]); B.box([x, .88, .02], [.26, .16, .5], PAL.yellow); }      // yellow boots, side by side
    for (let i = 0; i < 9; i++) B.ico([rr(-.7, .7), .62, 3 + rr(-.6, .5)], rr(.16, .3), 0, .1, PAL.reed[1]);
  } else if (kind === 2) { // a whaler's boat, sharp at both ends
    hull(B, { len: 11, beam: 1.3, deep: 1.0, bow: 1.0, stern: 1.0, fine: 2, col: hexes3("#e8e2d6", "#d9d2c6"), inner: PAL.old, trim: hex("#2c3b57") }); thwarts(B, [-2.8, -1, .8, 2.6], 2.1, .8, PAL.old[1]);
    for (let i = 0; i < 3; i++) { const a = [-.5 + i * .16, 1.3, 1.5], b = [-.9 - i * .1, 1.95, -6.2 - i * .3]; bar(B, a, b, .045, PAL.wood[2]); B.tube([b, add(b, [-.05, .08, -.9])], [.05, .01], 4, PAL.iron, [1, 1]); }
    placed(B, [.25, .9, .8], .5, () => { B.ico([0, .12, .5], [.42, .12, .5], 1, 0, hex("#c0632f"), [0, .5, 0]); B.ico([0, .12, -.12], [.33, .12, .4], 1, 0, hex("#c0632f"), [0, .5, 0]); B.box([0, .22, -.95], [.12, .08, 1.2], PAL.dark); B.box([0, .26, -1.6], [.2, .16, .22], PAL.dark); bar(B, [.7, .08, -1.0], [.62, .08, .8], .025, PAL.cream, 4); });      // a fiddle
  } else if (kind === 3) { // skins sewn over ribs
    const st = hull(B, { len: 9.6, beam: 1.15, deep: .95, bow: .8, stern: .6, fine: 2.1, col: PAL.skin.map(c => mix3(c, PAL.yellow, .25)), inner: PAL.skin, trim: PAL.bone, flat: .7 }); for (let i = 1; i < st.length - 1; i++) { const { z, b, y0, y1 } = st[i]; B.tube([[b + .03, y1, z], [b * .93, lerp(y0, y1, .45), z], [b * .7, y0 + .02, z]], .05, 4, PAL.bone, [1, 1]); B.tube([[-b - .03, y1, z], [-b * .93, lerp(y0, y1, .45), z], [-b * .7, y0 + .02, z]], .05, 4, PAL.bone, [1, 1]); }
    bar(B, [-.8, 1.15, 2.4], [.5, 1.25, -2.6], .05, PAL.bone); B.box([.62, 1.27, -3.0], [.36, .06, 1.0], PAL.bone, .25);
    B.ico([0, 1.5, 0], [.28, .30, .62], 1, .04, PAL.bone); B.ico([0, 1.82, -.62], [.17, .17, .22], 1, 0, PAL.bone); B.tri([0, 1.84, -.8], [.05, 1.78, -.8], [0, 1.76, -1.1], PAL.dark); for (const s of [-1, 1]) B.tri([s * .2, 1.6, -.2], [s * 1.0, 1.9, .3], [s * .15, 1.6, .4], PAL.bone); bar(B, [0, .9, 0], [0, 1.3, 0], .06, PAL.bone);      // a bird, carved out of a tooth
  } else if (kind === 4) { // a ferry: the same water, there and back
    const w = 1.9, c = [PAL.wood, PAL.wood]; B.loft([[[-w, 1.0, -5], [w, 1.0, -5], [w, .7, -5], [-w, .7, -5]], [[-w, 1.0, -3.6], [w, 1.0, -3.6], [w, 0, -3.6], [-w, 0, -3.6]], [[-w, 1.0, 3.6], [w, 1.0, 3.6], [w, 0, 3.6], [-w, 0, 3.6]], [[-w, 1.0, 5], [w, 1.0, 5], [w, .7, 5], [-w, .7, 5]]], () => pick(c[0]), [1, 1]);
    for (let z = -4.6; z < 4.8; z += .62) B.box([0, 1.03, z], [w * 2 + .1, .07, .52], pick(PAL.wood)); for (const s of [-1, 1]) { for (const z of [-3.6, -1.2, 1.2, 3.6]) bar(B, [s * w, 1, z], [s * w, 2.1, z], .07, PAL.red); bar(B, [s * w, 2.1, -3.7], [s * w, 2.1, 3.7], .06, PAL.red); }
    for (const z of [-3, 3]) B.tube([[w + .1, 1.7, z], [w + .5, 1.7, z]], [.34, .34], 9, PAL.iron, [PAL.dark, PAL.dark]);
    bar(B, [0, 1, -3.4], [0, 3.6, -3.4], .09, PAL.wood[1]); bar(B, [0, 3.5, -3.4], [.8, 3.5, -3.4], .07, PAL.wood[1]); B.tube([[.7, 3.3, -3.4], [.7, 3.05, -3.4], [.7, 2.75, -3.4], [.7, 2.65, -3.4]], [.10, .22, .30, .40], 8, hex("#e0a63c"), [1, PAL.dark], [.1, .7, 0], 1, [1, 0, 0]);      // its bell
  } else if (kind === 5) { // forty oars, and a dragon that looks where you go
    hull(B, { len: 17, beam: 1.9, deep: 1.25, bow: 1.9, stern: 1.9, fine: 2, col: PAL.old, inner: PAL.wood, trim: PAL.dark, n: 16 }); thwarts(B, [-4.4, -2.2, 0, 2.2, 4.4], 3.2, .95, PAL.wood[1]);
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const z = -4.6 + i * 1.3, b = 1.9 * (1 - Math.abs(z / 8.5) ** 2) ** .75 + .08; B.tube([[s * b, 1.35, z], [s * (b + .12), 1.35, z]], [.56, .5], 9, [PAL.red, PAL.yellow, PAL.teal, PAL.cream][i % 4], [1, 1], undefined, 1, [0, 0, 1]); B.ico([s * (b + .16), 1.35, z], .15, 0, 0, PAL.iron); }
    const nk = [[0, 2.6, -8.2], [0, 3.6, -9.0], [0, 4.7, -9.1], [0, 5.5, -8.9], [0, 5.9, -9.5], [0, 5.7, -10.4]]; B.tube(nk, [.42, .36, .32, .40, .36, .14], 6, PAL.old[0], [1, 1], undefined, 1.2, [1, 0, 0]); B.ico([0, 6.2, -9.1], [.1, .4, .3], 0, 0, PAL.red); for (const s of [-1, 1]) B.ico([s * .26, 5.95, -9.6], .09, 0, 0, PAL.yellow); for (let i = 0; i < 5; i++) B.tri([0, 3.2 + i * .55, -8.4], [0, 3.7 + i * .55, -8.4], [0, 3.7 + i * .5, -7.8], PAL.red);
    B.tube([[0, 2.6, 8.2], [0, 3.9, 9.0], [0, 4.9, 8.6], [0, 5.1, 7.9], [0, 4.6, 7.7]], [.4, .3, .22, .16, .08], 6, PAL.old[0], [1, 1], undefined, 1, [1, 0, 0]); bar(B, [0, .5, .4], [0, 7.6, .4], .17, PAL.wood[1], 6); bar(B, [-3, 6.6, .4], [3, 6.6, .4], .12, PAL.wood[1]); B.tube([[-2.9, 6.35, .4], [0, 6.2, .4], [2.9, 6.35, .4]], [.26, .36, .26], 6, hex("#d8c7b0"), [1, 1]);
    B.tube([[.5, 1.0, 2.2], [.5, 1.3, 2.2], [.5, 1.35, 2.2]], [.42, .5, .34], 9, hex("#b98256"), [1, PAL.cream]);      // a drum to row by
  } else if (kind === 6) { // bundles of reed
    const P = (x, k) => Array.from({ length: 11 }, (_, i) => { const t = i / 5 - 1; return [x * (1 - Math.abs(t) ** 3), .55 + 2.5 * Math.abs(t) ** 3.2 + k, t * 5.4 + (Math.abs(t) > .95 ? -Math.sign(t) * .3 : 0)]; }), r = Array.from({ length: 11 }, (_, i) => .56 * (1 - .78 * Math.abs(i / 5 - 1) ** 2.4));
    for (const [x, k, q] of [[-.62, 0, 1], [.62, 0, 1], [0, -.12, 1], [-1.05, .42, .55], [1.05, .42, .55]]) { B.tube(P(x, k), r.map(v => v * q), 7, () => pick(PAL.reed), [1, 1]); } for (let i = 1; i < 10; i++) { const t = i / 5 - 1, y = .55 + 2.5 * Math.abs(t) ** 3.2, w = 1.45 * (1 - Math.abs(t) ** 2.4) + .28, h = r[i] + .12; B.tube([[-w, y + .1, t * 5.4], [0, y - h, t * 5.4], [w, y + .1, t * 5.4], [0, y + h * .9, t * 5.4], [-w, y + .1, t * 5.4]], .07, 4, PAL.red, [0, 0], undefined, 1, [0, 0, 1]); }
    B.tube([[0, 1.0, .6], [0, 1.25, .6], [0, 1.6, .6], [0, 1.95, .6], [0, 2.1, .6]], [.2, .42, .5, .22, .28], 9, [hex("#c2683f"), hex("#d98f5a"), hex("#c2683f"), hex("#8a4630")], [1, PAL.dark]);      // a jar
  } else if (kind === 7) { // one tree, one axe
    const n = 10, st = Array.from({ length: n + 1 }, (_, i) => { const t = i / 5 - 1, r = .78 * (1 - .5 * Math.abs(t) ** 5) * rr(.93, 1.06); return Array.from({ length: 9 }, (_, k) => { const a = Math.PI * (k / 8) + Math.PI; return [Math.cos(a) * r * 1.1, .82 + Math.sin(a) * r + (k === 0 || k === 8 ? .22 : 0) + .3 * Math.abs(t) ** 4, t * 4.8]; }); });
    B.loft(st, () => pick(PAL.old), [0, 0], undefined, false); B.ao = .65; B.loft(st.map(q => q.map(v => [v[0] * .82, lerp(v[1], 1.0, .22), v[2] * .93])), () => mix3(pick(PAL.old), PAL.dark, .4), [0, 0], undefined, false); B.ao = 1; for (const q of [st[0], st[n]]) B.fan(q, [0, .95, q[0][2] * .97], PAL.old[1]);
    for (let i = 0; i < 6; i++) hand(B, [(i % 2 ? 1 : -1) * .87, .95 + rr(-.06, .06), -3.1 + i * 1.15], i % 2 ? 1 : -1, .5);      // the hands of everyone who pushed it off
    bar(B, [-.3, 1.2, 3.2], [.35, 1.3, -1.2], .06, PAL.old[1]); B.ico([.42, 1.3, -1.7], [.2, .05, .6], 1, 0, PAL.old[1]);
  } else {                 // nobody knows what this is
    const n = 22, sp = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * 5.6 - 1.2, r = lerp(4.6, .5, t ** .8); return { c: [0, 2.5 + Math.sin(a - 1.57) * r * .52, Math.cos(a - 1.57) * r - .4], r: lerp(1.75, .22, t ** .75) }; }), glass = hexes3("#241d3d", "#322a55", "#1b1730");
    B.tube(sp.map(q => q.c), sp.map(q => q.r), 9, () => pick(glass), [PAL.dark, 1], [.04, .9, 0], 1, [1, 0, 0]);
    for (let i = 1; i < n; i += 2) { const { c, r } = sp[i], nx = sp[i + 1].c, d = norm(sub(nx, c)), up = [0, -d[2], d[1]]; for (let k = -2; k <= 2; k++) { const a = k * .5, o = add(c, add(mul(up, -Math.cos(a) * r * 1.03), [Math.sin(a) * r * 1.03, 0, 0])); B.ico(o, .085 * r + .03, 0, 0, hex("#9d8cff"), [1.6, .3, .2]); } }
    B.ico([0, 1.05, -4.1], .34, 1, 0, PAL.cream, [.5, .2, .2]); B.tube([[0, .62, -4.1], [0, .8, -4.1]], [.5, .56], 7, glass[1], [1, 1]);      // and a small round stone, painted white
  }
}
const hexes3 = (...a) => a.map(hex);
/** A hand, red ochre, on something flat that faces x. */
export function hand(B, p, side, size, col = hex("#c4482f")) { const q = (y, z) => [p[0] + side * .04, p[1] + y * size, p[2] + z * size]; B.quad(q(-.3, -.26), q(-.3, .26), q(.16, .30), q(.16, -.30), col); for (let i = 0; i < 4; i++) { const z = -.25 + i * .165, l = [.42, .54, .52, .38][i]; B.quad(q(.14, z - .055), q(.14, z + .055), q(.14 + l, z + .05 + (i - 1.5) * .05), q(.14 + l, z - .05 + (i - 1.5) * .05), col); } B.quad(q(-.12, .24), q(.04, .28), q(.26, .56), q(.12, .60), col); }
/** How high the stern of each boat is, and how far back: where the rope is tied. */
export const STERN = [[.5, 6.1], [1.3, 4.3], [1.75, 5.4], [1.4, 4.7], [1.0, 5], [2.4, 8.2], [2.1, 4.9], [1.1, 4.7], [1.5, 2.6]];
/** The end of a rope, frozen as it hung. It was cut. */
export function ropeEnd(B, kind) { const [y, z] = STERN[kind], p = [[0, y, z - .4], [.05, y + .1, z + .2], [.25, y * .62, z + 1.0], [.55, .30, z + 1.7], [.95, .12, z + 2.6], [1.15, .32, z + 3.5], [1.2, .62, z + 4.2]]; B.tube(p, .085, 5, () => mix3(PAL.rope, PAL.dark, R() * .35), [1, 0]); B.tube([p[6], add(p[6], [.01, .05, .10])], .12, 7, PAL.cut, [PAL.cut, PAL.cut], [.35, 0, 0]); B.tube([[0, y - .06, z - .38], [0, y + .1, z - .22]], .16, 6, PAL.rope, [1, 1]); }
/** What the frost laid over a boat: slides off when she comes by. */
export function frost(B, kind) { const [, z] = STERN[kind], w = [.42, 1.3, 1.1, 1.0, 1.8, 1.6, 1.0, .75, 1.2][kind], y = [.5, 1.05, 1.0, .95, 1.05, 1.0, 1.05, 1.0, 3.4][kind]; for (let i = 0; i < 7; i++) { const t = (i + .5) / 7 * 2 - 1; B.ico([rr(-.2, .2) * w, y + .1 + .3 * Math.abs(t) ** 3, t * z * .85], [w * rr(.6, .95) * (1 - .5 * t * t), rr(.18, .34), z / 7 * rr(1.1, 1.5)], 1, .1, () => pick(PAL.snow)); } }
/** The staff a lantern hangs from. The light itself is drawn by the actors, at its hook. */
export const HOOK = [.55, 4.55];
export function staff(B) { B.tube([[0, -.6, 0], [.05, 2.4, 0], [.0, 4.6, 0]], [.09, .07, .05], 5, PAL.dark, [1, 1]); B.tube([[0, 4.5, 0], [.3, 4.86, 0], [.55, 4.78, 0]], .04, 4, PAL.dark, [1, 1]); }
export function lantern(B) { const at = (y, r) => ring(6, y, r, .5236); B.loft([at(-.62, .20), at(-.54, .24)], PAL.iron, [1, 1]); B.loft([at(-.54, .17), at(-.36, .21), at(-.18, .17)], PAL.lamp, [0, 0], [3.2, 0, .4]); B.loft([at(-.18, .26), at(-.04, .10), at(.04, .04)], PAL.iron, [1, 1]); for (let k = 0; k < 6; k++) { const a = k * 1.0472; B.tube([[Math.cos(a) * .21, -.54, Math.sin(a) * .21], [Math.cos(a) * .21, -.17, Math.sin(a) * .21]], .016, 3, PAL.iron, [0, 0]); } }

// ---- a harbour where everybody went home for supper
export function ship(B, p, turn, { len = 24, masts = 2, col = pick([hexes3("#5b4038", "#6a4b40"), hexes3("#3f4c66", "#4a5874"), hexes3("#7a4238", "#8a4d40")]), heel = 0, trim = PAL.cream } = {}) {
  placed(B, p, turn, () => {
    const n = 12, L = len / 2, w = len * .13, dk = len * .12, st = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1, a = Math.abs(t), b = w * Math.max(.03, 1 - a ** (t < 0 ? 2.1 : 4)) ** .7, up = (t < 0 ? .5 : .32) * dk * a ** 2.4; return [[b, dk + up, t * L], [b * 1.0, dk * .84 + up * .9, t * L], [b * .96, dk * .46 + up * .6, t * L], [b * .55, -.5, t * L * .94], [-b * .55, -.5, t * L * .94], [-b * .96, dk * .46 + up * .6, t * L], [-b * 1.0, dk * .84 + up * .9, t * L], [-b, dk + up, t * L]]; });
    for (let i = 0; i < n; i++) { for (let k = 0; k < 7; k++) B.quad(st[i][k], st[i][k + 1], st[i + 1][k + 1], st[i + 1][k], k === 0 || k === 6 ? trim : k === 1 || k === 5 ? pick(col) : mul(pick(col), .72)); if (i > 1 && i < n - 2) for (const s of [-1, 1]) { const q = mix3(st[i][s > 0 ? 1 : 6], st[i + 1][s > 0 ? 1 : 6], .5); B.box([q[0], q[1] - dk * .2, q[2]], [.14, dk * .2, len * .026], PAL.dark); icicle(B, [q[0] * 1.02, q[1] + dk * .15, q[2] + rr(-.6, .6)], rr(.4, 1.6), .09); } B.quad(add(st[i][0], [-.1, -.35, 0]), add(st[i][7], [.1, -.35, 0]), add(st[i + 1][7], [.1, -.35, 0]), add(st[i + 1][0], [-.1, -.35, 0]), pick(PAL.snow)); for (const k of [0, 7]) B.tube([st[i][k], st[i + 1][k]], .09, 4, trim, [0, 0]); }
    B.box([0, dk + 1.0, L * .58], [w * 1.2, 1.7, len * .16], pick(col)); B.box([0, dk + 1.95, L * .58], [w * 1.4, .3, len * .19], pick(PAL.snow)); B.tube([[0, dk + .4, -L * .92], [0, dk + len * .10, -L * 1.42]], [.16, .07], 5, PAL.wood[1], [1, 1]);
    for (let m = 0; m < masts; m++) { const z = lerp(-L * .48, L * .30, masts > 1 ? m / (masts - 1) : .4), h = len * (m === 0 && masts > 1 ? .62 : .72); bar(B, [0, 0, z], [0, dk + h, z], .17, PAL.wood[1], 6); for (const [u, k] of [[.42, .30], [.66, .22], [.86, .14]]) { const y = dk + h * u, q = len * k; bar(B, [-q, y, z - .1], [q, y, z - .1], .10, PAL.wood[1]); B.tube([[-q * .92, y - .16, z - .1], [-q * .4, y - .34, z - .1], [q * .4, y - .34, z - .1], [q * .92, y - .16, z - .1]], [.12, .30, .30, .12], 5, hex("#d9d3d8"), [1, 1]); B.box([0, y + .16, z - .1], [q * 1.9, .12, .26], pick(PAL.snow)); for (let i = 0; i < 7; i++) icicle(B, [lerp(-q, q, (i + R()) / 7), y - .12, z - .1], rr(.3, 1.2), .07); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) bar(B, [s * w * .95, dk + .1, z + (i - 1) * .9 + .8], [0, dk + h * .84, z], .028, PAL.dark, 3); if (m) bar(B, [0, dk + h * .84, z], [0, dk + len * .62 * .84, -L * .48], .028, PAL.dark, 3); else bar(B, [0, dk + h * .84, z], [0, dk + len * .10, -L * 1.42], .028, PAL.dark, 3); }
  }, { roll: heel });
}
/** The windows that light up are the actors' business; panes() says where they are, [x, y, z, turn, width, high]. */
export const HOUSE = { panes: [[-1.5, 1.7, 2.03], [1.5, 1.7, 2.03], [0, 4.1, 2.03]] };
export function house(B, p, turn, col, size = 1) {
  placed(B, p, turn, () => {
    const wall = pick(col), box = (c, s, k) => B.box(c, s, k); box([0, 1.4, 0], [5, 3.4, 4], wall); for (const s of [-1, 1]) for (const z of [-2, 2]) box([s * 2.5, 1.4, z], [.2, 3.4, .2], PAL.cream);
    for (const s of [-1, 1]) B.tri([-2.5, 3.1, s * 2], [2.5, 3.1, s * 2], [0, 5.9, s * 2], wall); for (const s of [-1, 1]) { const a = [s * 2.95, 2.65, -2.5], b = [s * 2.95, 2.65, 2.5], c = [0, 6.0, 2.5], d = [0, 6.0, -2.5], up = [s * .18, .42, 0]; B.quad(a, b, c, d, PAL.dark); B.quad(add(a, up), add(b, up), [0, 6.6, 2.55], [0, 6.6, -2.55], pick(PAL.snow)); B.quad(add(b, up), b, c, [0, 6.6, 2.55], pick(PAL.shade)); B.quad(a, b, add(b, up), add(a, up), pick(PAL.shade)); for (let i = 0; i < 6; i++) icicle(B, [s * 2.95, 2.7, lerp(-2.4, 2.4, (i + R()) / 6)], rr(.3, .9), .08); }
    box([1.3, 6.1, -.8], [.7, 1.8, .7], PAL.old[1]); box([1.3, 7.05, -.8], [.9, .25, .9], pick(PAL.snow)); for (const [x, y, z] of HOUSE.panes) { box([x, y, z - .02], [1.1, 1.2, .1], PAL.cream); box([x, y - .68, z + .08], [1.2, .16, .26], pick(PAL.snow)); } box([0, .9, 2.02], [.95, 2.1, .12], PAL.dark);
  }, { size });
}
export function lighthouse(B) {
  const n = 9, R9 = (y, r) => ring(n, y, r); B.loft([R9(-1, 7.5), R9(2.2, 6.6), R9(3.4, 5)], () => pick(PAL.ice.slice(1, 4)), [0, pick(PAL.snow)], [.12, .5, 0]);
  for (let i = 0; i < 6; i++) { const y0 = 3 + i * 3.8, y1 = y0 + 3.8, r = y => lerp(3.1, 1.95, (y - 3) / 23); B.loft([R9(y0, r(y0)), R9(y1, r(y1))], i % 2 ? hex("#f3ece6") : hex("#d2503f"), [0, 0]); }
  B.loft([R9(25.8, 2.9), R9(26.3, 3.0)], PAL.dark, [1, pick(PAL.snow)]); for (let k = 0; k < n; k++) { const a = k / n * tau; bar(B, [Math.cos(a) * 2.8, 26.2, Math.sin(a) * 2.8], [Math.cos(a) * 2.8, 27.4, Math.sin(a) * 2.8], .05, PAL.dark, 4); bar(B, [Math.cos(a) * 1.6, 26.2, Math.sin(a) * 1.6], [Math.cos(a) * 1.6, 29.6, Math.sin(a) * 1.6], .06, PAL.dark, 4); icicle(B, [Math.cos(a) * 2.95, 25.8, Math.sin(a) * 2.95], rr(1, 3.4), .16); }
  B.loft([R9(29.6, 2.2), R9(31.4, .9), R9(32.4, .1)], hex("#d2503f"), [PAL.dark, 1]); B.loft([R9(30.0, 2.15), R9(31.6, .86), R9(32.9, .1)].map(q => q.map(v => [v[0] * 1.04, v[1] + .15, v[2] * 1.04])), pick(PAL.snow), [0, 1]);
}
export function flagpole(B, h = 5.4) { B.tube([[0, -.5, 0], [0, h, 0]], [.08, .05], 5, PAL.dark, [1, 1]); B.ico([0, h + .1, 0], .12, 0, 0, PAL.yellow); }
/** The flag itself, along +x from its pole. stiff: frozen as it flew; otherwise it moves in the wind. */
export function flag(B, col, stiff) { const n = 6, P = (k, v) => [k / n * 2.4, v * .72 - (stiff ? .16 * Math.sin(k * .9) : k * .02), stiff ? .24 * Math.sin(k * 1.35) : 0]; B.sway = stiff ? 0 : q => clamp(q[0] / 2.4) * .7; for (let k = 0; k < n; k++) for (let v = 0; v < 2; v++) B.quad(P(k, v - 1), P(k + 1, v - 1), P(k + 1, v), P(k, v), v ^ k % 2 ? col : mix3(col, PAL.snow[1], .22)); B.sway = 0; if (stiff) for (let k = 1; k < 5; k++) icicle(B, [k / n * 2.4, -.7, 0], rr(.2, .7), .05); }

// ---- the last rower's things, two thirds of the way
export function windlass(B) {        // three poles over a hole, a drum, a crank, and the rope that goes down
  const w = PAL.wood; for (const a of [.5, 2.6, 4.7]) bar(B, [Math.cos(a) * 2.6, -.2, Math.sin(a) * 2.6], [Math.cos(a + .1) * -.18, 5.3, Math.sin(a + .1) * -.18], .12, w[1], 6); B.tube([[0, 4.9, 0], [0, 5.25, 0]], .3, 7, PAL.rope, [1, 1]);
  B.tube([[-.75, 1.75, 1.7], [.75, 1.75, 1.7]], .34, 8, w[2], [1, 1], undefined, 1, [0, 0, 1]); for (let i = 0; i < 6; i++) B.tube([[-.52 + i * .2, 1.75, 1.7], [-.36 + i * .2, 1.75, 1.7]], .42, 8, i % 2 ? PAL.rope : mul(PAL.rope, .8), [1, 1], undefined, 1, [0, 0, 1]); for (const s of [-1, 1]) { bar(B, [s * .8, -.1, 1.2], [s * .8, 1.9, 1.75], .09, w[1]); bar(B, [s * .8, -.1, 2.3], [s * .8, 1.9, 1.65], .09, w[1]); } bar(B, [.8, 1.75, 1.7], [1.25, 1.75, 1.7], .05, PAL.iron); bar(B, [1.25, 1.75, 1.7], [1.25, 2.3, 1.95], .05, PAL.iron); bar(B, [1.25, 2.3, 1.95], [1.7, 2.3, 1.95], .06, w[2]);
  bar(B, [0, 2.1, 1.55], [0, 4.85, .05], .06, PAL.rope); bar(B, [0, 4.85, 0], [0, -64, 0], .075, PAL.rope);
}
export function telescope(B) { for (const a of [.4, 2.5, 4.6]) bar(B, [Math.cos(a) * .9, 0, Math.sin(a) * .9], [0, 2.2, 0], .06, PAL.wood[1]); B.tube([[.75, 3.15, .25], [.18, 2.4, .06], [-.3, 1.75, -.1], [-.95, .9, -.32]], [.11, .14, .19, .24], 8, [hex("#c98f35"), hex("#e6b552"), hex("#c98f35")], [1, PAL.dark], [.08, .8, 0]); }
/** Five scratches: one, and one more, for every day. n: how many of them. */
export function tally(B, p, size, n = 5, bright = .16) { const one = (a, b, w) => { const d = norm(sub(b, a)), s = mul([-d[2], 0, d[0]], w); B.tri(add(a, s), sub(a, s), sub(b, mul(s, .5)), PAL.snow[1], [bright, 0, 0]); B.tri(add(a, s), sub(b, mul(s, .5)), add(b, mul(s, .5)), PAL.snow[1], [bright, 0, 0]); }; for (let i = 0; i < Math.min(4, n); i++) { const x = (i - 1.5) * .34 * size + rr(-.04, .04); one([p[0] + x, p[1], p[2] + .5 * size], [p[0] + x + rr(-.06, .06), p[1], p[2] - .5 * size], .055 * size); } if (n > 4) one([p[0] - .85 * size, p[1], p[2] + .30 * size], [p[0] + .85 * size, p[1], p[2] - .26 * size], .055 * size); }
/** What lies under the clear ice, very far down: your own river, in the evening, with every light on it that you lit. The jetty is at the origin. */
export const CROSS = [[-6.4, -.6], [5.6, .4]];        // where the small light sets out, and where it lands
export function home(B) {
  const mid = x => 9 * Math.sin(x / 34) + 4 * Math.sin(x / 15), wide = x => 7.2 + 1.6 * Math.sin(x / 11), g = H(["#2c5f49", "#24523f", "#33694a", "#3b6e44", "#5a6b3a"]), step = 6.4, keep = .5, dusk = hex("#e08a5a");
  for (let i = -42; i < 21; i++) for (let j = -13; j < 13; j++) { const q = (u, v) => { const x = (u + .3 * Math.sin(u * 3 + v * 5)) * step, z = (v + .3 * Math.sin(v * 4 + u)) * step, d = Math.abs(z - mid(x)) - wide(x); return [z, d < 0 ? -1.2 : 2.6 * noise(x * .08 + 9, z * .08) * Math.min(1, d * .2) + .05, x]; }; for (const t of [[q(i, j), q(i + 1, j), q(i + 1, j + 1)], [q(i, j), q(i + 1, j + 1), q(i, j + 1)]]) { const x = i * step, z = j * step, off = Math.abs(z - mid(x)) - wide(x), field = noise(x * .045 + 3, z * .045), lit = 1 - .55 * smooth(12, 58, off); B.tri(...t, mul(mix3(mix3(g[1], g[3], field), dusk, .10 * smooth(.55, .8, field) + .04 * R()), lit), [.32, 0, keep]); } }      // meadows, darker away from the river
  for (let i = -150; i < 76; i++) { const x = i * 1.8, y = x + 1.8, a = mid(x), b = mid(y), w = wide(x) + .3, v = wide(y) + .3, F = 5; for (let k = 0; k < F; k++) { const f = q => q / F * 2 - 1 + (q && q < F ? .12 * Math.sin(i * 2.1 + q * 4) : 0), c = mix3(hex("#256f8d"), hex("#79b9c6"), R() ** 2 * .9), P = [[a + f(k) * w, -.02, x], [a + f(k + 1) * w, -.02, x], [b + f(k + 1) * v, -.02, y + .5 * Math.sin(k * 3)], [b + f(k) * v, -.02, y + .5 * Math.sin(k * 3 - 3)]]; B.tri(P[0], P[1], P[2], c, [.36, .3, keep]); B.tri(P[0], P[2], P[3], mix3(c, hex("#1d5876"), .4), [.36, .3, keep]); } }
  for (let i = 0; i < 520; i++) { const x = rr(-266, 132), s = R() < .5 ? -1 : 1, z = mid(x) + s * (wide(x) + 1.6 + 60 * R() ** 1.9), h = rr(1.6, 3.8); if (Math.abs(x) < 8 && Math.abs(z - mid(x)) < 17) continue; const p = [z, .1, x], c = pick(H(["#2b7355", "#35805a", "#7b9440", "#cf8a3f", "#d8703a"])); for (let k = 0; k < 5; k++) { const a = k * 1.2566; B.tri([p[0] + Math.cos(a) * h * .36, .1, p[2] + Math.sin(a) * h * .36], [p[0] + Math.cos(a + 1.2566) * h * .36, .1, p[2] + Math.sin(a + 1.2566) * h * .36], [p[0], h, p[2]], c, [.22, 0, keep]); } }
  for (const [x, z] of CROSS) { const s = Math.sign(x); B.box([x + s * .9, .3, z], [3.6, .2, 1.1], PAL.wood[2], 0, [.4, 0, keep]); const c = [x + s * 4.6, 1, z - 1]; B.box(c, [2.8, 1.8, 3.4], PAL.cream, 0, [.45, 0, keep]); for (const e of [-1, 1]) B.quad([c[0] + e * 1.7, 1.8, c[2] - 2], [c[0] + e * 1.7, 1.8, c[2] + 2], [c[0], 3.5, c[2] + 2], [c[0], 3.5, c[2] - 2], PAL.red, [.45, 0, keep]); B.ico([x + s * 2.6, 1.3, z + 1], .5, 0, 0, PAL.lamp, [7, 0, .8]); B.ico([x + s * 3.0, 1.2, z - 2.6], .34, 0, 0, PAL.lamp, [6, 0, .8]); }
  bar(B, [CROSS[0][0], .3, CROSS[0][1]], [CROSS[1][0], .3, CROSS[1][1]], .07, PAL.cream, 3);
  for (let i = -12; i < 6; i++) { if (!i) continue; const x = i * 21 + 5, z = mid(x) + (i % 2 ? 1 : -1) * (wide(x) + 2.4); B.tube([[z, 0, x], [z, 4, x]], [.6, .4], 5, PAL.cream, [0, 1], [.35, 0, keep]); B.ico([z, 4.8, x], .8, 0, 0, PAL.lamp, [7, 0, .8]); }
}
/** The light that goes over and back, down there, and how it lies on the water. */
export function crossing(B) { const n = 12; for (let k = 0; k < n; k++) { const p = (k, r) => [Math.cos(k / n * tau) * r, .12, Math.sin(k / n * tau) * r]; B.tri([0, .12, 0], p(k, 1.5), p(k + 1, 1.5), hex("#ffb45e"), [1.5, 0, .5]); B.quad(p(k, 1.5), p(k + 1, 1.5), p(k + 1, 2.7), p(k, 2.7), hex("#b8783f"), [.55, 0, .5]); } B.tube([[0, .3, -1.5], [0, .3, 0], [0, .3, 1.5]], [.15, .45, .15], 5, hex("#e9a35f"), [1, 1], [.8, 0, .5]); B.ico([0, 1.1, 0], .62, 0, 0, PAL.lamp, [7.9, 0, .8]); }

// ---- the great wave
export const WAVE = { high: 66, half: 9.5, arch: 11, long: 128 };
// As high as a cathedral, and it never came down. It faces +z, where you come from; the tunnel runs through it along z, its middle at x = 0.
/** It breaks along these columns, each into a crest and what carried it: pieces from 0 on are crests, those from PIECES on stand under them. */
const COLUMNS = [0, 2, 4, 6, 8, 12, 22, 26, 28, 30, 32, 34], CREST = [4, 13]; export const PIECES = COLUMNS.length - 1;
const columnOf = i => { let c = 0; while (c < PIECES - 1 && COLUMNS[c + 1] <= i) c++; return c; };
const PROFILE = [[34, 0], [20, 5], [11, 13], [6, 24], [5, 36], [9, 47], [17, 55], [27, 59], [34, 56], [37, 50], [34, 58], [26, 64], [12, 66.5], [-6, 63], [-26, 52], [-52, 36], [-84, 18], [-120, 3], [-150, -2]], WIDE = 34;
const onWave = (i, j) => { const t = i / WIDE * 2 - 1, x = 15 * t + 175 * t * Math.abs(t) ** 1.1, k = (1 - .62 * Math.min(1, Math.abs(x) / 200) ** 1.6) * (1 + .07 * Math.sin(x * .05 + 1)), [z, y] = PROFILE[j]; return [x + 2.2 * Math.sin(j * 2.1 + i), y * k + (j && j < 17 ? 1.4 * Math.sin(i * 1.7 + j) : 0), z * (.6 + .4 * k) + 20 * (Math.abs(x) / 200) ** 2 + 1.5 * Math.sin(i * 2.3 + j)]; };
/** Where piece number c of the crest comes off, and how high the wave is there. */
export const waveAt = c => { const i = (COLUMNS[c] + COLUMNS[c + 1]) / 2, a = onWave(Math.floor(i), CREST[0]), b = onWave(Math.ceil(i), CREST[1]), top = onWave(Math.round(i), 12); return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, top: top[1], back: [13, 14, 15, 16, 17].map(j => onWave(Math.round(i), j)) }; };
/** part: "wave" (whole), "tunnel", "ship", or the number of a piece, for the faces where it broke. pieces: filled with the piece each triangle belongs to. */
export function greatWave(B, part, pieces) {
  const { high, half, arch, long } = WAVE, N = WIDE, P = onWave, prof = PROFILE;
  if (part === "wave") {
    const of = (i, crest) => { while (pieces && pieces.length < B.N.length / 12) pieces.push(columnOf(i) + (crest ? 0 : PIECES)); };
    const inHole = (x, y, z) => Math.abs(x) < half + 2 && y < arch + 2.5 && z < 40;
    const face = (a, b, c, j) => { const m = mul(add(add(a, b), c), 1 / 3), t = clamp(m[1] / high); if (inHole(...m) && (j < 3 || j > 15)) return; if (j > 13 && [a, b, c].some(q => Math.abs(q[0]) < half + 2 && q[1] < arch + 4)) return;      // nothing hangs over the way out
      const c0 = j < 6 ? mix3(PAL.ice[3], PAL.ice[1], t * 1.3) : j < 9 ? mix3(PAL.ice[1], PAL.clear, R()) : j < 13 ? pick(PAL.snow) : mix3(pick(PAL.shade), PAL.ice[2], .5 * R()); B.tri(a, b, c, c0, [j < 6 ? .10 + .30 * t : j < 9 ? .46 : j < 13 ? .05 : .03, j < 9 ? .6 : 0, .1]); };
    for (let i = 0; i < N; i++) for (let j = 0; j < prof.length - 1; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if ((i + j) % 2) { face(a, b, c, j); face(a, c, d, j); } else { face(a, b, d, j); face(b, c, d, j); } of(i, j >= CREST[0] && j < CREST[1]); }
    for (let i = 0; i < 150; i++) { const t = rr(0, N - 1), k = Math.floor(t), a = P(k, 9), b = P(k + 1, 9), q = mix3(a, b, t - k), l = rr(3, 13) * (R() < .1 ? 1.7 : 1); icicle(B, add(q, [0, .8, 0]), l, rr(.3, .8)); of(k, true); }
    for (let i = 0; i < 90; i++) { const k = Math.floor(rr(0, N)), q = P(k, 7 + Math.floor(R() * 5)), r = rr(1, 3.4); B.ico(add(q, [rr(-4, 4), rr(0, 2), rr(-2, 4)]), [r * 1.2, r * .8, r], 0, .2, pick(PAL.snow)); of(k, true); }
  } else if (part === "ship") ship(B, [0, 0, 0], 0, { len: 27, masts: 2, heel: 0 });      // somebody had been out in it
  else if (typeof part === "number") {      // broken ice: blue and clear, darker inside
    const c = part % PIECES, crest = part < PIECES, i0 = COLUMNS[c], i1 = COLUMNS[c + 1], [j0, j1] = CREST, ring = i => (crest ? Array.from({ length: j1 - j0 + 1 }, (_, k) => P(i, j0 + k)) : [...Array.from({ length: j0 + 1 }, (_, k) => P(i, k)), ...Array.from({ length: prof.length - j1 }, (_, k) => P(i, j1 + k))]), ice = () => mix3(PAL.ice[1 + Math.floor(R() * 3)], PAL.clear, .35 * R()), glint = [.22, .7, .1];
    for (const i of [i0, i1]) { const r = ring(i), q = P(i, 12), cen = crest ? [q[0], q[1] - 7, q[2]] : [q[0], 6, -16]; if (!crest && Math.abs(q[0]) < half + 5) continue; for (let k = 0; k + 1 < r.length; k++) { const m = mix3(mix3(r[k], r[k + 1], .5), cen, .45); B.tri(r[k], r[k + 1], m, ice(), glint); B.tri(r[k], m, cen, ice(), glint); B.tri(r[k + 1], cen, m, ice(), glint); } }
    for (let i = i0; i < i1; i++) { const at = (i, u) => { const q = mix3(P(i, j0), P(i, j1), u); return u > 0 && u < 1 ? [q[0], q[1] + (3.5 * Math.sin(i * 2.7 + u * 9) + (crest ? -1 : 0)), q[2]] : q; }; for (let k = 0; k < 3; k++) B.quad(at(i, k / 3), at(i + 1, k / 3), at(i + 1, (k + 1) / 3), at(i, (k + 1) / 3), ice, glint); }
  } else {
    const n = 11, rows = 18, at = (i, k) => { const z = 31 - i / rows * (long + 6), a = Math.PI * k / n, w = half + .9 * noise(i * .7, k * .9) + 6 * smooth(3, 0, i) + 8 * smooth(rows - 3, rows, i), h = arch + 1.3 * noise(i * .6 + 5, k * .8) + 5 * smooth(3, 0, i) + 6 * smooth(rows - 3, rows, i); return [Math.cos(a) * w, Math.sin(a) ** .8 * h - .5, z]; };
    for (let i = 0; i < rows; i++) for (let k = 0; k < n; k++) { const m = Math.abs(k - n / 2 + .5) / (n / 2), deep = clamp(.25 * m + 1.25 * (noise(i * .42 + 3, k * .5) - .25)), tone = () => { const v = clamp(deep + rr(-.13, .13)); return v < .5 ? mix3(PAL.ice[0], PAL.ice[2], v * 2) : mix3(PAL.ice[2], PAL.ice[3], v * 2 - 1); }, a = at(i, k), b = at(i, k + 1), c = at(i + 1, k + 1), d = at(i + 1, k), g = [.30 - .20 * deep, .7, .2]; if ((i + k) % 2) { B.tri(a, b, c, tone(), g); B.tri(a, c, d, tone(), g); } else { B.tri(a, b, d, tone(), g); B.tri(b, c, d, tone(), g); } }
    for (let i = 0; i < 90; i++) { const u = rr(2, rows - 2), k = R() < .5 ? rr(.6, 3) : rr(n - 3, n - .6), i0 = Math.floor(u), k0 = Math.floor(k), q = mix3(mix3(at(i0, k0), at(i0, k0 + 1), k - k0), mix3(at(i0 + 1, k0), at(i0 + 1, k0 + 1), k - k0), u - i0), s = -Math.sign(q[0]), l = rr(.35, .8), P = (y, z) => [q[0] + s * .3, q[1] + y * l, q[2] + z * l], c = R() < .3 ? PAL.clear : PAL.ice[5], g = [c === PAL.clear ? .6 : 0, .6, .2]; B.quad(P(0, -1), P(.34, -.2), P(0, .7), P(-.34, -.2), c, g); B.tri(P(0, .55), P(.36, 1.15), P(-.36, 1.15), c, g); }      // a shoal, caught in the wall
    for (let i = 0; i < 46; i++) { const u = rr(1, rows - 1), k = rr(3, n - 3), q = at(Math.floor(u), Math.floor(k)); icicle(B, [q[0], q[1] + .2, q[2] - rr(0, 7)], rr(.5, 2.4), rr(.1, .24)); }
  }
}
/** A bolt that struck, and stayed. From the cloud down to the ice at the origin. */
export function bolt(B, h) {
  const go = (p, end, r0, r1, n, wild) => { const path = [p]; for (let i = 1; i <= n; i++) { const t = i / n, q = mix3(p, end, t); path.push(i === n ? end : [q[0] + rr(-wild, wild), q[1], q[2] + rr(-wild, wild)]); } B.tube(path, path.map((_, i) => lerp(r0, r1, i / n)), 4, [.86, .82, 1], [1, 1], [2.6, .3, .7]); return path; };
  const main = go([rr(-6, 6), h, 0], [0, -.5, 0], .95, .42, 13, 4.6); for (const [i, l, s] of [[2, 26, 1], [4, 34, -1], [6, 22, 1], [7, 26, -1], [9, 15, 1], [10, 12, -1]]) { const p = main[i], e = add(p, [s * l * rr(.6, .9), -l * rr(.7, 1), rr(-8, 8)]), b = go(p, e, .36, .05, 6, 2.2); if (l > 20) go(b[3], add(b[3], [s * rr(3, 9), -rr(7, 13), rr(-4, 4)]), .18, .03, 4, 1.2); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * tau + rr(-.2, .2), l = rr(5, 13); go([0, .05, 0], [Math.cos(a) * l, .05, Math.sin(a) * l], .26, .02, 5, .9); }
}
export function stormCloud(B) { for (let i = 0; i < 54; i++) { const a = R() * tau, q = Math.sqrt(R()) * 170, r = rr(16, 34) * (1.15 - q / 260); B.ico([Math.cos(a) * q * 1.5, rr(-6, 10) + r * .3, Math.sin(a) * q], [r * 1.6, r * .7, r * 1.4], 1, .12, () => mix3(hex("#39405c"), hex("#565b7c"), R()), undefined, -8 - R() * 5); } }

// ---- what lives here
export function bird(B, part) { const w = hexes3("#f7f3ee", "#e8e6ea"), d = hex("#3c4358"); if (part === "wing") { B.quad([0, 0, -.32], [.95, .06, -.42], [.95, .06, .02], [0, 0, .30], w[0]); B.tri([.95, .06, -.42], [2.1, .02, .14], [.95, .06, .02], d); return; } B.tube([[0, .02, -1.0], [0, .06, -.72], [0, .02, -.2], [0, 0, .42], [0, .04, .85]], [.03, .13, .21, .14, .04], 6, w[0], [1, 1]); B.tri([0, .04, -1.0], [.05, 0, -1.0], [0, .0, -1.34], PAL.red); B.ico([0, .13, -.78], [.13, .08, .15], 0, 0, d); for (const s of [-1, 1]) B.tri([0, .04, .7], [s * .30, .02, 1.45], [0, .04, 1.0], w[1]); }
/** A reindeer, facing -z, its feet at y = 0. part: "body" or one "leg", which hangs from its own origin. */
export function deer(B, part) {
  const c = hexes3("#8a6a58", "#9b7a64", "#7b5d4e"), pale = hex("#e4d6c8"), dark = hex("#4a3a38");
  if (part === "leg") { B.tube([[0, .1, 0], [0, -.62, .05], [0, -1.26, 0]], [.15, .085, .055], 5, [c[2], dark], [1, 1], undefined, 1, [0, 0, 1]); B.box([0, -1.3, -.03], [.14, .12, .2], dark); return; }
  B.tube([[0, 1.75, -1.05], [0, 1.72, -.5], [0, 1.68, .3], [0, 1.78, .95], [0, 1.72, 1.15]], [.30, .47, .44, .40, .16], 8, () => pick(c), [1, 1]); B.ico([0, 1.56, -.95], [.26, .4, .3], 1, .06, pale); B.tube([[0, 1.85, -1.0], [0, 2.3, -1.45], [0, 2.62, -1.7]], [.27, .21, .17], 7, [pale, c[1]], [0, 0]); B.tube([[0, 2.74, -1.52], [0, 2.66, -1.95], [0, 2.52, -2.32]], [.17, .16, .09], 6, c[0], [1, dark]); B.ico([0, 1.95, 1.2], [.1, .14, .1], 0, 0, pale);
  for (const s of [-1, 1]) { B.tri([s * .1, 2.8, -1.6], [s * .42, 2.86, -1.45], [s * .14, 2.68, -1.5], c[0]); const a = [s * .1, 2.86, -1.62], b = [s * .55, 3.5, -1.25], e = [s * .75, 4.25, -1.55]; B.tube([a, b, e], [.05, .045, .02], 4, pale, [1, 1]); for (const [p, q] of [[mix3(a, b, .35), [s * .25, 3.25, -2.2]], [b, [s * .95, 3.9, -.95]], [mix3(b, e, .5), [s * .5, 4.3, -1.9]]]) B.tube([p, q], [.035, .015], 3, pale, [1, 1]); }
}
export function deerSnow(B) { for (const [z, r] of [[-.6, .34], [0, .42], [.6, .38]]) B.ico([rr(-.05, .05), 2.12, z], [r, .13, r * 1.1], 1, .08, pick(PAL.snow)); }

// ---- beyond the edge
export function puff(B) { for (const [x, y, z, r] of [[0, 0, 0, 1], [1.05, -.16, .2, .72], [-1.0, -.12, -.15, .78], [.35, .5, -.1, .66], [-.4, .36, .3, .6]]) B.ico([x, y, z], [r, r * .78, r], 1, .09, hex("#fff1ec"), [.06, 0, 0], -.42); }
/** A piece of the ice that broke off, and stayed up. */
export function floe(B, r) { const n = 9, a0 = R() * 6, f = Array.from({ length: n }, () => rr(.75, 1.2)), row = (y, k) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * tau; return [Math.cos(a) * r * f[i] * k, y + rr(-.05, .05) * r, Math.sin(a) * r * f[i] * k]; }), q = [row(0, 1), row(-r * .22, 1.02), row(-r * .6, .66), row(-r * 1.05, .26)]; for (let i = 0; i < 3; i++) B.loft([q[i], q[i + 1]], () => mix3(PAL.ice[i + 1], PAL.ice[i], R()), [0, 0], [.22, .6, 0]); B.fan(q[3], [0, -r * 1.5, 0], PAL.ice[4], [.2, .6, 0]); B.fan(q[0].map(v => [v[0] * 1.03, v[1] + .1, v[2] * 1.03]), [0, r * .1, 0], pick(PAL.snow)); for (let i = 0; i < 6; i++) { const k = Math.floor(R() * n); icicle(B, q[1][k], r * rr(.2, .6), r * .05); } if (r > 6) { const k = Math.round(r) % 4, p = [r * .2, 0, -r * .1]; if (k === 0) horns(B, p, r * .5, r * 1.05, { lit: .8 }); else if (k === 1) wedge(B, p, r * .42, r * .62, { lit: .8, turn: R() * 6 }); else if (k === 2) needles(B, p, r * .8, 7, { lit: .8 }); else horns(B, p, r * .44, r * .7, { lit: .8, n: 2 }); } }
/** Ice from one wall to the other, high over the way. */
export function iceArch(B, x0, x1, high, z, thick, lit = .5) {
  const n = 12, path = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1; return [lerp(x0, x1, i / n) + rr(-.3, .3), high * Math.max(-.05, 1 - Math.abs(t) ** 2.6) + rr(-.3, .3), z + rr(-.5, .5)]; }), r = path.map((_, i) => thick * (.72 + .55 * Math.abs(i / n * 2 - 1) ** 2) * rr(.88, 1.12));
  B.tube(path, r, 7, q => mix3(PAL.ice[3], PAL.ice[0], clamp(q[1] / high) * .9 + rr(-.1, .1)), [0, 0], [.24 * lit, .6, 0]); for (let i = 2; i < n - 1; i++) for (let k = 0; k < 2; k++) icicle(B, [path[i][0] + rr(-.8, .8), path[i][1] - r[i] * .8, z + rr(-.6, .6)], rr(.4, 2), .12); for (let i = 3; i < n - 2; i++) B.ico([path[i][0], path[i][1] + r[i] * .75, z], [(x1 - x0) / n * .62, .4, thick * .9], 0, .12, pick(PAL.snow));
}
/** Water that froze as it fell: a sheet of columns, down from [0, high, 0]. Its corner numbers tell the actors where to let it run. */
export function fallShape(wide, high, at) { const n = Math.max(4, Math.round(wide / .8)), m = 9; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const P = (a, b) => { const t = b / m, u = a / n - .5; return [u * wide * (1 + .25 * t) + .12 * Math.sin(b * 2 + a), high * (1 - t) - .2, .55 * Math.sqrt(t) * 2.2 + .42 * Math.sin(a * 2.6) + .15 * Math.sin(a * 5 + b)]; }; at([P(i, j), P(i + 1, j), P(i + 1, j + 1)], [P(i, j), P(i + 1, j + 1), P(i, j + 1)]); } }
/** A waterspout that stopped: it stands on the ice like a twisted column, as high as a tower. */
export function spout(B, h) {
  const n = 12, m = 22, at = (i, k) => { const t = i / m, y = t * h, r = lerp(2.4, 4.2, t) + 17 * t ** 3.2, a = (k + (i % 2) * .5) / n * tau + t * 5.5, q = r * (1 + .13 * Math.sin(k * 2.6 + i * 1.1)); return [Math.sin(t * 5.2) * 3.4 * t + Math.cos(a) * q, y, Math.cos(t * 4.1) * 2.6 * t + Math.sin(a) * q]; };
  for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const j = k + 1, s = (k + i) % 6, c = s < 2 ? PAL.clear : s < 4 ? PAL.ice[1] : PAL.ice[2], g = [.10 + .16 * (s < 2), .5, .15], a = at(i, k), b = at(i, j), d = at(i + 1, k), e = at(i + 1, j); if (i % 2) { B.tri(a, b, e, c, g); B.tri(a, e, d, mix3(c, PAL.ice[3], .25), g); } else { B.tri(a, b, d, c, g); B.tri(b, e, d, mix3(c, PAL.ice[3], .25), g); } }
  for (let i = 0; i < 30; i++) { const a = R() * tau, q = rr(10, 30), r = rr(4, 9); B.ico([Math.cos(a) * q, h + rr(-4, 5), Math.sin(a) * q], [r * 1.5, r * .7, r * 1.4], 1, .1, mix3(PAL.shade[0], PAL.lilac[1], R() * .7), [0, 0, .2]); }
  crown(B, [0, 0, 0], 6.5, 5); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = rr(4, h * .7), q = 5 + y * .16 + rr(1, 5); B.ico([Math.cos(a) * q, y, Math.sin(a) * q], rr(.2, .6), 0, .1, PAL.clear, [.3, .6, 0]); }
}
/** A camp of people who stopped for tea. The tents are lit from inside when she goes by. */
export function tent(B, col = hex("#f0803a")) { const w = 1.7, h = 2.5, L = 2.4, g = [1.0, 0, .2]; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z0 = lerp(-L, L, i / 4), z1 = lerp(-L, L, (i + 1) / 4), sag = z => .16 * Math.sin((z / L + 1) * 1.571); B.quad([s * w, 0, z0], [s * w, 0, z1], [0, h - sag(z1), z1], [0, h - sag(z0), z0], i % 2 ? col : mix3(col, PAL.yellow, .5), g); } B.tri([-w, 0, -L], [w, 0, -L], [0, h, -L], mix3(col, PAL.red, .3), g); B.tri([-w, 0, L], [-.25, 0, L + .1], [0, h, L], mix3(col, PAL.red, .4), g); B.tri([w, 0, L], [.25, 0, L + .1], [0, h, L], mix3(col, PAL.red, .4), g); }
export function sledge(B, p, turn) { placed(B, p, turn, () => { const w = PAL.wood; for (const s of [-1, 1]) { B.tube([[s * .6, .9, -2.4], [s * .6, .25, -2.1], [s * .6, .05, -1.4], [s * .6, .05, 1.8]], .06, 4, w[1], [1, 1], undefined, 1, [1, 0, 0]); for (const z of [-1.2, 0, 1.2]) bar(B, [s * .6, .05, z], [s * .55, .5, z], .05, w[1], 4); } for (let i = 0; i < 7; i++) B.box([0, .55, -1.5 + i * .5], [1.4, .07, .34], w[2]); B.box([0, .95, -.9], [1.0, .75, .9], w[0]); B.box([.05, .9, .3], [1.1, .6, 1.0], PAL.teal); B.box([0, 1.35, .3], [1.15, .16, 1.05], pick(PAL.snow)); B.box([-.05, .85, 1.25], [.9, .5, .6], w[2]); }); }
export function kettle(B, p) { placed(B, p, 0, () => { for (const a of [.4, 2.5, 4.6]) bar(B, [Math.cos(a) * .9, 0, Math.sin(a) * .9], [0, 2.1, 0], .05, PAL.dark, 4); bar(B, [0, 2.0, 0], [0, 1.2, 0], .02, PAL.dark, 3); B.tube([[0, .7, 0], [0, .85, 0], [0, 1.1, 0], [0, 1.2, 0]], [.22, .34, .28, .1], 8, PAL.iron, [1, 1]); B.tube([[.3, .95, 0], [.6, 1.15, 0]], [.06, .04], 5, PAL.iron, [1, 1]); for (let i = 0; i < 7; i++) { const a = i / 7 * tau; B.ico([Math.cos(a) * .7, .08, Math.sin(a) * .7], rr(.13, .2), 0, .1, PAL.old[1]); } }); }
