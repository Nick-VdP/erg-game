// The Empty: the sky and its river, she who is as light as nothing now, and everything up there that wakes when she comes by.
import { Group, InstancedBufferAttribute, InstancedMesh, AdditiveBlending, BufferAttribute, BufferGeometry, Vector3 } from "../../../lib/three.module.min.js";
import { clamp, h2, hex, lerp, mulberry, seed, smooth } from "../maths.js";
import { MARK_EVERY, UNITS_PER_METRE } from "../course.js";
import empty, { BANKS, BERTHS as berths, DARK, FIGURES, HERD, LAKE, LITTLE, LOOK, berthAt, figureAt, flows, kindAt, openTo } from "../worlds/empty.js";
import * as E from "../worlds/empty-models.js";
import { makeSky } from "./empty-sky.js";
import { makeFigures } from "./empty-figures.js";
import { makeEarth } from "./empty-earth.js";
import { makeEnding } from "./empty-ending.js";
import { makeWings } from "./empty-wings.js";
import { telling } from "./told.js";
const U = UNITS_PER_METRE, WARM = [1, .84, .56];

export default function (stage) {
  const { R, halos } = stage, G = R.U, sky = makeSky(stage), figures = makeFigures(stage, sky), earth = makeEarth(stage, sky), wings = makeWings(stage, sky.paintI), v = new Vector3(), a = new Vector3(), b = new Vector3(), moon = stage.moon, metre = () => stage.s / U;
  stage.landMat = sky.paint; stage.surfaceMat = sky.river; moon.grow = 1.9; moon.ropeOn = false; const warmth = G.uMoonCol.value.clone(); G.uMoonCol.value.set(.80, .68, .50); G.uDawn.value.set(0, 0, 0, 0);
  const { told, since } = telling(stage); let ask = null; const got = kind => (ask?.kind === kind ? ask.got / ask.n : 0), sound = (name, k = 1, n = 0) => stage.sound?.play(name, k, n);

  // ---- the gap: ahead from the first metre on, and always a little larger. And the earth, below it, always a little smaller
  const gap = { dir: new Vector3(), size: .02 }, wide = m => (1.05 + 1.3 * smooth(0, 9000, m) + 1.5 * smooth(8000, 13400, m) + 2.0 * smooth(13200, 14950, m)) / 57.3;
  const ending = makeEnding(stage, { gap, earth });
  /** In a bend it would go behind the numbers in the corners: then it comes along a little, slowly, until the way is straight again. */
  let swing = 0; const w4 = [0, 0, 0, 0];
  function aside(dt, m) {
    const cam = R.camera, w = Math.max(300, 195 * cam.aspect), half = Math.tan(cam.fov * .008727) * cam.aspect, left = Math.max(0, Math.atan((w - 276) / w * half) - gap.size), right = Math.max(0, Math.atan((w - 168) / w * half) - gap.size), yaw = cam.rotation.y, k = stage.o?.menu || ending.gone ? 0 : 1 - smooth(14250, 14600, m);
    swing += ((yaw + clamp(-yaw, -right, left)) * k - swing) * Math.min(1, dt * .9); return swing;
  }
  function hole(dt) {
    const m = metre(), up = lerp(.095, .155, smooth(9000, 14900, m)); gap.size = wide(m); const to = aside(dt, m); v.set(Math.sin(.62), Math.cos(.62), 0).cross(gap.dir.set(0, Math.sin(up), -Math.cos(up))).normalize(); G.uBand.value.copy(v); gap.dir.set(-Math.sin(to) * Math.cos(up), Math.sin(up), -Math.cos(to) * Math.cos(up));
    if (stage.o?.menu && ending.gone) { const cam = R.camera, tall = cam.aspect < 1, yaw = cam.rotation.y + (tall ? .13 : -.22), e = tall ? .015 : .12; gap.dir.set(-Math.sin(yaw) * Math.cos(e), Math.sin(e), -Math.cos(yaw) * Math.cos(e)); gap.size *= tall ? .8 : 1; G.uBand.value.copy(v.set(Math.sin(.62), Math.cos(.62), 0).cross(gap.dir).normalize()); }      // (on the home screen she is where you look)
    G.uGap.value.set(gap.dir.x, gap.dir.y, gap.dir.z, gap.size); G.uRim.value = lerp(.75, 1.2, smooth(12900, 13600, m)) * (ending.gone ? 1.1 : 1);
    if (ending.t > 12) return; const g = earth.group, k = shots.look, cam = R.camera.position; g.visible = m < 13300; if (!g.visible) return; earth.tide = 2;
    const far = 300, open = openTo(stage.s), size = lerp(.40, .15, smooth(0, 12000, m)) * (1 + .5 * Math.abs(open)); a.set(.02 + .42 * open, -.235 - .07 * Math.abs(open), -1).normalize().multiplyScalar(far).add(cam); b.set(stage.pos.x + 40, stage.pos.y - 150, stage.pos.z - 150); a.lerp(b, k); g.position.copy(a); g.scale.setScalar(lerp(size, .92, k)); g.rotation.set(lerp(.42, .12, k), 2.5 + m * .00006, 0); g.updateMatrixWorld(); G.uEarth.value = lerp(1.25, 1.5, k);
    if (k > .3) for (let i = 0; i < 5; i++) { earth.way(.655, w4); earth.world(w4[0] + 9 * Math.cos(i * 2.4), 6, w4[1] + 9 * Math.sin(i * 2.4), a); halos.add(a.x, a.y, a.z, 9 + 1.5 * Math.sin(stage.time * 3 + i), [1, .72, .30], .62 * (k - .3)); }      // the city, with every lamp lit
  }
  stage.tweak = m => {
    sky.set(m); const k = G.uDawn.value.w; if (k > 0) { const s = [.95, 1.02, 1.22]; m.sunCol = m.sunCol.map((c, i) => lerp(c, s[i], k)); m.sun = [gap.dir.x + .2, .46, gap.dir.z]; const l = Math.hypot(...m.sun); m.sun = m.sun.map(c => c / l); m.amb *= 1 + .8 * k; m.stars = lerp(m.stars, 1.3, k); }
    return m;
  };

  // ---- one pull lifts you off the river, and then you drift
  let lift = 0, rise = 0, run = -1;
  function drift(dt) {
    const m = metre(), high = lerp(.36, 1.5, 1 - flows(stage.s)) * lerp(.85, 1.35, m / 15000), want = stage.pulling && stage.speed > .2 ? 1 : 0; rise += (want * 3.4 - lift * 1.5 - rise * 1.6) * dt; lift = Math.max(0, lift + rise * dt);
    stage.liftBy = .10 + high * lift * .62; stage.liftTo = clamp(.5 + .5 * (stage.play?.lift ?? 0)) * lerp(.55, .14, flows(stage.s));
    if (run >= 0) { run += dt * (46 + run * .35); if (run > 520) run = -1; } G.uFlow.value.set(1 + 2 * smooth(0, 1, stage.boost), clamp(1.5 - stage.liftBy * 1.1), run, run < 0 ? 0 : Math.exp(-run / 210));
  }
  const send = () => { run = 4; };

  // ---- she floats ahead of you now, on a rope that hangs loose. Once she runs off, to be caught
  let away = 0, chase = -1, skip = 0, wet = true, loops = -1; const spot = new Vector3(), rope = stage.rope(24, .04, [.72, .56, .36]), bridle = stage.rope(10, .04, [.72, .56, .36]);
  stage.moonAt = out => {
    const t = stage.time; const dark = smooth(13200, 13420, metre()), s = stage.s + away;
    out.copy(stage.pos).addScaledVector(stage.ahead, lerp(5.6, 2.2, dark) + Math.sin(t * .23) * .6).addScaledVector(stage.right, lerp(lerp(-4.9, 4.6, shots.little), -2.6, dark) + Math.sin(t * .31) * .4); out.y += lerp(3.4, 3.3, dark) + Math.sin(t * .47) * .3;
    if (shots.look > .01) { spot.copy(stage.pos).addScaledVector(stage.ahead, .6).addScaledVector(stage.right, -4.4 + Math.sin(t * .31) * .3); spot.y += 1.0 + Math.sin(t * .47) * .3; out.lerp(spot, shots.look); }      // looking down she would hide behind the numbers
    // the storm has let you go: at first you still hang from her, then she comes down beside you and the lines go slack
    const hang = 1 - smooth(40, 190, stage.s); if (hang > 0) { spot.copy(stage.pos).addScaledVector(stage.ahead, 6.4).addScaledVector(stage.right, -1.5 + Math.sin(t * .31) * .5); spot.y += 7.1 + Math.sin(t * .9) * .25; out.lerp(spot, hang); }
    if (away > .5) { const k = smooth(.5, 12, away), hop = Math.abs(Math.sin(skip)); spot.set(empty.path(s) + Math.sin(skip * .5) * 4.5, empty.waterY(s) + 1.7 + hop * 7, stage.z(s)); out.lerp(spot, k); }
    if (shots.back > .01) { spot.copy(stage.pos).addScaledVector(stage.ahead, -8.5).addScaledVector(stage.right, -6.5); spot.y += 5.2 + Math.sin(t * .47) * .3; out.lerp(spot, smooth(0, .8, shots.back)); }      // seen from the front she would stand before the animals
    if (loops >= 0) { const f = loops / 4.4, c = f * Math.PI * 4 - 2.2, r = 6.5 * Math.sin(Math.min(1, f * 1.0) * Math.PI) ** .5; spot.copy(stage.pos).addScaledVector(stage.ahead, Math.cos(c) * r + 1).addScaledVector(stage.right, Math.sin(c) * r); spot.y += 3.2 + Math.sin(c * .5) * 1.2; out.lerp(spot, smooth(0, .15, f) * smooth(1, .82, f)); }
  };
  function play(dt) {
    if (chase >= 0) chase += dt; const want = ask?.kind === "chase" ? lerp(66, 3, got("chase") ** .8) * smooth(0, 2.4, chase) : 0; away += (want - away) * Math.min(1, dt * (want > away ? 1.1 : .9)); if (loops >= 0 && (loops += dt) > 4.4) loops = -1;
    if (away > 4) { const was = Math.floor(skip / Math.PI); skip += dt * 2.5; if (Math.floor(skip / Math.PI) !== was) { splash(moon.pos.x, empty.waterY(stage.s + away) + .2, moon.pos.z); sound("skip", .8, Math.floor(skip / Math.PI) % 6); } }
  }
  function splash(x, y, z) { stage.rings.push({ x, y, z, age: 0, w: 1.5, c: [1.5, 1.2, .8], gold: 1 }); while (stage.rings.length > R.RINGS) stage.rings.shift(); for (let i = 0; i < 16; i++) { const f = i / 16 * 6.283; stage.drop(x, y, z, Math.cos(f) * 3.4, 3 + Math.random() * 3, Math.sin(f) * 3.4, .07 + Math.random() * .08, i % 3 ? WARM : [.75, .9, 1.1], 1.5, 3, 5); } }
  /** The rope, from the stern as ever, but loose: it swings after her. When she goes it slips off her, swings out slowly, and hangs down from the stern into the deep, with nothing on it. */
  function cord() {
    stage.boat.spot("tie", a); const free = ending.slipped; if (ending.t > 21) { rope.hide(); bridle.hide(); return; }
    b.subVectors(a, moon.pos).normalize().multiplyScalar(moon.size * .95).add(moon.pos); const t = stage.time; if (free > 0) { held ??= b.clone().sub(stage.pos); v.copy(held).add(stage.pos); const k = smooth(0, 1, free), hang = Math.sin(t * .9) * .5; b.set(lerp(v.x, a.x - 1.6 + hang, k) - 2.6 * Math.sin(k * Math.PI), lerp(v.y, a.y - 9.6, free ** 1.6), lerp(v.z, a.z + .9, k)); }
    const d = a.distanceTo(b), slack = away > 6 ? .8 + away * .02 : Math.min(Math.sqrt(Math.max(.4, 13.2 ** 2 - d * d)) * .21, Math.max(.35, (b.y - a.y) * .29)) * (1 - free) + 1.5 * Math.sin(free * Math.PI) + .25 * free;      // when she is close it bows a little, but never hangs below the boat
    const loose = smooth(60, 200, stage.s), sag = lerp(.03, slack, loose); if (loose < 1) { v.lerpVectors(a, b, .42); v.y -= sag * .97; stage.boat.spot("ring", spot); v.lerp(spot, smooth(.45, 1, loose)); bridle.set(spot, v, .03 + loose * .5); } else bridle.hide();
    rope.set(a, b, sag, { pulse: moon.pulse, strands: moon.strands, glow: [1, .85, .5] });
  }
  let held = null;

  // ---- the figures, half drawn in stars. Each wakes when she comes by, and keeps you company for a while
  const LEAD = { heron: 50, salmon: 46, goat: 48, stag: 46, moth: 44, cat: 50, dragon: 56, whale: 74, jelly: 52, deer: 50, swan: 50, rower: 104, lamp: 0 }, SPAN = { heron: 230, salmon: 200, goat: 130, stag: 210, moth: 150, cat: 150, dragon: 280, whale: 260, jelly: 60, deer: 270, swan: 240, rower: 0, lamp: 0 };
  const step = (f, moved, size) => { f.q.walk += moved / (size * .30); };
  /** What each of them does while it goes along: o.k is 0 to 1 of its way, go how fast it moves (0 to 1). */
  function behave(f, o, s, side, off, k, go, dt) {
    const y0 = empty.waterY(s), t = f.q.t, turn = empty.heading(s) + Math.PI; let x = empty.centre(s) + side * off, y = y0 + .4; f.q.move += (go - f.q.move) * Math.min(1, dt * 2); f.pitch = 0; f.roll = 0; f.yaw = turn - side * lerp(.75, .10, f.q.move);
    if (f.kind === "heron" || f.kind === "swan") { f.q.fly += ((go > .3 ? 1 : 0) - f.q.fly) * Math.min(1, dt * 1.6); y = y0 - (f.kind === "swan" ? .5 : .2) + f.q.fly * (7 + 16 * smooth(.2, 1, k)); f.q.walk += dt * 3.4 * f.q.fly; f.pitch = .22 * f.q.fly * (1 - k); }
    else if (f.kind === "salmon") { const hop = (t * .42) % 1, up = Math.sin(hop * Math.PI); y = y0 - 5 + up * 17; x = empty.centre(s) + side * lerp(-13, 13, hop) * (Math.floor(t * .42) % 2 ? 1 : -1); f.pitch = -Math.cos(hop * Math.PI) * -1.0; f.q.walk += dt * 6; f.light = smooth(.02, .25, up); if (up < .12 && go > .2 && Math.random() < dt * 20) splash(x, y0, stage.z(s)); }
    else if (f.kind === "moth") { f.q.fly = 1; f.q.walk += dt * 5; y = y0 + 15 + Math.sin(t * .7) * 3; x += Math.sin(t * .5) * 6; f.pitch = -1.1; f.yaw = turn + Math.PI + Math.sin(t * .4) * .4; }
    else if (f.kind === "dragon") { f.q.walk += dt * 3; const c = t * .55; x = empty.centre(s) + Math.sin(c) * 24; y = y0 + 15 + Math.cos(c * 1.3) * 5; f.yaw = turn + Math.cos(c) * -.7; }
    else if (f.kind === "whale") { f.q.walk += dt * 1.3; const c = smooth(0, .5, k) * smooth(1.1, .7, k); y = y0 - 13 + 26 * c + Math.sin(t * .4) * 1.5; f.pitch = .30 * (smooth(0, .3, k) - 2 * smooth(.6, .95, k)); f.yaw = turn - side * .12; }
    else if (f.kind === "jelly") { f.q.walk += dt * 2.0; y = y0 + 12 + k * 10 + Math.sin(f.q.walk) * .8; f.yaw = t * .1; }
    else if (f.kind === "rower") { f.q.u = stage.u; y = y0 + 15 + Math.sin(t * .5) * .8; f.yaw = turn + Math.PI + .5; x += 0; }
    else if (f.kind === "lamp") { y = y0 - 1; f.yaw = 0; }
    f.x = x; f.y = y; f.z = stage.z(s);
  }
  const lone = new Map(); let greeted = 0, drew = stage.s > LITTLE + 200 ? 1 : 0;
  /** From the little one by the water a line goes up and through half the sky, and on to the boat of whoever rows there. It is drawn while you look. */
  function thread(dt) {
    const s = stage.s, end = 12030 * U, f = lone.get(12)?.f; if (!f || s < LITTLE - 26) return; drew = Math.min(1, drew + dt / 17); const light = smooth(end + 30, end - 50, s); if (light <= 0) return;
    const x0 = empty.centre(LITTLE) - 7.4, y0 = empty.waterY(LITTLE) + 1.1, z0 = stage.z(LITTLE), x1 = f.x + 2.4 * Math.sin(f.yaw) * f.size, y1 = f.y + .2 * f.size, z1 = f.z + 2.4 * Math.cos(f.yaw) * f.size, N = 48, cam = R.camera.position;
    const P = (t, o) => { const e = Math.sin(t * Math.PI); return o.set(lerp(x0, x1, t) - 56 * e, lerp(y0, y1, t) + 19 * e ** .8, lerp(z0, z1, t)); };
    P(0, a); for (let i = 1; i <= N * drew; i++) { P(i / N, b); const far = b.distanceTo(cam); figures.line(a.x, a.y, a.z, b.x, b.y, b.z, .05 + far * .0016, light); if (i % 4 === 0 && i < N) figures.star(b.x, b.y, b.z, .16 + far * .0042 * (.7 + .5 * h2(i, 9)), 1, .95, .84, light); a.copy(b); }
  }
  function landmarks(dt) {
    const near = Math.round((stage.s - 40) / (MARK_EVERY * U));
    for (let i = Math.max(1, near - 1); i <= near + 1; i++) {
      const kind = FIGURES[i - 1]; if (!kind || stage.o?.menu && false) continue; const p = figureAt(i), span = SPAN[kind], d = p.s - stage.s, rows = kind === "rower" ? 330 : 0, inside = d < 440 + rows && d > -(span + 70);      // rows: who rows on the sky comes from so far before the landmark, a little ahead of you
      let q = lone.get(i);
      if (!inside) { if (q) { q.f.dispose(); lone.delete(i); } continue; } if (!q) lone.set(i, q = { f: figures.make(kind), s: p.s - rows, was: p.s - rows });
      const lead = LEAD[kind], s = clamp(stage.s + lead, p.s - rows, p.s + span), moved = s - q.s; q.s += moved * Math.min(1, dt * 1.6); const pace = (q.s - q.was) / Math.max(dt, .001); q.was = q.s; const f = q.f, off = Math.abs(p.x - empty.centre(p.s)); step(f, Math.max(0, pace) * dt, f.size);
      const d2 = q.s - stage.s, want = d < 150 ? .80 * smooth(-52, -20, d2) : .16 + .1 * smooth(440, 200, d) + (kind === "heron" ? .7 * got("wake") : 0); f.drawn += (want - f.drawn) * Math.min(1, dt * .9); f.light = lerp(.55, 1, smooth(260, 120, d)) * smooth(-62, -30, d2); if (rows) { f.drawn += (.55 - f.drawn) * (d2 < 330 && d >= 150 ? Math.min(1, dt * .6) : 0); f.light = Math.max(f.light, .9 * smooth(-62, -30, d2)) * smooth(.72, 1, drew); } behave(f, q, q.s, p.side, off, (q.s - p.s) / (span || 1), clamp(pace / 5), dt); f.draw(dt);
      if (d < 120 && greeted < i) { greeted = i; sound("figure", .8, i % 6); }
    }
  }
  // the meadow where they all get up at once and walk along; and the banks where they stand and watch her go by
  const HERDERS = ["heron", "stag", "goat", "salmon", "moth", "deer", "dragon", "whale"], SPOT = [[30, 1, 24], [44, -1, 25], [22, -1, 21], [60, 0, 9], [72, 1, 20], [54, 1, 34], [92, -1, 12], [84, -1, 52]]; let herd = null, crowd = null, woken = 0;
  function meadow(dt) {
    const d = HERD - stage.s, over_ = 9230 * U; if (d > 30 || stage.s > over_ + 90) { if (herd) { herd.forEach(q => q.f.dispose()); herd = null; } return; } herd ??= HERDERS.map(kind => { const f = figures.make(kind); f.size *= .80; return { f, on: 0 }; }); if (ask?.kind === "herd") woken = ask.got;
    const end = smooth(over_ - 260, over_ + 60, stage.s); herd.forEach((q, i) => { const [lead, side, off] = SPOT[i], up = i < woken ? 1 : 0; q.on += (up - q.on) * Math.min(1, dt * 1.1); const s = stage.s + lead - end * (40 + i * 26), f = q.f; step(f, stage.speed * dt, f.size); f.drawn = clamp(q.on * 1.05 * (1 - end * .9)); f.light = lerp(.32, 1, q.on) * (1 - end); if (end > .98 || f.light < .02 && !up) return; behave(f, q, s, side || 1, off + 14 * end, .3, clamp(stage.speed / 5) * q.on, dt); if (i === 7) f.y += 4; f.draw(dt); });
  }
  const WATCH = ["swan", "moth", "salmon", "jelly", "cat", "deer", "goat", "heron", "stag", "goat", "deer", "swan", "jelly", "cat", "moth", "salmon", "heron", "dragon", "deer", "goat"], EACH = 78;
  function watchers(dt) {
    const s = stage.s; if (s < BANKS[0] - 330 || s > BANKS[1] + 60) { if (crowd) { crowd.forEach(q => q?.f.dispose()); crowd = null; } return; } crowd ??= WATCH.map(() => null);
    const far = stage.behind ? stage.behind - 30 : 45; for (let i = 0; i < WATCH.length; i++) { const at = BANKS[0] + 150 + i * EACH, d = at - s; let q = crowd[i]; if (d > 330 || d < -far) { if (q) { q.f.dispose(); crowd[i] = null; } continue; } if (!q) q = crowd[i] = { f: figures.make(WATCH[i]), bow: 0 }; const f = q.f, side = i % 2 ? -1 : 1, off = f.kind === "salmon" || f.kind === "dragon" ? 24 : 27;
      const bow = smooth(74, 34, d) * smooth(-14, 2, d); q.bow += (bow - q.bow) * Math.min(1, dt * 1.6); f.q.bow = q.bow; f.drawn = smooth(320, 190, d) * .92; f.light = lerp(.5, 1, q.bow); f.q.look = side * -.10; behave(f, q, at, side, off, 0, 0, dt); f.yaw = empty.heading(at) - side * 1.15; if (d < 0) { const to = Math.atan2(stage.pos.x - f.x, stage.pos.z - f.z), k = smooth(-6, -40, d); f.yaw += Math.atan2(Math.sin(to - f.yaw), Math.cos(to - f.yaw)) * k; f.light = lerp(f.light, .95, k); }      // she has gone by, and they look after the boat
      if (f.kind === "salmon") f.light *= .9; f.draw(dt); }
  }

  // ---- comets, tied to posts like boats, with their tails in the wind; and later, back again by themselves
  const comet = (n, r) => { seed(60 + n); const c = [["#9fd8ff", "#eaf8ff"], ["#ffb26a", "#fff0cc"], ["#c79aff", "#f4e8ff"], ["#8ff0c8", "#efffe4"], ["#ff9aa8", "#fff0e4"]][n % 5].map(hex); return { m: stage.mesh(B => E.head(B, r, c[0], c[1]), { mat: sky.paint, shadow: false }), c: c[0], r, p: new Vector3(), d: new Vector3(), last: new Vector3() }; };
  function trail(q, dx, dy, dz, long, k) { const { p, c, r } = q; for (let i = 0; i < 4; i++) { const w = (i - 1.5) * .10, l = long * (1 - .13 * i); sky.streak(p.x, p.y, p.z, p.x + (dx + dz * w) * l, p.y + (dy + Math.abs(w)) * l, p.z + (dz - dx * w) * l, r * lerp(1.5, .8, i / 3), .30, k * (.55 - .08 * i), c, i + r * 7); } halos.add(p.x, p.y, p.z, r * 4.6, c, .55 * k); }
  let loosed = 0;
  stage.along((s0, s1) => berths.filter(p => p.s >= s0 && p.s < s1), { ahead: 470, behind: 40,
    make: p => ({ ...comet(p.i, p.r), rope: stage.rope(9, .045, [.9, .75, .5]), go: loosed > p.i ? 9 : 0 }), drop: t => { stage.remove(t.m); t.rope.dispose(); },
    tick(t, p, d, dt) {
      const time = stage.time + p.i * 2.3, x = berthAt(p), y = empty.waterY(p.s), z = stage.z(p.s); if (p.i < loosed && !t.go) { t.go = .001; t.last.copy(t.p); sound("comet", 1, p.i); } a.set(x, y + 1.5, z);
      if (!t.go) { const tug = got("comets") * .5 + .5; t.p.set(x - p.side * (2.6 + Math.sin(time * .7)), y + 4.6 + Math.sin(time * 1.1) * .8 * tug, z - 3.4 + Math.sin(time * .9) * 1.1 * tug); t.d.set(-.80, .34 + .08 * Math.sin(time), .42 + .10 * Math.sin(time * .6)); t.rope.set(a, t.p, .25); }
      else { t.go += dt; const g = t.go, u = g * g; t.p.set(t.last.x - p.side * (g * 1.6 + u * .5), t.last.y + g * 1.5 + u * 1.25, stage.z(p.s) - 3.4 - g * 12 - u * 3.4); t.d.set(p.side * .16, -.30, .94); b.copy(t.p).lerp(a, clamp(.3 + g * .5)); b.y = Math.max(y - .5, b.y - u * 1.5); if (g < 2.4) t.rope.set(a, b, .5 + g * .4); else t.rope.hide(); }
      const k = t.go ? smooth(11, 7, t.go) : 1; t.m.visible = k > .02; t.m.position.copy(t.p); t.m.rotation.set(time * .4, time * .3, 0); if (k > .02) trail(t, t.d.x, t.d.y, t.d.z, 11 + p.r * 5 + (t.go ? 12 : 0), k * 1.7);
    } });
  let back = -1, flight = null;
  function returning(dt) {
    if (back < 0) return; back += dt; if (back > 34) { flight?.forEach(q => stage.remove(q.m)); flight = null; back = -1; return; } flight ??= Array.from({ length: 9 }, (_, i) => comet(i, lerp(.9, 1.6, h2(i, 72))));
    flight.forEach((q, i) => { const u = (back - i * 2.1) / 9.5; q.m.visible = u > 0 && u < 1; if (!q.m.visible) return; const side = i % 2 ? 1 : -1, near = 1 - (2 * u - 1) ** 2, ring = i === 4 ? Math.sin(clamp((u - .45) / .3) * Math.PI) : 0, at = lerp(330, -90, u); v.copy(q.p); q.p.copy(stage.pos).addScaledVector(stage.ahead, at).addScaledVector(stage.right, side * lerp(90 - i * 6, 8 + (i % 3) * 5, near ** .7) * (1 - ring * .6)); q.p.y += lerp(70, 7 + (i % 4) * 3, near); q.d.subVectors(v, q.p); const l = q.d.length(); if (l > .01 && l < 60) q.d.divideScalar(l); else q.d.set(0, .2, -1); q.m.position.copy(q.p); if (u < .52 && u + dt / 9.5 >= .52) sound("comet", .8, i); trail(q, q.d.x, q.d.y, q.d.z, 26 + q.r * 8, 1.7 * smooth(0, .15, u) * smooth(1, .88, u)); });
  }

  // ---- hoops of ice, one behind the other, that ring when they are touched
  const hoops = Array.from({ length: 17 }, (_, i) => ({ i, s: (6104 + i * 38) * U, r: 11.5 + 5 * h2(i, 81) + (i % 4 === 3 ? 5 : 0), tilt: (h2(i, 82) - .5) * .5, turn: (h2(i, 83) - .5) * .4 })), ringing = new Float32Array(17);
  stage.along((s0, s1) => hoops.filter(p => p.s >= s0 && p.s < s1), { ahead: 430, behind: 30,
    make: p => { seed(80 + p.i); const g = new Group(), ice = stage.mesh(B => E.hoop(B, p.r, E.PALS.ice, 26), { mat: sky.paint, shadow: false }), rim = stage.mesh(B => E.rim(B, p.r, [.6, .85, 1.1]), { mat: sky.paint, shadow: false }); return { ice, rim, g, passed: stage.s > p.s }; }, drop: t => { stage.remove(t.ice); stage.remove(t.rim); },
    tick(t, p, d, dt) {
      if (d < 0 && !t.passed) { t.passed = true; ringing[p.i] = Math.max(ringing[p.i], .55); sound("glass", .5, p.i % 7); } const k = ringing[p.i] *= Math.exp(-dt * .55), w = Math.sin(stage.time * 31) * k * .022, x = empty.path(p.s), y = empty.waterY(p.s) + 2.4;
      for (const m of [t.ice, t.rim]) { m.position.set(x, y, stage.z(p.s)); m.rotation.set(0, empty.heading(p.s) + p.turn, p.i + stage.time * .03 * (p.i % 2 ? 1 : -1)); m.scale.set(1 + w, 1 - w, 1); } if (k > .03) { for (let i = 0; i < 7; i++) { const f = i / 7 * 6.283 + stage.time * .8; halos.add(x + Math.cos(f) * p.r, y + Math.sin(f) * p.r, stage.z(p.s), 3.6, [.62, .86, 1.15], .75 * k); } halos.add(x, y, stage.z(p.s), p.r * 1.5, [.35, .6, .95], .20 * k); }
    } });

  // ---- the lake: a slow whirl of stars, as wide as the eye can see
  const N = 6200, rnd = mulberry(15), tri = new BufferGeometry(); tri.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, 1, -.86, 0, -.5, .86, 0, -.5]), 3)); tri.setAttribute("seed", new InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, (_, i) => (i % 4 ? rnd() : rnd() ** .62)), 4)); const uWhirl = { value: { x: 0, y: 0, z: 0, w: 0 } }, uTurn = { value: { x: 0, y: 0, z: 0, w: 0 } };
  const whirl = new InstancedMesh(tri, R.raw(`in vec3 position; in vec4 seed; uniform mat4 viewMatrix,projectionMatrix; uniform vec4 uWhirl,uTurn; uniform vec3 uCam; uniform float uTime; out vec3 vC; void main(){ float r=8.+seed.x*205., arm=floor(seed.y*3.)/3.*6.2832, spread=(seed.z-.5)*(1.-.35*seed.x), a=arm+r*.024+spread*spread*sign(spread)*2.3-uTurn.x*(1.4-.8*seed.x); vec3 c=vec3(uWhirl.x+cos(a)*r,uWhirl.y+.25+(seed.w-.5)*(1.2+6.*exp(-r*.05))+.5*sin(r*.10-uTime*.8),uWhirl.z+sin(a)*r); float t=uTime*(.5+seed.w)+seed.z*40.; float size=mix(.16,.80,pow(seed.w,3.))*(1.+uTurn.y*.35); vec3 q=position*size; q=vec3(q.x*cos(t)-q.z*sin(t),q.z*.35*sin(t*.7),q.x*sin(t)+q.z*cos(t)); vec3 p=c+q; float d=length(p-uCam), wave=exp(-pow((r-uTurn.z)/12.,2.))*uTurn.w; vec3 col=mix(vec3(1.,.80,.46),mix(vec3(.55,.62,1.1),vec3(.95,.55,.85),fract(seed.y*17.)),smoothstep(.05,.75,seed.x)); vC=col*(.45+.9*pow(seed.w,4.))*(.8+uTurn.y*1.2+wave*2.6)*(1.-smoothstep(.15,.5,abs(spread))*.45)*smoothstep(2.,7.,d)*smoothstep(430.,300.,d); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, `precision highp float; in vec3 vC; out vec4 o; void main(){ o=vec4(vC,1.); }`, { uniforms: { ...G, uWhirl, uTurn }, blending: AdditiveBlending, transparent: true, depthWrite: false }), N); whirl.frustumCulled = false; R.fx.add(whirl);
  let turning = 0, glow = 0, wave = 999;
  function lake(dt) { const d = Math.abs(stage.s - LAKE); whirl.visible = d < 620; G.uWhirl.value.z = smooth(640, 430, d); if (!whirl.visible) return; const k = got("lake"); glow += ((ask?.kind === "lake" ? .25 + .75 * k : .25) - glow) * Math.min(1, dt); turning += dt * (.030 + .12 * glow); wave += dt * 42; Object.assign(uWhirl.value, { x: empty.centre(LAKE), y: empty.waterY(LAKE), z: stage.z(LAKE) }); G.uWhirl.value.x = uWhirl.value.x; G.uWhirl.value.y = uWhirl.value.z; G.uWhirl.value.w = turning * 1.1; Object.assign(uTurn.value, { x: turning, y: glow, z: wave, w: Math.exp(-wave / 110) }); }

  // ---- how she was on the first evening: the little one by the water
  const first = new Vector3(); let little = null;
  function small(dt) {
    const d = LITTLE - stage.s; if (d > 330 || d < -60) { if (little) { stage.remove(little); little = null; } return; } if (!little) { seed(12); little = stage.mesh(B => B.ico([0, 0, 0], .56, 2, .012, [1, .93, .80], [2.1, 0, .4]), { mat: sky.paint, shadow: false }); }
    const t = stage.time, k = got("little"); first.set(empty.centre(LITTLE) - 7.4, empty.waterY(LITTLE) + .92 + Math.sin(t * 1.2) * .06 * (1 + 3 * k), stage.z(LITTLE)); little.position.copy(first); little.rotation.y = t * .2; halos.add(first.x, first.y, first.z, 2.4 + k, WARM, .75 + .5 * k + .1 * Math.sin(t * 2.1)); halos.add(first.x, first.y, first.z, 7, [.62, .66, .9], .16 + .2 * k);
  }

  // ---- where it is seen from
  const shots = { under: 0, lake: 0, look: 0, chase: 0, little: 0, rower: 0, rings: 0, back: 0 }, toward = (name, on, speed, dt) => (shots[name] += ((on ? 1 : 0) - shots[name]) * Math.min(1, dt * speed));
  stage.shot = () => {
    const end = ending.shot(); if (end) return end; const o = { side: .23 + .07 * Math.sin(stage.s / 380 + 1.2) }, mix = (k, to) => { if (k > .001) for (const n in to) o[n] = lerp(o[n] ?? { dist: 13.5, high: 4.1, pitch: -.075, fov: 45, off: 1.15 }[n], to[n], k); };
    mix(shots.under, { pitch: .012, fov: 50, high: 3.4 }); mix(shots.rings, { fov: 50, high: 3.4, pitch: -.02 }); mix(shots.lake, { high: 8.0, pitch: -.240, dist: 15.5, fov: 48, side: .16 }); mix(shots.chase, { fov: 50, dist: 14.5, pitch: -.02, side: .12 }); mix(shots.little, { side: .40, fov: 40, pitch: -.11, dist: 12, off: 2.6 }); mix(shots.rower, { pitch: .045, fov: 52, side: .14 }); mix(shots.back, { side: Math.PI - .24, dist: 14.5, high: 4.2, pitch: .115, fov: 60, off: -1.6 }); mix(shots.look, { pitch: -.66, high: 9.5, dist: 9.5, fov: 52, side: .05, off: 7.5 }); mix(smooth(DARK - 60, DARK + 160, stage.s) * (1 - smooth(14300 * U, 14600 * U, stage.s)), { dist: 11.5, high: 3.0, pitch: -.03 });
    return o;
  };
  function look(dt) { const m = metre(), d = 12030 * U - stage.s; const stays = at => stage.still > .3 && Math.abs(stage.s - at) < 40; toward("look", ask?.kind === "look" || stays(LOOK) || told("empty-03"), .9, dt); toward("lake", Math.abs(stage.s - LAKE) < 330, .5, dt); toward("back", since("empty-09b", "looks back") > .1, 1.5, dt); if (told("empty-09b")) stage.behind ??= 330; else if (stage.behind && shots.back < .04) stage.behind = null; toward("chase", ask?.kind === "chase" || away > 6, 1, dt); toward("little", ask?.kind === "little" || stays(LITTLE), 1, dt); toward("rower", d < 150 && d > -10 || told("empty-09") && stage.s > LITTLE + 14, .7, dt); toward("under", kindAt(stage.s + 70) === "under" && kindAt(stage.s) === "under", .5, dt); toward("rings", kindAt(stage.s + 30) === "rings", .6, dt); }

  let fell = .5, bloom = 0, silent = false;
  return {
    get t() { return ending.t; },
    tick(dt, o) {
      if (!ending.gone) moon.grow += ((o.menu ? 1 : 1.9) - moon.grow) * Math.min(1, dt * 1.2);
      figures.clear(); look(dt); hole(dt); drift(dt); play(dt); lake(dt); small(dt); returning(dt); if (!ending.lit) { landmarks(dt); thread(dt); meadow(dt); watchers(dt); } ending.tick(dt); if (ending.gone) stage.skyward ??= ending.place; earth.tick(dt); cord(); wings.tick(dt, lerp(.92, .70, smooth(13150, 13480, metre())));
      const m = metre(), dark = smooth(13150, 13480, m); G.uFull.value = Math.min(1, Math.abs(openTo(stage.s + 20)) * 1.4); fell += ((ask?.kind === "falls" ? .5 + 1.6 * got("falls") : .8) - fell) * Math.min(1, dt); bloom += ((ask?.kind === "bloom" ? got("bloom") : ask?.kind === "moons" ? got("moons") : 0) - bloom) * Math.min(1, dt * .8);
      G.uAir.value.set(lerp(1, .05, dark) * (ending.gone ? 1 + G.uDawn.value.w * 6 : 1), 1 + bloom * 1.1, 1, fell);
      const hush = m > DARK / U || ending.gone; if (hush !== silent) { silent = hush; stage.quiet = stage.hush = hush; if (stage.sound) stage.sound.bare = hush; if (stage.play) stage.play.boosts = !hush && m < DARK / U; } if (hush && stage.play) stage.play.boosts = false;      // also for a row that begins in the dark
      sky.done(); sky.clear(); figures.done();      // the streaks of what stands along the way are added before this tick
    },
    event(name, d) {
      ending.event(name, d); const kind = d?.kind, p = stage.boat;
      if (name === "recovery" && !ending.lit) for (const s of [-1, 1]) { p.blade(s, v); for (let i = 0; i < 5; i++) stage.drop(v.x, v.y, v.z, (Math.random() - .5) * 1.6, .3 + Math.random(), (Math.random() - .5) * 1.6, .03 + Math.random() * .05, [1, .88, .62], 1.6, 3, .4); }
      if (name === "challenge") { ask = d; if (kind === "chase") { chase = 0; skip = .3; loops = -1; } if (kind === "herd") woken = 0; }
      if (name === "challengeStep") { if (["glide", "wake", "lake", "bloom", "moons", "bow", "falls"].includes(kind)) send(); if (kind === "comets") { while (loosed < berths.length && berths[loosed].s < stage.s + 14) loosed++; loosed++; } if (kind === "lake") { wave = 0; sound("whirl", .5 + .1 * d.got); } if (kind === "herd") sound("figure", 1, d.got); if (kind === "rings") { hoops.forEach((h, i) => { if (h.s > stage.s && h.s < stage.s + 300) ringing[i] = 1; }); sound("glass", 1, d.got); } if (kind === "falls") sound("stars", .4 + .1 * d.got); }
      if (name === "challengeDone") { if (kind === "comets") loosed = berths.length; if (kind === "chase") { loops = 0; stage.burst(moon.pos, [1, .86, .55], 70, 6); sound("caught", 1); } if (kind === "herd") stage.burst(moon.pos, [1, .9, .7], 50, 7); }
      if ((name === "challengeDone" || name === "challengeOver") && ask === d) ask = null;
      if (name === "beat" && d.do === "return" && back < 0) back = 0;
      if (name === "enter") { greeted = Math.floor(metre() / MARK_EVERY); if (stage.sound) stage.sound.bare = silent; }
      if (name === "rebase") { if (little) little.position.z += d; for (const q of flight ?? []) q.p.z += d; }
    },
    dispose() { ending.dispose(); earth.dispose(); figures.dispose(); for (const q of lone.values()) q.f.dispose(); herd?.forEach(q => q.f.dispose()); crowd?.forEach(q => q?.f.dispose()); flight?.forEach(q => stage.remove(q.m)); if (little) stage.remove(little); rope.dispose(); bridle.dispose(); wings.dispose(); whirl.removeFromParent(); whirl.geometry.dispose(); whirl.material.dispose(); sky.dispose(); G.uMoonCol.value.copy(warmth); G.uDawn.value.set(0, 0, 0, 0); stage.liftBy = null; },
  };
}
