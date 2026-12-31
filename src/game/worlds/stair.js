// World 2. The Water Stair: a hundred pools that step down a hillside in the sun. The only world where you cannot row back up.
import { R, clamp, fbm, h2, lerp, mix3, noise, pick, rr, seed, smooth } from "../maths.js";
import { UNITS_PER_METRE, defineWorld, spread } from "../course.js";
import * as M from "../models.js";
import * as S from "./stair-models.js";
const { PAL } = S;

// ---- the pools, one row for every 1000 metres. A letter and a length in metres, and at its lower end the water falls.
//   T terraces of white limestone   G hanging gardens   C a gorge with side falls   K a ruined staircase of locks, along the old tow-path   L wide pools with islands
//   ! the fall asks for strong pulls and the boat may leap it   ~ a pool as still as glass   | you row behind a waterfall   % flowers that open for you
const PLAN = [
  "T150! T120 T110 T140 G130 G110 G110 G130!",
  "K130 K110 K90 K90 K120 L220 L240!",
  "L280~ C130 C110 C150| C110 T110 T110!",
  "T130 T140! T22 T128 G150 G130 G150 G150!",
  "K120 K85 K85 K85 K85 K120 C140 C130 C150!",
  "L260 L240 T130 T120 T110 T140!",
  "G150% G120 G130 C150 C160| C130 C160!",
  "T130 T110 T120 T22 T118 K120 K90 K90 K90 K110!",
  "L300~ L200 G130 G120 G120 G130!",
  "C130 C120 C130 C120 T130 T120 T110 T140!",
  "K120 K90 K90 K90 K110 L250 L250!",
  "G140 G130 G130 T120! T24 T116 T110 T110 T120!",
  "C140 C150| C130 C130 K120 K90 K90 K150!",
  "L300~ L220 G120 G120 G110 G130!",
  "T130 T120 T110 T120 T140 T360!",
];
// half the width of the water: at its lower lip, at the foot of the fall above, and in between
const WIDE = { T: [9.4, 14.5, 12.5], G: [9, 12.5, 10.5], C: [8.4, 11, 8.6], K: [7.8, 7.8, 7.8], L: [10, 17, 27] };
export const TONGUE = 4.3;             // half the width of the smooth tongue of water that carries the boat down

export const pools = [], falls = [];
{
  let s = -400, x = 0, top = 0, i = 0;
  const rows = PLAN.flatMap((row, km) => row.split(" ").map((q, k, all) => { const [, kind, n, mark = ""] = q.match(/(\w)(\d+)(.?)/); return { kind, metres: +n, mark, km, last: k === all.length - 1 }; }));
  rows.push({ kind: "T", metres: 600, mark: "", km: 15 });
  for (const q of rows) {
    const s1 = i ? s + q.metres * UNITS_PER_METRE : q.metres * UNITS_PER_METRE, len = s1 - Math.max(0, s), small = q.metres < 40, end = i === rows.length - 2;
    const turn = small ? 0 : (h2(i, 21) < .5 - x / 160 ? 1 : -1) * len * (q.kind === "K" ? .05 : lerp(.09, .21, h2(i, 22)));
    const drop = end ? 170 : i === rows.length - 1 ? 0 : q.mark === "!" ? lerp(7.6, 9, h2(i, 23)) : small ? 6 : lerp(5, 7.4, h2(i, 24));
    pools.push({ i, kind: q.kind, mark: q.mark, km: q.km, small, s0: s, s1, len: s1 - s, x0: x, x1: x + turn, bend: small ? 0 : (h2(i, 25) - .5) * len * (q.kind === "K" ? .03 : .085), top, open: 0 });
    falls.push({ i, s: s1, x: x + turn, top, drop, run: end ? 130 : drop * 2 + 2, half: WIDE[q.kind][0], bell: q.last ? q.km + 1 : 0, great: q.mark === "!", end, after: null });
    s = s1; x += turn; top -= drop; i++;
  }
  falls.pop(); pools.at(-1).s1 = 1e9;
  // One side of the stair lies open to the valley. It changes only where the kind of place does.
  let side = -1; for (const p of pools) { if (p.i && p.kind !== pools[p.i - 1].kind) side = h2(p.i, 26) < .5 ? -1 : 1; p.open = p.kind === "L" ? 0 : side; if (p.mark === "|") { const long = p.km > 3 ? 116 : 82; p.cave = { s0: p.s0 + p.len * .54 - long / 2, s1: p.s0 + p.len * .54 + long / 2 }; } }
}
export const LIP = falls.at(-1).s;      // the last and highest step
const find = (() => { const cell = 40, first = []; for (let k = 0, i = 0; k * cell < LIP + cell; k++) { while (pools[i].s1 <= k * cell) i++; first.push(i); } return s => { let i = first[clamp(Math.floor(s / cell), 0, first.length - 1)]; while (s >= pools[i].s1) i++; return pools[i]; }; })();
export const poolAt = find;
const within = (list, s0, s1) => list.filter(f => f.s >= s0 && f.s < s1);
export const fallsIn = (s0, s1) => within(falls, s0, s1);

