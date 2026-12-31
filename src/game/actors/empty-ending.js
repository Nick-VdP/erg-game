// The end of the story. She slips free when you stop, drifts up, and fits. Then her light goes out over everything, and the
// tide comes back over the whole way you have come. Once it has begun it runs by itself, whatever the rower does.
import { Vector3 } from "../../../lib/three.module.min.js";
import { clamp, lerp, seed, smooth } from "../maths.js";
import { UNITS_PER_METRE } from "../course.js";
import empty, { ASK, CALL, LENGTH, jetty } from "../worlds/empty.js";
import { PALS, elder, lantern } from "../worlds/empty-models.js";

// Seconds after she has slipped free: she says goodbye to one, then to the other, goes up, fits; nothing moves; then her light.
const FIRST = 2.6, SECOND = 5.6, FITS = 14.2, LIGHT = 18.0;
/** Notes of her theme, in seconds after LIGHT, at this pace: every place wakes on one of them. See finale() in sound/band.js. */
export const PACE = 2.2; const NOTES = [.6, 1 * PACE + .6, 2 * PACE + .6, 3 * PACE + .6, 5 * PACE + .6, 6 * PACE + .6, 7.12 * PACE + .6, 8.47 * PACE + .6, 9.47 * PACE + .6];
const FRONT = [[NOTES[1] - 1.0, 1.03], [NOTES[1], .955], [NOTES[2], .835], [NOTES[3], .735], [NOTES[4] - 1.2, .600], [NOTES[4], .575], [NOTES[5], .465], [NOTES[6], .345], [NOTES[7], .070], [NOTES[8], -.05]], HOME = LIGHT + NOTES[8] + 3.6;
const along = (table, t) => { if (t <= table[0][0]) return table[0][1]; for (let i = 1; i < table.length; i++) if (t < table[i][0]) return lerp(table[i - 1][1], table[i][1], (t - table[i - 1][0]) / (table[i][0] - table[i - 1][0])); return table.at(-1)[1]; };
const ease = x => smooth(0, 1, x);

