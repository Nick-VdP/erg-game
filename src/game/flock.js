// Many of one small thing that moves, in one draw call: birds, fish, leaves. For the actors of any world.
import { Euler, Matrix4, Quaternion, Vector3 } from "../../lib/three.module.min.js";

/** Many of one small thing that moves. Each frame: clear(), add(), done(). */
export class Flock {
  constructor(stage, build, count, shadow = false) { this.R = stage.R; this.mesh = stage.R.instances(stage.geo(build), count); this.mesh.userData.noShadow = !shadow; stage.R.world.add(this.mesh); this.max = count; this.n = 0; this.m = new Matrix4(); this.p = new Vector3(); this.q = new Quaternion(); this.e = new Euler(0, 0, 0, "YXZ"); this.k = new Vector3(); this.tint = this.mesh.geometry.attributes.tint; }
  clear() { this.n = 0; }
  add(x, y, z, turn = 0, size = 1, { pitch = 0, roll = 0, flap = 1, c = null, glow = 1 } = {}) { if (this.n >= this.max) return; this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(pitch, turn, roll)), this.k.set(size * flap, size, size)); this.mesh.setMatrixAt(this.n, this.m); this.tint.setXYZW(this.n++, c ? c[0] : 1, c ? c[1] : 1, c ? c[2] : 1, glow); }
  done() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.tint.needsUpdate = true; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