// ---- the course: every fall is met head-on, and the pools wind in between
const centre = s => { const p = find(s), t = clamp((s - Math.max(0, p.s0)) / (Math.min(p.s1, LIP + 1200) - Math.max(0, p.s0))), w = Math.sin(t * Math.PI) ** 2; return lerp(p.x0, p.x1, t * t * (3 - 2 * t)) + p.bend * w * Math.sin(t * 6.283); };
function halfWidth(s) {
  const p = find(s), [lip, foot, mid] = WIDE[p.kind], q = s - p.s0, r = p.s1 - s, before = p.i ? WIDE[pools[p.i - 1].kind][0] : lip;
  if (p.small) return lerp(before, lip, smooth(1, 8, q));
  if (p.kind === "K") return lerp(before, 7.8, smooth(1, 9, q));
  const wide = mid + (p.kind === "L" ? 7 : 2) * (noise(s / 34 + p.i * 9, 5) - .4), w = lerp(lerp(before, foot, smooth(.5, 9, q)), wide, smooth(16, p.kind === "L" ? 90 : 55, q));
  return lerp(w, lip, smooth(p.kind === "L" ? 80 : 46, 7, r));
}
// ---- the falling water. In the middle a smooth tongue carries the boat down; to both sides it falls straight.
/** From 0 at the top of the tongue to 1 at its foot: it bends over gently, runs straight, and levels out. */
const slide = t => { const a = .3, k = 1 / (2 * a * (1 - a)); return t <= 0 ? 0 : t >= 1 ? 1 : t < a ? t * t * k : t > 1 - a ? 1 - (1 - t) ** 2 * k : (t - a / 2) / (1 - a); };
function waterY(s) {
  const p = find(s);
  if (p.i && s < p.s0 + 135) { const f = falls[p.i - 1]; if (f.end) return f.top - f.drop * clamp((s - f.s + 1.5) / f.run) ** 2; if (s < f.s + f.run) return f.top - f.drop * slide((s - f.s + 1.5) / (f.run + 1.5)); }
  if (s > p.s1 - 1.5) { const f = falls[p.i]; if (f && !f.end) return f.top - f.drop * slide((s - f.s + 1.5) / (f.run + 1.5)); }
  return p.top;
}
const cliffY = s => { const p = find(s), f = p.i ? falls[p.i - 1] : null; return f && s < f.s + 1.2 ? p.top + f.drop * smooth(1.2, .1, s - f.s) : p.top; };
const sheetY = (x, s) => { const u = Math.abs(x - centre(s)); return lerp(cliffY(s), waterY(s), smooth(TONGUE + 1, TONGUE - .2, u)); };

// Smaller falls that come in from the side: many in the gorge, some down the terraces and the garden walls.
const EVERY = { T: 74, G: 58, C: 30, K: 0, L: 0 };
const sides = pools.flatMap(p => { const out = [], step = EVERY[p.kind]; if (step && !p.small && p.i < falls.length) for (let s = p.s0 + 30, k = 0; s < p.s1 - 16; s += step * (.75 + .5 * h2(p.i, k + 40)), k++) { const side = p.kind === "C" ? (k + p.i) % 2 ? 1 : -1 : -p.open; if (s > 40 && !(p.cave && s > p.cave.s0 - 16 && s < p.cave.s1 + 16)) out.push({ id: p.i * 100 + k, s, side, kind: p.kind, wide: { T: 3.2, G: 2, C: 4 }[p.kind] * lerp(.7, 1.4, h2(p.i, k + 41)) }); } return out; });
export const sidesIn = (s0, s1) => within(sides, s0, s1);

// ---- islands in the wide pools. They are part of the shore, so water, foam and trees treat them like any other.
const isles = pools.filter(p => p.kind === "L").flatMap(p => { const out = []; for (let s = p.s0 + 130, k = 0; s < p.s1 - 90; s += 88 + 30 * h2(p.i, k), k++) { const side = (k + p.i) % 2 ? 1 : -1; out.push({ s, side, r: lerp(3.6, 6.4, h2(p.i * 7, k + 3)), id: p.i * 10 + k }); } return out; });
for (const o of isles) o.x = centre(o.s) + o.side * (o.r + 8.2 + 2.5 * h2(o.id, 5));
export const islesIn = (s0, s1) => within(isles, s0, s1);
const slope = (f, s) => f(s + .5) - f(s - .5);
function bank(x, s) {
  const c = centre(s), g = slope(centre, s), h = halfWidth(s), k = slope(halfWidth, s), a = g - k, b = g + k;
  let d = Math.max((c - h - x) / Math.sqrt(1 + a * a), (x - c - h) / Math.sqrt(1 + b * b));
  if (d < 0 && find(s).kind === "L") for (const o of isles) if (Math.abs(o.s - s) < 14) d = Math.max(d, o.r * (1 + .22 * (noise(Math.atan2(x - o.x, s - o.s) * 1.3 + 9, o.id) - .5)) - Math.hypot(x - o.x, s - o.s));
  return d;
}

