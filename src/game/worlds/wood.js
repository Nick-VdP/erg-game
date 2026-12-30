// World 3. The Drowned Wood: a flooded forest at night. She is the only light, and an even rhythm is what makes her shine.
import { R, clamp, h2, hex, lerp, mix3, noise, pick, rr, smooth } from "../maths.js";
import { MARK_EVERY, UNITS_PER_METRE as U, defineWorld, spread } from "../course.js";
import * as W from "./wood-models.js";
const { C } = W;

// ---- places, in rowed metres where nothing else is said
export const LENGTH = 15000 * U, WAKE = 30, HOLLOW = 7024 * U, HOLLOW_HALF = 46;       // where she wakes; the middle of the moths' tree and half its length (world units)
const at = m => m * U;
export const LOGS = [345, 3880, 11840].map(at), CHURCH = [2400, 8180, 13060].map(at), LIFT = 5385 * U, VINES = 8690 * U, GATE = 10500 * U;
/** Seen once, and nowhere else. */
const SIGHTS = [{ s: 1835 * U, kind: "boat" }, { s: 2815 * U, kind: "bridge", wide: 38 }, { s: 6470 * U, kind: "stairs", side: -1, r: 7.2 }, { s: GATE, kind: "gate" }];
const stairsAt = q => centre(q.s) + q.side * (q.r + 9.5);
/** Where the big one stands or walks, in world units: it needs room between the trees. [from, to, from x, to x], x counted from the middle of the channel. */
export const CROSSES = 1645 * U, WATCHES = 4572 * U, DRINKS = 5972 * U, WALKS = 10236 * U, PARTS = 14520 * U;
const LANES = [[CROSSES - 5, CROSSES + 5, -90, 90], [CROSSES - 165, CROSSES, -30, 30], [WATCHES - 75, WATCHES + 12, -30, -6], [LIFT - 100, LIFT + 14, -20, 46], [HOLLOW - 185, HOLLOW - 40, -42, 42], [DRINKS - 12, DRINKS + 12, 6, 60], [WALKS - 40, GATE + 90, 8, 60], [PARTS - 130, PARTS + 14, -40, -8], [6470 * U - 110, 6470 * U - 10, -32, -6]];
/** She is tired here: for a while the wood has to light the way. How dark, 0 to 1. */
export const tired = s => smooth(9790 * U, 9880 * U, s) * smooth(10440 * U, 10330 * U, s);

// ---- what kind of wood it is, and in which light. [from metre, kind, light]
const STRETCHES = [
  [0, "hall", "blind"], [480, "hall", "teal"], [930, "roots", "moss"], [1520, "hall", "violet"], [2100, "village", "dusk"], [2720, "birch", "silver"], [3160, "glade", "star"], [3740, "roots", "ember"], [4140, "caps", "dream"], [4760, "hall", "teal"],
  [5620, "lake", "ink"], [6180, "hall", "violet"], [7130, "glade", "bloom"], [7700, "village", "dusk"], [8380, "roots", "moss"], [9060, "caps", "sea"], [9640, "lake", "ink"], [10560, "birch", "silver"], [11060, "hall", "violet"],
  [11640, "roots", "ember"], [12120, "lotus", "rosy"], [12760, "village", "violet"], [13320, "caps", "dream"], [13860, "birch", "ember"], [14360, "shore", "amber"],
].map(([m, kind, light]) => ({ s: m * U, kind, light }));
const stretch = s => { let i = 0; while (i + 1 < STRETCHES.length && s >= STRETCHES[i + 1].s) i++; return i; };
export const kindAt = s => STRETCHES[stretch(s)].kind;

