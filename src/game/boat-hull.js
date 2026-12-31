// What the boat is made of: a sculling skiff for one, long and narrow, round below, planked, with a deck at both ends.
// Everything that does not move against the hull is one shape; the oars are two more.
// Frame: metres, +z = stern (the way the rower faces), -z = bow (the way the boat goes), water at y = 0.
import { add, clamp, h2, lerp, mix3, mul, norm, smooth, sub } from "./maths.js";

const BOW = -3.80, STERN = 2.42, MID = -.35, WIDE = .300;
/** The lines of the hull at z. a: how far from the middle to the end; b: half its width; top: height of the side; keel: how deep it goes. */
function lines(z) {
  const fore = z < MID, a = clamp(fore ? (MID - z) / (MID - BOW) : (z - MID) / (STERN - MID));
  return { a, fore, b: WIDE * (1 - a ** (fore ? 2.05 : 2.6)) + .012, top: .206 + (fore ? .190 : .150) * a ** 2.3, keel: -.125 + .05 * a ** 4 };
}
/** A point of the skin at z. s: 0 at the keel, 1 at the edge; out: how far in front of the skin. The ends lean outward, as a stem does. */
function skin(z, s, out = 0) {
  const { a, fore, b, top, keel } = lines(z), T = 1.40, w = a ** 2.2, at = q => [b * lerp(Math.sin(q * T) / Math.sin(T), q ** .82, w), keel + (top - keel) * lerp((1 - Math.cos(q * T)) / (1 - Math.cos(T)), q, w)];
  const [x, y] = at(s), zz = z + (fore ? .52 : -.46) * smooth(.45, 1, a) * (1 - s) ** 1.8; if (!out) return [x, y, zz];
  const p = at(Math.max(0, s - .02)), q = at(Math.min(1, s + .02)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [x + (q[1] - p[1]) / l * out, y - (q[0] - p[0]) / l * out, zz];
}
/** Which point of the skin lies at a height. */
const level = (z, y) => { let a = 0, b = 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (skin(z, m)[1] < y) a = m; else b = m; } return a; };
const RAIL = .024, crown = z => .078 * Math.min(1, lines(z).b / WIDE) ** .8;
/** The height of the deck, which rises to a ridge along the middle. */
export const deckY = (z, x = 0) => { const { b, top } = lines(z); return top + .010 + crown(z) * Math.max(0, 1 - Math.abs(x) / (b - RAIL)) ** 1.1; };

// The open part: pointed behind the bow deck, where the splash guard stands, and round at the feet.
const APEX = -1.28, FULL = -.90, ROUND = 1.16, END = 1.50, FLOOR = .072;
const open = z => (z <= APEX || z >= END ? 0 : (lines(z).b - .080) * (z < FULL ? (z - APEX) / (FULL - APEX) : z > ROUND ? Math.sqrt(1 - ((z - ROUND) / (END - ROUND)) ** 2) : 1));

export const LOCK = [.88, .415, .34];                     // the pin an oar turns on (its mirror image on the other side)
export const POST = 1.98;                                 // the post on the stern deck
/** Places others hold on to, in the boat's own measure. */
export const SPOTS = {
  tie: [0, deckY(POST) + .062, POST + .040],              // where her rope is tied: round the post
  post: [0, deckY(POST) + .130, POST],                    // the top of that post
  bow: [0, deckY(-3.42), -3.42],                          // the foot of a lantern or a pennant
  ring: [0, deckY(-3.30), -3.30],                         // the bow deck, for a second rope
};

const quad = (B, a, b, c, d, col, m, turn) => { if (turn) { B.tri(a, b, d, col, m); B.tri(b, c, d, col, m); } else { B.tri(a, b, c, col, m); B.tri(a, c, d, col, m); } };
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
const SHEEN = [0, .22, 0], METAL = [0, .40, 0];