// ---- the ground
const steps = (q, sharp = .72) => { const n = Math.floor(q); return n + smooth(sharp, 1, q - n); };
/** The height of the shore beside the water: it steps down where the water does, and the cliff bends round the pool below. */
function shoreY(x, s, d) {
  const p = find(s), f = p.i ? falls[p.i - 1] : null;
  if (!f || f.end) return f ? f.top - f.drop * smooth(0, 40, s - f.s - 6) : p.top;
  const q = s - f.s, round = p.small ? Math.min(6, d) : p.kind === "K" ? Math.min(3, d * .3) : Math.min(15, d * 1.05) + 26 * noise(x * .03, s * .03 + 3) * smooth(9, 45, d);
  return p.top + f.drop * (1 - smooth(0, 1.1 + d * .10, q - round));
}
const gorge = (x, s, d) => { const n= noise(s * .045 + (x < centre(s) ? 20 : 60), 4), gap = smooth(.18, .34, n); return gap * smooth(.9, 2.9, d) * (6 + 5 * noise(s * .1, x * .05)) + (.35 + .65 * gap) * (smooth(5, 8.5, d) * (8 + 5 * noise(s * .06 + 9, 2)) + smooth(13, 19, d) * 8 * noise(s * .05, 7)) + smooth(20, 120, d) * 26 * fbm(x * .02, s * .02); };
/** How high the land rises (or falls away) at distance d from the water, for one kind of place. */
const RISE = {
  T: (x, s, d, side, p) => { const q = (d - 4.5) / 8.5 + 1.2 * noise(x * .05, s * .05) - .3; return side === p.open ? -Math.min(74, Math.max(0, steps(q)) * 5.4) : Math.max(0, steps(q)) * lerp(2.6, 3.6, noise(x * .012, s * .012)) + smooth(60, 160, d) * 14; },
  G: (x, s, d, side, p) => { const q = (d - 3.6) / 10 + .55; return side === p.open ? -Math.min(74, Math.max(0, steps(q, .9)) * 7) : Math.max(0, steps(q, .9)) * 4.6 + .8 * noise(x * .2, s * .2); },
  C: (x, s, d, side, p) => { if (p.cave && side === p.open) { const o = smooth(p.cave.s0 - 18, p.cave.s0 + 2, s) * smooth(p.cave.s1 + 18, p.cave.s1 - 2, s); if (o > 0) return lerp(gorge(x, s, d), -Math.max(0, d - 5) * .7, o); } return gorge(x, s, d); },
  K: (x, s, d, side, p) => (side === p.open ? smooth(5.5, 8, d) * -3.4 - Math.max(0, steps((d - 12) / 14)) * 4 : smooth(7, 26, d) * 7 + smooth(20, 110, d) * 30 * fbm(x * .02 + 3, s * .02)) + .6,
  L: (x, s, d) => smooth(4, 40, d) * 7 * noise(x * .035 + 8, s * .035) + smooth(24, 130, d) * 34 * fbm(x * .016 + 11, s * .016),
};
function land(x, s, d = bank(x, s)) {
  if (d < 0) return sheetY(x, s + .9) - .75 * smooth(0, 1.6, -d) - .4 * smooth(2, 7, -d);
  const p = find(s), side = x < centre(s) ? -1 : 1, q = s - p.s0, isle = p.kind === "L" && Math.abs(x - centre(s)) < halfWidth(s) - .5;
  let h = shoreY(x, s, isle ? 0 : d) + .36 * (1 - Math.exp(-d / .35)) + .02 * Math.min(d, 30);
  if (isle) return h + .9 * smooth(.6, 4, d) + .5 * noise(x * .5, s * .5) * smooth(1, 3, d);
  let hill = RISE[p.kind](x, s, d, side, p);
  if (p.i && q < 30) hill = lerp(RISE[pools[p.i - 1].kind](x, s, d, side, pools[p.i - 1]), hill, smooth(2, 30, q));
  h += hill + smooth(1.5, 9, d) * (noise(x * .11 + 4, s * .11) - .3) * (p.kind === "K" || p.kind === "G" ? .35 : .9);
  return h;
}
function paint({ x, s, d, y, steep }) {
  if (s > LIP && y < falls.at(-1).top - 60) return null;      // below the last step there is only the night
  const p = find(s), k = p.kind, n1 = noise(x * .15 + 3, s * .15), n2 = noise(x * .05 + 8, s * .05);
  if (d < -.5) return mix3(pick(PAL.chalk), PAL.pool, clamp(.25 - d * .12, 0, .8));
  const stone = k === "C" ? mix3(pick(PAL.ochre), pick(PAL.chalk), .25 + .5 * n2) : k === "K" ? pick(PAL.stone) : pick(PAL.chalk);
  if (steep > (k === "G" ? .3 : .26)) return steep > .7 && R() < .16 ? mix3(stone, pick(PAL.ochre), .7) : stone;
  let green = mix3(pick(PAL.grass), PAL.grass[Math.floor(clamp(n1 * 1.5 - .2, 0, .99) * 4)], .6);
  if (k === "T") return d < 2.2 + 3 * n1 ? mix3(pick(PAL.chalk), PAL.sand, .3 * R()) : mix3(pick(PAL.chalk), mix3(green, PAL.sage[Math.floor(R() * 2)], .4), smooth(.3, .52, n2 + .3 * n1));
  if (k === "C") return d < 1 ? mix3(stone, PAL.sand, .5) : mix3(green, PAL.fern[Math.floor(R() * 3)], .5);
  if (k === "K") return d < 5 && n1 > .3 ? mix3(pick(PAL.stone), PAL.sand, .5) : mix3(green, PAL.sage[Math.floor(R() * 2)], .3);
  if (d < .8) return mix3(PAL.sand, pick(PAL.chalk), .5);
  return k === "G" ? mix3(green, PAL.fern[Math.floor(R() * 3)], .35) : mix3(green, PAL.straw, .45 * smooth(.4, .7, n2));
}

// ---- what stands there
const beside = (s, side, d) => centre(s) + side * (halfWidth(s) + d * Math.sqrt(1 + slope(centre, s) ** 2));
/** Where someone tied up their boat, again and again, on the old tow-path. */
export const posts = spread([1190, 4150, 7620, 10130, 12640]);
export const postAt = s => { const side = -find(s).open || 1; return { side, x: beside(s, side, 1.7) }; };
const every = (s0, s1, step, key, visit) => { for (let k = Math.ceil((s0 - step) / step); k * step < s1 + step; k++) { const s = (k + .8 * (h2(k, key) - .5)) * step; if (s >= s0 && s < s1) visit(s, k); } };

