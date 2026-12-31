// Everything that stands in Lantern City, built from flat triangles. Houses and quays are drawn in their own measure,
// [along the quay, up, away from the water], and B.tf puts them in place.
//
// The city has its own way of shining (see the paint in actors/city.js). What shines by itself is drawn inside shine(),
// which says at what moment it wakes. What stands near a lamp gets the warmth of it in bake(). Both go dark together.
import { R, add, clamp, cross, h2, hex, lerp, mix3, mul, norm, pick, rr, sub } from "../maths.js";
import * as M from "../models.js";

export const TOP = 1.15;              // height of the quays above the water
export const AWAKE = .4;              // in the last channel of a triangle: below this it is wind, from here on the moment a light wakes
const H = l => l.map(hex);
export const C = {
  wall: H(["#d8694f", "#dca048", "#c95f74", "#3f8f93", "#5a68b0", "#7fb08a", "#ead2a6", "#8a5490", "#b0563f", "#5f93b8"]), brick: H(["#9c5342", "#85463c", "#a9634a", "#7a4348"]), noble: H(["#ecd3b0", "#dba995", "#c9b7c9", "#e3bd84", "#a9b7c9"]),
  roof: H(["#8f3f3a", "#5b4270", "#2f5670", "#454a74", "#a3553c"]), trim: hex("#f6e4c4"), dark: hex("#2b2338"), wood: H(["#8a5a40", "#6d4632", "#a9744a"]), stone: H(["#8f8896", "#9d95a0", "#7f7a8c"]), pave: H(["#8d8492", "#a0949c", "#7d788a", "#958a90"]), iron: hex("#2d2f40"),
  lamp: H(["#ff9434", "#ff8226", "#ffaa48", "#ff9b3a"]), paper: H(["#ff5a2c", "#ff8a26", "#ffb23a", "#ff4658", "#ffd9a0"]), glass: H(["#28d6c0", "#ff5f8a", "#ffb02e", "#7a7bff", "#8fe05a", "#ff7440"]), cloth: H(["#f2ead9", "#e86a55", "#f0bd58", "#6fb0c4", "#e9a3b4", "#7d8fd0"]), leaf: H(["#3f7f58", "#4f955a", "#356b52", "#6aa65c"]), bloom: H(["#ff8fa8", "#ffc2cc", "#ffd76a", "#ff6a5a", "#e8a3ff"]), moon: hex("#ffe9bf"), gold: hex("#e9b64a"),
};

// ---- tools
export const shine = (B, t, draw) => { const was = B.sway, ao = B.ao; B.sway = AWAKE + (1 - AWAKE) * clamp(t, 0, 1); B.ao = 1; draw(); B.sway = was; B.ao = ao; };
export const within = (B, f, draw) => { const was = B.tf; B.tf = was ? p => was(f(p)) : f; draw(); B.tf = was; };
export const set = (x, y, z, turn = 0, k = 1) => { const c = Math.cos(turn) * k, s = Math.sin(turn) * k; return p => [x + p[0] * c + p[2] * s, y + p[1] * k, z - p[0] * s + p[2] * c]; };
/** A lamp that warms what is around it. */
export const warm = (B, p, k = 1) => { if (B.lights) B.lights.push([...(B.tf ? B.tf(p) : p), k]); };
/** Lays the light of all lamps on everything that does not shine by itself. */
export function bake(B) {
  const cell = 10, grid = new Map(), key = (i, j) => i * 4096 + j, { P, N, M: m } = B;
  for (const l of B.lights) { const i = Math.floor(l[0] / cell), j = Math.floor(l[2] / cell); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = key(i + a, j + b); grid.has(k) ? grid.get(k).push(l) : grid.set(k, [l]); } }
  for (let v = 0, n = P.length / 3; v < n; v++) {
    if (m[v * 4 + 3] >= AWAKE * 255 - 1) continue;
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], near = grid.get(key(Math.floor(x / cell), Math.floor(z / cell)));
    if (!near) continue;
    let e = 0;
    for (const l of near) { const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, q = dx * dx + dy * dy + dz * dz; if (q > 100) continue; const f = (dx * N[v * 4] + dy * N[v * 4 + 1] + dz * N[v * 4 + 2]) / (127 * Math.sqrt(q) + 1e-3); e += l[3] * (.35 + .65 * Math.abs(f)) * (1 - q / 100) / (1 + q * .30); }
    m[v * 4] = Math.min(255, m[v * 4] + e / (1 + .30 * e) * 32);
  }
}
const ringAt = (n, r, y, x = 0, z = 0, a0 = .5) => Array.from({ length: n }, (_, k) => { const a = (k + a0) / n * 6.283; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; });
export const column = (B, p, r0, r1, h, n, col, caps = [0, 1]) => B.loft([ringAt(n, r0, p[1], p[0], p[2]), ringAt(n, r1, p[1] + h, p[0], p[2])], col, caps);
/** Turned on a lathe: profile = [[radius, height], ...]. */
export const turned = (B, p, profile, n, col, caps = [0, 0], m) => B.loft(profile.map(([r, y]) => ringAt(n, r, p[1] + y, p[0], p[2])), col, caps, m);
const slab = (B, u0, u1, y0, y1, v0, v1, col, m) => B.loft([[[u0, y0, v0], [u1, y0, v0], [u1, y0, v1], [u0, y0, v1]], [[u0, y1, v0], [u1, y1, v0], [u1, y1, v1], [u0, y1, v1]]], col, [1, 1], m);

// ---- lanterns
/** kind: 0 round, 1 drum, 2 long, 3 crescent moon, 4 star. It hangs from p. swing: 0 to 1. */
export function lantern(B, p, r, kind, col, t = R(), swing = .3, glow = rr(1.5, 2.3)) {
  const m = [glow, swing, .3], c = [p[0], p[1] - r * (kind === 2 ? 1.7 : 1.1), p[2]];
  shine(B, t, () => {
    if (kind === 0) B.ico(c, [r, r * .86, r], 0, .04, col, m);
    else if (kind === 1) turned(B, c, [[r * .55, -r * .8], [r, -r * .2], [r * .9, r * .5], [r * .45, r * .85]], 6, col, [1, 1], m);
    else if (kind === 2) turned(B, c, [[r * .5, -r * 1.5], [r * .72, -r], [r * .72, r], [r * .5, r * 1.5]], 6, col, [1, 0], m);
    else if (kind === 3) {      // a paper crescent, seen from both sides
      const n = 7, out = [], inn = []; for (let i = 0; i <= n; i++) { const a = -1.9 + i / n * 3.8 + 2.6; out.push([Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25]); const b = -1.62 + i / n * 3.24 + 2.6; inn.push([Math.cos(b) * r * .98 + .42 * r, Math.sin(b) * r * .98 - .26 * r]); }
      for (let i = 0; i < n; i++) for (const d of [-.16, .16]) { const q = ([x, y], k) => [c[0] + x, c[1] + y, c[2] + d * r * k]; const e = i === 0 || i === n - 1 ? .5 : 1; B.quad(q(out[i], e), q(out[i + 1], e), q(inn[i + 1], e), q(inn[i], e), col, m); }
    } else for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 1.571, w = .628, tip = [c[0] + Math.cos(a) * r * 1.35, c[1] + Math.sin(a) * r * 1.35, c[2]], s = [-1, 1].map(k => [c[0] + Math.cos(a + k * w) * r * .55, c[1] + Math.sin(a + k * w) * r * .55, c[2]]); for (const d of [-.35, .35]) { const h = [c[0], c[1], c[2] + d * r]; B.tri(s[0], tip, h, col, m); B.tri(s[1], tip, h, col, m); } }
  });
}
/** A string of lanterns between two points. */
export function strung(B, a, b, sag, n, o = {}) {
  const at = u => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)], cols = o.cols || C.paper, kinds = o.kinds || [0, 1, 2];
  for (let i = 0; i <= n; i++) { const p = at(i / (n + 1)), q = at((i + 1) / (n + 1)); B.quad(p, q, add(q, [0, .055, 0]), add(p, [0, .055, 0]), C.dark); if (i) lantern(B, p, (o.r || .3) * rr(.8, 1.25), pick(kinds), pick(cols), o.t ? o.t(i / (n + 1)) : R(), .35, o.glow); }
  if (o.warm !== 0) for (const u of [.2, .5, .8]) warm(B, at(u), o.warm ?? .8);
}
/** The city's own lamp post: a crook with a small round moon hanging from it. All of them are copies of the great tower. */
export function lamppost(B, p, h = 3.7, toward = -1, t = R(), k = 1.7, col = C.iron) {
  const P = (x, y) => [p[0], p[1] + y, p[2] + toward * x], bend = [];
  for (let i = 0; i <= 6; i++) { const a = Math.PI - i / 6 * 3.5; bend.push(P(.55 + Math.cos(a) * .55, h + Math.sin(a) * .62)); }
  B.tube([P(0, 0), P(0, .5), P(0, h), ...bend.slice(1)], [.14, .075, .06, .055, .05, .05, .045, .04, .03], 4, col, [0, 1], undefined, 1, [1, 0, 0]);
  const c = P(1.08, h - .42); shine(B, t, () => B.ico(c, .33, 1, 0, C.moon, [2.1, 0, .35])); warm(B, c, k);
}

