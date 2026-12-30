// Home River after the story: everything that is always there, and besides: she in the sky and on the water, the towers all
// lit, the ferry's cable mended with her rope, and the old rower in the boat.
import { Vector3 } from "../../../lib/three.module.min.js";
import { clamp, hex, lerp, seed, smooth } from "../maths.js";
import river, { CABLE, HOME as JETTY } from "../worlds/river.js";
import { elder } from "../worlds/empty-models.js";
import water from "./river.js";

export default function (stage) {
  const { R, halos } = stage, U = R.U, inner = water(stage), a = new Vector3(), b = new Vector3(), c = new Vector3(), dir = new Vector3(), moon = stage.moon, lamp = U.uMoonCol.value.clone(), far = 1500;
  U.uRise.value = .03; moon.ropeOn = false; moon.lampOn = 0;

  // ---- she, where she belongs: over the river, always ahead, and whole on the water
  let yaw = null;
  stage.skyward = (out, dt) => {
    const cam = R.camera, menu = stage.o?.menu, tall = cam.aspect < 1, want = menu ? cam.rotation.y + (tall ? .10 : -.30) : river.heading(stage.s + 60) * .35 - .02, up = menu ? (tall ? .10 : .16) : .215; if (yaw === null) yaw = want; yaw += (want - yaw) * Math.min(1, dt * (menu ? 3 : .25));
    dir.set(-Math.sin(yaw) * Math.cos(up), Math.sin(up), -Math.cos(yaw) * Math.cos(up)); out.copy(dir).multiplyScalar(far).add(cam.position); const t = Math.max(0, far * Math.cos(up) - 28); out.y -= U.uRise.value * (Math.sqrt(t * t + 3600) - 60);
    moon.pos.copy(out).addScaledVector(stage.moved, -.86); moon.vel.set(0, 0, 0); moon.full = 1; moon.grow = far * (menu && tall ? .060 : .066) / .95;
  };
  stage.tweak = m => { m.sun = [dir.x, dir.y + .16, dir.z]; const l = Math.hypot(...m.sun); m.sun = m.sun.map(v => v / l); return m; };

  // ---- the old rower, in the stern
  const parts = Object.fromEntries(["body", "head", "arm"].map(k => { seed(9); return [k, stage.mesh(B => elder(B, k), { jit: .03 })]; })); for (const m of Object.values(parts)) { m.matrixAutoUpdate = false; stage.boat.group.add(m); }
  let face = 0, nod = 0;
  function sit(dt) {
    const t = stage.time, up = Math.sin(t * .13) > .2 || stage.still > 2 ? 1 : 0; face += ((up ? .55 : Math.sin(t * .21) * .5) - face) * Math.min(1, dt * .9); nod += ((up ? .28 : .02) - nod) * Math.min(1, dt * .9);
    // seated on the stern deck, facing you; the head goes round to look at her
    a.set(0, .30, 1.72); parts.body.matrix.makeRotationY(Math.PI).setPosition(a); parts.head.matrix.makeRotationY(Math.PI + face * .6).multiply(m4.makeRotationX(-nod)).setPosition(0, .30 + .62, 1.72 - .06); parts.arm.matrix.makeRotationY(Math.PI + .25).multiply(m4.makeRotationX(.80)).setPosition(-.215, .30 + .51, 1.72 - .03);
  }
  const m4 = parts.body.matrix.clone();

  // ---- the cable of the ferry, whole again and hung high enough to pass under, and the lamp at your jetty
  const x0 = river.centre(CABLE) - river.halfWidth(CABLE) - 1.2, x1 = river.centre(CABLE) + river.halfWidth(CABLE) + 1.2, cable = stage.rope(30, .05, [.80, .64, .42]);
  function mended() {
    const d = CABLE - stage.s; if (d < -70 || d > 420) { cable.hide(); return; } const z = stage.z(CABLE), t = stage.time; a.set(x0, 7.6, z); b.set(x1, 7.6, z); cable.set(a, b, 1.0, { strands: [[1.1, .9, .55], [.8, .64, .42], [.8, .64, .42]] });
    for (let i = 1; i < 6; i++) { const u = i / 6; halos.add(lerp(x0, x1, u), 7.6 - 4 * u * (1 - u) - .25 + Math.sin(t * .8 + i) * .04, z, 1.15, [1, .76, .40], .8); }
  }
  seed(6); const post = [stage.mesh(B => { for (const x of [x0, x1]) B.tube([[x, .2, 0], [x, 7.9, 0]], .17, 6, hex("#6d4632"), [0, 1]); }), stage.mesh(B => { B.tube([[0, .5, 0], [0, 3.4, 0]], .10, 6, hex("#6d4632"), [0, 1]); B.tube([[0, 3.0, 0], [0, 3.5, 0]], [.20, .26], 6, hex("#ffcf73"), [1, 1], [6, 0, .6]); })], jx = river.centre(JETTY) - river.halfWidth(JETTY) + 3.0;
  function quay() { post[0].position.z = stage.z(CABLE); post[0].visible = Math.abs(CABLE - stage.s) < 420; post[1].position.set(jx, 0, stage.z(JETTY) + 1.0); post[1].visible = stage.s < 200; if (post[1].visible) { halos.add(jx, 3.3, stage.z(JETTY) + 1.0, 2.6, [1, .74, .38], .9); halos.add(jx, 3.2, stage.z(JETTY) + 1.0, 9, [1, .66, .3], .16); if (Math.abs(JETTY - stage.s) < 60) { U.uLamp2.value.set(jx, 3.3, stage.z(JETTY) + 1.0, 6); U.uLampCol2.value.set(1, .70, .34, .12); } } }

  // ---- while you rest, the view opens
  let wide = 0; stage.shot = () => ({ dist: lerp(13, 15.5, wide), high: lerp(3.4, 3.0, wide), pitch: lerp(-.075, -.03, wide), fov: lerp(43, 47, wide), side: lerp(.20, .16, wide) });
  return {
    tick(dt, o) { inner.tick(dt, o); moon.dim = 0; wide += ((stage.still > 1.5 ? 1 : 0) - wide) * Math.min(1, dt * .35); sit(dt); mended(); quay(); },
    event(name, d) { inner.event(name, d); },
    dispose() { inner.dispose(); cable.dispose(); for (const m of [...Object.values(parts), ...post]) stage.remove(m); U.uMoonCol.value.copy(lamp); },
  };
}
