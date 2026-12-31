// What the player sees move: the world around the boat, the boat, the moon, crystals, drops, the camera.
// The world's own moving things live in actors/<id>.js and get this stage to play on.
import { Matrix4, Mesh, Quaternion, Vector3 } from "../../lib/three.module.min.js";
import { Builder, clamp, hex, lerp, seed } from "./maths.js";
import { CHUNK, DROP, UNITS_PER_METRE } from "./course.js";
import { WORLDS } from "./worlds/index.js";
import HOME from "./worlds/home.js";
import { ACTORS } from "./actors/index.js";
import { RAMPS, crystal, horizon } from "./models.js";
import { geometry, mood } from "./render.js";
import { makeBoat } from "./boat.js";
import { Halos, Moon, Rope } from "./moon.js";
import { SkyWords } from "./sky.js";

const AHEAD = 500, BEHIND = 46, BACK = 512;
const LIGHTS = [1.6, .85, .25];
export const TINT = [[1, .62, .16], [1, .32, .62], [.25, .95, .85]];

/** The nearest place to x at s that is over the water, a little away from the bank. A world without banks close by can say how far from the middle that is: lane, a number or a function of s. */
const overWater = (w, x, s) => { const c = w.centre(s), room = typeof w.lane === "function" ? w.lane(s) : w.lane ?? Math.max(2, w.halfWidth(s) - 1.7); return c + clamp(x - c, -room, room); };