// ---- houses. o: w (width), d (depth), floors, fh (height of a floor), y (foot), detail 0 to 2, shape of the roof, wall, roof, trim, glow (colours of the windows), shop, arch, balcony
export function house(B, o) {
  const { w, d = 8, floors, fh = 3.5, y = TOP, detail = 2, shape = "gable", wall, roof = pick(C.roof), trim = C.trim, jet = .13, glow = C.lamp, wake = 0, from = 0, balcony = 0 } = o;
  const h = floors * fh, a = w / 2 - .03, lean = o.lean ?? rr(-.014, .014), at = (f, u, yy, v = 0) => [u + lean * (yy - y), yy, v - jet * f], base = o.base || (detail > 1 && R() < .5 ? mix3(wall, C.dark, .35) : wall), cols = detail > 1 ? 3 : 1;
  const plain = B.ao, eave = y + h;
  // a window: frame, two panes with a bar between them, sill, shutters. It wakes when its own moment comes, and a few never do.
  const pane = (f, u, yy, ww, hh, arch) => {
    const t = R() < (o.asleep ?? .13) ? 1 : wake + (1 - wake) * R() * .97, c = pick(glow), m = [rr(.75, 1.7), 0, .3], v = -.05;
    if (detail > 0) { B.quad(at(f, u - ww / 2 - .11, yy - .1, -.03), at(f, u + ww / 2 + .11, yy - .1, -.03), at(f, u + ww / 2 + .11, yy + hh + .1, -.03), at(f, u - ww / 2 - .11, yy + hh + .1, -.03), trim); }
    shine(B, t, () => { B.quad(at(f, u - ww / 2, yy, v), at(f, u + ww / 2, yy, v), at(f, u + ww / 2, yy + hh, v), at(f, u - ww / 2, yy + hh, v), c, m); if (arch) B.fan(Array.from({ length: 6 }, (_, i) => { const q = i / 5 * Math.PI; return at(f, u + Math.cos(q) * ww / 2, yy + hh + Math.sin(q) * ww / 2, v); }), at(f, u, yy + hh, v), c, m); });
    if (detail > 1) {
      B.quad(at(f, u - .045, yy, v - .02), at(f, u + .045, yy, v - .02), at(f, u + .045, yy + hh, v - .02), at(f, u - .045, yy + hh, v - .02), C.dark); B.quad(at(f, u - ww / 2, yy + hh * .6, v - .02), at(f, u + ww / 2, yy + hh * .6, v - .02), at(f, u + ww / 2, yy + hh * .6 + .08, v - .02), at(f, u - ww / 2, yy + hh * .6 + .08, v - .02), C.dark);
      B.quad(at(f, u - ww / 2 - .2, yy - .12, 0), at(f, u + ww / 2 + .2, yy - .12, 0), at(f, u + ww / 2 + .2, yy - .1, -.28), at(f, u - ww / 2 - .2, yy - .1, -.28), trim);
      if (!arch && o.shutter) for (const s of [-1, 1]) B.quad(at(f, u + s * (ww / 2 + .05), yy - .05, -.06), at(f, u + s * (ww / 2 + .52), yy - .05, -.2), at(f, u + s * (ww / 2 + .52), yy + hh + .05, -.2), at(f, u + s * (ww / 2 + .05), yy + hh + .05, -.06), o.shutter);
      if (!arch && R() < .3) flowers(B, at(f, u, yy - .02, -.3), ww * .9);
      if (t < .5) warm(B, at(f, u, yy + hh / 2, -.7), .28);
    }
  };
  for (let f = from; f < floors; f++) {
    const y0 = y + f * fh, y1 = y0 + fh, col = f === 0 ? base : wall;
    for (let i = 0; i < cols; i++) { const u0 = lerp(-a, a, i / cols), u1 = lerp(-a, a, (i + 1) / cols); B.quad(at(f, u0, y0), at(f, u1, y0), at(f, u1, y1), at(f, u0, y1), col); }
    for (const s of [-1, 1]) B.quad(at(f, s * a, y0), at(f, s * a, y0, d + jet * f), at(f, s * a, y1, d + jet * f), at(f, s * a, y1), mul(col, .82));
    if (f > from) { B.quad(at(f - 1, -a, y0), at(f - 1, a, y0), at(f, a, y0), at(f, -a, y0), C.dark); if (detail > 0) B.quad(at(f, -a, y0 - .02, -.05), at(f, a, y0 - .02, -.05), at(f, a, y0 + .2, -.05), at(f, -a, y0 + .2, -.05), trim); }
    if (f === 0 && detail > 1) { ground(B, o, at, pane, a); continue; }
    if (detail === 0 && f < floors - 2) continue;
    const arch = o.arch, n = Math.max(1, Math.round(w / (arch ? 2.7 : detail ? 2.3 : 2.6))), ww = arch ? 1.25 : .98;
    for (let i = 0; i < n; i++) if (detail || R() < .8) pane(f, lerp(-a, a, (i + .5) / n), y0 + fh * .27, ww, fh * (arch ? .42 : .5), arch);
    if (balcony === f && detail > 1) balustrade(B, at, f, y0, a * .82);
  }
  if (detail > 1 && o.bay && floors > 2) {      // a bay that leans out over the street, two floors high
    const f0 = 1, bw = Math.min(1.35, a * .5), u = (o.bay < 0 ? -1 : 1) * (a - bw - .35), y0 = y + f0 * fh - .1, h2 = fh * 2 - .5, v0 = -jet * f0, P = (x, yy, d) => [u + x, yy, v0 - d], sideOf = [[-bw, 0, -bw * .62, .95], [-bw * .62, .95, bw * .62, .95], [bw * .62, .95, bw, 0]];
    for (const [x0, d0, x1, d1] of sideOf) { B.quad(P(x0, y0, d0), P(x1, y0, d1), P(x1, y0 + h2, d1), P(x0, y0 + h2, d0), trim); B.tri(P(x0, y0, d0), P(x1, y0, d1), P(0, y0 - .8, 0), C.dark); B.tri(P(x0 * 1.12, y0 + h2, d0 * 1.12), P(x1 * 1.12, y0 + h2, d1 * 1.12), P(0, y0 + h2 + 1.3, 0), roof); for (const k of [0, 1]) { const q = (t, v) => { const x = lerp(x0, x1, t), d = lerp(d0, d1, t); return P(x * 1.02, y0 + h2 * (k * .5 + v), d + .03); }, t = R() < .2 ? 1 : wake + (1 - wake) * R() * .9; shine(B, t, () => B.quad(q(.12, .09), q(.88, .09), q(.88, .43), q(.12, .43), pick(glow), [rr(1.1, 1.8), 0, .3])); B.quad(q(.47, .09), q(.53, .09), q(.53, .43), q(.47, .43), C.dark); } }
    warm(B, P(0, y0 + 1, 1.6), .7);
  }
  if (detail > 1 && o.turret) {      // a round corner tower with a pointed hat
    const u = o.turret * (a - .3), top = eave + rr(1.5, 3), hat = rr(3.4, 5), c = [u, 0, .5]; B.loft([ringAt(8, .3, y + fh * .8, c[0], c[2]), ringAt(8, 1.35, y + fh * 1.25, c[0], c[2]), ringAt(8, 1.35, top, c[0], c[2])], () => mix3(wall, trim, .1 + .1 * R()), [0, 0]); turned(B, c, [[1.75, top], [.9, top + hat * .4], [.04, top + hat]], 8, roof, [1, 0]); turned(B, c, [[1.42, top - .3], [1.42, top]], 8, trim);
    for (let yy = y + fh * 1.6; yy < top - 1.2; yy += fh * .9) for (let k = 4; k < 8; k++) { const e = (k + 1) / 8 * 6.283, q = (d, v) => [c[0] + Math.cos(e) * 1.27 - Math.sin(e) * d, yy + v, c[2] + Math.sin(e) * 1.27 + Math.cos(e) * d]; if (R() < .75) shine(B, wake + (1 - wake) * R() * .9, () => B.quad(q(-.24, 0), q(.24, 0), q(.24, 1.3), q(-.24, 1.3), pick(glow), [1.6, 0, .3])); }
  }
  if (detail > 1 && o.ivy) for (let i = 0; i < 70; i++) { const k = R(), yy = y + .2 + k * k * h * .8, u = o.ivy * (a - .1 - (1 - k) * R() * 2.4), q = at(Math.min(floors - 1, Math.floor((yy - y) / fh)), u, yy, -.09), z = rr(.12, .23), e = R() * 6.283, p = (g, d) => add(q, [Math.cos(e + g) * z * d, Math.sin(e + g) * z * d, -.05 * R()]); B.tri(p(0, 1.3), p(2.2, .8), p(4.1, .8), pick(C.leaf)); }
  if (detail > 1 && o.beams) for (let f = 1; f < floors; f++) { const y0 = y + f * fh; for (const s of [-1, 1]) { const u = s * (a - .12); B.quad(at(f, u - .12, y0, -.04), at(f, u + .12, y0, -.04), at(f, u + .12, y0 + fh, -.04), at(f, u - .12, y0 + fh, -.04), C.wood[1]); } }
  // the roof
  const F = floors - 1, over = .32, dd = d + jet * F, line = (u, yy, v) => at(F, u, yy, v), dk = mul(roof, .7);
  const slopes = (ap, v0) => { for (const s of [-1, 1]) { B.quad(line(s * (a + over), eave - .12, v0), line(s * (a + over), eave - .12, dd), line(0, ap, dd), line(0, ap, v0), roof); if (detail) B.quad(line(s * (a + over), eave - .12, v0), line(s * (a + over), eave - .34, v0), line(0, ap - .22, v0), line(0, ap, v0), trim); } };
  if (shape === "gable") { const ap = eave + w * rr(.5, .72); B.tri(line(-a, eave, 0), line(a, eave, 0), line(0, ap - .1, 0), wall); slopes(ap, -.35); if (detail) pane(F, 0, eave + .35, .72, w * .17, 0); }
  else if (shape === "step") { const n = 4, ap = eave + w * .62; for (let i = 0; i < n; i++) { const q = a * (1 - i / n) + .1, y0 = lerp(eave, ap, i / n), y1 = lerp(eave, ap, (i + 1) / n) + .25; slab(B, ...[line(-q, 0, 0)[0], line(q, 0, 0)[0]], y0, y1, -jet * F - .1, -jet * F + .35, i % 2 ? wall : mix3(wall, trim, .12)); if (detail) for (const s of [-1, 1]) slab(B, ...[line(s * q, 0, 0)[0] - .3, line(s * q, 0, 0)[0] + .3], y1, y1 + .14, -jet * F - .16, -jet * F + .4, trim); } slopes(ap - .3, .3); if (detail) pane(F, 0, eave + .4, .8, w * .17, 1); }
  else if (shape === "bell") { const out = [[a, 0], [a * .98, .8], [a * .62, 1.5], [a * .55, 2.6], [a * .3, 3.5], [0, 3.9]].map(([u, q]) => [u, eave + q * w / 7.2]), pts = [...out, ...out.slice(0, -1).reverse().map(([u, q]) => [-u, q])].map(([u, q]) => line(u, q, -.08)); B.fan(pts, line(0, eave + 1, -.08), wall); if (detail) for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; B.quad(p, q, add(q, [0, .16, .5]), add(p, [0, .16, .5]), trim); } slopes(eave + w * .48, .3); if (detail) pane(F, 0, eave + .5, .8, w * .16, 1); }
  else if (shape === "hip") { const ap = eave + rr(2.2, 3.4), e = a + over, q = [line(-e, eave, -over), line(e, eave, -over), line(e, eave, dd), line(-e, eave, dd)], r0 = line(0, ap, dd * .35), r1 = line(0, ap, dd * .65); B.tri(q[0], q[1], r0, roof); B.quad(q[1], q[2], r1, r0, roof); B.quad(q[0], q[3], r1, r0, roof); B.tri(q[2], q[3], r1, dk); if (detail > 1) dormer(B, line(0, eave + .35, 0), roof, trim, wall, glow); }
  else { slab(B, line(-a - .25, 0, 0)[0], line(a + .25, 0, 0)[0], eave - .1, eave + .3, -jet * F - .35, dd, trim); if (detail > 1) { const n = Math.round(w / .9); for (let i = 0; i < n; i++) { const u = line(lerp(-a, a, (i + .5) / n), 0, 0)[0]; B.box([u, eave + .6, -jet * F - .15], [.2, .62, .2], trim); } slab(B, line(-a - .1, 0, 0)[0], line(a + .1, 0, 0)[0], eave + .88, eave + 1.03, -jet * F - .28, -jet * F, trim); } else B.quad(line(-a, eave + .3, .4), line(a, eave + .3, .4), line(a, eave + 1.6, 2.2), line(-a, eave + 1.6, 2.2), roof); }
  if (detail > 0) for (const s of [-1, 1]) if (R() < .5) { const u = s * a * rr(.45, .75), p = line(u, 0, dd * rr(.3, .6)), top = eave + rr(2.6, 4); slab(B, p[0] - .3, p[0] + .3, eave - .2, top, p[2] - .3, p[2] + .3, C.brick[1]); if (detail > 1) slab(B, p[0] - .38, p[0] + .38, top, top + .16, p[2] - .38, p[2] + .38, C.brick[3]); }
  B.ao = plain;
}
// the ground floor: a door with a lamp and windows, or a shop, or an open arcade
function ground(B, o, at, pane, a) {
  const { w, fh = 3.5, y = TOP, trim = C.trim, wake = 0 } = o, Q = (u, yy, v = 0) => at(0, u, yy, v), rect = (u0, u1, y0, y1, v, col, m) => B.quad(Q(u0, y0, v), Q(u1, y0, v), Q(u1, y1, v), Q(u0, y1, v), col, m);
  if (o.arcade) {
    const n = Math.max(2, Math.round(w / 3.1)), s = w / n;
    shine(B, wake + .3 * R(), () => rect(-a, a, y, y + fh - .5, .1, pick(C.lamp), [.9, 0, .3])); rect(-a, a, y + fh - .75, y + fh, -.12, trim);
    for (let i = 0; i <= n; i++) { const u = lerp(-a + .25, a - .25, i / n), p = Q(u, y, -.75); column(B, p, .24, .2, fh - .9, 6, trim); if (i < n) for (let k = 0; k < 5; k++) { const c0 = u + s / 2, r = s / 2 - .2, f = q => [Math.cos(q) * r, Math.sin(q) * r * .55], q0 = f(Math.PI * k / 5), q1 = f(Math.PI * (k + 1) / 5), b = y + fh - 1.75; B.quad(Q(c0 + q0[0], b + q0[1], -.75), Q(c0 + q1[0], b + q1[1], -.75), Q(c0 + q1[0], y + fh - .4, -.75), Q(c0 + q0[0], y + fh - .4, -.75), trim); } warm(B, Q(u, y + 1.6, -1.4), .9); }
    slab(B, Q(-a, 0)[0], Q(a, 0)[0], y + fh - .45, y + fh, -.95, 0, trim); return;
  }
  const door = o.shop ? a * .62 : rr(-.35, .35) * w, c = pick(C.wall);
  rect(door - .72, door + .72, y, y + 2.75, -.04, trim); rect(door - .56, door + .56, y, y + 2.15, -.08, mix3(c, C.dark, .35)); shine(B, wake + .5 * R(), () => rect(door - .56, door + .56, y + 2.22, y + 2.62, -.08, pick(C.lamp), [1.6, 0, .3])); slab(B, Q(door, 0)[0] - .85, Q(door, 0)[0] + .85, y, y + .16, -.6, 0, C.stone[0]);
  if (o.shop) {
    const u0 = -a + .4, u1 = door - .95, awn = o.awning || pick(C.wall), n = Math.max(3, Math.round((u1 - u0) / .75));
    rect(u0 - .12, u1 + .12, y + .5, y + 2.65, -.04, C.wood[1]); shine(B, wake + .35 * R(), () => rect(u0, u1, y + .62, y + 2.5, -.08, pick(C.lamp), [1.35, 0, .3]));
    for (let i = 1; i < 4; i++) { const u = lerp(u0, u1, i / 4); rect(u - .04, u + .04, y + .62, y + 2.5, -.1, C.wood[1]); }
    for (let i = 0; i < 6; i++) { const u = lerp(u0 + .3, u1 - .3, i / 5), q = Q(u, y + .85, -.16); B.ico(q, [.17, .2, .12], 0, .1, pick(C.wall)); }      // what is for sale, dark against the light
    for (let i = 0; i < n; i++) { const p = lerp(u0 - .2, u1 + .2, i / n), q = lerp(u0 - .2, u1 + .2, (i + 1) / n), k = i % 2 ? C.trim : awn; B.quad(Q(p, y + 3.05, -.05), Q(q, y + 3.05, -.05), Q(q, y + 2.55, -1.35), Q(p, y + 2.55, -1.35), k); B.tri(Q(p, y + 2.55, -1.35), Q(q, y + 2.55, -1.35), Q((p + q) / 2, y + 2.25, -1.36), k); }
    if (o.sign) { const q = Q(door + .95, y + 3.3, -1.0); B.tube([Q(door + .95, y + 3.55, 0), Q(door + .95, y + 3.55, -1.35)], .045, 3, C.iron, [0, 0]); within(B, set(q[0], q[1], q[2], 1.571), () => (o.sign > 1 ? lantern(B, [0, 0, 0], .42, 3, C.moon, wake + .3, 0, 1.4) : (B.box([0, -.45, 0], [.95, .7, .07], pick(C.wall)), B.ico([0, -.45, -.06], [.2, .2, .06], 0, 0, C.gold)))); }
    warm(B, Q((u0 + u1) / 2, y + 1.7, -1.3), 1.5);
  } else {
    const n = Math.round(w / 2.6); for (let i = 0; i < n; i++) { const u = lerp(-a, a, (i + .5) / n); if (Math.abs(u - door) > 1.4) pane(0, u, y + 1.0, .95, 1.35, 0); }
    const s = door > 0 ? -1 : 1, q = Q(door + s * 1.0, y + 2.5, -.42); B.tube([Q(door + s, y + 2.75, 0), Q(door + s, y + 2.75, -.42)], .04, 3, C.iron, [0, 0]); lantern(B, [q[0], q[1] + .2, q[2]], .2, 1, pick(C.lamp), wake + R() * .4, .1, 2.6); warm(B, [q[0], q[1] - .1, q[2] - .25], 1.3);
  }
}
export function flowers(B, p, w) { B.box(add(p, [0, -.08, 0]), [w, .2, .26], C.wood[0]); for (let i = 0; i < w / .16; i++) { const q = add(p, [rr(-.5, .5) * w, rr(.03, .2), rr(-.14, .1)]), r = rr(.09, .16); B.tri(add(q, [-r, 0, 0]), add(q, [r, .02, 0]), add(q, [rr(-.05, .05), r * 1.6, -.05]), R() < .55 ? pick(C.bloom) : pick(C.leaf)); } }
function balustrade(B, at, f, y, a) {
  const v = -1.05, p = at(f, -a, y, v), q = at(f, a, y, 0); slab(B, p[0], q[0], y - .14, y + .06, p[2], q[2], C.trim);
  for (let i = 0; i <= 8; i++) { const u = lerp(-a, a, i / 8), k = at(f, u, y, v + .06); B.tube([k, add(k, [0, .95, 0])], .035, 3, C.iron, [0, 0]); } const b = at(f, 0, y + 1.0, v + .06); B.box(b, [a * 2 + .08, .07, .1], C.iron); for (const s of [-1, 1]) B.box(at(f, s * a, y + 1.0, v / 2), [.07, .07, 1], C.iron); if (R() < .6) flowers(B, at(f, rr(-.4, .4) * a, y + .75, v - .1), a * .9);
}
function dormer(B, p, roof, trim, wall, glow) { const [x, y, z] = p, q = (u, v, w) => [x + u, y + v, z + w]; B.quad(q(-.6, 0, .1), q(.6, 0, .1), q(.6, 1.2, .1), q(-.6, 1.2, .1), trim); shine(B, R(), () => B.quad(q(-.42, .15, .06), q(.42, .15, .06), q(.42, 1.05, .06), q(-.42, 1.05, .06), pick(glow), [1.8, 0, .3])); for (const s of [-1, 1]) { B.quad(q(s * .75, 1.15, -.1), q(s * .75, 1.15, 2.4), q(0, 1.75, 2.4), q(0, 1.75, -.1), roof); B.tri(q(s * .6, 0, .1), q(s * .6, 1.2, .1), q(s * .6, 1.2, 2.2), wall); } B.tri(q(-.6, 1.2, .1), q(.6, 1.2, .1), q(0, 1.7, .1), trim); }