/** Trees: which one, and how close together, depends on the place. The same for whichever stretch asks. */
function trees(s0, s1) {
  const out = [], cell = 4.6, n = 32;
  for (let j = Math.floor(s0 / cell); j <= s1 / cell; j++) for (let i = -n; i <= n; i++) {
    const r = k => h2(i * 3.1 + k * 17, j * 1.7 + k), s = (j + r(1) * .9) * cell, c = centre(s), x = c + (i + r(2) * .9) * cell;
    if (s < s0 || s >= s1 || s > LIP - 1 || Math.abs(x - c) < 9) continue;
    const d = bank(x, s), p = find(s), side = x < c ? -1 : 1, open = side === p.open, k = p.kind, wood = fbm(x * .03 + 5, s * .03 + 2); if (d < 2.2 || d > 135) continue;
    const isle = k === "L" && Math.abs(x - c) < halfWidth(s) - 1, room = p.s1 - s < 9 && d < 9 ? 0 : s - p.s0 < 20 && d < 17 ? 0 : 1;
    const dense = isle ? .5 : { T: .05 + .42 * smooth(.5, .68, wood) + .06 * smooth(40, 100, d), G: d < 5.5 ? .05 : .16 + .34 * smooth(.42, .62, wood), C: d < 6 ? 0 : .2 + .45 * smooth(.38, .6, wood), K: d < 6 ? 0 : .10 + .5 * smooth(.42, .62, wood), L: d < 3 ? 0 : .06 + .55 * smooth(.48, .62, wood) }[k] * (open ? .55 : 1) * room;
    if (r(3) < dense) out.push({ x, s, d, k, isle, kind: r(5), size: r(4), far: d > 30, seed: i * 131 + j * 7919 });
  }
  return out;
}
function plant(B, t, p) {
  const { k, kind, far } = t, h = lerp(.8, 1.2, t.size) * (1 + .25 * smooth(20, 80, t.d)); seed(t.seed);
  if (t.isle || k === "L") return kind < (t.isle ? .7 : .5) ? S.umbrella(B, p, 9.5 * h, far) : kind < .72 ? S.cypress(B, p, 8 * h, far) : kind < .9 ? S.olive(B, p, 4.4 * h, far) : M.round(B, p, 5.5 * h, { pal: PAL.blush, det: far ? 0 : 1 });
  if (k === "T") return kind < .58 ? S.cypress(B, p, 7.5 * h, far) : kind < .82 ? S.olive(B, p, 4.2 * h, far) : kind < .93 ? S.umbrella(B, p, 8 * h, far) : S.cushion(B, add3(p, .3), 1.2 * h, PAL.magenta);
  if (k === "G") return kind < .34 ? S.orange(B, p, 4.6 * h, far) : kind < .52 ? S.cypress(B, p, 9 * h, far) : kind < .72 ? M.round(B, p, 5.4 * h, { pal: kind < .62 ? PAL.lilac : PAL.blush, det: far ? 0 : 1 }) : M.round(B, p, 6 * h, { pal: PAL.fern, det: far ? 0 : 1 });
  if (k === "C") return kind < .45 ? S.umbrella(B, p, 7.5 * h, far) : kind < .8 ? M.round(B, p, 5.2 * h, { pal: PAL.fern, det: far ? 0 : 1 }) : S.cypress(B, p, 7 * h, far);
  return kind < .4 ? S.olive(B, p, 4.8 * h, far) : kind < .72 ? S.cypress(B, p, 8.5 * h, far) : M.round(B, p, 5.6 * h, { pal: PAL.pine, det: far ? 0 : 1 });
}
const add3 = (p, y) => [p[0], p[1] + y, p[2]];

/** Small things along the water: stones, tufts, flowers, reeds, whatever belongs to the place. */
function shore(t) {
  const { B, s0, len, put } = t;
  for (let i = 0; i < 74; i++) {
    const s = s0 + R() * len, side = R() < .5 ? -1 : 1, p = find(s), k = p.kind, q = R(), d = k === "C" && q > .5 && q < .72 ? rr(.1, .9) : rr(.15, 4.4) * (k === "K" ? 1.6 : 1), x = beside(s, side, k === "K" ? d + 1.4 : d); if (p.s1 - s < 2 || s - p.s0 < 4) continue;
    const at = put(x, s, .04);
    if (k === "T") q < .30 ? M.rock(B, at, rr(.16, .5), { pal: PAL.chalk }) : q < .42 ? S.agave(B, at, rr(.6, 1.1)) : q < .5 ? S.cushion(B, at, rr(.35, .7), R() < .5 ? PAL.magenta : PAL.blush) : M.grass(B, at, rr(.4, .8), 5, PAL.straw);
    else if (k === "G") q < .2 ? S.fern(B, at, rr(.6, 1.1)) : q < .42 ? M.bush(B, at, rr(.4, .8), PAL.fern) : q < .62 ? S.cushion(B, at, rr(.4, .8), pick([PAL.magenta, PAL.lilac, PAL.blush])) : M.grass(B, at, rr(.5, .9), 6);
    else if (k === "C") q < .5 ? S.fern(B, at, rr(.6, 1.3)) : q < .72 ? M.rock(B, at, rr(.25, .8), { pal: PAL.ochre, moss: true }) : M.grass(B, at, rr(.5, .9), 6, PAL.fern[2]);
    else if (k === "K") q < .16 ? M.rock(B, at, rr(.18, .5), { pal: PAL.stone, moss: R() < .5 }) : q < .3 ? S.fern(B, at, rr(.5, .8)) : q < .38 ? S.cushion(B, at, rr(.4, .7), PAL.lilac) : M.grass(B, at, rr(.5, 1), 6);
    else q < .16 ? M.rock(B, at, rr(.2, .6), { pal: PAL.chalk, moss: R() < .4 }) : q < .28 ? M.bush(B, at, rr(.4, .8), PAL.fern) : M.grass(B, at, rr(.5, 1), 6);
  }
  every(s0, s0 + len, 9, 51, (s, i) => {      // beds of flowers, a little further up
    const p = find(s), side = h2(i, 52) < .5 ? -1 : 1, d = 3 + 9 * h2(i, 53); if (p.kind === "C" || p.kind === "K" && d < 6 || p.s1 - s < 5 || s - p.s0 < 17) return;
    const x = beside(s, side, d), pal = { T: [PAL.white, PAL.straw], G: PAL.lilac, K: PAL.blush, L: [PAL.white, ...PAL.blush] }[p.kind]; S.flowers(B, [x, 0, s], 2.6, pal, 15, (u, v) => (bank(u, v) > 1 ? put(u, v, 0) : null));
  });
  every(s0, s0 + len, 7, 54, (s, i) => {      // reeds and lilies keep to quiet bays
    const p = find(s), side = h2(i, 55) < .5 ? -1 : 1, c = centre(s) + side * halfWidth(s); if ((p.kind !== "L" && p.kind !== "G") || p.mark === "~" && h2(i, 56) < .5 || p.s1 - s < 30 || s - p.s0 < 30) return;
    if (p.kind === "L") for (let k = 0; k < 4; k++) M.cattail(B, [c + side * rr(-.4, .7), p.top - .12, -(s - s0) + rr(-1.4, 1.4)], rr(.95, 1.5));
    if (h2(i, 57) < .75) for (let k = 0; k < 6; k++) { const x = c - side * rr(1.2, 3.4), v = s + rr(-2.2, 2.2); if (bank(x, v) < -.8) M.lily(B, [x, p.top + .09, -(v - s0)], rr(.26, .45), R() < .45); }
  });
}