/** gap: { dir, size }. earth: the plate. Returns { t, tick, event, moonAt, shot, hands }. */
export function makeEnding(stage, { gap, earth }) {
  const { R, halos } = stage, a = new Vector3(), b = new Vector3(), c = new Vector3(), end = new Vector3(), from = new Vector3(), eye = new Vector3(), look = new Vector3(), E = new Vector3(), L = new Vector3(), w = [0, 0, 0, 0];
  let t = stage.ending === "tide" ? LIGHT - 2 : -1, back = t > 0, going = !back, asked = false, pulls = 0, dry = false, near = 90, calm = 0, fit = back, lit = false, front = 1.03, set = false, home = false;

  // ---- the last landing place, and who has been waiting there
  let pier = null; const PIER = CALL + 96, lampAt = new Vector3();
  function build() {
    seed(77); const pal = PALS.amber, wood = stage.mesh(B => { jetty(B, [0, 0, 0], -1, 9.5, pal); }), post = stage.mesh(B => { B.tf = p => [p[0] - .7, p[1] + .5, p[2] - 1.0]; lantern(B, "post"); B.tf = null; }), light = stage.mesh(B => { B.tf = p => [p[0] - .7, p[1] + .5, p[2] - 1.0]; lantern(B, "light"); B.tf = null; }, { shadow: false });
    const parts = Object.fromEntries(["body", "head", "arm"].map(k => { seed(9); return [k, stage.mesh(B => elder(B, k), { jit: .03 })]; })); for (const m of Object.values(parts)) { m.scale.setScalar(1.58); m.rotation.order = "YXZ"; }
    pier = { things: [wood, post, light], ...parts, up: 0, face: 0 };
  }
  function landing(dt) {
    const s = stage.s, there = PIER - s; if (there > 420 && t < 0) { if (pier) drop(); return; } if (!pier) build();
    // it waits a little ahead for as long as you pull, and comes alongside when you stop
    const rest = asked && (stage.play?.resting ?? 0) > 1.4 || t >= 0, to = rest ? 6.4 : Math.max(44, there); if (there > 90) near = there; else near += clamp((to - near) * .9, t >= 0 ? -30 : -18, 6) * dt;
    const at = s + near, x = empty.path(at) - 4.7, y = empty.waterY(at) - .15 + Math.sin(stage.time * .6) * .05, z = stage.z(at), turn = empty.heading(at); for (const m of pier.things) { m.position.set(x, y, z); m.rotation.y = turn; }
    const cs = Math.cos(turn), sn = Math.sin(turn), seat = -.28; pier.body.position.set(x + seat * cs, y + .66 + .10, z - seat * sn); pier.body.rotation.y = turn + 1.42;
    // the head follows her, or you
    const sit = pier.body.rotation.y; a.set(0, .62 * 1.58, .06 * 1.58).applyAxisAngle(c.set(0, 1, 0), sit).add(pier.body.position); pier.head.position.copy(a); b.copy(t >= 0 || near > 26 ? stage.moon.pos : stage.pos).sub(a); if (t < 0 && near <= 26) b.y += 1.4; let yaw = Math.atan2(b.x, b.z) - sit; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); const tilt = Math.atan2(b.y, Math.hypot(b.x, b.z)), k = Math.min(1, dt * 2.4); pier.face += (clamp(yaw, -1.1, 1.1) - pier.face) * k; pier.nod = (pier.nod ?? 0) + (clamp(tilt, -.3, .75) - (pier.nod ?? 0)) * k; pier.head.rotation.set(-pier.nod * .85, sit + pier.face, 0);
    pier.up += ((t > 1.0 && t < FIRST + 1.2 ? 1 : 0) - pier.up) * Math.min(1, dt * 1.8); a.set(.215 * 1.58, .51 * 1.58, .03 * 1.58).applyAxisAngle(c, sit).add(pier.body.position); pier.arm.position.copy(a); pier.arm.rotation.set(lerp(.80, -.95, pier.up), sit + lerp(-.25, .10, pier.up), 0);
    lampAt.set(x - .7 * cs - 1.0 * sn, y + .5 + 2.27, z + .7 * sn - 1.0 * cs);
  }
  function drop() { for (const m of [...pier.things, pier.body, pier.head, pier.arm]) stage.remove(m); pier = null; }
  /** The small warm star beside the gap, which turns out to be a lantern. */
  function lampStar() {
    const m = stage.s / UNITS_PER_METRE, k = smooth(14420, 14780, m), cam = R.camera.position, q = gap.size, f = 1 + .09 * Math.sin(stage.time * 6.1) * Math.sin(stage.time * 2.3); if (home || t > LIGHT + 3) return;
    a.set(gap.dir.x - q * 1.45, gap.dir.y - q * 1.25, gap.dir.z).normalize().multiplyScalar(600).add(cam); const far = 600 * lerp(.0052, .010, smooth(0, 14000, m)); if (k > 0 && pier) a.lerp(lampAt, k); else if (k > 0) { const s = PIER; b.set(empty.path(s) - 5.4, empty.waterY(s) + 2.7, stage.z(s)); a.lerp(b, k); }
    halos.add(a.x, a.y, a.z, lerp(far, 1.7, k) * f, [1, .66, .30], .95); halos.add(a.x, a.y, a.z, lerp(far * 2.6, 6, k), [1, .56, .22], .22 * f);
    if (k > .5) { const U = R.U; U.uLamp2.value.set(lampAt.x + .3, lampAt.y, lampAt.z + .3, 5.5 * f); U.uLampCol2.value.set(1, .66, .30, .16); }
  }

  /** The rope slips free. early: she did not wait any longer. */
  function free(early) {
    if (t >= 0) return; t = 0; const p = stage.play; if (early) stage.voice?.say("Well. One of you had to."); if (p) { p.challenge = null; p.boosts = false; p.charge = 0; p.boost = 0; p.power = null; }
    stage.quiet = true; stage.bare = true; stage.keep?.("tide"); stage.sound?.play("slip", 1); from.copy(stage.moon.pos);
  }

  /** The row was ended in the middle of it: she stays in her place, and the next one goes on with the tide, from its beginning. */
  function again() { t = LIGHT - 2; back = true; going = lit = set = false; fit = true; heard = bang = 0; front = 1.03; earth.tide = 1.03; R.U.uDawn.value.set(0, 0, 0, 0); stage.quiet = stage.bare = false; stage.hum(0); }

  // ---- where she is: with the one, with the other, then up, and as large as she really is
  const dirOf = (v, cam) => v.sub(cam).normalize();
  function place(out, dt) {
    if (t > LIGHT + 1.3) flight(dt); const cam = set ? eye : R.camera.position, m = stage.moon, D = 160; end.copy(gap.dir).multiplyScalar(D).add(cam); const true_ = D * Math.tan(gap.size) * 1.015 / .95, now = Math.sin(stage.time * .9) * .16;
    if (t >= FITS) { m.grow = true_; out.copy(end); m.pos.copy(end).addScaledVector(stage.moved, -.86); m.vel.set(0, 0, 0); return; }
    if (pier) a.copy(pier.body.position).add(b.set(1.5, 3.7 + now, .2)); else a.copy(stage.pos).add(b.set(-3, 4, -5)); c.copy(stage.pos).addScaledVector(stage.right, -1.7).addScaledVector(stage.ahead, 1.3); c.y += 3.9 + now;
    if (t < FIRST) { out.lerpVectors(from, a, ease(t / (FIRST - .8))); return; } if (t < SECOND) { out.lerpVectors(a, c, ease((t - FIRST) / 1.9)); return; }
    // up: she keeps the same size to the eye, because she grows as she goes
    const k = (t - SECOND) / (FITS - SECOND), u = k < .5 ? 2.6 * k * k * (1 - .35 * k) : lerp(2.6 * .25 * .825, 1, ease((k - .5) / .5) * .5 + (k - .5) / .5 * .5), e = clamp(u), d0 = c.distanceTo(cam), d = Math.exp(lerp(Math.log(d0), Math.log(D), smooth(.05, 1, e)));
    dirOf(c, cam); a.copy(gap.dir); b.lerpVectors(c, a, ease(e)); b.y += Math.sin(e * Math.PI) * .035; b.x -= Math.sin(e * Math.PI) * .05; b.normalize(); out.copy(b).multiplyScalar(d).add(cam);
    const size0 = Math.atan(1.9 * .95 / d0), size = lerp(size0, gap.size * 1.015, ease(e)); m.grow = d * Math.tan(size) / .95; m.pos.copy(out).addScaledVector(stage.moved, -.86); m.vel.set(0, 0, 0);
  }

  // ---- her light goes out, and you look down
  function over(dt) {
    const U = R.U, q = t - LIGHT, g = earth.group; if (q > 0) U.uDawn.value.set(q * 1.05 - .05, smooth(0, 1.2, q), smooth(0, .3, q) * smooth(3.4, 1.8, q), smooth(.4, 2.6, q)); if (t < FITS - 1) return;
    g.visible = true; g.scale.setScalar(1); g.rotation.set(0, turn, 0); g.position.set(stage.pos.x + 20, stage.pos.y - 235, stage.pos.z - 60); g.updateMatrixWorld();
    const want = along(FRONT, q); front += (want - front) * Math.min(1, dt * 3.4); earth.tide = q < NOTES[1] - 1.1 ? 1.03 : front;
    wakes.forEach(([note, name, strength], i) => { if (q > note && heard <= i) { heard = i + 1; stage.sound?.play(name, strength); if (name === "firework") bang = 5; } });
    if (bang > 0 && Math.random() < dt * 2.4) { bang--; earth.way(.67 + .05 * (Math.random() - .5), w); earth.world(w[0] + (Math.random() - .5) * 20, 20 + Math.random() * 10, w[1] + (Math.random() - .5) * 20, a); stage.burst(a, [[1, .7, .3], [1, .4, .5], [.5, .9, 1]][bang % 3], 26, 9); }
    if (q > NOTES[4] && q < NOTES[5] + 1 && Math.random() < dt * 26) { earth.way(lerp(.49, .60, Math.random()), w); earth.world(w[0] + (Math.random() - .5) * 26, 3 + Math.random() * 4, w[1] + (Math.random() - .5) * 26, a); stage.drop(a.x, a.y, a.z, (Math.random() - .5) * 2, 3 + Math.random() * 4, (Math.random() - .5) * 2, .16 + .16 * Math.random(), [1, .84, .46], 2.6, 4, .1); }      // moths, from the wood
  }
  let heard = 0, bang = 0, wait = 0, climbs = back; const wakes = [[NOTES[1], "crack", .45], [NOTES[2], "whale", .7], [NOTES[3], "cheer", .6], [NOTES[3] + .7, "firework", .5], [NOTES[4], "moths", .9], [NOTES[5], "splash", .55], [NOTES[6], "tide", 1], [NOTES[8], "lamp", 1]];
  earth.way(0, w); const turn = Math.atan2(-w[2], -w[3]) * -1;      // so that the way home ends looking down the river, toward her
  const P = (u, up, out) => { earth.way(u, w); return earth.world(w[0], up, w[1], out); };
  /** Where it is all seen from: first the whole of it, then along the way behind the tide, and at last low over your own river. */
  function flight(dt) {
    const q = t - LIGHT, along_ = smooth(NOTES[1] - .4, NOTES[2] + 1.2, q), last = smooth(NOTES[7] - 2.6, NOTES[8] + 1.2, q), u = Math.max(.012, front + lerp(.13, .085, smooth(NOTES[3], NOTES[6], q))), h = lerp(lerp(66, 40, smooth(.95, .72, u)), 17, smooth(.44, .12, u));
    earth.world(6, 226, 168, E); earth.world(-4, 0, 6, L); P(Math.min(1, u), 6 + h, a); P(clamp(front - lerp(.035, .075, smooth(.30, .15, u)), .004, 1), lerp(2, 12, smooth(.30, .15, u)), b); E.lerp(a, along_); L.lerp(b, along_);
    earth.way(0, w); earth.world(w[0] - w[2] * 6.2 + -w[3] * 1.0, 14.1, w[1] - w[3] * 6.2 + w[2] * 1.0, a); earth.world(w[0] + w[2] * 34 - w[3] * -1.5, 15.6, w[1] + w[3] * 34 + w[2] * -1.5, b); E.lerp(a, last); L.lerp(b, last);
    if (!set) { set = true; eye.copy(R.camera.position); look.copy(gap.dir).multiplyScalar(200).add(eye); began = q; } const s = smooth(0, 3.2, q - began), k = Math.min(1, dt * 2.6 * s); eye.lerp(E, k); look.lerp(L, Math.min(1, dt * lerp(.5, 3.0, s)));
    a.subVectors(look, eye); flown.yaw = Math.atan2(-a.x, -a.z); flown.pitch = Math.atan2(a.y, Math.hypot(a.x, a.z)); flown.fov = lerp(50, 46, last); return flown;
  }
  let began = 0; const flown = { eye, yaw: 0, pitch: 0, fov: 50 };

  return {
    get t() { return t; }, get gone() { return t >= 0; }, get waiting() { return t >= 0 && !going; }, get lit() { return t > LIGHT; }, get front() { return front; }, place,
    /** 0 to 1: how far the rope has come off. */
    get slipped() { return t < 0 ? 0 : clamp(t / 3.4); },
    /** Seen at the gap: a little closer, and a little up. */
    shot() { if (set) return flown; const k = smooth(14700, 14860, stage.s / UNITS_PER_METRE); return t >= 0 || k > 0 ? { side: lerp(.23, .17, k), dist: lerp(13.5, 12.4, k), high: lerp(4.1, 3.0, k), pitch: lerp(-.075, t > SECOND ? .035 : -.012, k), fov: lerp(45, t > SECOND + 1 ? 41 : 46, k) } : null; },
    tick(dt) {
      if (home) return; const m = stage.s / UNITS_PER_METRE, p = stage.play, menu = stage.o?.menu;
      if (menu && t >= 0 && going) again(); if (m < 14100 && t < 0) { if (pier) drop(); lampStar(); return; }
      const strokes = p?.strokes ?? 0; if (back && !going && !menu && strokes >= 2) { going = true; if (p) p.boosts = false; stage.quiet = stage.bare = true; stage.voice?.say("Where were we. Ah, yes. Look down."); }
      if (t < 0 && !asked && stage.s >= CALL && pulls >= 3 && p && !p.challenge) p.ask({ ...ASK });      // the row began right here
      if (t < 0 && asked && p && p.resting > 4.4 && (near < 13 || p.resting > 8)) free(false);
      if (t >= 0 && going && (t > .1 || near < 13 || (wait += dt) > 5)) t += dt;
      if (t >= 0 && t < LIGHT && going) { stage.sound?.quiet(); if (t < FITS) stage.hum(.5 + .3 * smooth(SECOND, FITS, t)); }
      if (t >= SECOND && !climbs) { climbs = true; stage.sound?.play("ascend", 1); }
      if (t >= FITS && !fit) { fit = true; stage.sound?.play("fit", 1); } if (t >= LIGHT && !lit) { lit = true; stage.hum(0); stage.sound?.finale(PACE); }
      if (t < LIGHT + 4) landing(dt); else if (pier) drop(); lampStar(); over(dt);
      if (t >= HOME && !home) { home = true; stage.homeward?.(); }
    },
    event(name, d) {
      if (name === "challenge" && d.kind === "gap") { asked = true; pulls = 0; } if (name === "drive" && t < 0 && stage.s > CALL - 1) { pulls++; if (asked && pulls === 6 && !dry) { dry = true; stage.voice?.say("She can wait. She is better at it than you."); } if (asked && pulls >= 26) free(true); }
      if (name === "end" && t < 0) free(true);
      if (name === "challengeDone" && d.kind === "gap" && t < 0) free(false);
      if (name === "rebase") { eye.z += d; look.z += d; from.z += d; }
    },
    dispose() { if (pier) drop(); stage.hum(0); stage.quiet = stage.bare = false; },
  };
}