/** Four woods from the two the deck is sold in: pale strips, the deck itself, a red one between, and dark for whatever frames them. */
export function woods(C) {
  const { deck, deckD } = C, grey = (deck[0] * .30 + deck[1] * .55 + deck[2] * .15) * 1.9; const light = mul(mix3(mul(deck, 1.30), [grey + .07, grey + .045, grey + .01], .36), .94);
  return { light, mid: mul(mix3(deck, deckD, .36), .92), red: mix3(deck, deckD, .72), dark: mul(deckD, .74), floor: mix3(deck, deckD, .46) };
}
export function hull(B, C) {
  const both = f => { for (const s of [-1, 1]) f(p => [s * p[0], p[1], p[2]], s); }, shade = (c, i, j, k = .10) => mul(c, 1 + (h2(i * 3.1 + 7, j * 1.7 + 3) - .5) * k);
  const W = woods(C);
  B.jit = .012;

  // ---- the skin: six planks on each side, each lapping a little over the one below it
  const zs = span(BOW, STERN, 18), S = z => { const w = level(z, .016); return [0, w * .43, w * .76, w, lerp(w, 1, .34), lerp(w, 1, .65), 1]; }, bottom = mul(mix3(C.stripe, C.deckD, .55), .30), paint = [bottom, bottom, bottom, C.bands || C.hull, C.hull, C.stripe];
  both((side, s) => {
    for (let i = 0; i < 18; i++) for (let k = 0; k < 6; k++) {
      const z0 = zs[i], z1 = zs[i + 1], s0 = S(z0), s1 = S(z1), lap = z => (k ? .015 * (1 - lines(z).a ** 5) : 0), a = skin(z0, s0[k], lap(z0)), b = skin(z1, s1[k], lap(z1)), c = skin(z1, s1[k + 1]), d = skin(z0, s0[k + 1]), col = shade(paint[k], k, Math.floor((i + k * 1.4) / 3), .07);
      if (k < 5) { const e = skin(z1, s1[k + 1] - .035), f = skin(z0, s0[k + 1] - .035), g = [0, .10 + C.shine, 0]; quad(B, side(a), side(b), side(e), side(f), col, g, i < 9); quad(B, side(f), side(e), side(c), side(d), mul(paint[k], .74), g); }      // the shadow under the lap of the next one
      else quad(B, side(a), side(b), side(c), side(d), col, [0, .10 + C.shine, 0], i < 9);
      if (k) quad(B, side(skin(z0, s0[k])), side(skin(z1, s1[k])), side(b), side(a), mul(paint[k], .55));
    }
    // the edge: a rail of varnished wood from end to end
    const rail = z => { const { b, top } = lines(z), k = Math.min(1, b / .10); return [[b + .003, top - .026], [b + .014, top - .018], [b + .014, top + .006], [b + .001, top + .015], [b - RAIL * k, top + .011], [b - RAIL * k, top - .02]].map(([x, y]) => side([x, y, z])); };
    for (let i = 0; i < 18; i++) { const a = rail(zs[i]), b = rail(zs[i + 1]); for (let k = 0; k < 5; k++) quad(B, a[k], a[k + 1], b[k + 1], b[k], k < 2 ? W.red : W.light, SHEEN, i < 9); }
  });
  // stem, keel and stern post: one band of dark wood round the whole of it, ending in a small carved head at the bow
  const keel = [...[1, .8, .6, .4, .2, 0].map(s => skin(BOW, s)), ...span(BOW + .8, STERN - .66, 6).map(z => skin(z, 0)), ...[0, .2, .4, .6, .8, 1].map(s => skin(STERN, s))].map(p => [0, p[1], p[2]]);
  const band = keel.map((p, i) => { const d = norm(sub(keel[Math.min(keel.length - 1, i + 1)], keel[Math.max(0, i - 1)])), n = [0, -d[2], d[1]], o = add(p, mul(n, .020)), k = add(p, mul(n, -.02)); return [[-.0145, k[1], k[2]], [-.008, o[1], o[2]], [.008, o[1], o[2]], [.0145, k[1], k[2]]]; });
  B.loft(band, W.dark, [1, 1], SHEEN);
  const { top: tb } = lines(BOW), { top: ts } = lines(STERN);
  const crest = (y, end, d) => B.loft([[-.03, .0150, .000, .060], [.022, .0145, .006, .055], [.050, .0125, .016, .044], [.066, .008, .022, .026]].map(([h, w, o, l]) => [[-w, y + h, end + d * (o + .014)], [w, y + h, end + d * (o + .014)], [w, y + h - .012, end + d * (o - l)], [-w, y + h - .012, end + d * (o - l)]]), W.dark, [0, 1], SHEEN);
  crest(tb, BOW, -1); crest(ts, STERN, 1); B.ico([0, tb + .010, BOW - .050], .036, 1, 0, C.stripe, SHEEN);
  // a small fin
  { const f = [[1.12, -.10], [1.62, -.085], [1.56, -.215], [1.38, -.205]].map(([z, y]) => [0, y, z]), m = [0, -.13, 1.42]; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B.tri(f[i], f[(i + 1) % 4], add(m, [s * .014, 0, 0]), W.dark, SHEEN); }

  // ---- the deck: narrow strips of two woods beside a dark plank along the ridge
  const at = (x, z) => [x, deckY(z, x), z], U = [0, .11, .40, .70, 1], wood = [W.dark, W.light, W.mid, W.red];
  const floors = [...span(BOW + .04, APEX, 6), ...span(APEX, FULL, 2).slice(1), ...span(FULL, ROUND, 5).slice(1), 1.32, 1.44, END, ...span(END, STERN - .04, 3).slice(1)];
  both(side => {
    for (let i = 0; i < floors.length - 1; i++) for (let j = 0; j < 4; j++) {
      const p = floors[i], q = floors[i + 1], edge = (z, u) => at(Math.max(u * (lines(z).b - RAIL), open(z)), z), a = edge(p, U[j]), b = edge(p, U[j + 1]), c = edge(q, U[j + 1]), d = edge(q, U[j]);
      quad(B, side(a), side(b), side(c), side(d), shade(wood[j], j + 20, Math.floor((i + j) / 2), .12), SHEEN, i % 2);
    }
    // round the opening stands a thin board, and at its point it rises to a splash guard
    const E = floors.filter(z => z > APEX - .01 && z < END + .01), high = z => (z < FULL ? lerp(.118, .046, clamp((z - APEX) / (FULL - APEX)) ** .8) : .040 + .02 * smooth(ROUND, END, z)), lean = z => (z < FULL ? -.075 * (FULL - z) / (FULL - APEX) : 0);
    for (let i = 0; i < E.length - 1; i++) {
      const col = [E[i], E[i + 1]].map(z => { const x = open(z), y = deckY(z, x), h = y + high(z), t = z + lean(z), o = x ? .010 : 0, i2 = Math.max(0, x - .018); return { a: [x, y - .004, z], b: [x + o, h, t], c: [i2, h + .003, t + (x ? 0 : .02)], d: [i2, y - .075, z + (x ? 0 : .02)] }; });
      const [p, q] = col; quad(B, side(p.a), side(q.a), side(q.b), side(p.b), W.red, SHEEN); quad(B, side(p.b), side(q.b), side(q.c), side(p.c), W.light, SHEEN); quad(B, side(p.c), side(q.c), side(q.d), side(p.d), W.dark, SHEEN);
    }
  });

  // ---- inside: the back of the planks, ribs, floor boards
  B.ao = p => lerp(.38, 1, smooth(FLOOR - .02, .30, p[1]));
  const I = span(APEX - .06, END + .06, 8), wide = z => skin(z, level(z, FLOOR), -.024)[0];
  both(side => {
    for (let i = 0; i < 8; i++) { const [p, q] = [I[i], I[i + 1]], row = z => { const f = level(z, FLOOR); return [1, lerp(1, f, .5), f].map(s => skin(z, s, -.024)); }, a = row(p), b = row(q); for (let k = 0; k < 2; k++) quad(B, side(a[k]), side(b[k]), side(b[k + 1]), side(a[k + 1]), shade(k ? W.red : W.floor, k + 40, i, .12)); }
    for (let i = 0; i < 9; i++) { const z = -1.06 + i * .29, f = level(z, FLOOR), P = [.98, lerp(.98, f, .55), f].map(s => skin(z, s, -.038)), Q = [.98, lerp(.98, f, .55), f].map(s => skin(z, s, -.02)), w = q => [q[0], q[1], z + .016], v = q => [q[0], q[1], z - .016]; for (let k = 0; k < 2; k++) { quad(B, side(v(P[k])), side(w(P[k])), side(w(P[k + 1])), side(v(P[k + 1])), W.light); quad(B, side(w(P[k])), side(w(Q[k])), side(w(Q[k + 1])), side(w(P[k + 1])), W.mid); quad(B, side(v(P[k])), side(v(Q[k])), side(v(Q[k + 1])), side(v(P[k + 1])), W.mid); } }
  });
  for (let i = 0; i < 6; i++) { const p = lerp(I[0], I[8], i / 6), q = lerp(I[0], I[8], (i + 1) / 6), a = wide(p), b = wide(q); quad(B, [-a, FLOOR - .014, p], [a, FLOOR - .014, p], [b, FLOOR - .014, q], [-b, FLOOR - .014, q], mul(W.dark, .45)); for (let k = 0; k < 5; k++) { const u = -1 + k * .4 + .035, v = u + .33; quad(B, [a * u, FLOOR, p], [a * v, FLOOR, p], [b * v, FLOOR, q], [b * u, FLOOR, q], shade(k % 2 ? W.mid : W.floor, k + 60, Math.floor((i + k) / 2), .16), SHEEN); } }
  for (const z of [I[0], I[8]]) { const f = level(z, FLOOR), a = skin(z, 1, -.024), b = skin(z, f, -.024); quad(B, [-a[0], a[1], z], [a[0], a[1], z], [b[0], FLOOR, z], [-b[0], FLOOR, z], mul(W.dark, .6)); }

  // ---- what the rower uses: two rails for the seat, on three thwarts, and a board for the feet
  B.ao = p => lerp(.6, 1, smooth(FLOOR, .22, p[1]));
  for (const z of [-.42, .06, .54]) { const w = skin(z, level(z, .165), -.024)[0]; B.box([0, .170, z], [w * 2, .026, .055], W.red, 0, SHEEN); }
  for (const s of [-1, 1]) { B.box([s * .108, .196, .06], [.030, .026, 1.12], C.steel, 0, METAL); for (const z of [-.51, .63]) B.box([s * .108, .222, z], [.034, .036, .022], C.grip); }
  B.ao = 1;
  const { heel: H, toe: Tt } = FEET, up = norm(sub(Tt, H)), face = norm([0, -up[2], up[1]].map(v => -v)), on = (x, l, o = 0) => add(add([x, H[1], H[2]], mul(up, l)), mul(face, o));
  { const L = .285, rim = [[-.17, 0], [.17, 0], [.17, L - .07], [.12, L], [.055, L], [0, L - .04], [-.055, L], [-.12, L], [-.17, L - .07]], f = rim.map(([x, l]) => on(x, l)), b = rim.map(([x, l]) => on(x, l, -.020)); B.loft([f, b], W.light, [W.mid, W.dark], SHEEN); }
  { const w = skin(Tt[2], level(Tt[2], .20), -.02)[0]; B.box([0, .215, Tt[2] - .095], [w * 2, .028, .034], W.red, 0, SHEEN); B.box([0, .10, H[2] + .055], [.36, .05, .035], W.red, 0, SHEEN); }

  // ---- the riggers: each one a clean triangle from the edge out to the pin, and a stay from below
  for (const s of [-1, 1]) {
    const L = [s * LOCK[0], LOCK[1], LOCK[2]], foot = [L[0], L[1] - .078, L[2]], from = (z, y = .012) => [s * (lines(z).b + .012), lines(z).top + y, z], up = [0, 1, 0];
    for (const [z, r] of [[-.10, .024], [.74, .024]]) { const a = from(z), m = add(mix3(a, foot, .5), [0, .012, 0]); B.tube([a, m, foot], [r, r * .92, r * .78], 6, C.metal, [1, 1], METAL, .55, up); B.box([s * (lines(z).b + .010), lines(z).top - .010, z], [.030, .062, .12], C.metalD, 0, METAL); }
    B.tube([[s * skin(.32, .80, .004)[0], skin(.32, .80)[1], .32], add(foot, [s * -.02, -.012, 0])], [.013, .012], 5, C.metal, [1, 1], METAL);
    B.box(add(foot, [s * -.012, .0, 0]), [.085, .022, .070], C.metalD, 0, METAL);
    B.tube([add(foot, [0, -.02, 0]), add(foot, [0, .165, 0])], .0125, 6, C.steel, [1, 1], METAL); B.ico(add(foot, [0, .172, 0]), .019, 0, 0, C.metalD);
  }

  // ---- the post on the stern deck, her rope wound round it and made fast
  { const [x, y, z] = [0, deckY(POST), POST], ring = (h, r, n = 8) => Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * 6.283; return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r]; });
    B.loft([ring(-.02, .048), ring(.010, .044)], W.red, [0, 1], SHEEN); B.loft([ring(.0, .025), ring(.098, .023), ring(.104, .031), ring(.122, .031), ring(.134, .018)], [W.dark, W.dark, W.light, W.light], [0, 1], SHEEN);
    const coil = (h, r, t, n = 10) => { const R = Array.from({ length: n }, (_, k) => { const a = k / n * 6.283, c = Math.cos(a), q = Math.sin(a), y2 = y + h + t * Math.sin(a + h * 40) * .35; return Array.from({ length: 5 }, (_, j) => { const b = j / 5 * 6.283; return [x + c * (r + Math.cos(b) * t), y2 + Math.sin(b) * t, z + q * (r + Math.cos(b) * t)]; }); }); for (let k = 0; k < n; k++) for (let j = 0; j < 5; j++) quad(B, R[k][j], R[(k + 1) % n][j], R[(k + 1) % n][(j + 1) % 5], R[k][(j + 1) % 5], k % 2 ? C.rope : C.ropeD); };
    coil(.024, .034, .0115); coil(.045, .033, .0115); coil(.066, .034, .0115);
    // the knot, and the end that is left over
    B.ico([.010, y + .058, z + .044], [.025, .021, .018], 1, .10, C.rope); const tail = [[.020, y + .046, z + .050], [.042, y + .012, z + .058], [.060, deckY(z + .01, .060) + .009, z + .01], [.066, deckY(z - .11, .066) + .009, z - .11], [.040, deckY(z - .22, .04) + .009, z - .22]]; B.tube(tail, [.010, .010, .010, .010, .011], 5, [C.rope, C.ropeD, C.rope, C.ropeD], [1, 1]); }
  B.jit = .03;
}
/** Where the feet stand: the line of the foot board from heel to toe. */
export const FEET = { heel: [0, .098, .870], toe: [0, .360, 1.115], x: .098 };

