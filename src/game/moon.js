// She, and what holds you together: the moon, the rope, and soft light around whatever glows.
import { AdditiveBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3, Vector4 } from "../../lib/three.module.min.js";
import { Builder, ICO, clamp, lerp, mulberry } from "./maths.js";
import { geometry } from "./render.js";

const V = () => new Vector3(), Zp = new Vector3(0, 0, 1), WARM = [1.25, 1.15, 1.0];      // WARM: a rope that lies against her

/** Soft round glows that always face the viewer. Each frame: clear(), then add() as many as needed. */
export class Halos {
  constructor(R, count = 160) {
    const g = new PlaneGeometry(2, 2); g.deleteAttribute("normal"); g.deleteAttribute("uv");
    this.place = new InstancedBufferAttribute(new Float32Array(count * 4), 4); this.tint = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    for (const a of [this.place, this.tint]) a.setUsage(DynamicDrawUsage);
    g.setAttribute("place", this.place); g.setAttribute("tint", this.tint);
    this.mesh = new InstancedMesh(g, R.raw(`in vec3 position; in vec4 place,tint; uniform mat4 viewMatrix,projectionMatrix; ${R.BEND} out vec2 vU; out vec4 vT; out float vH; void main(){ vec3 p=place.xyz; p.y+=bend(p.xz); vU=position.xy; vT=vec4(tint.rgb,abs(tint.a)); vec4 v=viewMatrix*vec4(p,1.); float w=abs(place.w); v.xy+=position.xy*w; v.z+=place.w<0.?(w>40.?0.:-w*(.05+.06*w)):min(w*.4,1.2); vH=tint.a<0.?(dot(viewMatrix[1].xyz,v.xyz)+uCam.y-uPlane)/max(.3,place.y-uPlane):1.; gl_Position=projectionMatrix*v; }`,
      `precision highp float; in vec2 vU; in vec4 vT; in float vH; out vec4 o; void main(){ float r=length(vU); if(r>1.) discard; float a=pow(1.-r,2.2)*.55+pow(max(0.,1.-r*2.6),2.)*.6; o=vec4(vT.rgb*vT.a*a*smoothstep(0.,.7,vH),1.); }`, { blending: AdditiveBlending, transparent: true, depthWrite: false }), count);
    this.mesh.frustumCulled = false; this.max = count; this.n = 0; R.fx.add(this.mesh);
  }
  clear() { this.n = 0; }
  /** A size below zero: the glow lies behind what shines, which stays clear in front of it. A strength below zero: as strong, but it fades out down to the surface, which would cut it off in a straight line. */
  add(x, y, z, size, colour, strength = 1) { if (this.n >= this.max) return; this.place.setXYZW(this.n, x, y, z, size); this.tint.setXYZW(this.n++, colour[0], colour[1], colour[2], strength); }
  done() { this.mesh.count = this.n; this.place.needsUpdate = this.tint.needsUpdate = true; }
}

