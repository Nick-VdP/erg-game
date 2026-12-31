// The rower, the seat, the shoes and the locks the oars turn in: everything that moves with the stroke, as one shape.
// Every corner of it hangs on a bone. The bones are set for each moment, and the corners go along (Crew.bend).
import { BufferAttribute, DynamicDrawUsage } from "../../lib/three.module.min.js";
import { Builder, R, add, clamp, cross, hex, lerp, mix3, mul, norm, smooth, sub } from "./maths.js";
import { FEET, HEART, INBOARD, LOCK, flag, woods } from "./boat-hull.js";

// ---- the bones. Those of a side come twice; their x points away from the middle of the body on both sides.
const MIDDLE = ["pelvis", "waist", "ribs", "chest", "neck", "head", "eyes", "mouth", "tail1", "tail2", "seat", "flag"], SIDES = ["shoulder", "upper", "elbow", "fore", "wrist", "hand", "thigh", "knee", "shin", "ankle", "foot", "lock"];
const NAMES = [...MIDDLE, ...SIDES.map(n => n + "-1"), ...SIDES.map(n => n + "1")], BONE = Object.fromEntries(NAMES.map((n, i) => [n, i]));

/** A builder whose corners say which bone they hang on: the fourth number of a point, or else the bone that is set. */
class Skin extends Builder {
  constructor() { super(); this.J = []; this.bone = 0; }
  on(name) { this.bone = BONE[name]; return this; }
  tri(a, b, c, col, m = [0, 0, 0]) {
    const j = 1 + (R() - .5) * 2 * this.jit, enc = v => Math.min(255, Math.sqrt(Math.max(0, v * j)) * 255);
    for (const p of [a, b, c]) { this.P.push(p[0], p[1], p[2]); this.J.push(p[3] ?? this.bone); this.N.push(0, 127, 0, 0); this.C.push(enc(col[0]), enc(col[1]), enc(col[2]), 255 * clamp(typeof this.ao === "function" ? this.ao(p) : this.ao)); this.M.push(m[0] / 8 * 255, m[1] * 255, m[2] * 255, 0); }
  }
  fan(ring, cen, col, m) { cen[3] ??= ring[0][3]; super.fan(ring, cen, col, m); }
}

const THIGH = .478, SHIN = .488, SHOULDER = .496, UPPER = .292, FORE = .268, ANKLE = [0, .088, .050], BALL = .185, SOLE = 1 / Math.hypot(FEET.toe[1] - FEET.heel[1], FEET.toe[2] - FEET.heel[2]);
const UP = [0, (FEET.toe[1] - FEET.heel[1]) * SOLE, (FEET.toe[2] - FEET.heel[2]) * SOLE], OFF = [0, UP[2], -UP[1]];      // along the foot board, and away from it

/** A ring round a bone's own +z (limbs) or, lying, round +y (the body). f: what makes folds, by the corner's number. */
const ring = (bone, z, rx, ry, n = 8, { x = 0, y = 0, f = 0, turn = .5 } = {}) => Array.from({ length: n }, (_, k) => { const a = (k + turn) / n * 6.283, q = 1 + (k % 2 ? f : -f); return [x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q, z, BONE[bone]]; });
const flat = (bone, y, a, front, back, n = 10, { z = 0, f = 0, x = 0 } = {}) => Array.from({ length: n }, (_, k) => { const t = (k + .5) / n * 6.283, c = Math.cos(t), s = Math.sin(t), q = 1 + (k % 2 ? f : -f); return [x + c * a * q, y, z + s * (s > 0 ? front : back) * q, BONE[bone]]; });

