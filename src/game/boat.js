// The boat and the rower. The rower is jointed: legs, back, arms and oars follow the stroke in the order a
// real one does, legs then back then arms on the pull, and the reverse on the way forward.
// Frame: metres, +z = stern (the way the rower faces), -z = bow (the way the boat goes), water at y = 0.
import { Group, Mesh, Vector3 } from "../../lib/three.module.min.js";
import { Builder, add, clamp, cross, hex, lerp, mix3, mul, norm, seed, smooth, sub } from "./maths.js";

export const BOAT_SCALE = 1.58;
const BOW = -3.42;                    // where a lantern or pennant stands
// Everything that can be dressed has its own name (see looks.js); this is the boat as it was built.
const BUILT = {
  hull: "#fff0d9", stripe: "#f0503a", bands: null, shine: 0, deck: "#cf8443", deckD: "#9c5a31",
  shaft: "#e7a657", grip: "#26406b", collar: "#f0503a", blade: "#f0503a", tip: "#fff8ef",
  shirt: "#f0503a", band: "#fff8ef", shorts: "#26406b", cap: "#fff8ef", brim: "#f0503a", shoes: "#f0503a", socks: "#fff8ef", glow: 0,
  skin: "#e2a077", hair: "#4a2b22", style: "short", bow: null, bowCol: "#ffb545", bowMetal: "#5b4636", wake: null,
};
const FIXED = { navy: hex("#26406b"), steel: hex("#dbe4ea"), white: hex("#fff8ef") };
let C;
function colours(look) {
  const o = { ...BUILT, ...look };
  C = { ...FIXED, ...o }; for (const k in o) if (typeof o[k] === "string" && o[k][0] === "#") C[k] = hex(o[k]);
  C.skinD = o.skin === BUILT.skin ? hex("#c9845f") : mul(C.skin, .74); C.m = [C.glow, 0, 0];      // m: how much the clothes shine by themselves
}
colours();
const LOCK = [.88, .455, .34], INBOARD = .79;
const THIGH = .483, SHIN = .558, TORSO = .54, UPPER = .30, FORE = .30, ANKLE = [.105, .26, .84];