/** One link of a rope along +z, 1 long: three strands laid round each other, two thirds of a turn, so that the next link goes on where it ends. */
function strands(B, r, colour) {
  const N = 4, light = colour.map(v => Math.min(1, v * 1.16)), dark = colour.map(v => v * .70), ring = k => Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 6.283 + k / N * 4.189, q = r * (i % 2 ? .66 : 1.08); return [Math.cos(a) * q, Math.sin(a) * q, k / N]; });
  for (let k = 0; k < N; k++) { const a = ring(k), b = ring(k + 1); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, c = i % 2 ? dark : light; B.tri(a[i], a[j], b[j], c); B.tri(a[i], b[j], b[i], c); } }
}
/** A rope of short links between two points. Sags when loose, runs straight when tight. round: how many links more to tie it round a ball. */
export class Rope {
  constructor(R, links = 18, radius = .035, colour = [.72, .56, .36], round = 0) {
    const B = new Builder(); B.jit = .02; strands(B, radius, colour);
    this.mesh = R.instances(geometry(B.pack()), links + (round ? round + 2 : 0)); this.mesh.userData.noShadow = radius < .05; R.world.add(this.mesh); this.links = links; this.round = round; this.p = V(); this.q = V(); this.d = V(); this.m = new Matrix4(); this.r = new Quaternion(); this.k = V(); for (const k of ["u", "v", "w", "mid", "arm"]) this[k] = V();
  }
  #link(i, fat = 1) { this.d.subVectors(this.q, this.p); const l = this.d.length() || .001; this.m.compose(this.p, this.r.setFromUnitVectors(Zp, this.d.divideScalar(l)), this.k.set(fat, fat, l * 1.02)); this.mesh.setMatrixAt(i, this.m); }
  /** pulse: 0 to 1 along the rope, where light runs (or below 0 for none). strands: colours woven in. ball: { c, r } at its far end, for a rope with links to tie it round. */
  set(a, b, sag, { pulse = -1, glow = [1, .85, .5], strands = null, ball = null } = {}) {
    const t = this.mesh.geometry.attributes.tint, at = (u, out) => { out.lerpVectors(a, b, u); out.y -= sag * 4 * u * (1 - u); return out; }, { links, round } = this, n = round && ball ? links + round + 2 : links;
    for (let i = 0; i < links; i++) { at(i / links, this.p); at((i + 1) / links, this.q); this.#link(i); }
    if (n > links) {      // a loop round the lower part of her, so that her face stays free, and a knot of two turns where the rope arrives
      const { c, r } = ball, u = this.u.subVectors(b, c).normalize(), w = this.w.set(-u.z, 0, u.x), v = this.v; if (w.lengthSq() < .02) w.set(1, 0, 0); w.normalize(); v.crossVectors(u, w); if (v.y > 0) v.negate();
      v.multiplyScalar(.84).addScaledVector(u, .54); const mid = this.mid.copy(v).multiplyScalar(r * .54), arm = this.arm.copy(u).multiplyScalar(r).sub(mid), on = (k, out) => { const f = k / round * 6.2832; return out.copy(c).add(mid).addScaledVector(arm, Math.cos(f)).addScaledVector(w, Math.sin(f) * r * .84); };
      for (let k = 0; k < round; k++) { on(k, this.p); on(k + 1, this.q); this.#link(links + k); }
      this.p.copy(b).addScaledVector(w, -.055); this.q.copy(b).addScaledVector(w, .055); this.#link(n - 2, 2.1); at(1 - .8 / links, this.q); this.p.copy(b).addScaledVector(u, -.01); this.#link(n - 1, 1.7);
    }
    for (let i = 0; i < n; i++) {
      const u = Math.min(1, (i + .5) / links), h = pulse < 0 ? 0 : Math.exp(-(((u - pulse) / .10) ** 2)), c = i < links && strands && strands.length ? strands[i % strands.length] : i < links ? null : WARM;
      t.setXYZW(i, lerp(c ? c[0] : 1, glow[0] * 2, h), lerp(c ? c[1] : 1, glow[1] * 2, h), lerp(c ? c[2] : 1, glow[2] * 2, h), h * 3.2);
    }
    this.mesh.visible = true; this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = t.needsUpdate = true;
  }
  hide() { this.mesh.visible = false; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}

function sphere() {
  const { v, f } = ICO[2], r = mulberry(12), P = [], N = [], C = [];
  const pits = Array.from({ length: 11 }, () => { const y = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - y * y); return [[Math.cos(a) * q, y, Math.sin(a) * q], .16 + r() * .26]; });
  for (const t of f) {
    const p = t.map(i => v[i]), n = [0, 1, 2].map(k => (p[0][k] + p[1][k] + p[2][k]) / 3), l = Math.hypot(...n);
    let shade = 1; for (const [c, w] of pits) { const d = Math.hypot(n[0] / l - c[0], n[1] / l - c[1], n[2] / l - c[2]); if (d < w) shade = Math.min(shade, .78 + .1 * r()); else if (d < w * 1.3) shade = Math.max(shade, 1.05); }
    shade *= .96 + r() * .08;
    for (const q of p) { P.push(...q); N.push(n[0] / l * 127, n[1] / l * 127, n[2] / l * 127, 0); C.push(shade * 200, shade * 200, shade * 200, 255); }
  }
  return geometry({ position: new Float32Array(P), nrm: new Int8Array(N), col: new Uint8Array(C), mat: new Uint8Array(P.length / 3 * 4) });
}

/** How to be with her. where: "tow" behind the boat, "beside" it, "above" and pulling, or a function (out, dt) that says the place itself. */
export class Moon {
  constructor(R, halos) {
    this.R = R; this.halos = halos; this.halo = 1;
    const vs = m => `in vec3 position; in vec3 nrm; in vec4 col; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND} flat out vec3 vN; flat out float vC; out vec3 vP; void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vP=p; vN=normalize(mat3(modelMatrix)*nrm); vC=col.r*1.275; ${m ? "p.y=2.*uPlane-p.y;" : ""} p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
    const fs = m => `precision highp float; flat in vec3 vN; flat in float vC; in vec3 vP; out vec4 o; uniform mat4 viewMatrix; uniform vec4 uMoon; uniform vec3 uMoonCol,uSky[4],uSunCol; uniform float uPlane; void main(){ ${m ? "if(vP.y<uPlane) discard;" : ""} vec3 n=normalize(mat3(viewMatrix)*vN), l=normalize(vec3(uMoon.x,.10,uMoon.y)); float k=dot(n,l), lit=smoothstep(-.10,.16,k), body=smoothstep(-.10,.92,k/(uMoon.y>0.?1.:max(.4,uMoon.x))*.84+n.y*.16);
      // a lantern of many small panes and no paper disc: palest where the light falls straight on her, amber where she turns away
      vec3 pane=mix(vec3(.50,.33,.17),vec3(1.05,1.02,.98),body)*(1.+1.4*(vC-.96)); vec3 c=mix(vec3(.085,.10,.17)*(.5+uMoon.z*.5)+(uSky[1]*.05+uSky[2]*.15)*min(1.,uSunCol.g),uMoonCol*uMoon.z*(1.+.22*min(1.,uSunCol.g))*pane,lit)*vC; o=vec4(c,1.); }`;
    Object.assign(R.U, { uMoon: { value: new Vector4(0, 1, 1, 0) }, uMoonCol: { value: new Vector3(1.35, 1.16, .84) } });
    const mat = R.raw(vs(0), fs(0)); R.addMirror(mat, R.raw(vs(1), fs(1)));
    this.mesh = new Mesh(sphere(), mat); this.mesh.frustumCulled = false; this.mesh.userData.noShadow = true; R.world.add(this.mesh);
    this.rope = new Rope(R, 22, .024, [.74, .58, .36], 16); this.tight = 0; this.pos = V(); this.vel = V(); this.want = V(); this.stern = V();
    this.where = "tow"; this.present = 1; this.shown = 1; this.full = .1; this.bright = 1; this.brightNow = 1; this.dim = 0; this.pulse = -1; this.time = 0; this.set = false; this.ropeOn = true; this.strands = []; this.spin = 0; this.lampOn = 1;
  }
  /** grow: a world may have her larger, where she is strong. */
  get size() { return (.40 + .55 * this.full) * (this.grow ?? 1); }
  pull() { this.pulse = 0; }
  jump() { this.set = false; }
  /** In a bend, or when the view swings round, she would come between the viewer and the rower: she moves aside then, to the nearer side. A place given as a function asks for it with a field: clear. */
  #clear(b, p, k) {
    const cam = b.R.camera.position, yaw = b.yaw ?? 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx, dx = p.x - cam.x, dz = p.z - cam.z, deep = dx * fx + dz * fz, bx = b.pos.x - cam.x, bz = b.pos.z - cam.z, far = bx * fx + bz * fz;
    if (deep < 1 || far < deep) return;
    const at = (dx * rx + dz * rz) / deep * far, rower = bx * rx + bz * rz, room = 1.25 + this.size * far / deep, gap = at - rower; if (Math.abs(gap) >= room || Math.abs((p.y - cam.y) / deep * far - (b.pos.y + 1.3 - cam.y)) > 1.2 + this.size * far / deep) return;
    const by = ((gap > .5 ? room : -room) - gap) * deep / far * k; p.x += rx * by; p.z += rz * by;
  }
  /** b: where the boat is and which way it goes. mood: the light now, for how much she lights around her. */
  tick(dt, b, mood) {
    this.time += dt;
    const { want, pos, vel } = this, t = this.time, bob = Math.sin(t * 1.1) * .13 + Math.sin(t * .63 + 2) * .08, size = this.size;
    b.boat.spot("tie", this.stern);
    if (typeof this.where === "function") this.where(want, dt);
    else if (this.where === "beside") { const y = b.yaw ?? 0, near = b.homeView?.moon, l = near ? near[0] : b.R.camera.aspect < 1 ? 1.55 : 2.9; want.copy(b.pos); want.x -= Math.cos(y) * l; want.z += Math.sin(y) * l; want.y += (near ? near[1] : b.R.camera.aspect < 1 ? 2.95 : 2.1) + bob; }      // on the left as you see it, clear of the rower
    else if (this.where === "above") want.copy(b.pos).addScaledVector(b.ahead, 5.5).setY(b.pos.y + 6.8 + size + bob);
    else want.copy(b.pos).addScaledVector(b.ahead, -(5.7 + size)).addScaledVector(b.right, Math.sin(t * .37) * .5).setY(b.pos.y + 1.75 + size * .4 + bob);
    if (!this.set) { pos.copy(want); vel.set(0, 0, 0); this.set = true; }
    const clear = this.where === "tow" || this.where.clear; if (clear) this.#clear(b, want, 1);
    // she hangs on the rope like something heavy: late to start, late to stop
    const k = 9, c = 4.6; for (const a of ["x", "y", "z"]) { vel[a] += ((want[a] - pos[a]) * k - vel[a] * c) * dt; }
    pos.addScaledVector(vel, dt); if (b.moved) pos.addScaledVector(b.moved, .86);
    if (clear) this.#clear(b, pos, Math.min(1, dt * 4));
    this.shown += (this.present - this.shown) * Math.min(1, dt * 1.6); this.brightNow += (this.bright * (1 - this.dim) - this.brightNow) * Math.min(1, dt * 2.5);
    const s = size * this.shown, glow = this.brightNow * (1 + .05 * Math.sin(t * 2.3)), seen = glow < 1 ? glow : 1 + .35 * (1 - Math.exp(1 - glow)), U = this.R.U;      // seen: however strongly she lights the world, she herself stays a moon and not a white hole
    this.mesh.visible = this.shown > .02; this.mesh.position.copy(pos); this.mesh.scale.setScalar(Math.max(.001, s)); this.spin += dt * .12; this.mesh.rotation.set(.3, this.spin, .15);
    const angle = Math.acos(clamp(2 * this.full - 1, -1, 1)); U.uMoon.value.x = Math.sin(angle); U.uMoon.value.y = Math.cos(angle); U.uMoon.value.z = .30 + .62 * seen + .18 * mood.stars * seen;
    // behind her, so that she keeps her edge; by day only a little, or it lies over the picture like milk
    if (this.mesh.visible) { const night = (1 - .72 * clamp(mood.sunCol[1] / 1.3)) * (b.w.surface === "none" ? 1 : -1); this.halos.add(pos.x, pos.y, pos.z, -s * 5, [1, .80, .48], .62 * this.halo * night * seen * this.shown); this.halos.add(pos.x, pos.y, pos.z, -s * 13, [.70, .66, .80], .10 * night * seen * this.shown * Math.min(1.5, (mood.lamp * .34) ** 2)); }
    U.uLamp.value.set(pos.x, pos.y, pos.z, mood.lamp * glow * this.shown * (.75 + .6 * this.full) * this.lampOn); U.uLampCol.value.set(1, .86, .60, .22);
    if (this.pulse >= 0) { this.pulse += dt * 1.7; if (this.pulse > 1.25) { this.pulse = -1; } }
    if (this.ropeOn && this.shown > .05) {
      // a heavy rope: it hangs in a bow while you glide, and every pull draws it straight
      this.tight += ((b.pulling && b.speed > .2 ? 1 : 0) - this.tight) * Math.min(1, dt * (b.pulling ? 8 : 1.5));
      this.p2 ??= V(); this.p2.subVectors(this.stern, pos).normalize().multiplyScalar(s * 1.01).add(pos);
      const d = this.p2.distanceTo(this.stern), slack = clamp(.15 * d + .02 * Math.sin(t * 1.3), .05, .62) * clamp(1.9 - d * .18, .1, 1) * (1 - .94 * this.tight);
      this.rope.set(this.stern, this.p2, slack, { pulse: this.pulse, strands: this.strands, ball: this.shown > .9 ? { c: pos, r: s * 1.012 } : null });
    } else this.rope.hide();
  }
}