function body(B, C) {
  const shirt = C.shirt, m = C.m, fold = mul(shirt, .86);
  B.loft([flat("pelvis", -.088, .135, .10, .125), flat("pelvis", -.055, .180, .130, .152), flat("pelvis", .02, .176, .128, .140), flat("pelvis", .085, .150, .108, .112)], C.shorts, [1, 0]);
  // the shirt hangs loose over the shorts, creases at the waist and is stretched over the shoulders
  B.loft([flat("pelvis", .036, .192, .138, .152, 12, { f: .035 }).map(p => [p[0], p[1] + Math.max(0, p[2]) * .26, p[2], p[3]]), flat("pelvis", .085, .176, .132, .134, 12, { f: -.035 }), flat("waist", .0, .166, .124, .122, 12, { f: .035 }), flat("ribs", -.035, .182, .134, .126, 12), flat("ribs", .045, .196, .142, .130, 12), flat("chest", -.005, .206, .142, .132, 12, { z: -.004 }), flat("chest", .058, .202, .124, .122, 12, { z: -.008 }), flat("chest", .096, .158, .104, .108, 12, { z: -.007 }), flat("chest", .128, .102, .084, .086, 12, { z: -.004 }), flat("neck", -.010, .080, .074, .076, 12)],
    [fold, shirt, shirt, C.band, shirt, shirt, shirt, shirt, shirt], [0, 0], m);
  B.loft([flat("neck", -.018, .082, .078, .078, 12), flat("neck", .012, .074, .068, .072, 12)], C.band, [0, 0], m);
  B.loft([flat("neck", -.03, .066, .062, .062, 8), flat("neck", .035, .060, .058, .060, 8), flat("head", .066, .060, .056, .054, 8)], C.skinD, [0, 0]);
}