// The mist is the brightest thing in the wood, so whatever stands in it is seen as a shape. sky: from the water up.
const base = { sun: [-.62, .42, -.66], glow: [.02, .05, .05], amb: .95, haze: 3.0, lamp: 1.35, stars: 0 };
const LIGHTS = {
  blind: { ...base, sky: [[.060, .150, .185], [.040, .100, .150], [.022, .052, .100], [.010, .022, .058]], sunCol: [.10, .20, .26], haze: 4.2 },
  teal: { ...base, sky: [[.130, .385, .375], [.075, .250, .285], [.034, .115, .175], [.014, .042, .090]], sunCol: [.24, .52, .55] },
  moss: { ...base, sky: [[.190, .360, .150], [.095, .230, .135], [.036, .108, .100], [.012, .038, .056]], sunCol: [.46, .56, .20], sun: [.66, .40, -.62] },
  silver: { ...base, sky: [[.300, .420, .480], [.170, .260, .360], [.062, .105, .195], [.018, .036, .092]], sunCol: [.52, .66, .74], haze: 2.7, sun: [-.70, .46, -.55] },
  violet: { ...base, sky: [[.330, .235, .500], [.195, .150, .390], [.078, .070, .215], [.024, .024, .096]], sunCol: [.52, .36, .74], sun: [.60, .40, -.66] },
  dusk: { ...base, sky: [[.160, .270, .500], [.100, .175, .380], [.045, .080, .215], [.015, .028, .096]], sunCol: [.30, .42, .74] },
  star: { ...base, sky: [[.105, .260, .390], [.050, .140, .280], [.018, .056, .160], [.006, .016, .072]], sunCol: [.26, .42, .60], haze: 1.7, stars: 1 },
  bloom: { ...base, sky: [[.230, .260, .470], [.120, .145, .340], [.040, .056, .185], [.010, .018, .080]], sunCol: [.46, .44, .72], haze: 1.8, stars: 1, sun: [.6, .42, -.66] },
  rosy: { ...base, sky: [[.520, .270, .330], [.290, .170, .310], [.092, .070, .190], [.022, .022, .080]], sunCol: [.90, .46, .50], haze: 1.8, stars: .8, sun: [.66, .38, -.62] },
  ember: { ...base, sky: [[.440, .250, .150], [.245, .150, .160], [.085, .064, .115], [.024, .022, .060]], sunCol: [.80, .46, .24], sun: [.66, .38, -.62] },
  dream: { ...base, sky: [[.440, .165, .420], [.230, .115, .340], [.076, .055, .190], [.022, .020, .088]], sunCol: [.66, .30, .70], haze: 2.4 },
  sea: { ...base, sky: [[.100, .300, .520], [.070, .190, .420], [.032, .080, .235], [.012, .026, .105]], sunCol: [.26, .46, .84], haze: 2.4, sun: [.6, .42, -.66] },
  ink: { ...base, sky: [[.085, .165, .260], [.042, .088, .175], [.016, .034, .092], [.005, .011, .042]], sunCol: [.18, .27, .42], haze: 1.9, stars: .8 },
  amber: { ...base, sky: [[.620, .330, .150], [.310, .190, .175], [.088, .078, .150], [.020, .026, .076]], sunCol: [.95, .52, .24], sun: [.10, .30, -.95], glow: [.5, .24, .08], haze: 1.9, stars: .5 },
};
const FADE = 110;
function light(s) {
  const i = stretch(s), a = LIGHTS[STRETCHES[i].light], n = STRETCHES[i + 1], t = n ? smooth(n.s - FADE, n.s + 10, s) : 0, b = LIGHTS[n?.light ?? STRETCHES[i].light], m = {};
  for (const k of ["amb", "haze", "lamp", "stars"]) m[k] = lerp(a[k], b[k], t);
  for (const k of ["sun", "sunCol", "glow"]) m[k] = mix3(a[k], b[k], t);
  m.sky = a.sky.map((c, k) => mix3(c, b.sky[k], t));
  return m;
}

// ---- the course: a channel that winds between the trees. Water lies on both sides as far as the light goes.
const centre = s => 27 * Math.sin(s / 118 + 1) + 13 * Math.sin(s / 61 + .6) + 4 * Math.sin(s / 34 + 2);
const HALF = 104;
/** The pale tree at landmark i. Number 7 is the moths' tree itself. */
export const markAt = i => { const s = i * MARK_EVERY * U + 46, side = i % 2 ? 1 : -1; return { s, side, x: centre(s) + side * 13.5, i }; };
/** Nothing tall stands before a pale tree, so it is seen from far off. */
const clearing = s => { const i = Math.round((s + 10) / (MARK_EVERY * U)), d = s - (i * MARK_EVERY * U + 46); return i > 0 && i !== 7 && d > -112 && d < 16; };
const near = (list, s, r) => list.some(q => Math.abs(q - s) < r);
const kept = s => s < 90 || s > LENGTH - 330 || near(LOGS, s, 60) || near(CHURCH, s, 60) || SIGHTS.some(q => Math.abs(q.s - s) < 40) || Math.abs(s - VINES) < 40 || Math.abs(s - LIFT) < 70 || Math.abs(s - HOLLOW) < 110;

const STEP = 126;
function obstacles(s0, s1) {
  const out = [];
  for (let i = Math.max(1, Math.ceil((s0 - 40) / STEP)); i * STEP < s1 + 40; i++) {
    const s = i * STEP + (h2(i, 4) - .5) * 60, side = h2(i, 5) < .5 ? -1 : 1, kind = kindAt(s);
    if (s < s0 || s >= s1 || h2(i, 3) < .25 || kept(s) || kind === "lake") continue;
    out.push({ s, x: centre(s) + side * (5.7 + h2(i, 6)), side, kind: side > 0 ? "isle" : kind === "village" ? "post" : h2(i, 7) < .35 ? "isle" : "stump", id: i });      // nothing tall on the side the viewer passes
  }
  return out;
}

