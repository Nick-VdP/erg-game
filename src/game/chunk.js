// Builds one stretch of any world: ground, surface and everything that stands still on it. Runs in a worker,
// so building the next stretch never makes the picture stutter.
import "../../lib/delaunator.min.js";
import { Builder, R, cross, h2, norm, seed, sub } from "./maths.js";
import { CHUNK } from "./course.js";
import { WORLDS } from "./worlds/index.js";

const Delaunator = globalThis.Delaunator;
// Triangles are small by the water, where the boat passes, and grow with distance from it: [from, to, size], counted from the bank.
const GROUND = [[-1000, -1.7, 2.3], [-1.7, 8, 1.15], [8, 22, 2.4], [22, 52, 5], [52, 104, 10], [104, 260, 20]];
const SURFACE = [[0, 17, 1.15], [17, 42, 2.6], [42, 1000, 7]];      // counted from the middle of the course

/** Points scattered over the ground, the same whichever stretch asks for them, so neighbours fit exactly. */
function groundPoints(w, s0, s1) {
  const pts = [];
  GROUND.forEach(([d0, d1, cell], k) => {
    d1 = Math.min(d1, w.reachOut + 5);
    for (let j = Math.floor(s0 / cell); j <= s1 / cell; j++) {
      const c = w.centre(j * cell), n = Math.ceil((w.halfWidth(j * cell) + Math.max(0, d1) * 1.32 + cell) / cell);
      for (let i = -n; i <= n; i++) {
        const s = j * cell + (h2(i + k * 57, j) - .5) * cell * .8, x = c + (i + (h2(i, j + k * 91) - .5) * .8) * cell, d = w.bank(x, s);
        if (d >= d0 && d < d1) pts.push([x, s, d]);
      }
    }
  });
  for (let j = Math.floor(s0 / .85); j <= s1 / .85; j++) for (const side of [-1, 1]) for (const o of [-.25, .28]) {
    const s = (j + (h2(j, side * 7 + o) - .5) * .5) * .85, x = w.centre(s) + side * w.halfWidth(s), g = w.centre(s + .5) - w.centre(s - .5);
    pts.push([x + side * (o + (h2(j, side + o * 3) - .5) * .2) * Math.sqrt(1 + g * g), s, o]);
  }
  return pts;
}
function triangles(pts, s0, visit) {
  if (pts.length < 3) return;
  const t = Delaunator.from(pts).triangles;
  for (let i = 0; i < t.length; i += 3) {
    const a = pts[t[i]], b = pts[t[i + 1]], c = pts[t[i + 2]], s = (a[1] + b[1] + c[1]) / 3;
    if (s >= s0 && s < s0 + CHUNK) visit(a, b, c, (a[0] + b[0] + c[0]) / 3, s);
  }
}
function ground(B, w, s0, shades) {
  const pts = groundPoints(w, s0 - 44, s0 + CHUNK + 44), local = p => [p[0], w.land(p[0], p[1], p[2]), -(p[1] - s0)];
  // soft shade under whatever stands there
  B.ao = p => { let a = 1; for (const t of shades) { const dx = p[0] - t.x, ds = s0 - p[2] - t.s; if (Math.abs(dx) > 5 || Math.abs(ds) > 5) continue; a *= 1 - .5 * Math.exp(-(dx * dx + ds * ds) / (t.r * t.r * .055)); } return a; };
  triangles(pts, s0, (a, b, c, x, s) => {
    const d = w.bank(x, s);
    if (d > w.reachOut) return;
    const v = [local(a), local(b), local(c)], n = norm(cross(sub(v[1], v[0]), sub(v[2], v[0]))), y = (v[0][1] + v[1][1] + v[2][1]) / 3, col = w.paint({ x, s, d, y, steep: 1 - Math.abs(n[1]) });
    if (col) Array.isArray(col[0]) ? B.tri(v[0], v[1], v[2], col[0], col[1]) : B.tri(v[0], v[1], v[2], col);      // a colour, or [colour, [glow, gloss, haze held back]]
  });
  B.ao = 1;
}
/** Water or ice. dat = distance from the bank, a number of its own for every triangle, how dry the course runs here. */
function surface(w, s0) {
  const pts = [], P = [], D = [];
  SURFACE.forEach(([u0, u1, cell], k) => {
    for (let j = Math.floor((s0 - 8) / cell); j <= (s0 + CHUNK + 8) / cell; j++) {
      const c = w.centre(j * cell), reach = Math.min(u1, w.halfWidth(j * cell) * 1.35 + 4), n = Math.ceil(reach / cell);
      for (let i = -n; i <= n; i++) { const x = c + (i + (h2(i + 300 + k * 41, j) - .5) * .84) * cell, s = (j + (h2(i + k * 77, j + 700) - .5) * .84) * cell, u = Math.abs(x - w.centre(s)); if (u >= u0 && u < u1) pts.push([x, s]); }
    }
  });
  triangles(pts, s0, (a, b, c, x, s) => {
    if (w.bank(x, s) > 1.6) return;
    const r = h2(x * 3.7, s * 5.1);
    for (const p of [a, b, c]) { P.push(p[0], w.sheetY ? w.sheetY(p[0], p[1]) : w.waterY(p[1]), -(p[1] - s0)); D.push(w.bank(p[0], p[1]), r, w.dry(p[1])); }
  });
  return { position: new Float32Array(P), dat: new Float32Array(D) };
}

/** bare: only the ground and the surface, without anything on them. */
export function buildChunk(id, index, bare = false) {
  const w = WORLDS.find(x => x.id === id), s0 = index * CHUNK, B = new Builder();
  seed(index * 7919 + 13);
  const put = (x, s, sink = .08) => [x, (w.land ? w.land(x, s) : 0) - sink, -(s - s0)];      // a place on the ground, in this stretch's own measure
  const shades = bare ? [] : w.scenery({ B, w, index, s0, s1: s0 + CHUNK, len: CHUNK, put }) || [];
  seed(index * 104729 + 7);
  if (w.land) ground(B, w, s0, shades);
  const out = { id, index, land: B.pack() };
  if (w.surface !== "none") out.water = surface(w, s0);
  return out;
}

if (typeof self !== "undefined" && typeof window === "undefined" && self.postMessage) {
  self.onmessage = e => {
    // a stretch that goes wrong comes bare, or empty, but it comes: the game waits for every one of them before it opens
    const { id, index } = e.data; let c; for (const bare of [false, true]) try { c ??= buildChunk(id, index, bare); } catch (e) { console.error(e); } c ??= { id, index };
    self.postMessage(c, [c.land, c.water].filter(Boolean).flatMap(p => Object.values(p).map(a => a.buffer)));
  };
}