function arm(B, s, C) {
  const b = n => n + s, skin = C.skin, m = C.m, chest = Array.from({ length: 8 }, (_, k) => { const a = (k + .5) / 8 * 6.283; return [s * .120, .020 + Math.sin(a) * .074, -.004 + Math.cos(a) * .094, BONE.chest]; });
  // the ring on the chest is written the way the rings of the arm run, so that the sleeve does not twist
  B.loft([chest, ring(b("shoulder"), .008, .071, .062), ring(b("upper"), .058, .070, .066), ring(b("upper"), .120, .069, .066, 8, { f: .02 }), ring(b("upper"), .168, .070, .067, 8, { f: .04 })], C.shirt, [0, 0], m);
  B.loft([ring(b("upper"), .160, .0715, .0685, 8, { f: .04 }), ring(b("upper"), .184, .0715, .0685, 8, { f: .04 }), ring(b("upper"), .184, .052, .050)], C.band, [0, 0], m);
  B.loft([ring(b("upper"), .130, .050, .050), ring(b("upper"), .215, .0475, .049), ring(b("elbow"), 0, .040, .044), ring(b("fore"), .060, .046, .044), ring(b("fore"), .130, .042, .039), ring(b("fore"), .225, .030, .027), ring(b("wrist"), 0, .0285, .0245)], skin, [0, 1]);
  hand(B.on(b("hand")), C);
}
/** x along the handle to its end, y up, +z away from the body: a palm behind the handle, four fingers over it, the thumb on its end. */
function hand(B, C) {
  const box = (x0, x1, y0, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
  B.loft([box(-.026, .026, -.004, .040, -.068), box(-.040, .040, -.014, .046, -.036), box(-.043, .043, .012, .052, .000)], C.skin, [1, 1]);
  for (let i = 0; i < 4; i++) {
    const x0 = -.043 + i * .0218, x1 = x0 + .0198, l = [0, .004, .003, -.004][i], P = [[.040, -.004, .018], [.034, .030, .017], [.004, .042 + l, .016], [-.028, .026 + l, .015], [-.036, .002, .013]];      // height, forward, thickness
    const rings = P.map(([y, z, t], k) => { const d = norm(sub([0, ...P[Math.min(4, k + 1)].slice(0, 2)], [0, ...P[Math.max(0, k - 1)].slice(0, 2)])), n = [0, -d[2] * t * .5, d[1] * t * .5]; return [[x0, y + n[1], z + n[2]], [x1, y + n[1], z + n[2]], [x1, y - n[1], z - n[2]], [x0, y - n[1], z - n[2]]]; });
    B.loft(rings, i % 2 ? C.skin : mul(C.skin, .94), [0, 1]);
  }
  B.tube([[.030, .014, -.040], [.072, .010, -.034], [.104, .004, -.006], [.104, .002, .014]], [.017, .016, .0145, .011], 5, C.skin, [1, 1]);
}

function leg(B, s, C) {
  const b = n => n + s;
  B.loft([ring("pelvis", .0, .086, .098, 8, { x: s * .088, y: -.004 }).map(p => [p[0], p[1], .035, p[3]]), ring(b("thigh"), .070, .100, .100), ring(b("thigh"), .170, .098, .096, 8, { f: .015 }), ring(b("thigh"), .262, .096, .094, 8, { f: .04 }), ring(b("thigh"), .262, .078, .076)], C.shorts, [1, 0]);
  B.loft([ring(b("thigh"), .20, .080, .080), ring(b("thigh"), .330, .071, .074), ring(b("thigh"), .430, .058, .062), ring(b("knee"), 0, .055, .064, 8, { y: .004 }), ring(b("shin"), .065, .052, .056), ring(b("shin"), .150, .058, .062, 8, { y: -.012 }), ring(b("shin"), .250, .054, .056, 8, { y: -.012 }), ring(b("shin"), .370, .040, .041)], C.skin, [0, 0]);
  B.loft([ring(b("shin"), .318, .0505, .0520, 8, { y: -.004 }), ring(b("shin"), .336, .0505, .0520, 8, { y: -.004 }), ring(b("shin"), .354, .0480, .0490, 8, { y: -.003 }), ring(b("shin"), .372, .0465, .0475), ring(b("shin"), .440, .041, .043), ring(b("foot"), .050, .042, .046).map((p, k, a) => { const q = (k + .5) / a.length * 6.283; return [Math.cos(q) * .040, .070, .046 - Math.sin(q) * .046, p[3]]; })], [C.socks, C.shoes, C.socks, C.socks, C.socks], [1, 0]);
}
/** Shoe: heel at the origin, sole along +z, the leg going up along +y. */
function shoe(B, s, C) {
  B.on("foot" + s); const w = [[-.030, .022], [-.012, .034], [.060, .036], [.120, .040], [.190, .048], [.245, .042], [.285, .020]], h = [.050, .074, .084, .070, .052, .042, .026], lean = z => s * .10 * z;
  const sole = (y, k = 1) => w.map(([z, x]) => [z, x * k, y]), cut = ([z, x], y0, y1, i) => [[-x, y0, z], [-x * .96, lerp(y0, y1, .6), z], [-x * .52, y1, z], [x * .52, y1, z], [x * .96, lerp(y0, y1, .6), z], [x, y0, z]].map(p => [p[0] + lean(z), p[1], p[2]]);
  B.loft(w.map((q, i) => cut(q, .016, h[i], i)), [C.shoes, C.shoes, C.shoes, C.shoes, mix3(C.shoes, C.white, .0), C.shoes], [1, 1]);
  B.loft(w.map(([z, x]) => { const e = x + .005; return [[-e, 0, z], [e, 0, z], [e, .020, z], [-e, .020, z]].map(p => [p[0] + lean(z), p[1], p[2]]); }), C.white, [1, 1]);
  for (const [z, y] of [[.112, .076], [.158, .066]]) { const e = .0455, r = d => [[-e, .018, z + d], [-e * .98, y * .66, z + d], [-e * .54, y + .003, z + d], [e * .54, y + .003, z + d], [e * .98, y * .66, z + d], [e, .018, z + d]].map(p => [p[0] + lean(z), p[1], p[2]]); B.loft([r(-.012), r(.012)], C.band, [0, 0], [0, 0, 0], false); }
}

function head(B, C) {   // the neck joint at the origin, facing +z
  B.on("head"); const dark = hex("#2b1c1c"), n = 12, r = (y, a, f, b, z = .012, bone = "head") => flat(bone, y, a, f, b, n, { z });
  B.loft([r(.056, .052, .068, .040), r(.076, .073, .099, .062), r(.112, .095, .111, .094), r(.168, .106, .113, .112), r(.232, .108, .110, .122), r(.300, .104, .104, .120), r(.350, .080, .080, .094)], C.skin, [1, 1]);
  const at = (x, y, z) => [x, y, z + .012], blush = [C.skin[0] * 1.06, C.skin[1] * .74, C.skin[2] * .68];
  // how far forward the face is at x, so that what is drawn on it lies on its facets
  const front = (x, a = .107, f = .111) => { x = Math.abs(x); return .012 + (x < .259 * a ? .966 * f : x < .707 * a ? lerp(.966, .707, (x / a - .259) / .448) * f : lerp(.707, .259, (x / a - .707) / .259) * f); };
  // nose, ears, cheeks
  for (const s of [-1, 1]) B.tri(at(s * .021, .166, .108), at(0, .222, .106), at(0, .172, .146), s > 0 ? C.skin : mul(C.skin, .93)); B.tri(at(-.021, .166, .108), at(.021, .166, .108), at(0, .172, .146), C.skinD);
  for (const s of [-1, 1]) { B.ico(at(s * .110, .192, -.010), [.016, .034, .024], 1, 0, C.skin); B.ico(at(s * .120, .192, -.004), [.008, .020, .013], 0, 0, C.skinD); const q = (x, y) => [x, y, front(x) + .0025]; for (let k = 0; k < 6; k++) { const p = a => q(s * .064 + Math.cos(a) * .0165, .150 + Math.sin(a) * .013); B.tri(q(s * .064, .150), p(k * 1.047), p((k + 1) * 1.047), blush); } }
  // brows and eyes. The eyes hang on a bone of their own, which can close them, and so does the mouth
  for (const s of [-1, 1]) B.loft([[[s * .022, .254], [s * .022, .264]], [[s * .043, .263], [s * .043, .274]], [[s * .066, .255], [s * .066, .262]]].map(([a, b], i) => { const z = front(a[0]) - .002; return [[a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z + .009], [a[0], a[1], z + .009]]; }), C.hair, [1, 1]);
  B.on("eyes"); for (const s of [-1, 1]) { const e = (x, y, k, z) => [s * .042 + x * k, y * k, front(s * .042 + x * k) + z - .003], O = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = (i + .5) / 8 * 6.283; return [Math.cos(a) * .0165, Math.sin(a) * .0235]; }); for (let i = 0; i < 8; i++) { const p = O[i], q = O[(i + 1) % 8]; B.tri(e(0, 0, 1, .006), e(...p, 1, .005), e(...q, 1, .005), dark); } B.quad(e(-.002, .004, 1, .008), e(.007, .004, 1, .008), e(.007, .013, 1, .008), e(-.002, .013, 1, .008), C.white, [.4, 0, 0]); }
  B.on("mouth"); { const lip = hex("#a4503f"), P = [[-.034, .009], [-.016, -.003], [.016, -.003], [.034, .009]], Q = [[-.034, .011], [-.016, .0045], [.016, .0045], [.034, .011]], z = x => front(x, .097, .110) + .003; for (let i = 0; i < 3; i++) B.quad([...P[i], z(P[i][0])], [...P[i + 1], z(P[i + 1][0])], [...Q[i + 1], z(Q[i + 1][0])], [...Q[i], z(Q[i][0])], lip); }
  // hair under the cap: down to the neck behind, a strand before each ear, a few over the forehead
  B.on("head"); const hair = (y, a, f, b, z = 0) => r(y, a, f, b, z);
  B.loft([hair(.118, .080, -.050, .098, -.004), hair(.165, .108, -.018, .124, -.004), hair(.225, .116, -.006, .134, -.002), hair(.290, .115, .020, .134, 0)], C.hair, [1, 1]);
  for (const s of [-1, 1]) B.loft([[at(s * .098, .285, .074), at(s * .118, .285, .040), at(s * .118, .285, -.020), at(s * .096, .285, -.020)], [at(s * .101, .232, .062), at(s * .116, .232, .036), at(s * .120, .235, -.030), at(s * .100, .235, -.030)], [at(s * .104, .186, .040), at(s * .113, .186, .028), at(s * .116, .215, -.030), at(s * .100, .215, -.030)], [at(s * .102, .150, .034), at(s * .107, .150, .028), at(s * .110, .168, .014), at(s * .100, .168, .014)]], C.hair, [0, 1]);
  // the cap: six panels, a button, a bent peak
  const cap = (y, a, f, b) => r(y, a, f, b, .004), panel = i => (Math.floor(i / 2) % 2 ? C.cap : mul(C.cap, .93));
  { const R4 = [cap(.284, .121, .124, .134), cap(.326, .121, .124, .132), cap(.368, .104, .106, .112), cap(.398, .068, .070, .074)], top = [0, .410, .002]; for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.tri(R4[k][i], R4[k][j], R4[k + 1][j], panel(i), C.m); B.tri(R4[k][i], R4[k + 1][j], R4[k + 1][i], panel(i), C.m); } for (let i = 0; i < n; i++) B.tri(R4[3][i], R4[3][(i + 1) % n], top, panel(i), C.m); B.ico(top, [.013, .009, .013], 0, 0, C.brim, C.m); B.loft([cap(.279, .123, .126, .136), cap(.299, .1235, .1265, .1365)], C.brim, [0, 0], C.m); }
  { const X = [-1, -.62, -.22, .22, .62, 1], a = X.map(x => at(x * .108, .294 - .010 * x * x, .118 * Math.sqrt(1 - x * x * .62) - .008)), b = X.map(x => at(x * .094, .284 - .026 * x * x, .118 + .092 * Math.sqrt(1 - x * x * .80))); for (let i = 0; i < 5; i++) for (const d of [0, -.009]) { const q = p => add(p, [0, d, d ? -.002 : 0]); B.tri(q(a[i]), q(a[i + 1]), q(b[i + 1]), d ? mul(C.brim, .6) : C.brim, C.m); B.tri(q(a[i]), q(b[i + 1]), q(b[i]), d ? mul(C.brim, .6) : C.brim, C.m); } for (let i = 0; i < 5; i++) B.quad(b[i], b[i + 1], add(b[i + 1], [0, -.009, -.002]), add(b[i], [0, -.009, -.002]), mul(C.brim, .8), C.m); }
  // longer hair: loose to the shoulders, or tied back through the cap. Both swing a little
  if (C.style === "long") B.loft([hair(.285, .120, .030, .136), hair(.215, .124, .020, .144, -.002), hair(.130, .124, .006, .150, -.004), ...[[.0, .120, -.012, .080], [-.085, .112, -.020, .070], [-.150, .084, -.030, .040]].map(([y, a, f, b]) => flat("tail1", y, a, f, b, n, { z: .055, f: .03 }))], [C.hair, C.hair, C.hair, mul(C.hair, .92), C.hair], [1, 1]);
  if (C.style === "tied") { B.loft([ring("head", 0, .024, .024, 6).map(p => [p[0], .300 + p[1], -.128, p[3]]), ring("head", 0, .026, .026, 6).map(p => [p[0], .296 + p[1], -.152, p[3]])], C.brim, [1, 1]); B.loft([ring("tail1", -.01, .024, .024, 6), ring("tail1", .055, .050, .044, 6), ring("tail2", .0, .056, .046, 6), ring("tail2", .090, .042, .034, 6), ring("tail2", .165, .010, .010, 6)], [C.hair, mul(C.hair, 1.12), C.hair, mul(C.hair, .9)], [1, 1]); }
}