// ---- who stands where. The wood is laid out in blocks, the same whoever asks.
const BLOCK = 44, blocks = new Map();
/** Where the viewer comes by, a little behind the boat and to its right: nothing may stand there either. */
const eyeX = s => { const b = s + 12.7, yaw = wood.heading(b + 13) + .23 + .09 * Math.sin(b / 380 + 1.2); return wood.path(b) + Math.sin(yaw) * 13 + Math.cos(yaw) * 1.15; };
/** Is there room here for something of radius r, clear of the channel and of the places of the story? */
function room(s, x, r, gap = 6.8, eye = 2.4) {
  for (let k = -2; k <= 2; k++) if (Math.hypot(x - centre(s + k * r * .5), k * r * .5) < r + gap) return false;
  if (Math.abs(x - wood.path(s)) < r + 5.6 || Math.abs(x - eyeX(s)) < r + eye) return false;
  if (Math.abs(x - centre(s)) < 30 + r && (clearing(s - r) || clearing(s) || clearing(s + r))) return false;
  if (Math.abs(s - HOLLOW) < 66 + r && Math.abs(x - centre(HOLLOW)) < 52 + r) return false;
  if (near(LOGS, s, 30 + r) && Math.abs(x - centre(s)) < 14 + r) return false;
  for (const c of CHURCH) if (Math.hypot(x - churchAt(c).x, s - c) < 9 + r || (s > c - 80 && s < c + 6 && (x - centre(s)) * (churchAt(c).x - centre(c)) > 0 && Math.abs(x - centre(s)) < 27 + r)) return false;
  if (Math.abs(s - LIFT) < 16 + r && Math.abs(x - centre(LIFT)) < 46) return false;
  for (const [s0, s1, x0, x1] of LANES) if (s > s0 - r && s < s1 + r && x - centre(s) > x0 - r && x - centre(s) < x1 + r) return false;
  for (const q of SIGHTS) if (Math.abs(s - q.s) < 17 + r && (q.side ? Math.abs(x - stairsAt(q)) < q.r + r + 4 : Math.abs(x - centre(q.s)) < (q.wide ?? 22) + r)) return false;
  if (Math.abs(s - VINES) < 5 + r && Math.abs(x - centre(s)) < 17 + r) return false;
  return s < LENGTH - 40;
}
export const churchAt = s => ({ s, x: centre(s) + (s === CHURCH[1] ? -1 : 1) * 14.5 });
const DENSE = { hall: .60, birch: .85, roots: .62, village: .34, glade: .55, lotus: .5, caps: .40, lake: .34, shore: .26 }, FROM = { hall: 26, birch: 30, roots: 22, village: 42, glade: 54, lotus: 58, caps: 38, lake: 62, shore: 34 };
function block(j) {
  const had = blocks.get(j); if (had) return had; if (blocks.size > 1200) blocks.clear();
  const out = [], s0 = j * BLOCK, q = (i, k) => h2(j * 7.31 + i * 3.17, k * 5.7 + i * 1.3);
  const add = (kind, s, x, r, i, more) => { if (room(s, x, r, more?.gap, more?.eye) && !out.some(o => Math.hypot(o.x - x, o.s - s) < (o.r + r) * .85)) out.push({ kind, s, x, r, id: j * 97 + i, ...more }); };
  const kind = kindAt(s0 + BLOCK / 2);
  if (kind === "hall" || kind === "shore") for (const side of [-1, 1]) {      // columns in pairs, like a church
    const i = side + 2; if (q(i, 1) < (kind === "hall" ? .08 : .5)) continue;
    const s = s0 + 22 + (q(i, 2) - .5) * 9, r = kind === "hall" ? lerp(3.6, 7.6, q(i, 3) ** 1.4) : lerp(1.8, 3.6, q(i, 3)); add("giant", s, centre(s) + side * (8.6 + r + q(i, 4) * 3.4), r, i, { near: true, side });
  }
  if (kind === "birch") for (let i = 70; i < 90; i++) { const side = i % 2 ? 1 : -1, n = (i - 70) >> 1, r = lerp(.55, 1.25, q(i, 3)); add("birch", s0 + (n % 5) * 8.8 + q(i, 2) * 6, centre(s0 + (n % 5) * 8.8 + 3) + side * (n < 5 ? 7.6 + q(i, 4) * 6 : 15 + q(i, 4) * 17), r, i, { side, near: n < 5 }); }
  if (kind === "hall" || kind === "birch" || kind === "shore") { const side = q(19, 1) < .5 ? 1 : -1; if (q(19, 2) < .7) add("deadfall", s0 + q(19, 3) * BLOCK, centre(s0 + q(19, 3) * BLOCK) + side * (13 + q(19, 4) * 9), 4.6, 19, { side, b: 1.4 }); }
  if (kind === "roots") for (let i = 5; i < 10; i++) { const side = i % 2 ? 1 : -1, s = s0 + (i - 5) * 9 + q(i, 2) * 5, r = lerp(1.3, 3.2, q(i, 3)); add("giant", s, centre(s) + side * (8.4 + r + q(i, 4) * 5), r, i, { near: true, side, rooty: true }); }
  if (kind === "village") for (let i = 10; i < 14; i++) {
    const side = i % 2 ? 1 : -1, s = s0 + (i < 12 ? 11 : 33) + (q(i, 2) - .5) * 6; if (q(i, 1) < .16) continue; add("house", s, centre(s) + side * (12.6 + q(i, 4) * 3.5), 4.6, i, { side, seed: q(i, 5), gap: 7.4, eye: 4 });
    if (q(i, 6) < .6) add("house", s + 6, centre(s) + side * (25 + q(i, 7) * 8), 4.6, i + 5, { side, seed: q(i, 8) });
  }
  if (kind === "caps") for (let i = 20; i < 34; i++) { if (q(i, 9) < .22) continue;
    const side = i % 2 ? 1 : -1, s = s0 + ((i - 20) >> 1) * 6.4 + q(i, 2) * 5, big = q(i, 3), off = i < 28 ? 8.5 + q(i, 4) * 9 : 20 + q(i, 4) * 22, h = lerp(5, 19, big), hat = h * lerp(.40, .58, q(i, 5));
    add("cap", s, centre(s) + side * off, h * .07 + .4, i, { side, h: off - hat < 5.5 ? Math.max(h, 12.5) : h, hat, tone: q(i, 6), gap: 7 });
  }
  if (kind === "lake" || kind === "shore") for (let i = 40; i < 45; i++) { const side = q(i, 1) < .5 ? 1 : -1, s = s0 + q(i, 2) * BLOCK; if (q(i, 3) < .4) add("snag", s, centre(s) + side * (13 + q(i, 4) * 44), .55 + q(i, 5) * .6, i, { h: 9 + q(i, 6) * 15 }); }
  for (let row = 0; row < 2; row++) for (let l = -5; l < 5; l++) {      // and everything behind, out to where the mist takes over
    const i = 50 + row * 12 + l, s = s0 + (row + q(i, 1)) * 22, off = (l + q(i, 2)) * 21, x = centre(s) + off;
    if (Math.abs(off) < FROM[kind] || q(i, 3) > DENSE[kind]) continue;
    if (kind === "birch") add("birch", s, x, lerp(.8, 1.6, q(i, 4)), i, { side: Math.sign(off), far: true }); else add("giant", s, x, lerp(2.4, 7.2, q(i, 4) ** 1.6), i, { side: Math.sign(off) });
  }
  blocks.set(j, out); return out;
}
/** All that stands between s0 and s1. */
export function standing(s0, s1) { const out = []; for (let j = Math.floor(s0 / BLOCK) - 1; j <= Math.floor(s1 / BLOCK) + 1; j++) for (const t of block(j)) if (t.s >= s0 && t.s < s1) out.push(t); return out; }
/** Distance from the nearest thing that rises out of the water, trunks included: above zero inside it. */
function bank(x, s) {
  let d = Math.max(-9, Math.abs(x - centre(s)) - HALF);
  const j = Math.floor(s / BLOCK);
  const u = (s - HOLLOW) / HOLLOW_HALF; if (Math.abs(u) < 1.12) { const c = Math.abs(x - centre(s)); d = Math.max(d, Math.min(c - W.hollowWidth(Math.min(1, Math.max(-1, u)), 0), W.hollowWidth(u, 0, 1) - c)); }
  for (let k = j - 1; k <= j + 1; k++) for (const t of block(k)) { const dx = x - t.x, ds = s - t.s, r = t.b ?? t.r; if (dx > r + 9 || dx < -r - 9) continue; const e = r - Math.sqrt(dx * dx + ds * ds); if (e > d) d = e; }
  return d;
}
/** The great lotus flowers: [{ s, x, r }]. */
export const lotuses = (s0, s1) => { const out = []; for (let i = Math.floor(s0 / 9); i * 9 < s1; i++) { const s = i * 9 + h2(i, 51) * 7, r = lerp(1.7, 4.2, h2(i, 52) ** 1.5); if (s < s0 || s >= s1 || kindAt(s) !== "lotus" || clearing(s) && h2(i, 53) < .5) continue; out.push({ s, r, id: i, x: centre(s) + (i % 2 ? 1 : -1) * (9 + r * 1.3 + h2(i, 54) * 13) }); } return out; };
const free = (x, s, r) => bank(x, s) < -r && Math.abs(x - centre(s)) > 6.4 + r && Math.abs(x - wood.path(s)) > 5.2 + r && Math.abs(x - eyeX(s)) > 2.8 + r && !(Math.abs(s - HOLLOW) < 62 && Math.abs(x - centre(s)) < 48) && s < LENGTH + 40;