/** The things each kind of place is made of. Every one belongs to the stretch its middle lies in. */
const PLACES = {
  // bowls of limestone, stepping down the hill to the river and shining like a handful of coins
  T({ B, s0, put }, p, a, b) {
    every(a, b, 24, 61, (s, i) => {
      if (s - p.s0 < 26 || p.s1 - s < 14 || p.small) return;
      const flight = (side, first, n) => { let d = first, v = s; for (let k = 0; k < n; k++) { const r = lerp(1.5, 3.4, h2(i * 9 + k + side * 40, 63)), x = beside(v, side, d + r * .8), y = Math.max(land(x, v), land(beside(v, side, d + r * 1.4), v) - .5); S.basin(B, [x, y + .32, -(v - s0)], r, 1.1, side > 0 ? Math.PI : 0); if (h2(i + k, 65) < .5) S.basin(B, [beside(v + r * 1.9, side, d + r * 1.1), y + .12, -(v + r * 1.9 - s0)], r * .7, .9, side > 0 ? Math.PI : 0); d += r * 1.55; v += (h2(i * 5 + k, 64) - .5) * 5; } };
      flight(-p.open, 2.6, 4 + Math.floor(h2(i, 62) * 4)); if (h2(i, 66) < .75) flight(p.open, 1.6, 2);
    });
    const m = p.s0 + p.len * .4; if (!p.small && p.i % 2 === 0 && m >= a && m < b) { const side = p.i % 4 ? p.open : -p.open, d = side === p.open ? 3.6 : 12; S.colonnade(B, Array.from({ length: 6 }, (_, k) => put(beside(m + k * 3.6 - 9, side, d), m + k * 3.6 - 9, .1)), 5.6, p.i); }
  },
  // walled terraces: everything that can hang, hangs; and white bridges to row under
  G({ B, s0, put }, p, a, b) {
    const wall = -p.open; for (let s = Math.ceil(a / 2.6) * 2.6; s < b; s += 2.6) {
      if (s - p.s0 < 26 || p.s1 - s < 5 || p.small) continue;
      for (const [d, k] of [[7.9, 0], [17.9, 1]]) if (h2(Math.round(s), 71 + k) < .74) { const q = v => { const x = beside(v, wall, d); return [x, land(beside(v, wall, d + 1.3), v) + .25, -(v - s0)]; }; S.hanging(B, q(s), q(s + 2.6), 4.4, [PAL.magenta, PAL.lilac, null, PAL.blush][Math.floor(noise(s * .03, 5 + k) * 4)], 1.2); if (h2(Math.round(s), 73 + k) < .3) S.cushion(B, q(s + 1), rr(.7, 1.2), pick([PAL.magenta, PAL.lilac]), [-wall * .6, 0]); }
      const f = p.open, g = v => { const x = beside(v, f, 1.5); return [x, land(x, v) + .05, -(v - s0)]; }; S.balustrade(B, g(s), g(s + 2.6)); if (Math.round(s / 2.6) % 4 === 0) { const u = beside(s, f, 1.5); S.urn(B, add3(put(u, s, 0), .8), 1, pick([PAL.magenta, PAL.blush, PAL.lilac])); }
    }
    const m = p.s0 + p.len * .56; if (p.i % 2 === 0 && !p.small && p.mark !== "%" && m >= a && m < b) { const x0 = beside(m, -1, 2.6), x1 = beside(m, 1, 2.6); S.garland(B, x0, x1, land(x0, m), land(x1, m), -(m - s0), p.i % 4 ? PAL.lilac : PAL.magenta); }
  },
  C({ B, s0, put }, p, a, b) {
    if (p.cave) { const { s0: c0, s1: c1 } = p.cave, L = 5, cut = s => ({ c: centre(s), half: halfWidth(s), wall: -p.open, y: p.top, z: -(s - s0), k: smooth(c0 - 2, c0 + 8, s) * smooth(c1 + 2, c1 - 8, s) }); for (let s = c0; s < c1; s += L) if (s >= a && s < b) S.overhang(B, cut(s), cut(Math.min(c1, s + L)), s === c0 ? 1 : 0, s + L >= c1 ? 1 : 0); }
    const m = p.s0 + p.len * .6; if (!p.cave && !p.small && p.i % 3 !== 1 && m >= a && m < b) { const x0 = beside(m, -1, 4.5), x1 = beside(m, 1, 4.5); S.rockArch(B, [x0, land(x0, m) - 1, 0], [x1, land(x1, m) - 1, 0], p.top + 15 + 4 * h2(p.i, 81), -(m - s0)); }
    every(a, b, 6, 82, (s, i) => { const side = h2(i, 83) < .5 ? -1 : 1; if (p.cave && s > p.cave.s0 - 6 && s < p.cave.s1 + 6) return; const x = beside(s, side, 6.2), y = land(beside(s, side, 7), s), q = v => [beside(v, side, 2.6 + 1.2 * h2(i, 84)), Math.min(y, land(beside(v, side, 3.6), v)) + .2, -(v - s0)]; if (s - p.s0 > 12 && p.s1 - s > 6) S.hanging(B, q(s - 1.6), q(s + 1.6), rr(2, 5), h2(i, 85) < .2 ? PAL.lilac : null, 1); });
    every(a, b, 40, 86, (s, i) => { if (s - p.s0 > 30 && p.s1 - s > 30 && !p.cave) S.boulders(B, put(beside(s, h2(i, 87) < .5 ? -1 : 1, .4), s, .1), 1.2); });
  },
  // cut stone, posts worn by ropes, gates that nobody has shut for a hundred years
  K({ B, s0, put }, p, a, b) {
    const way = -p.open, step = 2.4; for (let s = Math.ceil(a / step) * step; s < b; s += step) for (const side of [-1, 1]) {
      const lost = noise(s * .11, side * 7 + 20) > .74; if (s - p.s0 < 1 || p.s1 - s < step + .5) continue; const e = v => [centre(v) + side * (halfWidth(v) - .12), 0, -(v - s0)]; S.quay(B, e(s), e(s + step - .06), p.top - 1.6, p.top + (lost ? .35 : 1.15) + .12 * h2(Math.round(s), side), [side, 0], 1.7);
    }
    every(a, b, 26, 91, s => { if (s - p.s0 > 8 && p.s1 - s > 8 && !posts(s - 14, s + 14).length) S.post(B, put(beside(s, way, 1.5), s, 0), 2); });
    for (const o of posts(a, b)) { const q = postAt(o.s); S.post(B, put(q.x, o.s, 0), 5, true); if (o.i === 3) S.oldBoat(B, put(beside(o.s + 11, q.side, 4.4), o.s + 11, .05), -.25 * q.side); }
    const g = p.s1 - 7; if (g >= a && g < b) for (const side of [-1, 1]) S.oldGate(B, [centre(g) + side * (halfWidth(g) + .1), p.top + .3, -(g - s0)], side, h2(p.i, side + 92) < .5);
    every(a, b, 8, 95, (s, i) => { const side = h2(i, 96) < .5 ? -1 : 1, d = 7 + 13 * h2(i, 97); if (s - p.s0 > 8 && p.s1 - s > 6) S.flowers(B, [beside(s, side, d), 0, s], 3.2, h2(i, 98) < .6 ? PAL.poppy : [PAL.white, PAL.straw], 14, (u, v) => (bank(u, v) > 6 ? put(u, v, 0) : null)); });
    const m = p.s0 + p.len * .5; if (m >= a && m < b) { if (p.i % 3 === 0) { const x = beside(m, p.open || 1, 5.5); S.ruin(B, put(x, m, .3), h2(p.i, 93) * 1.2 - .6 + (p.open > 0 ? Math.PI / 2 : -Math.PI / 2)); } else { const x = beside(m, way, 27); S.aqueduct(B, [x, land(x, m) - 2, -(m - s0) + 21], way > 0 ? Math.PI / 2 - .12 : Math.PI / 2 + .12, 6, 11, [2 + p.i % 3]); } }
  },
  L({ B, s0, put }, p, a, b) {
    for (const o of islesIn(a, b)) { if (o.id % 3 === 1) S.temple(B, put(o.x, o.s, -.1), Math.min(2.5, o.r * .55)); else { S.umbrella(B, put(o.x + rr(-.8, .8), o.s + rr(-.8, .8), .1), rr(7.5, 10)); if (o.r > 4.6) S.cypress(B, put(o.x + o.r * .45, o.s - 1.2, .1), rr(5, 7)); S.cushion(B, put(o.x - o.r * .4, o.s + 1, 0), .9, pick([PAL.magenta, PAL.blush])); for (let k = 0; k < 9; k++) M.grass(B, put(o.x + rr(-1, 1) * o.r * .7, o.s + rr(-1, 1) * o.r * .7, .05), rr(.5, .9), 6); for (let k = 0; k < 4; k++) M.rock(B, put(o.x + rr(-1, 1) * o.r * .8, o.s + rr(-1, 1) * o.r * .8, .1), rr(.5, 1), { pal: PAL.chalk, moss: true }); } }
    every(a, b, 44, 101, (s, i) => { const side = h2(i, 102) < .5 ? -1 : 1; if (s - p.s0 > 40 && p.s1 - s > 40) S.boulders(B, put(beside(s, side, .5), s, .1), 1.3); });
  },
};
function scenery(t) {
  const { B, s0, s1, put } = t; if (s0 > LIP) return []; seed(Math.round(s0) + 5); shore(t);
  for (const p of pools) if (p.s1 > s0 && Math.max(p.s0, -400) < s1) { seed(p.i * 77 + Math.round(s0)); PLACES[p.kind](t, p, Math.max(s0, p.s0), Math.min(s1, p.s1)); }
  for (const f of fallsIn(s0, s1)) if (!f.end) {        // beside every fall a flight of steps, and boulders at its foot
    const p = pools[f.i + 1], side = -p.open || (f.i % 2 ? 1 : -1), a = f.s + 1.2, b = f.s + f.drop * 1.35 + 1; seed(f.i * 31 + 3);
    if (!p.small && p.kind !== "K") S.steps(B, [beside(a, side, 1.4), f.top + .5, -(a - s0)], [beside(b, side, .7), p.top + .3, -(b - s0)], 1.0, Math.round(f.drop * 1.9));
    for (const e of [-1, 1]) { const x = f.x + e * (f.half + .9); M.rock(B, [x, f.top + .1, -(f.s - .2 - s0)], 1.15, { pal: p.kind === "C" ? PAL.ochre : PAL.chalk, moss: true }); if (e !== side) S.boulders(B, [f.x + e * (f.half + 2.2), p.top, -(f.s + 3 - s0)], .8); }
  }
  const taken = [...islesIn(s0 - 8, s1 + 8).filter(o => o.id % 3 === 1).map(o => ({ x: o.x, s: o.s, r: 4.4 })), ...fallsIn(s0 - 20, s1 + 20).filter(f => f.bell).map(f => ({ x: f.x, s: f.s, r: 21 }))];
  for (const p of pools) if (p.kind === "K" && p.s1 > s0 && p.s0 < s1 && p.i % 3 === 0) taken.push({ x: beside(p.s0 + p.len * .5, p.open || 1, 5.5), s: p.s0 + p.len * .5, r: 6 });
  const standing = trees(s0 - 5, s1 + 5).filter(q => !taken.some(o => Math.hypot(q.x - o.x, q.s - o.s) < o.r));
  for (const q of standing) if (q.s >= s0 && q.s < s1) plant(B, q, put(q.x, q.s, .12));
  return standing.map(q => ({ x: q.x, s: q.s, r: 4.5 }));
}

