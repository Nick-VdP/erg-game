// The echo: a pale boat that rows one of your own rows again beside you, from the metres kept with that row.
import { BufferAttribute, DoubleSide, Mesh } from "../../lib/three.module.min.js";
import { clamp, lerp, smooth } from "./maths.js";
import { UNITS_PER_METRE } from "./course.js";
import { geometry } from "./render.js";
import { makeBoat } from "./boat.js";
import { metresAt, unpack } from "./log.js";

const NEAR = 6.4, SIGHT = 190;       // world units: how far to the side it rows, and up to where it can be seen

/** Which way is out, for every corner of a part: away from the line down its middle, the same for all triangles that meet there. */
function outward(g) {
  const p = g.attributes.position, n = p.count, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], at = i => [p.getX(i), p.getY(i), p.getZ(i)], sums = new Map(), key = q => q.map(v => Math.round(v * 500)).join();
  for (let i = 0; i < n; i++) at(i).forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); });
  const long = [0, 1, 2].reduce((a, k) => (hi[k] - lo[k] > hi[a] - lo[a] ? k : a), 0), half = (hi[long] - lo[long]) / 2, thick = Math.min(half, Math.max(...[0, 1, 2].filter(k => k !== long).map(k => hi[k] - lo[k])) / 2);
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = [at(i), at(i + 1), at(i + 2)], u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const away = a.map((w, k) => { const q = (w + b[k] + c[k]) / 3, mid = (lo[k] + hi[k]) / 2; return k === long ? q - clamp(q, mid - half + thick, mid + half - thick) : q - mid; }), turn = m[0] * away[0] + m[1] * away[1] + m[2] * away[2] < 0 ? -1 : 1;
    for (const q of [a, b, c]) { const s = sums.get(key(q)) ?? sums.set(key(q), [0, 0, 0]).get(key(q)); for (let k = 0; k < 3; k++) s[k] += m[k] * turn; }
  }
  const out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const s = sums.get(key(at(i))), l = Math.hypot(...s) || 1; for (let k = 0; k < 3; k++) out[i * 3 + k] = s[k] / l; }
  g.setAttribute("away", new BufferAttribute(out, 3));
}