// ---- on the quay
export function stall(B, p, turn, col) {
  within(B, set(p[0], p[1], p[2], turn), () => {
    B.box([0, .55, 0], [2.7, .8, 1.2], C.wood[2]); for (const x of [-1.4, 1.4]) for (const z of [-.7, .7]) B.tube([[x, 0, z], [x, z < 0 ? 2.35 : 2.8, z]], .05, 4, C.wood[1], [0, 0]);
    for (let i = 0; i < 6; i++) { const a = -1.6 + i * .533, b = a + .533, k = i % 2 ? C.trim : col; B.quad([a, 2.85, .9], [b, 2.85, .9], [b, 2.3, -1.15], [a, 2.3, -1.15], k); B.tri([a, 2.3, -1.15], [b, 2.3, -1.15], [(a + b) / 2, 2.0, -1.17], k); }
    for (let i = 0; i < 3; i++) { const x = -.9 + i * .9, k = pick([...C.wall, ...C.bloom]); for (let j = 0; j < 5; j++) B.ico([x + rr(-.28, .28), 1.05 + (j > 3 ? .2 : 0), rr(-.4, .3)], .17, 0, .08, k); }
    for (const x of [-1.05, 0, 1.05]) lantern(B, [x, 2.4, -1.0], .23, pick([0, 1, 3]), pick(C.paper), R() * .5, .15, 2.4); warm(B, [0, 1.75, -.4], 1.1);
  });
}
export const crates = (B, p) => { for (let i = 0; i < 3; i++) B.box(add(p, [rr(-.7, .7), .35 + (i === 2 ? .62 : 0), rr(-.5, .5)]), [.7, .66, .7], pick(C.wood), R()); B.ico(add(p, [rr(-1, 1), .4, .7]), [.38, .5, .38], 1, .03, C.wood[0]); };
export function tub(B, p, h = 2, bloom = false) { turned(B, p, [[.42, 0], [.5, .55], [.44, .56]], 6, C.wood[0], [0, 1]); B.tube([p, add(p, [0, h * .6, 0])], .05, 4, C.wood[1], [0, 0]); B.ico(add(p, [0, h * .8, 0]), [h * .3, h * .33, h * .3], 1, .1, pick(C.leaf)); if (bloom) for (let i = 0; i < 12; i++) { const a = R() * 6.28, e = rr(-.4, 1), c = Math.cos(e), q = add(p, [Math.cos(a) * c * h * .32, h * .8 + Math.sin(e) * h * .34, Math.sin(a) * c * h * .32]); B.ico(q, .09, 0, 0, pick(C.bloom)); } }
export const bollard = (B, p) => turned(B, p, [[.17, 0], [.13, .42], [.22, .5], [.16, .64]], 6, C.iron, [0, 1]);
/** A striped pole to tie up at, in the water. */
export function pole(B, p, col, lit = 0) { const h = rr(3, 3.8), n = 7, lean = rr(-.12, .12); for (let i = 0; i < n; i++) column(B, [p[0] + lean * i / n, p[1] - .8 + h * i / n, p[2]], .13, .13, h / n, 6, i % 2 ? C.trim : col, [0, i === n - 1]); if (lit) { lantern(B, [p[0] + lean, p[1] - .8 + h + .5, p[2]], .2, 1, pick(C.lamp), R(), 0, 2.2); warm(B, [p[0], p[1] + h - .4, p[2]], .6); } }
/** Steps from the quay down into the water. Local measure. */
export function steps(B, u, w) { for (let i = 0; i < 6; i++) slab(B, u - w / 2, u + w / 2, -.6, TOP - .02 - i * .24, -.42 * (i + 1), -.42 * i + .02, C.stone[i % 3]); }
export function washing(B, a, b, sag, n) {
  const at = u => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)], d = norm(sub(b, a));
  for (let i = 0; i < 12; i++) { const p = at(i / 12), q = at((i + 1) / 12); B.quad(p, q, add(q, [0, .03, 0]), add(p, [0, .03, 0]), C.trim); }
  for (let i = 0; i < n; i++) {
    const p = at((i + 1) / (n + 1)), w = rr(.32, .62), h = rr(.7, 1.45), k = pick(C.cloth), what = R(), q = (u, v, z = 0) => [p[0] + d[0] * u, p[1] - v, p[2] + d[2] * u + z];
    B.sway = r => .30 * clamp((p[1] - r[1]) / h);
    if (what < .4) { B.quad(q(-w, 0), q(w, 0), q(w, h * .5, .05), q(-w, h * .5, .05), k); B.quad(q(-w, h * .5, .05), q(w, h * .5, .05), q(w, h), q(-w, h), k); } else if (what < .7) { B.quad(q(-w * .62, 0), q(w * .62, 0), q(w * .66, h * .8), q(-w * .66, h * .8), k); for (const s of [-1, 1]) B.quad(q(s * w * .6, 0), q(s * w * 1.25, h * .42), q(s * w * .95, h * .5), q(s * w * .6, h * .28), k); } else for (const s of [-1, 1]) B.quad(q(s * w * .06, .02), q(s * w * .62, .02), q(s * w * .7, h), q(s * w * .2, h), k);
    B.sway = 0;
  }
}
/** A paved way across the water on one arch, high enough to row under. x0, x1: its feet. Crosses at z. */
export function arch(B, x0, x1, z, o = {}) {
  const { wide = 3, rise = 6.4, col = C.stone, rail = 0, lamps = 1, t = 0 } = o;
  const n = 14, c = (x0 + x1) / 2, a = (x1 - x0) / 2, under = q => [c + Math.cos(q) * a, -.7 + Math.sin(q) * (rise + .7)], deck = q => [c + Math.cos(q) * (a + 4.2), deckAt(Math.cos(q) * (a + 4.2) / (a + 4.2), rise)], st = () => pick(col);
  for (let i = 0; i < n; i++) {
    const q0 = Math.PI * i / n, q1 = Math.PI * (i + 1) / n, u0 = under(q0), u1 = under(q1), d0 = deck(q0), d1 = deck(q1);
    B.quad([...u0, z - wide / 2], [...u1, z - wide / 2], [...u1, z + wide / 2], [...u0, z + wide / 2], mul(st(), .8));
    for (const s of [-1, 1]) { const zz = z + s * wide / 2, e0 = mix3([...u0, zz], [c, .5, zz], -.055), e1 = mix3([...u1, zz], [c, .5, zz], -.055); B.quad([...u0, zz], [...u1, zz], [...d1, zz], [...d0, zz], st); B.quad([...u0, zz + s * .07], [...u1, zz + s * .07], [e1[0], e1[1], zz + s * .07], [e0[0], e0[1], zz + s * .07], i % 2 ? C.trim : mul(C.trim, .8)); const lip = (p, h) => [p[0], p[1] + h, zz]; if (rail) { B.quad(lip(d0, .95), lip(d1, .95), lip(d1, 1.05), lip(d0, 1.05), C.iron); B.quad(lip(d0, 0), [d0[0] + .07, d0[1], zz], [d0[0] + .07, d0[1] + 1, zz], lip(d0, 1), C.iron); } else { B.quad(lip(d0, 0), lip(d1, 0), lip(d1, .85), lip(d0, .85), st); B.quad(lip(d0, .85), lip(d1, .85), [d1[0], d1[1] + .85, zz - s * .3], [d0[0], d0[1] + .85, zz - s * .3], C.trim); B.quad([d0[0], d0[1], zz - s * .3], [d1[0], d1[1], zz - s * .3], [d1[0], d1[1] + .85, zz - s * .3], [d0[0], d0[1] + .85, zz - s * .3], st); } }
    B.quad([...d0, z - wide / 2], [...d1, z - wide / 2], [...d1, z + wide / 2], [...d0, z + wide / 2], pick(C.pave));
  }
  if (o.badge) { const y = rise - .1; B.fan(ringAt(9, .72, 0).map(([x, , v]) => [c + x, y + v, z + wide / 2 + .1]), [c, y, z + wide / 2 + .1], C.dark); lantern(B, [c, y + .62, z + wide / 2 + .22], .5, 3, C.moon, .1, 0, 1.5); }
  if (o.lit) for (const s of [-1, 1]) for (let i = 1; i < 12; i++) { const q = Math.PI * i / 12, p = under(q); lantern(B, [p[0], p[1] + .15, z + s * (wide / 2 + .3)], .26, pick([0, 1, 2]), pick(C.paper), R() * .6, .3, 2); if (i % 3 === 0) warm(B, [p[0], p[1] - .6, z + s * (wide / 2 + .8)], 1.6); }
  if (lamps) for (const u of [-.55, .55]) { const p = [c + u * a, deckAt(u * a / (a + 4.2), rise) + .8, z + wide / 2 - .15]; lamppost(B, p, 1.9, 1, t * R()); }
}
/** Height of the way over such a bridge. u: -1 to 1 from foot to foot. */
export const deckAt = (u, rise = 6.4) => TOP + (rise + .55 - TOP) * (1 - u * u) ** 1.15;