function hull(B, look) {
  const Z0 = -3.65, Z1 = 2.4, zs = Array.from({ length: 19 }, (_, i) => lerp(Z0, Z1, i / 18));
  const sec = z => { const t = (z + .625) / 3.03, a = Math.abs(t); return { b: .345 * Math.pow(Math.max(0, 1 - Math.pow(a, 2.7)), .85) + .012, yg: .235 + (t < 0 ? .10 * a * a * a : -.075 * a * a), kl: -.12 + (t < 0 ? .22 : .19) * a ** 5 }; };
  const ring = z => { const { b, yg, kl } = sec(z); return [[b, yg, z], [b * .97, yg - .075, z], [b * .72, kl + .06, z], [0, kl, z], [-b * .72, kl + .06, z], [-b * .97, yg - .075, z], [-b, yg, z]]; };
  for (let i = 0; i < 18; i++) { const a = ring(zs[i]), b = ring(zs[i + 1]); for (let k = 0; k < 6; k++) B.quad(a[k], a[k + 1], b[k + 1], b[k], k === 0 || k === 5 ? C.stripe : C.bands && i % 4 === 1 ? C.bands : C.hull, [0, .5 + C.shine, 0]); }
  const c0 = -.86, c1 = 1.32, light = mix3(C.deck, look.deck ? mul(C.deck, 1.5) : hex("#e9a85f"), .4);
  const deck = (za, zb) => { for (let i = 0; i < 6; i++) { const p = lerp(za, zb, i / 6), q = lerp(za, zb, (i + 1) / 6), A = sec(p), D = sec(q), rA = .055 * (1 - Math.abs(p) / 5), rD = .055 * (1 - Math.abs(q) / 5); for (const s of [-1, 1]) B.quad([s * A.b, A.yg, p], [0, A.yg + rA, p], [0, D.yg + rD, q], [s * D.b, D.yg, q], i % 2 ? C.deck : light, [0, .5, 0]); } };
  deck(Z0, c0); deck(c1, Z1);
  B.ao = .8;
  for (let i = 0; i < 5; i++) {
    const p = lerp(c0, c1, i / 5), q = lerp(c0, c1, (i + 1) / 5), A = sec(p), D = sec(q);
    for (const s of [-1, 1]) { B.quad([s * A.b, A.yg, p], [s * A.b * .8, A.yg + .05, p], [s * D.b * .8, D.yg + .05, q], [s * D.b, D.yg, q], C.deck); B.quad([s * A.b * .8, A.yg + .05, p], [s * A.b * .6, .06, p], [s * D.b * .6, .06, q], [s * D.b * .8, D.yg + .05, q], C.deckD); }
    B.quad([-A.b * .6, .06, p], [A.b * .6, .06, p], [D.b * .6, .06, q], [-D.b * .6, .06, q], mul(C.deckD, .8));
  }
  for (const z of [c0, c1]) { const A = sec(z); B.quad([-A.b * .8, A.yg + .05, z], [A.b * .8, A.yg + .05, z], [A.b * .6, .06, z], [-A.b * .6, .06, z], C.deckD); }
  B.ao = 1;
  B.ico([0, .36, Z0 + .02], .045, 0, 0, C.stripe);
  for (const s of [-1, 1]) {
    B.box([s * .11, .2, .0], [.03, .03, 1.2], C.steel);
    const L = [s * LOCK[0], LOCK[1], LOCK[2]], g = [0, .6, 0];
    B.tube([[s * .31, .29, .02], [s * .62, .37, .24], [L[0], L[1] - .06, L[2]]], .021, 5, C.steel, [1, 1], g); B.tube([[s * .31, .29, .74], [s * .62, .37, .46], [L[0], L[1] - .06, L[2]]], .021, 5, C.steel, [1, 1], g); B.tube([[s * .30, .29, -.42], [L[0], L[1] + .02, L[2] - .02]], .014, 4, C.steel, [1, 1], g);
    B.tube([[L[0], L[1] - .1, L[2]], [L[0], L[1] + .09, L[2]]], .03, 6, C.navy, [1, 1]);
    const f = [s * ANKLE[0], ANKLE[1], ANKLE[2]];           // shoes stay put
    B.loft([[[f[0] - .045, f[1] - .07, f[2] - .05], [f[0] + .045, f[1] - .07, f[2] - .05], [f[0] + .045, f[1] + .03, f[2] - .03], [f[0] - .045, f[1] + .03, f[2] - .03]], [[f[0] - .052, f[1] - .02, f[2] + .06], [f[0] + .052, f[1] - .02, f[2] + .06], [f[0] + .046, f[1] + .09, f[2]], [f[0] - .046, f[1] + .09, f[2]]], [[f[0] - .045, f[1] + .13, f[2] + .13], [f[0] + .045, f[1] + .13, f[2] + .13], [f[0] + .04, f[1] + .17, f[2] + .08], [f[0] - .04, f[1] + .17, f[2] + .08]]], C.shoes, [1, 1]);
  }
  B.quad([-.2, .1, .86], [.2, .1, .86], [.2, .42, 1.06], [-.2, .42, 1.06], C.white);
}
// The oar lies along +z from its lock: handle at -INBOARD, blade far out. +y is the blade's upper edge.
function oar(B, s) {
  const at = t => [0, 0, t], g = [0, .4, 0], H = -INBOARD;
  B.tube([at(H - .05), at(H + .17)], [.029, .027], 6, C.grip, [1, 1]); B.tube([at(H + .17), at(-.05), at(1.25)], [.024, .026, .019], 6, C.shaft, [1, 1], g); B.tube([at(-.09), at(.05)], .036, 6, C.collar, [1, 1]);
  const bl = [[1.14, .018], [1.24, .10], [1.42, .135], [1.80, .125], [1.83, -.02], [1.80, -.165], [1.45, -.145], [1.24, -.07], [1.14, -.018]], F = z => bl.map(([t, v]) => [z + .03 * ((t - 1.14) / .66) ** 2 * s, v, t]), f0 = F(.012), f1 = F(-.012);
  for (const f of [f0, f1]) { const tri = (a, b, c, k) => B.tri(f[a], f[b], f[c], k, g); tri(0, 1, 7, C.blade); tri(0, 7, 8, C.blade); tri(1, 2, 6, C.blade); tri(1, 6, 7, C.blade); tri(2, 3, 4, C.tip); tri(2, 4, 6, C.tip); tri(4, 5, 6, C.tip); }
  B.loft([f0, f1], C.tip, [0, 0]);
}
// Hips at the origin, spine along +y, chest toward +z.
function torso(B) {
  const E = (y, z, a, b, n = 8) => Array.from({ length: n }, (_, k) => { const t = (k + .5) / n * 6.283; return [Math.cos(t) * a, y, z + Math.sin(t) * b]; });
  B.loft([E(-.07, .0, .175, .13), E(.03, .0, .17, .125), E(.12, .0, .155, .115)], C.shorts, [1, 0]);
  B.loft([E(.11, .0, .158, .118), E(.25, .0, .168, .12), E(.42, .0, .208, .135), E(.53, .005, .215, .12), E(.60, .01, .13, .09), E(.625, .01, .075, .07)], C.shirt, [1, 1], C.m);
  B.loft([E(.305, .0, .184, .133), E(.375, .0, .205, .140)], C.band, [0, 0], C.m);
  for (const s of [-1, 1]) B.ico([s * .215, .53, .01], [.083, .078, .083], 1, .03, C.shirt, C.m);
  B.tube([[0, .60, .01], [0, .72, .03]], [.062, .058], 7, C.skinD, [0, 0]);
}
function head(B) {   // neck joint at the origin, facing +z
  const HP = (x, y, z) => [x * 1.14, y * 1.14 + .13, z * 1.14 + .02], hr = (y, a, bf, bb, n = 8) => Array.from({ length: n }, (_, k) => { const t = (k + .5) / n * 6.283, c = Math.cos(t), s = Math.sin(t); return HP(c * a, y, s * (s > 0 ? bf : bb)); });
  B.loft([hr(-.135, .045, .075, .03), hr(-.10, .078, .098, .07), hr(-.03, .098, .108, .10), hr(.05, .102, .104, .11), hr(.10, .09, .09, .10)], C.skin, [1, 1]);
  B.tri(HP(-.018, -.045, .098), HP(.018, -.045, .098), HP(0, -.04, .135), C.skinD); B.tri(HP(-.018, -.045, .098), HP(0, .015, .10), HP(0, -.04, .135), C.skin); B.tri(HP(.018, -.045, .098), HP(0, .015, .10), HP(0, -.04, .135), C.skin);
  for (const s of [-1, 1]) { B.box(HP(s * .042, .012, .103), [.024, .030, .012], hex("#2b1c1c"), s * .3); B.box(HP(s * .043, .044, .106), [.040, .011, .012], C.hair, s * .3); B.ico(HP(s * .102, -.01, 0), [.018, .032, .024], 0, 0, C.skinD); }
  B.box(HP(0, -.080, .100), [.046, .010, .012], hex("#a4503f"));
  B.loft([hr(-.055, .094, -.02, .108), hr(.0, .108, .035, .122), hr(.055, .108, .05, .122)], C.hair, [1, 1]);
  B.loft([hr(.05, .116, .118, .128), hr(.085, .114, .114, .124), hr(.135, .085, .085, .095), hr(.158, .03, .03, .03)], C.cap, [1, 1], C.m); B.loft([hr(.050, .118, .121, .130), hr(.068, .117, .119, .129)], C.brim, [0, 0], C.m);
  const a = [HP(-.095, .056, .085), HP(-.06, .056, .115), HP(.06, .056, .115), HP(.095, .056, .085), HP(.062, .040, .195), HP(-.062, .040, .195)];
  for (const dy of [0, .012]) { const q = a.map(p => add(p, [0, dy, 0])); B.tri(q[0], q[1], q[5], C.brim); B.tri(q[1], q[2], q[4], C.brim); B.tri(q[1], q[4], q[5], C.brim); B.tri(q[2], q[3], q[4], C.brim); }
  // longer hair: loose to the shoulders, or tied back through the cap
  if (C.style === "long") { B.loft([hr(.055, .112, .045, .126), hr(-.04, .118, .030, .136), hr(-.13, .116, .010, .140), hr(-.215, .098, -.030, .128)], C.hair, [1, 1]); for (const s of [-1, 1]) B.loft([[HP(s * .088, .04, .062), HP(s * .114, .04, .03), HP(s * .112, .04, -.01)], [HP(s * .092, -.08, .066), HP(s * .122, -.08, .03), HP(s * .116, -.08, -.02)], [HP(s * .080, -.20, .052), HP(s * .104, -.21, .022), HP(s * .098, -.20, -.03)]], C.hair, [1, 1]); }
  if (C.style === "tied") { B.ico(HP(0, .058, -.135), [.030, .030, .026], 0, 0, C.brim); B.tube([HP(0, .058, -.135), HP(0, .045, -.205), HP(0, -.04, -.235), HP(0, -.16, -.215), HP(0, -.235, -.175)], [.030, .052, .056, .044, .010], 6, C.hair, [1, 1]); }
}
// On the bow: a lantern or a pennant on a short staff. The origin is the foot of the staff.
const FLAG = [0, .60, 0];
function bow(B) {
  if (!C.bow) return;
  const glow = [2.6, 0, .3], cloth = C.bow === "pennant" || C.bow === "swallow";
  B.tube([[0, -.03, 0], [0, cloth ? .64 : .46, 0]], .014, 5, C.bowMetal, [1, 1]);
  if (cloth) return void B.ico([0, .66, 0], .028, 0, 0, C.bowCol);
  B.tube([[0, .45, 0], [0, .47, .12]], .011, 4, C.bowMetal, [1, 1]);
  const at = (y, r, n = 6) => Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * 6.283; return [Math.cos(a) * r, y, .12 + Math.sin(a) * r]; });
  if (C.bow === "paper") { B.loft([at(.24, .045, 8), at(.27, .095, 8), at(.33, .125, 8), at(.39, .095, 8), at(.42, .045, 8)], C.bowCol, [1, 1], [1.7, 0, .3]); for (const y of [.228, .432]) B.loft([at(y - .012, .05, 8), at(y + .012, .05, 8)], C.bowMetal, [1, 1]); }
  else { B.loft([at(.21, .075), at(.235, .075)], C.bowMetal, [1, 1]); B.loft([at(.235, .055), at(.30, .066), at(.36, .055)], C.bowCol, [1, 1], glow); B.loft([at(.36, .085), at(.42, .03), at(.45, .012)], C.bowMetal, [1, 1]); for (let k = 0; k < 4; k++) { const a = k * 1.571 + .78, x = Math.cos(a) * .07, y = .12 + Math.sin(a) * .07; B.tube([[x, .23, y], [x, .365, y]], .007, 3, C.bowMetal, [1, 1]); } }
}
// The cloth of a pennant, streaming along +z from its staff.
function flag(B) {
  if (C.bow !== "pennant" && C.bow !== "swallow") return;
  const m = [.12, 0, 0], n = 4, L = C.bow === "swallow" ? .62 : .72, y = k => (C.bow === "swallow" ? .11 - .022 * k : .10 * (1 - k / n) + .004), x = k => .035 * Math.sin(k * 1.7);
  for (let k = 0; k < n; k++) { const a = L * k / n, b = L * (k + 1) / n, col = k % 2 ? mul(C.bowCol, .8) : C.bowCol; if (C.bow === "swallow" && k === n - 1) { const mid = [x(k + .4), 0, a + (b - a) * .1]; B.tri([x(k), y(k), a], [x(k + 1), y(k + 1) + .03, b], mid, col, m); B.tri([x(k), -y(k), a], mid, [x(k + 1), -y(k + 1) - .03, b], col, m); B.tri([x(k), y(k), a], mid, [x(k), -y(k), a], col, m); } else B.quad([x(k), y(k), a], [x(k + 1), y(k + 1), b], [x(k + 1), -y(k + 1), b], [x(k), -y(k), a], col, m); }
}
// Limbs run along +z from their joint.
const z = v => [0, 0, v];
const LIMBS = {
  thigh: B => { B.tube([z(0), z(.15), z(.32)], [.098, .096, .084], 7, C.shorts, [1, 1]); B.tube([z(.29), z(THIGH)], [.07, .06], 7, C.skin, [1, 1]); B.ico(z(THIGH), .063, 1, .03, C.skin); },
  shin: B => { B.tube([z(0), z(.17), z(SHIN)], [.056, .060, .038], 7, C.skin, [1, 1]); B.tube([z(.41), z(SHIN + .01)], [.048, .047], 7, C.socks, [1, 1]); },
  upper: B => { B.tube([z(0), z(.17)], [.072, .064], 7, C.shirt, [1, 1], C.m); B.tube([z(.15), z(UPPER)], [.05, .045], 7, C.skin, [1, 1]); B.ico(z(UPPER), .047, 0, 0, C.skin); },
  fore: B => { B.tube([z(0), z(.1), z(FORE)], [.045, .047, .032], 7, C.skin, [1, 1]); B.ico(z(FORE + .01), [.05, .047, .056], 1, .05, C.skin); },
};

