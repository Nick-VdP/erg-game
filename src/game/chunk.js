// Builds one stretch of the world: land, water and everything on it. Runs in a worker, so building the
// next stretch never makes the picture stutter.
import "../../lib/delaunator.min.js";
import { Builder, R, add, clamp, cross, fbm, h2, hex, lerp, mix3, noise, norm, pick, rr, seed, smooth, sub } from "./maths.js";
import { CHUNK, LANDMARK_EVERY, UNITS_PER_METRE, bank, centre, halfWidth, land, lands, landmark, obstacles } from "./river.js";
import * as M from "./models.js";

const Delaunator = globalThis.Delaunator, { PAL } = M;
// Triangles are small by the water, where the boat passes, and grow with distance from it.
const BANDS = [[-1.7, 8, 1.15], [8, 22, 2.4], [22, 52, 5], [52, 104, 10], [104, 175, 20]];

/** Points scattered over the ground, the same whichever stretch asks for them, so neighbours fit exactly. */
function groundPoints(s0, s1) {
  const pts = [];
  BANDS.forEach(([d0, d1, cell], k) => {
    for (let j = Math.floor(s0 / cell); j <= s1 / cell; j++) {
      const c = centre(j * cell), reach = halfWidth(j * cell) + d1 * 1.32 + cell, n = Math.ceil(reach / cell);
      for (let i = -n; i <= n; i++) {
        const s = j * cell + (h2(i + k * 57, j) - .5) * cell * .8, x = c + (i + (h2(i, j + k * 91) - .5) * .8) * cell, d = bank(x, s);
        if (d >= d0 && d < d1) pts.push([x, s, d]);
      }
    }
  });
  for (let j = Math.floor(s0 / .85); j <= s1 / .85; j++) for (const side of [-1, 1]) for (const o of [-.25, .28]) {
    const s = (j + (h2(j, side * 7 + o) - .5) * .5) * .85, x = centre(s) + side * halfWidth(s), g = centre(s + .5) - centre(s - .5);
    pts.push([x + side * (o + (h2(j, side + o * 3) - .5) * .2) * Math.sqrt(1 + g * g), s, o]);
  }
  return pts;
}
function triangles(pts, s0, visit) {
  const t = Delaunator.from(pts).triangles;
  for (let i = 0; i < t.length; i += 3) {
    const a = pts[t[i]], b = pts[t[i + 1]], c = pts[t[i + 2]], s = (a[1] + b[1] + c[1]) / 3;
    if (s >= s0 && s < s0 + CHUNK) visit(a, b, c, (a[0] + b[0] + c[0]) / 3, s);
  }
}

/** Every tree near this stretch, from a fixed grid of places where one may stand. */
function trees(s0, s1) {
  const out = [], cell = 4.3;
  for (let j = Math.floor(s0 / cell); j <= s1 / cell; j++) {
    const c = centre(j * cell), w = lands(j * cell);
    for (let i = -34; i <= 34; i++) {
      const r = k => h2(i * 3.1 + k * 17, j * 1.7 + k), s = (j + r(1) * .9) * cell, x = c + (i + r(2) * .9) * cell, d = bank(x, s);
      if (d < 1.9 || d > 140 || s < s0 || s >= s1) continue;
      const wood = smooth(.4, .62, fbm(x * .03 + 5, s * .03 + 2)) * .62 + smooth(8, 40, d) * .2 + w[1] * .22 - w[3] * smooth(14, 3, d) * .5 - w[0] * .06;
      if (r(3) > wood) continue;
      out.push({ x, s, d, h: lerp(3.4, 6.4, r(4)) * (1 + w[1] * .35) * (1 + smooth(20, 80, d) * .3), kind: r(5), patch: noise(x * .035 + 30, s * .035), seed: i * 131 + j * 7919 });
    }
  }
  return out;
}
function plant(B, t, p) {
  const w = lands(t.s), far = t.d > 34, k = t.kind;
  if (w[2] > .5 && k < .5) return M.round(B, p, t.h * .9, { pal: PAL.blossom, det: far ? 0 : 1, n: 5 });
  if (w[4] > .5 && k < .78) return k < .38 ? M.poplar(B, p, t.h * 1.1, { far, pal: PAL.gold }) : M.round(B, p, t.h * .95, { pal: k < .6 ? PAL.rust : PAL.gold, det: far ? 0 : 1 });
  if (w[1] > .5 && k < .82) return M.pine(B, p, t.h * 1.25, far ? { tiers: 3, sides: 6 } : {});
  if (t.patch > .63 && k < .7) return k < .5 ? M.poplar(B, p, t.h * 1.05, { far }) : M.round(B, p, t.h * .9, { pal: PAL.gold, det: far ? 0 : 1 });
  if (t.patch < .46 || k < .3) return M.pine(B, p, t.h * 1.18, far ? { tiers: 3, sides: 6 } : {});
  return M.round(B, p, t.h * .95, { det: far ? 0 : 1 });
}