// ---- boats
/** A hull that lies along z with its bow toward -z. */
export function hull(B, L, b, h, col, o = {}) {
  const n = o.n || 8, sec = t => { const e = Math.abs(t * 2 - 1), k = Math.pow(Math.max(0, 1 - e ** (o.fine || 2.6)), .8) * b + .05, lift = (o.sheer ?? .5) * e ** 2.4, z = (t - .5) * L; return [[-k, h + lift, z], [-k * .82, h * .3, z], [-k * .3, -.35, z], [k * .3, -.35, z], [k * .82, h * .3, z], [k, h + lift, z]]; };
  for (let i = 0; i < n; i++) { const p = sec(i / n), q = sec((i + 1) / n); for (let k = 0; k < 5; k++) B.quad(p[k], p[k + 1], q[k + 1], q[k], k === 0 || k === 4 ? (o.band || col) : col); B.quad([p[0][0] * .9, p[0][1] - h * .42, p[0][2]], [p[5][0] * .9, p[5][1] - h * .42, p[5][2]], [q[5][0] * .9, q[5][1] - h * .42, q[5][2]], [q[0][0] * .9, q[0][1] - h * .42, q[0][2]], C.wood[1]); for (const s of [0, 5]) B.quad(p[s], q[s], add(q[s], [0, .1, 0]), add(p[s], [0, .1, 0]), o.trim || C.trim); }
}
export function skiff(B, p, turn, kind = 0) {
  within(B, set(p[0], p[1], p[2], turn), () => {
    const col = mix3(pick(C.wall), C.dark, .25);
    if (kind === 0) { hull(B, 7.4, .72, .5, col, { sheer: 1.0, fine: 2 }); B.quad([-.6, .5, -.9], [.6, .5, -.9], [.6, .5, .5], [-.6, .5, .5], pick(C.cloth)); B.tube([[0, 1.3, -3.6], [0, 2.1, -3.8]], .04, 3, C.iron, [0, 0]); lantern(B, [0, 2.2, -3.75], .2, 1, pick(C.paper), R(), 0, 2.4); }
    else { hull(B, 6.4, 1.0, .62, col); for (let i = 0; i < 5; i++) { const k = pick([...C.wall, ...C.bloom, C.leaf[1]]), z = -1.7 + i * .85; for (let j = 0; j < 6; j++) B.ico([rr(-.55, .55), .55 + rr(0, .2), z + rr(-.25, .25)], .2, 0, .1, k); } for (const z of [-1.9, 1.6]) for (const s of [-1, 1]) B.tube([[s * .8, .5, z], [s * .8, 2.2, z]], .04, 3, C.wood[1], [0, 0]); for (const s of [-1, 1]) B.quad([s * .95, 2.05, -2.1], [s * .95, 2.05, 1.8], [0, 2.5, 1.8], [0, 2.5, -2.1], pick(C.cloth)); lantern(B, [0, 2.1, -2.2], .26, 0, pick(C.paper), R(), 0, 2.4); warm(B, [0, 1.6, -1], 1); }
  });
}
/** A great ship, lying along z, bow toward -z. */
export function ship(B, p, turn, col, sails = 0) {
  within(B, set(p[0], p[1], p[2], turn), () => {
    const L = 40, n = 14, dk = C.wood[2], sec = t => { const e = Math.max(0, t < .3 ? 1 - t / .3 : (t - .8) / .2 * .45), k = 4.3 * Math.sqrt(Math.max(0, 1 - e * e)) + .1, y = 4.6 + 3.4 * Math.abs(t - .42) ** 1.6 * 2.6, z = (t - .5) * L; return [[-k, y, z], [-k * 1.04, y * .55, z], [-k * .8, .4, z], [-k * .35, -1, z], [k * .35, -1, z], [k * .8, .4, z], [k * 1.04, y * .55, z], [k, y, z]]; };
    for (let i = 0; i < n; i++) { const a = sec(i / n), b = sec((i + 1) / n), up = mix3(col, C.trim, .75); for (let k = 0; k < 7; k++) B.quad(a[k], a[k + 1], b[k + 1], b[k], k === 0 || k === 6 ? (i % 1 ? col : col) : k === 1 || k === 5 ? mul(col, .7) : C.dark); for (const s of [0, 7]) { B.quad(a[s], b[s], add(b[s], [0, .3, 0]), add(a[s], [0, .3, 0]), C.gold); const m0 = mix3(a[s], a[s ? 6 : 1], .42), m1 = mix3(b[s], b[s ? 6 : 1], .42), o = s ? .05 : -.05; B.quad(add(m0, [o, 0, 0]), add(m1, [o, 0, 0]), add(m1, [o, .22, 0]), add(m0, [o, .22, 0]), up); if (i > 1 && i < n - 1) { const c = mix3(m0, m1, .5); shine(B, R(), () => B.quad(add(c, [o * 2, -1.15, -.4]), add(c, [o * 2, -1.15, .4]), add(c, [o * 2, -.4, .4]), add(c, [o * 2, -.4, -.4]), pick(C.lamp), [1.9, 0, .4])); } } B.quad([a[0][0], a[0][1] - .8, a[0][2]], [a[7][0], a[7][1] - .8, a[7][2]], [b[7][0], b[7][1] - .8, b[7][2]], [b[0][0], b[0][1] - .8, b[0][2]], dk); }
    // the stern, with its gallery of windows
    const S = sec(1), z = L / 2; B.fan(S, [0, 3.5, z], col); slab(B, -3.3, 3.3, 7.5, 10.6, z - 6, z + .4, col); slab(B, -3.6, 3.6, 10.6, 10.9, z - 6.2, z + .7, C.gold); for (let i = 0; i < 4; i++) for (const y of [4.6, 8.3]) { const x = -2.4 + i * 1.6; shine(B, R() * .8, () => B.quad([x - .5, y, z + .45], [x + .5, y, z + .45], [x + .5, y + 1.5, z + .45], [x - .5, y + 1.5, z + .45], pick(C.lamp), [2.2, 0, .4])); } for (const s of [-1, 1]) { shine(B, 0, () => B.ico([s * 2.6, 12, z + .4], .45, 1, 0, C.lamp[2], [3, 0, .4])); for (let i = 0; i < 3; i++) shine(B, R(), () => B.quad([s * 3.34, 8.4, z - 5.2 + i * 1.8], [s * 3.34, 8.4, z - 4.2 + i * 1.8], [s * 3.34, 9.8, z - 4.2 + i * 1.8], [s * 3.34, 9.8, z - 5.2 + i * 1.8], pick(C.lamp), [2, 0, .4])); }
    B.tube([[0, 7.5, -L / 2 + 1], [0, 12, -L / 2 - 9]], [.3, .12], 5, C.wood[1], [0, 1]);
    const tops = []; for (const [mz, h] of [[-10, 29], [1, 35], [12, 25]]) {
      B.tube([[0, 4, mz], [0, h * .6, mz], [0, h, mz]], [.42, .3, .1], 6, C.wood[1], [0, 1]); tops.push([0, h, mz]);
      for (const [k, w] of [[.42, 7.4], [.66, 5.6], [.86, 3.8]]) { const y = h * k; B.tube([[-w, y - .2, mz], [0, y, mz], [w, y - .2, mz]], [.07, .16, .07], 4, C.wood[1], [0, 0]); if (sails) { const H1 = h * .17, m = 6; for (let i = 0; i < m; i++) { const u0 = lerp(-w * .92, w * .92, i / m), u1 = lerp(-w * .92, w * .92, (i + 1) / m), bow = (u, q) => -Math.cos(u / w * 1.4) * 1.6 * Math.sin(q * 2.4), q = (u, j) => [u * (1 + .08 * j), y - .2 - j * H1, mz + bow(u, j)]; for (let j = 0; j < 2; j++) B.quad(q(u0, j / 2), q(u1, j / 2), q(u1, (j + 1) / 2), q(u0, (j + 1) / 2), C.cloth[0]); } } else B.tube([[-w * .9, y - .42, mz], [0, y - .3, mz], [w * .9, y - .42, mz]], [.12, .3, .12], 5, C.cloth[0], [1, 1]); }
      B.sway = q => .2 * clamp(q[2] - mz) / 3; B.tri([0, h, mz], [0, h - 1.1, mz], [0, h - .55, mz + 3], pick(C.wall)); B.sway = 0;
    }
    const line = [[0, 12, -L / 2 - 9], ...tops, [0, 11, z]]; for (let i = 0; i < 4; i++) strung(B, line[i], line[i + 1], i % 3 ? 1.6 : 1.2, 9, { r: .34, kinds: [0], cols: C.lamp, warm: 0, glow: 2.4 });
    for (const [mz, h] of [[-10, 29], [1, 35], [12, 25]]) for (const s of [-1, 1]) strung(B, [0, h * .84, mz], [s * 4.2, 5.4, mz + 3], .3, 6, { r: .26, kinds: [0], cols: C.lamp, warm: 0 });
    warm(B, [-6, 4, 0], 1.4); warm(B, [6, 4, 0], 1.4);
  });
}
export function buoy(B, p, col) { turned(B, p, [[.9, -.4], [1.15, .3], [.5, 1.2], [.3, 2.6]], 7, () => (R() < .5 ? col : C.trim), [0, 1]); lantern(B, [p[0], p[1] + 3.3, p[2]], .32, 0, pick(C.glass), R(), 0, 3); warm(B, add(p, [0, 2.6, 0]), .8); }