/** A seat shaped like the one who sits on it, on four wheels. */
function seat(B, C, W) {
  B.on("seat"); const n = 12, P = Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * 6.283, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** .7 * .158, Math.sign(s) * Math.abs(s) ** .7 * .120 - (Math.abs(c) < .3 && s > 0 ? .022 : 0)]; }), r = (y, k, d = 0) => P.map(([x, z]) => [x * k, y + (z < 0 ? .016 * k : 0) - d * (1 - Math.abs(x) / .158), z * k]);
  B.loft([r(-.026, .80), r(-.014, .98), r(.002, 1), r(.004, .90), r(-.010, .55)], [W.dark, W.mid, W.light, W.light], [1, 1], [0, .15, 0]);
  for (const z of [-.075, .075]) { B.tube([[-.128, -.040, z], [.128, -.040, z]], .008, 4, C.steel, [1, 1]); for (const s of [-1, 1]) { const w = x => Array.from({ length: 8 }, (_, k) => [s * x, -.044 + Math.cos(k * .785) * .025, z + Math.sin(k * .785) * .025]); B.loft([w(.098), w(.118)], C.grip, [1, 1]); B.box([s * .092, -.030, z], [.008, .034, .034], C.steel); } }
}
/** A lock: +z along the oar outward, x toward the bow, the pin at the origin. */
function lock(B, s, C) {
  B.on("lock" + s); const g = [0, .15, 0], tube = (y, r) => Array.from({ length: 7 }, (_, k) => [Math.cos(k / 7 * 6.283) * r, y, Math.sin(k / 7 * 6.283) * r]);
  B.loft([tube(-.058, .022), tube(.062, .022)], C.lock, [1, 1], g); B.box([-.052, -.047, 0], [.100, .016, .060], C.lock, 0, g); B.loft([[[-.092, -.052, -.030], [-.106, -.052, -.026], [-.106, -.052, .026], [-.092, -.052, .030]], [[-.090, .036, -.024], [-.102, .036, -.020], [-.102, .036, .020], [-.090, .036, .024]]], C.lock, [1, 1], g); B.box([-.050, .046, 0], [.112, .013, .026], C.steel, 0, [0, .3, 0]); B.ico([-.100, .058, 0], .017, 0, 0, C.collar);
}