// ---- the light: one long day, from a fresh morning to high sun to gold, and at the very end the night that waits below
const DAY = [
  [0, { sky: [[1.0, .76, .56], [.76, .76, .76], [.32, .56, .78], [.07, .27, .60]], sun: [-.66, .46, .40], sunCol: [2.5, 1.80, 1.14], glow: [.9, .55, .26], amb: .74, haze: .62, lamp: .8 }],
  [3200, { sky: [[.80, .88, .86], [.52, .76, .90], [.16, .50, .84], [.03, .22, .62]], sun: [-.52, .70, .42], sunCol: [2.2, 1.88, 1.40], glow: [.5, .42, .24], amb: .74, haze: .46, lamp: .6 }],
  [5300, { sky: [[.80, .88, .86], [.52, .76, .90], [.16, .50, .84], [.03, .22, .62]], sun: [-.52, .70, .42], sunCol: [2.2, 1.88, 1.40], glow: [.5, .42, .24], amb: .74, haze: .46, lamp: .6 }],
  // thunder light: the clouds behind the hill are slate, and everything in front of them still stands in the sun
  [6100, { sky: [[.60, .70, .72], [.30, .44, .56], [.115, .205, .335], [.040, .090, .200]], sun: [-.46, .56, .50], sunCol: [2.9, 2.15, 1.25], glow: [.40, .34, .20], amb: .70, haze: .66, lamp: 1.1 }],
  [7300, { sky: [[.70, .74, .66], [.34, .46, .56], [.110, .200, .330], [.036, .082, .190]], sun: [-.20, .58, .52], sunCol: [3.0, 2.15, 1.20], glow: [.60, .45, .22], amb: .70, haze: .62, lamp: 1.1 }],
  [8300, { sky: [[.84, .90, .86], [.48, .76, .90], [.12, .47, .82], [.02, .18, .58]], sun: [.34, .78, .46], sunCol: [2.25, 1.94, 1.42], glow: [.45, .4, .25], amb: .72, haze: .44, lamp: .6 }],
  [11000, { sky: [[1.0, .74, .44], [.84, .76, .62], [.34, .58, .74], [.06, .27, .56]], sun: [.70, .48, .38], sunCol: [2.7, 1.86, 1.02], glow: [.95, .55, .22], amb: .72, haze: .60, lamp: .8 }],
  [13800, { sky: [[1.02, .54, .28], [.94, .58, .40], [.46, .46, .58], [.10, .20, .46]], sun: [.82, .30, .30], sunCol: [3.0, 1.58, .74], glow: [1.0, .42, .16], amb: .76, haze: .80, lamp: 1.3 }],
  [14700, { sky: [[.90, .36, .32], [.68, .32, .44], [.26, .22, .48], [.06, .08, .30]], sun: [.86, .18, .26], sunCol: [2.6, 1.05, .64], glow: [.9, .30, .20], amb: .84, haze: .95, lamp: 2.2, stars: .1 }],
];
// Each kind of place has its own air, so that one stretch differs from the next also in its light: cool shade in the gorge, warm haze in the gardens,
// gold dust over the old locks, and the clearest sky over the wide pools. Factors for the light of the day.
const AIR = {
  T: { sun: [1, 1, 1], low: [1, 1, 1], high: [1, 1, 1], amb: 1, haze: 1 },
  G: { sun: [1.05, .97, .90], low: [1.06, .94, .98], high: [1.0, .94, 1.02], amb: 1.04, haze: 1.12 },
  C: { sun: [1.04, 1, .90], low: [.80, .98, 1.10], high: [.72, .92, 1.0], amb: .74, haze: 1.35 },
  K: { sun: [1.10, .98, .80], low: [1.08, .98, .80], high: [1.0, .98, .92], amb: .92, haze: 1.2 },
  L: { sun: [1, 1, 1.02], low: [.96, 1.0, 1.04], high: [.74, .90, 1.02], amb: .96, haze: .8 },
};
function airAt(s) {
  const p = find(Math.max(0, s)), n = pools[p.i + 1], t = n ? smooth(p.s1 - 44, p.s1 + 6, s) : 0, b = p.i ? pools[p.i - 1] : p, u = smooth(p.s0 - 44, p.s0 + 6, s), A = AIR[b.kind], B = AIR[p.kind], D = AIR[(n ?? p).kind], mix = (a, b, k) => (Array.isArray(a) ? mix3(a, b, k) : lerp(a, b, k)), o = {};
  for (const k in B) o[k] = mix(mix(A[k], B[k], u), D[k], t); return o;
}
function light(s) {
  const m = s / UNITS_PER_METRE; let i = 0; while (i < DAY.length - 2 && m >= DAY[i + 1][0]) i++;
  const [m0, a] = DAY[i], [m1, b] = DAY[i + 1], t = smooth(m0, m1, m), o = {};
  for (const k in b) o[k] = k === "sky" ? b.sky.map((c, j) => mix3(a.sky[j], c, t)) : Array.isArray(b[k]) ? mix3(a[k], b[k], t) : lerp(a[k] ?? 0, b[k], t);
  const q = airAt(s), by = (c, f) => c.map((v, i) => v * f[i]); o.sunCol = by(o.sunCol, q.sun); o.sky = o.sky.map((c, i) => by(c, i < 2 ? q.low : q.high)); o.amb *= q.amb; o.haze *= q.haze;
  return o;
}