/** Where the middle joint of a limb of two lengths goes, bending toward pole. */
function joint(a, b, l1, l2, pole) {
  const ab = sub(b, a), d = Math.min(Math.hypot(...ab), l1 + l2 - .002), u = norm(ab), x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = norm(sub(pole, mul(u, pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2])));
  return add(a, add(mul(u, x), mul(p, h)));
}
const ease = t => t * t * (3 - 2 * t);
/** Body for a moment in the stroke: 0 = reaching forward, 1 = pull finished, 2 = forward again. */
export function pose(u) {
  let legs, back, arms, lift, feather;
  u = ((u % 2) + 2) % 2;
  if (u <= 1) { legs = smooth(0, .62, u); back = smooth(.22, .88, u); arms = smooth(.52, 1, u); lift = 1 - smooth(0, .07, u) + smooth(.95, 1, u) * .6; feather = smooth(.96, 1, u) * .5; }
  else { const r = u - 1; arms = 1 - smooth(0, .34, r); back = 1 - smooth(.14, .58, r); legs = 1 - ease(clamp((r - .32) / .68)); lift = lerp(.6, 1, smooth(0, .12, r)); feather = lerp(.5, 1, smooth(0, .12, r)) * (1 - smooth(.72, .95, r)); }
  const hip = [0, .37, lerp(.22, -.17, legs)], lean = lerp(.36, -.40, back);
  const spine = [0, Math.cos(lean), Math.sin(lean)], chest = [0, -Math.sin(lean), Math.cos(lean)], neck = add(hip, add(mul(spine, .72), mul(chest, .03)));
  const reach = lerp(.555, .215, arms), handZ = hip[2] + spine[2] * TORSO + reach, handY = lerp(.69, .565, lift) + .03 * arms;
  return { hip, lean, spine, chest, neck, handZ, handY, feather, lift };
}

