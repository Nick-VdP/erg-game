// The Drowned Wood: her light and what it wakes, the air between the trees, and everything that moves in there.
import { AdditiveBlending, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, Vector3, Vector4 } from "../../../lib/three.module.min.js";
import { Builder, clamp, h2, lerp, mulberry, seed, smooth } from "../maths.js";
import wood, { CHURCH, CROSSES, DRINKS, GATE, HOLLOW, HOLLOW_HALF, LENGTH, LIFT, LOGS, PARTS, VINES, WAKE, WALKS, WATCHES, churchAt, kindAt, lotuses, markAt, standing, tired } from "../worlds/wood.js";
import * as W from "../worlds/wood-models.js";
const { C } = W, UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), AHEAD = new Vector3(0, 0, -1);

/** Mist over the water, shafts of light from above, and dust, spores and fireflies. All of it lives in the graphics chip and follows the viewer. */
function air(stage) {
  const { R } = stage, uAir = { value: new Vector4(1, 0, 0, 0) }, uVeil = { value: new Vector4(1, 1, 0, 0) }, uniforms = { ...R.U, uAir, uVeil }, r = mulberry(91), made = [];
  const layer = (count, vs, fs) => {
    const g = new PlaneGeometry(2, 2); g.deleteAttribute("normal"); g.deleteAttribute("uv"); g.setAttribute("seed", new InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, r), 4));
    const m = new InstancedMesh(g, R.raw(`in vec3 position; in vec4 seed; uniform mat4 viewMatrix,projectionMatrix; uniform vec4 uAir,uVeil,uReach,uWave; uniform vec3 uSky[4],uSunCol; ${R.BEND} out vec2 vU; out vec3 vC; out float vS;
      float lit(vec3 p){ float d=length(p.xz-uReach.xy); return smoothstep(1.,.3,d/max(uReach.z,1.)); } float ring(vec3 p){ float d=(length(p.xz-uReach.xy)-uWave.x)/uWave.y; return uWave.z*exp(-d*d); }
      // places repeat every 256 units along the way, so the world can be moved back unseen
      vec3 around(vec3 box,vec3 v,out float edge){ vec3 f=fract(seed.xyz+v*uTime/box-vec3(uCam.x,0.,uCam.z)/box); vec2 e=abs(f.xz-.5); edge=smoothstep(.5,.40,max(e.x,e.y)); return vec3(uCam.x+(f.x-.5)*box.x,f.y*box.y,uCam.z+(f.z-.5)*box.z); }
      void main(){ vU=position.xy; vS=seed.w; ${vs} }`, `precision highp float; in vec2 vU; in vec3 vC; in float vS; uniform float uTime; out vec4 o; void main(){ ${fs} }`, { uniforms, blending: AdditiveBlending, transparent: true, depthWrite: false }), count);
    m.frustumCulled = false; R.fx.add(m); made.push(m);
  };
  // mist
  layer(46, `float e; vec3 p=around(vec3(230.,1.,256.),vec3(.5,0.,.25),e); float d=length(p.xz-uCam.xz); float w=mix(16.,40.,seed.w), h=mix(3.,9.,fract(seed.w*7.3)); p.y=h*.55-.6; vec3 x=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]); p+=normalize(x)*position.x*w; p.y+=position.y*h; p.y+=bend(p.xz);
    vC=(uSky[0]*1.05+uSky[1]*.4+vec3(1.,.8,.5)*(lit(p)*.05+ring(p)*.16))*e*smoothstep(24.,60.,d)*smoothstep(170.,110.,d)*uVeil.x*.55; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);`,
    `float a=max(0.,1.-dot(vU,vU)); float n=.72+.28*sin(vU.x*5.+vS*40.+uTime*.12)*sin(vU.x*2.3-vS*17.); o=vec4(vC*a*a*n*smoothstep(-.60,.10,vU.y),1.);`);
  // light from holes in the leaves
  layer(26, `float e; vec3 p=around(vec3(150.,1.,256.),vec3(0.),e); float d=length(p.xz-uCam.xz), w=mix(1.6,5.5,seed.w), t=position.y*.5+.5; vec3 x=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]); p+=normalize(x)*(position.x*w*(1.+.5*(1.-t))+t*13.); p.y=t*46.-.5; p.y+=bend(p.xz);
    vC=(uSky[0]*.75+uSunCol*.30)*e*smoothstep(26.,60.,d)*smoothstep(128.,90.,d)*uVeil.y*(.6+.4*sin(uTime*.23+seed.w*30.)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);`,
    `float a=1.-vU.x*vU.x; float s=.6+.4*sin(vU.x*9.+vS*50.); o=vec4(vC*a*a*s*smoothstep(-1.,.2,vU.y)*.42,1.);`);
  // dust and fireflies. uAir: dust, share of fireflies, how much they blink together, and that blink
  layer(620, `float e; bool fly=fract(seed.w*13.7)<uAir.y; vec3 v=vec3(sin(seed.w*50.),.25*sin(seed.x*70.),cos(seed.w*80.))*(fly?.9:.35); vec3 p=around(vec3(84.,fly?9.:20.,128.),v,e); p.y+=.25; if(fly) p+=vec3(sin(uTime*.9+seed.x*60.),sin(uTime*1.3+seed.y*60.)*.6,cos(uTime*.7+seed.z*60.))*.8;
    float own=pow(max(0.,sin(uTime*(.7+seed.w)+seed.x*80.)),3.), b=mix(own,uAir.w,uAir.z), k=lit(p), g=ring(p); float size=fly?mix(.16,.42,b):mix(.035,.09,seed.w); float d=length(p-uCam);
    vC=fly?mix(vec3(.75,1.,.28),vec3(1.,.82,.36),fract(seed.x*9.))*(.10+2.6*b):(uSky[0]*.9+vec3(1.,.82,.55)*(k*1.1+g*2.))*uAir.x*(.4+.6*fract(seed.y*5.)); vC*=e*smoothstep(3.,8.,d); vS=fly?1.:0.;
    p.y+=bend(p.xz); vec4 q=viewMatrix*vec4(p,1.); q.xy+=position.xy*max(size,d*.0016); gl_Position=projectionMatrix*q;`,
    `float l=length(vU); if(l>1.) discard; o=vec4(vC*(vS>.5?pow(1.-l,2.5)+.9*smoothstep(.30,.12,l):pow(1.-l,1.5)),1.);`);
  return { uAir, uVeil, dispose() { for (const m of made) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } } };
}
/** Rings of light that spread over the water. */
function ripples(stage, max = 41) {
  const { R } = stage, g = new PlaneGeometry(2, 2), place = new InstancedBufferAttribute(new Float32Array(max * 4), 4), tint = new InstancedBufferAttribute(new Float32Array(max * 4), 4), live = [];
  g.deleteAttribute("normal"); g.deleteAttribute("uv"); g.setAttribute("place", place); g.setAttribute("tint", tint);
  const m = new InstancedMesh(g, R.raw(`in vec3 position; in vec4 place,tint; uniform mat4 viewMatrix,projectionMatrix; ${R.BEND} out vec2 vU; out vec4 vT; void main(){ vec3 p=place.xyz+vec3(position.x,0.,position.y)*place.w; vU=position.xy; vT=tint; p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `precision highp float; in vec2 vU; in vec4 vT; out vec4 o; void main(){ float l=length(vU), f=fwidth(l)*1.6; if(l>1.) discard; float w=max(vT.a,f), a=(smoothstep(1.-w*2.2,1.-w,l)*smoothstep(1.,1.-w,l)+.35*smoothstep(.70-w*1.6,.70-w,l)*smoothstep(.70,.70-w,l))*min(1.,vT.a/w*1.3)+.10*l*l; o=vec4(vT.rgb*a,1.); }`, { blending: AdditiveBlending, transparent: true, depthWrite: false }), max);
  m.frustumCulled = false; R.fx.add(m);
  return {
    /** size: how wide it gets, life: in how many seconds. Far off a ring is thinner than a point of the screen: there it is drawn wider and fainter, or it would flicker. */
    add(x, s, size, life, colour, strength = 1, wait = 0) { if (live.length >= max - 1) live.shift(); live.push({ x, s, size, life, colour, strength, age: -wait }); },
    tick(dt, wave) {
      let n = 0;
      for (let i = live.length - 1; i >= 0; i--) if ((live[i].age += dt) > live[i].life) live.splice(i, 1);
      for (const q of live) { if (q.age < 0) continue; const t = q.age / q.life, r = q.size * (1 - (1 - t) ** 1.8) + .3, k = q.strength * (1 - t) ** 1.4 * smooth(.6, 6, r); place.setXYZW(n, q.x, stage.level(q.s) + .12, stage.z(q.s), r); tint.setXYZW(n++, q.colour[0] * k, q.colour[1] * k, q.colour[2] * k, clamp(.55 / r, .012, .16)); }
      if (wave && wave.k > .01) { place.setXYZW(n, wave.x, stage.level(stage.s) + .14, wave.z, wave.r); tint.setXYZW(n++, GOLD[0] * wave.k, GOLD[1] * wave.k, GOLD[2] * wave.k, clamp(.8 / wave.r, .010, .08)); }      // the ring that belongs to her light
      m.count = n; place.needsUpdate = tint.needsUpdate = true;
    },
    dispose() { m.removeFromParent(); g.dispose(); m.material.dispose(); },
  };
}

// How much there is of everything in the air, for each kind of wood: mist, shafts, dust, fireflies.
const AIR = { hall: [1, 1, 1, .03], birch: [.9, .8, 1, .05], roots: [.8, .5, 1, .06], village: [1.0, .15, .6, .04], glade: [.7, 0, 1, .5], lotus: [.8, 0, 1.2, .22], caps: [.6, .15, 1.5, .02], lake: [1.2, 0, .3, .02], shore: [1.0, .2, .6, .08] };
const GOLD = [1, .78, .42], BLOOMS = [C.cream, C.pink, C.mint, C.violet, C.amber, C.cyan, C.rose, C.blue];

export default function (stage) {
  const { R, halos } = stage, U = R.U, sky = air(stage), rings = ripples(stage), amounts = [1, 1, 1, 0], v = new Vector3(), v2 = new Vector3(), m4 = new Matrix4(), q4 = new Quaternion(), q5 = new Quaternion(), k3 = new Vector3();
  let asked = null;                                            // the challenge that is running
  const done = kind => (asked?.kind === kind ? asked.got / asked.n : 0);

  // ---- her light: how far it reaches is how even you row, and every stroke sends a ring of it out through the trees
  const wave = { x: 0, z: 0, r: 999, k: 0 };
  let glow = .3, awake = stage.s < WAKE * 2 ? 0 : 1, wakes = awake, ring = 999, ringSize = 0, first = true, rest = .03, flash = 0, k = .5, bold = 0;
  function shine(dt, o) {
    const streak = o.menu ? 6 : o.streak || 0, want = 1 - Math.exp(-streak / 6.5) + (o.boost ? .3 : 0); glow += (want - glow) * (first ? 1 : Math.min(1, dt * (want > glow ? 1.1 : .7)));
    if (stage.s > 2 * (WAKE + 230)) wakes = 1;
    awake += ((o.menu && wakes < 1 ? .30 + .10 * Math.sin(stage.time * .8) : wakes) - awake) * (first ? 1 : Math.min(1, dt * 1.3)); first = false;
    const low = tired(stage.s) * (1 - done("dark") * .8) * (asked?.kind === "walk" || stage.s > WALKS ? .55 : 1);
    stage.moon.dim = clamp(1 - awake + low * .92); k = clamp((glow + .25 * done("wake")) * awake * (1 - low * .85), 0, 1.3);
    // while the wood answers a challenge, more and more of it stays awake beyond her reach; then it dozes off again
    const stay = asked ? .06 + .85 * asked.got / asked.n : .03; rest += (Math.max(stay, city * .9) - rest) * Math.min(1, dt * (stay > rest ? 2 : .22)); flash *= Math.exp(-dt * 2.4);
    ring += dt * lerp(26, 46, clamp(k)) * (1 + ring * .004); const p = stage.moon.pos, b = stage.pos;
    bold += ((kindAt(stage.s + 30) === "caps" ? 1 : 0) - bold) * Math.min(1, dt * .5);      // the great mushrooms shine enough by themselves
    U.uReach.value.set(lerp(p.x, b.x, .5), lerp(p.z, b.z, .5), lerp(15, 138, k), rest + flash * rest);
    U.uWave.value.set(ring, 4 + ring * .10, ringSize * Math.exp(-ring / 85), lerp(.03, .88, k) * (1 - .62 * inside(stage.s)) * (1 - .42 * bold));
    wave.x = U.uReach.value.x; wave.z = U.uReach.value.y; wave.r = ring; wave.k = ring < 200 ? .8 * ringSize * Math.exp(-ring / 60) * smooth(5, 26, ring) : 0;
  }
  /** Inside something hollow the walls are close: they need less of her light. */
  const inside = s => { let e = smooth(70, 40, Math.abs(s - HOLLOW)); for (const l of LOGS) e = Math.max(e, smooth(34, 16, Math.abs(s - l))); return e; };
  const send = size => { ring = 2; ringSize = size; };
  stage.tweak = m => {
    const bright = lerp(.40, 1.10, Math.max(k, stage.o?.menu ? .55 : 0)) * (1 - .26 * bold * k);
    m.hero = lerp(lerp(.26, .54, awake), .80, clamp(k * 1.3)); m.haze *= lerp(2.3, .88, k); m.lamp *= lerp(.4, 1.2, k); m.amb *= lerp(.72, 1.06, k); for (const c of m.sky) { c[0] *= bright; c[1] *= bright; c[2] *= bright; } for (let i = 0; i < 3; i++) m.sunCol[i] *= bright; if (shore > 0) for (let i = 0; i < 3; i++) m.sky[0][i] *= 1 + shore * AMBER[i];
    return m;
  };
  let sync = 0;
  function breathe(dt) {
    const a = AIR[kindAt(stage.s + 30)], e = Math.min(1, dt * .5); for (let i = 0; i < 4; i++) amounts[i] += (a[i] - amounts[i]) * e;
    sync += ((asked?.kind === "flies" ? .35 + .65 * done("flies") : 0) - sync) * Math.min(1, dt * 1.5);
    sky.uVeil.value.set(amounts[0] * lerp(.55, 1.05, k) * (1 - .8 * inside(stage.s)), amounts[1] * lerp(.35, 1.1, k), 0, 0); sky.uAir.value.set(amounts[2] + (asked?.kind === "caps" || asked?.kind === "spores" ? 1.5 : 0), amounts[3], sync, flash);
  }
  /** Bright specks that sink slowly, from somewhere ahead. */
  function dust(n, colours, high, wide = 26) { for (let i = 0; i < n; i++) { const s = stage.s + 8 + Math.random() * 60, x = wood.centre(s) + (Math.random() - .5) * 2 * wide; stage.drop(x, 1 + Math.random() * high, stage.z(s), (Math.random() - .5) * 1.4, .3 + Math.random() * .8, (Math.random() - .5) * 1.4, .06 + Math.random() * .09, colours[i % colours.length], 2.5 + Math.random() * 2.5, 3, .35); } }

  // ---- moths. They were a plague on the river. In here you see what they do with what they take.
  seed(5);
  const N = 150, wings = R.instances(stage.geo(W.moth, .03), N); wings.userData.noShadow = true; R.world.add(wings);
  const flock = Array.from({ length: N }, (_, i) => ({ i, a: i * 2.4, p: new Vector3(), d: new Vector3(0, 0, -1), show: 0, lit: 0, to: null, load: 0 }));
  const middle = s => wood.path(s);
  /** What moth number i does now: its place in out and how brightly it shines. Null: it is not here. */
  function errand(f, out) {
    const { i } = f, t = stage.time, s = stage.s, moon = stage.moon;
    if (asked?.kind === "moths" && i < 40) { const r = (.7 + (i % 7) * .16) * (.6 + moon.size); out.set(moon.pos.x + Math.cos(f.a) * r, moon.pos.y + (i % 5) * .24 - .45 + Math.sin(t * 2.3 + i) * .15, moon.pos.z + Math.sin(f.a) * r); return i < 40 * done("moths") ? null : .15; }
    if (Math.abs(s - HOLLOW) < 88) { if (i >= N * Math.max(tree / 8, .30)) return null; const a = f.a * .5 + t * (.12 + (i % 5) * .03), r = 5 + (i % 9) * 1.9, y = 2 + ((i * .37 + t * (.5 + (i % 4) * .12)) % 1) * 4 + (i / N) * (6 + tree * 3.2); out.set(wood.centre(HOLLOW) + Math.cos(a) * r, y, stage.z(HOLLOW + Math.sin(a) * r * 1.7)); return .8; }
    if (s > HOLLOW - 1500 && s < HOLLOW - 80) { if (i >= 26 + 60 * smooth(HOLLOW - 1500, HOLLOW - 300, s)) return null; const u = (t * (.035 + (i % 5) * .006) + i * .137) % 1, at = s - 18 + u * 170; out.set(wood.centre(at) + Math.sin(i * 2.1 + t * .5) * (3 + (i % 6) * 1.5), 2.2 + (i % 8) * .95 + Math.sin(t * 1.1 + i) * .6, stage.z(at)); return .9; }
    if (s < HOLLOW) return null;
    const low = tired(s);
    if (low > .3 && i < 34) { const at = s + 9 + (i >> 1) * 7; out.set(middle(at) + (i % 2 ? 1 : -1) * 3.7, .95 + Math.sin(t * 1.2 + i * .8) * .22, stage.z(at)); return 1.2; }      // two rows of lights to steer between
    if (i < 24) { const at = s + 9 + (i * 5.3 + Math.sin(t * .23 + i) * 8) % 62; out.set(middle(at) + Math.sin(t * .6 + i * 1.9) * (2.6 + (i % 5) * 1.2), 1.7 + (i % 6) * .8 + Math.sin(t * 1.3 + i) * .5, stage.z(at)); return .7; }
    if (i < 29) { const a = f.a * .5, r = moon.size + 1.1 + (i % 3) * .4; out.set(moon.pos.x + Math.sin(a) * r * .5, moon.pos.y + .7 + Math.sin(a * 1.7 + i) * .7, moon.pos.z + Math.sin(a) * r * .5).addScaledVector(stage.right, -Math.abs(Math.cos(a)) * r); return .25; }      // on her side, not in front of the rower
    return null;
  }
  /** Some of them take a little of her light and carry it to (x, y, s). */
  function carry(n, x, y, s, spread = 5) { for (const f of flock) { if (n <= 0) break; if (f.to) continue; if (f.show < .1) { f.p.copy(stage.moon.pos); f.show = .1; } f.to = { x: x + (h2(f.i, 1) - .5) * spread * 2, y: y + (h2(f.i, 2) - .5) * spread, s: s + (h2(f.i, 3) - .5) * spread, t: -h2(f.i, 4) * 1.5 }; n--; } }
  let soft = 0;
  function fly(dt) {
    let n = 0, lights = 0; const tint = wings.geometry.attributes.tint, t = stage.time, loose = Math.abs(stage.s - HOLLOW) >= 88;      // with the boat, or about the hollow tree
    for (const f of flock) {
      f.a += dt * (1.1 + (f.i % 4) * .35); v2.copy(f.p); let want = 0, shine = 0;
      if (f.to) {
        f.to.t += dt; v.set(f.to.x, f.to.y, stage.z(f.to.s)).sub(f.p); const l = v.length(); shine = 1.6; want = 1;
        if (f.to.t > 0) { f.p.addScaledVector(v, Math.min(1, dt * (15 + f.to.t * 6) / Math.max(l, .01))); f.p.y += Math.sin(t * 5 + f.i) * dt * 1.4; } else f.p.lerp(v.copy(stage.moon.pos), Math.min(1, dt * 6));
        if (l < 1.5 || f.to.t > 9) { f.to = null; f.show = 0; }
      } else {
        const on = errand(f, v); if (on !== null) { want = 1; shine = on; if (f.show < .02 || f.p.distanceToSquared(v) > 3600) f.p.copy(v); else { if (loose) f.p.add(stage.moved); f.p.lerp(v, 1 - Math.exp(-dt * 2.6)); } } else if (f.show > .02) { f.p.y += dt * (3 + f.i % 4); f.p.x += Math.cos(f.a) * dt * 5; }
      }
      f.show += (want - f.show) * Math.min(1, dt * (want ? 1.6 : 1.1)); f.lit += (shine - f.lit) * Math.min(1, dt * 2);
      if (f.show < .02) continue;
      v2.subVectors(f.p, v2); if (v2.lengthSq() > 1e-6) f.d.lerp(v2.normalize(), Math.min(1, dt * 5));
      const e = f.show * (.56 + (f.i % 3) * .10) * (.55 + .45 * smooth(5, 15, f.p.distanceTo(stage.pos))), flap = .25 + .75 * Math.abs(Math.sin(t * 12 + f.a * 5)); m4.compose(f.p, q4.setFromAxisAngle(UP, Math.atan2(-f.d.x, -f.d.z)).multiply(q5.setFromAxisAngle(RIGHT, .75 + .2 * Math.sin(t * 1.7 + f.i * 2))).multiply(q5.setFromAxisAngle(AHEAD, .45 * Math.sin(t * 2.3 + f.i))), k3.set(e * flap, e, e)); wings.setMatrixAt(n, m4); tint.setXYZW(n, 1, lerp(1, .88, f.lit), lerp(1, .62, f.lit), .10 + f.lit * 2.4); n++;
      if (f.lit > .4 && lights < 44 && !(f.to && f.i % 3)) { halos.add(f.p.x, f.p.y, f.p.z, .75 + f.lit * .5, GOLD, .34 * f.lit * f.show); lights++; }
    }
    wings.count = n; wings.instanceMatrix.needsUpdate = tint.needsUpdate = true;
  }

  // ---- eyes on the trunks: they open when her light comes near, and close when you do, until the wood knows you
  seed(6);
  const eyes = R.instances(stage.geo(B => { for (const s of [-1, 1]) { const c = [s * .34, 0, 0], n = 7; for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283; B.tri(c, [c[0] + Math.cos(a) * .25, Math.sin(a) * .22, 0], [c[0] + Math.cos(b) * .25, Math.sin(b) * .22, 0], [1, 1, 1], [1, 0, .4]); } B.quad([c[0] - .05, -.15, .02], [c[0] + .05, -.15, .02], [c[0] + .05, .15, .02], [c[0] - .05, .15, .02], [.01, .01, .02]); } }, 0), 60); eyes.userData.noShadow = true; R.world.add(eyes);
  const crowded = s => s > 23380 && s < 23860;       // where all of them have come (wood-15)
  let seen = [], seenAt = -99; const lids = new Map(), LOOKS = [C.amber, C.lime, C.cyan, C.rose];
  function stare(dt) {
    if (Math.abs(stage.s - seenAt) > 16) {
      seenAt = stage.s; const s1 = stage.s + 150; seen = standing(stage.s - 4, s1).filter(t => t.kind === "giant" && t.near && (h2(t.id, 21) < .6 || crowded(t.s))).flatMap(t => Array.from({ length: crowded(t.s) ? 4 : h2(t.id, 22) < .4 ? 2 : 1 }, (_, i) => { const a = (t.side > 0 ? 2.0 : 1.14) + (h2(t.id, 23 + i) - .5) * 1.1, y = 2.6 + h2(t.id, 25 + i) * 5.5, r = t.r * (1.06 - y * .012); return { id: t.id * 2 + i, x: t.x + Math.cos(a) * r, s: t.s - Math.sin(a) * r, y, size: .75 + h2(t.id, 27 + i) * .9 }; })).slice(0, 60);
      for (const id of lids.keys()) if (!seen.some(e => e.id === id)) lids.delete(id);
    }
    const reach = U.uReach.value, tint = eyes.geometry.attributes.tint, cam = R.camera.position; let n = 0;
    for (const e of seen) {
      const z = stage.z(e.s), d = Math.hypot(e.x - reach.x, z - reach.y), near = Math.hypot(e.x - stage.pos.x, z - stage.pos.z), want = d < reach.z * .82 && near > (stage.s > HOLLOW ? 3 : 13) && h2(e.id, 31) * .8 + .12 < k + rest ? 1 : 0; let o = lids.get(e.id) ?? 0; o += (want - o) * Math.min(1, dt * (want ? 3 : 7)); lids.set(e.id, o); if (o < .04) continue;
      const blink = Math.sin(stage.time * (.5 + h2(e.id, 33) * .5) + e.id) > .985 ? .08 : 1, c = LOOKS[Math.floor(h2(e.id, 32) * 4)]; q4.setFromAxisAngle(UP, Math.atan2(cam.x - e.x, cam.z - z)); m4.compose(v.set(e.x, e.y, z), q4, k3.set(e.size, e.size * o * blink, e.size)); eyes.setMatrixAt(n, m4); tint.setXYZW(n++, c[0], c[1], c[2], 2.6 * o);
    }
    eyes.count = n; eyes.instanceMatrix.needsUpdate = tint.needsUpdate = true;
  }

  // ---- the pale trees: dead until her light is carried up into them, and then in flower for good
  const petals = (t, on) => { const tint = t.f.geometry.attributes.tint, c = t.c; t.tips.forEach((p, i) => { const e = clamp((on * 1.35 - p[3]) * 4), g = e * e * (3 - 2 * e) * (1 + .35 * Math.sin(e * 3.14)), z = lerp(.10, .62 + h2(i, 3) * .42, g), w = h2(i, 4) * .5; m4.compose(v.set(p[0], p[1], p[2]), q4.setFromAxisAngle(UP, i), k3.set(z, z, z)); t.f.setMatrixAt(i, m4); tint.setXYZW(i, lerp(c[0], 1, w), lerp(c[1], .9, w), lerp(c[2], .75, w), lerp(.25, 1.5 + h2(i, 5), g)); }); t.f.instanceMatrix.needsUpdate = tint.needsUpdate = true; };
  stage.along((s0, s1) => { const out = []; for (let i = Math.max(1, Math.floor((s0 - 46) / 2000)); i * 2000 + 46 < s1; i++) if (i !== 7 && i < 16) out.push(markAt(i)); return out; }, {
    ahead: 440, behind: 150,
    make(p) { seed(300 + p.i); let tips; const body = stage.mesh(B => { tips = W.paleTree(B, p.i, p.side); }, { jit: .03 }), f = R.instances(stage.geo(W.blossom, .02), tips.length); f.userData.noShadow = true; R.world.add(f); const t = { body, f, tips, c: BLOOMS[p.i % BLOOMS.length], on: stage.s > p.s - 40 ? 1 : 0 }; petals(t, t.on); return t; },
    drop(t) { stage.remove(t.body); stage.remove(t.f); },
    tick(t, p, d, dt) {
      const z = stage.z(p.s); t.body.position.set(p.x, 0, z); t.f.position.set(p.x, 0, z);
      // early enough to see it fill, high as it is
      let want = d < (p.i === 15 ? 12 : p.i === 1 ? 46 : 108) ? 1 : 0; if (p.i === 1) want = Math.max(want, t.given || 0); if (p.i === 15) want = Math.max(want, city);
      if (want > t.on) { if (t.on === 0) { stage.event("lit", p.i); stage.sound?.play?.("bloom", 1, p.i); carry(p.i === 1 ? 0 : 12, p.x - p.side * 3, 19, p.s, 7); } t.on = Math.min(want, t.on + dt * .24); petals(t, t.on); }
      if (t.on < 1) halos.add(p.x - p.side * 2, 27, z, 2.6 + .4 * Math.sin(stage.time * 1.4), [.75, .9, 1], .42 * (1 - t.on));      // one bud at the top that never went out: something to steer by
      if (t.on > 0) { halos.add(p.x - p.side * 4, 21, z, 21, t.c, .16 * t.on); if (Math.random() < dt * 5 * t.on && d < 90) stage.drop(p.x - p.side * 4 + (Math.random() - .5) * 18, 12 + Math.random() * 10, z + (Math.random() - .5) * 14, (Math.random() - .5), -.3, (Math.random() - .5), .07, t.c, 6, 2.5, .22); }
      if (p.i === 1) first1 = t;
    },
  });
  let first1 = null;

  // ---- the drowned bells
  stage.along((s0, s1) => CHURCH.filter(s => s >= s0 && s < s1).map(s => ({ s })), {
    ahead: 300, make: () => { seed(12); const m = stage.mesh(W.bell); m.userData.a = 0; return m; },
    tick(m, p, d, dt) { const c = churchAt(p.s); m.userData.a *= Math.exp(-dt * .5); m.position.set(c.x, 2.0, stage.z(p.s)); m.rotation.z = Math.sin(stage.time * 3.1) * m.userData.a; belfry = d > -30 ? { m, c } : belfry; if (m.userData.a > .06) halos.add(c.x, .9, stage.z(p.s), 5, GOLD, m.userData.a * .8); },
  });
  let belfry = null, tolls = 0;
  function toll() { if (!belfry) return; const { m, c } = belfry; m.userData.a = .55; for (let i = 0; i < 3; i++) rings.add(c.x, c.s, 78 - i * 12, 4.2, GOLD, .9 - i * .25, i * .32); stage.event("rang"); stage.sound?.play?.("underbell", 1, tolls++); }

  // ---- the big one. For a long time only a shape between the trees, and then not frightening at all.
  let big = null; const mind = { x: 0, s: -1e6, yaw: 0, down: 0, nod: 0, lit: 0, step: 0, scene: null };
  function build() {
    seed(44); const g = new Group(), part = (f, parent, at) => { const m = stage.mesh(f, { jit: .05, shadow: false }); if (parent) { const j = new Group(); j.position.set(...at); j.add(m); parent.add(j); return j; } g.add(m); return m; };
    part(W.stag.body); const neck = part(W.stag.neck, g, W.STAG.neck), head = part(W.stag.head, neck, W.STAG.head), glowing = [W.stag.eyes, W.stag.lights].map(f => { const m = stage.mesh(f, { jit: 0, shadow: false }); head.add(m); return m; });
    const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => { const hip = part(W.stag.thigh, g, [W.STAG.hip[0] * x, W.STAG.hip[1], z > 0 ? W.STAG.hip[2] : -3.9]), knee = part(W.stag.shin, hip, [0, -W.STAG.thigh, 0]); return { hip, knee, front: z > 0, at: x * z > 0 ? 0 : Math.PI }; });
    R.world.add(g); big = { g, neck, head, legs, eyes: glowing[0], lights: glowing[1] };
  }
  function unbuild() { big.g.traverse(m => m.isMesh && m.geometry.dispose()); big.g.removeFromParent(); big = null; }
  const c0 = s => wood.centre(s), L = Math.PI / 2;
  // where it is meant to be: from (boat s), to, start [x, s], and now(d) => [x, s, yaw, head down 0 to 1, lights 0 to 1, how fast it walks, how far the head is lifted against the neck]
  const SCENES = [
    // a tree on the right, until it takes a step: then it walks along, some way ahead, for as long as you pull, and waits while the boat runs
    { from: CROSSES - 330, to: CROSSES + 100, start: [c0(CROSSES - 104) + 24, CROSSES - 104], now: s => { if (s > CROSSES - 10) return [c0(CROSSES) + 92, CROSSES + 2, L, .1, 0, 9]; const at = clamp(s + 54, CROSSES - 104, CROSSES + 6); return [c0(at) + 23, at, Math.PI + wood.heading(at), .1, 0, stage.pulling ? 16 : 1.5]; } },
    { from: WATCHES - 260, to: WATCHES + 70, start: [c0(WATCHES) - 21, WATCHES], now: s => (s < WATCHES - 34 ? [c0(WATCHES) - 21, WATCHES, .9, .22, 0, 3] : [c0(WATCHES) - 62, WATCHES + 3, -1.7, .1, 0, 6]) },
    { from: LIFT - 330, to: LIFT + 90, start: [c0(LIFT) + 74, LIFT], now: s => { const n = Math.max(done("lift"), lifted, smooth(150, 60, LIFT - s)); return [c0(LIFT) + lerp(74, 29.5, smooth(0, .4, n)), LIFT, -L, raise > .02 || n > .35 ? lerp(1, .52, raise) : .2, 0, 8]; } },
    { from: DRINKS - 330, to: DRINKS + 90, start: [c0(DRINKS) - 44, DRINKS], now: s => [c0(DRINKS) - (s > DRINKS - 195 ? 21 : 44), DRINKS, L, asked?.kind === "drink" || (drank > 0 && s < DRINKS - 24) ? 1.28 : told("wood-09b") && s > DRINKS - 150 ? .8 : .15, drank > 0 ? 1 : 0, 6, 1.35] },
    { from: WALKS - 300, to: GATE + 130, start: [c0(WALKS - 105) + 50, WALKS - 105], now: s => (s < WALKS - 165 ? [c0(WALKS - 105) + 50, WALKS - 105, -L, .1, .4, 5] : s < GATE - 34 ? [wood.centre(s + 25) + 19, s + 25, Math.PI + wood.heading(s + 25), .12, .4 + .6 * Math.max(done("walk"), walked), 13] : [c0(GATE) + 66, GATE + 30, 2.2, .1, 1, 8]) },
    { from: PARTS - 330, to: PARTS + 110, start: [c0(PARTS) - 22, PARTS], now: s => [c0(PARTS) - 22, PARTS, L + clamp((s - PARTS) * .012, -.6, .6), smooth(66, 26, PARTS - s) * 1.05, 1, 3, .55] },
  ];
  let raise = 0, lifted = 0, drank = 0, walked = 0; const told = id => !!stage.voice?.now?.passage.id.startsWith(id);
  // where it says goodbye she goes up to its face, and stays there for a while
  let greeting = 0, tall = 0; const muzzle = new Vector3(), visit = out => { const t = stage.time, size = stage.moon.size; out.copy(stage.pos).addScaledVector(stage.ahead, -(5.7 + size)).addScaledVector(stage.right, Math.sin(t * .37) * .5).setY(stage.pos.y + 1.75 + size * .4 + Math.sin(t * 1.1) * .13).lerp(muzzle, greeting); };
  const near = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  function roam(dt) {
    const s = stage.s, scene = SCENES.find(x => s > x.from && s < x.to);
    greeting += ((Math.abs(s - PARTS) < 24 && !stage.o?.menu ? 1 : 0) - greeting) * Math.min(1, dt * 1.3); stage.moonAt = greeting > .01 && scene === SCENES[5] ? visit : null; tall += ((scene && (told("wood-04") || told("wood-09") || told("wood-17")) ? 1 : 0) - tall) * Math.min(1, dt * .9);
    if (scene !== mind.scene) { mind.scene = scene; if (scene) { if (!big) build(); [mind.x, mind.s] = scene.start; const n = scene.now(s); mind.yaw = n[2]; mind.lit = n[4]; mind.down = n[3]; } else if (big) unbuild(); }
    if (!scene) return;
    const [x, at, yaw, down, lit, pace, lift = 0] = scene.now(s), dx = x - mind.x, ds = at - mind.s, l = Math.hypot(dx, ds), go = Math.min(l, pace * dt), t = stage.time;
    if (l > .01) { mind.x += dx / l * go; mind.s += ds / l * go; } mind.step += go * .42; const moving = clamp(go / dt / 5), foot = Math.floor(mind.step / 1.5708); if (foot !== mind.foot) { mind.foot = foot; if (moving > .3) stage.sound?.play?.("stag", clamp(1.15 - Math.hypot(mind.x - stage.pos.x, mind.s - s) / 110, .25), foot); }
    const face = l > 1.5 && moving > .3 ? Math.atan2(dx, -ds) : yaw; mind.yaw += near(face - mind.yaw) * Math.min(1, dt * 1.4); mind.down += (down - mind.down) * Math.min(1, dt * .9); mind.lit += (lit - mind.lit) * Math.min(1, dt * .7); mind.nod += (lift - mind.nod) * Math.min(1, dt);
    const { g, neck, head, legs, eyes: e, lights } = big, z = stage.z(mind.s), sunk = mind.nod > .9 ? smooth(.5, 1.25, mind.down) * 3.6 : 0; g.position.set(mind.x, -1.6 - sunk + Math.sin(mind.step * 2) * .16 * moving + Math.sin(t * .7) * .06, z); g.rotation.y = mind.yaw;
    neck.rotation.x = mind.down * 1.7 + Math.sin(t * .5) * .03 + Math.sin(mind.step) * .05 * moving; neck.rotation.y = clamp(near(Math.atan2(stage.pos.x - mind.x, stage.pos.z - z) - mind.yaw), -.7, .7) * (1 - clamp(mind.down)) * .8;
    head.rotation.x = -mind.nod * clamp(mind.down);
    for (const q of legs) { const a = mind.step + q.at + (q.front ? 0 : .9), w = Math.sin(a) * .42 * moving; q.hip.rotation.x = -w + (q.front ? .04 : -.16); q.knee.rotation.x = Math.max(0, Math.cos(a)) * .62 * moving + (q.front ? -.04 : .24); if (moving > .3 && Math.sin(a) > .98 && Math.random() < dt * 14) rings.add(mind.x + (Math.random() - .5) * 4, mind.s + (Math.random() - .5) * 5, 9, 2.6, [.55, .75, .85], .35); }
    lights.visible = mind.lit > .04; e.visible = scene !== SCENES[0]; e.scale.y = Math.sin(t * .8) > .985 ? .1 : 1;
    head.updateWorldMatrix(true, false); if (scene === SCENES[5]) muzzle.set(0, -.4, 4.4).applyMatrix4(head.matrixWorld); if (mind.lit > .04) { for (const x of [-1, 1]) { v.set(x * 4.4, 7.5, 0).applyMatrix4(head.matrixWorld); halos.add(v.x, v.y, v.z, 6 * mind.lit, [.8, 1, .85], .20 * mind.lit); } }
  }
  // the fallen giant, which it lifts out of your way
  stage.along((s0, s1) => (LIFT >= s0 && LIFT < s1 ? [{ s: LIFT }] : []), {
    ahead: 400, make: () => { seed(45); return stage.mesh(W.fallen); },
    tick(m, p, d, dt) { const want = Math.max(smooth(.38, 1, Math.max(done("lift"), lifted)), smooth(62, 24, d)) * (d < -22 ? .45 : 1); if (want > .4 && raise < .04 && d > 0) stage.sound?.play?.("creak", 1); raise += (want - raise) * Math.min(1, dt * .9); m.position.set(c0(LIFT) - 15, .2, stage.z(LIFT)); m.rotation.z = lerp(.045, .47, raise); if (raise > .05 && raise < .9 && Math.random() < dt * 50) { const x = c0(LIFT) - 13 + Math.random() * 34; stage.drop(x, 1.5 + (x - c0(LIFT) + 15) * Math.sin(m.rotation.z), stage.z(LIFT), 0, -1, 0, .05 + Math.random() * .07, [.8, .95, 1], 1.4, .6, 9); } },
  });

  // ---- creepers across the channel, drawn aside by strong pulls
  let parted = 0;
  stage.along((s0, s1) => (VINES >= s0 && VINES < s1 ? [{ s: VINES }] : []), {
    ahead: 330, make: () => [-1, 1].map(s => { seed(46 + s); const m = stage.mesh(B => W.curtain(B, 13.4, 12.6)); m.userData.side = s; return m; }), drop: t => t.forEach(m => stage.remove(m)),
    tick(t, p, d, dt) { const want = Math.max(done("vines"), parted, smooth(40, 14, d)); for (const m of t) { const a = m.userData.open = (m.userData.open ?? 0) + (want - (m.userData.open ?? 0)) * Math.min(1, dt * 2), s = m.userData.side; m.position.set(c0(VINES) + s * 13.8, 13.6, stage.z(VINES)); m.scale.set(-s * lerp(1, .24, a), lerp(1, .82, a), 1); m.rotation.x = Math.sin(stage.time * .9 + s) * .02 + a * (1 - a) * .3; } },
  });

  // ---- inside the moths' tree: a band of light climbs the walls with every stroke
  let tree = 0;
  stage.along((s0, s1) => (HOLLOW >= s0 && HOLLOW < s1 ? [{ s: HOLLOW }] : []), {
    ahead: 330, behind: 130, make: () => Array.from({ length: 8 }, (_, b) => { seed(60 + b); return stage.mesh(B => W.veins(B, wood.centre, HOLLOW, HOLLOW_HALF, b), { shadow: false }); }), drop: t => t.forEach(m => stage.remove(m)),
    tick(t, p, d, dt) {      // everyone gets to see it; an even rhythm sees it sooner
      const want = Math.max(done("hollow") * 8, 8.2 * smooth(48, -14, d)); if (want > tree) { const was = Math.floor(tree); tree = Math.min(want, tree + dt * 2.6); if (Math.floor(tree) > was) { flash = 1; stage.sound?.play?.(was < 7 ? "bloom" : "warmth", .9, was); } }
      t.forEach((m, b) => { m.visible = tree > b; m.position.z = stage.z(HOLLOW); }); const x = c0(HOLLOW), z = stage.z(HOLLOW);
      for (let b = 0; b < 8; b++) if (tree > b) halos.add(x, 3 + b * 5, z, 17, GOLD, .10 * Math.min(1, tree - b));
    },
  });

  // ---- fireflies that make the shape of what is missing from the sky
  const DRAWN = 3384 * 2, M = 190, flies = R.instances(stage.geo(B => W.bud(B, [0, 0, 0], .2, [1, 1, 1], [1, 0, .9], 1), 0), M); flies.userData.noShadow = true; R.world.add(flies); let shape = null;
  let drawn = stage.s > DRAWN;
  function gather(dt) {
    const now = !stage.o?.menu && stage.voice?.now?.passage.id === "wood-06"; if (!shape && !stage.o?.menu && asked?.kind !== "flies" && (now || !drawn && stage.s > DRAWN)) shape = { t: 0 };      // whether they were waited for or not: now they are told of, and perhaps for a second time, in a row that begins just behind the place
    if (!shape) { flies.count = 0; return; }
    drawn = true; shape.age = (shape.age ?? 0) + dt; shape.t += dt; if (shape.t > 10 && (shape.age < 16 || shape.age < 75 && now)) shape.t = Math.max(10, shape.t - 3 * dt); const t = shape.t, tint = flies.geometry.attributes.tint; if (t > 15) { shape = null; return; }
    const cam = R.camera, yaw = stage.yaw ?? 0; shape.yaw ??= yaw; shape.yaw += near(yaw + .05 - shape.yaw) * Math.min(1, dt * .8); const x0 = cam.position.x - Math.sin(shape.yaw) * 118, z = cam.position.z - Math.cos(shape.yaw) * 118, up = 34 - 7 * (stage.told ?? 0);      // lower while the view is lower, for the words
    for (let i = 0; i < M; i++) { const a = i * 2.39996, r = 10.5 * Math.sqrt((i + .5) / M), w = h2(i, 1) * 1.6, e = smooth(0, 3.4, t - w) * smooth(14.5, 11, t + h2(i, 6) * 2), out = 1 - e, y0 = 1 + h2(i, 2) * 7; v.set(x0 + lerp((h2(i, 3) - .5) * 110, Math.cos(a) * r, e) + Math.sin(stage.time * 1.7 + i) * (.15 + out * 2), lerp(y0, up + Math.sin(a) * r, e) + Math.cos(stage.time * 1.3 + i * 2) * (.15 + out), z + lerp((h2(i, 4) - .5) * 120, 0, e)); const b = .55 + .45 * Math.sin(stage.time * 3 + i * .7), g = lerp(.8, 1.5, e) * smooth(0, 1, t) * smooth(15, 13.5, t); m4.compose(v, q4.identity(), k3.setScalar(g)); flies.setMatrixAt(i, m4); tint.setXYZW(i, lerp(.8, 1, e), lerp(1, .86, e), lerp(.3, .55, e), 2.2 + 3 * b); }
    flies.count = M; flies.instanceMatrix.needsUpdate = tint.needsUpdate = true; halos.add(x0, up, z, 22, GOLD, .22 * smooth(3, 6, t) * smooth(14, 11, t));
  }

  // ---- great lotus flowers: they open one after another with your strokes, and a little by themselves when her light is near
  const LEAVES = 16, MOST = 26, great = R.instances(stage.geo(W.petal, .03), LEAVES * MOST); R.world.add(great); let opened = 0, field = [], fieldAt = -99; const tilt = new Quaternion(), RIGHT = new Vector3(1, 0, 0), wide = new Map();
  function flower(dt) {
    if (Math.abs(stage.s - fieldAt) > 16) { fieldAt = stage.s; field = lotuses(stage.s - 30, stage.s + 210).slice(0, MOST); for (const id of wide.keys()) if (!field.some(f => f.id === id)) wide.delete(id); }
    if (!field.length) { great.count = 0; return; }
    const tint = great.geometry.attributes.tint; let n = 0; opened = Math.max(opened, done("lotus"));
    field.forEach((f, i) => {
      const d = f.s - stage.s, want = Math.max(opened * 1.25 - clamp(d / 210) * .25, .34 * k * smooth(U.uReach.value.z, U.uReach.value.z * .5, Math.abs(d))); let e = wide.get(f.id) ?? .06; e += (clamp(want, .06) - e) * Math.min(1, dt * 1.3); wide.set(f.id, e);
      const z = stage.z(f.s), c = i % 3 === 0 ? C.cream : i % 3 === 1 ? C.rose : C.pink;
      for (let j = 0; j < LEAVES; j++) { const ring = j < 9 ? 0 : 1, a = ring ? j / 7 * 6.283 + .4 : j / 9 * 6.283, size = f.r * (ring ? .82 : 1.05); q4.setFromAxisAngle(UP, a).multiply(tilt.setFromAxisAngle(RIGHT, lerp(.05, ring ? .62 : 1.12, e) + Math.sin(stage.time * .8 + f.id + j) * .015)); m4.compose(v.set(f.x + Math.sin(a) * size * .12, .35, z + Math.cos(a) * size * .12), q4, k3.set(size * 1.15, size, size)); great.setMatrixAt(n, m4); tint.setXYZW(n++, c[0], c[1], c[2], .10 + e * (ring ? 1.5 : .8) * (1 + flash * .3)); }
      if (e > .3) halos.add(f.x, f.r * .55, z, f.r * 1.5, GOLD, .34 * e);
    });
    great.count = n; great.instanceMatrix.needsUpdate = tint.needsUpdate = true;
  }

  // ---- the crossing: far lamps that keep time with you, more with every stroke, until a city is awake
  const Q = 236; let lamps = null, city = 0, risen = 0, pull = 0, shore = 0; const AMBER = [.95, .55, .15];
  const spots = Array.from({ length: Q }, (_, i) => { const r = n => h2(i * 1.7, n), c = c0(LENGTH); if (i < 105) { const row = Math.floor(i / 15), u = (i % 15) / 14 * 2 - 1; return { x: c + u * (19 + row * 4), y: 12 + row * 2.6 + 5 * u * u, s: LENGTH + 66 + row * 26, rank: 1 - row / 7 + r(1) * .35 }; } if (i < 150) { const n = i - 105, side = n % 2 ? 1 : -1; return { x: c0(LENGTH - 120 + (n >> 1) * 12) + side * (8.5 + r(2) * 5), y: .55, s: LENGTH - 120 + (n >> 1) * 12 + r(3) * 4, rank: .55 + (22 - (n >> 1)) / 22 * .55, float: true }; } return { x: c + (r(2) < .5 ? -1 : 1) * (14 + r(3) * 74), y: 4 + r(4) * 24, s: LENGTH + 66 + r(5) * 210, rank: r(6) * .8 }; }).map((q, _, all) => ({ ...q, at: all.filter(o => o.rank < q.rank).length / all.length }));
  function lanterns(dt) {
    const s = stage.s; if (s < LENGTH - 540) { if (lamps) { stage.remove(lamps); lamps = null; } return; }
    if (!lamps) { seed(70); lamps = R.instances(stage.geo(W.lantern), Q); lamps.userData.noShadow = true; R.world.add(lamps); }
    const want = Math.max(asked?.kind === "lanterns" ? .04 + .96 * done("lanterns") : 0, woken, smooth(30, 0, LENGTH - s), .04 * smooth(LENGTH - 420, LENGTH - 260, s)); city += (want - city) * Math.min(1, dt * 1.8); if (city > .985 && want >= 1) city = 1; if (woken || s > LENGTH) risen += dt;
    // while the city is told of there is a lamp here and there, far off in the haze. They, and the light in the haze, grow when you pull and get small when you let the boat run, and with every stroke there are more
    const early = 1 - smooth(.10, .22, city), dots = .06 * smooth(LENGTH - 530, LENGTH - 330, s) * early; pull += ((stage.pulling ? 1 : 0) - pull) * Math.min(1, dt * 2.6); shore = early * pull * smooth(LENGTH - 530, LENGTH - 440, s);
    const tint = lamps.geometry.attributes.tint; let lights = 0;
    spots.forEach((q, i) => {
      const on = smooth(q.at - .015, q.at + .015, Math.max(city, dots)), beat = on * (.55 + 1.5 * flash + 1.6 * early * pull), fall = q.float ? Math.sin(stage.time * 1.1 + i) * .08 : i >= 150 ? risen * (1 + h2(i, 8) * 2.4) : Math.sin(stage.time * .9 + i) * .08, z = stage.z(q.s), red = h2(i, 9);
      m4.compose(v.set(q.x + (i >= 150 ? Math.sin(risen * .5 + i) * risen * .2 : 0), q.y + fall, z), q4.setFromAxisAngle(UP, i), k3.setScalar((q.float ? .8 : 1.35) * lerp(.02, 1, on))); lamps.setMatrixAt(i, m4);
      const c = red < .62 ? C.amber : red < .82 ? C.rose : C.cream; tint.setXYZW(i, lerp(.05, c[0], on), lerp(.05, c[1], on), lerp(.09, c[2], on), beat * 2.2);
      if (on > .3 && lights < 74 && (i % 3 === 0 || q.float || q.at < .13)) { halos.add(q.x, q.y + fall, z, q.float ? 2.4 : 5 + early * (6 + 4 * pull), c, (.30 + 1.3 * early) * beat); lights++; }
    });
    lamps.count = Q; lamps.instanceMatrix.needsUpdate = tint.needsUpdate = true;
    if (stage.crossing) R.finalU.uFadeCol.value.set(.30, .15, .06);      // the dark you leave through is warm
  }
  // ---- and the city itself while it is told of: it comes out of the haze over the open water, dark, tower behind tower. The lamps along its shore grow with every pull, sink while the boat runs, and with every stroke
  // there are more. It stays where it is, and the first houses come and stand in front of it; from the crossing on its lamps belong to all the others
  seed(72); const EDGE = LENGTH + 70, town = stage.mesh(B => W.farCity(B, c0(LENGTH)), { shadow: false, jit: .02 }), hold = town.geometry.attributes.mat, held = hold.array.slice(), F = 90; town.visible = false; let out = -1, kindled = 0;
  seed(73); const shoreLamps = R.instances(stage.geo(W.lantern), F); shoreLamps.userData.noShadow = true; shoreLamps.count = 0; R.world.add(shoreLamps);
  const along = Array.from({ length: F }, (_, i) => { const r = n => h2(i * 2.3 + 5, n), c = c0(LENGTH), k = i % 5 < 3 ? 0 : i % 5 - 2, u = r(1) * 2 - 1; return { x: c + u * [165, 115, 150][k], y: [1 + 1.6 * r(2), 3 + 6 * r(2), 11 + 9 * r(2)][k], s: EDGE + [-26 + 22 * r(3), 54, 131][k], c: r(4) < .7 ? C.amber : r(4) < .85 ? C.rose : C.cream, on: 0 }; });
  const panes = []; { const B = new Builder(); for (let k = Math.floor(EDGE / 48); k * 48 < EDGE + 330; k++) W.skyline(B, c0(LENGTH), k * 48, k * 48 + 48, EDGE, panes); } const glass = R.instances(stage.geo(B => B.box([0, 0, 0], [1, 1, .1], [1, 1, 1], 0, [1, 0, .42]), 0), panes.length); glass.userData.noShadow = true; glass.count = 0; R.world.add(glass); const NIGHT = [.13, .10, .19];
  function skyline(dt) {
    const s = stage.s, near = smooth(LENGTH - 640, LENGTH - 520, s); town.visible = near > 0; if (!town.visible) { shoreLamps.count = glass.count = 0; kindled = 0; return; }
    town.position.z = stage.z(EDGE); const step = Math.round(near * 40); if (step !== out) { out = step; for (let i = 2; i < held.length; i += 4) hold.array[i] = held[i] * step / 40; hold.needsUpdate = true; }
    const wake = smooth(.10, .5, city), grow = lerp(.17 + 1.05 * pull, .75 + .9 * flash, wake), tint = shoreLamps.geometry.attributes.tint; if (!kindled) kindled = 5 + 74 * clamp((s - LENGTH + 520) / 310);
    along.forEach((q, i) => {
      q.on += ((i < Math.max(kindled, city * F) ? 1 : 0) - q.on) * Math.min(1, dt * 2.2); const d = Math.max(60, q.s - s), z = stage.z(q.s), size = (.6 + d * .0074) * (.55 + .45 * grow) * q.on * near;
      m4.compose(v.set(q.x, q.y, z), q4.setFromAxisAngle(UP, i), k3.setScalar(Math.max(.001, size))); shoreLamps.setMatrixAt(i, m4); tint.setXYZW(i, q.c[0], q.c[1], q.c[2], (1 + 2.4 * grow) * q.on);
      if (q.on > .05 && (wake < .5 || i % 3 === 0)) halos.add(q.x, q.y, z, (2.5 + d * .024) * (.40 + .65 * grow), q.c, .85 * grow * q.on * near);
    });
    shoreLamps.count = F; shoreLamps.instanceMatrix.needsUpdate = tint.needsUpdate = true;
    // the windows of the first houses: hardly one is lit, until your strokes wake them
    const pt = glass.geometry.attributes.tint; panes.forEach(([x, y, at, w, h, c], i) => { const on = smooth(-.03, .03, Math.max(.022, city * 1.05) - h2(i, 41)), b = on * (.45 + 1.1 * flash + .5 * pull); m4.compose(v.set(x, y, stage.z(at)), q4.identity(), k3.set(w, h, 1)); glass.setMatrixAt(i, m4); pt.setXYZW(i, lerp(NIGHT[0], c[0], on), lerp(NIGHT[1], c[1], on), lerp(NIGHT[2], c[2], on), 3.2 * b); });
    glass.count = panes.length; glass.instanceMatrix.needsUpdate = pt.needsUpdate = true;
  }
  let woken = 0;

  // ---- where you look from. In the moths' tree: up.
  const shot = {};
  stage.shot = () => { const u = Math.abs(stage.s - HOLLOW), e = smooth(66, 40, u), f = shape ? smooth(0, 3, shape.t) * smooth(14, 10, shape.t) : 0; shot.pitch = lerp(-.075, .115, e) + f * .06; shot.high = lerp(3.5, 2.5, e) - f * .5 - tall * .5; shot.fov = lerp(48, 60, e) + f * 9 + tall * 12; return shot; };

  return {
    tick(dt, o) { asked = o.menu ? null : stage.play?.challenge ?? null; lanterns(dt); skyline(dt); shine(dt, o); breathe(dt); roam(dt); fly(dt); stare(dt); gather(dt); flower(dt); rings.tick(dt, wave); },
    event(name, d) {
      if (name === "drive" && kindled) kindled = Math.min(F, Math.max(kindled + 1.5, 5 + 74 * clamp((stage.s - LENGTH + 520) / 310)));
      if (name === "graded") { if (!asked || !["even", "soft", "hold", "strong"].includes(asked.type)) send(d.clean ? .7 + Math.min(d.streak, 12) * .05 : .28); else if (ring > 40) send(.35); if (asked?.kind === "lanterns" || woken || asked?.kind === "flies") flash = 1; }
      if (name === "challengeStep") {
        flash = 1; send(.9 + .5 * d.got / d.n); const p = stage.pos;
        stage.sound?.play?.(...({ wake: ["bloom", .7, d.got], moths: ["moths", .8], roots: ["bloom", .6, d.got], nave: ["bloom", .6, d.got], bloom: ["bloom", .8, d.got], lotus: ["bloom", .8, d.got], caps: ["spores", .8, d.got], spores: ["spores", 1, d.got], lift: ["creak", .9], vines: ["rustle", 1], drink: ["fish", .7], dark: ["drip", 1, d.got], walk: ["drip", .8, d.got], flies: ["bloom", .4, d.got], lanterns: ["lantern", 1, d.got], bell: ["drip", 0] }[d.kind] ?? ["drip", .5]));
        if (d.kind === "wake") { wakes = d.got / d.n; stage.burst(stage.moon.pos, GOLD, 10 + d.got * 4, 1.4); }
        else if (d.kind === "moths" && first1) { first1.given = d.got / d.n; const m = markAt(1); carry(10, m.x - m.side * 3, 18, m.s, 6); }
        else if (d.kind === "bell") toll();
        else if (d.kind === "caps" || d.kind === "spores") { for (const t of standing(stage.s + 6, stage.s + 80)) if (t.kind === "cap" && t.hat > 3) for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28, r = t.hat * Math.random(); stage.drop(t.x + Math.cos(a) * r, t.h - 1, stage.z(t.s) + Math.sin(a) * r, Math.cos(a) * .8, d.kind === "spores" ? 1.5 : -.2, Math.sin(a) * .8, .07 + Math.random() * .10, t.tone < .4 ? C.pink : t.tone < .7 ? C.violet : C.cyan, 3.5, 3.5, .5); } }
        else if (d.kind === "bloom" || d.kind === "lotus") dust(34, [C.rose, C.cream, C.violet], 13);
        else if (d.kind === "roots" || d.kind === "nave") dust(26, [C.lime, C.mint, C.cream], 9, 12);
        else if (d.kind === "vines") dust(20, [C.lime, C.moss[1]], 12, 10);
        else if (d.kind === "drink") rings.add(c0(DRINKS) - 5, DRINKS, 34, 3.4, [.7, .9, 1], .7);
        else if (d.kind === "dark" || d.kind === "walk") rings.add(p.x, stage.s - 6, 46, 3.6, [.85, .9, 1], .6);
        else if (d.kind === "lanterns") carry(8, c0(LENGTH) + (Math.random() - .5) * 40, 14, LENGTH + 40, 12);
      }
      if (name === "challengeDone" || name === "challengeOver") {
        const won = name === "challengeDone";
        if (won) { send(1.6); flash = 1; }
        if (won) stage.sound?.play?.(...({ drink: ["snort", 1], flies: ["shimmer", .9], lanterns: ["farcheer", 1], wake: ["warmth", 1], lift: ["warmth", .8], bloom: ["shimmer", .8], lotus: ["shimmer", .9], nave: ["warmth", .9], roots: ["warmth", .7], moths: ["moths", 1], dark: ["warmth", .8], bell: ["warmth", .7] }[d.kind] ?? ["drip", .5]));
        if (d.kind === "wake") wakes = 1; else if (d.kind === "moths") { if (first1) first1.given = 1; if (won) carry(14, markAt(1).x, 20, markAt(1).s, 8); } else if (d.kind === "lift") lifted = won ? 1 : d.got / d.n; else if (d.kind === "vines") parted = won ? 1 : d.got / d.n; else if (d.kind === "drink") drank = 1; else if (d.kind === "walk") walked = won ? 1 : d.got / d.n; else if (d.kind === "lanterns") woken = won ? 1 : d.got / d.n;
        else if (d.kind === "flies" && won) shape = { t: 0 }; else if (d.kind === "bell" && won) toll(); else if ((d.kind === "bloom" || d.kind === "lotus") && won) dust(80, [C.rose, C.cream, C.violet], 15);
      }
      if (name === "boost") { send(2.2); flash = 1; }
      if (name === "rebase") { for (const f of flock) f.p.z += d; muzzle.z += d; }
    },
    dispose() {
      sky.dispose(); rings.dispose(); for (const m of [wings, eyes, flies, great]) stage.remove(m); if (lamps) stage.remove(lamps); stage.remove(town); stage.remove(shoreLamps); stage.remove(glass); if (big) unbuild();
      U.uReach.value.set(0, 0, 0, 1); U.uWave.value.set(0, 1, 0, 0);
    },
  };
}
