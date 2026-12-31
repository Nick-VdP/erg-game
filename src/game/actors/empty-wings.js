// The feathers the oars grew in the storm. They stay on through the sky, and come off one by one on the way home: every
// stroke leaves one lying on the water.
import { Matrix4, Vector3 } from "../../../lib/three.module.min.js";
import { clamp, seed } from "../maths.js";
import { feather } from "../worlds/storm-models.js";

const N = 9;                         // on each oar
export function makeWings(stage, material) {
  const { R } = stage; seed(6); const mesh = R.instances(stage.geo(feather, .03), N * 2), tint = mesh.geometry.attributes.tint; if (material) mesh.material = material; mesh.userData.noMirror = !!material; mesh.userData.noShadow = true; R.world.add(mesh);
  const foot = new Vector3(), dir = new Vector3(), over = new Vector3(), across = new Vector3(), k3 = new Vector3(), m4 = new Matrix4(), all = Array.from({ length: N * 2 }, (_, k) => ({ side: k % 2 ? 1 : -1, i: N - 1 - (k >> 1), off: null })); let spread = 0;
  return {
    get left() { return all.filter(f => !f.off).length; },
    /** The outermost one comes loose. */
    shed() { const f = all.find(q => !q.off); if (f) f.off = { t: 0, x: 0, y: 0, s: 0, vx: f.side * (.5 + Math.random()), turn: Math.random() * 6, fresh: true }; return !!f; },
    /** size: how large they are; smaller where they would hide the boat. */
    tick(dt, size = 1) {
      spread += ((stage.pulling && stage.speed > .2 ? 1 : .3) - spread) * Math.min(1, dt * 4); const g = stage.boat.group, t = stage.time, glow = 1 + 1.2 * (stage.mood.stars ?? 0); g.updateMatrixWorld(); let n = 0;
      for (const f of all) {
        const { side: s, i, off } = f, u = i / (N - 1), e = stage.boat.parts["oar" + s].matrix.elements, at = .10 + 1.62 * u, long = (.62 + .55 * Math.sin(Math.PI * Math.min(1, .22 + u * .72))) * 1.02 * size;
        if (off && !off.fresh) {      // on its way down, rocking, and then on the water
          off.t += dt; const low = stage.level(off.s) + .05, wet = off.y <= low; if (!wet) { off.y = Math.max(low, off.y - dt * (.55 + .4 * Math.sin(off.t * 3))); off.x += (off.vx + Math.cos(off.t * 2.2) * 1.5) * dt; } if (off.s < stage.s - 44) continue;
          const r = off.turn + off.t * (wet ? .05 : .5), tip = wet ? 0 : .5 * Math.sin(off.t * 2.2); dir.set(Math.sin(r), tip * .4, Math.cos(r)).normalize(); over.set(tip, 1, 0).normalize(); across.crossVectors(over, dir).normalize(); over.crossVectors(dir, across); const l = long * 1.58; m4.makeBasis(across, over, dir).scale(k3.set(l * 1.35, l, l)).setPosition(off.x, off.y, stage.z(off.s));
        } else {
          foot.set(e[12] + e[8] * at, e[13] + e[9] * at, e[14] + e[10] * at); dir.set(s * (.10 + .95 * u ** 1.8), -.20 - .056 * Math.sin(t * 5 + i * .7) - .10 * spread, 1.05 - .62 * u ** 2.2).normalize(); over.set(-s * .25, 1, .22 + .3 * spread).normalize(); across.crossVectors(over, dir).normalize(); over.crossVectors(dir, across);
          m4.makeBasis(across, over, dir).scale(k3.set(s * long * 1.35, long, long)).setPosition(foot); m4.premultiply(g.matrixWorld); if (off) { const q = m4.elements; off.x = q[12]; off.y = q[13]; off.s = stage.s + stage.pos.z - q[14]; off.fresh = false; }
        }
        mesh.setMatrixAt(n, m4); tint.setXYZW(n++, 1, 1, 1, glow);
      }
      mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = tint.needsUpdate = true;
    },
    dispose() { stage.remove(mesh); },
  };
}
