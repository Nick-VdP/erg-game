// What the player sees move: the stretch of world around the boat, the boat itself, crystals, drops and the camera.
import { Mesh, Matrix4, Quaternion, Vector3 } from "../../lib/three.module.min.js";
import { Builder, clamp, lerp, seed, smooth } from "./maths.js";
import { CHUNK, LANDMARK_EVERY, UNITS_PER_METRE, centre, heading, landmark, path, treasure } from "./river.js";
import { RAMPS, crystal, horizon, tower } from "./models.js";
import { geometry, mood } from "./render.js";
import { makeBoat } from "./boat.js";

const AHEAD = 500, BEHIND = 46, BACK = 512;
const TINT = [[1, .62, .16], [1, .32, .62], [.25, .95, .85]];
const build = (f, jit = .05) => { const B = new Builder(); B.jit = jit; f(B); return geometry(B.pack()); };

export class World {
  constructor(R) {
    this.R = R; this.s = 0; this.base = 0; this.speed = 0; this.time = 0; this.u = 1.35; this.boost = 0; this.yaw = null;
    this.chunks = new Map(); this.waiting = new Set(); this.taken = new Set(); this.flying = []; this.rings = []; this.drops = []; this.items = []; this.itemsAt = null;
    this.workers = Array.from({ length: Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) - 2)) }, () => { const w = new Worker(new URL("./chunk.js", import.meta.url), { type: "module" }); w.onmessage = e => this.#arrived(e.data); w.onerror = e => { this.failed = e.message || "The world could not be built."; }; return w; });
    this.turn = 0;
    this.boat = makeBoat(R.mat.solid, geometry); R.world.add(this.boat.group);
    seed(17); this.far = new Mesh(build(horizon), R.mat.far); this.far.frustumCulled = false; this.far.userData.noShadow = true; R.world.add(this.far);
    this.towers = [0, 1, 2, 3].map(i => { seed(3 + i); const B = new Builder(); tower(B, i); const p = B.pack(); for (let k = 2; k < p.mat.length; k += 4) p.mat[k] = Math.max(p.mat[k], 70); const m = new Mesh(geometry(p), R.mat.solid); m.frustumCulled = false; m.visible = false; R.world.add(m); return m; });
    seed(2);
    this.small = R.instances(build(B => crystal(B, .30, .86, RAMPS[0], [.5, .4, .7]), .03), 110); this.small.userData.noShadow = true; R.world.add(this.small);
    this.big = RAMPS.map(r => { const m = new Mesh(build(B => crystal(B, .74, 2.15, r, [.35, .4, .85]), .03), R.mat.solid); m.frustumCulled = false; m.visible = false; R.world.add(m); return m; });
    this.sparks = R.instances(build(B => B.ico([0, 0, 0], 1, 0, 0, [1, 1, 1], [1, 0, .3]), 0), 260); this.sparks.userData.noShadow = this.sparks.userData.noMirror = true; R.world.add(this.sparks);
    this.pos = new Vector3(); this.ahead = new Vector3(0, 0, -1);
  }
  get metres() { return this.s / UNITS_PER_METRE; }
  z(s) { return -(s - this.base); }

  // ---- the land around the boat
  #arrived(c) {
    this.waiting.delete(c.index);
    if (!this.#wanted(c.index)) return;
    const land = new Mesh(geometry(c.land), this.R.mat.solid), water = new Mesh(geometry(c.water), this.R.mat.water);
    for (const m of [land, water]) { m.frustumCulled = false; m.position.z = this.z(c.index * CHUNK); m.userData.s = () => m.position.z - CHUNK / 2; }
    this.R.world.add(land); this.R.water.add(water); this.chunks.set(c.index, [land, water]);
  }
  #wanted(i) { return (i + 1) * CHUNK > this.s - BEHIND && i * CHUNK < this.s + AHEAD; }
  #stream() {
    for (const [i, pair] of this.chunks) if (!this.#wanted(i)) { for (const m of pair) { m.removeFromParent(); m.geometry.dispose(); } this.chunks.delete(i); }
    for (let i = Math.floor((this.s - BEHIND) / CHUNK); i * CHUNK < this.s + AHEAD; i++) if (!this.chunks.has(i) && !this.waiting.has(i)) { this.waiting.add(i); this.workers[this.turn++ % this.workers.length].postMessage(i); }
  }
  get loaded() { let n = 0; for (let i = Math.floor((this.s - BEHIND) / CHUNK); i * CHUNK < this.s + 260; i++) if (!this.chunks.has(i)) return n / 7; else n++; return 1; }
  /** Numbers in the world stay small, however far the journey goes: now and then everything steps back together. */
  #rebase() {
    const base = Math.floor(this.s / BACK) * BACK, by = base - this.base;
    if (!by) return;
    this.base = base;
    for (const pair of this.chunks.values()) for (const m of pair) m.position.z += by;
    for (const list of [this.rings, this.drops]) for (const q of list) q.z += by;
    for (const f of this.flying) f.p.z += by;
    if (this.eye) this.eye.z += by;
  }
  jump(metres) { this.s = metres * UNITS_PER_METRE; this.yaw = null; this.eye = null; this.taken.clear(); this.rings.length = this.drops.length = this.flying.length = 0; this.itemsAt = null; this.#rebase(); this.#stream(); }

  // ---- the stroke
  drive(length) { this.stroke = { from: this.u > 1 ? this.u - 2 : 0, to: 1, t: 0, length: clamp(length, .45, 1.6) }; this.pulling = true; }
  recovery(length) { this.stroke = { from: Math.min(1, this.u > 1 ? 1 : this.u), to: 2, t: 0, length: clamp(length, .7, 4) }; this.pulling = false; this.#ring(); }
  rest() { this.stroke = { from: ((this.u % 2) + 2) % 2, to: 1.35, t: 0, length: 1.2 }; }
  #ring() {
    for (const s of [-1, 1]) {
      const p = this.boat.blade(s, new Vector3());
      this.rings.push({ x: p.x, z: p.z, age: 0, w: .75, c: [1, 1, 1], gold: 0, fresh: true });
      for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28, v = .4 + Math.random() * 1.1; this.#drop(p.x, .1, p.z, Math.cos(a) * v, 1.1 + Math.random() * 1.9, Math.sin(a) * v, .035 + Math.random() * .05, [.92, 1, .98], .7, 0); }
    }
    while (this.rings.length > this.R.RINGS) this.rings.shift();
  }
  /** Colour the rings of the stroke that was just judged. */
  graded(clean, streak) { for (const r of this.rings) if (r.fresh) { r.fresh = false; if (clean) { r.gold = 1; r.w = 1.0 + Math.min(streak, 20) * .035; r.c = this.boost > 0 ? [1.6, .75, .2] : [1.5, .95, .35]; } } }
  #drop(x, y, z, vx, vy, vz, size, colour, life, glow) { if (this.drops.length < 260) this.drops.push({ x, y, z, vx, vy, vz, size, colour, life, age: 0, glow }); }
  burst(p, colour, n, force = 2.4) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 2 - .6, v = force * (.4 + Math.random()); this.#drop(p.x, p.y, p.z, Math.cos(a) * v, e * v, Math.sin(a) * v, .05 + Math.random() * .07, colour, .9, 2.2); } }

  // ---- one step of time
  /** o: metres the boat should have reached, speed (m/s), pass(item) when it goes by, menu, reach, boost (0-1), power, calm */
  tick(dt, o) {
    this.time += dt; this.boost += ((o.boost ? 1 : 0) - this.boost) * Math.min(1, dt * 2.2);
    // travel at the rower's own speed: surging on the pull, easing on the glide, and always ending up where the PM5 says
    const target = o.metres * UNITS_PER_METRE, surge = this.pulling ? 1.16 : .93, v = o.speed * UNITS_PER_METRE * surge + clamp((target - this.s) * .9, -.6 * o.speed * UNITS_PER_METRE, 50);
    this.speed += (Math.max(0, v) - this.speed) * Math.min(1, dt * 5);
    if (this.speed < .02) this.speed = 0;
    this.s += this.speed * dt;
    this.#rebase(); this.#stream();
    const st = this.stroke;
    if (st) { st.t += dt; const k = Math.min(1, st.t / st.length); this.u = lerp(st.from, st.to, st.to === 1 && st.from < 0 ? k : k + (k - k * k) * .15); if (this.u < 0) this.u += 2; }
    const U = this.R.U, x = path(this.s), z = this.z(this.s), turn = heading(this.s + 3), b = this.boat.group;
    this.ahead.set(-Math.sin(turn), 0, -Math.cos(turn));
    const bob = Math.sin(this.time * 1.25) * .025 + Math.sin(this.time * 2.1 + 1) * .012, lift = this.boost * .22;
    this.pos.set(x, .02 + bob + lift, z); b.position.copy(this.pos); b.rotation.set(0, 0, 0); b.rotation.order = "YXZ"; b.rotation.y = turn; b.rotation.x = (this.pulling ? -.012 : .008) + this.boost * .035; b.rotation.z = Math.sin(this.time * .9) * .012;
    this.boat.set(this.u, Math.sin(this.time * .31) * .22);

    this.#items(o, dt); this.#drops(dt); this.#landmarks();
    U.uTime.value = this.time; U.uCalm.value += ((o.calm ? .25 : 1) - U.uCalm.value) * Math.min(1, dt);
    this.R.setMood(mood(this.s));
    U.uBoat.value.set(x, z, this.ahead.x, this.ahead.z);
    const w = clamp(this.speed / 7), glow = o.power === "magnet" ? [1.2, .45, .9] : [1.5, .85, .3];
    U.uWake.value.set(w * (1 + this.boost * 1.2), lerp(.7, glow[0], this.boost || (o.power ? .6 : 0)), lerp(.9, glow[1], this.boost || (o.power ? .6 : 0)), lerp(.88, glow[2], this.boost || (o.power ? .6 : 0)));
    U.uGold.value += ((this.boost > .3 ? 1 : o.power ? .55 : 0) - U.uGold.value) * Math.min(1, dt * 3);
    for (const r of this.rings) r.age += dt;
    for (let i = 0; i < this.R.RINGS; i++) { const r = this.rings[i], q = U.uRing.value[i], c = U.uRingCol.value[i]; if (r && r.age < 6) { q.set(r.x, r.z, r.age, r.w); c.set(r.c[0], r.c[1], r.c[2], r.gold); } else q.w = 0; }
    this.R.finalU.uBoost.value = this.boost;
    this.far.position.set(this.R.camera.position.x, 0, this.R.camera.position.z);
    this.#camera(dt, o.menu);
  }

  #items(o, dt) {
    if (this.itemsAt === null || this.s - this.itemsAt > 20) { this.itemsAt = this.s; this.items = treasure(this.s - 4, this.s + 270).filter(t => !this.taken.has(t.id)); for (const id of this.taken) if (id / 10 * 64 < this.s - 200) this.taken.delete(id); }
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), p = new Vector3(), k = new Vector3(), tint = this.small.geometry.attributes.tint;
    for (const b of this.big) b.visible = false;
    let n = 0, lamp = null;
    for (const t of this.items) {
      if (this.taken.has(t.id)) continue;
      t.x ??= path(t.s);
      const nx = t.x + t.off, d = t.s - this.s;
      p.set(nx, (t.big ? 2.3 : 1.05) + Math.sin(this.time * 1.7 + t.s) * .09, this.z(t.s));
      if (d < 3.2 && !o.menu && this.speed > .3) {
        this.taken.add(t.id);
        if (o.pass(t)) { this.flying.push({ p: p.clone(), t: 0, big: t.big, kind: t.kind }); continue; }
        this.flying.push({ p: p.clone(), t: 0, big: t.big, kind: t.kind, lost: true }); continue;
      }
      if (o.menu && d < 26) continue;
      if (t.big) { const b = this.big[t.kind]; b.visible = true; b.position.copy(p); b.rotation.y = this.time * .7; if (!lamp || d < lamp.d) lamp = { d, p: p.clone(), c: TINT[t.kind] }; }
      else if (n < 110) { const inReach = Math.abs(t.off) <= o.reach ? 1 : .55; q.setFromAxisAngle(up, this.time * 1.6 + t.s); m.compose(p, q, k.setScalar(1)); this.small.setMatrixAt(n, m); tint.setXYZW(n, inReach, inReach, inReach, inReach * 1.3); n++; }
    }
    for (const f of this.flying) {
      f.t += dt * (f.lost ? .9 : 2.6);
      const e = Math.min(1, f.t), to = p.set(this.pos.x, this.pos.y + 1.5, this.pos.z);
      if (f.lost) { f.p.y -= dt * 1.4; } else f.p.lerp(to, 1 - Math.pow(.004, dt * (1 + 3 * e)));
      const size = f.lost ? 1 - e : 1 - .75 * e * e;
      if (f.big) { const b = this.big[f.kind]; b.visible = true; b.position.copy(f.p); b.rotation.y = this.time * 5; b.scale.setScalar(Math.max(.01, size)); } else if (n < 110) { q.setFromAxisAngle(up, this.time * 9); m.compose(f.p, q, k.setScalar(Math.max(.01, size))); this.small.setMatrixAt(n, m); tint.setXYZW(n, 1, 1, 1, f.lost ? .3 : 3); n++; }
      if (f.t >= 1) { f.done = true; if (f.big) this.big[f.kind].scale.setScalar(1); if (!f.lost) this.burst(f.p, f.big ? TINT[f.kind] : [1, .72, .25], f.big ? 70 : 6, f.big ? 4 : 1.6); }
    }
    this.flying = this.flying.filter(f => !f.done);
    this.small.count = n; this.small.instanceMatrix.needsUpdate = true; tint.needsUpdate = true;
    const U = this.R.U;
    if (lamp) { U.uLamp.value.set(lamp.p.x, lamp.p.y, lamp.p.z, 7); U.uLampCol.value.set(...lamp.c); } else U.uLamp.value.w = 0;
    if (this.boost > .02 && !lamp) { U.uLamp.value.set(this.pos.x, .6, this.pos.z, 5 * this.boost); U.uLampCol.value.set(1, .62, .16); }
    this.nextBig = lamp ? lamp.d : Infinity;
  }
  #drops(dt) {
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), k = new Vector3(), tint = this.sparks.geometry.attributes.tint;
    if (this.boost > .3 && Math.random() < dt * 40) this.#drop(this.pos.x + (Math.random() - .5) * 2.4, .1, this.pos.z + (Math.random() - .5) * 8, 0, .8 + Math.random() * 1.6, 0, .03 + Math.random() * .05, [1, .7, .25], 1.4, 3);
    let n = 0;
    for (const d of this.drops) {
      d.age += dt; d.vy -= (d.glow ? 2.2 : 9) * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.age > d.life || d.y < -.1) { d.gone = true; continue; }
      const s = d.size * (1 - (d.age / d.life) ** 2); m.compose(p.set(d.x, d.y, d.z), q, k.set(s, s * 1.3, s)); this.sparks.setMatrixAt(n, m); tint.setXYZW(n, ...d.colour, .25 + d.glow); n++;
    }
    this.drops = this.drops.filter(d => !d.gone); this.sparks.count = n; this.sparks.instanceMatrix.needsUpdate = true; tint.needsUpdate = true;
  }
  #landmarks() {
    for (const t of this.towers) t.visible = false;
    const every = LANDMARK_EVERY * UNITS_PER_METRE, first = Math.max(1, Math.floor((this.s - 100) / every));
    for (let i = first; i <= first + 1; i++) {
      const l = landmark(i), d = l.s - this.s;
      if (d < -80 || d > 2400) continue;
      // from far off it is drawn nearer and smaller, so it can be seen growing for a kilometre
      const D = Math.max(d, 1), near = D < 330 ? D : 330 + 190 * (1 - Math.exp(-(D - 330) / 800)), size = D < 330 ? 1 : Math.pow(near / D, .62), t = this.towers[i % 4];
      t.visible = true; t.position.set(lerp(centre(this.s + near) + (l.x - centre(l.s)), l.x, D < 330 ? 1 : smooth(520, 330, D)), 14 * smooth(330, 800, D), this.z(this.s + (d < 1 ? d : near))); t.scale.setScalar(size); t.rotation.y = i * 1.7; t.userData.noShadow = D > 200;
    }
  }

  // ---- where it is seen from
  #camera(dt, menu) {
    const cam = this.R.camera, tall = cam.aspect < 1;
    const side = menu ? 0 : .25 + .17 * Math.sin(this.s / 380 + 1.2), want = heading(this.s + (menu ? 4 : 13)) + (menu ? .62 + .25 * Math.sin(this.time * .09) : side);
    if (this.yaw === null) this.yaw = want;
    this.yaw += (want - this.yaw) * Math.min(1, dt * .9);
    const dist = menu ? (tall ? 8.6 : 9.5) : 11.2 - this.boost * 1.2, high = menu ? (tall ? 2.5 : 2.7) : 3.5 - this.boost * .5, off = menu ? (tall ? 0 : 2.4) : 2.6 * Math.min(1, side * 4);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = -fz, rz = fx;
    const ex = this.pos.x - fx * dist + rx * off, ez = this.pos.z - fz * dist + rz * off;
    if (!this.eye) this.eye = new Vector3(ex, high, ez);
    const k = Math.min(1, dt * 7); this.eye.x += (ex - this.eye.x) * k; this.eye.z += (ez - this.eye.z) * k; this.eye.y += (high - this.eye.y) * Math.min(1, dt * 1.5);
    cam.position.copy(this.eye); cam.rotation.set(menu && tall ? -.36 : menu ? -.10 : -.135, this.yaw, 0);
    const fov = menu && tall ? 60 : tall ? 66 : 42 + this.boost * 9;
    if (Math.abs(cam.fov - fov) > .01) { cam.fov += (fov - cam.fov) * (this.fovSet ? Math.min(1, dt * 2.5) : 1); this.fovSet = true; cam.updateProjectionMatrix(); }
  }
  get focus() { return this.pos; }
  render() { this.R.render({ focus: this.pos, ahead: this.ahead }); }
}