function buildLand(B, s0, pts, around) {
  const local = p => [p[0], land(p[0], p[1], p[2]), -(p[1] - s0)];
  // soft shade under trees
  const shade = p => { let a = 1; for (const t of around) { const dx = p[0] - t.x, ds = s0 - p[2] - t.s; if (Math.abs(dx) > 4 || Math.abs(ds) > 4) continue; a *= 1 - .5 * Math.exp(-(dx * dx + ds * ds) / (t.h * t.h * .055)); } return a; };
  B.ao = shade;
  triangles(pts, s0, (a, b, c, x, s) => {
    const d = bank(x, s);
    if (d < -1.3 || d > 170) return;
    const v = [local(a), local(b), local(c)], n = norm(cross(sub(v[1], v[0]), sub(v[2], v[0]))), steep = 1 - Math.abs(n[1]), w = lands(s), n1 = noise(x * .16 + 3, s * .16);
    let col = mix3(PAL.grass[Math.floor(clamp(n1 * 1.5 - .2, 0, .99) * 4)], pick(PAL.grass), .35);
    if (w[4] > 0) col = mix3(col, mix3(PAL.gold[3], PAL.rust[0], .25 * R()), .5 * w[4]);
    if (w[3] > 0) col = mix3(col, mix3(PAL.red[2], PAL.grass[3], .55), .45 * w[3]);
    if (w[1] > 0) col = mix3(col, PAL.leaf[2], .35 * w[1]);
    const stone = w[3] > .5 ? PAL.red : PAL.rock;
    if (d < .6) col = mix3(PAL.sand, PAL.earth, clamp(steep * 2.2 + rr(-.1, .1))); else if (d < 1.3 && R() < .4) col = mix3(col, PAL.sand, .55);
    if (steep > (w[3] > .5 ? .2 : .36) && d > .6) col = mix3(pick(stone), col, .15);
    B.tri(v[0], v[1], v[2], col);
  });
  B.ao = 1;
}

function dress(B, s0) {
  const put = (x, s, sink = .08) => [x, land(x, s) - sink, -(s - s0)];
  // along the shore: stones, bushes, grass, reeds, water lilies
  for (let i = 0; i < 64; i++) {
    const s = s0 + R() * CHUNK, side = R() < .5 ? -1 : 1, x = centre(s) + side * (halfWidth(s) + rr(.1, 3.2) * 1.15), q = R(), w = lands(s);
    if (q < .24 + w[3] * .3) M.rock(B, add(put(x, s, .05), [0, .05, 0]), rr(.18, .55), { moss: R() < .5, pal: w[3] > .5 ? PAL.red : undefined });
    else if (q < .5) M.bush(B, put(x, s), rr(.35, .8), w[2] > .5 && R() < .4 ? PAL.blossom : w[4] > .5 && R() < .6 ? PAL.gold : undefined);
    else M.grass(B, put(x, s), rr(.5, 1), 6);
  }
  for (let i = 0; i < 7; i++) {      // reeds and lilies keep together in bays
    const s = s0 + R() * CHUNK, side = R() < .5 ? -1 : 1, w = lands(s);
    if (w[3] > .4 || noise(s * .05, side * 9) < .42) continue;
    const bankX = centre(s) + side * halfWidth(s);
    for (let k = 0; k < 4; k++) M.cattail(B, [bankX + side * rr(-.4, .7), -.12, -(s - s0) + rr(-1.4, 1.4)], rr(.95, 1.5));
    if (R() < .7) for (let k = 0; k < 5; k++) { const x = bankX - side * rr(1.2, 3), z = -(s - s0) + rr(-1.8, 1.8); if (bank(x, s0 - z) < -.8) M.lily(B, [x, .09, z], rr(.24, .4), R() < .35); }
  }
  const FLOWERS = ["#fff1e0", "#ffd0c4", "#ffe08a", "#d9b8f0"].map(hex);
  for (let i = 0; i < 5; i++) {      // drifts of flowers
    const s = s0 + R() * CHUNK, side = R() < .5 ? -1 : 1, x = centre(s) + side * (halfWidth(s) + rr(3, 14)), c = pick(FLOWERS);
    if (lands(s)[3] > .4) continue;
    for (let k = 0; k < 14; k++) { const u = x + rr(-2.4, 2.4), v = s + rr(-2.4, 2.4); if (bank(u, v) > 1) { const r = rr(.08, .15); B.ico([u, land(u, v) + .16, -(v - s0)], [r, r * .7, r], 0, .1, c); } }
  }
  for (const o of obstacles(s0, s0 + CHUNK)) o.kind === "log" ? M.log(B, o.x, -(o.s - s0), rr(-.5, .5)) : M.rocks(B, o.x, -(o.s - s0));
}