// ---- set pieces. Local measure: u along the quay, v away from the water
export function opera(B) {
  const w = 22, st = C.noble[0], Y = TOP + 1.6, col = () => mix3(st, pick(C.noble), .12);
  for (let i = 0; i < 6; i++) slab(B, -w + 1 + i * .5, w - 1 - i * .5, -.6, .35 + i * .42, -5 + i * 1.05, 2, C.stone[i % 3]);
  slab(B, -w, w, TOP - .2, Y, .5, 22, C.stone[1]);
  shine(B, 0, () => B.quad([-w + 2, Y, 4.4], [w - 2, Y, 4.4], [w - 2, Y + 9, 4.4], [-w + 2, Y + 9, 4.4], hex("#ff8f45"), [.55, 0, .3]));
  for (let i = 0; i < 9; i++) { const u = lerp(-w + 2, w - 2, i / 8), p = [u, Y, 1.6]; turned(B, p, [[.9, 0], [.9, .4], [.62, .5], [.52, 8.2], [.95, 9]], 8, col, [0, 0]); if (i < 8) { const c = u + (w - 2) / 8; shine(B, .1 * i, () => { B.quad([c - 1.35, Y, 4.3], [c + 1.35, Y, 4.3], [c + 1.35, Y + 5.6, 4.3], [c - 1.35, Y + 5.6, 4.3], C.lamp[2], [1.7, 0, .3]); B.fan(Array.from({ length: 8 }, (_, k) => [c + Math.cos(k / 7 * Math.PI) * 1.35, Y + 5.6 + Math.sin(k / 7 * Math.PI) * 1.35, 4.3]), [c, Y + 5.6, 4.3], C.lamp[1], [1.7, 0, .3]); }); B.quad([c - .06, Y, 4.2], [c + .06, Y, 4.2], [c + .06, Y + 6.9, 4.2], [c - .06, Y + 6.9, 4.2], C.dark); warm(B, [c, Y + 3, 1], 2.2); lantern(B, [c, Y + 8.6, 1.6], .5, 1, C.lamp[2], .1 * i, .05, 2.4); } }
  slab(B, -w, w, Y + 9, Y + 10.8, .4, 21, col); slab(B, -w - .5, w + .5, Y + 10.8, Y + 11.3, -.1, 21.5, C.trim);
  slab(B, -w + 1, w - 1, Y + 11.3, Y + 15.8, 3, 21, C.wall[2]); for (let i = 0; i < 10; i++) { const u = lerp(-w + 3, w - 3, i / 9); shine(B, R(), () => B.quad([u - .7, Y + 12.2, 2.94], [u + .7, Y + 12.2, 2.94], [u + .7, Y + 14.9, 2.94], [u - .7, Y + 14.9, 2.94], pick(C.lamp), [1.7, 0, .3])); } slab(B, -w + .6, w - .6, Y + 15.8, Y + 16.3, 2.6, 21.4, C.trim);
  // a rose of coloured glass over the entrance
  const cy = Y + 18.4; B.fan(ringAt(20, 1, 0).map(([a, , b]) => [a * 5.6, cy + b * 5.6, 2.3]), [0, cy, 2.3], C.trim); for (let k = 0; k < 10; k++) for (let r = 0; r < 3; r++) { const a0 = (k + .06) / 10 * 6.283, a1 = (k + .94) / 10 * 6.283, r0 = .6 + r * 1.55, r1 = r0 + 1.4, q = (a, d) => [Math.cos(a) * d, cy + Math.sin(a) * d, 2.2]; shine(B, r * .25 + .05 * (k % 2), () => B.quad(q(a0, r0), q(a1, r0), q(a1, r1), q(a0, r1), C.glass[(k + r * 2) % 6], [1.9, 0, .3])); }
  // the dome
  const D = [0, Y + 16, 13]; turned(B, D, [[11, 0], [11, 3.5], [11.5, 3.7], [11.4, 4.2]], 16, col); const ribs = [[11, 4.2], [10.4, 7.5], [8.6, 10.8], [5.8, 13.4], [2.6, 15]]; B.loft(ribs.map(([r, y]) => ringAt(16, r, D[1] + y, D[0], D[2])), () => mix3(C.wall[3], C.roof[2], R() * .5), [0, 0]); for (let k = 0; k < 16; k += 2) for (let i = 0; i < 4; i++) { const a = (k + .5) / 16 * 6.283, q = ([r, y], e) => [D[0] + Math.cos(a) * (r + e), D[1] + y, D[2] + Math.sin(a) * (r + e)]; B.tube([q(ribs[i], .1), q(ribs[i + 1], .1)], .16, 3, C.gold, [0, 0]); } for (let k = 0; k < 16; k++) { const a = (k + 1) / 16 * 6.283; shine(B, R(), () => B.box([D[0] + Math.cos(a) * 10.9, D[1] + 1.8, D[2] + Math.sin(a) * 10.9], [1.3, 2.2, .5], C.lamp[0], 1.571 - a, [1.8, 0, .3])); }
  turned(B, D, [[2.6, 15], [2.4, 18]], 8, C.trim); shine(B, 0, () => turned(B, D, [[2.0, 15.4], [2.0, 17.8]], 8, C.lamp[2], [0, 0], [3.2, 0, .5])); turned(B, D, [[2.9, 18], [1.6, 19.6], [.2, 23]], 8, C.gold);
  for (const s of [-1, 1]) for (const v of [3, 9]) { within(B, set(s * (w + 5.2), 0, v), () => house(B, { w: 10, d: 12, floors: 4, fh: 4.3, shape: "flat", wall: C.noble[1], arch: 1, jet: 0, lean: 0, arcade: v === 3, detail: v === 3 ? 2 : 0 })); }
  for (const s of [-1, 1]) { B.sway = q => .16 * clamp((Y + 9 - q[1]) / 8); for (let i = 0; i < 4; i++) { const u = s * (w - 4.6 * i - 1.1); B.quad([u - .8, Y + 9, .3], [u + .8, Y + 9, .3], [u + .8, Y + 3.4, .1], [u - .8, Y + 3.4, .1], C.wall[2]); B.tri([u - .8, Y + 3.4, .1], [u + .8, Y + 3.4, .1], [u, Y + 2.4, .1], C.gold); } B.sway = 0; }
}
/** The stage on the water in front of the opera: a shell full of light. Faces -v. */
export function shell(B) {
  turned(B, [0, -.6, 0], [[8.2, 0], [8.6, 1.3], [8.6, 1.7]], 18, C.wood[0], [0, 0]); B.fan(ringAt(18, 8.6, 1.1), [0, 1.1, 0], C.wood[2]);
  const n = 9, k = 4, P = (i, j) => { const a = lerp(.12, Math.PI - .12, i / n), e = j / k * 1.45, r = 7.6 + .5 * (i % 2); return [Math.cos(a) * r * Math.cos(e * .72), 1.1 + Math.sin(e) * (6.6 + (i % 2) * .5) * Math.sin(a) ** .35, 1 + Math.sin(a) * r * .75 * Math.cos(e)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) shine(B, j / k * .3, () => B.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), i % 2 ? hex("#ff9d5c") : hex("#ffc98a"), [.72 - j * .1, 0, .3]));
  for (let i = 0; i <= n; i++) { const a = P(i, k); shine(B, i / n * .4, () => B.ico(add(a, [0, .1, -.1]), .3, 0, 0, C.lamp[2], [3, 0, .4])); }
  for (let i = 0; i < 14; i++) { const a = Math.PI + i / 13 * Math.PI, q = [Math.cos(a) * 8.4, 1.35, Math.sin(a) * 8.4]; shine(B, i / 14 * .4, () => B.ico(q, .2, 0, 0, C.lamp[0], [2.8, 0, .4])); }
  warm(B, [0, 4, 0], 5); warm(B, [-5, 3, -1], 3); warm(B, [5, 3, -1], 3);
}
export function church(B) {
  const st = () => pick(C.noble), Y = TOP; for (let i = 0; i < 5; i++) slab(B, -13 + i * .4, 13 - i * .4, -.6, TOP - .4 + i * .3, -4 + i * .9, 1, C.stone[i % 3]);
  slab(B, -12, 12, Y, Y + 13, 1.2, 20, st); slab(B, -12.5, 12.5, Y + 13, Y + 13.7, .7, 20.5, C.trim);
  for (const u of [-8, 0, 8]) { const r = u ? 2.2 : 3.1, h = u ? 4.4 : 5.6, q = (a, k, v) => [u + Math.cos(a) * r * k, Y + h + Math.sin(a) * r * k, v]; B.fan(Array.from({ length: 10 }, (_, i) => q(i / 9 * Math.PI, 1.25, 1.1)), [u, Y + h, 1.1], C.trim); B.quad([u - r * 1.25, Y, 1.1], [u + r * 1.25, Y, 1.1], [u + r * 1.25, Y + h, 1.1], [u - r * 1.25, Y + h, 1.1], C.trim); shine(B, 0, () => { B.quad([u - r, Y, 1.0], [u + r, Y, 1.0], [u + r, Y + h, 1.0], [u - r, Y + h, 1.0], C.lamp[1], [1.1, 0, .3]); for (let i = 0; i < 7; i++) B.tri([u, Y + h, 1.0], q(i / 7 * Math.PI, 1, 1.0), q((i + 1) / 7 * Math.PI, 1, 1.0), C.glass[(i * 2) % 6], [1.7, 0, .3]); }); warm(B, [u, Y + 3, -1.4], 2.6); }
  for (const [u, v, r, h] of [[0, 9, 6.4, 6], [-8.6, 7, 3.2, 3.6], [8.6, 7, 3.2, 3.6]]) { const p = [u, Y + 13.5, v]; turned(B, p, [[r, 0], [r, h], [r * 1.06, h + .3]], 12, st); for (let k = 0; k < 12; k++) { const a = (k + 1) / 12 * 6.283; shine(B, R(), () => B.box([u + Math.cos(a) * r, p[1] + h * .55, v + Math.sin(a) * r], [r * .2, h * .55, .3], C.lamp[0], 1.571 - a, [1.9, 0, .3])); } onion(B, [u, p[1] + h, v], r, u ? C.wall[3] : C.gold); }
}
export function onion(B, p, r, col, n = 12) { B.loft([[1.02, 0], [1.16, .45], [1.0, .95], [.6, 1.4], [.24, 1.75], [.07, 2.15], [.02, 2.6]].map(([q, y]) => ringAt(n, r * q, p[1] + y * r, p[0], p[2])), () => mix3(col, C.dark, R() * .18), [0, 1]); }
/** A glassblower's yard: fire behind an arch, chimneys, and shelves of glass that catch the light. */
export function furnace(B, w = 13) {
  const Y = TOP, br = () => pick(C.brick), h = 7.4;
  slab(B, -w / 2, w / 2, Y, Y + h, 0, 11, br); slab(B, -w / 2 - .25, w / 2 + .25, Y + h, Y + h + .4, -.25, 11, C.stone[0]);
  const n = 3; for (let i = 0; i < n; i++) { const u0 = lerp(-w / 2, w / 2, i / n), u1 = lerp(-w / 2, w / 2, (i + 1) / n), y = Y + h + .4; B.quad([u0, y, 0], [u1, y, 0], [u1, y + .3, 0], [u0, y + .3, 0], br); B.tri([u0, y, 0], [u1, y, 0], [u1, y + 3, 0], br); B.quad([u0, y, 0], [u0, y, 11], [u1, y + 3, 11], [u1, y + 3, 0], C.roof[3]); shine(B, R() * .6, () => B.quad([u1 - .02, y + .3, .4], [u1 - .02, y + .3, 10], [u1 - .02, y + 2.7, 10], [u1 - .02, y + 2.7, .4], C.lamp[1], [1.5, 0, .3])); shine(B, R() * .6, () => B.tri([u1 - .3, y + .4, -.05], [u1 - .3, y + 2.5, -.05], [u0 + 1.4, y + .5, -.05], C.lamp[1], [1.5, 0, .3])); }
  const r = 1.9, q = (a, k) => [Math.cos(a) * r * k, Y + 2.1 + Math.sin(a) * r * k, -.08]; B.fan([[r * 1.3, Y, -.06], ...Array.from({ length: 9 }, (_, i) => q(i / 8 * Math.PI, 1.3)), [-r * 1.3, Y, -.06]], [0, Y + 1.5, -.06], C.stone[2]);
  shine(B, 0, () => { B.fan([[r, Y + .3, -.12], ...Array.from({ length: 9 }, (_, i) => add(q(i / 8 * Math.PI, 1), [0, 0, -.04])), [-r, Y + .3, -.12]], [0, Y + 1.4, -.12], hex("#ff6a1a"), [2.6, 0, .4]); B.fan(Array.from({ length: 8 }, (_, i) => [Math.cos(i / 7 * Math.PI) * 1.15, Y + 1 + Math.sin(i / 7 * Math.PI) * 1.4, -.17]), [0, Y + 1.1, -.17], hex("#ffd070"), [4, 0, .4]); }); warm(B, [0, Y + 1.8, -2.2], 6); warm(B, [0, Y + .8, -4.5], 3);
  for (const s of [-1, 1]) {      // windows of coloured glass
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const u = s * (3.3 + i * .86), y = Y + 1.1 + j * 1.08; if (Math.abs(u) > w / 2 - .4) continue; shine(B, R() * .8, () => B.quad([u - .37, y, -.06], [u + .37, y, -.06], [u + .37, y + .95, -.06], [u - .37, y + .95, -.06], pick(C.glass), [rr(1.1, 2), 0, .3])); }
    const c = [s * w * .33, Y + h, 7], H1 = rr(9, 15); turned(B, c, [[1.1, 0], [.72, H1], [.95, H1 + .1], [.95, H1 + .7]], 8, br, [0, 1]); shine(B, 0, () => turned(B, c, [[.6, H1 + .72], [.1, H1 + .9]], 6, hex("#ff7a28"), [0, 1], [3, 0, .5]));
  }
}
export function glassware(B, p, turn) {      // a rack of glass bowls, blown today
  within(B, set(p[0], p[1], p[2], turn), () => { for (const x of [-1.5, 1.5]) B.box([x, 1.2, 0], [.1, 2.4, .7], C.wood[1]); for (let j = 0; j < 3; j++) { B.box([0, .25 + j * .85, 0], [3, .07, .7], C.wood[0]); for (let i = 0; i < 5; i++) if (R() < .85) { const c = pick(C.glass), r = rr(.17, .27), k = [-1.15 + i * .58, .3 + j * .85, 0]; shine(B, R(), () => (R() < .5 ? B.ico(add(k, [0, r, 0]), r, 0, 0, c, [rr(.7, 1.6), 0, .2]) : turned(B, k, [[r * .6, 0], [r, r], [r * .35, r * 1.8], [r * .45, r * 2.3]], 5, c, [1, 1], [rr(.7, 1.6), 0, .2]))); } } });
}
/**
 * The painting on a house wall: what happened the last time she was here. Read from left to right, in three pictures that
 * can be told apart from a boat: in the evening a rower brings her, and is given a house; she hangs on the hook, and has gone
 * grey; at night somebody cuts the rope and takes her away. Whoever looks twice sees that both times it is the same cap.
 */
export function mural(B, w = 22, h = 14) {
  const Y = TOP + 1.1, q = (x, y, v) => [x, Y + y, v], colour = l => l.map(hex), poly = (pts, col, v, g = .5) => { const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]); shine(B, .2, () => B.fan(pts.map(p => q(...p, v)), q(...c, v), col, [g, 0, .3])); };
  const disc = (x, y, r, col, v, g, n = 14) => poly(Array.from({ length: n }, (_, i) => [x + Math.cos((i + .5) / n * 6.283) * r, y + Math.sin((i + .5) / n * 6.283) * r]), col, v, g), line = (a, b, t, col, v, g) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, n = [-dy / l * t, dx / l * t]; poly([[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]], col, v, g); };
  const L = -w / 2, R0 = w / 2, A = -4.3, Z = 4.5, sky = (x0, x1, cols, g) => { const m = Math.round((x1 - x0) / 1.7), n = cols.length; for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = lerp(x0, x1, i / m), b = lerp(x0, x1, (i + 1) / m), y0 = h * j / n, y1 = h * (j + 1) / n, c = mix3(cols[j], cols[Math.min(n - 1, j + 1)], R() * .5); shine(B, .2, () => { B.tri(q(a, y0, -.06), q(b, y0, -.06), q(b, y1, -.06), c, [g, 0, .3]); B.tri(q(a, y0, -.06), q(b, y1, -.06), q(a, y1, -.06), mix3(c, cols[j], R()), [g, 0, .3]); }); } };
  slab(B, L - .6, R0 + .6, TOP, Y + h + .5, 0, 7, C.wall[6]); for (const [y, t] of [[-.75, .75], [h, .5]]) B.quad(q(L - .5, y, -.07), q(R0 + .5, y, -.07), q(R0 + .5, y + t, -.07), q(L - .5, y + t, -.07), C.trim); slab(B, L - 1.1, R0 + 1.1, Y + h + .5, Y + h + 1.0, -.7, 7.4, C.roof[4]);
  sky(L, A, colour(["#ffbf63", "#ffa85a", "#f78a55", "#e86f5c", "#cf5d6c"]), .62); sky(A, Z, colour(["#3f8fa8", "#3a78a4", "#365f98", "#334c88", "#303d76"]), .50); sky(Z, R0, colour(["#141d4a", "#10183f", "#0d1335", "#0a0f2c", "#080c24"]), .34);
  for (let i = 0; i < 15; i++) disc(lerp(Z + .5, R0 - .4, h2(i, 3)), lerp(6.4, h - .5, h2(i, 4)), .05 + .07 * h2(i, 5), C.moon, -.08, 2.2, 5);
  poly([[L, 0], [A, 0], [A, .9], [L, .9]], hex("#2f8f96"), -.20, .5); poly([[Z, 0], [R0, 0], [R0, .9], [Z, .9]], hex("#1d3a74"), -.20, .45);      // the water
  // she, always with the same face; round: how far her light goes, as long as she has any
  const face = (x, y, r, col, spot, rim, g, round) => { disc(x, y, round, rim, -.11, round > r * 1.2 ? .9 : g * .7, 16); disc(x, y, r, col, -.12, g, 16); for (const [a, b, c] of [[-.36, .36, .20], [.34, .18, .27], [-.12, -.43, .22], [.43, -.46, .12], [-.55, -.18, .11]]) disc(x + a * r, y + b * r, c * r, spot, -.13, g * .9, 9); };
  // the same rower twice: same boat, same cap, same button
  const cap = hex("#2f5fe0"), skin = hex("#eaa57c"), red = hex("#d8452f"), cream = hex("#fff0d2"), gold = hex("#ffd24a"), rower = (x, k, knife) => {
    const p = (a, b) => [x + a * k, .35 + b * k], P = (pts, col, v, g) => poly(pts.map(e => p(...e)), col, v, g), l = (a, b, t, col, v, g) => line(p(...a), p(...b), t * k, col, v, g);
    P([[-3.0, 1.35], [-2.1, .1], [2.1, .1], [3.0, 1.35]], red, -.18, .62); P([[-3.12, 1.3], [3.12, 1.3], [3.04, 1.62], [-3.04, 1.62]], cream, -.19, .7);
    if (!knife) { l([-.5, 3.0], [-2.7, .2], .09, cream, -.21, .7); poly([[-2.55, .55], [-2.95, .1], [-3.35, -.35], [-2.75, -.2]].map(e => p(...e)), red, -.22, .7); }      // his oar
    P([[-1.2, 1.6], [.9, 1.6], [.9, 2.3], [-1.2, 2.1]], hex("#3b3f63"), -.14, .5); P([[-.15, 1.6], [1.35, 1.6], [1.1, 4.0], [.05, 4.0]], cream, -.15, .62);
    disc(...p(.5, 4.75), .74 * k, skin, -.16, .7, 10); l([.45, 3.65], knife ? [-1.15, 4.0] : [-.75, 2.95], .19, skin, -.17, .7);
    P([[-.42, 5.0], [1.38, 5.0], [1.5, 5.75], [1.1, 6.15], [-.05, 6.15], [-.52, 5.75]], cap, -.19, 1.0); P([[-.35, 4.92], [-1.45, 4.72], [-1.38, 5.02], [-.3, 5.3]], hex("#2247b4"), -.20, .9); disc(...p(.04, 5.52), .33 * k, gold, -.21, 3.4, 8);
    if (knife) P([[-1.0, 3.8], [-1.3, 4.15], [-2.35, 5.5], [-1.75, 5.3]], hex("#f4fbff"), -.20, 2.4);
  };
  // evening: he brings her
