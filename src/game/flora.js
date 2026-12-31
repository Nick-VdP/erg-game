// Woods and shores, for any world that has them. A world says how much of each land there is at s:
// look(s) = { meadow, pine, blossom, gorge, autumn }, adding up to 1.
import { R, add, fbm, h2, hex, lerp, noise, pick, rr, seed, smooth } from "./maths.js";
import * as M from "./models.js";
const { PAL } = M;

/** Every place where a tree stands between s0 and s1. The same for whichever stretch asks. */
export function trees(w, look, s0, s1, o = {}) {
  const out = [], cell = o.cell || 4.3, wide = o.wide || 140, n = Math.ceil(wide / cell) + 1;
  for (let j = Math.floor(s0 / cell); j <= s1 / cell; j++) {
    const c = w.centre(j * cell), l = look(j * cell);
    for (let i = -n; i <= n; i++) {
      const r = k => h2(i * 3.1 + k * 17, j * 1.7 + k), s = (j + r(1) * .9) * cell, x = c + (i + r(2) * .9) * cell, d = w.bank(x, s);
      if (d < 1.9 || d > wide || s < s0 || s >= s1) continue;
      const wood = smooth(.4, .62, fbm(x * .03 + 5, s * .03 + 2)) * .62 + smooth(8, 40, d) * .2 + l.pine * .22 - l.gorge * smooth(14, 3, d) * .5 - l.meadow * .06;
      if (r(3) > wood * (o.density ?? 1)) continue;
      out.push({ x, s, d, h: lerp(3.4, 6.4, r(4)) * (1 + l.pine * .35) * (1 + smooth(20, 80, d) * .3), kind: r(5), patch: noise(x * .035 + 30, s * .035), seed: i * 131 + j * 7919 });
    }
  }
  return out;
}
export function plant(B, look, t, p) {
  const l = look(t.s), far = t.d > 30, k = t.kind, leaf = { det: far ? 0 : 1, mid: t.d > 12, n: t.d > 60 ? 3 : undefined }, many = t.d > 60 ? 3 : 4 + (t.d < 17);      // the further from the water, the fewer facets
  seed(t.seed);
  if (l.blossom > .5 && k < .5) return M.round(B, p, t.h * .9, { pal: PAL.blossom, ...leaf, n: many });
  if (l.autumn > .5 && k < .78) return k < .38 ? M.poplar(B, p, t.h * 1.1, { far, pal: PAL.gold }) : M.round(B, p, t.h * .95, { pal: k < .6 ? PAL.rust : PAL.gold, ...leaf });
  if (l.pine > .5 && k < .82) return M.pine(B, p, t.h * 1.25, far ? { tiers: 3, sides: 6 } : {});
  if (t.patch > .63 && k < .7) return k < .5 ? M.poplar(B, p, t.h * 1.05, { far }) : M.round(B, p, t.h * .9, { pal: PAL.gold, ...leaf });
  if (t.patch < .46 || k < .3) return M.pine(B, p, t.h * 1.18, far ? { tiers: 3, sides: 6 } : {});
  return M.round(B, p, t.h * .95, leaf);
}
const FLOWERS = ["#fff1e0", "#ffd0c4", "#ffe08a", "#d9b8f0"].map(hex);
/** Stones, bushes, grass, reeds, water lilies and flowers along both banks. t is the stretch being built. */
export function shore({ B, w, s0, len, put }, look) {
  for (let i = 0; i < 64; i++) {
    const s = s0 + R() * len, side = R() < .5 ? -1 : 1, x = w.centre(s) + side * (w.halfWidth(s) + rr(.1, 3.2) * 1.15), q = R(), l = look(s);
    if (q < .24 + l.gorge * .3) M.rock(B, add(put(x, s, .05), [0, .05, 0]), rr(.18, .55), { moss: R() < .5, pal: l.gorge > .5 ? PAL.red : undefined });
    else if (q < .5) M.bush(B, put(x, s), rr(.35, .8), l.blossom > .5 && R() < .4 ? PAL.blossom : l.autumn > .5 && R() < .6 ? PAL.gold : undefined);
    else M.grass(B, put(x, s), rr(.5, 1), 6);
  }
  for (let i = 0; i < 7; i++) {      // reeds and lilies keep together in bays
    const s = s0 + R() * len, side = R() < .5 ? -1 : 1, l = look(s), y = w.waterY(s);
    if (l.gorge > .4 || w.dry(s) > 0 || noise(s * .05, side * 9) < .42) continue;
    const bankX = w.centre(s) + side * w.halfWidth(s);
    for (let k = 0; k < 4; k++) M.cattail(B, [bankX + side * rr(-.4, .7), y - .12, -(s - s0) + rr(-1.4, 1.4)], rr(.95, 1.5));
    if (R() < .7) for (let k = 0; k < 5; k++) { const x = bankX - side * rr(1.2, 3), z = -(s - s0) + rr(-1.8, 1.8); if (w.bank(x, s0 - z) < -.8) M.lily(B, [x, y + .09, z], rr(.24, .4), R() < .35); }
  }
  for (let i = 0; i < 5; i++) {
    const s = s0 + R() * len, side = R() < .5 ? -1 : 1, x = w.centre(s) + side * (w.halfWidth(s) + rr(3, 14)), c = pick(FLOWERS);
    if (look(s).gorge > .4) continue;
    for (let k = 0; k < 14; k++) { const u = x + rr(-2.4, 2.4), v = s + rr(-2.4, 2.4); if (w.bank(u, v) > 1) { const r = rr(.08, .15); B.ico([u, w.land(u, v) + .16, -(v - s0)], [r, r * .7, r], 0, .1, c); } }
  }
}