// Now and then something people made: a bridge to row under, a cabin with a jetty, a windmill, old stones.
function sights(B, index, s0) {
  if (index < 3 || index % 4 !== 1) return null;
  const s = s0 + CHUNK / 2, z = -CHUNK / 2, side = h2(index, 1) < .5 ? -1 : 1, what = Math.floor(h2(index, 2) * 5), c = centre(s), w = halfWidth(s), gorge = lands(s)[3] > .4;
  if (Math.abs((s / (LANDMARK_EVERY * UNITS_PER_METRE)) % 1) < .06) return null;
  if (what <= 1 || gorge) {
    const x0 = c - w - 3.5, x1 = c + w + 3.5;
    M.bridge(B, x0, x1, land(x0, s), land(x1, s), z);
    return { x: c, s, r: w + 8, bridge: true };
  }
  const x = c + side * (w + (what === 2 ? 6 : 13)), y = Math.max(.4, land(x, s));
  if (what === 2) { M.cabin(B, [x, y, z], side > 0 ? -Math.PI / 2 : Math.PI / 2); M.jetty(B, c + side * (w + 1.5), z + 2.4, side, 5); return { x, s, r: 7 }; }
  if (what === 3) { M.windmill(B, [x, y, z], side > 0 ? -1 : 1); return { x, s, r: 7 }; }
  M.stones(B, [x, y, z]);
  return { x, s, r: 7 };
}

function buildWater(s0) {
  const cell = 1.15, pts = [], s1 = s0 + CHUNK, P = [], D = [];
  for (let j = Math.floor((s0 - 6) / cell); j <= (s1 + 6) / cell; j++) {
    const c = centre(j * cell), n = Math.ceil((halfWidth(j * cell) * 1.35 + 4) / cell);
    for (let i = -n; i <= n; i++) pts.push([c + (i + (h2(i + 300, j) - .5) * .84) * cell, (j + (h2(i, j + 700) - .5) * .84) * cell]);
  }
  triangles(pts, s0, (a, b, c, x, s) => {
    if (bank(x, s) > 1.6) return;
    const r = h2(x * 3.7, s * 5.1);
    for (const p of [a, b, c]) { P.push(p[0], 0, -(p[1] - s0)); D.push(bank(p[0], p[1]), r); }
  });
  return { position: new Float32Array(P), dat: new Float32Array(D) };
}

export function buildChunk(index) {
  const s0 = index * CHUNK, B = new Builder();
  seed(index * 7919 + 13);
  const around = trees(s0 - 5, s0 + CHUNK + 5), sight = sights(B, index, s0);
  const clear = t => !(sight && Math.hypot(t.x - sight.x, t.s - sight.s) < sight.r) && !nearLandmark(t);
  const standing = around.filter(clear);
  buildLand(B, s0, groundPoints(s0 - 44, s0 + CHUNK + 44), standing);
  dress(B, s0);
  for (const t of standing) if (t.s >= s0 && t.s < s0 + CHUNK) { seed(t.seed); plant(B, t, [t.x, land(t.x, t.s, t.d) - .1, -(t.s - s0)]); }
  return { index, land: B.pack(), water: buildWater(s0) };
}
function nearLandmark(t) {
  const every = LANDMARK_EVERY * UNITS_PER_METRE, l = landmark(Math.max(1, Math.round((t.s - 46) / every)));
  return Math.hypot(t.x - l.x, t.s - l.s) < 25;
}

if (typeof self !== "undefined" && typeof window === "undefined" && self.postMessage) {
  self.onmessage = e => {
    const c = buildChunk(e.data);
    self.postMessage(c, [...Object.values(c.land), ...Object.values(c.water)].map(a => a.buffer));
  };
}