face(-9.25, 8.7, 1.62, C.moon, hex("#ffd48a"), hex("#ffc46a"), 2.0, 2.35); line([-9.25, 7.1], [-10.0, 2.0], .07, gold, -.11, .9); rower(-7.35, 1.02);
  // and is given a house, with a blue door and a hook beside it
  poly([[-4.6, 0], [-1.7, 0], [-1.7, 3.7], [-4.6, 3.7]], hex("#f2c25c"), -.15, .6); poly([[-4.95, 3.6], [-1.35, 3.6], [-3.15, 5.7]], red, -.16, .6); poly([[-3.9, 0], [-2.7, 0], [-2.7, 2.3], [-3.9, 2.3]], cap, -.17, .8); poly([[-3.65, 2.75], [-2.95, 2.75], [-2.95, 3.35], [-3.65, 3.35]], C.lamp[2], -.17, 1.8); line([-2.35, 2.1], [-1.95, 2.1], .06, gold, -.17, 1.4); line([-1.98, 2.1], [-1.98, 1.6], .06, gold, -.17, 1.4);
  // the tower, and she on its hook, grey
  const clay = hex("#d9734c"), dull = hex("#a3a7ba"); poly([[2.0, 0], [4.35, 0], [3.95, 6], [2.35, 6]], clay, -.12, .55); poly([[2.35, 6], [3.95, 6], [3.7, 12.2], [2.6, 12.2]], hex("#c9643f"), -.12, .55); for (let i = 0; i < 6; i++) { const x = i % 2 ? 3.3 : 2.75; poly([[x, 1.2 + i * 1.8], [x + .42, 1.2 + i * 1.8], [x + .42, 2.0 + i * 1.8], [x, 2.0 + i * 1.8]], C.lamp[2], -.13, 1.9); }
  for (const [a, b] of [[[3.15, 12.1], [2.6, 13.2]], [[2.65, 13.15], [1.2, 13.4]], [[1.25, 13.4], [.2, 12.7]], [[.22, 12.75], [.1, 11.8]]]) line(a, b, .22, gold, -.14, 1.1); line([.1, 11.9], [.1, 10.8], .07, C.dark, -.13, .3);
  face(.1, 7.9, 2.8, dull, hex("#858aa2"), hex("#6b7090"), .60, 3.05);
  for (const [i, x] of [-.95, .15, 1.25].entries()) { const y = 2.05 + .15 * (i % 2), k = C.wall[[3, 7, 2][i]]; poly([[x - .5, 0], [x + .5, 0], [x + .32, y], [x - .32, y]], k, -.17, .6); disc(x, y + .32, .36, skin, -.18, .7, 8); for (const s of [-1, 1]) line([x + s * .28, y - .15], [x + s * .8, y + 1.2], .10, k, -.17, .6); }
  // night: somebody takes her away. The other half of the rope is still on the tower
  line([4.0, 11.9], [4.75, 11.6], .06, gold, -.14, 1.0); line([4.75, 11.6], [4.9, 9.4], .07, gold, -.14, 1.0); for (const e of [-.22, 0, .22]) line([4.9, 9.45], [4.9 + e, 8.95], .035, gold, -.14, 1.0);
  face(6.15, 8.2, 1.38, dull, hex("#858aa2"), hex("#6b7090"), .75, 1.55); line([6.1, 6.8], [5.35, 2.0], .07, gold, -.11, .8); rower(7.95, .98, true);
  // it is an old wall: here and there the plaster has come off
  for (const [x, y, r] of [[-10.6, 12.9, .8], [-5.6, 13.3, .55], [-4.3, 10.6, .45], [4.55, 6.6, .4], [10.6, 11.9, .7], [9.6, 13.5, .5], [-10.8, 4.6, .4], [-1.6, 13.5, .45]]) poly(Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.283, e = r * (.65 + .6 * h2(i, x * 3)); return [clamp(x + Math.cos(a) * e * 1.3, L, R0), clamp(y + Math.sin(a) * e, 0, h)]; }), mix3(C.wall[6], C.stone[0], .35), -.24, .16);
  for (const u of [-8, -2.7, 2.7, 8]) { const p = q(u, 0, -1.5); lamppost(B, [p[0], TOP, p[2]], 1.5, -1, .2, .5); }
}
export function pavilion(B, p, r = 3, col = C.roof[2]) { turned(B, p, [[r * 1.15, 0], [r * 1.15, .35]], 8, C.stone[1], [0, 1]); for (const q of ringAt(8, r * .92, .35)) column(B, add(p, q), .13, .1, 3.2, 5, C.trim, [0, 0]); turned(B, p, [[r * 1.2, 3.5], [r * 1.15, 3.8], [r * .55, 5.0], [.1, 6.6]], 8, () => mix3(col, C.dark, R() * .2), [1, 1]); for (const q of ringAt(8, r * 1.1, 3.5, 0, 0, 0)) lantern(B, add(p, q), .2, 0, pick(C.paper), R() * .5, .1, 2.4); shine(B, .1, () => B.ico(add(p, [0, 2.7, 0]), .5, 1, 0, C.lamp[2], [2.4, 0, .3])); warm(B, add(p, [0, 2.4, 0]), 4); }
/** A raft with a garden on it. */
export function island(B, p, r, kind) {
  turned(B, p, [[r * .96, -.6], [r, .5], [r * .94, .75]], 10, C.wood[0], [0, 0]); B.fan(ringAt(10, r * .94, p[1] + .75, p[0], p[2]), add(p, [0, .8, 0]), C.leaf[2]);
  const q = add(p, [0, .75, 0]); for (const e of ringAt(10, r * .82, 0, 0, 0, 0)) B.ico(add(q, [e[0], .2, e[2]]), [.75, .5, .75], 0, .12, pick(C.leaf)); for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = rr(.75, .98) * r, c = add(q, [Math.cos(a) * d, rr(.35, .65), Math.sin(a) * d]); B.ico(c, rr(.1, .17), 0, 0, pick(C.bloom)); }
  if (kind === 0) pavilion(B, q, r * .52); else if (kind === 1) { M.round(B, q, r * 1.9, { pal: C.bloom.slice(0, 2), det: 1, n: 5 }); B.sway = 0; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, d = r * rr(.3, .55); lantern(B, add(q, [Math.cos(a) * d, r * rr(.75, 1.05), Math.sin(a) * d]), .26, pick([0, 3]), pick([...C.paper, C.moon]), R() * .6, .3, 2.2); } warm(B, add(q, [0, r * .7, 0]), 3); }
  else { for (let i = 0; i < 3; i++) { const e = [Math.cos(i * 2.1) * r * .4, 0, Math.sin(i * 2.1) * r * .4]; M.poplar(B, add(q, e), r * rr(1.5, 2), { pal: C.leaf }); B.sway = 0; } lamppost(B, q, 3, 1, .1); }
}
/** The glass palace of the gardens: palms behind lit panes. Local measure. */
export function palmhouse(B) {
  const Y = TOP, n = 12, ribs = 7, L = 15, P = (i, j) => { const a = Math.PI * j / ribs; return [lerp(-L, L, i / n), Y + 1.4 + Math.sin(a) * 8.6, 7 - Math.cos(a) * 6.4]; }; slab(B, -L - .3, L + .3, Y, Y + 1.5, .4, 13.6, C.stone[1]);
  for (let i = 0; i < n; i++) for (let j = 0; j < ribs; j++) shine(B, R() * .7, () => B.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), mix3(hex("#8fe8b0"), hex("#ffe0a0"), R()), [rr(.28, .6), 0, .2]));
  for (let i = 0; i <= n; i++) for (let j = 0; j < ribs; j++) { const o = q => add(q, [0, .06, -.06]); B.tube([o(P(i, j)), o(P(i, j + 1))], .09, 3, C.trim, [0, 0]); if (i < n) B.tube([o(P(i, j)), o(P(i + 1, j))], .05, 3, C.trim, [0, 0]); }
  for (let i = 0; i < 6; i++) { const u = -12 + i * 4.8, h = rr(3.5, 6), v = .2; for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI, tip = [u + Math.cos(a) * 1.9, Y + 1.5 + h * .8 + Math.sin(a) * 1.4 - .3, v]; B.tri([u, Y + 1.5 + h * .72, v], add(tip, [0, .3, 0]), add(tip, [0, -.25, 0]), C.leaf[2]); } B.tube([[u, Y + 1.5, v], [u + .1, Y + 1.5 + h * .75, v]], .13, 3, C.wood[1], [0, 0]); }
  for (const u of [-10, 0, 10]) warm(B, [u, Y + 3, -1.5], 3);
}
export function fountain(B, p) { turned(B, p, [[3, 0], [3.2, .8], [2.9, .85]], 10, C.stone[1]); B.fan(ringAt(10, 2.9, p[1] + .7, p[0], p[2]), add(p, [0, .7, 0]), hex("#2f8f9c")); turned(B, p, [[.5, .5], [.3, 2.2], [1.4, 2.5], [1.5, 2.7]], 8, C.stone[0], [0, 1]); const c = add(p, [0, 4.0, 0]); shine(B, 0, () => lantern(B, add(c, [0, 1.1, 0]), .95, 3, C.moon, 0, 0, 1.7)); warm(B, c, 3); }
export function crane(B, p, turn) { within(B, set(p[0], p[1], p[2], turn), () => { const w = C.wood[1], t = (a, b, r = .2) => B.tube([a, b], r, 4, w, [0, 0]); for (const s of [-1, 1]) { t([s * 1.6, 0, 0], [s * .7, 12, 1]); t([s * 1.6, 0, 4], [s * .7, 12, 2.6]); for (let i = 0; i < 4; i++) t([s * lerp(1.6, .7, i / 4), i * 3, lerp(0, 1, i / 4)], [s * lerp(1.6, .7, (i + 1) / 4), (i + 1) * 3, lerp(4, 2.6, (i + 1) / 4)], .1); } t([0, 11.5, 3.5], [0, 21, -10], .3); t([0, 12, 2], [0, 17, 3.4], .2); t([0, 17, 3.4], [0, 21, -10], .06); t([0, 21, -10], [0, 7, -10], .05); B.box([0, 6.2, -10], [1.8, 1.6, 1.8], C.wood[2], .4); B.box([0, 12.4, 2.4], [2.6, 2.2, 2.8], C.wall[0]); shine(B, R() * .5, () => B.box([0, 12.6, .95], [1.4, 1, .12], C.lamp[0], 0, [2, 0, .3])); lantern(B, [0, 21, -10.3], .4, 0, C.paper[0], 0, 0, 3); }); }
export function lighthouse(B, p) { turned(B, p, [[7, -1], [6, 2.4]], 9, () => pick(C.stone), [0, 1]); const prof = [[3.6, 2.4], [3.3, 7.4], [3, 12.4], [2.75, 17.4], [2.5, 22.4]]; for (let i = 0; i < 4; i++) turned(B, p, [prof[i], prof[i + 1]], 10, i % 2 ? C.wall[0] : C.trim); turned(B, p, [[2.5, 22.4], [3.4, 23], [3.4, 23.5]], 10, C.trim, [0, 1]); shine(B, 0, () => turned(B, p, [[1.9, 23.5], [1.9, 26.2]], 8, C.moon, [0, 0], [4.5, 0, .6])); turned(B, p, [[2.4, 26.2], [1.8, 27.6], [.1, 29.6]], 10, C.wall[0], [1, 1]); for (const [y, a] of [[6, 2.6], [11, 3.6], [16, 2.9]]) shine(B, R(), () => B.box([p[0] + Math.cos(a) * 3.2, p[1] + y, p[2] + Math.sin(a) * 3.2], [.8, 1.4, .3], C.lamp[0], 1.571 - a, [2, 0, .4])); }

