// The echo: a pale boat that rows one of your own rows again beside you, from the metres kept with that row.
import { FrontSide, NormalBlending } from "../../lib/three.module.min.js";
import { clamp, lerp } from "./maths.js";
import { UNITS_PER_METRE } from "./course.js";
import { geometry } from "./render.js";
import { makeBoat } from "./boat.js";
import { metresAt, unpack } from "./log.js";

const NEAR = 6.4, SIGHT = 190;       // world units: how far to the side it rows, and up to where it can be seen

export class Echo {
  constructor(stage) {
    const R = this.stage = stage; this.d = null; this.shown = 0; this.lead = null;
    this.fade = { value: 0 };
    this.mat = R.R.raw(`in vec3 position; in vec3 nrm; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.R.BEND} out vec3 vP; flat out vec3 vN; void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vP=p; vN=normalize(mat3(modelMatrix)*nrm); p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      `precision highp float; in vec3 vP; flat in vec3 vN; out vec4 o; uniform vec3 uCam; uniform float uFade; void main(){ vec3 v=normalize(uCam-vP); float f=1.-abs(dot(normalize(vN),v)), l=.5+.5*vN.y; vec3 c=mix(vec3(.30,.55,.72),vec3(.86,.97,1.),l*.7+f*.3); o=vec4(c*(.75+.5*f),uFade*(.34+.5*f)); }`,
      { transparent: true, depthWrite: true, side: FrontSide, blending: NormalBlending });
    this.mat.uniforms.uFade = this.fade;
    this.boat = makeBoat(this.mat, geometry); this.boat.group.visible = false; R.R.fx.add(this.boat.group);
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
    // close by it stays faint enough to see your own boat first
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