// ---- what this place asks for: strong pulls over the great edges, and in between a rest, an even hand, a slow slide
const SAYS = { 0: "She doesn't like heights. Go first. She will come.", 1: "Pull as if you wanted that bell to hear it.", 2: "She is holding on to you now.", 4: "Two edges, close together. Take them in one breath." };
const asks = [
  ...falls.filter(f => f.great && !f.end).map((f, k) => { const n = f.i === 0 ? 3 : f.bell % 5 === 0 ? 5 : 4; return { s: Math.round(f.s - n * 21 - 34), kind: "leap", fall: f.i, type: "strong", n, call: `${n} strong pulls`, done: ["Hold on", "Down you go", "Over you go"][k % 3], say: SAYS[k] }; }),
  ...pools.filter(p => p.mark === "~").map((p, k) => ({ s: Math.round(p.s0 + 230), kind: "mirror", pool: p.i, type: "rest", n: 6, call: k ? "Let it run" : "Stop. Let it run", done: "There she is", seconds: 26 })),
  ...pools.filter(p => p.cave && p.km > 3).map((p, k) => ({ s: Math.round(p.cave.s0 - 36), kind: "curtain", pool: p.i, type: "even", n: 6, call: "6 even strokes", done: "Daylight", say: k ? "You know how this one goes." : "Dark back here. See if the water will open." })),
  ...pools.filter(p => p.mark === "%").map(p => ({ s: Math.round(p.s0 + 60), kind: "lotus", pool: p.i, type: "soft", n: 5, call: "5 long glides", done: "All of them", say: "They open for people who are not in a hurry." })),
  { s: LIP - 240, kind: "night", fall: falls.length - 1, type: "strong", n: 10, call: "10 strong pulls", done: "Hold on to her", say: "The highest step. Don't look down." },
].sort((a, b) => a.s - b.s);