/** One of the towers of the quarters. Stands at the origin, about 45 high. kind chooses its crown, i its colours. The crown is drawn apart, because it wakes when you arrive. */
export function belfry(B, i, crown) {
  const wall = C.wall[(i * 3 + 1) % 10], roof = C.roof[i % 5], k = i % 5, sq = (r, y) => [[-r, y, -r], [r, y, -r], [r, y, r], [-r, y, r]], n8 = k === 1 || k === 4;
  if (crown) {
    const face = (a, col, g) => { const c = Math.cos(a), s = Math.sin(a), q = (u, y, d) => [s * d + c * u, y, c * d - s * u]; B.fan(Array.from({ length: 16 }, (_, j) => q(Math.cos(j / 16 * 6.283) * 2.3, 31 + Math.sin(j / 16 * 6.283) * 2.3, 3.62)), q(0, 31, 3.62), col, [g, 0, .5]); B.quad(q(-.12, 31, 3.75), q(.12, 31, 3.75), q(.12, 32.8, 3.75), q(-.12, 32.8, 3.75), C.dark); B.quad(q(0, 30.88, 3.75), q(1.25, 31.6, 3.75), q(1.15, 31.8, 3.75), q(0, 31.12, 3.75), C.dark); };
    shine(B, 0, () => { if (!n8) for (let j = 0; j < 4; j++) face(j * 1.571, C.moon, 1.9); turned(B, [0, 0, 0], [[2.35, 36.4], [2.35, 40.4]], 8, C.lamp[2], [0, 0], [4, 0, .6]); if (n8) for (let j = 0; j < 8; j++) { const a = (j + .5) / 8 * 6.283; B.box([Math.cos(a) * 3.45, 30, Math.sin(a) * 3.45], [1.4, 4, .5], C.lamp[0], 1.571 - a, [2.6, 0, .5]); } }); return;
  }
  B.loft([sq(6.2, -2), sq(5.6, 6), sq(5.6, 7)], () => pick(C.stone), [0, 1]); const st = () => mix3(wall, C.trim, R() * .14);
  if (n8) B.loft([[4.4, 7], [3.7, 20], [3.4, 34]].map(([r, y]) => ringAt(8, r * 1.04, y)), st, [0, 0]); else B.loft([sq(4.4, 7), sq(3.8, 18), sq(3.5, 34)], st, [0, 0]);
  for (const y of [13, 20, 27, 34]) n8 ? turned(B, [0, y, 0], [[4.2 - (y - 13) * .03, 0], [4.2 - (y - 13) * .03, .6]], 8, C.trim, [1, 1]) : B.box([0, y + .3, 0], [8.8 - (y - 13) * .05, .6, 8.8 - (y - 13) * .05], C.trim);
  for (let f = 0; f < 3; f++) for (let j = 0; j < 4; j++) for (const u of f === 2 ? [] : [-1.3, 1.3]) { const a = j * 1.571 + (n8 ? .393 : 0), c = Math.cos(a), s = Math.sin(a), d = n8 ? 4.15 - f * .2 : 4.3 - f * .28, y = 9 + f * 6.6, q = (x, v) => [s * d + c * x, v, c * d - s * x]; shine(B, R() * .9, () => B.quad(q(u - .5, y), q(u + .5, y), q(u + .5, y + 2.4), q(u - .5, y + 2.4), pick(C.lamp), [2.2, 0, .5])); }
  turned(B, [0, 34.6, 0], [[4.6, 0], [4.6, 1.2], [4.3, 1.2]], n8 ? 8 : 8, C.trim, [1, 1]); for (let j = 0; j < 8; j++) { const a = j / 8 * 6.283; B.tube([[Math.cos(a) * 2.75, 35.6, Math.sin(a) * 2.75], [Math.cos(a) * 2.75, 40.6, Math.sin(a) * 2.75]], .26, 4, C.trim, [0, 0]); }
  if (k === 0) turned(B, [0, 40.6, 0], [[3.8, 0], [2.6, 2.4], [.9, 7], [.1, 13]], 8, roof, [1, 1]); else if (k === 1) onion(B, [0, 40.6, 0], 3.4, C.gold); else if (k === 2) { turned(B, [0, 40.6, 0], [[3.8, 0], [3.4, 2.6], [1.7, 3.8], [1.5, 5.6], [2, 5.8], [.1, 10]], 8, C.wall[3], [1, 1]); } else if (k === 3) { turned(B, [0, 40.6, 0], [[3.9, 0], [3.7, 1]], 8, roof, [1, 1]); for (let j = 0; j < 8; j++) { const a = j / 8 * 6.283; B.tri([Math.cos(a - .3) * 3.7, 41.6, Math.sin(a - .3) * 3.7], [Math.cos(a + .3) * 3.7, 41.6, Math.sin(a + .3) * 3.7], [Math.cos(a) * 3.9, 44.4, Math.sin(a) * 3.9], C.gold); } turned(B, [0, 41, 0], [[2.4, 0], [.1, 9]], 8, roof, [0, 1]); } else { onion(B, [0, 40.6, 0], 3.2, C.wall[2]); }
  lantern(B, [0, k === 1 || k === 4 ? 50.6 : 55, 0], .1, 0, C.lamp[2], 0, 0, 3);
}
/** The tower at the heart of the city: a lamp post a hundred and fifty high, with nothing hanging from it. Its hook reaches toward +z, over the water you come by. */
export const HOOK = { h: 128, reach: 30, tip: 112 };
export function hookTower(B) {
  const st = () => mix3(hex("#c8795a"), pick(C.noble), R() * .35), shaft = [[17, -3], [15.5, 6], [15.5, 14], [12.5, 15], [11.6, 28], [9, 29.5], [7.4, 52], [6.2, 76], [5.3, 98], [8.4, 101], [8.4, 104], [4.6, 104.5], [3.6, 116]], n = 12;
  B.loft(shaft.map(([r, y], i) => ringAt(n, r, y, Math.sin(y * .03) * 1.1, 0, .5 + i * .16)), st, [0, 1], [.32, 0, .5]);
  for (const y of [14.5, 28.8, 52, 76]) { const r = y < 20 ? 16.4 : y < 40 ? 12 : y < 60 ? 7.9 : 6.7; turned(B, [Math.sin(y * .03) * 1.1, y, 0], [[r, 0], [r + .5, .5], [r, 1.1]], n, C.gold, [1, 1], [.5, 0, .5]); }
  for (const [y, r, h, w, m] of [[1.5, 15.9, 7, 3.2, 14], [17.5, 12.35, 6, 2.2, 14]]) for (let i = 0; i < m; i++) { const a = i / m * 6.283, c = Math.cos(a), s = Math.sin(a), q = (u, v) => [c * r - s * u, v, s * r + c * u]; shine(B, i / m * .6, () => { B.quad(q(-w / 2, y), q(w / 2, y), q(w / 2, y + h), q(-w / 2, y + h), pick(C.lamp), [1.7, 0, .5]); B.fan(Array.from({ length: 6 }, (_, k) => q(Math.cos(k / 5 * Math.PI) * w / 2, y + h + Math.sin(k / 5 * Math.PI) * w / 2)), q(0, y + h), pick(C.lamp), [1.7, 0, .5]); }); if (y < 5) warm(B, q(0, y + 3), 3); }
  for (let i = 0; i < 74; i++) { const a = i * .36, y = 32 + i * .92, r = lerp(9.1, 5.7, clamp((y - 30) / 68)), c = Math.cos(a), s = Math.sin(a), q = (u, v, e) => [Math.sin(y * .03) * 1.1 + c * (r + e) - s * u, v, s * (r + e) + c * u]; shine(B, i / 74, () => B.quad(q(-.75, y, .1), q(.75, y + .3, .1), q(.75, y + 2.4, .1), q(-.75, y + 2.1, .1), C.lamp[i % 4], [2.4, 0, .55])); B.quad(q(-1.6, y - .7, .1), q(1.6, y - .1, .1), q(1.6, y - .1, 1.3), q(-1.6, y - .7, 1.3), C.trim); }      // a stair that winds up outside
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; shine(B, i / 12, () => B.ico([Math.cos(a) * 8.6, 105.2, Math.sin(a) * 8.6], .7, 0, 0, C.lamp[2], [3, 0, .5])); }
  const iron = hex("#d9a24a"), N = 12, crook = Array.from({ length: N + 1 }, (_, i) => { const a = Math.PI - i / N * 3.75; return [0, 116 + Math.sin(a) * 15.5, 14 + Math.cos(a) * 14]; });
  B.tube([[0, 104, 0], ...crook], [3.4, 3.0, 2.8, 2.6, 2.5, 2.4, 2.3, 2.2, 2.0, 1.9, 1.7, 1.5, 1.2, .5], 8, () => mix3(iron, C.dark, R() * .2), [0, 1], [.7, 0, .55], 1, [1, 0, 0]);
  for (let i = 1; i < N; i += 2) { const p = crook[i]; shine(B, i / N, () => B.ico([0, p[1] + 2.7, p[2]], .8, 0, 0, C.lamp[2], [2.6, 0, .55])); }
}
/** The rest of the city, all round and far away: roofs, domes and lit windows that stay put. */
export function skyline(B) {
  const layers = [[560, 150, 20, 44, 0], [660, 120, 34, 70, 1], [780, 90, 52, 104, 2]], base = [hex("#5a4a78"), hex("#66508a"), hex("#7a5a94")];
  for (const [d, n, h0, h1, k] of layers) for (let i = 0; i < n; i++) {
    const a = (i + rr(-.3, .3)) / n * 6.283, h = rr(h0, h1), w = d * 6.283 / n * rr(.55, .95), what = R(), c = Math.cos(a), s = Math.sin(a), q = (u, y, e = 0) => [c * (d - e) - s * u, y, s * (d - e) + c * u], col = mix3(base[k], pick(C.wall), .25), keep = [0, 0, .3];
    B.quad(q(-w, -30), q(w, -30), q(w, h), q(-w, h), col, keep);
    if (what < .6) B.tri(q(-w * 1.05, h), q(w * 1.05, h), q(rr(-.2, .2) * w, h + w * rr(.6, 1)), mul(col, .8), keep); else if (what < .75) { const r = w * .9; B.fan(Array.from({ length: 8 }, (_, j) => q(Math.cos(j / 7 * Math.PI) * r, h + Math.sin(j / 7 * Math.PI) * r * 1.15)), q(0, h), mul(col, .8), keep); B.tri(q(-r * .1, h + r), q(r * .1, h + r), q(0, h + r * 1.9), col, keep); } else if (what < .85) { const v = w * .3, t = h + rr(18, 40); B.quad(q(-v, h), q(v, h), q(v, t), q(-v, t), col, keep); B.tri(q(-v * 1.3, t), q(v * 1.3, t), q(0, t + v * 4), mul(col, .7), keep); shine(B, R(), () => B.quad(q(-v * .5, t - 6, 1), q(v * .5, t - 6, 1), q(v * .5, t - 2, 1), q(-v * .5, t - 2, 1), C.lamp[2], [2.4, 0, .7])); }
    for (let j = 0; j < 7; j++) { const u = rr(-.8, .8) * w, y = rr(k ? .45 : .2, .95) * h, z = 1.0 + k * .35; shine(B, R(), () => B.quad(q(u - z, y, 1), q(u + z, y, 1), q(u + z, y + z * 2.6, 1), q(u - z, y + z * 2.6, 1), pick(C.lamp), [1.7, 0, .55])); }
  }
}