// ---- how the body moves
/** Where the middle joint of a limb of two lengths goes, bending toward pole. */
function joint(a, b, l1, l2, pole) {
  const ab = sub(b, a), d = Math.min(Math.hypot(...ab), l1 + l2 - .001), u = norm(ab), x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = norm(sub(pole, mul(u, pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2])));
  return add(a, add(mul(u, x), mul(p, h)));
}
const ease = t => t * t * (3 - 2 * t);
/** One side of the oar: the pin it turns on, which way it points (d, from the handle to the blade), where the hand and the wrist are. z: how far the hand is from the pin, 1 = a whole inner arm; dip: how steeply it goes down to the blade. */
function hold(z, dip, wrist) {
  const x = Math.sqrt(1 - z * z - dip * dip), d = [x, -dip, -z], l = Math.hypot(x, z), out = [x / l, 0, -z / l], bow = [-z / l, 0, -x / l], at = add(LOCK, mul(bow, -.050)), hand = sub(at, mul(d, INBOARD));
  return { d, out, bow, at, hand, wrist: add(hand, wrist) };
}
/** Body for a moment in the stroke: 0 = reaching forward, 1 = pull finished, 2 = forward again. Legs, back, arms; and on the way forward arms, back, legs. */
export function pose(u) {
  let legs, back, arms, lift, feather;
  u = ((u % 2) + 2) % 2;
  if (u <= 1) { legs = smooth(-.06, .60, u) * 1.02 - .02; legs = clamp(legs); back = smooth(.20, .86, u); arms = smooth(.54, 1, u); lift = (1 - smooth(0, .08, u)) * .55 + smooth(.955, 1, u) * .5; feather = smooth(.965, 1, u) * .5; }
  else { const r = u - 1; arms = 1 - smooth(0, .30, r); back = 1 - smooth(.10, .50, r); legs = 1 - ease(clamp((r - .28) / .72)); lift = r < .5 ? lerp(.5, 1, smooth(0, .10, r)) : lerp(1, .55, smooth(.80, 1, r)); feather = lerp(.5, 1, smooth(0, .10, r)) * (1 - smooth(.74, .94, r)); }
  const hip = [0, .372, lerp(.305, -.180, legs)], bow = lerp(.44, -.40, back), tilt = lerp(.14, -.36, back), lean = (bow + tilt) / 2;      // bow: the upper back; tilt: the hips
  const spine = [0, Math.cos(lean), Math.sin(lean)], chest = [0, -Math.sin(lean), Math.cos(lean)], neck = add(hip, add(mul(spine, .640), mul(chest, .012 + .02 * Math.max(0, bow))));
  // the arms stay long until the back has done its work: the hands are where straight arms let them be
  const reach = lerp(.050, -.035, arms), shoulder = add(hip, add(mul(spine, SHOULDER), mul(chest, reach))), long = UPPER + FORE - .006, dip = (LOCK[1] - lerp(-.085, .205, lift)) / HEART, wrist = [-.004, .020 - .016 * feather, -.066];
  let a = -.75, b = .90; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (Math.hypot(...sub(hold(m, dip, wrist).wrist, [.186, shoulder[1], shoulder[2]])) < long) a = m; else b = m; }
  const grip = hold(lerp(a, -.61, arms), dip, wrist);      // and then the arms bring them to the ribs
  return { hip, lean, bow, tilt, spine, chest, neck, shoulder, handZ: grip.hand[2], handY: grip.hand[1], feather, lift, legs, back, arms, grip };
}