// ---- the oars. An oar lies along +z from its lock: the handle at -INBOARD, the blade far out. +y is the blade's upper edge.
export const INBOARD = .77, HEART = 1.68, ROOT = 1.34, TIP = 2.02;
/** The outline of the blade: how far along (0 to 1), its upper and its lower edge. A hatchet: most of it hangs below the shaft. */
const BLADE = [[0, .020, -.020], [.10, .048, -.062], [.24, .078, -.120], [.38, .092, -.152], [.53, .096, -.168], [.84, .090, -.176], [1, .066, -.150]];
export function oar(B, s, C) {
  const at = t => [0, 0, t], ring = (t, r, n = 8) => Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * 6.283; return [Math.cos(a) * r, Math.sin(a) * r, t]; }); B.jit = .012;
  B.loft([ring(-.868, .018), ring(-.858, .027), ring(-.70, .0285), ring(-.60, .026)], C.grip, [1, 0]); B.loft([ring(-.612, .0295), ring(-.590, .0295)], C.collar, [1, 1]);
  B.tube([at(-.60), at(-.14), at(.5), at(ROOT + .02)], [.0215, .0245, .0225, .0170], 8, C.shaft, [0, 0], SHEEN);
  B.loft([ring(-.17, .027), ring(-.155, .033), ring(.115, .033), ring(.13, .027)], C.grip, [1, 1]); B.loft([ring(-.088, .040, 10), ring(-.078, .056, 10), ring(-.058, .056, 10), ring(-.048, .040, 10)], C.collar, [1, 1]);
  // the blade: a spoon, hollow on the side that pushes the water, which is the one toward the stern
  const K = [-1, -.5, 0, .5, 1], paint = [C.blade, C.blade, C.tip, C.blade, C.tip, C.tip];
  const point = (i, j, f) => { const [a, hi, lo] = BLADE[i], r = K[j], v = r > 0 ? r * hi : -r * lo, e = Math.abs(r), t = lerp(ROOT, TIP, a) + .075 * (1 - e) * 4 * a * (1 - a) * (a < .84 ? 1 : .6), thick = lerp(.010, .004, e); return [-s * (.060 * a * a + .85 * v * v) + f * thick, v, t]; };
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) for (const f of [-1, 1]) quad(B, point(i, j, f), point(i, j + 1, f), point(i + 1, j + 1, f), point(i + 1, j, f), paint[i], [0, .06, 0], j < 2);
  for (const j of [0, 4]) for (let i = 0; i < 6; i++) quad(B, point(i, j, -1), point(i, j, 1), point(i + 1, j, 1), point(i + 1, j, -1), mul(paint[i], .86)); for (let j = 0; j < 4; j++) quad(B, point(6, j, -1), point(6, j, 1), point(6, j + 1, 1), point(6, j + 1, -1), mul(C.tip, .86));
  B.loft([ring(ROOT - .03, .0175, 6), ring(ROOT + .10, .018, 6).map(p => [p[0] + s * .010, p[1], p[2]]), ring(ROOT + .30, .004, 6).map(p => [p[0] - s * .004, p[1], p[2]])], C.shaft, [0, 0], SHEEN);
  B.jit = .03;
}