// ---- building a stretch
const LEAF = [hex("#d9b862"), hex("#c8a24e"), hex("#b9c07a")], TONE = { hall: [C.cyan, C.mint], birch: [C.blue, C.cyan, C.violet], roots: [C.lime, C.mint, C.amber], village: [C.amber, C.blue], glade: [C.rose, C.violet, C.cream], lotus: [C.rose, C.pink, C.cream], caps: [C.pink, C.violet, C.cyan], lake: [C.blue, C.cyan], shore: [C.amber, C.rose] };
const DREAM = [C.pink, C.violet, C.rose], SEA = [C.cyan, C.blue, C.mint];
const tones = s => { const t = STRETCHES[stretch(s)]; return t.light === "dream" ? DREAM : t.light === "sea" ? SEA : t.light === "violet" ? [C.violet, C.pink, C.cyan] : TONE[t.kind]; };

function scenery({ B, s0, s1, len }) {
  const z = s => -(s - s0), kind = kindAt(s0 + len / 2), tone = tones(s0 + len / 2), here = standing(s0, s1), open = (x, zz) => Math.abs(x - centre(s0 - zz)) > 6.3;
  for (const t of here) {
    const p = [t.x, 0, z(t.s)], off = Math.abs(t.x - centre(t.s)) - t.r, far = off > 40, glow = tone[Math.floor(h2(t.id, 3) * tone.length)];
    if (t.kind === "giant") {
      const h = t.rooty ? rr(26, 38) : ["glade", "lotus", "lake", "village", "shore"].includes(kind) ? rr(27, 42) : rr(48, 66), face = t.side > 0 ? 2.2 : .94;      // toward the channel, and toward whoever comes rowing
      const wears = far ? 1 : h2(t.id, 40);      // no two trunks in a row dress alike: shelves, ivy, a burrow, or only moss
      const point = W.giant(B, p, t.r, h, { sides: far ? 7 : off > 22 ? 9 : 14, far, open, glow, face, shelves: wears < .42 ? (t.near ? 5 + Math.floor(t.r * 1.4) : 5) : 0, moss: kind === "roots" ? 1 : .5, roots: off > 22 ? 3 : 9 });
      const leaf = pick(C.leaf), airy = kind === "glade" || kind === "lotus" || kind === "lake" || kind === "village" || kind === "shore";
      if (airy) for (let i = 0; i < 6; i++) { const a = i * 2.4 + R(), q = i ? rr(5, 11) : 0; W.crown(B, [p[0] + Math.cos(a) * q, h * (i ? rr(.62, .86) : .95), p[2] + Math.sin(a) * q], i ? rr(6, 9.5) : 9, leaf, .6); }
      else for (let i = 0; i < (far ? 3 : 4); i++) { const a = R() * 6.28, q = t.r * .6 + rr(1, 6); W.crown(B, [p[0] + Math.cos(a) * q, h * rr(t.rooty ? .5 : .50, .92), p[2] + Math.sin(a) * q], rr(6, 10) * (t.rooty ? .8 : 1.15), leaf); }
      if (wears >= .42 && wears < .70) { W.ivy(B, point, glow, rr(9, 17)); if (t.r > 4.5) W.ivy(B, point, pick(tone), rr(6, 12)); } else if (wears >= .70 && wears < .90 && t.r > 2.2) { W.burrow(B, point, face + rr(-.5, .4), rr(2.4, 5), Math.min(1.5, t.r * .24), pick([C.amber, C.rose, glow])); if (t.r > 5) W.burrow(B, point, face + rr(-.6, .6), rr(8, 11), .9, C.amber); }
      if (t.near) for (let i = 0; i < 4; i++) { const a = face + rr(-1.2, 1.2), q = t.r * 1.05, y = rr(9, 17); W.strand(B, [p[0] + Math.cos(a) * q, y, p[2] + Math.sin(a) * q], rr(3, 7), pick(C.moss), i % 2 ? glow : null); }
    } else if (t.kind === "birch") W.birch(B, p, t.r, rr(24, 38), t.far || off > 30, LEAF[Math.floor(h2(t.id, 4) * 3)]);
    else if (t.kind === "deadfall") W.deadfall(B, p, rr(10, 15), rr(1.1, 1.7), Math.PI / 2 + rr(-.4, .4) + (R() < .5 ? Math.PI : 0), pick(tone));
    else if (t.kind === "house") W.house(B, p, (h2(t.id, 5) < .6 ? Math.PI / 2 : 0) + (h2(t.id, 6) - .5) * .5 + (t.side > 0 ? Math.PI : 0), { flip: t.seed < .5 });
    else if (t.kind === "cap") { const w = tones(t.s); W.cap(B, [t.x, -.6, p[2]], t.h, t.hat, w[Math.floor(t.tone * w.length)], { sides: t.hat > 3 ? 14 : 10, m: 1.9, lean: [t.side * -t.h * .10 * h2(t.id, 8), (h2(t.id, 9) - .5) * t.h * .2] }); W.caps(B, [t.x + rr(-2, 2), -.2, p[2] + rr(1, 2.4)], rr(1.0, 2.2), 4, w[Math.floor(h2(t.id, 10) * w.length)]); }
    else if (t.kind === "snag") W.snag(B, p, t.h, t.r * .5);
  }
  if (kind === "hall") {      // boughs meet over the water where two columns face each other
    const col = here.filter(t => t.near).sort((a, b) => a.x - b.x);
    if (col.length === 2 && !kept(s0 + len / 2)) { const [a, b] = col, zz = (z(a.s) + z(b.s)) / 2; W.nave(B, a.x + a.r * .7, b.x - b.r * .7, rr(11, 14), rr(17, 23), zz, pick(tone)); }
  }
  if (kind === "roots") {
    for (let i = 0; i < 5; i++) { const s = s0 + (i + .5) * len / 5 + rr(-2.5, 2.5), c = centre(s); if (kept(s) || clearing(s + 6) || noise(s / 46, 7) < .30) continue; const e = eyeX(s); W.rootArch(B, [Math.min(c - rr(9.4, 14), e - 5), 0, z(s) + rr(-4, 4)], [Math.max(c + rr(9.4, 14), e + 5), 0, z(s) + rr(-4, 4)], rr(8.6, 13), rr(.45, 1.15), pick(tone)); }
    const s = s0 + 24, i = Math.floor(s0 / 48); if (i % 3 === 1 && !kept(s) && !clearing(s + 20) && !clearing(s - 20) && kindAt(s - 24) === "roots" && kindAt(s + 30) === "roots") W.banyan(B, centre(s), z(s), [9.2, Math.max(9.2, eyeX(s) - centre(s) + 5)], 13, pick(tone), zz => centre(s0 - zz) - centre(s));
  }
  for (const S of LOGS) if (S >= s0 && S < s1) W.hollowLog(B, centre, z, S, 22, pick(tone));
  for (const q of SIGHTS) if (q.s >= s0 && q.s < s1) { if (q.kind === "boat") W.treeBoat(B, centre(q.s), 7.6, z(q.s)); else if (q.kind === "gate") W.moonGate(B, centre(q.s), z(q.s)); else if (q.kind === "bridge") W.oldBridge(B, centre(q.s), z(q.s)); else W.stairTree(B, [stairsAt(q), 0, z(q.s)], q.r, q.side); }
  if (s1 > HOLLOW - 60 && s0 < HOLLOW + 60) W.motherTree(B, centre, HOLLOW, HOLLOW_HALF, s0, s1);
  if (VINES >= s0 && VINES < s1) W.rootArch(B, [centre(VINES) - 16, 0, z(VINES)], [centre(VINES) + 16, 0, z(VINES)], 15, 1.5, C.lime);
  if (s1 > LENGTH + 70) W.skyline(B, centre(LENGTH), s0, s1, LENGTH + 70);
  for (const S of CHURCH) if (S >= s0 && S < s1) W.spire(B, [churchAt(S).x, -.4, z(S)]);
  for (const o of obstacles(s0, s1)) {
    const p = [o.x, 0, z(o.s)], col = pick(tone);
    if (o.kind === "stump") W.stump(B, p, rr(1.1, 1.6), rr(2, 3.4), col); else if (o.kind === "post") { W.isle(B, p, 1.1, .25); W.lampPost(B, p, 3.2); } else { W.isle(B, p, rr(1.5, 2), .5); W.caps(B, [p[0], .35, p[2]], rr(.9, 1.5), 5, col); W.blades(B, [p[0] + .6, .3, p[2] - .5], 1.1, 7, C.moss[0]); }
  }
  // what grows low, near enough to pass by
  const lush = { hall: 1, birch: 1.5, roots: 1.2, village: .6, glade: 2.2, lotus: 0, caps: 1.2, lake: .3, shore: .7 }[kind];
  for (let i = 0; i < 7 * lush; i++) {
    const s = s0 + R() * len, side = R() < .5 ? -1 : 1, r = rr(1.2, 3), x = centre(s) + side * (rr(8, 24) + r); if (!free(x, s, r + .4) || kept(s)) continue;
    const p = [x, 0, z(s)]; W.isle(B, p, r, rr(.35, .8));
    for (let k = 0; k < 3; k++) { const q = [x + rr(-.5, .5) * r, .3, z(s) + rr(-.5, .5) * r], w = R(); if (kind === "glade" && w < .75) W.bellflower(B, q, rr(1.6, 4.2), pick(tone), -side); else if (kind === "birch" && w < .7) W.bellflower(B, q, rr(.9, 1.9), pick(tone), -side); else if (w < .5) W.caps(B, q, rr(.6, 1.5), 4, pick(tone)); else W.blades(B, q, rr(1, 2.2), 8, pick(C.leaf), w < .75 ? pick(tone) : null); }
  }
  for (let i = 0; i < 4 * lush + 3; i++) {
    const s = s0 + R() * len, side = R() < .5 ? -1 : 1, x = centre(s) + side * rr(6.6, 19); if (!free(x, s, .8)) continue;
    const reed = R() < .35; for (let k = 0; k < 4; k++) { const u = x + rr(-2, 2) + side * 1, v = s + rr(-2.4, 2.4); if (!free(u, v, .2)) continue; if (reed) W.blades(B, [u, 0, z(v)], rr(1.4, 3), 6, C.leaf[1], R() < .4 ? pick(tone) : null); else W.lotus(B, [u, .06, z(v)], rr(.35, .8), R() < .5 ? pick(tone) : null); }
  }
  if (kind === "glade" && s0 > HOLLOW) for (let i = 0; i < 8; i++) {      // past the moths' tree the flowers are taller than houses
    const s = s0 + (i + R()) * len / 8, side = i % 2 ? 1 : -1, h = rr(7, 13), x = side > 0 ? Math.max(centre(s) + rr(10, 19), eyeX(s) + 3.4 + h * .42) : centre(s) - rr(10, 19); if (!free(x, s, 1.4) || clearing(s) && R() < .6) continue;
    W.isle(B, [x, 0, z(s)], 1.5, .4); W.bellflower(B, [x, .2, z(s)], h, pick(tone), -side, .95); W.blades(B, [x + side * .6, .2, z(s)], 2.6, 8, C.leaf[1]);
  }
  if (kind === "lotus") {      // the flowers themselves are drawn by the actors, because they open
    for (const f of lotuses(s0, s1)) { W.greatPad(B, [f.x + f.r * .9, .05, z(f.s) + f.r * .5], f.r * 1.15); W.isle(B, [f.x, 0, z(f.s)], f.r * .34, .3); }
    for (let i = 0; i < 9; i++) { const s = s0 + R() * len, r = rr(1.2, 3.6), x = centre(s) + (R() < .5 ? -1 : 1) * rr(8 + r, 44); if (free(x, s, r) && Math.abs(x - centre(s)) > 7 + r) W.greatPad(B, [x, .05 + i * .004, z(s)], r); }
  }
  if (kind === "lake") for (let i = 0; i < 3; i++) { const s = s0 + R() * len, x = centre(s) + (R() < .5 ? -1 : 1) * rr(10, 26); if (!free(x, s, 1) || kept(s)) continue; W.isle(B, [x, 0, z(s)], rr(.7, 1.3), .3); W.heron(B, [x, .3, z(s)], R() * 6.28); }
  if (kind === "village" || kind === "shore") for (let i = 0; i < 2; i++) { const s = s0 + (i + .5) * len / 2, side = (Math.floor(s / 24) % 2) ? 1 : -1, x = centre(s) + side * 8; if (free(x, s, .5) && !kept(s)) W.lampPost(B, [x, 0, z(s)], rr(2.4, 4)); }
  return [];
}