export class Stage {
  constructor(R) {
    this.R = R; this.w = WORLDS[0]; this.index = 0; this.s = 0; this.base = 0; this.speed = 0; this.time = 0; this.u = 1.35; this.boost = 0; this.yaw = null; this.alt = 0; this.pitch = 0;
    this.chunks = new Map(); this.waiting = new Set(); this.taken = new Set(); this.flying = []; this.rings = []; this.drops = []; this.items = []; this.itemsAt = null; this.actors = null; this.sources = []; this.crossing = null; this.still = 9; this.turn = 0;
    this.workers = Array.from({ length: Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) - 2)) }, () => { const w = new Worker(new URL("./chunk.js", import.meta.url), { type: "module" }); w.onmessage = e => this.#arrived(e.data); w.onerror = e => { this.failed = e.message || "The world could not be built."; }; return w; });
    this.pos = new Vector3(); this.ahead = new Vector3(0, 0, -1); this.right = new Vector3(1, 0, 0); this.moved = new Vector3();
    this.halos = new Halos(R); this.boat = makeBoat(R.mat.hero, geometry); R.world.add(this.boat.group); this.moon = new Moon(R, this.halos); this.sky = new SkyWords(this);
    seed(17); this.far = this.mesh(horizon, { mat: R.mat.far, shadow: false });
    seed(2);
    this.small = R.instances(this.geo(B => crystal(B, .30, .86, RAMPS[0], [.5, .4, .7]), .03), 110); this.small.userData.noShadow = true; R.world.add(this.small);
    this.big = RAMPS.map(r => { const m = this.mesh(B => crystal(B, .74, 2.15, r, [.35, .4, .85]), { jit: .03 }); m.visible = false; return m; });
    this.sparks = R.instances(this.geo(B => B.ico([0, 0, 0], 1, 0, 0, [1, 1, 1], [1, 0, .3]), 0), 260); this.sparks.userData.noShadow = this.sparks.userData.noMirror = true; R.world.add(this.sparks);
  }

  /** Colours of boat and rower, from looks.js. Without any it is the boat as it was built. */
  dress(look) { this.boat.dress(look); const c = look.wake; this.wake = c ? hex(c).map(v => .25 + v * 1.1) : null; this.lampCol = look.bowCol ? hex(look.bowCol) : null; }

  /** Whatever a world's own moving things do wrong may cost the picture a detail, but never the row. */
  safely(f) { try { return f(); } catch (e) { if (e.message !== this.wrong) console.error(e); this.wrong = e.message; } }

  // ---- for the actors
  get metres() { return this.s / UNITS_PER_METRE; }
  /** World z of a place s along the course. x needs no change. */
  z(s) { return -(s - this.base); }
  /** Height of the surface at s, as it stands now. */
  level(s) { return this.w.level(s, this.s); }
  geo(build, jit = .05) { const B = new Builder(); B.jit = jit; build(B); return geometry(B.pack()); }
  /** A thing made of flat triangles, added to the world. Remove it with stage.remove(mesh). */
  mesh(build, { mat = this.R.mat.solid, shadow = true, mirror = true, jit, scene = this.R.world } = {}) { const m = new Mesh(typeof build === "function" ? this.geo(build, jit) : build, mat); m.frustumCulled = false; m.userData.noShadow = !shadow; m.userData.noMirror = !mirror; scene.add(m); return m; }
  remove(m) { m.removeFromParent(); m.geometry.dispose(); }
  rope(links, radius, colour) { return new Rope(this.R, links, radius, colour); }
  /**
   * Things that stand at fixed places along the course and move or change. source(s0, s1) gives places [{ s, ... }].
   * make(place) builds one and returns it, tick(thing, place, d, dt) runs every frame (d = distance still to go), drop(thing) takes it away.
   */
  along(source, { make, tick, drop, ahead = 330, behind = 60 }) { const a = { source, make, tick, drop, ahead, behind, live: new Map() }; this.sources.push(a); return a; }
  burst(p, colour, n, force = 2.4) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 2 - .6, v = force * (.4 + Math.random()); this.drop(p.x, p.y, p.z, Math.cos(a) * v, e * v, Math.sin(a) * v, .05 + Math.random() * .07, colour, .9, 2.2); } }
  drop(x, y, z, vx, vy, vz, size, colour, life, glow, fall) { if (this.drops.length < 260) this.drops.push({ x, y, z, vx, vy, vz, size, colour, life, age: 0, glow, fall: fall ?? (glow ? 2.2 : 9) }); }
  /** Tell the world's actors that something happened. */
  event(name, data) { if (name === "hum") this.sound?.hum(data); this.safely(() => this.actors?.event?.(name, data)); }
  /** Her hum: one pure tone, 0 to 1. Everything else that can be heard: stage.sound.play(name, strength), see sound/effects.js. */
  hum(x) { this.sound?.hum(x); }

  // ---- going to a world
  enter(index, metres) {
    for (const a of this.sources) for (const [k, t] of a.live) this.#leave(a, k, t);
    this.sky.drop(); this.safely(() => this.actors?.dispose?.());
    this.sources = []; this.actors = null; this.tweak = null; this.shot = null; this.moonAt = null; this.liftBy = null; this.slopeBy = null; this.landMat = null; this.surfaceMat = null; this.R.ownSky = false; this.behind = null; this.hush = false; this.R.U.uFlash.value = 0; this.liftTo = null; this.moon.grow = this.moon.halo = 1; this.moon.dim = 0; this.moon.present = 1; this.moon.ropeOn = true; this.moon.lampOn = 1;
    for (const pair of this.chunks.values()) for (const m of pair) this.remove(m);
    this.chunks.clear(); this.waiting.clear();
    this.skyward = null; this.bare = false; this.index = index; this.w = this.home ? HOME : WORLDS[index]; this.s = metres * UNITS_PER_METRE; this.base = Math.floor(this.s / BACK) * BACK;
    this.yaw = null; this.eye = null; this.taken.clear(); this.flying.length = this.rings.length = this.drops.length = 0; this.itemsAt = null; this.alt = 0; this.pitch = 0; this.moon.jump();
    const U = this.R.U, water = this.w.water; U.uRise.value = this.w.rise; if (water) water.forEach((c, i) => U.uWater.value[i].set(...c)); else { U.uWater.value[0].set(.40, .70, .52); U.uWater.value[1].set(.075, .50, .47); U.uWater.value[2].set(.018, .255, .33); }
    this.far.visible = this.w.horizon !== false; this.actors = this.safely(() => ACTORS[this.home ? "home" : this.w.id]?.(this)) ?? null; this.#stream();
  }
  /** Fade over to the next world. style: "mist", "white", "dark" or "storm". done() is called when the new world is in view. */
  cross(index, style, arrive, { at = 0, home = false } = {}) { if (this.crossing) return; this.crossing = { index, arrive, at, home, t: 0, out: true }; this.R.finalU.uFadeCol.value.set(...({ mist: [.80, .86, .88], white: [1, 1, 1], dark: [.012, .02, .045], storm: [.66, .62, .74], silver: [.40, .47, .62] }[style] || [.8, .86, .88])); }
  #fade(dt) {
    const c = this.crossing, f = this.R.finalU.uFade;
    if (!c) { f.value = Math.min(1, f.value + dt / 1.6); return; }
    c.t += dt;
    if (c.out) { f.value = Math.max(0, 1 - c.t / 2.2); if (c.t > 2.4) { c.out = false; c.t = 0; this.home = c.home; this.enter(c.index, c.at); c.arrive?.(); } } else if (this.loaded >= 1 || c.t > 12) { this.crossing = null; }
  }

  // ---- the land around the boat
  #arrived(c) {
    if (c.id !== this.w.id) return;
    this.waiting.delete(c.index);
    if (!this.#wanted(c.index) || this.chunks.has(c.index)) return;
    const pair = [];
    const put = (data, mat, scene) => { if (!data || !data.position.length) return; const m = new Mesh(geometry(data), mat); m.frustumCulled = false; m.position.z = this.z(c.index * CHUNK); m.userData.s = () => m.position.z - CHUNK / 2; scene.add(m); pair.push(m); };
    put(c.land, this.landMat ?? this.R.mat.solid, this.R.world); put(c.water, this.surfaceMat ?? (this.w.surface === "ice" ? this.R.mat.ice : this.R.mat.water), this.R.water);
    this.chunks.set(c.index, pair);
  }
  #wanted(i) { return (i + 1) * CHUNK > this.s - (this.behind ?? BEHIND) && i * CHUNK < this.s + AHEAD; }
  #stream() {
    for (const [i, pair] of this.chunks) if (!this.#wanted(i)) { for (const m of pair) this.remove(m); this.chunks.delete(i); }
    for (let i = Math.floor((this.s - (this.behind ?? BEHIND)) / CHUNK); i * CHUNK < this.s + AHEAD; i++) if (!this.chunks.has(i) && !this.waiting.has(i)) { this.waiting.add(i); this.workers[this.turn++ % this.workers.length].postMessage({ id: this.w.id, index: i }); }
  }
  get loaded() { let n = 0; for (let i = Math.floor((this.s - (this.behind ?? BEHIND)) / CHUNK); i * CHUNK < this.s + 260; i++) if (!this.chunks.has(i)) return n / 7; else n++; return 1; }
  /** Numbers in the world stay small, however far the journey goes: now and then everything steps back together. */
  #rebase() {
    const base = Math.floor(this.s / BACK) * BACK, by = base - this.base;
    if (!by) return;
    this.base = base;
    for (const pair of this.chunks.values()) for (const m of pair) m.position.z += by;
    for (const list of [this.rings, this.drops]) for (const q of list) q.z += by;
    for (const f of this.flying) f.p.z += by;
    if (this.eye) this.eye.z += by;
    this.pos.z += by; this.moon.pos.z += by; this.event("rebase", by);
  }

  // ---- the stroke
  drive(length) { this.stroke = { from: this.u > 1 ? this.u - 2 : 0, to: 1, t: 0, length: clamp(length, .45, 1.6) }; this.pulling = true; this.moon.pull(); this.event("drive"); }
  recovery(length) { this.stroke = { from: Math.min(1, this.u > 1 ? 1 : this.u), to: 2, t: 0, length: clamp(length, .7, 4) }; this.pulling = false; this.#ring(); this.event("recovery"); }
  rest() { this.stroke = { from: ((this.u % 2) + 2) % 2, to: 1.35, t: 0, length: 1.2 }; this.pulling = false; }
  #ring() {
    const wet = this.w.surface === "water";
    for (const s of [-1, 1]) {
      const p = this.boat.blade(s, new Vector3());
      this.rings.push({ x: p.x, y: p.y, z: p.z, age: 0, w: .75, c: [1, 1, 1], gold: 0, fresh: true });
      for (let i = 0; i < (this.w.surface === "none" ? 4 : 9); i++) { const a = Math.random() * 6.28, v = .4 + Math.random() * 1.1; this.drop(p.x, wet ? this.level(this.s) + .1 : p.y, p.z, Math.cos(a) * v, 1.1 + Math.random() * 1.9, Math.sin(a) * v, .035 + Math.random() * .05, [.92, 1, .98], .7, wet ? 0 : .8, wet ? 9 : 1.5); }
    }
    while (this.rings.length > this.R.RINGS) this.rings.shift();
  }
  /** Colour the rings of the stroke that was just judged. */
  graded(d) { for (const r of this.rings) if (r.fresh) { r.fresh = false; if (d.clean) { r.gold = 1; r.w = 1.0 + Math.min(d.streak, 20) * .035; r.c = this.boost > 0 ? [1.6, .75, .2] : [1.5, .95, .35]; } } this.event("graded", d); }

  // ---- one step of time
  /** o: metres the boat should have reached, speed (m/s), pass(item) when it goes by, menu, reach, boost, power, calm, streak, lift (-1 to 1, where the boat may rise and sink) */
  tick(dt, o) {
    this.time += dt; this.o = o; this.boost += ((o.boost ? 1 : 0) - this.boost) * Math.min(1, dt * 2.2);
    // travel at the rower's own speed: surging on the pull, easing on the glide, and always ending up where the PM5 says
    const target = o.metres * UNITS_PER_METRE, surge = this.pulling ? 1.16 : .93, v = o.speed * UNITS_PER_METRE * surge + clamp((target - this.s) * .9, -.6 * o.speed * UNITS_PER_METRE, 50);
    this.speed += (Math.max(0, v) - this.speed) * Math.min(1, dt * 5);
    if (this.speed < .02) this.speed = 0;
    this.still = this.speed > .4 ? 0 : this.still + dt;
    this.s += this.speed * dt;
    this.#rebase(); this.#stream(); this.#fade(dt);
    const st = this.stroke;
    if (st) { st.t += dt; const k = Math.min(1, st.t / st.length); this.u = lerp(st.from, st.to, st.to === 1 && st.from < 0 ? k : k + (k - k * k) * .15); if (this.u < 0) this.u += 2; }
    const U = this.R.U, w = this.w, tall = w.travel === "air" || w.travel === "dive", x = w.path(this.s), z = this.z(this.s), turn = w.heading(this.s + 3), b = this.boat.group;
    this.ahead.set(-Math.sin(turn), 0, -Math.cos(turn)); this.right.set(-this.ahead.z, 0, this.ahead.x);
    const bob = w.surface === "ice" ? 0 : Math.sin(this.time * 1.25) * .025 + Math.sin(this.time * 2.1 + 1) * .012, rise = this.boost * .22 + (this.liftBy ?? 0);
    const height = tall ? clamp(this.liftTo ?? o.lift ?? 0, -1, 1) * (w.range ?? 4) : 0; this.alt += (height - this.alt) * Math.min(1, dt * .8);
    const y0 = w.waterY(this.s), slope = this.slopeBy ?? (w.waterY(this.s + 3) - w.waterY(this.s - 3)) / 6; this.pitch += (Math.atan(slope) - this.pitch) * Math.min(1, dt * 6);
    this.moved.copy(this.pos); this.pos.set(x, y0 + .02 + bob + rise + this.alt, z); this.moved.subVectors(this.pos, this.moved); if (this.moved.lengthSq() > 25) this.moved.set(0, 0, 0);
    b.position.copy(this.pos); b.rotation.order = "YXZ"; b.rotation.set((this.pulling ? -.012 : .008) + this.boost * .035 + this.pitch + (tall ? clamp((height - this.alt) * .05, -.16, .16) : 0), turn, w.surface === "ice" ? 0 : Math.sin(this.time * .9) * .012);
    this.boat.set(this.u, Math.sin(this.time * .31) * .22);

    this.halos.clear();
    if (this.lampCol && this.boat.lamp(this.lampAt ??= new Vector3())) this.halos.add(this.lampAt.x, this.lampAt.y, this.lampAt.z, 1.5, this.lampCol, .55 + .08 * Math.sin(this.time * 3.1) * Math.sin(this.time * 7.3));
    let m = mood(w, this.s); if (this.tweak) m = this.safely(() => this.tweak(m)) || m; this.mood = m; this.R.setMood(m);
    this.moon.where = this.skyward || (o.menu || (this.still > 3 && !this.moonAt) ? "beside" : this.moonAt || "tow"); this.moon.bright = .75 + Math.min(o.streak || 0, 15) * .03 + this.boost * .3 + .4 * (this.told ?? 0); this.safely(() => this.moon.tick(dt, this, m));
    U.uLamp2.value.w = 0; for (const a of this.sources) this.safely(() => this.#along(a, dt));      // an actor may light this lamp in its tick; a big crystal close by, or the boost, takes it over
    this.safely(() => this.actors?.tick?.(dt, o));
    this.#items(o, dt); this.#drops(dt); if (this.boost > .02) this.#lights();
    U.uTime.value = this.time; U.uCalm.value += ((o.calm ? .25 : 1) - U.uCalm.value) * Math.min(1, dt); U.uPlane.value = this.w.level(this.s, this.s); U.uDrop.value = this.w.full ? 0 : DROP;
    U.uBoat.value.set(x, z, this.ahead.x, this.ahead.z);
    const f = clamp(this.speed / 7), glow = o.power === "magnet" ? [1.2, .45, .9] : [1.5, .85, .3], g = this.boost || (o.power ? .6 : 0);
    const own = this.wake || [.7, .9, .88];
    U.uWake.value.set(Math.max(f, this.wakeShown || 0) * (1 + this.boost * 1.2), lerp(own[0], glow[0], g), lerp(own[1], glow[1], g), lerp(own[2], glow[2], g));
    U.uGold.value += ((this.boost > .3 ? 1 : o.power ? .55 : this.wake ? .5 : 0) - U.uGold.value) * Math.min(1, dt * 3);
    for (const r of this.rings) r.age += dt;
    for (let i = 0; i < this.R.RINGS; i++) { const r = this.rings[i], q = U.uRing.value[i], c = U.uRingCol.value[i]; if (r && r.age < 6) { q.set(r.x, r.z, r.age, r.w); c.set(r.c[0], r.c[1], r.c[2], r.gold); if (w.surface === "none") this.halos.add(r.x, r.y, r.z, .5 + r.age * .9, r.gold ? r.c : [.6, .8, 1], .5 * r.w * Math.exp(-r.age * 1.1)); } else q.w = 0; }
    this.halos.done();
    this.R.finalU.uBoost.value = this.boost;
    this.far.position.set(this.R.camera.position.x, y0 + (w.farDrop ?? 0), this.R.camera.position.z);
    this.#camera(dt, o.menu); this.safely(() => this.sky.tick(dt));
  }
  /** While the boost runs, a string of small lights hangs along the rope between the two of you. */
  #lights() {
    const { rope } = this.moon, m = this.m4 ??= new Matrix4(), e = m.elements; if (!rope.mesh.visible) return;
    for (let i = 0; i < 9; i++) { rope.mesh.getMatrixAt(2 + i * 2, m); const near = .75 + .25 * Math.sin(this.time * 5 - i * .8); this.halos.add(e[12], e[13] + .03, e[14], .24 * near, LIGHTS, 1.5 * this.boost); }
  }
  #leave(a, k, { thing, place }) { a.drop?.(thing, place); if (thing?.isMesh) this.remove(thing); a.live.delete(k); }
  #along(a, dt) {
    const s0 = this.s - a.behind, s1 = this.s + a.ahead;
    if (a.at === undefined || Math.abs(this.s - a.at) > 12) {
      a.at = this.s; const now = new Map(a.source(s0 - 14, s1 + 14).map(p => [p.id ?? p.i ?? p.s, p]));
      for (const [k, t] of a.live) if (!now.has(k)) this.#leave(a, k, t);
      for (const [k, p] of now) if (!a.live.has(k)) a.live.set(k, { place: p, thing: a.make(p) });
    }
    for (const { thing, place } of a.live.values()) a.tick?.(thing, place, place.s - this.s, dt);
  }

  #items(o, dt) {
    const w = this.w, tall = w.travel === "air" || w.travel === "dive";
    if (this.itemsAt === null || this.s - this.itemsAt > 20) { this.itemsAt = this.s; this.items = this.plain ? [] : w.treasure(this.s - 4, Math.min(w.length - 60, this.s + 270)).filter(t => !this.taken.has(t.id)); }
    const m = this.m4 ??= new Matrix4(), q = this.q4 ??= new Quaternion(), up = this.up ??= new Vector3(0, 1, 0), p = this.p3 ??= new Vector3(), k = this.k3 ??= new Vector3(), tint = this.small.geometry.attributes.tint;
    for (const b of this.big) b.visible = false;
    let n = 0, lamp = null;
    for (const t of this.items) {
      if (this.taken.has(t.id)) continue;
      t.x ??= w.path(t.s);
      const nx = t.x + t.off, d = t.s - this.s;
      p.set(nx, Math.max(this.level(t.s), w.waterY(t.s) - .6) + (t.big ? 2.3 : 1.05) + (t.up || 0) + Math.sin(this.time * 1.7 + t.s) * .09, this.z(t.s));
      if (d < 3.2 && !o.menu && this.speed > .3) {
        this.taken.add(t.id); if (this.taken.size > 400) this.taken.delete(this.taken.values().next().value);
        const caught = o.pass(tall ? { ...t, off: Math.hypot(t.off, (t.up || 0) - this.alt) * .8 } : t);
        this.flying.push({ p: p.clone(), t: 0, big: t.big, kind: t.kind, lost: !caught }); continue;
      }
      if (o.menu && d < 26) continue;
      if (t.big) { const b = this.big[t.kind]; b.visible = true; b.position.copy(p); b.rotation.y = this.time * .7; this.halos.add(p.x, p.y, p.z, 3.4, TINT[t.kind], .35); if (!lamp || d < lamp.d) lamp = { d, p: p.clone(), c: TINT[t.kind] }; }
      else if (n < 110) { const near = Math.hypot(t.off, tall ? (t.up || 0) - this.alt : 0) <= o.reach ? 1 : .55; q.setFromAxisAngle(up, this.time * 1.6 + t.s); m.compose(p, q, k.setScalar(1)); this.small.setMatrixAt(n, m); tint.setXYZW(n, near, near, near, near * 1.3); n++; if (d < 90) this.halos.add(p.x, p.y, p.z, .95, TINT[0], .22 * near); }
    }
    for (const f of this.flying) {
      f.t += dt * (f.lost ? .9 : 2.6);
      const e = Math.min(1, f.t);
      if (f.lost) f.p.y -= dt * 1.4; else f.p.lerp(p.copy(this.pos).setY(this.pos.y + 1.5), 1 - Math.pow(.004, dt * (1 + 3 * e)));
      const size = f.lost ? 1 - e : 1 - .75 * e * e;
      if (f.big) { const b = this.big[f.kind]; b.visible = true; b.position.copy(f.p); b.rotation.y = this.time * 5; b.scale.setScalar(Math.max(.01, size)); } else if (n < 110) { q.setFromAxisAngle(up, this.time * 9); m.compose(f.p, q, k.setScalar(Math.max(.01, size))); this.small.setMatrixAt(n, m); tint.setXYZW(n, 1, 1, 1, f.lost ? .3 : 3); n++; }
      if (f.t >= 1) { f.done = true; if (f.big) this.big[f.kind].scale.setScalar(1); if (!f.lost) this.burst(f.p, f.big ? TINT[f.kind] : [1, .72, .25], f.big ? 70 : 6, f.big ? 4 : 1.6); }
    }
    this.flying = this.flying.filter(f => !f.done);
    this.small.count = n; this.small.instanceMatrix.needsUpdate = true; tint.needsUpdate = true;
    const U = this.R.U;
    if (this.boost > .02 && (!lamp || lamp.d > 25)) { U.uLamp2.value.set(this.pos.x, this.pos.y + .6, this.pos.z, 5 * this.boost); U.uLampCol2.value.set(1, .62, .16, 1); } else if (lamp) { U.uLamp2.value.set(lamp.p.x, lamp.p.y, lamp.p.z, 7); U.uLampCol2.value.set(...lamp.c, 1); }
    this.nextBig = lamp ? lamp.d : Infinity;
  }
  #drops(dt) {
    const m = this.m4, q = this.q0 ??= new Quaternion(), p = this.p3, k = this.k3, tint = this.sparks.geometry.attributes.tint;
    if (this.boost > .3 && Math.random() < dt * 40) this.drop(this.pos.x + (Math.random() - .5) * 2.4, this.pos.y + .1, this.pos.z + (Math.random() - .5) * 8, 0, .8 + Math.random() * 1.6, 0, .03 + Math.random() * .05, [1, .7, .25], 1.4, 3);
    const floor = this.w.surface === "none" ? -1e9 : this.level(this.s) - .1;
    let n = 0;
    for (const d of this.drops) {
      d.age += dt; d.vy -= d.fall * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.age > d.life || (d.y < floor && d.vy < 0)) { d.gone = true; continue; }
      const s = d.size * (1 - (d.age / d.life) ** 2); m.compose(p.set(d.x, d.y, d.z), q, k.set(s, s * 1.3, s)); this.sparks.setMatrixAt(n, m); tint.setXYZW(n, ...d.colour, .25 + d.glow); n++;
    }
    this.drops = this.drops.filter(d => !d.gone); this.sparks.count = n; this.sparks.instanceMatrix.needsUpdate = true; tint.needsUpdate = true;
  }

  // ---- where it is seen from. An actor may set stage.shot = () => ({ dist, high, pitch, fov, side, off }) to change any of it for a while.
  #camera(dt, menu) {
    const cam = this.R.camera, tall = cam.aspect < 1, w = this.w, near = menu ? this.menuView || this.homeView || {} : {}, shot = { ...(menu ? null : w.view), ...(menu || !this.shot ? null : this.safely(() => this.shot())) };
    const side = this.side = menu ? 0 : shot.side ?? .23 + .09 * Math.sin(this.s / 380 + 1.2), want = w.heading(this.s + (menu ? 4 : 13)) + (menu ? (near.yaw ?? .62) + (this.calm || this.menuView ? 0 : near.sway ?? .25) * Math.sin(this.time * .09) : side);
    if (this.yaw === null) this.yaw = want;
    this.yaw += (want - this.yaw) * Math.min(1, dt * (menu && this.menuView !== undefined ? 3 : .9));
    const dist = menu ? near.dist ?? (tall ? 8.6 : 9.5) : (shot.dist ?? 13) - this.boost * 1.2, high = menu ? near.high ?? (tall ? 2.5 : 2.7) : (shot.high ?? 3.9) - this.boost * .4, off = menu ? near.off ?? (tall ? 0 : 2.4) : shot.off ?? 1.15;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = -fz, rz = fx, ground = w.waterY(this.s - 5);
    const ez = this.pos.z - fz * dist + rz * off, ex0 = this.pos.x - fx * dist + rx * off, ex = menu || shot.free || w.surface !== "water" ? ex0 : overWater(w, ex0, this.s + this.pos.z - ez), ey = menu && w.sheetY ? Math.max(this.pos.y + high, w.sheetY(ex, this.s - ez + this.pos.z) + 1) : Math.max(ground + high + this.alt * .75 + (this.liftBy ?? 0) * .8, shot.free ? -1e9 : ground + 1.4);
    if (!this.eye) this.eye = new Vector3(ex, ey, ez);
    const k = Math.min(1, dt * 7); this.eye.x += (ex - this.eye.x) * k; this.eye.z += (ez - this.eye.z) * k; this.eye.y += (ey - this.eye.y) * Math.min(1, dt * 1.8);
    this.told = (this.told ?? 0) + ((menu ? 0 : this.voice?.telling ? 1 : this.unrowed ? .35 : 0) - (this.told ?? 0)) * Math.min(1, dt * 1.5); const pitch = -.074 * this.told + (menu && tall ? near.pitch ?? -.36 : menu ? -.10 : shot.pitch ?? -.135) + (menu ? 0 : clamp(this.pitch * .6, -.3, .3)); this.tilt ??= pitch; this.tilt += (pitch - this.tilt) * Math.min(1, dt * 2);
    // in a bend the viewer would pass through the bushes on the bank: it keeps to the water, and turns so that the boat stays where it is in the picture
    const turn = ex === ex0 ? 0 : Math.atan2(ex - this.pos.x, ez - this.pos.z) - Math.atan2(ex0 - this.pos.x, ez - this.pos.z); this.aside = (this.aside ?? 0) + (turn - (this.aside ?? 0)) * k;
    // below a fall the boat would slide out of the picture at the bottom: the view looks down after it
    const deep = Math.max(4, (this.pos.x - this.eye.x) * fx + (this.pos.z - this.eye.z) * fz), low = menu ? 0 : Math.max(shot.free || w.surface !== "water" ? 0 : clamp(Math.atan2(this.eye.y - this.pos.y - .7, deep) + this.tilt - cam.fov * .0035, 0, .4),
      // and while something is told, however the view is set, the stern, and she, stay above the strip of paper that the words are on
      this.told * clamp(Math.max(Math.atan2(this.eye.y - this.pos.y, Math.max(3, deep - 3.8)), this.moon.shown > .1 ? Math.atan2(this.eye.y - Math.max(this.moon.pos.y, this.pos.y + .35) + this.moon.size * 1.06, Math.max(3, (this.moon.pos.x - this.eye.x) * fx + (this.moon.pos.z - this.eye.z) * fz)) : -1) + this.tilt - cam.fov * .0035, 0, .4)); this.after = (this.after ?? 0) + (low - (this.after ?? 0)) * Math.min(1, dt * 5);
    cam.position.copy(this.eye); cam.rotation.set(this.tilt - this.after, this.yaw + this.aside, this.calm ? 0 : shot.roll ?? 0);
    if (shot.eye) { cam.position.copy(shot.eye); cam.rotation.set(shot.pitch, shot.yaw, 0); this.eye.copy(shot.eye); this.yaw = shot.yaw; this.tilt = shot.pitch; }      // a view of its own, not tied to the boat
    const fov = menu && tall ? 60 : tall ? 66 : (shot.fov ?? 42) + (this.calm ? 0 : this.boost * 8);
    if (Math.abs(cam.fov - fov) > .01) { cam.fov += (fov - cam.fov) * (this.fovSet ? Math.min(1, dt * 2.5) : 1); this.fovSet = true; cam.updateProjectionMatrix(); }
  }
  render() { this.R.render({ focus: this.pos, ahead: this.ahead, level: this.w.waterY(this.s) }); }
}
