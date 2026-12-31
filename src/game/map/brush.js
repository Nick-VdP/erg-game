// The brush the map is painted with: flat facets on a canvas, lit from the top left like every other picture in the game.
import { clamp, h2, lerp, mulberry } from "../maths.js";
import { lighter, mix, ring } from "../draw.js";
export { lighter, mix, ring };

let g = null, veil = null, seam = .6;              // seam: every facet is a little larger than itself, so that nothing shows between two
/** Everything below paints on this canvas from now on. */
export const paintOn = context => { g = context; veil = null; seam = .6; };
/** Whatever draw() paints becomes one flat colour: a shape in the mist. */
export function veiled(colour, draw) { veil = colour; draw(); veil = null; }
/** Paints with its own origin and size, and turned to the other side if k is given with flip. */
export function at(x, y, k, draw, flip = false, turn = 0) { g.save(); g.translate(x, y); if (turn) g.rotate(turn); g.scale(flip ? -k : k, k); const was = seam; seam /= k; draw(); seam = was; g.restore(); }

export function pen(pts, fill, alpha = 1) {
  g.globalAlpha = alpha; g.fillStyle = g.strokeStyle = veil ?? fill; g.beginPath();
  for (let i = 0; i < pts.length; i++) g[i ? "lineTo" : "moveTo"](pts[i][0], pts[i][1]);
  g.closePath(); g.fill(); if (alpha === 1) { g.lineWidth = seam; g.stroke(); } g.globalAlpha = 1;
}
export function line(pts, colour, wide = 1, alpha = 1) { g.globalAlpha = alpha; g.strokeStyle = veil ?? colour; g.lineWidth = wide; g.lineJoin = "round"; g.lineCap = "round"; g.beginPath(); pts.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.stroke(); g.globalAlpha = 1; }
const clear = c => { const n = parseInt(c.slice(1), 16); return a => `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
export function glow(x, y, r, c, a = .5, squash = 1) { if (veil) return; const q = g.createRadialGradient(0, 0, 0, 0, 0, r), f = clear(c); q.addColorStop(0, f(a)); q.addColorStop(.45, f(a * .36)); q.addColorStop(1, f(0)); g.save(); g.translate(x, y); g.scale(1, squash); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); }
/** A wash from top to bottom. stops: [[0 to 1, colour, how much], ...] */
export function wash(x, y, w, h, stops) { const q = g.createLinearGradient(0, y, 0, y + h); for (const [t, c, a = 1] of stops) q.addColorStop(t, clear(c)(a)); g.fillStyle = q; g.fillRect(x, y, w, h); }
/** What is painted already fades to nothing from y0 (still all there) to y1. */
export function fade(y0, y1, w) { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, "#0000"); q.addColorStop(1, "#000"); g.save(); g.globalCompositeOperation = "destination-out"; g.fillStyle = q; g.fillRect(-20, Math.min(y0, y1), w + 40, Math.abs(y1 - y0)); g.fillStyle = "#000"; g.fillRect(-20, y1 > y0 ? y1 - 1 : -1e5, w + 40, y1 > y0 ? 1e5 : 1e5 + y1 + 1); g.restore(); }

/** A shape cut into facets that meet in one point. */
export function cut(pts, colour, { on, k = .24, seed = 3 } = {}) {
  const r = mulberry(seed + pts.length), n = pts.length, c = on ?? [pts.reduce((a, p) => a + p[0], 0) / n, pts.reduce((a, p) => a + p[1], 0) / n];
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n], ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey) || 1, turn = Math.sign(ex * (c[1] - p[1]) - ey * (c[0] - p[0])) || 1;
    pen([p, q, c], lighter(colour, (-ey / l * turn * .55 + ex / l * turn * .85) * k + (r() - .5) * .07));
  }
}
export const disc = (x, y, r, c, n = 8, squash = 1, o = {}) => cut(ring(n, r, x, y, -80, squash), c, { on: [x - r * .22, y - r * .26 * squash], k: .26, ...o });
/** A leg, a neck, a branch: a line with a light side and a dark one. w: how thick at each point, or at both ends. */
export function limb(pts, w, c, k = .13) {
  const wide = i => (Array.isArray(w) ? (w.length === pts.length ? w[i] : lerp(w[0], w[1], i / (pts.length - 1))) : w) / 2;
  const side = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  for (let i = 0; i < pts.length - 1; i++) for (const s of [-1, 1]) { const [p, q] = [pts[i], pts[i + 1]], [m, n] = [side[i], side[i + 1]]; pen([p, q, [q[0] + n[0] * wide(i + 1) * s, q[1] + n[1] * wide(i + 1) * s], [p[0] + m[0] * wide(i) * s, p[1] + m[1] * wide(i) * s]], lighter(c, (-m[0] * .55 - m[1] * .85) * s * k)); }
}
export const star = (x, y, r, c = "#fff6dc", glows = 0) => { if (glows) glow(x, y, r * 5, c, glows); const i = r * .3; for (const [a, b, s] of [[0, -1, .2], [1, 0, -.1], [0, 1, -.16], [-1, 0, .08]]) pen([[x + a * r, y + b * r * 1.25], [x + (a || 1) * i, y + (b || 1) * i], [x, y], [x + (a || -1) * i, y + (b || -1) * i]], lighter(c, s)); };
export const shade = (x, y, w, c = "#04161f", a = .22) => { if (!veil) pen([[x - w * .5, y - w * .06], [x + w * .2, y - w * .2], [x + w * 1.0, y + w * .02], [x + w * .5, y + w * .2], [x - w * .2, y + w * .16]], c, a); };
/** A box seen from the corner: its front, its right side and its lid. */
export function box(x, y, w, h, c, deep = w * .4) { pen([[x - w / 2, y], [x + w / 2, y], [x + w / 2, y - h], [x - w / 2, y - h]], lighter(c, .05)); pen([[x + w / 2, y], [x + w / 2 + deep, y - deep * .4], [x + w / 2 + deep, y - h - deep * .4], [x + w / 2, y - h]], lighter(c, -.24)); pen([[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2 + deep, y - h - deep * .4], [x - w / 2 + deep, y - h - deep * .4]], lighter(c, .22)); }
/** A heaped cloud as this world's storm has them: lobes cut in facets over one flat, dark base. s: a little less than half its width. */
export function cloud(x, y, s, c, n = 5, key = 1, belly = null) {
  const dark = belly ?? lighter(c, -.34);
  const lobe = (u, w, h, q) => {
    const p = [[-1, 0], [-1.05, -.36], [-.78, -.70], [-.34, -.96], [.14, -1], [.58, -.80], [.95, -.42], [1, 0]].map(([a, b], i) => [x + (u + a * w * (.93 + .14 * h2(i, key + q))) * s, y + b * h * s * (.90 + .2 * h2(i + 3, key + q))]), m = [x + (u - .24 * w) * s, y - .54 * h * s], o = [x + (u + .36 * w) * s, y - .30 * h * s];
    const face = (...t) => { const a = (t[0][0] + t[1][0] + t[2][0]) / 3, b = (t[0][1] + t[1][1] + t[2][1]) / 3, v = .52 - (a - x - u * s) / (w * s) * .26 - (b - y + .42 * h * s) / (h * s) * .78; pen(t, v > .5 ? lighter(c, (v - .5) * .7) : mix(dark, c, clamp(v * 1.7 + .12))); };
    for (let i = 0; i < 7; i++) face(p[i], p[i + 1], i < 4 ? m : o); face(p[4], o, m); face(p[0], m, o); face(p[0], o, p[7]);
  };
  if (n > 3) { lobe(-.60, .50, .50, 5); lobe(.62, .52, .44, 9); } lobe(-.02, .70, .84, 1); if (n > 4) lobe(.34, .46, .40, 13);
  const w = (n > 3 ? 1.12 : .72) * s; pen([[x - w, y - .4], [x + w, y - .4], [x + w * .74, y + s * .11], [x - w * .66, y + s * .13]], dark);
}
/** A column of cloud, folded like cloth: wide at its foot and under its top. */
export function pillar(x, y, h, w, c, dark = lighter(c, -.34), folds = 5) {
  const wide = t => w * (.62 + .5 * Math.abs(t - .52) ** 1.4 * 2), rows = 4; for (let j = 0; j < rows; j++) for (let i = 0; i < folds; i++) { const q = (a, t) => [x + (a / folds * 2 - 1) * wide(t) * .5 * 2, y - h * t], t0 = j / rows, t1 = (j + 1) / rows, v = 1 - (i + .5) / folds, k = (i % 2 ? .13 : -.05) + .07 * h2(i + x, j); pen([q(i, t0), q(i + 1, t0), q(i + 1, t1), q(i, t1)], lighter(mix(dark, c, clamp(v * 1.2)), k)); }
}
/** Falling water: strips that take turns in brightness. */
export function falls(x, y, w, h, n = 5, spread = 3, c = "#dff6f7") { for (let i = 0; i < n; i++) { const a = x - w / 2 + i * w / n, b = a + w / n, e = q => (q - x) / w * spread * 2; pen([[a, y], [b, y], [b + e(b), y + h], [a + e(a), y + h]], lighter(c, i % 2 ? .5 : -.12 - .06 * (i % 3))); } }

export const STEP = 33;
/** The ground between y0 and y1, w wide: triangles that fit those of the next piece. ground(x, y) gives { c: colour, z: height }, or null for none. */
export function field(y0, y1, w, ground, step = STEP, key = 11, alpha = null) {
  const n = Math.round(w / step), d = w / n, jig = (i, j) => [(i + (i % n ? (h2(i + key, j) - .5) * .72 : 0)) * d, (j + (h2(i, j + key) - .5) * .72) * step];
  for (let j = Math.floor(y0 / step) - 1; j <= Math.ceil(y1 / step); j++) for (let i = 0; i < n; i++) {
    const a = jig(i, j), b = jig(i + 1, j), c = jig(i + 1, j + 1), e = jig(i, j + 1);
    for (const t of (i + j) % 2 ? [[a, b, c], [a, c, e]] : [[a, b, e], [b, c, e]]) {
      const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3, q = ground(x, y); if (!q) continue;
      const lit = clamp((ground(x + 14, y + 14)?.z ?? q.z) - q.z, -1, 1);           // a slope that falls away to the lower right is in shade
      pen(t, lighter(q.c, clamp(lit * .4 + (h2(x, y) - .5) * .09, -.42, .34)), q.a ?? 1);
    }
  }
}