// What the wood asks for, once each, in rowed metres. Mostly rhythm and patience.
const ASKS = [
  { m: WAKE, kind: "wake", type: "even", n: 6, call: "6 even strokes", done: "There she is", say: "I can't see a thing. Row evenly. She will hear it." },
  { m: 930, kind: "moths", type: "soft", n: 4, call: "4 slow recoveries", done: "Let them go", say: "Moths. Leave them be this time. Come forward slowly." },
  { m: 1190, kind: "roots", type: "even", n: 6, call: "6 even strokes", done: "Lit to the end" },
  { m: 2316, kind: "bell", type: "even", n: 8, call: "8 even strokes", done: "They heard you", say: "There's a bell down there. Row in time. Let it ring." },
  { m: 3340, kind: "flies", type: "soft", n: 5, call: "5 slow recoveries", done: "They remember her", say: "Fireflies. They follow anyone who is patient." },
  { m: 4320, kind: "caps", type: "hold", n: 5, call: "5 pulls the same", done: "Breathe in" },
  { m: 5300, kind: "lift", type: "hold", n: 6, call: "6 pulls the same", done: "Under you go", say: "The way is shut. Keep rowing the same. Trust me on this." },
  { m: 5870, kind: "drink", type: "rest", n: 5, call: "Rest for 5", done: "Thank you", say: "It wants to drink. Stop pulling. Let it." },
  { m: 6926, kind: "hollow", type: "even", n: 8, call: "8 even strokes", done: "All of it", say: "Into the tree. Quietly. Evenly." },
  { m: 7480, kind: "bloom", type: "soft", n: 5, call: "5 slow recoveries", done: "In flower" },
  { m: 8096, kind: "bell", type: "even", n: 8, call: "8 even strokes", done: "Rung clean" },
  { m: 8630, kind: "vines", type: "strong", n: 4, call: "4 strong pulls", done: "Through" },
  { m: 9300, kind: "caps", type: "hold", n: 6, call: "6 pulls the same", done: "Breathe in" },
  { m: 9960, kind: "dark", type: "soft", n: 6, call: "6 slow recoveries", done: "She's back", say: "She's worn out. Let her sleep. Follow the moths, and go gently." },
  { m: 10240, kind: "walk", type: "hold", n: 6, call: "6 pulls the same", done: "In step", say: "Our friend again. Keep in step with it." },
  { m: 11180, kind: "nave", type: "even", n: 8, call: "8 even strokes", done: "Every last one" },
  { m: 12340, kind: "lotus", type: "even", n: 10, call: "10 even strokes", done: "All in flower" },
  { m: 12990, kind: "bell", type: "soft", n: 6, call: "6 slow recoveries", done: "Good night, all" },
  { m: 13560, kind: "spores", type: "strong", n: 5, call: "5 strong pulls", done: "What a mess", say: "Shake those caps. Go on. Nobody is looking." },
  { m: 14894, kind: "lanterns", type: "even", n: 10, call: "10 even strokes", done: "Good evening", say: "Lamps, a long way off. They are keeping time with you." },
].map((c, i) => ({ s: c.m * U, id: i, ...c }));

