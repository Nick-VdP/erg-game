// The Water Stair: the falling water, the leap over each edge, spray and rainbows, the bells, whoever lives here, and the valley that shines far below.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, GreaterDepth, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Mesh, NormalBlending, PlaneGeometry, Vector3, Vector4 } from "../../../lib/three.module.min.js";
import { clamp, h2, lerp, seed, smooth } from "../maths.js";
import { MARK_EVERY, UNITS_PER_METRE } from "../course.js";
import { Flock } from "../flock.js";
import { mixMood, named } from "../render.js";
import stair, { LIP, TONGUE, falls, fallsIn, islesIn, leapOver, poolAt, pools, postAt, posts, sidesIn } from "../worlds/stair.js";
import * as S from "../worlds/stair-models.js";

// ---- falling water. Flat facets like everything else, with streaks of light that run down them.
const NOISE = `float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }`;
const fallVS = (R, mirror) => `in vec3 position; in vec4 flow; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND} out vec3 vP; out vec2 vU; out float vE; flat out vec2 vK;
void main(){ vE=flow.w; vec3 p=(modelMatrix*vec4(position,1.)).xyz; float k=floor(flow.z); if(k==0.||k==3.) p.x+=.07*sin(flow.y*1.3-uTime*7.+flow.x*2.); vP=p; vU=flow.xy; vK=vec2(flow.z,flow.w); vec3 q=p; ${mirror ? "q.y=2.*uPlane-q.y;" : ""} q.y+=bend(q.xz); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
const fallFS = (R, mirror) => R.COMMON + `in vec3 vP; in vec2 vU; in float vE; flat in vec2 vK; out vec4 o; uniform float uPlane,uOpen; uniform vec3 uWater[3]; ${NOISE}
void main(){ ${mirror ? "if(vP.y<uPlane-.02) discard;" : ""} float kind=floor(vK.x), r=fract(vK.x), t=uTime; vec2 u=vU; vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(n,uCam-vP)<0.) n=-n; float w=0., through=0., cut=2.;
  if(kind==1.){ float far=length(vP-uCam); if(far>200.) discard; float near=smoothstep(-34.,-1.,u.y), a=ns(vec2(u.x*5.5+7.,u.y*.15-t*1.05)), th=mix(.92,.69,near)+.10*smoothstep(60.,200.,far); cut=a-th; w=.25+.75*smoothstep(th,th+.10,a); }
  else if(kind==2.){ if(vK.y<uOpen) discard; float a=ns(vec2(u.x*1.1+3.,u.y*.65-t*1.1))*.55+ns(vec2(u.x*2.9,u.y*1.7-t*1.7))*.45, th=.30+u.y*.040+.08*r+.55*max(0.,vE-1.); cut=a-th; w=.45+.55*smoothstep(th,th+.10,a); }
  else { float a=ns(vec2(u.x*1.7,u.y*.20-t*1.5)), b=ns(vec2(u.x*4.9+9.,u.y*.42-t*2.6)); w=a*.6+b*.4; if(kind==3.){ if(vK.y+.10*(b-.5)<uOpen) discard; cut=w-.40; through=1.; } w=smoothstep(.30,.60,w+.10*(r-.5)-.22*smoothstep(1.5,.0,u.y)+min(u.y,14.)*.02); w=floor(w*3.+.5)/3.; }
  vec3 L=light(vP,n,1.), deep=mix(uWater[1],uWater[0],.45)*(.8+.4*r)*(L*.40+.09)+sky(vec3(0.,.35,-.9))*.08, lit=vec3(.84,.95,1.)*(L*.24+.15*min(uSunCol,vec3(2.1))+uSky[2]*.22+.05)*(.90+.2*r);
  lit+=through*uSunCol*vec3(.16,.19,.20); o=vec4(haze(mix(deep,lit,w),vP,0.),cut>=1.?1.:clamp(cut/max(fwidth(cut),.0001)+.5,0.,1.)); if(o.a<.05) discard; }`;      // the edges of streaks and foam are as smooth as those of triangles: how much of a point they cover decides how many of its four samples they get

/** Soft white puffs that stand between you and the light: spray and mist. Each frame: clear(), add(), done(). */
class Mist {
  constructor(R, count) {
    const g = new PlaneGeometry(2, 2); g.deleteAttribute("normal"); g.deleteAttribute("uv"); this.max = count; this.n = 0;
    this.place = new InstancedBufferAttribute(new Float32Array(count * 4), 4); this.look = new InstancedBufferAttribute(new Float32Array(count * 2), 2); for (const a of [this.place, this.look]) a.setUsage(DynamicDrawUsage);
    g.setAttribute("place", this.place); g.setAttribute("look", this.look);
    this.mesh = new InstancedMesh(g, R.raw(`in vec3 position; in vec4 place; in vec2 look; uniform mat4 viewMatrix,projectionMatrix; ${R.BEND} out vec2 vU; out vec2 vL; out vec3 vP; void main(){ vec3 p=place.xyz; vP=p; p.y+=bend(p.xz); vU=position.xy; vL=look; vec4 v=viewMatrix*vec4(p,1.); float c=cos(look.y),s=sin(look.y); v.xy+=vec2(position.x*c-position.y*s,position.x*s+position.y*c)*place.w; v.z+=min(place.w*.5,2.); gl_Position=projectionMatrix*v; }`,
      R.COMMON + `in vec2 vU; in vec2 vL; in vec3 vP; out vec4 o; ${NOISE} void main(){ float r=length(vU); if(r>1.) discard; float a=pow(1.-r,1.35)*(.55+.75*ns(vU*2.6+vL.y*9.)); vec3 c=vec3(.90,.97,1.)*(uSunCol*.26+uSky[1]*.42+uSky[2]*.20); float near=smoothstep(1.,7.,length(vP-uCam)); o=vec4(haze(c,vP,.4),clamp(a*vL.x*near,0.,1.)); }`, { blending: NormalBlending, transparent: true, depthWrite: false }), count);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -1; R.fx.add(this.mesh);
  }
  clear() { this.n = 0; }
  add(x, y, z, size, strength, turn) { if (this.n >= this.max || strength < .01) return; this.place.setXYZW(this.n, x, y, z, size); this.look.setXY(this.n++, strength, turn); }
  done() { this.mesh.count = this.n; this.place.needsUpdate = this.look.needsUpdate = true; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Drops in the air, thousands of them in one go: each flies its own arc from one of a few wells, over and over. Each frame: clear(), well(), done(). */
class Spray {
  constructor(R, wells = 20, each = 84) {
    const g = new InstancedBufferGeometry(), v = [[0, 1.5, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0]], f = [0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1], n = wells * each, a = new Float32Array(n * 4), b = new Float32Array(n * 3);
    g.setAttribute("position", new BufferAttribute(new Float32Array(f.flatMap(i => v[i])), 3)); for (let i = 0; i < n; i++) { a.set([h2(i, 1), h2(i, 2), h2(i, 3), i % wells], i * 4); b.set([h2(i, 4), h2(i, 5), h2(i, 6)], i * 3); }
    g.setAttribute("chance", new InstancedBufferAttribute(a, 4)); g.setAttribute("other", new InstancedBufferAttribute(b, 3)); g.instanceCount = n;
    this.wells = wells; this.n = 0; const vec = () => Array.from({ length: wells }, () => new Vector4()); R.U.uWell = { value: vec() }; R.U.uShape = { value: vec() };
    this.mesh = new Mesh(g, R.raw(`in vec3 position; in vec4 chance; in vec3 other; uniform vec4 uWell[${wells}],uShape[${wells}]; uniform mat4 viewMatrix,projectionMatrix; ${R.BEND} out vec3 vP; flat out float vR;
      void main(){ int e=int(chance.w+.5); vec4 J=uWell[e],K=uShape[e]; if(J.w<.05){ gl_Position=vec4(2.,2.,2.,1.); return; } float h=J.w*(.5+.5*sqrt(other.z)), G=12., v=sqrt(2.*G*h), T=2.*v/G, ph=fract(uTime/T+chance.x), t=ph*T, a=chance.z*6.283;
        vec3 c=J.xyz+vec3((other.x-.5)*K.x+cos(a)*K.z*chance.y*t, v*t-.5*G*t*t, (other.y-.5)*K.y+sin(a)*K.z*chance.y*t); float s=K.w*(.45+.9*other.z*chance.y+.2)*(1.-ph*ph*.55); s*=smoothstep(3.,15.,length(c-uCam)); vec3 p=c+position*s*vec3(1.,1.+abs(v-G*t)*.11,1.); vP=p; vR=other.x; p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      R.COMMON + `in vec3 vP; flat in float vR; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); vec3 c=vec3(.86,.97,1.)*(uSunCol*(.24+.22*max(dot(n,uSun),0.))+uSky[1]*.40+uSky[2]*.25*(.5+.5*n.y))*(.85+.3*vR); o=vec4(haze(c,vP,0.),1.); }`));
    this.mesh.frustumCulled = false; this.mesh.userData.noShadow = this.mesh.userData.noMirror = true; R.world.add(this.mesh); this.U = R.U;
  }
  clear() { this.n = 0; }
  /** wide, deep: the size of the well; out: how far the drops fly to the side; size of a drop */
  well(x, y, z, high, wide, deep, out, size) { if (this.n >= this.wells || high < .05) return; this.U.uWell.value[this.n].set(x, y, z, high); this.U.uShape.value[this.n++].set(wide, deep, out, size); }
  done() { for (let i = this.n; i < this.wells; i++) this.U.uWell.value[i].w = 0; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

export default function (stage) {
  const { R, halos, moon } = stage, every = MARK_EVERY * UNITS_PER_METRE, NIGHT = named({ sky: [[.035, .055, .12], [.022, .036, .09], [.012, .022, .06], [.006, .010, .035]], sun: [.42, .66, -.40], sunCol: [.05, .08, .15], glow: [0, 0, 0], amb: .8, haze: 1.5, lamp: 3.2, stars: .25 });
  Object.assign(R.U, { uEcho: { value: 0 }, uOpen: { value: 0 }, uNight: { value: 0 }, uBow: { value: 0 } });
  const falling = R.raw(fallVS(R, 0), fallFS(R, 0), { alphaToCoverage: true }), fallingM = R.raw(fallVS(R, 1), fallFS(R, 1), { alphaToCoverage: true }); R.addMirror(falling, fallingM);
  const waterMesh = (build, mirror = false) => { const W = new S.Water(); build(W); const p = W.pack(), g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(p.position, 3)); g.setAttribute("flow", new BufferAttribute(p.flow, 4)); const m = new Mesh(g, falling); m.frustumCulled = false; m.userData.noShadow = true; m.userData.noMirror = !mirror; R.world.add(m); return m; };
  const mist = new Mist(R, 190), spray = new Spray(R), t01 = (rate, i, k = 0) => (stage.time * rate * (.8 + .4 * h2(i, k + 3)) + h2(i, k)) % 1;
  let loud = 0; const roar = (d, k) => { loud = Math.max(loud, k * Math.exp(-(((d > 0 ? d / 55 : d / 38)) ** 2))); };      // the falls, heard before they are seen
  let humming = 0, now = 0, valleySide = poolAt(stage.s).open || -1;      // seconds since the last tick; the side on which the land lies open

  // ---- far below: the valley, and a string of pools in it that shine. They go dark one by one when the night comes up.
  const far = R.raw(`in vec3 position; in vec3 nrm; in vec4 col,mat; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vP; flat out vec3 vN,vC,vM; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*nrm; vC=col.rgb*col.rgb; vM=vec3(mat.x*8.,mat.y,mat.z); gl_Position=projectionMatrix*viewMatrix*p; }`,
    R.COMMON + `in vec3 vP; flat in vec3 vN,vC,vM; out vec4 o; uniform float uNight,uEcho; ${NOISE} void main(){ vec3 v=vP-uCam; float d=length(v); v/=d; vec3 n=normalize(vN); if(dot(n,v)>0.) n=-n; vec3 c=vC*(uSunCol*max(dot(n,uSun),0.)+(uSky[2]*.55+uSky[1]*.30)*uAmb*(.6+.4*n.y)); float lost=smoothstep(2500.,300.,d)<uNight*1.05?0.:1.;
      if(vM.y>.5){ vec2 q=vec2(vP.x/(d*.012),vP.z/(d*.03)); vec2 i=floor(q), g=fract(q)-.5; float tw=hs(i+floor(uTime*1.1+hs(i)*9.)); c=mix(c*1.2,sky(vec3(v.x,-v.y*1.6+.10,v.z)),.36)+(uSunCol*.34)*step(.90,tw)*step(abs(g.x)*2.+abs(g.y)*2.,.62); float e=(d-uEcho)/(70.+uEcho*.12); c=mix(c,vec3(2.6,1.25,.22)*(.6+.4*uAmb),exp(-e*e)*step(1.,uEcho)*.92); c=mix(vC*.012,c,lost); } c+=vC*vM.x*lost*(uSunCol*.35);
      float f=(1.-exp(-pow(d*.00052*(.55+.45*uHaze),1.25)))*(1.-.55*vM.y); o=vec4(mix(c,sky(normalize(vec3(v.x,.02,v.z)))*vec3(.92,.96,1.04),f),1.); }`);
  seed(21); const valley = ["land", "pools", "sky"].map(k => stage.mesh(B => S.valley(B, k), { mat: k === "sky" ? R.mat.far : far, shadow: false, mirror: k === "sky" }));

  // ---- the falls
  stage.along((s0, s1) => fallsIn(s0, s1).map(f => ({ ...f, id: f.i })), {
    ahead: 480, behind: 90, make: f => waterMesh(W => S.mainFall(W, stair, f, TONGUE)),
    tick(m, f, d) {
      m.position.set(0, f.top, stage.z(f.s)); roar(d + 6, f.great ? 1 : .8); if (d > 260 || f.end) return;
      const n = d > 120 ? 5 : 10, y = f.top - f.drop;      // mist rises from the foot
      for (let i = 0; i < n; i++) { const t = t01(.11, i, f.i), side = i % 2 ? 1 : -1, u = lerp(TONGUE + 1, f.half + 2, h2(i, f.i + 9)); mist.add(f.x + side * (u + t * 2), y + .4 + t * (f.drop + 2), stage.z(f.s + 1.5 + t * 7 + 3 * h2(i, 3)), lerp(1.6, 4.4, t) * (n < 6 ? 1.6 : 1), .46 * Math.sin(Math.PI * Math.min(1, t * 1.15 + .08)) * smooth(260, 170, d), i * 1.7 + stage.time * .05); }
      if (d < 110 && d > -70) for (const side of [-1, 1]) spray.well(f.x + side * (TONGUE + f.half) / 2, y, stage.z(f.s + 2.6), 1.9, f.half - TONGUE, 1.6, 1.3, .085);
    },
  });
  stage.along((s0, s1) => sidesIn(s0, s1), {
    ahead: 480, behind: 40, make: o => waterMesh(W => S.sideFall(W, stair, o, { T: 13, G: 9.4, C: 16 }[o.kind]), true),
    tick(m, o, d) { m.position.z = stage.z(o.s); m.userData.noMirror = d > 120; roar(d, .45); if (d < 170) { const x = stair.centre(o.s) + o.side * (stair.halfWidth(o.s) - .8), y = stair.waterY(o.s); for (let i = 0; i < 3; i++) { const t = t01(.16, i, o.id); mist.add(x - o.side * t * 1.6, y + .3 + t * 2.4, m.position.z + (h2(i, o.id) - .5) * 3, lerp(.9, 2.4, t), .42 * Math.sin(Math.PI * t) * smooth(170, 120, d), i + stage.time * .1); } if (d < 60 && d > -20) spray.well(x, y, m.position.z, 1.1, 1, o.wide, 1.1, .07); } },
  });

  // ---- the caves behind the falls
  const top = p => p.top + 8.75; let parted = null, open = 0;
  stage.along((s0, s1) => pools.filter(p => p.cave && p.cave.s0 >= s0 - 120 && p.cave.s0 < s1).map(p => ({ ...p, id: p.i, s: p.cave.s0 })), {
    ahead: 480, behind: 190, make: p => { const m = waterMesh(W => S.curtain(W, stair, p, 8.75)); return m; },
    tick(m, p, d) {
      m.position.set(0, p.top, stage.z(p.s)); if (d > 160 || stage.s > p.cave.s1 + 30) return; roar(Math.max(0, d), .9);
      for (let i = 0; i < 9; i++) { const s = lerp(p.cave.s0 + 6, p.cave.s1 - 6, (i + .5) / 9), a = (s - stage.s); if (a > 70 || a < -8) continue; const t = t01(.2, i, p.i); mist.add(stair.centre(s) + p.open * (stair.halfWidth(s) * .9 - t * 1.6), p.top + .4 + t * 1.8, stage.z(s), 1 + t * 1.6, .34 * Math.sin(Math.PI * t) * (1 - open), i + stage.time * .1); }
      const mid = clamp(stage.s + 12, p.cave.s0 + 8, p.cave.s1 - 8); if (Math.abs(stage.s - mid) < 40) spray.well(stair.centre(mid) + p.open * stair.halfWidth(mid) * .88, p.top, stage.z(mid), 1.2 * (1 - open * .8), 1.4, 26, 1.2, .07);
    },
  });

  // ---- rainbows stand in the spray, and you row through them
  const bowGeo = new BufferGeometry(), bowShape = S.bow(); bowGeo.setAttribute("position", new BufferAttribute(bowShape.position, 3)); bowGeo.setAttribute("at", new BufferAttribute(bowShape.at, 2));
  const rainbow = new Mesh(bowGeo, R.raw(`in vec3 position; in vec2 at; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND} out vec2 vA; void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vA=at; p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `precision highp float; in vec2 vA; out vec4 o; uniform float uBow,uTime; ${NOISE} vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); } void main(){ float u=vA.x, band=floor(u*7.)/7.; vec3 c=hue(mix(.78,.0,band)); float a=smoothstep(0.,.10,u)*smoothstep(1.,.90,u)*(.62+.38*ns(vec2(vA.y*9.+uTime*.12,3.)))*smoothstep(.0,.10,vA.y)*smoothstep(1.,.90,vA.y); o=vec4(c*a*uBow,1.); }`, { blending: AdditiveBlending, transparent: true, depthWrite: false }));
  rainbow.frustumCulled = false; rainbow.renderOrder = 2; R.fx.add(rainbow);
  function bow(f) {
    const g = f && !f.end && (f.great || h2(f.i, 61) < .55) ? f : null, d = g ? g.s + g.run + 6 - stage.s : -99, k = d > 0 ? smooth(150, 70, d) * smooth(3, 22, d) : 0;
    R.U.uBow.value = .34 * k * clamp(stage.mood.sunCol[1] - .9) * (1 - R.U.uNight.value); rainbow.visible = R.U.uBow.value > .004;
    if (rainbow.visible) { rainbow.position.set(g.x + (h2(g.i, 62) - .5) * 6, g.top - g.drop - 1, stage.z(g.s + g.run + 6)); rainbow.scale.setScalar(lerp(14, 19, h2(g.i, 63))); }
  }

  // ---- over the edge. With the strong pulls it asked for, the boat leaps clear of the fall; without them it slides down the tongue; and a pull right on the lip gives a small hop.
  const crown = waterMesh(W => S.crown(W)); crown.visible = false;
  let leap = null, before = stage.s, landed = 9, hit = 0, carry = 0, asked = null, swing = 0, swingSide = 1, belled = 0, dive = 0, next = null;
  const fountain = [0, 0, 0, 0, 0], at = { s: 0, x: 0, y: 0 };
  function edge(dt) {
    const s = stage.s, f = next = fallsIn(s - 60, s + 170).find(f => s < f.s + f.run + 44) || null;
    for (const e of fallsIn(before + 1.8, s + 1.8)) if (!e.end && s - before < 6) {
      const small = poolAt(e.s - 1).small, power = asked?.fall === e.i ? asked.got / asked.n : small ? carry * .85 : 0;
      leap = { f: e, power: Math.max(power, stage.pulling ? .16 : 0), high: 1 };
      if (asked && stage.play?.challenge === asked) asked.left = 0;       // too late now: the edge is here
      if (leap.power > .5) { swingSide = poolAt(e.s + 1).open || (e.i % 2 ? 1 : -1); belled = e.bell ? 1 : 0; moon.pull(); stage.sound?.play?.("leap", leap.power); }
    }
    before = s; landed += dt;
    let lift = 0, slope = null;
    if (leap) {
      const over = leapOver(leap.f, leap.power, s), { q } = over;
      leap.high += ((stage.speed > 1.5 ? 1 : 0) - leap.high) * Math.min(1, dt * 1.2);          // whoever stops rowing in the air comes down softly
      lift = over.lift * leap.high; slope = lift > .05 ? clamp(over.slope * .62, -.62, .5) : null;
      if (q >= over.far || (q > 4 && lift < .02)) { carry = leap.power; if (leap.power > .12) land(leap.power); leap = null; lift = 0; slope = null; }
    }
    if (landed < 2.5 && hit > .1) { const k = Math.exp(-landed * 2.2) * hit; lift += -.42 * k * Math.cos(landed * 6.2); slope = .30 * k * Math.cos(landed * 5 + 2.6); }
    stage.liftBy = lift; stage.slopeBy = slope;
    dive = f ? smooth(f.bell && !f.end ? 66 : f.great || f.end ? 115 : 80, 18, f.s - s) * (f.end ? 1 : smooth(f.run + (f.great ? 34 : 16), f.run + 2, s - f.s)) : 0;
    // the camera turns round for a leap, but not before it is through the gate itself
    const clear = !f?.bell || !stage.eye || stage.eye.z < stage.z(f.s) - 4, turn = !stage.calm && clear && ((leap && leap.power > .5) || (landed < (belled ? 4.2 : 3.2) && hit > .5)) ? 1 : 0;
    swing += (turn - swing) * Math.min(1, dt * (turn ? 2.2 : 1.1));
  }
  function land(power) {
    landed = 0; hit = power; const { pos } = stage, n = Math.round(24 + 120 * power);
    for (let i = 0; i < n; i++) { const k = Math.random() * 6.283, v = (1.5 + 6.5 * Math.random()) * (.5 + .6 * power); stage.drop(pos.x + Math.cos(k) * 1.4, pos.y + .1, pos.z + Math.sin(k) * 3.4, Math.cos(k) * v, (3 + Math.random() * 8.5) * (.45 + .6 * power), Math.sin(k) * v, .05 + Math.random() * .16, [.92, 1, 1], 2.4, .1); }
    if (power > .5) stage.burst(pos, [1, .8, .4], 40, 5);
    at.s = stage.s; at.x = pos.x; at.y = stair.waterY(stage.s); stage.sound?.play?.("splash", .4 + .6 * power); if (power > .5 && leap?.f.i && h2(leap.f.i, 71) < .5) stage.sound?.play?.("goats", .9);
  }
  function sprays(f) {
    // the ring of water that stands up round the boat when it lands
    const k = landed / 1.1; crown.visible = k < 1 && hit > .3;
    if (crown.visible) { const up = Math.sin(Math.PI * Math.min(1, k * 1.05 + .08)), r = lerp(2.4, 9, Math.sqrt(k)) * lerp(.6, 1.1, hit); crown.position.set(at.x, at.y - .1, stage.z(at.s)); crown.scale.set(r, 1.7 * up * hit, r * 1.3); }
    if (landed < 2.6 && hit > .3) { const t = landed / 2.6; for (let i = 0; i < 14; i++) { const c = i / 14 * 6.283; mist.add(at.x + Math.cos(c) * (2.5 + t * 7), at.y + .5 + t * 2.6 * h2(i, 4), stage.z(at.s + Math.sin(c) * (3.4 + t * 7)), 1.2 + t * 2.8, .46 * hit * (1 - t) * Math.min(1, t * 9), i); } if (landed < 1.6) for (const side of [-1, 1]) spray.well(at.x + side * 2.2, at.y, stage.z(at.s), 4.6 * hit * (1 - landed / 1.7), 1.6, 7, 3.4, .13); }
    // every strong pull before the edge sends up a pair of fountains there
    for (let i = 0; i < 5; i++) {
      const on = asked && f && asked.fall === f.i && !f.end, want = on && i < asked.got ? 1 : 0; fountain[i] += (want - fountain[i]) * Math.min(1, now * (want ? 2.6 : .7)); if (fountain[i] < .03 || !f || f.end) continue;
      const s = f.s - 5 - (asked ? asked.n - 1 - i : 0) * 8, u = Math.min(stair.halfWidth(s) - 1.5, 9.5), h = fountain[i] * (7.6 + 1.2 * Math.sin(stage.time * 3 + i * 2)), x = stair.centre(s), z = stage.z(s);
      for (const side of [-1, 1]) { spray.well(x + side * u, f.top, z, h, .5, .5, 1.25, .15); mist.add(x + side * u, f.top + h * .82, z, 1.7, .30 * fountain[i], i + stage.time * .3); mist.add(x + side * u, f.top + .4, z, 1.5, .4 * fountain[i], i - stage.time * .3); }
    }
    // the torrent: while the boost lasts, water stands up on both sides of the boat
    if (stage.boost > .05) for (const side of [-1, 1]) for (const back of [-6, 6]) { const s = stage.s + back, y = stair.waterY(s); if (stage.pos.y - y < 2) spray.well(stair.path(s) + side * 5.2, y, stage.z(s), 3.4 * stage.boost, .7, 5, .9, .10); }
  }

  // ---- the bells: a gate on every thousandth metre. From far off they are drawn nearer and smaller, so you see them grow for a kilometre.
  // Every strong pull before an edge makes the bell swing wider, and pool after pool in the valley answers with a flash.
  const echoes = dt => { const e = R.U.uEcho; if (e.value > 0) { e.value += dt * (190 + e.value * .45); if (e.value > 2700) e.value = 0; } };
  stage.along((s0, s1) => falls.filter(f => f.bell && f.s >= s0 && f.s < s1).map(f => ({ ...f, id: f.bell })), {
    ahead: 2100, behind: 120,
    make(f) { seed(300 + f.bell); let hang = 0; const g = stage.mesh(B => { hang = S.gate(B, f.bell, f.half + 1.0); }), b = stage.mesh(S.bell), k = g.geometry.attributes.mat.array; for (let i = 2; i < k.length; i += 4) k[i] = Math.max(k[i], 62); return { g, b, hang, swing: 0, t: 9 }; },
    drop: q => { stage.remove(q.g); stage.remove(q.b); },
    tick(q, f, d, dt) {
      const D = Math.max(d, 1), near = D < 330 ? D : 330 + 170 * (1 - Math.exp(-(D - 330) / 800)), size = D < 330 ? 1 : Math.pow(near / D, .42), k = D < 330 ? 1 : smooth(520, 330, D), s = stage.s + (d < 1 ? d : near);
      const x = lerp(stair.centre(s) + 3, f.x, k), y = lerp(stair.waterY(stage.s) - 18 - R.U.uRise.value * (Math.hypot(near - 28, 60) - 60), f.top, k), z = stage.z(s);
      if (d < 3 && q.t > 8 && d > -6) { q.swing = 1; q.t = 0; stage.sound?.play?.("gatebell", 1, f.bell); stage.sound?.play?.("birds", .7); for (let i = 0; i < 9; i++) birds.push({ t: 0, x: f.x + (h2(i, f.i) - .5) * 9, y: f.top + 30 + i % 3, s: f.s, a: h2(i, f.i + 1) * 6.283, v: 4 + 4 * h2(i, 7) }); }
      q.t += dt; q.swing *= Math.exp(-dt * .28); if (asked?.fall === f.i && d > 0) q.swing = Math.max(q.swing, .75 * asked.got / asked.n); const a = q.swing * .62 * Math.sin(stage.time * 3.1);
      q.g.position.set(x, y, z); q.g.scale.setScalar(size); q.b.position.set(x, y + q.hang * size, z); q.b.scale.setScalar(size); q.b.rotation.x = a; q.g.userData.noShadow = q.b.userData.noShadow = D > 200;
      halos.add(x, y + (q.hang - 3) * size, z, 6 * size, [1, .72, .32], .16 + .25 * q.swing);
      for (let i = 0; i < 3; i++) { const u = q.t / 2.4 - i * .32; if (u > 0 && u < 1 && q.swing > .1) halos.add(x, y + q.hang - 3, z, 6 + u * 34, [1, .78, .4], .22 * (1 - u) * q.swing); }
    },
  });

  // ---- who lives here
  seed(41); const goats = [0, 1, 2].map(c => new Flock(stage, B => S.goat(B, c), 8, true)), fish = new Flock(stage, S.salmon, 24), swifts = new Flock(stage, S.swift, 26), egrets = new Flock(stage, S.egret, 20), flies = new Flock(stage, S.butterfly, 40), buds = new Flock(stage, B => S.lotus(B, 0), 30), blooms = new Flock(stage, B => S.lotus(B, 1), 30), flocks = [...goats, fish, swifts, egrets, flies, buds, blooms];
  const birds = [];
  // goats: on the ledges beside the falls, watching. They jump when you land.
  stage.along((s0, s1) => fallsIn(s0, s1).filter(f => !f.end && f.i && h2(f.i, 71) < .5).map(f => ({ ...f, id: f.i })), {
    ahead: 170, behind: 20, make: f => { const p = pools[f.i], side = p.open ? -p.open : f.i % 2 ? 1 : -1, n = 2 + Math.floor(h2(f.i, 72) * 3); return Array.from({ length: n }, (_, i) => { const s = f.s - 4 - 7 * h2(f.i, i + 73), d = 3.2 + 2.2 * i, c = stair.centre(s), x = c + side * (stair.halfWidth(s) + d); return { x, s, y: stair.land(x, s) + .02, turn: -side * (1.1 + .9 * h2(f.i, i + 74)), size: i === n - 1 && n > 2 ? .75 : 1.25, c: Math.floor(h2(f.i, i + 75) * 3) }; }); },
    tick(q, _, far) { const come = smooth(168, 142, far); for (const [i, g] of q.entries()) { const hop = landed < 1.4 && hit > .5 ? Math.max(0, Math.sin((landed - i * .13) * 5.2)) * smooth(1.3, .8, landed) : 0; goats[g.c].add(g.x, g.y + hop * 1.1, stage.z(g.s), g.turn + Math.sin(stage.time * .3 + i * 2) * .15, g.size * come, { pitch: Math.max(0, Math.sin(stage.time * .7 + i * 2.4)) * -.10 + hop * .3 }); } },
  });
  // salmon: the only ones that go up. Between the third bell and the gardens they are as long as the boat, and jump at every fall. Not beside the viewer, where one would fill the picture
  stage.along((s0, s1) => fallsIn(s0, s1).filter(f => !f.end && (f.bell === 3 || (f.s > 6000 && f.s < 6600) || h2(f.i, 76) < .34)).map(f => ({ ...f, id: f.i })), {
    ahead: 330, behind: 60, make: f => f,
    tick(f, _, d) {
      const big = f.s >= 5900 && f.s < 6600; if (d < (big ? 5 : -5) || d > (big ? 300 : 150)) return; const size = big ? 6.4 * smooth(5, 16, d) * smooth(300, 250, d) : 2.3, high = big ? 9.5 : 5.2, far = big ? 1.9 : 1;
      for (let i = 0; i < (big ? 6 : 8); i++) { const t = t01(big ? .25 : .36, i, f.i + 80) * 1.5; if (t > 1) continue; const side = i % 2 ? 1 : -1, u = lerp(TONGUE + (big ? 2.4 : 1.6), f.half - .8, h2(i, f.i + 81)), q = lerp(5.5, -4.2, t) * far, y = lerp(-f.drop, 0, t) + Math.sin(Math.PI * t) * high - .3 * far, up = (f.drop + high * Math.PI * Math.cos(Math.PI * t)) / (9.7 * far); fish.add(f.x + side * u, f.top + y, stage.z(f.s + q), Math.PI, size, { pitch: Math.atan(up), roll: Math.sin(stage.time * (big ? 5 : 9) + i) * .35 }); if (t > .92 || t < .06) mist.add(f.x + side * u, f.top + (t > .5 ? .2 : -f.drop + .2), stage.z(f.s + q), .8 * far, .5, i); }
    },
  });
  function wings(dt) {
    const t = stage.time, { pos } = stage, kind = poolAt(stage.s + 30).kind, want = kind === "C" || (next?.bell && next.s - stage.s < 160) ? 1 : 0; high += (want - high) * Math.min(1, dt * .5);
    if (high > .02) for (let i = 0; i < 22; i++) { const a = t * (.5 + .3 * h2(i, 1)) * (i % 2 ? 1 : -1) + i, r = 9 + 15 * h2(i, 2), s = stage.s + 46 + Math.sin(a) * r * 1.6, v = i % 2 ? 1 : -1; swifts.add(stair.centre(s) + Math.cos(a) * r * .7, pos.y + 9 + 12 * h2(i, 3) + 2.5 * Math.sin(t * .8 + i) + (1 - high) * 40, stage.z(s), -a * 1 + (v > 0 ? 0 : Math.PI) + Math.PI / 2, .9, { roll: .5 * v, flap: Math.sin(t * 9 + i * 3) > .2 ? 1 : .72 }); }
    // white birds that rise from a bell, or from the shallows as you come
    for (const b of birds) { b.t += dt; const r = 3 + b.t * b.v, k = smooth(9, 6, b.t); egrets.add(b.x + Math.cos(b.a) * r, b.y + b.t * 2.1 - .9 * b.t * (b.low ? 0 : 1) + Math.sin(b.t * 9 + b.a) * .15, stage.z(b.s + 4 + Math.abs(Math.sin(b.a)) * r + b.t * 7), -b.a * .3 * Math.sign(Math.cos(b.a)), 1.15 * k, { flap: .55 + .45 * Math.abs(Math.sin(b.t * 6 + b.a * 3)), roll: .25 * Math.sin(b.t * 2 + b.a) }); }
    for (let i = birds.length - 1; i >= 0; i--) if (birds[i].t > 9) birds.splice(i, 1);
  }
  let high = 0;
  // herons in the shallows of the wide pools: they get up when you are near
  stage.along((s0, s1) => islesIn(s0, s1).filter(o => o.id % 2 === 0), { ahead: 220, behind: 10, make: () => ({ gone: false }), tick(q, o, d) { if (q.gone || d > 210) return; if (d < 46) { q.gone = true; stage.sound?.play?.("birds", .45); for (let i = 0; i < 5; i++) birds.push({ t: -.12 * i, low: true, x: o.x - o.side * o.r * .7, y: stair.waterY(o.s) + .8, s: o.s + i - 2, a: o.side > 0 ? .4 + i * .15 : Math.PI - .4 - i * .15, v: 3 + i * .7 }); return; } for (let i = 0; i < 5; i++) egrets.add(o.x - o.side * o.r * (.72 + .06 * (i % 2)), stair.waterY(o.s) + .9, stage.z(o.s + (i - 2) * 1.7), o.side * (1.2 + .5 * i), .9 * smooth(210, 184, d), { flap: .12, pitch: .9 }); } });

  // ---- the lotus pools: flowers that open for whoever goes slowly
  let blossom = null, blown = 0;
  function lotus(dt) {
    const p = pools.find(p => p.mark === "%" && stage.s > p.s0 - 190 && stage.s < p.s1 + 20); if (!p) return;
    const done = blossom && blossom.pool === p.i ? blossom.got / blossom.n : stage.s > p.s0 + 200 ? blown : 0; blown += (done - blown) * Math.min(1, dt * 1.1);
    for (let i = 0; i < 28; i++) {
      const s = p.s0 + 46 + i * 7.1, side = i % 2 ? 1 : -1, x = stair.centre(s) + side * (stair.halfWidth(s) - 1.9 - 1.1 * h2(i, 5)), o = smooth(0, 1, clamp(blown * 6.2 - h2(i, 6) * 2.4 - .3)), size = 1.25 + .5 * h2(i, 7), y = p.top + .08 + Math.sin(stage.time * 1.1 + i) * .03, z = stage.z(s); if (s < stage.s - 25 || s > stage.s + 190 || s > p.s1 - 8) continue;
      if (o < .97) buds.add(x, y, z, i, size * (1 - o * .6)); if (o > .03) { blooms.add(x, y, z, i + stage.time * .05, size * o * (1 + .25 * Math.sin(Math.PI * o))); halos.add(x, y + .6, z, 2.2 * size * o, [1, .74, .62], .20 * o); }
      if (o > .3 && i < 26) { const a = stage.time * (1.1 + h2(i, 8)) + i; flies.add(x + Math.cos(a) * 1.6, y + 1.2 + .7 * Math.sin(a * 1.7) + o, z + Math.sin(a) * 1.6, -a, .9, { flap: .3 + .7 * Math.abs(Math.sin(stage.time * 11 + i)), c: [[1, .78, .25], [1, .95, .85], [.55, .72, 1]][i % 3], glow: 1 }); }
    }
  }

  // ---- the waterwheels: they stand still until she comes
  stage.along((s0, s1) => fallsIn(s0, s1).filter(f => pools[f.i].kind === "K" && pools[f.i + 1].kind === "K" && f.i % 2 === 0).map(f => ({ ...f, id: f.i })), {
    ahead: 470, make: f => { seed(90 + f.i); const m = stage.mesh(B => S.wheel(B, 4.4)); m.userData.v = 0; return m; },
    tick(m, f, d, dt) { const side = pools[f.i].open || 1; if (d < 60 && !m.userData.woke) { m.userData.woke = true; if (d > 20) stage.sound?.play?.("creak", .7); } m.userData.v += ((d < 60 ? 1 : 0) - m.userData.v) * Math.min(1, dt * .5); m.rotation.x -= m.userData.v * dt * 1.1; m.position.set(f.x + side * (f.half + 1.6), f.top - 1.6, stage.z(f.s + 3.4)); if (d < 70 && d > -20) spray.well(m.position.x, f.top - f.drop + .4, m.position.z, 2.4 * m.userData.v, 1.6, 3, 1, .09); },
  });

  // ---- the posts where boats were hauled up. She lingers there, and the old grooves catch her light.
  let linger = 0, there = null;
  function rope(dt) {
    const p = posts(stage.s - 40, stage.s + 60)[0], q = p ? postAt(p.s) : null, d = p ? p.s - stage.s : 99, want = p && d < 16 && d > -13 && stage.speed > .4 ? 1 : 0; linger += (want - linger) * Math.min(1, dt * 1.4);
    if (p) { there = there || { v: new Vector3() }; there.v.set(q.x - q.side * 1.6, stair.waterY(p.s) + 3.2, stage.z(p.s)); if (d < 34) for (let i = 0; i < 6; i++) halos.add(q.x, stair.waterY(p.s) + 1.5 + i * .42, stage.z(p.s), 1.1, [1, .82, .5], .34 * smooth(34, 12, Math.abs(d)) * (.6 + .4 * Math.sin(stage.time * 2 - i * .8))); } else there = null;
  }

  // ---- the pool as still as glass: she looks down, and sees what she will be. The image lies under the surface, so it is drawn only where the water is in front of it.
  const image = new Mesh(moon.mesh.geometry, R.raw(`in vec3 position; in vec3 nrm; in vec4 col; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND} flat out vec3 vN; flat out float vC; out vec3 vP; void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; p.x+=.05*sin(p.z*5.+uTime*1.3)+.03*sin(p.z*11.-uTime*2.1); vP=p; vN=normalize(mat3(modelMatrix)*nrm); vC=col.r*1.275; p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `precision highp float; flat in vec3 vN; flat in float vC; in vec3 vP; out vec4 o; uniform vec3 uCam,uMoonCol; uniform float uSees; void main(){ float f=max(dot(normalize(vN),normalize(uCam-vP)),0.); o=vec4(uMoonCol*vec3(1.,.74,.40)*vC*uSees*smoothstep(.02,.35,f)*(.62+.3*f),1.); }`, { blending: AdditiveBlending, transparent: true, depthWrite: false, depthFunc: GreaterDepth }));
  R.U.uSees = { value: 0 }; image.frustumCulled = false; image.visible = false; R.fx.add(image);
  const POOLS = ["stair-04", "stair-10", "stair-15"];      // while one of these is told her image stays in the water
  let glass = 0, looking = null, sees = 0, stays = 0;
  function mirror(dt) {
    const p = poolAt(stage.s), still = p.mark === "~" ? smooth(p.s0 + 60, p.s0 + 150, stage.s) * smooth(p.s1 - 40, p.s1 - 110, stage.s) : 0; glass += (still - glass) * Math.min(1, dt * .8); if (glass > .01) R.U.uCalm.value = Math.min(R.U.uCalm.value, 1 - .97 * glass);
    stays = p.mark !== "~" ? 0 : Math.max(stays - dt, POOLS.some(id => stage.voice?.now?.passage.id.startsWith(id)) ? 1.5 : 0); const want = looking ? smooth(.3, 2.5, looking.got) : stays > 0 ? 1 : 0; sees += (want - sees) * Math.min(1, dt * (want ? 1.2 : .6)); image.visible = sees > .02;
    if (image.visible) { const y = 2 * stair.waterY(stage.s) - moon.pos.y; R.U.uSees.value = sees; image.position.set(moon.pos.x, y, moon.pos.z); image.rotation.copy(moon.mesh.rotation); image.scale.setScalar(moon.size * moon.shown * lerp(1, 1.7, sees)); }
  }

  // ---- the last and highest step: every hard pull brings the night up from below
  let foresee = 0;      // the view opens while the end of the stair is told of
  let night = 0, last = null, fallen = false; seed(77); const bank = stage.mesh(S.nightfall, { mat: far, shadow: false, mirror: false }); seed(77); const foot = stage.mesh(B => S.nightfall(B, true), { mat: far, shadow: false, mirror: false }); foot.visible = false;
  function dusk(dt) {
    foresee += ((stage.voice?.now?.passage.id.startsWith("stair-11") && stage.metres > 9700 ? 1 : 0) - foresee) * Math.min(1, dt * .7);
    const q = stage.s - LIP, want = q > -260 ? Math.max(last ? .94 * Math.sin(last.got / last.n * 1.571) : 0, .6 * smooth(-150, 0, q), smooth(-14, 22, q)) : 0; night += (want - night) * Math.min(1, dt * 1.1); R.U.uNight.value = night; if (q > -4 && q < 30 && !fallen) { fallen = true; stage.sound?.play?.("leap", 1); stage.sound?.play?.("dark", 1); }
    const far = smooth(9560, 9700, stage.metres) * smooth(-20, -330, q); foot.visible = far > 0; if (far) { const c = R.camera.position; foot.position.set(c.x + valleySide * 130, stage.w.waterY(stage.s) - lerp(130, 20, far), c.z - 760); foot.scale.setScalar(lerp(.6, 1, smooth(9600, 14600, stage.metres))); }      // from the ninth bell on it lies at the foot of the stair, small and far away
    bank.visible = q > -520; if (bank.visible) bank.position.set(falls.at(-1).x, falls.at(-1).top - lerp(150, 58, smooth(0, .55, night)), stage.z(LIP));
    if (night > .001) { const out = smooth(6, 34, q); moon.dim = out; moon.lampOn = 1 - out; } else moon.dim = .3 * shyness;
  }
  stage.tweak = m => (night > .001 ? mixMood(m, NIGHT, night) : m);

  // ---- she fears heights. Before every edge she creeps close; much later she is the one who looks over first.
  const v = new Vector3(), shot = {}; let shyness = 0, lee = -1;
  stage.moonAt = (out, dt) => {
    if (stage.eye) { const c = (stage.eye.x - stage.pos.x) * stage.right.x + (stage.eye.z - stage.pos.z) * stage.right.z; lee += ((c > 0 ? -1 : 1) - lee) * Math.min(1, dt * 1.6); }      // she keeps to the side where she does not hide the rower
    const { pos, ahead, right } = stage, size = moon.size, t = stage.time, bob = Math.sin(t * 1.1) * .13 + Math.sin(t * .63 + 2) * .08, brave = smooth(9200, 12500, stage.metres) * smooth(14780, 14700, stage.metres), low = Math.max(sees, looking ? .5 : 0);
    if (stage.still > 3 || looking || stays > 0) { const y = stage.yaw ?? 0, l = lerp(2.9, 3.7, low); out.set(pos.x - Math.cos(y) * l, pos.y + lerp(2.1, 1.5, low) + bob * (1 - low * .6), pos.z + Math.sin(y) * l).addScaledVector(ahead, low * (1.6 + 3.4 * (stage.told ?? 0))); return; }
    const turned = Math.abs((stage.yaw ?? 0) - stair.heading(stage.s + 13) - (shot.side ?? .23)), near = Math.max(dive, leap ? 1 : 0, smooth(.12, .4, turned)), shy = near * (1 - brave), bold = near * brave, back = 5.7 + size, tremble = shy * .05, joy = hit > .5 ? Math.exp(-landed * .9) * hit : 0; shyness = shy; moon.bright += night * .8 + joy * 1.1;
    out.copy(pos).addScaledVector(ahead, -back + shy * (back - 1.3) + bold * (back + 5.6)).addScaledVector(right, (Math.sin(t * .37) * .35 + .7 * lee) * (1 - near) - shy * 1.55 - bold * .4);
    out.y = pos.y + (Math.abs(lee) - 1) * 1.3 * (1 - near) + lerp(1.75 + size * .4, lerp(2.5, 2.9, brave), near) + bob * (1 - shy); out.x += Math.sin(t * 31) * tremble; out.y += Math.sin(t * 37) * tremble;
    if (there && linger > .01) out.lerp(v.copy(there.v), linger * .8);
    if (landed < 3 && joy > .05) out.y += Math.abs(Math.sin(landed * 3.4)) * 1.5 * joy;      // that was not so bad
    out.y = Math.max(out.y, stair.sheetY(out.x, stage.s - (out.z - pos.z)) + size + .3);
  };
  stage.moonAt.clear = true;

  // ---- the camera rises before an edge to look down the stair, and turns round to see the boat come over the fall
  stage.shot = () => {
    const f = next, grand = f && f.great ? 1 : 0, here = poolAt(stage.s), k = dive * (1 - swing) * (stage.calm ? .5 : 1), foot = here.kind === "C" ? 10 : here.kind === "K" ? 12 : 14.5, base = .23 + .09 * Math.sin(stage.s / 380 + 1.2), tilt = clamp(stage.pitch * .6, -.3, .3), cave = here.cave ? smooth(here.cave.s0 - 20, here.cave.s0 + 6, stage.s) * smooth(here.cave.s1 + 22, here.cave.s1 + 6, stage.s) : 0, peer = Math.max(sees, looking ? .4 : 0), up = f?.bell && !f.end ? smooth(190, 130, f.s - stage.s) * (1 - k) * (f.s > stage.s ? 1 : 0) * (1 - swing) : 0;
    const past = f ? smooth(-9, 3, stage.s - f.s) : 0;
    const under = belled * swing;      // after a gate it looks up from low over the water, over the rower and between the plates of the display, to the bell that is still ringing
    shot.high = lerp(lerp(lerp(4.3, 3.2, cave), lerp(lerp(7.1, 4.6, past), lerp(10.8, 7, past), grand), k), lerp(4.6, 2.1, belled), swing) + peer * 1.2; shot.dist = lerp(lerp(13, lerp(lerp(13.6, 11.6, past), lerp(16.6, 11.6, past), grand), k), foot + 3 * belled, swing) - peer * 1.5; shot.pitch = lerp(lerp(-.135, lerp(-.23, -.28, grand), k) - k * tilt * .6, lerp(-.20, .25, belled) - tilt, swing) - peer * (.12 + .06 * (stage.told ?? 0)) + up * .085;
    shot.fov = lerp(45, 50, Math.max(k, swing, up)) + 16 * under + 9 * foresee; shot.side = lerp(lerp(base * (1 - .6 * k), -.34 * here.open, cave), swingSide * lerp(2.35, 2.98, belled), swing); shot.off = lerp(1.15 * lerp(1, here.open > 0 ? -1 : 1, cave), 0, swing); shot.roll = landed < 1 && hit > .3 ? Math.sin(landed * 26) * .012 * hit * (1 - landed) : 0;
    return shot;
  };

  return {
    tick(dt) {
      now = dt; edge(dt); const f = next, y = stage.w.waterY(stage.s), cam = R.camera.position; const here = poolAt(stage.s); if (here.open && here.open !== valleySide && stage.s - here.s0 > 60) valleySide = here.open;
      for (const m of valley) { m.position.set(cam.x, y, cam.z); m.scale.x = -valleySide; }
      const cave = parted && pools[parted.pool].cave;      // it draws back beside you, never far ahead: until then you row behind closed water
      open += ((parted ? Math.min(parted.got / parted.n, clamp((stage.s + 24 - cave.s0) / (cave.s1 - cave.s0))) : 0) - open) * Math.min(1, dt * 1.6); R.U.uOpen.value = open;
      dusk(dt); echoes(dt); sprays(f); bow(f); wings(dt); lotus(dt); rope(dt); mirror(dt);
      stage.sound?.near?.("waterfall", loud); loud = 0; const hum = here.kind === "L" || here.mark === "%" ? smooth(8000, 8400, stage.metres) * (1 - dive) * .7 : 0; if (Math.abs(hum - humming) > .02) stage.hum?.(humming = hum);
      for (const q of flocks) { q.done(); q.clear(); } mist.done(); mist.clear(); spray.done(); spray.clear();
    },
    event(name, d) {
      if (name === "challenge") { if (d.kind === "leap") asked = d; else if (d.kind === "mirror") looking = d; else if (d.kind === "curtain") { parted = d; open = 0; } else if (d.kind === "lotus") { blossom = d; blown = 0; } else if (d.kind === "night") asked = last = d; }
      if (name === "challengeStep" && d === asked) R.U.uEcho.value = 230;
      if (name === "challengeStep") { const ring = d.kind === "leap" && falls[d.fall].bell; if (ring) stage.sound?.play?.("gatebell", .2 + .06 * d.got, ring); stage.sound?.play?.(...({ leap: ["fountain", .5 + .1 * d.got], night: ["dusk", 1, d.got], mirror: ["bloom", .5, d.got], curtain: ["fountain", .6], lotus: ["bloom", .9, d.got] }[d.kind] ?? ["drip", .5])); }
      if (name === "challengeDone" && ["mirror", "curtain", "lotus"].includes(d.kind)) stage.sound?.play?.("warmth", .9);
      if ((name === "challengeDone" || name === "challengeOver") && d.kind === "mirror") { looking = null; stays = name === "challengeDone" ? 16 : 0; }
    },
    dispose() { for (const m of [...valley, crown, bank, foot]) stage.remove(m); for (const q of flocks) q.dispose(); for (const q of [mist, spray]) q.dispose(); rainbow.removeFromParent(); bowGeo.dispose(); rainbow.material.dispose(); image.removeFromParent(); for (const m of [falling, fallingM, far, image.material]) m.dispose(); moon.dim = 0; moon.lampOn = 1; },
  };
}
