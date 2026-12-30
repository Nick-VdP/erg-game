// Home River: the ferry's cable, moths that come for her light, barges that float again, lock gates, and the lights.
import { Matrix4, Quaternion, Vector3 } from "../../../lib/three.module.min.js";
import { clamp, hex, lerp, seed, smooth } from "../maths.js";
import { MARK_EVERY, UNITS_PER_METRE } from "../course.js";
import river, { CABLE, WEIR, barges, lightAt, locks, moths, rings } from "../worlds/river.js";
import * as M from "../models.js";

export default function (stage) {
  const { halos } = stage, a = new Vector3(), b = new Vector3(), c = new Vector3(), every = MARK_EVERY * UNITS_PER_METRE;

  // ---- the lights: dark until she has passed. From far off they are drawn nearer and smaller, so you see them grow for a kilometre.
  const parts = i => ["body", "dark", "lit"].map(p => { seed(3 + i); const m = stage.mesh(B => M.tower(B, i, p)), a = m.geometry.attributes.mat.array; for (let k = 2; k < a.length; k += 4) a[k] = Math.max(a[k], 80); return m; });      // held back from the haze, so it stands out
  stage.along((s0, s1) => { const out = []; for (let i = Math.max(1, Math.ceil((s0 - 46) / every)); i * every + 46 < s1; i++) out.push({ s: i * every + 46, i }); return out; }, {
    ahead: 2100, behind: 130, make: p => ({ m: parts(p.i), on: stage.s > p.s - 46 ? 1 : 0 }), drop: t => t.m.forEach(m => stage.remove(m)),
    tick(t, p, d, dt) {
      const l = lightAt(p.i), D = Math.max(d, 1), near = D < 330 ? D : 330 + 190 * (1 - Math.exp(-(D - 330) / 800)), size = 1.25 * (D < 330 ? 1 : Math.pow(near / D, .55));
      if (d < 46 && t.on < 1) { if (t.on === 0) stage.event("lit", p.i); t.on = Math.min(1, t.on + dt * .7); }
      const x = lerp(river.centre(stage.s + near) + (l.x - river.centre(l.s)), l.x, D < 330 ? 1 : smooth(520, 330, D)), y = 22 * smooth(330, 800, D) - 2, z = stage.z(stage.s + (d < 1 ? d : near));
      t.m.forEach((m, k) => { m.position.set(x, y, z); m.scale.setScalar(size); m.rotation.y = p.i * 1.7; m.userData.noShadow = D > 200; m.visible = k === 0 || (k === 2) === t.on > 0; });
      if (t.on > 0) { halos.add(x, y + 39.6 * size, z, (9 + 10 * (1 - t.on)) * size, [1, .78, .42], (.5 + .3 * stage.mood.stars) * t.on + (t.on < 1 ? .8 : 0)); halos.add(x, y + 39.6 * size, z, 34 * size, [1, .7, .4], .10 * t.on * (.3 + stage.mood.stars)); }
    },
  });

  // ---- the cable of your own ferry, until it breaks
  const x0 = river.centre(CABLE) - river.halfWidth(CABLE) - 1.2, x1 = river.centre(CABLE) + river.halfWidth(CABLE) + 1.2, ropes = [stage.rope(14, .05, [.5, .46, .42]), stage.rope(14, .05, [.5, .46, .42])];
  let snapped = stage.s > CABLE ? 9 : 0;
  function cable(dt) {
    const d = CABLE - stage.s, z = stage.z(CABLE);
    if (d < -80 || d > 260) { ropes.forEach(r => r.hide()); return; }
    if (d < 1.5 && !snapped) { snapped = .001; stage.burst(c.set(stage.pos.x, 1.4, z), [.9, .8, .6], 26, 3); stage.event("snapped"); }
    if (snapped) snapped += dt;
    const y0 = 2.6, mid = stage.pos.x, pull = smooth(14, 1.5, d), f = Math.min(1, snapped * 1.3), low = lerp(1.15, -.5, f * f);
    // before it breaks the boat runs into it and stretches it; after that both halves fall and trail in the water
    a.set(x0, y0, z); b.set(snapped ? lerp(mid, x0 + 3.5, f) : mid, low, z - (snapped ? 0 : pull * .8)); ropes[0].set(a, b, snapped ? .4 : .5 * (1 - pull));
    a.set(x1, y0, z); b.set(snapped ? lerp(mid, x1 - 3.5, f) : mid, low, z - (snapped ? 0 : pull * .8)); ropes[1].set(a, b, snapped ? .4 : .5 * (1 - pull));
  }

  // ---- moths: they eat her light until strong pulls drive them off
  seed(5);
  const wings = stage.R.instances(stage.geo(B => { const w = [hex("#e9dcc6"), hex("#b9a284")]; for (const s of [-1, 1]) { B.tri([0, 0, -.16], [s * .42, .05, -.34], [s * .34, .03, .10], w[0], [.25, 0, 0]); B.tri([0, 0, .12], [s * .34, .03, .10], [s * .22, .02, .32], w[1], [.25, 0, 0]); } B.tube([[0, 0, -.2], [0, 0, .2]], [.03, .045], 4, hex("#6d5a46"), [1, 1]); }), 34), m4 = new Matrix4(), q = new Quaternion(), k = new Vector3(), up = new Vector3(0, 1, 0);
  wings.userData.noShadow = true; stage.R.world.add(wings);
  const swarm = Array.from({ length: 34 }, (_, i) => ({ a: i * 2.4, r: .8 + (i % 7) * .16, h: (i % 5) * .22 - .4, v: 1.1 + (i % 4) * .35, p: new Vector3(), set: false }));
  let near = 0, away = 0, eating = null;
  function fly(dt) {
    const want = eating ? 1 : 0; near += (want - near) * Math.min(1, dt * (want ? .5 : 1.4)); if (!eating) away += dt;
    stage.moon.dim = .72 * smooth(.3, 1, near) * (eating ? 1 - .8 * eating.got / eating.n : 1);
    let n = 0;
    if (near > .01) for (const f of swarm) {
      f.a += dt * f.v; const t = stage.time, far = (1 - near) * 26, s = stage.moon.size, p = stage.moon.pos;
      const flee = eating ? 0 : away * 9;
      f.p.set(p.x + Math.cos(f.a) * (f.r * (.5 + s) + far + flee), p.y + f.h + Math.sin(t * 2.3 + f.a * 3) * .18 + far * .25 + flee * .5, p.z + Math.sin(f.a) * (f.r * (.6 + s) + far + flee));
      const flap = .25 + .75 * Math.abs(Math.sin(t * 13 + f.a * 5)); m4.compose(f.p, q.setFromAxisAngle(up, -f.a), k.set(flap * .5, .5, .5)); wings.setMatrixAt(n, m4); wings.geometry.attributes.tint.setXYZW(n, 1, 1, 1, 1); n++;
    }
    wings.count = n; wings.instanceMatrix.needsUpdate = wings.geometry.attributes.tint.needsUpdate = true;
  }

  // ---- barges: aground on the dry bed, afloat once she has come
  stage.along(barges, {
    make: p => { seed(40 + p.i); const side = p.i % 2 ? 1 : -1, m = stage.mesh(M.barge); m.userData.x = river.centre(p.s) + side * (river.halfWidth(p.s) - 2.0); m.userData.side = side; return m; },
    tick(m, p) { const y = stage.level(p.s), up = clamp((y + .75) / .75), t = stage.time + p.i; m.position.set(m.userData.x, Math.max(y, -.75) + .05 + up * Math.sin(t) * .03, stage.z(p.s)); m.rotation.set((1 - up) * .16 * m.userData.side + up * Math.sin(t * .8) * .02, Math.PI / 2 - river.heading(p.s) * 1 + .06 * Math.sin(t * .2) * up, (1 - up) * .07); },
  });

  // ---- locks: the gates open with your rhythm
  let opening = 0;
  stage.along(locks, {
    make: () => ({ g: [-1, 1].map(() => { seed(9); return stage.mesh(M.gate); }), open: 0 }), drop: t => t.g.forEach(m => stage.remove(m)),
    tick(t, p, d, dt) {
      const want = d < 0 ? 1 : Math.max(opening && d < 140 ? opening : 0, smooth(46, 16, d)); t.open += (want - t.open) * Math.min(1, dt * 1.4);
      const cx = river.centre(p.s), ang = lerp(.12, 1.5, t.open * t.open * (3 - 2 * t.open));
      t.g.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(cx + s * M.LOCK_HALF, 0, stage.z(p.s)); m.rotation.y = s > 0 ? Math.PI - ang : ang; m.scale.set(.98, 1, 1); });
      if (t.open > .05 && t.open < .9 && Math.random() < dt * 30) stage.drop(cx + (Math.random() - .5) * 4, .2, stage.z(p.s), (Math.random() - .5) * 2, 1.5 + Math.random() * 2, 1, .06, [.9, 1, .98], .8, 0);
    },
  });

  // ---- iron rings where someone tied up before
  stage.along(rings, { ahead: 200, make: p => { seed(70); const side = -1, m = stage.mesh(M.ring), x = river.centre(p.s) + side * (river.halfWidth(p.s) + .2); m.position.set(x, .5, 0); m.rotation.y = 1.1; return m; }, tick(m, p, d) { m.position.z = stage.z(p.s); if (d < 40 && d > -10) halos.add(m.position.x, 1.7, m.position.z, 1.6, [1, .85, .6], .4 * smooth(40, 20, d)); } });

  // ---- over the great weir: the water rises behind you and carries you across
  let swell = 0;
  function weir(dt) {
    const d = WEIR - stage.s; if (d > 300) return;
    const want = smooth(130, 6, d); swell += (want - swell) * Math.min(1, dt * 1.2); stage.liftBy = swell * 3.4;
    if (swell > .1) for (let i = 0; i < 3; i++) if (Math.random() < dt * 40 * swell) stage.drop(stage.pos.x + (Math.random() - .5) * 12, stage.pos.y - .3, stage.pos.z + (Math.random() - .3) * 8, (Math.random() - .5) * 3, 1 + Math.random() * 3, -2, .05 + Math.random() * .12, [.9, 1, .98], 1, 0);
  }

  return {
    tick(dt) { cable(dt); fly(dt); weir(dt); },
    event(name, d) {
      if (name === "challenge" && d.kind === "moths") { eating = d; away = 0; } else if ((name === "challengeDone" || name === "challengeOver") && d.kind === "moths") { eating = null; away = 0; if (name === "challengeDone") { stage.burst(stage.moon.pos, [1, .85, .5], 60, 6); } }
      if (d?.kind === "lock") opening = name === "challengeOver" ? 1 : name === "challengeDone" ? 1 : name === "challenge" ? 0.001 : name === "challengeStep" ? d.got / d.n : opening;
    },
    dispose() { ropes.forEach(r => r.dispose()); stage.remove(wings); stage.liftBy = null; },
  };
}