/** look: colours by name, see BUILT above and looks.js. dress(look) changes them on the spot. */
export function makeBoat(material, geometry, look = {}) {
  const group = new Group(), parts = {}, makers = {};
  const shape = (build, s) => { const B = new Builder(); seed(4); B.jit = .03; build(B, s); return geometry(B.pack()); };
  const part = (name, build, s) => { makers[name] = [build, s]; const m = new Mesh(shape(build, s), material); m.frustumCulled = false; m.matrixAutoUpdate = false; group.add(m); parts[name] = m; return m; };
  const dress = next => { look = next; colours(look); for (const k in makers) { const [build, s] = makers[k]; parts[k].geometry.dispose(); parts[k].geometry = shape(build, s); parts[k].visible = parts[k].geometry.attributes.position.count > 0; } };
  colours(look);
  part("hull", B => hull(B, look)); part("seat", B => B.box([0, .265, 0], [.36, .05, .26], C.navy)); part("torso", torso); part("head", head); part("bow", bow); part("flag", flag); for (const k of ["bow", "flag"]) parts[k].visible = parts[k].geometry.attributes.position.count > 0;
  for (const s of [-1, 1]) { part("oar" + s, oar, s); for (const k in LIMBS) part(k + s, LIMBS[k]); }
  group.scale.setScalar(BOAT_SCALE);

  const X = new Vector3(), Y = new Vector3(), Z = new Vector3();
  const place = (name, o, zdir, up) => {      // stand a part at o with its +z along zdir
    const zz = norm(zdir), xx = norm(cross(up, zz)), yy = cross(zz, xx);
    parts[name].matrix.makeBasis(X.set(...xx), Y.set(...yy), Z.set(...zz)).setPosition(o[0], o[1], o[2]);
  };
  let waving = 0;
  const blades = { [-1]: new Vector3(), 1: new Vector3() };

  function set(u, look = 0) {
    const p = pose(u);
    parts.hull.matrix.identity(); parts.bow.matrix.makeTranslation(0, .30, BOW);
    waving += .05; if (parts.flag.visible) place("flag", [0, .30 + FLAG[1] - .02, BOW], [Math.sin(waving) * .22, -.10 + Math.sin(waving * .7) * .06, 1], [0, 1, 0]);
    parts.seat.matrix.makeTranslation(0, 0, p.hip[2] - .04);
    place("torso", p.hip, p.chest, p.spine);
    const nod = p.lean * .25;
    place("head", p.neck, [Math.sin(look), -Math.sin(nod) - .04, Math.cos(look)], [0, 1, 0]);
    for (const s of [-1, 1]) {
      const L = [s * LOCK[0], LOCK[1], LOCK[2]], dz = clamp((p.handZ - L[2]) / INBOARD, -.86, .86), dy = clamp((p.handY - L[1]) / INBOARD, -.4, .4), dx = Math.sqrt(1 - dz * dz - dy * dy);
      const d = [s * dx, -dy, -dz], hand = sub(L, mul(d, INBOARD));              // d: from handle to blade
      const flat = norm(cross(d, [0, 1, 0])), upright = norm(cross(flat, d)), a = p.feather * 1.35 * s;
      place("oar" + s, L, d, add(mul(upright, Math.cos(a)), mul(flat, Math.sin(a))));
      const tip = add(L, mul(d, 1.5));
      blades[s].set(tip[0], tip[1], tip[2]);
      const sh = add(p.hip, add(mul(p.spine, TORSO - .01), [s * .222, 0, 0])), el = joint(sh, hand, UPPER, FORE, [s * .55, -.85, -.25]);
      place("upper" + s, sh, sub(el, sh), [0, 1, .01]); place("fore" + s, el, sub(hand, el), [0, 1, .01]);
      const hp = add(p.hip, [s * .095, 0, .03]), an = [s * ANKLE[0], ANKLE[1], ANKLE[2]], kn = joint(hp, an, THIGH, SHIN, [s * .16, 1, .1]);
      place("thigh" + s, hp, sub(kn, hp), [0, 1, .01]); place("shin" + s, kn, sub(an, kn), [0, 1, .01]);
    }
    return p;
  }
  set(1.4);
  /** Place of a blade in the world. */
  const blade = (s, out) => { group.updateMatrixWorld(); return out.copy(blades[s]).applyMatrix4(group.matrixWorld); };
  /** Where a lantern on the bow burns, or null, and its colour. */
  const lamp = out => { if (!look.bow || !["lantern", "paper"].includes(look.bow)) return null; group.updateMatrixWorld(); return out.set(0, .30 + .32, BOW + .12).applyMatrix4(group.matrixWorld); };
  return { group, set, blade, parts, dress, lamp, get look() { return look; } };
}
