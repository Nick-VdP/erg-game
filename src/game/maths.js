// Small maths, repeatable randomness, and the builder that turns shapes into flat-shaded triangles.
export const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); };
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export let R = mulberry(7);
export const seed = n => { R = mulberry(n); };
export const rr = (a, b) => a + (b - a) * R();
export const pick = a => a[Math.floor(R() * a.length)];

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => mul(a, 1 / (len(a) || 1));
export const lerp = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
export const fbm = (x, y, o = 3) => { let a = .5, s = 0, t = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); t += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= .5; } return s / t; };

export const ICO = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const levels = [{ v, f }];
  for (let d = 0; d < 2; d++) {
    const nv = v.slice(), nf = [], m = {};
    const mid = (a, b) => { const k = a < b ? a + "_" + b : b + "_" + a; if (!(k in m)) { m[k] = nv.length; nv.push(norm(add(nv[a], nv[b]))); } return m[k]; };
    for (const [a, b, c] of f) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); nf.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); }
    v = nv; f = nf; levels.push({ v, f });
  }
  return levels;
})();

/** Collects flat triangles. Every triangle has one normal and one colour.
 *  m = [glow, gloss, how far haze is held back]. ao (0-1) darkens hollows; sway (0-1) bends in the wind. */
export class Builder {
  constructor() { this.P = []; this.N = []; this.C = []; this.M = []; this.tf = null; this.jit = .05; this.ao = 1; this.sway = 0; }
  tri(a, b, c, col, m = [0, 0, 0]) {
    const ao = this.ao, sw = this.sway, src = [a, b, c];
    if (this.tf) { a = this.tf(a); b = this.tf(b); c = this.tf(c); }
    const n = norm(cross(sub(b, a), sub(c, a)));
    if (!(len(n) > .5)) return;
    const j = 1 + (R() - .5) * 2 * this.jit, k = typeof col === "function" ? col(mul(add(add(a, b), c), 1 / 3), n) : col;
    const enc = v => Math.min(255, Math.sqrt(Math.max(0, v * j)) * 255);          // square root keeps dark colours smooth in 8 bits
    [a, b, c].forEach((p, i) => {
      this.P.push(p[0], p[1], p[2]);
      this.N.push(n[0] * 127, n[1] * 127, n[2] * 127, 0);
      this.C.push(enc(k[0]), enc(k[1]), enc(k[2]), 255 * clamp(typeof ao === "function" ? ao(src[i]) : ao));
      this.M.push(m[0] / 8 * 255, m[1] * 255, m[2] * 255, 255 * clamp(typeof sw === "function" ? sw(src[i]) : sw));
    });
  }
  quad(a, b, c, d, col, m) { if (R() < .5) { this.tri(a, b, c, col, m); this.tri(a, c, d, col, m); } else { this.tri(a, b, d, col, m); this.tri(b, c, d, col, m); } }
  fan(ring, cen, col, m) { for (let i = 0; i < ring.length; i++) this.tri(cen, ring[i], ring[(i + 1) % ring.length], col, m); }
  loft(rings, col, caps = [1, 1], m, closed = true) {
    const n = rings[0].length, many = Array.isArray(col[0]);
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n; this.quad(rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i], many ? col[r] : col, m); }
    const cen = q => mul(q.reduce(add, [0, 0, 0]), 1 / n), c0 = many ? col[0] : col, c1 = many ? col[Math.min(col.length - 1, rings.length - 2)] : col;
    if (caps[0]) this.fan(rings[0], cen(rings[0]), caps[0].length ? caps[0] : c0, m);
    if (caps[1]) this.fan(rings.at(-1), cen(rings.at(-1)), caps[1].length ? caps[1] : c1, m);
  }
  tube(path, rad, sides, col, caps, m, flat = 1, up = [0, 1, 0]) {
    const rings = path.map((p, i) => {
      const d = norm(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(0, i - 1)])), u = Math.abs(dot(d, up)) > .95 ? [1, 0, 0] : up, x = norm(cross(u, d)), y = cross(d, x), r = Array.isArray(rad) ? rad[i] : rad;
      return Array.from({ length: sides }, (_, k) => { const a = (k + .5) / sides * Math.PI * 2; return add(p, add(mul(x, Math.cos(a) * r), mul(y, Math.sin(a) * r * flat))); });
    });
    this.loft(rings, col, caps, m);
  }
  /** hidden(corner): true where nobody can see it. A triangle with three such corners is left out. */
  ico(c, r, det, jit, col, m, cutY, hidden) {
    const g = ICO[det];
    if (typeof r === "number") r = [r, r, r];
    const v = g.v.map(p => { const k = 1 + (R() - .5) * 2 * jit, q = [c[0] + p[0] * r[0] * k, c[1] + p[1] * r[1] * k, c[2] + p[2] * r[2] * k]; if (cutY !== undefined && q[1] < cutY) q[1] = cutY + (q[1] - cutY) * .15; return q; });
    const lost = hidden && v.map(hidden);
    for (const f of g.f) if (!lost || !(lost[f[0]] && lost[f[1]] && lost[f[2]])) this.tri(v[f[0]], v[f[1]], v[f[2]], col, m);
  }
  box(c, s, col, rot = 0, m) {
    const h = mul(s, .5), cs = Math.cos(rot), sn = Math.sin(rot), q = (x, y, z) => [c[0] + x * h[0] * cs + z * h[2] * sn, c[1] + y * h[1], c[2] - x * h[0] * sn + z * h[2] * cs];
    this.loft([[q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1)], [q(-1, 1, -1), q(1, 1, -1), q(1, 1, 1), q(-1, 1, 1)]], col, [1, 1], m);
  }
  pack() { return { position: new Float32Array(this.P), nrm: new Int8Array(this.N), col: new Uint8Array(this.C), mat: new Uint8Array(this.M) }; }
}
