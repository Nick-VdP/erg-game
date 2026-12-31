// The boat and the rower, dressed in what the boathouse sells. boat-hull.js builds what stands still and the oars, boat-crew.js
// the jointed rower: legs, back, arms and oars follow the stroke in the order a real one does.
// Frame: metres, +z = stern (the way the rower faces), -z = bow (the way the boat goes), water at y = 0.
import { Group, Mesh, Vector3 } from "../../lib/three.module.min.js";
import { Builder, add, cross, hex, mix3, mul, norm, seed } from "./maths.js";
import { FLAG, HEART, SPOTS, bow, hull, oar } from "./boat-hull.js";
import { Crew, pose } from "./boat-crew.js";

export { SPOTS, pose };
export const BOAT_SCALE = 1.58;
// Everything that can be dressed has its own name (see looks.js); this is the boat as it was built.
const BUILT = {
  hull: "#fff0d9", stripe: "#f0503a", bands: null, shine: 0, deck: "#cf8443", deckD: "#9c5a31",
  shaft: "#e7a657", grip: "#26406b", collar: "#f0503a", blade: "#f0503a", tip: "#fff8ef",
  shirt: "#f0503a", band: "#fff8ef", shorts: "#26406b", cap: "#fff8ef", brim: "#f0503a", shoes: "#f0503a", socks: "#fff8ef", glow: 0,
  skin: "#e2a077", hair: "#4a2b22", style: "short", bow: null, bowCol: "#ffb545", bowMetal: "#5b4636", wake: null,
};
/** Nothing painted is as white as paper: a very light colour is held back, or it would be a hole in the picture where the sun falls on it. */
const paint = h => { const c = hex(h), m = Math.max(...c); return m > .55 ? mul(c, (.55 + (m - .55) * .5) / m) : c; };
function colours(look) {
  const o = { ...BUILT, ...look }, C = { ...o }; for (const k in o) if (typeof o[k] === "string" && o[k][0] === "#") C[k] = paint(o[k]);
  C.white = paint("#fff8ef"); C.steel = paint("#c3ced6"); C.lock = mul(C.grip, .8); C.rope = paint("#dcbd84"); C.ropeD = paint("#a97f4b");
  C.metal = mix3(paint("#93a3ae"), C.hull, .16); C.metalD = mix3(mul(C.metal, .55), C.grip, .4);      // the riggers take a little of the hull's colour
  C.skinD = o.skin === BUILT.skin ? paint("#c9845f") : mul(C.skin, .74); C.m = [C.glow, 0, 0];      // m: how much the clothes shine by themselves
  return C;
}

/** look: colours by name, see BUILT above and looks.js. dress(look) changes them on the spot. empty: nobody is in it. */
export function makeBoat(material, geometry, look = {}, { empty = false } = {}) {
  const group = new Group(), parts = {}; let C = colours(look);
  const shapes = {
    hull: () => { const B = new Builder(); seed(4); hull(B, C); if (C.bow) { B.tf = p => add(p, SPOTS.bow); bow(B, C); B.tf = null; } return geometry(B.pack()); },
    crew: () => { seed(4); if (crew) crew.build(C); else crew = new Crew(C, empty); crew.tied = C.style === "tied"; const g = geometry(crew.data); crew.hang(g); return g; },
    ...Object.fromEntries([-1, 1].map(s => ["oar" + s, () => { const B = new Builder(); seed(4); oar(B, s, C); return geometry(B.pack()); }])),
  };
  let crew = null, now = 1.4, gaze = 0, waving = 0;
  for (const k in shapes) { const m = new Mesh(shapes[k](), material); m.frustumCulled = false; m.matrixAutoUpdate = false; group.add(m); parts[k] = m; }
  const dress = next => { look = next; C = colours(look); for (const k in shapes) { parts[k].geometry.dispose(); parts[k].geometry = shapes[k](); } set(now, gaze); };
  group.scale.setScalar(BOAT_SCALE);

  const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), blades = { [-1]: new Vector3(), 1: new Vector3() };
  function set(u, turn = 0) {
    now = u; gaze = turn; const p = pose(u); crew.set(p, turn);
    waving += .05; crew.aim("flag", [0, SPOTS.bow[1] + FLAG - .02, SPOTS.bow[2]], [Math.sin(waving) * .22, -.10 + Math.sin(waving * .7) * .06, 1], [0, 1, 0]);
    crew.bend();
    for (const s of [-1, 1]) {
      const { grip: g } = p, d = [s * g.d[0], g.d[1], g.d[2]], at = [s * g.at[0], g.at[1], g.at[2]], flat = norm(cross(d, [0, 1, 0])), upright = norm(cross(flat, d)), a = -p.feather * 1.45 * s;      // feathered, the hollow side looks up
      const up = add(mul(upright, Math.cos(a)), mul(flat, Math.sin(a))), xx = norm(cross(up, d)), yy = cross(d, xx);
      parts["oar" + s].matrix.makeBasis(X.set(...xx), Y.set(...yy), Z.set(...d)).setPosition(...at); blades[s].set(...add(at, mul(d, HEART)));
    }
    return p;
  }
  set(now);
  const place = (q, out) => { group.updateMatrixWorld(); return out.set(...q).applyMatrix4(group.matrixWorld); };
  return {
    group, set, parts, dress, crew, get look() { return look; },
    /** Place of a blade in the world. */
    blade: (s, out) => { group.updateMatrixWorld(); return out.copy(blades[s]).applyMatrix4(group.matrixWorld); },
    /** Place in the world of one of SPOTS: where her rope is tied, the bow, the post. */
    spot: (name, out) => place(SPOTS[name], out),
    /** Where a lantern on the bow burns, or null. */
    lamp: out => (["lantern", "paper"].includes(look.bow) ? place(add(SPOTS.bow, [0, .32, .12]), out) : null),
  };
}