// ---- what moves
/** Someone in the crowd. x-side arms are marked so that the paint can lift them; clothes are marked to take their own colour. */
export function person(B, kind) {
  const skin = [1, .8, .64], cloth = [1, 1, 1], m = [0, 1, 0], h = [0, 0, 0], small = kind === 2 ? .68 : 1, P = (x, y, z) => [x * small, y * small, z * small], E = (y, a, b, z = 0) => Array.from({ length: 6 }, (_, k) => { const t = (k + .5) / 6 * 6.283; return P(Math.cos(t) * a, y, z + Math.sin(t) * b); });
  B.jit = .03; B.sway = 0;
  if (kind === 1) B.loft([E(0, .46, .42), E(.75, .3, .26), E(1.12, .2, .17)], cloth, [0, 0], m); else { for (const s of [-1, 1]) B.loft([[P(s * .05, 0, .1), P(s * .24, 0, .1), P(s * .24, 0, -.1), P(s * .05, 0, -.1)], [P(s * .02, 1.0, .13), P(s * .27, 1.0, .13), P(s * .27, 1.0, -.13), P(s * .02, 1.0, -.13)]], [.12, .1, .17], [0, 0], h); B.loft([E(.82, .31, .22), E(1.12, .25, .19)], cloth, [0, 0], m); }
  B.loft([E(1.12, kind === 1 ? .2 : .25, .18), E(1.62, .31, .2), E(1.76, .12, .11)], cloth, [0, 1], m);
  B.ico(P(0, 2.02, 0), kind === 2 ? .22 * 1.12 : .21, 1, 0, skin, h);
  const hair = [.05, .03, .03]; if (kind === 0) { turned(B, [0, 2.1, 0], [[.34, 0], [.33, .05], [.2, .06], [.17, .32]], 6, [.16, .12, .2], [1, 1], h); } else if (kind === 1) { B.ico(P(0, 2.1, .05), P(.24, .2, .24), 0, 0, hair, h); B.ico(P(0, 2.33, .1), .11, 0, 0, hair, h); } else B.ico(P(0, 2.12, .06), P(.25, .2, .25), 0, 0, hair, h);
  { const r = kind === 2 ? .246 : .21, y = kind === 2 ? 1.374 : 2.02; for (const s of [-1, 1]) B.quad([s * r * .22, y - r * .02, -r * 1.0], [s * r * .52, y - r * .02, -r * .93], [s * r * .52, y + r * .30, -r * .90], [s * r * .22, y + r * .30, -r * .97], [.02, .015, .02], [0, 0, 1]); B.fan([[-r * .15, y - r * .16, -r * .96], [r * .15, y - r * .16, -r * .96], [0, y + r * .1, -r * .97]], [0, y - r * .13, -r * 1.22], skin, h); }      // eyes and a nose: some of them stand close by
  for (const s of [-1, 1]) { B.sway = 1; B.tube([P(s * .32, 1.6, 0), P(s * .37, 1.25, 0), P(s * .38, 1.0, 0)], [.085 * small, .075 * small, .06 * small], 4, cloth, [1, 0], m); B.ico(P(s * .38, .9, 0), .085 * small, 0, 0, skin, h); B.sway = 0; }
  B.jit = .05;
}
export function cat(B, col, part) {      // the head sits at its own origin, because it turns
  if (part === "head") { B.ico([0, .06, -.12], [.2, .18, .19], 1, .02, col); for (const s of [-1, 1]) { B.tri([s * .05, .2, -.1], [s * .19, .16, -.1], [s * .15, .37, -.08], col); B.tri([s * .05, .2, -.1], [s * .15, .37, -.08], [s * .12, .16, .0], mul(col, .7)); shine(B, 0, () => B.quad([s * .04, .05, -.315], [s * .13, .07, -.29], [s * .12, .13, -.285], [s * .05, .11, -.31], hex("#b8ff6a"), [2.6, 0, 0])); } return; }
  B.ico([0, .34, .08], [.24, .34, .32], 1, .04, col); B.ico([0, .42, -.18], [.13, .2, .1], 0, 0, col); for (const s of [-1, 1]) B.box([s * .1, .1, -.24], [.09, .2, .12], col);
  B.tube([[0, .1, .36], [.28, .08, .42], [.42, .14, .2], [.4, .2, .02]], [.06, .055, .05, .03], 4, col, [0, 1]);
}
/** A folded paper boat with a light in it. */
export function paperBoat(B) {
  const w = hex("#fff4e2"), g = hex("#e9d8c4"), n = [0, .12, -.95], s = [0, .12, .95], bt = 0; for (const e of [-1, 1]) { const side = [e * .42, .42, 0]; B.tri([0, bt, -.4], side, [0, .62, -1.15], w); B.tri([0, bt, .4], side, [0, .62, 1.15], w); B.tri([0, bt, -.4], [0, bt, .4], side, g); B.tri(side, [0, .5, -.4], [0, .62, -1.15], g); B.tri(side, [0, .5, .4], [0, .62, 1.15], g); B.tri([e * .02, .3, -.5], [e * .02, .3, .5], [0, 1.0, 0], w); }
  shine(B, 0, () => turned(B, [0, .55, 0], [[.17, 0], [.24, .24], [.2, .5], [.1, .58]], 6, C.lamp[2], [1, 1], [2.6, 0, .3]));
}
/** A racing boat for four, without its crew and oars. Bow toward -z. */
export function racer(B, col) { hull(B, 13, .42, .34, C.trim, { n: 10, sheer: .12, fine: 3, band: col, trim: col }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.tube([[s * .3, .36, -2.9 + i * 1.9], [s * 1.25, .62, -3.1 + i * 1.9]], .03, 3, C.iron, [0, 0]); lantern(B, [0, 1.3, -6.3], .2, 0, C.lamp[2], 0, 0, 3); B.tube([[0, .4, -6.2], [0, 1.0, -6.3]], .03, 3, C.iron, [0, 0]); }
export function crew(B) { const E = (y, z, a, b) => Array.from({ length: 6 }, (_, k) => { const t = (k + .5) / 6 * 6.283; return [Math.cos(t) * a, y, z + Math.sin(t) * b]; }); B.loft([E(0, 0, .3, .24), E(.55, 0, .3, .2), E(.98, 0, .4, .22), E(1.12, 0, .14, .12)], [1, 1, 1], [1, 1], [0, 0, 0]); const skin = hex("#d99a72"); B.ico([0, 1.4, .02], .22, 1, 0, skin); B.loft([E(1.46, 0, .24, .26), E(1.66, 0, .14, .14)], C.trim, [1, 1]); B.quad([-.17, 1.47, .22], [.17, 1.47, .22], [.13, 1.44, .40], [-.13, 1.44, .40], C.trim);
  for (const s of [-1, 1]) { B.tube([[s * .36, .98, .02], [s * .40, .72, .26], [s * .26, .62, .56]], [.10, .08, .06], 5, [[1, 1, 1], skin], [0, 1]); B.quad([s * .05, 1.39, .238], [s * .115, 1.39, .222], [s * .115, 1.455, .215], [s * .05, 1.455, .232], [.03, .02, .02]); }
}      // sits at the origin, faces +z
export function sweep(B) { B.tube([[0, 0, -.9], [0, 0, 1.2], [0, 0, 2.7]], [.05, .05, .04], 4, [C.wood[2], C.trim], [1, 1]); B.box([0, 0, 3.2], [.07, .44, 1.15], C.trim, 0, [.12, 0, .1]); }
/** A paper dragon carried on poles: head, one piece of the body, tail. */
export function dragon(B, part) {
  const a = hex("#ff5a2c"), b = hex("#ffb23a"), g = [1.25, .0, .3], ring = (r, z, y = 0) => Array.from({ length: 8 }, (_, k) => { const t = (k + .5) / 8 * 6.283; return [Math.cos(t) * r, y + Math.sin(t) * r, z]; });
  shine(B, 0, () => {
    if (part === "body") { B.loft([ring(.62, -.95), ring(.86, -.35), ring(.86, .35), ring(.62, .95)], (p) => (p[1] < -.35 ? hex("#ffd9a0") : Math.floor(p[2] * 2 + 9) % 2 ? a : b), [1, 1], g); B.tri([0, .8, -.6], [0, .8, .6], [0, 1.5, .5], C.glass[0], g); }
    else if (part === "tail") { B.loft([ring(.6, -.9), ring(.4, .4), ring(.1, 2.2, .7)], a, [1, 1], g); for (const s of [-1, 1]) B.tri([0, .7, 1.8], [s * .9, 1.5, 3.2], [0, .9, 3], C.glass[0], g); }
    else { B.loft([ring(.7, 1.0), ring(1.1, .2, .1), ring(1.0, -.8, .15), ring(.75, -1.9, -.05), ring(.5, -2.7, -.1)], a, [1, 1], g); B.loft([ring(.6, -.4, -.8), ring(.5, -1.6, -1.0), ring(.3, -2.3, -.9)], b, [1, 1], g); for (const s of [-1, 1]) { B.ico([s * .62, .85, -1.1], .36, 1, 0, C.trim, [2.2, 0, .3]); B.tube([[s * .5, 1.0, .1], [s * 1.0, 1.9, .8], [s * .9, 2.5, 1.7]], [.2, .13, .03], 4, C.gold, [1, 1], g); for (let i = 0; i < 4; i++) B.tri([s * .9, .2 - i * .3, .6], [s * 1.1, .4 - i * .3, .9], [s * 2.0, .9 - i * .5, 1.9], i % 2 ? b : C.glass[0], g); } }
  });
  if (part === "head") for (const s of [-1, 1]) B.ico([s * .72, .92, -1.36], .17, 0, 0, C.dark);
  B.tube([[0, -.7, 0], [0, -2.6, 0]], .05, 4, C.wood[1], [0, 0]);
}
/** A paper lantern that floats, or flies: a wooden ring, paper sides, open at the top where it is brightest. */
export function paperLight(B, col) { turned(B, [0, 0, 0], [[.34, -.06], [.36, .06]], 6, mul(col, .22), [1, 0]); turned(B, [0, 0, 0], [[.27, .06], [.35, .36], [.33, .74], [.24, .9]], 6, [col, mul(col, .9), mul(col, .7)], [0, 0]); B.fan(ringAt(6, .24, .86), [0, .7, 0], mul(col, 1)); }
export function crescentHook(B) { const n = 9, pts = Array.from({ length: n + 1 }, (_, i) => { const a = 1.9 - i / n * 4.6; return [Math.cos(a) * 1.5, -1.6 + Math.sin(a) * 1.5, 0]; }); shine(B, 0, () => B.tube([[0, 1.2, 0], [0, .2, 0], ...pts], [.1, .12, .2, .3, .36, .4, .4, .36, .3, .22, .12, .03], 6, hex("#ffcf70"), [1, 1], [.75, 0, .5], 1, [0, 0, 1])); }
/** The great bridges: one wide arch with a street of little shops on its back. */
export function shopBridge(B, x0, x1, z, rise = 9) {
  arch(B, x0, x1, z, { wide: 8, rise, col: C.noble, lamps: 0 });
  const c = (x0 + x1) / 2, a = (x1 - x0) / 2 + 4.2, X = u => c + u * a, n = 6;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const u0 = s * lerp(.16, .74, i / n), u1 = s * lerp(.16, .74, (i + .94) / n), y0 = deckAt(u0, rise), y1 = deckAt(u1, rise), h = 3.5, col = pick(C.wall), L = Math.min(y0, y1);
    for (const e of [-1, 1]) {
      const zz = z + e * 2.9, q = (u, y, k = 0) => [X(u), y, zz + e * k], m = (u0 + u1) / 2;
      B.quad(q(u0, L), q(u1, L), q(u1, Math.max(y0, y1) + h), q(u0, Math.max(y0, y1) + h), col);
      shine(B, R() * .6, () => { B.quad(q(lerp(u0, u1, .16), L + 1.0, .06), q(lerp(u0, u1, .84), L + 1.0, .06), q(lerp(u0, u1, .84), L + 2.6, .06), q(lerp(u0, u1, .16), L + 2.6, .06), pick(C.lamp), [1.8, 0, .35]); B.fan(Array.from({ length: 6 }, (_, k) => q(m + Math.cos(k / 5 * Math.PI) * (u1 - u0) * .34, L + 2.6 + Math.sin(k / 5 * Math.PI) * .8, .06)), q(m, L + 2.6, .06), pick(C.lamp), [1.8, 0, .35]); });
      const top = Math.max(y0, y1) + h; B.quad(q(u0, top, .5), q(u1, top, .5), [X(u1), top + 1.7, z], [X(u0), top + 1.7, z], C.roof[i % 5]); warm(B, q(m, L + 2, 1.2), .8);
    }
    B.quad([X(u1), L, z - 2.9], [X(u1), L, z + 2.9], [X(u1), Math.max(y0, y1) + h, z + 2.9], [X(u1), Math.max(y0, y1) + h, z - 2.9], mul(col, .8));
  }
  // the gate in the middle, with a moon hung in it
  const y = deckAt(0, rise); for (const s of [-1, 1]) for (const e of [-1, 1]) column(B, [X(0) + s * 2.2, y, z + e * 2.6], .42, .36, 5.2, 6, C.trim); B.box([X(0), y + 5.6, z], [6, .8, 6.6], C.noble[1]);
  for (const e of [-1, 1]) B.tri([X(0) - 3, y + 6, z + e * 3.3], [X(0) + 3, y + 6, z + e * 3.3], [X(0), y + 8.4, z], C.roof[0]); for (const s of [-1, 1]) B.tri([X(0) + s * 3, y + 6, z - 3.3], [X(0) + s * 3, y + 6, z + 3.3], [X(0), y + 8.4, z], C.roof[0]);
  lantern(B, [X(0), y + 5.1, z + 2.6], .85, 3, C.moon, 0, .1, 1.7); warm(B, [X(0), y + 3.6, z + 3.2], 2.4);
  for (const e of [-1, 1]) strung(B, [x0 + 1, rise * .62, z + e * 4.05], [x1 - 1, rise * .62, z + e * 4.05], -rise * .3, 15, { r: .24, kinds: [0], warm: 0, glow: 2.4 });
}
/** The way into the market: two towers and a painted beam with great lanterns, right across the water. */
export function marketGate(B, x0, x1, z) {
  const c = (x0 + x1) / 2, w = (x1 - x0) / 2; for (const s of [-1, 1]) { const x = c + s * (w + 1.6); B.box([x, 4.5, z], [2.6, 10.6, 2.6], C.wall[0]); for (const y of [3, 6.4, 9.6]) B.box([x, y, z], [2.9, .35, 2.9], C.gold); turned(B, [x, 9.8, z], [[2.4, 0], [1.5, 1.4], [.8, 2.2], [.06, 5]], 4, C.wall[3], [1, 1]); lantern(B, [x - s * 1.9, 7.9, z + 1.5], .75, 2, C.paper[0], 0, .1, 1.9); warm(B, [x - s * 2, 6, z + 2.4], 2.6); }
  const n = 12, up = u => 9.1 + 1.3 * (1 - u * u); for (let i = 0; i < n; i++) { const u0 = -1 + i / n * 2, u1 = -1 + (i + 1) / n * 2, q = (u, y, d) => [c + u * (w + .6), up(u) + y, z + d]; for (const d of [-.7, .7]) B.quad(q(u0, 0, d), q(u1, 0, d), q(u1, 1.5, d), q(u0, 1.5, d), i % 2 ? C.wall[0] : C.wall[1]); B.quad(q(u0, 0, -.7), q(u1, 0, -.7), q(u1, 0, .7), q(u0, 0, .7), C.dark); B.quad(q(u0, 1.5, -1.2), q(u1, 1.5, -1.2), q((u0 + u1) / 2, 2.2, 0), q(u0, 1.6, 1.2), C.wall[3]); if (i % 2) lantern(B, q(u0, 0, .75), .55, pick([0, 2]), C.paper[i % 5], .1, .3, 2); }
  lantern(B, [c, up(0) - .1, z + .3], 1.25, 3, C.moon, 0, .15, 1.6); warm(B, [c, 7, z + 1.5], 3); warm(B, [c, 7, z - 1.5], 2);
}

/** The moon the city made for itself: paper on hoops, as big as a house, tied to both quays. Hangs at the origin. */
export function paperMoon(B, r = 8.5) {
  shine(B, 0, () => B.ico([0, 0, 0], r, 2, .008, (p, n) => mix3(C.moon, hex("#ffc98a"), clamp(.5 - p[1] / r * .5) * .55), [.86, 0, .45]));
  for (const [x, y, k] of [[-.35, .3, .22], [.25, .45, .14], [.3, -.15, .26], [-.2, -.35, .17], [.05, .1, .1]]) { const z = Math.sqrt(1 - x * x - y * y), c = [x * r, y * r, z * r], n = norm(c), u = norm(cross([0, 1, 0], n)), v = cross(n, u); shine(B, 0, () => B.fan(Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.283; return add(mul(n, r * 1.012), add(mul(u, Math.cos(a) * k * r), mul(v, Math.sin(a) * k * r))); }), mul(n, r * 1.03), hex("#f0b878"), [.7, 0, .45])); }
  for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI; B.tube(Array.from({ length: 21 }, (_, k) => { const e = k / 20 * 6.283; return [Math.cos(q) * Math.cos(e) * r * 1.025, Math.sin(e) * r * 1.025, Math.sin(q) * Math.cos(e) * r * 1.025]; }), .07, 3, C.wood[0], [0, 0]); }
  B.tube([[0, r, 0], [0, r + 1.6, 0]], .3, 5, C.gold, [0, 1]);
}
export function swan(B, p, turn) {
  within(B, set(p[0], p[1], p[2], turn, 1.15), () => { const w = hex("#fff6ea"), g = hex("#e6dccf"); B.ico([0, .22, 0], [.42, .3, .78], 1, .04, w); for (const s of [-1, 1]) { B.tri([s * .3, .3, -.4], [s * .46, .42, .5], [s * .12, .74, .85], w); B.tri([s * .3, .3, -.4], [s * .12, .74, .85], [s * .1, .5, -.2], g); } B.tri([-.2, .3, .7], [.2, .3, .7], [0, .5, 1.15], w); B.tube([[0, .3, -.55], [0, .75, -.86], [0, 1.2, -.78], [0, 1.42, -.9]], [.15, .11, .09, .1], 5, w, [0, 0]); B.ico([0, 1.46, -.96], [.12, .11, .17], 0, 0, w); B.tri([-.06, 1.46, -1.08], [.06, 1.46, -1.08], [0, 1.39, -1.34], hex("#ff8a2c")); });
}