/** Near the great edges, the caves and the still pools nothing else should ask for attention. */
const kept = s => falls.some(f => f.great && s > f.s - 60 && s < f.s + 40) || pools.some(p => p.cave && s > p.cave.s0 - 20 && s < p.cave.s1 + 20) || asks.some(a => a.kind === "mirror" && s > a.s - 20 && s < a.s + 60);

const stair = defineWorld({
  id: "stair", name: "The Water Stair", metres: 15000, travel: "water", surface: "water",
  centre, halfWidth, bank, waterY, land, paint, scenery, light, sheetY, kept,
  // between the old gates, at the lower end of every lock, the viewer keeps to the middle
  lane: s => { const p = find(s), room = Math.max(2, halfWidth(s) - 1.7), k = p.kind === "K" ? smooth(62, 34, p.s1 - s) : 0, was = p.i && pools[p.i - 1].kind === "K" ? smooth(24, 4, s - p.s0) : 0; return lerp(room, Math.min(room, 3.7), Math.max(k, was)); },
  obstacles: (s0, s1) => islesIn(s0, s1).map(o => ({ s: o.s, x: o.x, side: o.side, kind: "isle", clear: o.r + 4.6, id: o.id })),
  water: [[.62, .90, .78], [.13, .64, .62], [.02, .36, .48]], rise: -.06, horizon: false, view: { high: 4.3, fov: 45 },
  marks: ["First", "Rope", "Salmon", "Goat", "Lock", "Echo", "Fern", "Noon", "Mirror", "Swift", "Wheel", "Orange", "Thunder", "Gold", "Last"], markWord: "Bell",
  challenges: (s0, s1) => asks.filter(c => c.s >= s0 && c.s < s1),
  before: [
    [0, "Over the weir. Below you the water goes down and down, and all of it shines."],
    [1000, "She hides behind you before every edge. Then she goes over it with you."],
    [2300, "Someone used to haul something up this stair. The posts still show where the rope ran."],
    [5000, "The bells are ringing again. From every pool you can already see the next one."],
    [8500, "The sun is high. She has stopped hiding behind you, except at the very edge."],
    [12300, "She goes over the edges beside you now. Once she even went first."],
    [14000, "One step is left, the highest. You cannot see what is under it."],
  ],
  beats: [
    { at: 40, say: "You can still turn round here. After that edge you can't." }, { at: 176, say: "Well. That is decided, then." }, { at: 262, say: "When she is afraid she comes close. Let her." }, { at: 560, say: "Somebody planted all this. It managed without them." },
    { at: 1148, say: "Look at that post, on the bank." }, { at: 1172, say: "Rope did that. Something heavy, going up, over and over." }, { at: 1720, say: "Let the boat run a little. That is what pools are for." },
    // what is said about a still pool comes before the call, so it does not ask anybody to stop
    { at: 2093, say: "Still water. She has never seen herself." }, { at: 2162, say: "In the water she was whole." }, { at: 2548, say: "Go behind it. Everyone wants to, once." }, { at: 3036, say: "The salmon go up. Only the salmon." }, { at: 4345, say: "The goats have seen worse." },
    { at: 7588, say: "Another post. Whoever it was came every year." }, { at: 8093, say: "She wants to look again." }, { at: 8330, say: "Hear that? She hums when she forgets to be afraid." },
    { at: 10098, say: "Someone left a boat here, and went on by foot." }, { at: 12045, say: "She looked over first, that time." }, { at: 12608, say: "The last post. The marks are deepest here." },
    { at: 13093, say: "Once more, before it gets dark." }, { at: 14360, say: "You could have stayed at home. I am glad you didn't." },
  ],
  after: { crossing: "dark", say: "Now I can't see either of you." },
});
// ---- crystals. Over every great edge they hang in the air, along the way of a good leap.
/** How high above the water the boat is at s, for a leap of this power (0 to 1) over fall f, and how steeply it goes. */
export function leapOver(f, power, s) {
  const far = lerp(f.run * .92, f.run + 9, power), up = lerp(.10, .46, power), bend = (up * far + f.drop) / far ** 2, q = s - f.s + 1.8;
  return { q, far, lift: Math.max(0, f.top + up * q - bend * q * q - waterY(s)), slope: up - 2 * bend * q };
}
const plain = stair.treasure, ARC = 8;
stair.treasure = (s0, s1) => {
  const great = falls.filter(f => f.great && !f.end && f.s > s0 - 60 && f.s < s1 + 60), over = s => great.some(f => s > f.s - 12 && s < f.s + f.run + 14), out = plain(s0, s1).filter(t => !over(t.s));
  for (const f of great) for (let k = 0; k < ARC; k++) { const s = f.s + (k + .5) / ARC * (f.run + 6); if (s >= s0 && s < s1) out.push({ id: 1e6 + f.i * 10 + k, s, off: 0, up: leapOver(f, 1, s).lift + .3, big: false, kind: 0 }); }
  return out.sort((a, b) => a.s - b.s || a.id - b.id);
};
export default stair;