export class Echo {
  constructor(stage) {
    this.stage = stage; this.d = null; this.shown = 0; this.lead = null; this.fade = { value: 0 }; this.day = { value: 0 };
    const { R } = stage, vertex = (more, grow = "") => `in vec3 position; in vec3 nrm; in vec3 away; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND} out vec3 vP; flat out vec3 vN; void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vP=p; vN=normalize(mat3(modelMatrix)*nrm); p.y+=bend(p.xz); vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; ${grow} }`;
    const make = (vs, fs, o) => { const m = R.raw(vs, `precision highp float; in vec3 vP; flat in vec3 vN; out vec4 o; uniform vec3 uCam; uniform float uFade,uDay; void main(){ ${fs} }`, { side: DoubleSide, ...o }); m.uniforms.uFade = this.fade; m.uniforms.uDay = this.day; return m; };
    // first only how near everything is, so that no part of it is seen through another; then the glass it is made of; and round
    // the whole of it a line, equally wide on the screen near by and far off: every corner moved out, and a little away from the viewer
    const depth = make(vertex(), "o=vec4(0.);", { colorWrite: false });
    const glass = make(vertex(), `vec3 v=normalize(uCam-vP), n=normalize(vN); if(dot(n,v)<0.) n=-n; float f=1.-dot(n,v), l=.5+.5*n.y; vec3 c=mix(vec3(.26,.52,.74),vec3(.84,.96,1.),l*.75+f*.25); o=vec4(mix(c*.95,c*1.15,uDay),uFade*(.40+.16*l+.16*uDay));`, { transparent: true, depthWrite: false });
    const line = make(vertex("", `vec2 d=(projectionMatrix*viewMatrix*vec4(mat3(modelMatrix)*away,0.)).xy; float k=projectionMatrix[1][1]/projectionMatrix[0][0]; d=vec2(d.x*k,d.y); d/=max(length(d),1e-4); vec4 b=projectionMatrix*(q-vec4(0.,0.,.7,0.)); gl_Position.z=b.z/b.w*gl_Position.w; gl_Position.xy+=vec2(d.x/k,d.y)*min(.0088*gl_Position.w,.22);`),
      "o=vec4(mix(vec3(.80,1.05,1.20),vec3(.015,.11,.21),uDay),uFade*.96);", { transparent: true });
    this.boat = makeBoat(depth, geometry); const { group, parts } = this.boat; group.visible = false; group.renderOrder = R.fx.renderOrder; R.fx.add(group);      // a group inside a group is drawn in its own order: without one it would come before the water, and leave a hole in it
    for (const m of Object.values(parts)) {
      if (m === parts.crew) this.boat.crew.outline(); else outward(m.geometry);
      for (const [mat, order] of [[line, 1], [glass, 2]]) { const c = new Mesh(m.geometry, mat); c.matrix = m.matrix; c.matrixAutoUpdate = false; c.frustumCulled = false; c.renderOrder = order; group.add(c); }      // moves with the part it is a copy of
    }
  }
  /** row: a kept row, or null for none. */
  start(row) { const d = row && unpack(row); this.d = d && d.metres.length > 5 ? d : null; this.shown = 0; this.lead = null; this.u = .3; }
  stop() { this.d = null; this.boat.group.visible = false; this.lead = null; }
  /** seconds since the first pull, metres rowed since then, and the place in this world the row's first metre lies at. */
  tick(dt, seconds, metres, from) {
    if (!this.d) return;
    const { stage } = this, w = stage.w, at = metresAt(this.d, seconds), g = this.boat.group;
    this.lead = at === null ? null : at - metres;                // above zero: the echo is ahead
    const s = at === null ? null : (from + at) * UNITS_PER_METRE, d = s === null ? null : s - stage.s;
    const seen = d !== null && s > 0 && s < w.length && d < SIGHT && d > -40 && !stage.crossing;
    // in the dark its line is light, by day it is dark. Close by it stays faint enough to see your own boat first
    const c = stage.mood?.sunCol; if (c) this.day.value += (smooth(1.1, 1.7, (c[0] + c[1] + c[2]) / 3) - this.day.value) * Math.min(1, dt * 2);
    this.shown += ((seen ? lerp(.8, 1, clamp(Math.abs(d) / 20)) : 0) - this.shown) * Math.min(1, dt * 1.5); this.fade.value = this.shown;
    g.visible = this.shown > .02 && s !== null; if (!g.visible) return;
    const rate = this.d.rate[Math.floor(seconds / this.d.step)] || 0, beat = rate ? 60 / rate : 3, pull = clamp(beat * .33, .6, 1);
    this.u += dt * (this.u % 2 < 1 ? 1 / pull : 1 / Math.max(.8, beat - pull)) * (rate ? 1 : .0);
    const side = clamp(w.halfWidth(s) - 2.6, 4.6, NEAR), turn = w.heading(s + 3), x = w.path(s) + Math.cos(turn) * side, y = w.waterY(s) + .03 + Math.sin(stage.time * 1.1 + 2) * .03 + (w.travel === "air" || w.travel === "dive" ? stage.alt * .6 : 0);
    g.position.set(x, y, stage.z(s) + Math.sin(turn) * -side); g.rotation.order = "YXZ"; g.rotation.set(0, turn, 0);
    this.boat.set(this.u, 0);
  }
}
/** Which row the echo repeats. choice: "off", "last" or "best": the fastest over a distance worth the name. */
export function echoOf(rows, choice) {
  const can = rows.filter(r => r.t && r.metres >= 500);
  if (choice === "last") return can.at(-1) ?? null;
  if (choice === "best") return can.reduce((a, r) => (!a || r.metres / r.seconds * Math.min(1, r.metres / 2000) > a.metres / a.seconds * Math.min(1, a.metres / 2000) ? r : a), null);
  return null;
}