const wood = defineWorld({
  id: "wood", name: "The Drowned Wood", metres: 15000,
  centre, halfWidth: () => HALF, bank, kept, obstacles, scenery, light,
  water: [[.060, .230, .220], [.020, .110, .140], [.008, .045, .080]], rise: .06, horizon: false,
  view: { dist: 13, high: 3.5, pitch: -.075, fov: 48 },
  marks: ["Owl", "Widow", "Bell", "Crow", "Stag", "Mirror", "Moth", "Friend", "Crooked", "Black", "King", "Candle", "Ferry", "Amber", "Last"], markWord: "Tree",
  boost: { name: "Full light", call: "3 big pulls!" },
  places: { LOGS, CHURCH },
  challenges: (s0, s1) => ASKS.filter(c => c.s >= s0 && c.s < s1),
  before: [
    [0, "She went out in the fall. It is dark, the trees stand in water, and the only way is on."],
    [500, "Row evenly and she glows. When she glows, the wood looks back at you."],
    [2700, "People lived here once. Something bigger than their houses is still walking about."],
    [5450, "It lifted a tree for you and asked for nothing. You have been afraid of the wrong things."],
    [7100, "Now you know where the moths take it. They have kept every bit."],
    [10500, "You rowed in the dark and nobody led you. She knows that now."],
    [13900, "There is a glow between the trees that is not hers."],
  ],
  beats: [
    { at: 6, say: "Still there? Good. So is she." }, { at: 175, say: "Keep that beat. It is all she needs." }, { at: 318, say: "Mind your head." }, { at: 520, say: "Eyes. They only open for her." },
    { at: 1004, say: "Odd. That tree was dead a minute ago." }, { at: 1596, say: "Did that tree just move?" }, { at: 1800, say: "A boat. Up there. The water has been higher." },
    { at: 4180, say: "Don't eat anything in here." }, { at: 4538, say: "It is only looking. So are you." }, { at: 5560, say: "All that size, and it was only helping." }, { at: 6200, say: "The moths are all going one way." },
    { at: 7060, say: "Every scrap they ever took. They kept it for her." }, { at: 7240, say: "You chased them off, back on your river. Everyone does." },
    { at: 10440, say: "That was blind, all of it. Neither of you stopped." }, { at: 12080, say: "Look at the eyes now. They have stopped hiding." },
    { at: 13900, say: "That glow ahead is not hers." }, { at: 14470, say: "It goes no further than this. You do." },
  ],
  after: { crossing: "dark", say: "You woke a whole city. Try to look innocent." },
});
export default wood;