// ---- on the bow: a lantern or a pennant on a short staff. The origin is the foot of the staff.
export const FLAG = .60;
export function bow(B, C) {
  if (!C.bow) return;
  const glow = [2.6, 0, .3], cloth = C.bow === "pennant" || C.bow === "swallow";
  B.tube([[0, -.03, 0], [0, cloth ? .64 : .46, 0]], .014, 5, C.bowMetal, [1, 1]);
  if (cloth) return void B.ico([0, .66, 0], .028, 0, 0, C.bowCol);
  B.tube([[0, .45, 0], [0, .47, .12]], .011, 4, C.bowMetal, [1, 1]);
  const at = (y, r, n = 6) => Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * 6.283; return [Math.cos(a) * r, y, .12 + Math.sin(a) * r]; });
  if (C.bow === "paper") { B.loft([at(.24, .045, 8), at(.27, .095, 8), at(.33, .125, 8), at(.39, .095, 8), at(.42, .045, 8)], C.bowCol, [1, 1], [1.7, 0, .3]); for (const y of [.228, .432]) B.loft([at(y - .012, .05, 8), at(y + .012, .05, 8)], C.bowMetal, [1, 1]); }
  else { B.loft([at(.21, .075), at(.235, .075)], C.bowMetal, [1, 1]); B.loft([at(.235, .055), at(.30, .066), at(.36, .055)], C.bowCol, [1, 1], glow); B.loft([at(.36, .085), at(.42, .03), at(.45, .012)], C.bowMetal, [1, 1]); for (let k = 0; k < 4; k++) { const a = k * 1.571 + .78, x = Math.cos(a) * .07, y = .12 + Math.sin(a) * .07; B.tube([[x, .23, y], [x, .365, y]], .007, 3, C.bowMetal, [1, 1]); } }
}
/** The cloth of a pennant, streaming along +z from its staff. */
export function flag(B, C) {
  if (C.bow !== "pennant" && C.bow !== "swallow") return;
  const m = [.12, 0, 0], n = 4, L = C.bow === "swallow" ? .62 : .72, y = k => (C.bow === "swallow" ? .11 - .022 * k : .10 * (1 - k / n) + .004), x = k => .035 * Math.sin(k * 1.7);
  for (let k = 0; k < n; k++) { const a = L * k / n, b = L * (k + 1) / n, col = k % 2 ? mul(C.bowCol, .8) : C.bowCol; if (C.bow === "swallow" && k === n - 1) { const mid = [x(k + .4), 0, a + (b - a) * .1]; B.tri([x(k), y(k), a], [x(k + 1), y(k + 1) + .03, b], mid, col, m); B.tri([x(k), -y(k), a], mid, [x(k + 1), -y(k + 1) - .03, b], col, m); B.tri([x(k), y(k), a], mid, [x(k), -y(k), a], col, m); } else B.quad([x(k), y(k), a], [x(k + 1), y(k + 1), b], [x(k + 1), -y(k + 1), b], [x(k), -y(k), a], col, m); }
}
