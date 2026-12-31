// Home River after the story: everything that is always there, and besides: she in the sky and on the water, the towers all
// lit, the ferry's cable mended with her rope, and the old rower in the boat.
import { Vector3 } from "../../../lib/three.module.min.js";
import { clamp, hex, lerp, seed } from "../maths.js";
import river, { CABLE, HOME as JETTY } from "../worlds/river.js";
import { elder, lantern } from "../worlds/empty-models.js";
import water from "./river.js";
import { makeWings } from "./empty-wings.js";
import { SPOTS } from "../boat.js";
import { deckY } from "../boat-hull.js";

const DECK = deckY(1.72, .12);       // where somebody sits on the stern deck

export default function (stage) {
  const { R, halos } = stage, U = R.U, inner = water(stage), a = new Vector3(), b = new Vector3(), c = new Vector3(), dir = new Vector3(), moon = stage.moon, lamp = U.uMoonCol.value.clone(), far = 1500;
  U.uRise.value = .03; moon.ropeOn = false; moon.lampOn = 0; U.uPath.value.w = 1.15; U.uSunIn.value = 0; R.finalU.uTint.value.set(.86, .95, 1.10); moon.mesh.userData.noMirror = true;      // no second moon on the water, but the path of light she lays on it

  // ---- she, where she belongs: over the river, always ahead, and whole on the water
  let yaw = null;
  stage.skyward = (out, dt) => {
    const cam = R.camera, menu = stage.o?.menu, tall = cam.aspect < 1, want = menu ? cam.rotation.y + (tall ? -.008 : .25) : river.heading(stage.s + 60) * .35 - .02, up = menu ? (tall ? .132 : .165) : clamp(cam.rotation.x + cam.fov * .008727 - .098, .13, .238);      // while something is told the view tips down, and she comes with it
    if (yaw === null) yaw = want; yaw += (want - yaw) * Math.min(1, dt * (menu ? 3 : .25)); if (!menu && !tall) { const c = cam.rotation.y, w = 195 * cam.aspect, half = Math.tan(cam.fov * .008727) * cam.aspect, k = clamp(yaw - c, .118 - Math.atan((w - 168) / w * half), Math.max(0, Math.atan((w - 276) / w * half) - .095)); yaw += (c + k - yaw) * Math.min(1, dt * 1.5); }      // never behind the display, whatever the shape of the screen
   
    dir.set(-Math.sin(yaw) * Math.cos(up), Math.sin(up), -Math.cos(yaw) * Math.cos(up)); out.copy(dir).multiplyScalar(far).add(cam.position); const t = Math.max(0, far * Math.cos(up) - 28); out.y -= U.uRise.value * (Math.sqrt(t * t + 3600) - 60);
    moon.pos.copy(out).addScaledVector(stage.moved, -.86); moon.vel.set(0, 0, 0); moon.full = 1; moon.grow = far * (menu && tall ? .064 : .076) / .95;
  };
  stage.tweak = m => { m.sun = [dir.x, dir.y + .46, dir.z]; const l = Math.hypot(...m.sun); m.sun = m.sun.map(v => v / l); return m; };

  // ---- the old rower, in the stern
  const aboard = stage.s < -40, parts = Object.fromEntries(["body", "head", "arm"].map(k => { seed(9); return [k, stage.mesh(B => { if (aboard && k === "body") B.tf = p => (p[1] < .10 ? [p[0] * .84, p[1] < 0 ? p[1] * .42 : p[1], p[2]] : p); elder(B, k); }, { jit: .03 })]; }));      // in the boat with the legs drawn up, or the boots would go through its floor
  for (const m of Object.values(parts)) { m.matrixAutoUpdate = false; stage.boat.group.add(m); }
  stage.bare = aboard;      // on the night of the story nothing is counted: the display only comes back for somebody who rows on, past the jetty. On other evenings it comes with the first stroke
  const bank = river.centre(JETTY) - river.halfWidth(JETTY) + 3.2; if (!aboard) for (const m of Object.values(parts)) stage.R.world.add(m);      // on the night of the story in your boat, afterwards on your jetty
  let face = 0, nod = 0;
  function sit(dt) {
    const t = stage.time;
    if (!aboard) { const z = stage.z(JETTY) + .1, k = m4.makeScale(1.58, 1.58, 1.58), look = clamp((JETTY - stage.s) * -.02, -.9, .9); parts.body.matrix.makeRotationY(1.45).multiply(k).setPosition(bank, .72, z); parts.head.matrix.makeRotationY(1.45 - look).multiply(m4.makeScale(1.58, 1.58, 1.58)).setPosition(bank + .09, .72 + .98, z); parts.arm.matrix.makeRotationY(1.2).multiply(m4.makeRotationX(JETTY - stage.s > -30 && JETTY - stage.s < 6 && !stage.o?.menu ? -1.1 + .25 * Math.sin(t * 5) : .8)).multiply(m4.makeScale(1.58, 1.58, 1.58)).setPosition(bank + .04, .72 + .80, z - .34); for (const m of Object.values(parts)) m.visible = Math.abs(JETTY - stage.s) < 300; return; }
    const  up = Math.sin(t * .13) > .2 || stage.still > 2 ? 1 : 0; face += ((up ? .55 : Math.sin(t * .21) * .5) - face) * Math.min(1, dt * .9); nod += ((up ? .28 : .02) - nod) * Math.min(1, dt * .9);
    // seated on the stern deck, facing you; the head goes round to look at her
    a.set(0, DECK, 1.72); parts.body.matrix.makeRotationY(Math.PI).setPosition(a); parts.head.matrix.makeRotationY(Math.PI + face * .6).multiply(m4.makeRotationX(-nod)).setPosition(0, DECK + .62, 1.72 - .06); parts.arm.matrix.makeRotationY(Math.PI + .25).multiply(m4.makeRotationX(.80)).setPosition(-.215, DECK + .51, 1.72 - .03);
  }
  const m4 = parts.body.matrix.clone();
  // the lantern came along: it stands on the post behind the old one and lights you both
  seed(8); const light = ["post", "light"].map(k => stage.mesh(B => { B.tf = p => [p[0] * .62, (p[1] - 2.02) * .62, p[2] * .62]; if (k === "post") { const y = 2.5, r6 = (h, r) => Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 6.283; return [Math.cos(a) * r, y + h, Math.sin(a) * r]; }); B.loft([r6(-.05, .20), r6(.10, .04)], hex("#4a4650"), [1, 1]); B.loft([r6(-.48, .17), r6(-.42, .17)], hex("#4a4650"), [1, 1]); } else lantern(B, "light"); B.tf = null; }, { shadow: false })); for (const m of light) { m.matrixAutoUpdate = false; m.matrix.makeTranslation(...SPOTS.post); stage.boat.group.add(m); m.visible = aboard; }
  function glow() { if (!aboard) { U.uLamp.value.w = 0; return; } const g = stage.boat.group; g.updateMatrixWorld(); a.set(0, .16, 0).add(b.set(...SPOTS.post)).applyMatrix4(g.matrixWorld); const f = 1 + .06 * Math.sin(stage.time * 6.3) * Math.sin(stage.time * 2.7); halos.add(a.x, a.y, a.z, 1.5 * f, [1, .70, .34], .75); halos.add(a.x, a.y, a.z, 5, [1, .60, .26], .10); U.uLamp.value.set(a.x - .1, a.y + .9, a.z - .2, 1.15 * f); U.uLampCol.value.set(1, .66, .34, .34); }

  // ---- the cable of the ferry, whole again and hung high enough to pass under, and the lamp at your jetty
  const x0 = river.centre(CABLE) - river.halfWidth(CABLE) - 1.2, x1 = river.centre(CABLE) + river.halfWidth(CABLE) + 1.2, cable = stage.rope(30, .05, [.80, .64, .42]);
  function mended() {
    const d = CABLE - stage.s; if (d < -70 || d > 420) { cable.hide(); return; } const z = stage.z(CABLE), t = stage.time; a.set(x0, 7.6, z); b.set(x1, 7.6, z); cable.set(a, b, 1.0, { strands: [[1.1, .9, .55], [.8, .64, .42], [.8, .64, .42]] });
    for (let i = 1; i < 6; i++) { const u = i / 6; halos.add(lerp(x0, x1, u), 7.6 - 4 * u * (1 - u) - .25 + Math.sin(t * .8 + i) * .04, z, 1.15, [1, .76, .40], .8); }
  }
  seed(6); const post = [stage.mesh(B => { for (const x of [x0, x1]) B.tube([[x, .2, 0], [x, 7.9, 0]], .17, 6, hex("#6d4632"), [0, 1]); }), stage.mesh(B => { B.tube([[0, .5, 0], [0, 3.4, 0]], .10, 6, hex("#6d4632"), [0, 1]); B.tube([[0, 3.0, 0], [0, 3.5, 0]], [.20, .26], 6, hex("#ffcf73"), [1, 1], [6, 0, .6]); })], jx = river.centre(JETTY) - river.halfWidth(JETTY) + 3.0;
  function quay() { post[0].position.z = stage.z(CABLE); post[0].visible = Math.abs(CABLE - stage.s) < 420; post[1].position.set(jx, 0, stage.z(JETTY) + 1.0); post[1].visible = stage.s < 200; if (post[1].visible) { halos.add(jx, 3.3, stage.z(JETTY) + 1.0, 2.6, [1, .74, .38], .9); halos.add(jx, 3.2, stage.z(JETTY) + 1.0, 9, [1, .66, .3], .16); if (Math.abs(JETTY - stage.s) < 60) { U.uLamp2.value.set(jx, 3.3, stage.z(JETTY) + 1.0, 6); U.uLampCol2.value.set(1, .70, .34, .12); } } }

  // ---- the feathers from the storm: every stroke on the way home leaves one on the water
  const wings = aboard ? makeWings(stage) : null; let late = 0;
  function moult(dt) { if (!wings) return; const still = stage.s < 40 && !stage.o?.menu; if (still !== !!stage.hush) stage.hush = stage.quiet = still;      // nothing is counted or called on the way home
     if (stage.s > -24 && wings.left && (late += dt) > .35) { late = 0; wings.shed(); } wings.tick(dt); }

  // ---- while you rest, the view opens
  let wide = 0; stage.shot = () => ({ dist: lerp(13, 15.5, wide), high: lerp(3.6, 3.2, wide), pitch: lerp(.012, .036, wide), fov: lerp(47, 50, wide) + 8 * (stage.told ?? 0), side: lerp(.30, .24, wide) });
  return {
    tick(dt, o) { inner.tick(dt, o); moon.dim = 0; wide += ((stage.still > 1.5 ? 1 : 0) - wide) * Math.min(1, dt * .35); sit(dt); mended(); quay(); glow(); moult(dt); },
    event(name, d) { inner.event(name, d); if (name === "drive") stage.bare = aboard && stage.s < 160; if (name === "recovery") wings?.shed(); },
    dispose() { inner.dispose(); cable.dispose(); stage.bare = false; if (wings) { wings.dispose(); stage.quiet = stage.hush = false; } U.uLampCol.value.set(1, .86, .60, .22); U.uPath.value.w = 0; U.uSunIn.value = 1; R.finalU.uTint.value.set(1, 1, 1); moon.mesh.userData.noMirror = false; for (const m of [...Object.values(parts), ...post, ...light]) stage.remove(m); U.uMoonCol.value.copy(lamp); },
  };
}