/** One shape for everything that moves. empty: nobody aboard; only seat, shoes, locks and pennant. */
export class Crew {
  constructor(C, empty) { this.empty = empty; this.M = new Float32Array(NAMES.length * 12); this.ticks = 60; this.swing = 0; this.swung = 0; this.was = null; this.build(C); }
  build(C) {
    const B = new Skin(); B.jit = .018;
    if (!this.empty) { body(B, C); head(B, C); for (const s of [-1, 1]) { arm(B, s, C); leg(B, s, C); } }
    for (const s of [-1, 1]) { shoe(B, s, C); lock(B, s, C); }
    seat(B, C, woods(C)); B.on("flag"); flag(B, C);
    this.L = new Float32Array(B.P); this.J = new Uint8Array(B.J); this.data = B.pack(); this.data.nrm = new Int8Array(this.data.nrm.length);
  }
  /** Take over the shape's own arrays, to write in them at every step. */
  hang(g) { this.P = g.attributes.position; this.N = g.attributes.nrm; this.P.setUsage(DynamicDrawUsage); this.N.setUsage(DynamicDrawUsage); this.away = null; this.g = g; }
  /** For a line drawn round the figure: which way is out, at every corner, kept true while it moves. */
  outline() {
    const { L, J } = this, n = J.length, out = this.out = new Float32Array(n * 3), round = new Set(["pelvis", "waist", "ribs", "chest", "neck"].map(k => BONE[k])), ball = new Set([BONE.head, BONE.eyes, BONE.mouth, BONE.seat]);
    for (let i = 0; i < n; i++) { const p = [L[i * 3], L[i * 3 + 1], L[i * 3 + 2]], v = norm(ball.has(J[i]) ? sub(p, J[i] === BONE.head ? [0, .22, 0] : [0, 0, 0]) : round.has(J[i]) ? [p[0], 0, p[2]] : [p[0], p[1], 0]); out.set(v, i * 3); }
    this.away = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage); this.g.setAttribute("away", this.away);
  }
  put(name, o, X, Y, Z) { const m = this.M, i = BONE[name] * 12; m[i] = X[0]; m[i + 1] = X[1]; m[i + 2] = X[2]; m[i + 3] = Y[0]; m[i + 4] = Y[1]; m[i + 5] = Y[2]; m[i + 6] = Z[0]; m[i + 7] = Z[1]; m[i + 8] = Z[2]; m[i + 9] = o[0]; m[i + 10] = o[1]; m[i + 11] = o[2]; }
  /** Stand a bone at o with its +z along z and its +y as near to up as can be. side -1: its x the other way round. */
  aim(name, o, z, up, side = 1) { const Z = norm(z), X = norm(cross(up, Z)); this.put(name, o, mul(X, side), cross(Z, X), Z); }

  /** p: from pose(). gaze: how far the head is turned. */
  set(p, gaze) {
    this.ticks++; const t = this.ticks, { hip, tilt, bow } = p, X = [1, 0, 0], at = (a, o) => this.put(o, a.o, X, a.Y, a.Z);
    // the back: five pieces, each leaning a little more than the one below
    const seg = [["pelvis", 0, 0], ["waist", .155, .30], ["ribs", .160, .62], ["chest", .115, .88], ["neck", .165, 1]]; let o = hip; const spots = {};
    for (const [name, up, k] of seg) { const q = lerp(tilt, bow, k), Y = [0, Math.cos(q), Math.sin(q)], Z = [0, -Math.sin(q), Math.cos(q)]; o = add(o, mul(Y, up)); spots[name] = { o, Y, Z }; at(spots[name], name); }
    const nod = bow * .30 - .02, c = Math.cos(gaze), s = Math.sin(gaze), Z = norm([s, -Math.sin(nod) - .02, c]), HX = norm(cross([0, 1, 0], Z)), HY = cross(Z, HX), H = add(spots.neck.o, mul(spots.neck.Y, -.010)), from = (x, y, z) => add(H, add(add(mul(HX, x), mul(HY, y)), mul(Z, z)));
    this.put("head", H, HX, HY, Z); const blink = t % 211 < 7 || t % 733 < 6 ? .12 : 1, puff = 1 + 1.6 * smooth(.55, 1, p.arms);
    this.put("eyes", from(0, .206, 0), HX, mul(HY, blink), Z); this.put("mouth", from(0, .122, 0), mul(HX, lerp(1, .7, smooth(.55, 1, p.arms))), mul(HY, puff), Z);
    // hair that hangs comes a moment later than the head
    const v = this.was === null ? 0 : H[2] - this.was; this.was = H[2]; this.swing += (clamp(v * 14, -.6, .6) - this.swing) * .12; const w = this.swing * .9 + Math.sin(t * .03) * .04;
    if (this.L) { const tail = norm([Math.sin(t * .021) * .05 - s * .4, -.75 + w * .5, -.5 - w]), low = norm([Math.sin(t * .021 + 1) * .07 - s * .1, -1, -.10 - w * 1.4]); if (this.tied) { this.aim("tail1", from(0, .296, -.150), tail, HY); this.aim("tail2", add(from(0, .296, -.150), mul(tail, .110)), low, HY); } else { const Y = norm(add([0, 1, 0], [0, 0, w * .4])), Z2 = norm(cross(HX, Y)); this.put("tail1", from(0, .055, -.095), HX, Y, Z2); } }
    this.put("seat", [0, .268, hip[2] - .035], X, [0, 1, 0], [0, 0, 1]);
    for (const e of [-1, 1]) {
      const g = p.grip, m = q => [e * q[0], q[1], q[2]], hand = m(g.hand), wrist = m(g.wrist), d = m(g.d);
      this.put("lock" + e, m(LOCK), m(g.bow), [0, 1, 0], m(g.out));
      const sh = add(p.shoulder, [e * .186, 0, 0]), el = joint(sh, wrist, UPPER, FORE, [e * .62, -.80, -.20]), a = norm(sub(el, sh)), b = norm(sub(wrist, el)), up = [0, 1, .01];
      this.aim("shoulder" + e, sh, norm(add([e * .9, .05, 0], a)), [0, 1, .02], e); this.aim("upper" + e, sh, a, up, e); this.aim("elbow" + e, el, add(a, b), up, e); this.aim("fore" + e, el, b, up, e);
      const inner = mul(d, -1), fwd = norm(cross(inner, cross([0, .25, 1], inner))), top = cross(fwd, inner), Y = top[1] < 0 ? mul(top, -1) : top; this.aim("wrist" + e, wrist, add(b, fwd), up, e); this.put("hand" + e, hand, inner, Y, fwd);
      // the heel comes up a little when the knees are high
      const f = .30 * (1 - p.legs) ** 1.5, cf = Math.cos(f), sf = Math.sin(f), along = add(mul(UP, cf), mul(OFF, -sf)), off = add(mul(OFF, cf), mul(UP, sf)), ball = add(add([e * FEET.x, FEET.heel[1], FEET.heel[2]], mul(UP, BALL)), mul(OFF, .002)), heel = sub(ball, mul(along, BALL)); this.put("foot" + e, heel, X, off, along);
      const an = add(heel, add(mul(off, ANKLE[1]), mul(along, ANKLE[2]))), hp = add(hip, add(mul(spots.pelvis.Z, .02), [e * .092, -.008, 0])), wide = [e * lerp(.30, .10, p.legs), 1, .1], kn = joint(hp, an, THIGH, SHIN, wide), c1 = norm(sub(kn, hp)), c2 = norm(sub(an, kn));
      this.aim("thigh" + e, hp, c1, wide, 1); this.aim("knee" + e, kn, add(c1, c2), wide, 1); this.aim("shin" + e, kn, c2, wide, 1); this.aim("ankle" + e, an, c2, wide, 1);
    }
  }
  bend() {
    const { M, L, J, away, out } = this, P = this.P.array, N = this.N.array, n = J.length;
    for (let i = 0, k = 0; i < n; i++, k += 3) { const b = J[i] * 12, x = L[k], y = L[k + 1], z = L[k + 2]; P[k] = M[b] * x + M[b + 3] * y + M[b + 6] * z + M[b + 9]; P[k + 1] = M[b + 1] * x + M[b + 4] * y + M[b + 7] * z + M[b + 10]; P[k + 2] = M[b + 2] * x + M[b + 5] * y + M[b + 8] * z + M[b + 11]; }
    for (let k = 0, q = 0; k < n * 3; k += 9, q += 12) {      // flat: one direction for each triangle
      const ax = P[k + 3] - P[k], ay = P[k + 4] - P[k + 1], az = P[k + 5] - P[k + 2], bx = P[k + 6] - P[k], by = P[k + 7] - P[k + 1], bz = P[k + 8] - P[k + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = 127 / (Math.sqrt(x * x + y * y + z * z) || 1); x *= l; y *= l; z *= l;
      N[q] = N[q + 4] = N[q + 8] = x; N[q + 1] = N[q + 5] = N[q + 9] = y; N[q + 2] = N[q + 6] = N[q + 10] = z;
    }
    if (away) { const A = away.array; for (let i = 0, k = 0; i < n; i++, k += 3) { const b = J[i] * 12, x = out[k], y = out[k + 1], z = out[k + 2]; A[k] = M[b] * x + M[b + 3] * y + M[b + 6] * z; A[k + 1] = M[b + 1] * x + M[b + 4] * y + M[b + 7] * z; A[k + 2] = M[b + 2] * x + M[b + 5] * y + M[b + 8] * z; } away.needsUpdate = true; }
    this.P.needsUpdate = this.N.needsUpdate = true;
  }
}
