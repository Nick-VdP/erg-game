// Home River: the ferry's cable, moths that come for her light, barges that float again, lock gates, and the lights.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3, Vector4 } from "../../../lib/three.module.min.js";
import { clamp, h2, hex, lerp, seed, smooth } from "../maths.js";
import { MARK_EVERY, UNITS_PER_METRE } from "../course.js";
import { Flock } from "../flock.js";
import river, { CABLE, MILL, WEIR, barges, chimneys, lamps, lightAt, locks, look, mills, pastures, rings } from "../worlds/river.js";
import * as M from "../models.js";
import * as L from "../worlds/river-models.js";
import { bow, swift, wheel } from "../worlds/stair-models.js";
import { Rain } from "../weather.js";

export default function (stage) {
  const { halos } = stage, a = new Vector3(), b = new Vector3(), c = new Vector3(), every = MARK_EVERY * UNITS_PER_METRE;

  // ---- the lights: dark until she comes near, and lit while their lamp, high as it is, can still be seen in the picture. From far off they are drawn nearer and smaller, so you see them grow for a kilometre.
  const SEEN = 300;
  const parts = i => ["body", "dark", "lit"].map(p => { seed(3 + i); const m = stage.mesh(B => M.tower(B, i, p)), a = m.geometry.attributes.mat.array; for (let k = 2; k < a.length; k += 4) a[k] = Math.max(a[k], 80); return m; });      // held back from the haze, so it stands out
  stage.along((s0, s1) => { const out = []; for (let i = Math.max(1, Math.ceil((s0 - 46) / every)); i * every + 46 < s1; i++) out.push({ s: i * every + 46, i }); return out; }, {
    ahead: 2100, behind: 130, make: p => ({ m: parts(p.i), on: stage.home || stage.s > p.s - SEEN ? 1 : 0 }), drop: t => t.m.forEach(m => stage.remove(m)),
    tick(t, p, d, dt) {
      const l = lightAt(p.i), D = Math.max(d, 1), near = D < 330 ? D : 330 + 190 * (1 - Math.exp(-(D - 330) / 800)), size = 1.25 * (D < 330 ? 1 : Math.pow(near / D, .55));
      if (d < SEEN && t.on < 1) { if (t.on === 0) { stage.event("lit", p.i); stage.sound?.play?.("lantern", 1, p.i); } t.on = Math.min(1, t.on + dt * .5); }
      const x = lerp(river.centre(stage.s + near) + (l.x - river.centre(l.s)), l.x, D < 330 ? 1 : smooth(520, 330, D)), y = 22 * smooth(330, 800, D) - 2, z = stage.z(stage.s + (d < 1 ? d : near));
      t.m.forEach((m, k) => { m.position.set(x, y, z); m.scale.setScalar(size); m.rotation.y = p.i * 1.7; m.userData.noShadow = D > 200; m.visible = k === 0 || (k === 2) === t.on > 0; });
      if (t.on > 0) { halos.add(x, y + 39.6 * size, z, (9 + 10 * (1 - t.on)) * size, [1, .78, .42], (.5 + .3 * stage.mood.stars) * t.on + 3.6 * t.on * (1 - t.on)); halos.add(x, y + 39.6 * size, z, 34 * size, [1, .7, .4], .10 * t.on * (.3 + stage.mood.stars)); }
    },
  });

  // ---- the cable of your own ferry, until it breaks
  const x0 = river.centre(CABLE) - river.halfWidth(CABLE) - 1.2, x1 = river.centre(CABLE) + river.halfWidth(CABLE) + 1.2, ropes = [stage.rope(14, .075, [.56, .50, .44]), stage.rope(14, .075, [.56, .50, .44])];
  let snapped = stage.s > CABLE ? 9 : 0;
  function cable(dt) {
    const d = CABLE - stage.s, z = stage.z(CABLE);
    if (stage.home || d < -80 || d > 260) { ropes.forEach(r => r.hide()); return; }
    if (d < 1.5 && !snapped) { snapped = .001; stage.burst(c.set(stage.pos.x, 1.4, z), [.9, .8, .6], 26, 3); stage.event("snapped"); stage.sound?.play?.("snap", .8); }
    if (snapped) snapped += dt;
    const y0 = 2.6, mid = stage.pos.x, pull = smooth(14, 1.5, d), f = Math.min(1, snapped * 1.3), low = lerp(1.15, -.5, f * f);
    // before it breaks the boat runs into it and stretches it; after that both halves fall and trail in the water
    a.set(x0, y0, z); b.set(snapped ? lerp(mid, x0 + 3.5, f) : mid, low, z - (snapped ? 0 : pull * .8)); ropes[0].set(a, b, snapped ? .4 : .5 * (1 - pull));
    a.set(x1, y0, z); b.set(snapped ? lerp(mid, x1 - 3.5, f) : mid, low, z - (snapped ? 0 : pull * .8)); ropes[1].set(a, b, snapped ? .4 : .5 * (1 - pull));
  }

  // ---- she comes up. Until the cable breaks nobody can know what is there: a rope that goes into the water behind the boat, and very faint, deep down, some light. Then,
  // while it is told, she rises: wet, shaking, with hardly any light, and at "It was the moon" she is there. The words lead: whoever rows fast or slowly, or stops, sees the same
  const TOLD = "river-02", MET = 81 * UNITS_PER_METRE, HELD = 212 * UNITS_PER_METRE, { moon } = stage; let risen = stage.home || stage.s >= MET ? 1 : 0, wet = 0, ringed = 0, broke = false;      // MET: the same as met() in draw.js
  const deep = new Mesh(new PlaneGeometry(2, 2), stage.R.raw(`in vec3 position; uniform mat4 viewMatrix,projectionMatrix; uniform vec4 uDeep; ${stage.R.BEND} out vec2 vU; void main(){ vU=position.xy; vec3 p=uDeep.xyz+vec3(position.x,0.,-position.y)*3.4; p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `precision highp float; in vec2 vU; out vec4 o; uniform vec4 uDeep; uniform float uTime; void main(){ vec2 u=vU+vec2(sin(vU.y*9.+uTime*1.3),sin(vU.x*8.-uTime*1.1))*.05; float r=length(u); if(r>1.) discard; o=vec4(vec3(.42,.62,.60)*uDeep.w*(pow(1.-r,2.)*.55+.45*smoothstep(.42,.16,r)),1.); }`, { uniforms: { ...stage.R.U, uDeep: { value: new Vector4() } }, blending: AdditiveBlending, transparent: true, depthWrite: false })); deep.frustumCulled = false; stage.R.fx.add(deep);
  const below = out => {
    const e = smooth(0, 1, risen), t = stage.time, size = moon.size, bob = Math.sin(t * 1.1) * .13 + Math.sin(t * .63 + 2) * .08; if (risen <= 0) moon.pulse = -1;
    out.copy(stage.pos).addScaledVector(stage.ahead, -(5.7 + size)).addScaledVector(stage.right, Math.sin(t * .37) * .5).setY(stage.pos.y + lerp(-size - 1.1, 1.75 + size * .4, e) + bob * (.4 + .6 * e));
  }; below.clear = true;
  function rise(dt, menu) {
    if (stage.home) { deep.visible = false; return; }
    const { voice } = stage, now = voice?.now?.passage.id === TOLD ? voice.now : null, far = stage.s >= MET; let want = risen;
    if (menu) want = far ? 1 : 0;       // a row that ended too early: under water again, and it will be told again
    else if (now) { const at = word => now.all.find(p => p.text.includes(word))?.from, a = at("Something was tied") ?? now.end * .33, z = at("It was the moon") ?? now.end * .66; want = Math.max(risen, clamp((now.t - a) / Math.max(2, z - a - .8))); }
    else if (far && !voice?.queue?.some(p => p.id === TOLD)) want = 1;       // nobody tells it: then she comes up all the same
    const high = moon.pos.y + moon.size - stage.pos.y; if (risen !== want || risen < 1) {
      risen = clamp(risen + clamp(want - risen, menu ? -dt / .8 : 0, dt / (menu ? 2 : 3.5))); stage.skyward = risen < 1 ? below : null; moon.lampOn = smooth(.62, 1, risen); moon.halo = smooth(.5, 1, risen); moon.dim = .62 * (1 - smooth(.45, 1, risen));
      if (risen <= 0) { broke = false; wet = 0; } else if (!broke && high > .05 && !menu) {      // through the surface
        broke = true; wet = 11; stage.sound?.play?.("splash", .55); for (let i = 0; i < 34; i++) { const g = i * 2.4, v = .5 + Math.random() * 1.5; stage.drop(moon.pos.x + Math.cos(g) * .4, .1, moon.pos.z + Math.sin(g) * .4, Math.cos(g) * v, 1.6 + Math.random() * 2.4, Math.sin(g) * v, .04 + Math.random() * .05, [.92, 1, .98], 1.1, 0); }
      }
    }
    if (wet > 0) {      // the water runs off her
      wet -= dt; const s = moon.size, k = clamp(wet / 7); if (Math.random() < dt * 46 * k) { const g = Math.random() * 6.283, h = -.2 - .75 * Math.random(), q = Math.sqrt(1 - h * h) * s; stage.drop(moon.pos.x + Math.cos(g) * q, moon.pos.y + h * s, moon.pos.z + Math.sin(g) * q, 0, -.4, 0, .035 + Math.random() * .035, [.88, 1, 1], 1.2, 0, 8); }
      if ((ringed -= dt) < 0) { ringed = .55 + .5 * (1 - k); stage.rings.push({ x: moon.pos.x + (Math.random() - .5) * s, y: 0, z: moon.pos.z + (Math.random() - .5) * s, age: 0, w: .30 + .45 * k, c: [1, 1, 1], gold: 0, fresh: false }); while (stage.rings.length > stage.R.RINGS) stage.rings.shift(); }
    }
    const cold = menu || stage.s > HELD + 46 ? 0 : smooth(-.2, 1.2, high) * smooth(HELD + 46, HELD, stage.s); if (cold > 0) { const t = stage.time, a = cold * .045 * (.6 + .4 * Math.sin(t * 2.3)); moon.mesh.position.x += Math.sin(t * 41) * a; moon.mesh.position.y += Math.sin(t * 53 + 1) * a * .7; moon.mesh.rotation.z += Math.sin(t * 47) * a * .8; }      // and she shakes until she is held: river-03
    deep.visible = risen < .5; if (deep.visible) deep.material.uniforms.uDeep.value.set(moon.pos.x, stage.level(stage.s) + .06, moon.pos.z, (.13 + .035 * Math.sin(stage.time * 1.1) + .30 * smooth(0, .25, risen)) * smooth(.5, .3, risen));
  }
  if (risen < 1) { stage.skyward = below; moon.lampOn = 0; moon.halo = 0; moon.dim = .62; }

  // ---- moths: they eat her light until strong pulls drive them off
  seed(5);
  const wings = stage.R.instances(stage.geo(B => { const w = [hex("#e9dcc6"), hex("#b9a284")]; for (const s of [-1, 1]) { B.tri([0, 0, -.16], [s * .42, .05, -.34], [s * .34, .03, .10], w[0], [.25, 0, 0]); B.tri([0, 0, .12], [s * .34, .03, .10], [s * .22, .02, .32], w[1], [.25, 0, 0]); } B.tube([[0, 0, -.2], [0, 0, .2]], [.03, .045], 4, hex("#6d5a46"), [1, 1]); }), 34), m4 = new Matrix4(), q = new Quaternion(), tip = new Quaternion(), k = new Vector3(), up = new Vector3(0, 1, 0), right = new Vector3(1, 0, 0);      // tip: flying with their heads up they show their wings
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
      const flap = .25 + .75 * Math.abs(Math.sin(t * 13 + f.a * 5)); m4.compose(f.p, q.setFromAxisAngle(up, -f.a).multiply(tip.setFromAxisAngle(right, .7 + .25 * Math.sin(t * 1.9 + f.a))), k.set(flap * .5, .5, .5)); wings.setMatrixAt(n, m4); wings.geometry.attributes.tint.setXYZW(n, 1, 1, 1, 1); n++;
    }
    if (eating && Math.random() < dt * .4) stage.sound?.play?.("moths", .3 + .4 * Math.random());
    wings.count = n; wings.instanceMatrix.needsUpdate = wings.geometry.attributes.tint.needsUpdate = true;
  }

  // ---- barges: aground on the dry bed, afloat once she has come. Always to the left: the viewer passes on the right
  stage.along(barges, {
    ahead: 480, make: p => { seed(40 + p.i); const side = -1, m = stage.mesh(M.barge); m.userData.x = river.centre(p.s) + side * (river.halfWidth(p.s) - 2.0); m.userData.side = side; return m; },
    tick(m, p) { const y = stage.level(p.s), up = clamp((y + .75) / .75), t = stage.time + p.i; if (up > .25 && !m.userData.afloat) { if (m.userData.afloat === false) stage.sound?.play?.("creak", .8); m.userData.afloat = true; } m.userData.afloat ??= false; m.position.set(m.userData.x, Math.max(y, -.75) + .05 + up * Math.sin(t) * .03, stage.z(p.s)); m.rotation.set((1 - up) * .16 * m.userData.side + up * Math.sin(t * .8) * .02, Math.PI / 2 - river.heading(p.s) * 1 + .06 * Math.sin(t * .2) * up, (1 - up) * .07); },
  });

  // ---- locks: the gates open with your rhythm
  let opening = 0;
  stage.along(locks, {
    ahead: 480, make: () => ({ g: [-1, 1].map(() => { seed(9); return stage.mesh(M.gate); }), open: 0 }), drop: t => t.g.forEach(m => stage.remove(m)),
    tick(t, p, d, dt) {
      const want = d < 0 ? 1 : Math.max(opening && d < 140 ? opening : 0, smooth(46, 16, d)); t.open += (want - t.open) * Math.min(1, dt * 1.4); if (t.open > .04 && !t.heard) { t.heard = true; if (d > 0) stage.sound?.play?.("gate", 1); }
      const cx = river.centre(p.s), ang = lerp(.12, 1.5, t.open * t.open * (3 - 2 * t.open));
      t.g.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(cx + s * M.LOCK_HALF, 0, stage.z(p.s)); m.rotation.y = s > 0 ? Math.PI - ang : ang; m.scale.set(.98, 1, 1); });
      if (t.open > .05 && t.open < .9 && Math.random() < dt * 30) stage.drop(cx + (Math.random() - .5) * 4, .2, stage.z(p.s), (Math.random() - .5) * 2, 1.5 + Math.random() * 2, 1, .06, [.9, 1, .98], .8, 0);
    },
  });

  // ---- the miller's wheel: it stands still until she comes, and stops again when she has gone
  stage.along((s0, s1) => (MILL >= s0 && MILL < s1 ? [{ s: MILL }] : []), {
    ahead: 330, behind: 90, make: () => { seed(71); const m = stage.mesh(B => wheel(B, 3.4)); m.userData.v = 0; return m; },
    tick(m, p, d, dt) { const on = smooth(46, 8, d) * smooth(-80, -10, d); if (on > .1 && !m.userData.woke) { m.userData.woke = true; stage.sound?.play?.("creak", .8); } m.userData.v += (on - m.userData.v) * Math.min(1, dt * .6); m.rotation.x -= m.userData.v * dt * 1.2; m.position.set(river.centre(MILL) - river.halfWidth(MILL) + .2, 1.5, stage.z(MILL) + 1); if (m.userData.v > .2 && Math.random() < dt * 30 * m.userData.v) stage.drop(m.position.x + (Math.random() - .5), 3 * Math.random(), m.position.z + (Math.random() - .5) * 5, 0, .5, 0, .07, [.9, 1, .98], .8, 0); },
  });

  // ---- iron rings where someone tied up before
  stage.along(rings, { ahead: 330, make: p => { seed(70); const side = -1, m = stage.mesh(M.ring), x = river.centre(p.s) + side * (river.halfWidth(p.s) + .2); m.position.set(x, .5, 0); m.rotation.y = 1.1; return m; }, tick(m, p, d) { m.position.z = stage.z(p.s); if (d < 40 && d > -10) halos.add(m.position.x, 1.7, m.position.z, 1.6, [1, .85, .6], .4 * smooth(40, 20, d)); } });

  // ---- who lives here. Everything answers the strokes a little: birds beat their wings in time with them, fish jump for clean ones, leaves blow on with every pull.
  seed(51); const many = (build, n, shadow) => new Flock(stage, build, n, shadow);
  const ducks = many(B => L.duck(B), 20, true), swans = many(B => L.swan(B), 8, true), young = many(B => L.swan(B, true), 24, true), fliers = many(L.flier, 14), geese = many(L.goose, 13), swallows = many(swift, 14), fish = many(L.trout, 10), sheep = many(L.sheep, 40, true), heads = many(L.sheepHead, 40, true), petals = many(L.leaf, 120), flies = many(B => B.ico([0, 0, 0], .055, 0, 0, [1, 1, 1], [1, 0, .5]), 70), puffs = many(B => B.ico([0, 0, 0], 1, 1, .12, hex("#e9e2e0"), [.08, 0, .1]), 24), lit = many(B => B.box([0, 0, 0], [.26, .38, .26], hex("#ffcf73"), 0, [1, 0, .5]), 16);
  const flocks = [ducks, swans, young, fliers, geese, swallows, fish, sheep, heads, petals, flies, puffs, lit], C = { petal: ["#ffc4bb", "#ff9f9f", "#ffe3d8"].map(hex), leaf: ["#e8942f", "#d8602f", "#f0b848", "#b9442f"].map(hex), night: hex("#ffe08a") };
  const jumps = [], ground = [], wind = { x: 0, v: 0 }; let clean = 0, side = 1, l = look(stage.s), beat = 0, mill = 0;
  for (const q of [petals, flies, sheep, heads, swallows, fish]) q.mesh.userData.noMirror = true;

  // sheep look up when she comes by, and go on eating. Whatever small thing comes into the picture far ahead grows there, so that nothing pops up
  const come = (d, far) => smooth(far, far - 26, d);
  stage.along(pastures, { ahead: 210, behind: 16, make: p => p.sheep.map(q => ({ ...q, y: river.land(q.x, q.s), up: 0 })), drop() {}, tick(group, p, d, dt) {
    for (const [i, q] of group.entries()) {
      const near = q.s - stage.s < 46 && q.s > stage.s - 6 ? 1 : 0; q.up += (near - q.up) * Math.min(1, dt * (1.2 + .5 * i)); const z = stage.z(q.s), face = Math.atan2(-(stage.pos.x - q.x), -(stage.pos.z - z)), turn = q.turn, c = Math.cos(turn), n = Math.sin(turn);
      let a = face - turn; a = Math.atan2(Math.sin(a), Math.cos(a)); const size = q.size * come(d, 210); sheep.add(q.x, q.y, z, turn, size); heads.add(q.x - n * .62 * size, q.y + lerp(.72, 1.18, q.up) * size, z - c * .62 * size, turn + clamp(a, -1.3, 1.3) * q.up, size, { pitch: lerp(-.95 + .12 * Math.sin(stage.time * 2.2 + i * 2), .06, q.up) });
    }
  } });

  // windmills turn, a little faster while you pull; chimneys smoke
  stage.along(mills, { ahead: 500, behind: 30, make: p => { seed(77); return stage.mesh(M.sails); }, tick(m, p) { const f = [Math.sin(p.turn), Math.cos(p.turn)]; m.position.set(p.x + f[0] * M.MILL.out, p.y + M.MILL.up, stage.z(p.s) + f[1] * M.MILL.out); m.rotation.order = "YXZ"; m.rotation.set(0, p.turn, -mill - p.index); m.userData.noShadow = p.s - stage.s > 90; } });
  stage.along(chimneys, { ahead: 260, behind: 20, make: p => p, drop() {}, tick(p, _, d) { for (let i = 0; i < 6; i++) { const t = (stage.time * .11 + i / 6 + h2(p.index, 3)) % 1; puffs.add(p.x + t * 2.6 + .4 * Math.sin(t * 9 + i), p.y + t * 6.5, stage.z(p.s) - t * 1.1, i * 1.3 + t * 2, (.22 + .62 * t) * smooth(0, .12, t) * smooth(1, .72, t) * come(d, 260), { flap: 1.15 }); } } });

  // swans, two and their grey young in a line between them, make way for the boat. Ducks, fewer of them, wait until it is close, then run over the water and fly on ahead, in time with your strokes
  const DUCKS = 107;      // these are on the map, and always ducks
  const families = (s0, s1) => { const out = []; for (let i = Math.max(1, Math.floor(s0 / 230)); i * 230 < s1; i++) { const s = i * 230 + 90 * h2(i, 71); if (s < s0 || s >= s1 || river.kept(s) || river.dry(s) > 0 || river.halfWidth(s) < 8 || h2(i, 72) < .16) continue; out.push({ s, i, side: h2(i, 73) < .5 ? -1 : 1 }); } return out; };
  stage.along(families, { ahead: 230, behind: 70, make: p => { const ducks = h2(p.i, 75) < .3 || p.i === DUCKS; return { out: 0, up: 0, ducks, n: (ducks ? 4 : 5) + Math.floor(h2(p.i, 74) * 3) }; }, drop() {}, tick(q, p, d, dt) {
    const away = smooth(40, 14, d), t = stage.time; q.out += (away - q.out) * Math.min(1, dt * 1.6); if (q.ducks && d < 19 || q.up) { if (!q.up) { stage.sound?.play?.("splash", .25); stage.sound?.play?.("birds", .6); } q.up += dt; }
    for (let k = 0; k < q.n; k++) {
      const wide = river.halfWidth(p.s), s = p.s + (q.ducks ? k * 1.8 - 3 : k * 1.9 - (k ? 0 : 1) + (k === q.n - 1 ? 1 : 0)) + q.out * 5 + .5 * Math.sin(t * .23 + k), near = Math.max(5.2, wide * .60), u = near + .4 * Math.sin(t * .31 + k * 1.3) + (q.ducks ? k % 3 * .9 : 0) + q.out * Math.max(0, wide - 1.9 - near), air = q.up - k * .17, y = stage.level(s) + .02 * Math.sin(t * 1.9 + k), turn = river.heading(s) - p.side * q.out * .9 + .25 * Math.sin(t * .4 + k);
      if (q.ducks && air > 0) {
        const f = s + air * (stage.speed * .85 + 6.5), high = Math.max(0, air - .8) ** 1.25 * 1.9 + .4, x = river.centre(f) + p.side * (u - 1.5 + air * .8); if (air > 5) continue;
        fliers.add(x, high, stage.z(f), river.heading(f) - p.side * .15, 2.5 * smooth(5, 4, air), { flap: .5 + .5 * Math.abs(Math.sin(t * 12 + k)), pitch: .16 }); if (air < 1 && Math.random() < dt * 30) stage.drop(x, .08, stage.z(f), (Math.random() - .5) * 1.4, 1.6 + Math.random() * 1.2, 0, .07, [.92, 1, .98], .6, 0);
      } else { const old = !q.ducks && (k === 0 || k === q.n - 1); (q.ducks ? ducks : old ? swans : young).add(river.centre(s) + p.side * u, y, stage.z(s), turn, (q.ducks ? 2.4 : old ? 1.8 - .12 * Math.sign(k) : 1.2) * come(d, 228)); }
    }
  } });

  // lamps left on by the water: each comes on as she comes near, and stays on
  stage.along(lamps, { ahead: 260, behind: 30, make: p => ({ on: stage.home || stage.s > p.s ? 1 : 0, y: river.land(p.x, p.s) - .15 + 2.65, x: p.x - p.side * .75 }), drop() {}, tick(q, p, d, dt) { if (d < 95) { if (!q.on) stage.sound?.play?.("window", .5, p.i); q.on = Math.min(1, q.on + dt * .9); } const k = q.on * (.92 + .08 * Math.sin(stage.time * 5 + p.i)), z = stage.z(p.s), dark = .35 + .65 * stage.mood.stars; lit.add(q.x, q.y, z, 0, 1, { glow: .12 + 4.2 * k }); if (k > 0) { halos.add(q.x, q.y, z, 1.5, [1, .74, .36], .55 * k); halos.add(q.x, q.y - 1, z, 5.5, [1, .62, .28], .13 * k * dark); } } });

  function live(dt, o) {
    const t = stage.time, { pos, s } = stage, eye = stage.R.camera.position, day = 1 - stage.mood.stars, warm = clamp(stage.mood.sunCol[0] / 2); l = look(s); beat += dt * (stage.pulling ? 7.4 : 3.1); mill += dt * (stage.pulling ? 1.1 : .55);
    // fish: one for every third clean stroke, and a whole leap of them at ten in a row
    for (const j of jumps) { j.t += dt; const k = j.t / j.time; if (k < 0) continue; if (!j.wet) { j.wet = 1; for (let i = 0; i < 7; i++) stage.drop(j.x, .05, stage.z(j.s), (Math.random() - .5) * 1.5, 1.5 + Math.random() * 1.6, (Math.random() - .5) * 1.5, .06, [.92, 1, .98], .7, 0); } const f = j.s + j.far * k, y = 4 * j.high * k * (1 - k) - .15; fish.add(j.x + j.side * k * .8, y, stage.z(f), river.heading(f), j.size, { pitch: Math.atan2(4 * j.high * (1 - 2 * k), j.far) * 1.1, roll: Math.sin(t * 16) * .3, c: j.gold ? [3.6, 1.15, .22] : null, glow: j.gold ? 3 : 1 }); if (k >= 1 && !j.done) { j.done = true; stage.sound?.play?.("fish", j.gold ? .8 : .4); for (let i = 0; i < 12; i++) stage.drop(j.x + j.side * .8, .05, stage.z(f), (Math.random() - .5) * 2.4, 1.6 + Math.random() * 2.4, (Math.random() - .5) * 2.4, .07, j.gold ? [1, .85, .5] : [.92, 1, .98], .8, 0); } }
    for (let i = jumps.length - 1; i >= 0; i--) if (jumps[i].done) jumps.splice(i, 1);
    // geese cross the valley high up, now and then, in time with you
    const leg = 1500, g = ((s + 520) % leg) / 640, flight = Math.floor((s + 520) / leg); if (g < 1 && day > .2) { const from = flight % 2 ? 1 : -1, at = s + 190 - 24 * g, cx = river.centre(at) + from * lerp(120, -130, g); for (let i = 0; i < 11; i++) { const arm = i % 2 ? 1 : -1, r = Math.ceil(i / 2); geese.add(cx + from * r * 3.1, 25 + .9 * Math.sin(t * .4 + i) + r * .25, stage.z(at + arm * r * 2.6), from * 1.45, 1.7, { flap: .66 + .34 * Math.sin(beat - r * .5), c: [.7, .7, .8] }); } }
    // swallows skim the water in the evening and the early morning
    const low = clamp((l.meadow + l.autumn + l.blossom) * 1.2) * day * smooth(.05, .4, warm); if (low > .05) for (let i = 0; i < 9; i++) { const a = t * (.55 + .25 * h2(i, 1)) * (i % 2 ? 1 : -1) + i * 1.7, r = 7 + 11 * h2(i, 2), f = s + 34 + 10 * i % 40 + Math.sin(a) * r * 1.9, v = i % 2 ? 1 : -1; swallows.add(river.centre(f) + Math.cos(a) * r, .7 + 3.4 * (1 + Math.sin(a * 2 + i)) + (1 - low) * 30, stage.z(f), -a + (v > 0 ? 0 : Math.PI) + Math.PI / 2, .8, { roll: .55 * v, flap: Math.sin(t * 11 + i * 3) > .1 ? 1 : .6, pitch: .5 * Math.cos(a * 2 + i) }); }
    // petals and leaves come down over the water, and every pull blows them on. Not right in front of the viewer, where one would be as large as the boat
    wind.v += ((stage.pulling ? 3.4 : .7) - wind.v) * Math.min(1, dt * 2); wind.x += wind.v * dt; const fall = Math.max(l.blossom, l.autumn), n = Math.round(110 * smooth(.15, .9, fall)), set = l.blossom > l.autumn ? C.petal : C.leaf;
    for (let i = 0; i < n; i++) {
      const life = 9 + 6 * h2(i, 81), c = t / life + h2(i, 82), k = c % 1, turn = Math.floor(c), across = (h2(i, 83 + turn % 7) - .5) * 56, along = ((h2(i, 90 + turn % 5) * 84 - stage.s * .97 + wind.x * (.5 + .5 * h2(i, 84))) % 84 + 84) % 84 - 10, f = s + along, y = 13 * (1 - k * 1.25), x = river.centre(f) + across + Math.sin(t * 1.3 + i) * .9 + k * 5, wet = Math.abs(x - river.centre(f)) < river.halfWidth(f) - .4; if (y < .04 && !wet) continue;
      const down = y < .06, z = stage.z(f), close = smooth(3.5, 9, Math.hypot(x - eye.x, y - eye.y, z - eye.z)); petals.add(x, Math.max(y, down ? stage.level(f) + .05 : 0), z, i + (down ? 0 : t * 1.5), .34 * close * smooth(0, .06, k) * smooth(1, .94, k), { pitch: down ? 0 : Math.sin(t * 2.6 + i) * 1.2, roll: down ? 0 : t * 2 + i, c: set[i % set.length] });
    }
    // fireflies over the banks at night; a pull runs through them like a breath
    if (stage.mood.stars > .3) { const on = smooth(.3, .9, stage.mood.stars); for (let i = 0; i < 64; i++) { const f = s + ((h2(i, 91) * 130 - s) % 130 + 130) % 130 - 6, v = i % 2 ? 1 : -1, d = .6 + 9 * h2(i, 92) ** 1.6, x = river.centre(f) + v * (river.halfWidth(f) + d) + Math.sin(t * .5 + i) * 1.1, at = ground[i] ??= { f: null, y: 0 }, blink = Math.max(0, Math.sin(t * 1.5 + i * 1.9)) ** 2, k = on * (.15 + .85 * blink + (stage.pulling ? .5 : 0)); if (Math.abs((at.f ?? 1e9) - f) > 1) { at.f = f; at.y = Math.max(.3, river.land(river.centre(f) + v * (river.halfWidth(f) + d), f)) + .5 + 1.5 * h2(i, 93); } const y = at.y + .4 * Math.sin(t * .8 + i * 2); flies.add(x, y, stage.z(f), 0, .8 + .5 * h2(i, 94), { c: C.night, glow: 5 * k }); if (i < 26 && f - s < 60) halos.add(x, y, stage.z(f), .55, C.night, .3 * k); } }
    for (const q of flocks) { q.done(); q.clear(); }
  }
  const leap = (n, gold) => { for (let i = 0; i < n; i++) { side = -side; jumps.push({ t: -.18 * i - .15 * Math.random(), time: 1 + .3 * Math.random(), s: stage.s + 4 + 3 * Math.random() + i * 1.2, x: stage.pos.x + side * (4.7 + 1.6 * Math.random()), side, far: 4.4 + 1.6 * Math.random(), high: 1.3 + .8 * Math.random(), size: gold ? 1.55 : 1.25, gold }); } };

  // ---- weather: rain on the second day, and a rainbow over the valley when it has passed
  const rain = new Rain(stage), arc = new BufferGeometry(), { position, at } = bow(); arc.setAttribute("position", new BufferAttribute(position, 3)); arc.setAttribute("at", new BufferAttribute(at, 2)); const uBow = { value: 0 };
  const rainbow = new Mesh(arc, stage.R.raw(`in vec3 position; in vec2 at; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec2 vA; void main(){ vA=at; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
    `precision highp float; in vec2 vA; out vec4 o; uniform float uBow; void main(){ float u=vA.x, band=floor(u*7.)/7.; vec3 c=clamp(abs(fract(mix(.78,0.,band)+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); o=vec4(c*.92+.20,smoothstep(0.,.12,u)*smoothstep(1.,.88,u)*smoothstep(0.,.16,vA.y)*smoothstep(1.,.84,vA.y)*uBow); }`, { uniforms: { ...stage.R.U, uBow }, transparent: true, depthWrite: false })); rainbow.frustumCulled = false; stage.R.fx.add(rainbow);
  let humming = 0;
  function weather() {
    const wet = stage.mood.rain || 0, k = stage.mood.bow || 0; rain.tick(wet); stage.sound?.near?.("rain", wet); stage.sound?.near?.("weir", stage.home ? 0 : smooth(13450, 14950, stage.metres) ** 1.4); stage.sound?.near?.("waterfall", stage.home ? 0 : .35 * smooth(14650, 14950, stage.metres) + .65 * swell); const hum = stage.home ? 0 : .32 * smooth(11480, 11640, stage.metres) * (1 - swell); if (Math.abs(hum - humming) > .02) stage.hum?.(humming = hum);       // the weir, long before it is seen; and she, who has begun to hum
    uBow.value = .60 * k; rainbow.visible = k > .02; if (rainbow.visible) { const cam = stage.R.camera.position, turn = river.heading(stage.s + 60) * .4 + .12; rainbow.position.set(cam.x - Math.sin(turn) * 210, cam.y - 12, cam.z - Math.cos(turn) * 210); rainbow.rotation.y = turn; rainbow.scale.setScalar(55); }      // in front of the far hills, with its feet in the valley
  }

  // ---- over the great weir: the water rises behind you and carries you across
  let swell = 0, carried = stage.s > WEIR - 20;
  function weir(dt) {
    const d = WEIR - stage.s; if (d > 300 || stage.home) return;
    const want = smooth(130, 6, d); swell += (want - swell) * Math.min(1, dt * 1.2); if (swell > .45 && !carried) { carried = true; stage.sound?.play?.("warmth", 1); } stage.liftBy = swell * 3.4; stage.R.U.uSwell.value = Math.max(0, stage.liftBy - .1);
    if (swell > .1) for (let i = 0; i < 3; i++) if (Math.random() < dt * 40 * swell) stage.drop(stage.pos.x + (Math.random() - .5) * 12, stage.pos.y - .3, stage.pos.z + (Math.random() - .3) * 8, (Math.random() - .5) * 3, 1 + Math.random() * 3, -2, .05 + Math.random() * .12, [.9, 1, .98], 1, 0);
  }

  return {
    tick(dt, o) { cable(dt); fly(dt); rise(dt, o.menu); weir(dt); live(dt, o); weather(); },
    event(name, d) {
      if (name === "graded" && d.clean && river.dry(stage.s + 12) < .5) { if (++clean % 3 === 0) leap(1, false); if (d.streak && d.streak % 10 === 0) leap(6, true); }
      if (d?.kind === "moths" && /^challenge/.test(name)) stage.sound?.play?.("moths", 1);
      if (d?.kind === "lock" && name === "challengeStep") stage.sound?.play?.("creak", .45);
      if (name === "challenge" && d.kind === "moths") { eating = d; away = 0; } else if ((name === "challengeDone" || name === "challengeOver") && d.kind === "moths") { eating = null; away = 0; if (name === "challengeDone") { stage.burst(stage.moon.pos, [1, .85, .5], 60, 6); } }
      if (d?.kind === "lock") opening = name === "challengeOver" ? 1 : name === "challengeDone" ? 1 : name === "challenge" ? 0.001 : name === "challengeStep" ? d.got / d.n : opening;
    },
    dispose() { ropes.forEach(r => r.dispose()); flocks.forEach(q => q.dispose()); rain.dispose(); rainbow.removeFromParent(); arc.dispose(); deep.removeFromParent(); deep.geometry.dispose(); deep.material.dispose(); rainbow.material.dispose(); stage.sound?.near?.("waterfall", 0); stage.sound?.near?.("rain", 0); stage.sound?.near?.("weir", 0); stage.remove(wings); stage.liftBy = null; stage.R.U.uSwell.value = 0; },
  };
}
