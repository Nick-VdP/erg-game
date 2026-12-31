// The White: the ice and what is under it, northern lights, snow that hangs in the air, the boats that were left, and everything that wakes when she passes.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3, Vector4 } from "../../../lib/three.module.min.js";
import { Builder, R as R0, clamp, h2, hex, lerp, seed, smooth } from "../maths.js";
import { UNITS_PER_METRE as M } from "../course.js";
import { geometry, named } from "../render.js";
import { makeBoat } from "../boat.js";
import white, { BEAM, BIRDS, BOATS, BALLOON, BOLT, CAMP, CAVE, EDGE, END, FALLS, FLAGS, GREAT, HERD, HERE, HOUSES, PODS, SPOUT, SUN, WALL, WHALE, beside, boatsIn, kindAt } from "../worlds/white.js";
import { narwhal, whale as whaleShape } from "../worlds/deep-models.js";
import * as I from "../worlds/white-models.js";
import * as Air from "../worlds/storm-models.js";
import { telling as follow } from "./told.js";
import { CHAPTERS } from "../tale/index.js";
const { PAL } = I, TOLD = CHAPTERS[5].passages.find(p => p.id === "white-10");      // what is told at the last boat, while the view goes down through the ice

// ---- the ice. Clear and dark where the wind has swept it: cracks that go down like glass walls, bubbles that stopped on their way up, and the sky in it.
// Patterns repeat every 512 units along the way (n cells), so the world can be moved back by that much unseen.
const iceVS = R => `in vec3 position; in vec3 dat; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND} out vec3 vP; out float vD,vF; flat out float vR; void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vP=p; vD=dat.x; vR=dat.y; vF=dat.z; p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const iceFS = R => R.COMMON + `in vec3 vP; in float vD,vF; flat in float vR; out vec4 o; uniform sampler2D tRef; uniform vec2 uRes; uniform vec4 uRing[${R.RINGS}],uRingCol[${R.RINGS}],uBoat,uWake,uTrack; uniform float uGold,uPlane,uEdge; uniform vec3 uWater[3];
float hs(vec2 p,float n){ p.y=mod(p.y,n); return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 w,float nx,float n){ vec2 p=w*vec2(nx,n)/512.,i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i,n),hs(i+vec2(1,0),n),f.x),mix(hs(i+vec2(0,1),n),hs(i+vec2(1,1),n),f.x),f.y); }
/** How far to the nearest crack, and a number for the plate you are on. */
vec2 plates(vec2 w,float n){ vec2 g=w*n/512.,ip=floor(g),fp=fract(g); float a=9.,b=9.,id=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 q=vec2(i,j),c=ip+q,h=vec2(hs(c,n),hs(c+vec2(17.,0.),n)); vec2 e=q+h-fp; float d=dot(e,e); if(d<a){ b=a; a=d; id=h.x; } else if(d<b) b=d; } return vec2(sqrt(b)-sqrt(a),id); }
float drift(vec2 w){ return ns(w,26.,64.)*.62+ns(w+vec2(40.,0.),70.,180.)*.38; }
void main(){ vec3 v=uCam-vP; float dist=length(v); v/=dist; float r=vR; vec2 w=vP.xz;
  float rim=uEdge+3.5*ns(w*vec2(1.,0.),90.,1.)+2.*abs(fract(w.x*.13)*2.-1.); if(w.y<rim) discard;
  // snow that the wind left, in drifts across the way, and always along the sides
  float cover=max(vF,0.), th=1.02-cover*.92-smoothstep(-3.2,.4,vD)*.55*step(.2,cover+.1), f0=drift(w)+(r-.5)*.07, snow=smoothstep(th,th+.05,f0), deep=smoothstep(th,th+.34,f0);
  // what lies in the ice: seen through the surface, so it moves against it
  vec3 down=normalize(vec3(-v.x,-v.y*1.35-.55,-v.z)); vec2 par=down.xz/-down.y; float near=smoothstep(90.,20.,dist);
  vec2 c1=plates(w+.35*vec2(ns(w,90.,90.),ns(w+9.,90.,90.)),34.); float line=smoothstep(.030,.004,c1.x)*(1.-snow), glass=0., air=0.;
  if(near>0.&&snow<.98){ for(int k=1;k<=3;k++){ float z=float(k); vec2 q=plates(w+par*z*.42+.35*vec2(ns(w+par*z*.42,90.,90.),ns(w+par*z*.42+9.,90.,90.)),34.); glass+=smoothstep(.055+.02*z,.0,q.x)*(.62-.15*z); }
    vec2 fine=plates(w+3.,150.); line+=.45*smoothstep(.030,.0,fine.x)*step(.62,ns(w,30.,30.))*(1.-snow);
    float many=smoothstep(.52,.70,ns(w+vec2(70.,0.),36.,36.)); for(int k=0;k<5;k++){ float z=.22+.42*float(k); vec2 g=(w+par*z)*vec2(300.,300.)/512.,i=floor(g); float h=hs(i,300.); if(h>.62){ vec2 e=fract(g)-.5-.22*(vec2(hs(i+3.,300.),hs(i+7.,300.))-.5); float q=(.10+.30*fract(h*37.))*(.55+.45*hs(i+vec2(float(k)*5.,0.),300.)); float d=length(e); air=max(air,(smoothstep(q,q-.10,d)*.55+.45*smoothstep(.07,.0,abs(d-q+.05)))*(1.-.17*float(k))*many); } } glass*=near; air*=near*(1.-snow); }
  vec3 n=normalize(vec3((r-.5)*.030,1.,(fract(r*7.7)-.5)*.030)); if(snow>0.){ vec2 e=vec2(1.1,0.); float gx=drift(w+e)-drift(w-e), gz=drift(w+e.yx)-drift(w-e.yx); n=normalize(mix(n,vec3(-gx*1.5+(r-.5)*.16,1.,-gz*1.5+(fract(r*7.7)-.5)*.16),snow)); }
  vec3 foam=vec3(0.); float bright=0.;
  // where the blades bit: a star of cracks
  for(int i=0;i<${R.RINGS};i++){ vec4 q=uRing[i]; if(q.w<=0.) continue; vec2 d=w-q.xy; float l=length(d); if(l>3.4) continue; float a=q.w*exp(-q.z*.34), an=atan(d.y,d.x), star=pow(abs(cos(an*2.5+q.x*3.+.5*sin(l*4.))),26.)*smoothstep(.7+min(q.z*4.,1.6),.05,l), pit=smoothstep(.30,.06,l); float k=(star+pit)*a; foam+=mix(vec3(.80,.95,1.),uRingCol[i].rgb,uRingCol[i].a)*k; bright+=k*uRingCol[i].a; }
  // two lines behind the runners, along the way the boat came
  float dz=w.y-uBoat.y, back=dz-2.6, groove=0.; if(back>0.){ float x=uBoat.x+uTrack.x*dz+uTrack.y*dz*dz, u=abs(abs(w.x-x)-.62); groove=smoothstep(.085+.03*snow,.02,u)*smoothstep(0.,1.5,back)*exp(-back*.012); }
  vec3 L=light(vP,n,1.), body=mix(uWater[1],uWater[2],smoothstep(.25,.75,ns(w+vec2(90.,0.),20.,20.)+.12*(c1.y-.5))); body*=.86+.28*r; vec3 thru=(L*.34+uLampCol.rgb*uLamp.w*.10/(1.2+dot(uLamp.xyz-vP,uLamp.xyz-vP)*.10));
  vec3 c=body*(thru+.05)+vec3(.22,.62,.78)*glass*(thru*.50+.02)+vec3(.62,.86,.96)*air*(thru*.55+.02);
  vec2 uv=gl_FragCoord.xy/uRes+vec2(n.x,-abs(n.z))*.55*clamp(9./dist,.08,1.); vec3 rf=textureLod(tRef,clamp(uv,.002,.998),1.7*smoothstep(15.,130.,dist)).rgb; rf=mix(rf,sky(normalize(vec3(-v.x,max(v.y,.02)+.02,-v.z))),smoothstep(.4,2.,abs(vP.y-uPlane)));
  float F=.05+.88*pow(1.-max(dot(vec3(0.,1.,0.),v),0.),3.4); float clear=max(-vF,0.)*(1.-snow); c=mix(c,rf*vec3(.93,.98,1.02),F*(1.-snow)*(1.-.5*line));
  c+=vec3(.72,.92,1.)*line*(L*.24+.03);
  vec3 h=reflect(-v,normalize(vec3((r-.5)*.045,1.,(fract(r*7.7)-.5)*.13))); c+=uSunCol*(1.-snow)*(.55*pow(max(dot(h,uSun),0.),900.)+.10*pow(max(dot(h,uSun),0.),60.))*smoothstep(1.4,2.2,uSunCol.r);
  vec3 white=mix(vec3(.80,.88,.99),vec3(.94,.95,.99),deep)*L/(1.+.20*dot(L,vec3(.33)))*(.70+.10*r); float gl=hs(floor(w*7.),3584.); white+=(uSunCol*.5+uLampCol.rgb*uLamp.w*.06+.10)*smoothstep(.994,1.,gl)*step(.5,fract(gl*913.+dot(v,vec3(3.,5.,4.))*2.))*smoothstep(34.,8.,dist)*1.6;
  c=mix(c,white,snow); c=mix(c,mix(vec3(.75,.92,1.)*(L*.42+.04),vec3(.30,.48,.80)*L*.55,snow),groove*.85); c+=mix(vec3(0.),uWake.yzw,uGold)*groove*uGold*1.2; bright+=groove*uGold*.5;
  c+=foam*(L*.30+.05)+foam*bright*.9; c=haze(c,vP,0.); o=vec4(c,mix(1.,.10+.9*max(F,max(line,air*.6)),clear)); }`;

// ---- northern lights: curtains that hang in the sky, and in the ice. Every stroke sends a wave of light along them.
const northVS = (R, mirror) => `in vec3 position; in vec3 at; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform float uTime,uPlane; uniform vec4 uPull; out vec3 vA; out float vB;
void main(){ vec3 p=position; float u=at.x, k=at.z, w=sin(u*23.+uTime*.21+k*2.)*46.+sin(u*51.-uTime*.33+k*5.)*17.; float e=(u-uPull.x)/.11, hit=exp(-e*e)*uPull.y; p.xz*=1.+w/900.; p.y+=sin(u*17.+uTime*.17+k)*22.; p.y+=at.y*(120.*hit+40.*sin(u*31.+uTime*.4+k*3.)); vA=vec3(u,at.y,k); vB=hit;
  vec3 q=(modelMatrix*vec4(p,1.)).xyz; ${mirror ? "q.y=2.*uPlane-q.y;" : ""} gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
const northFS = `precision highp float; in vec3 vA; in float vB; out vec4 o; uniform float uNorth,uTime; float hs(float x){ return fract(sin(x*127.1)*43758.5453); } float ns(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(hs(i),hs(i+1.),f); }
void main(){ float u=vA.x, v=vA.y, k=vA.z, ray=ns(u*190.+k*31.+uTime*.55)*.6+ns(u*430.-uTime*.9+k*7.)*.4, slow=smoothstep(.25,.8,ns(u*13.+k*3.-uTime*.05)); ray=mix(.35,1.,ray*ray)*(.35+.85*slow);
  float fall=smoothstep(0.,.05,v)*exp(-v*(4.6-2.6*ray))*smoothstep(1.,.6,v), ends=smoothstep(0.,.07,u)*smoothstep(1.,.93,u); vec3 c=mix(vec3(.10,.95,.50),vec3(.10,.70,.75),smoothstep(.05,.35,v)); c=mix(c,vec3(.62,.22,.85),smoothstep(.28,.85,v)); c=mix(c,vec3(.75,1.,.80),smoothstep(.10,.0,v)*.4);
  o=vec4(c*fall*ends*ray*uNorth*(.95+2.2*vB),1.); }`;
function curtains() {
  const P = [], A = [], N = 150; [[760, 58, 210, -1.25, 1.0], [980, 104, 270, -.8, 1.7], [1180, 170, 360, -1.8, .6], [900, 90, 260, 1.9, 4.4]].forEach(([d, y, h, a0, a1], k) => {
    const at = i => { const u = i / N, a = lerp(a0, a1, u) + .10 * Math.sin(u * 9 + k * 2), r = d * (1 + .16 * Math.sin(u * 7 + k)); return [Math.sin(a) * r, y + 40 * Math.sin(u * 5 + k), -Math.cos(a) * r, u]; };
    for (let i = 0; i < N; i++) { const a = at(i), b = at(i + 1); for (const [q, v] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) { P.push(q[0], q[1] + v * h, q[2]); A.push(q[3], v, k); } }
  }); const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3)); g.setAttribute("at", new BufferAttribute(new Float32Array(A), 3)); return g;
}

// ---- snow that stopped in the air. It hangs where it was, and only sinks once she has gone by.
const FLAKES = 1900, flakeVS = R => `in vec3 position; in vec4 chance; uniform mat4 viewMatrix,projectionMatrix; ${R.BEND} uniform vec4 uBoat,uFlakes; out vec2 vU; out vec3 vP; flat out float vR;
void main(){ if(chance.w>uFlakes.x){ gl_Position=vec4(2.,2.,2.,1.); return; } vec3 box=vec3(84.,30.,128.), p=chance.xyz*box; p.y=mod(p.y-uFlakes.z*(6.+7.*fract(chance.w*91.)),box.y); p.z-=uFlakes.w*(.7+.6*fract(chance.w*19.)); p.xz+=box.xz*floor((uCam.xz-p.xz)/box.xz+.5);
  float back=max(0.,p.z-uBoat.y+7.*fract(chance.w*53.)); p.y-=back*back*.012; p.x+=sin(back*.55+chance.w*40.)*.22*min(back*.2,1.); p.y+=uPlane; vP=p; vR=fract(chance.w*71.);
  float size=(.035+.055*fract(chance.w*23.))*step(uPlane,p.y); vU=position.xy; p.y+=bend(p.xz); vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*size*vec2(mix(1.,.36,uFlakes.y),mix(1.,9.,uFlakes.y)); gl_Position=projectionMatrix*v; }`;
const flakeFS = R => R.COMMON + `in vec2 vU; in vec3 vP; flat in float vR; out vec4 o; void main(){ float r=length(vU); if(r>1.) discard; vec3 q=uLamp.xyz-vP; float d=length(vP-uCam); vec3 c=vec3(.92,.95,1.)*(uSunCol*.40+uSky[1]*.55+uSky[2]*.25+.05)+uLampCol.rgb*uLamp.w*.55/(1.+dot(q,q)*.09); o=vec4(haze(c,vP,.3),(1.-r*r)*smoothstep(1.6,8.,d)*smoothstep(62.,40.,d)); }`;

// ---- waterfalls that froze, and run again. wake: 0 to 1, for each of them.
const runVS = (R, mirror) => `in vec3 position; in vec2 at; in mat4 instanceMatrix; in float wake; uniform mat4 viewMatrix,projectionMatrix; ${R.BEND} out vec3 vP; out vec2 vU; flat out float vW; void main(){ vec3 p=(instanceMatrix*vec4(position,1.)).xyz; vP=p; vU=at; vW=wake; vec3 q=p; ${mirror ? "q.y=2.*uPlane-q.y;" : ""} q.y+=bend(q.xz); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
const runFS = (R, mirror) => R.COMMON + `in vec3 vP; in vec2 vU; flat in float vW; out vec4 o; uniform float uPlane; float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
void main(){ ${mirror ? "if(vP.y<uPlane-.02) discard;" : ""} vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(n,uCam-vP)<0.) n=-n; vec3 L=light(vP,n,1.); float t=uTime, still=ns(vec2(vU.x*1.6,vU.y*.10)), run=ns(vec2(vU.x*1.9,vU.y*.22+t*1.7))*.6+ns(vec2(vU.x*5.,vU.y*.5+t*2.9))*.4;
  vec3 ice=mix(vec3(.10,.42,.66),vec3(.56,.88,.95),smoothstep(.25,.75,still))*(L*.62+.05)+vec3(.05,.20,.28)*(uSky[1]+.1), w=mix(vec3(.18,.62,.72),vec3(.93,1.,1.),floor(smoothstep(.32,.62,run)*3.+.5)/3.)*(L*.66+uSky[1]*.25+.07); float edge=smoothstep(0.,.18,vW*1.2-(1.-vU.y/14.)); vec3 c=mix(ice,w,edge); c+=vec3(.7,.95,1.)*exp(-pow((vW*1.2-(1.-vU.y/14.))/.07,2.))*step(.001,vW)*step(vW,.999)*.8; o=vec4(haze(c,vP,0.),1.); }`;

/** Many of one small thing that moves. Each frame: clear(), add(), done(). */
class Many {
  constructor(stage, build, count, { shadow = false, mirror = true, jit = .05 } = {}) { this.mesh = stage.R.instances(stage.geo(build, jit), count); this.mesh.userData.noShadow = !shadow; this.mesh.userData.noMirror = !mirror; stage.R.world.add(this.mesh); this.max = count; this.n = 0; this.m = new Matrix4(); this.p = new Vector3(); this.q = new Quaternion(); this.e = new Euler(0, 0, 0, "YXZ"); this.k = new Vector3(); this.tint = this.mesh.geometry.attributes.tint; }
  clear() { this.n = 0; }
  add(x, y, z, turn = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx, r = 1, g = 1, b = 1, glow = 1) { if (this.n >= this.max) return; this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(pitch, turn, roll)), this.k.set(sx, sy, sz)); this.mesh.setMatrixAt(this.n, this.m); this.tint.setXYZW(this.n++, r, g, b, glow); }
  done() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.tint.needsUpdate = true; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }, toward = (x, to, by) => x + (to - x) * Math.min(1, by), rnd = (a, b) => a + (b - a) * Math.random();
const WARM = [1, .74, .38], COLD = [.50, .74, 1], PALE = [.62, .95, 1], KNOCK = [.86, .96, 1];

export default function (stage) {
  const { R, halos, moon } = stage, U = R.U, own = [], many = [], a = new Vector3(), b = new Vector3(), e = new Euler(0, 0, 0, "YXZ");
  const add = (m, scene = R.world) => { m.frustumCulled = false; scene.add(m); own.push(m); return m; }, lots = (...o) => { const m = new Many(stage, ...o); many.push(m); return m; }, sound = (name, strength = 1, n) => stage.sound?.play?.(name, strength, n), near = (name, strength) => stage.sound?.near?.(name, strength);
  const Y = white.waterY, X = (s, side, d) => white.path(s) + side * d;
  Object.assign(U, { uTrack: { value: new Vector4() }, uEdge: { value: -1e9 }, uPull: { value: new Vector4(2, 0, 0, 0) }, uNorth: { value: 0 }, uFlakes: { value: new Vector4(0, 0, 0, 0) } });
  const mats = [], raw = (...o) => { const m = R.raw(...o); mats.push(m); return m; };
  const ice = stage.surfaceMat = raw(iceVS(R), iceFS(R), { transparent: true });
  // the large things are built now, while the world is still fading in, so that nothing has to wait for them later
  const ready = {}, early = (key, n, last, build, jit) => { if (stage.s < last) { seed(n); ready[key] = stage.geo(build, jit); } }; early("bolt", 12, BOLT + 160, B => I.bolt(B, 92), .02); early("cloud", 13, BOLT + 160, I.stormCloud); early("whale", 50, WHALE + 40, whaleShape, .04); early("home", 91, HERE + 480, I.home, .06); const parts = []; early("wave", 16, GREAT + 500, B => I.greatWave(B, "wave", parts), .04); early("ship", 21, GREAT + 500, B => I.greatWave(B, "ship"), .04); early("tunnel", 16, GREAT + 500, B => I.greatWave(B, "tunnel"), .04);
  const { told } = follow(stage); let ask = null, quiet = 0;          // the challenge that runs; seconds she has been silent
  const still = s => s > 9150 * M && s < 10480 * M;

  // ---- far away
  seed(31); const line = stage.mesh(I.skyline, { mat: R.mat.far, shadow: false });
  const north = raw(northVS(R, 0), northFS, { blending: AdditiveBlending, transparent: true, depthWrite: false }), northM = raw(northVS(R, 1), northFS, { blending: AdditiveBlending, transparent: true, depthWrite: false }); R.addMirror(north, northM);
  const lights = add(new Mesh(curtains(), north)); lights.userData.noShadow = true; let surge = 0, run = 2;

  // ---- the snow in the air
  const flake = new PlaneGeometry(2, 2); flake.deleteAttribute("normal"); flake.deleteAttribute("uv"); { const c = new Float32Array(FLAKES * 4); for (let i = 0; i < c.length; i++) c[i] = h2(i, 77); flake.setAttribute("chance", new InstancedBufferAttribute(c, 4)); }
  const snow = add(new InstancedMesh(flake, raw(flakeVS(R), flakeFS(R), { transparent: true, depthWrite: false }), FLAKES), R.fx); snow.renderOrder = -1;
  const FALLING = { snow: .55, waves: .35, glass: .14, bergs: .25, harbour: .8, yard: .5, flowers: .34, needles: .2, ridges: .45 }; let rain = 0, streak = 0, blown = 0, dense = 0;

  // ---- the boat stands on runners, and the blades have teeth
  const metal = [], fit = (parent, build) => { const m = new Mesh(stage.geo(build, .02), R.mat.solid); m.frustumCulled = false; parent.add(m); metal.push(m); return m; }, steel = hex("#cfe0ee"), red = hex("#d4523f");
  const runners = B => { for (const s of [-1, 1]) { B.tube([[s * .39, .10, -3.05], [s * .39, -.04, -2.85], [s * .39, -.135, -2.45], [s * .39, -.135, 1.9], [s * .39, -.10, 2.25]], [.018, .024, .026, .026, .018], 4, steel, [1, 1], [0, .8, 0], 1, [1, 0, 0]); for (const z of [-2.1, -.7, .7, 1.7]) B.tube([[s * .39, -.12, z], [s * .16, .06, z]], .022, 4, red, [0, 0]); } };
  fit(stage.boat.group, runners); for (const s of [-1, 1]) fit(stage.boat.parts["oar" + s], B => { for (const z of [1.62, 1.75, 1.88]) B.tri([-s * .045, -.145, z - .05], [-s * .045, -.145, z + .05], [-s * .050, -.31, z + .01], steel, [0, .8, 0]); });

  // ---- how far one stroke carries you: lights in the ice that run ahead for as long as you don't pull
  const STEP = 3.2, lit = new Float32Array(256), warm = new Float32Array(256), whereX = new Float32Array(256), lamp6 = lots(B => { B.jit = .02; const at = (y, r) => Array.from({ length: 6 }, (_, k) => [Math.cos(k * 1.0472) * r, y, Math.sin(k * 1.0472) * r]); B.loft([at(0, .26), at(.07, .17)], [.75, .95, 1], [0, 1], [2.2, .3, .3]); }, 64); let glide = 0, front = 0, notes = 0;
  function gliding(dt) {
    lamp6.clear(); const s = stage.s, k0 = Math.ceil((s - 5) / STEP), long = (stage.play?.lastDrive ?? .9) * (stage.play?.long ?? 1.95);
    if (glide && !still(s)) { const was = Math.max(front, s + 2); glide += dt; front = was + (34 * Math.exp(-glide * .62) + 4) * dt * (stage.speed > .5 ? 1 : 0); for (let k = Math.ceil(was / STEP); k * STEP < front && k * STEP < EDGE - 4; k++) { const i = k & 255; lit[i] = 1.5; warm[i] = glide > long ? 1 : 0; whereX[i] = white.path(k * STEP) + (k % 2 ? 2.75 : -2.75); if (k % 2) sound("glide", ask?.type === "soft" ? .8 : .35, notes++); } if (glide > 4.5) glide = 0; }
    for (let k = k0; k * STEP < Math.max(front, s) + 1; k++) { const i = k & 255, d = k * STEP - s; lit[i] = d < -3 ? 0 : lit[i] > 1 ? lit[i] - dt * 1.2 : lit[i]; if (lit[i] <= .02) continue; const w = warm[i], l = Math.min(1.6, lit[i]) * (ask?.type === "soft" ? 1 : .62), y = Y(k * STEP) + .02, z = stage.z(k * STEP); lamp6.add(whereX[i], y, z, k, 0, 0, 1, 1, 1, lerp(.7, 1.2, w), lerp(1, .85, w), lerp(1.1, .4, w), l); if (d < 78) halos.add(whereX[i], y + .15, z, .8 + .5 * l, w ? WARM : PALE, .42 * l); }
    for (let k = k0 - 8; k < k0; k++) lit[k & 255] = 0; lamp6.done();
  }

  // ---- everyone who towed her left a boat, with a lantern that waits
  const HANG = p => [-p.side * (p.kind === 4 ? 2.7 : p.kind === 5 ? 2.6 : 2.1), 0, 1.6], glow = BOATS.map(p => (p.s < stage.s - 2 ? 1 : 0)), lanterns = lots(I.lantern, 46, { jit: .02 }); let last = -1;
  const shell = { ahead: 300, behind: 70, tick(t, p, d, dt) {
    const x = X(p.s, p.side, p.d), z = stage.z(p.s), g = glow[p.id]; t.body.position.set(x, Y(p.s) - .12, z); t.body.rotation.set(0, p.turn, p.lean, "YXZ"); const back = stage.behind === 430; t.body.visible = !back || d > -250; t.body.userData.noShadow = Math.abs(d) > (back ? 22 : 80); t.body.userData.noMirror = Math.abs(d) > (back ? 32 : 130);
    if (t.frost) { t.fall = g > 0 ? t.fall + dt : 0; const k = ease(t.fall / 1.8); t.frost.position.set(x + p.side * k * 1.6, Y(p.s) - .12 - k * k * 1.6, z); t.frost.rotation.set(0, p.turn, p.lean + p.side * -k * .5, "YXZ"); t.frost.scale.setScalar(1 - .7 * k); t.frost.visible = k < 1 && d < 110; t.frost.userData.noShadow = d > 60; }
  }, make(p) { seed(400 + p.id); const body = stage.mesh(B => { I.boat(B, p.kind); I.ropeEnd(B, p.kind); I.placed(B, HANG(p), p.side > 0 ? Math.PI : 0, () => I.staff(B)); }); seed(401 + p.id); const frost = glow[p.id] ? null : stage.mesh(B => I.frost(B, p.kind)); if (frost) frost.userData.noMirror = true; return { body, frost, fall: 0 }; }, drop(t) { stage.remove(t.body); if (t.frost) stage.remove(t.frost); } };
  const small = stage.along((s0, s1) => boatsIn(s0, s1).filter(p => !p.great), { ...shell }), great = stage.along((s0, s1) => boatsIn(s0, s1).filter(p => p.great), { ...shell, ahead: 430 });
  function lamps(dt) {
    lanterns.clear(); const s = stage.s, t = stage.time;
    for (const p of BOATS) {
      const d = p.s - s; if (d > 900 || d < -2400) continue; const h = HANG(p), to = d < 13 ? 1 : 0; if (to && !glow[p.id]) { glow[p.id] = .01; last = p.id; sound("lantern", p.great ? 1 : .6, p.id); }
      if (glow[p.id] && glow[p.id] < 1) glow[p.id] = Math.min(1, glow[p.id] + dt * .8);
      if (d < 300 && d > -70 || (great.behind > 100 && d < 0 && d > -great.behind)) { e.set(0, p.turn, p.lean); a.set(h[0] - p.side * I.HOOK[0], I.HOOK[1], h[2]); a.applyEuler(e); } else a.set(h[0], 4.6, 1.6);
      const g = glow[p.id], x = X(p.s, p.side, p.d) + a.x, y = Y(p.s) - .1 + a.y, z = stage.z(p.s) + a.z, flick = 1 + .06 * Math.sin(t * 9 + p.id * 3) * Math.sin(t * 5.3 + p.id);
      if (d < 260 && d > -700) lanterns.add(x, y + .06, z, p.turn + .15 * Math.sin(t * 1.3 + p.id) * g, 0, 0, 1.15, 1.15, 1.15, g ? 1 : .5, g ? 1 : .62, g ? 1 : .8, g ? g * flick * 1.5 : .10);
      const cam = R.camera.position, clear = smooth(3, 15, Math.hypot(x - cam.x, y - cam.y, z - cam.z));      // close to the viewer a glow would lie over the whole picture
      if (g) { const far = clamp(-d / 900); halos.add(x, y - .3, z, lerp(2.6, 6.5, far) + (1 - g) * 3, WARM, .85 * g * flick * clear); if (d > -90 || backing) halos.add(x, y - .4, z, backing ? 13 : 9, WARM, (backing ? .24 : .16) * g * clear); } else if (d < (p.great ? 900 : 260)) halos.add(x, y - .3, z, p.great ? lerp(1.5, 4, clamp(d / 600)) : 1.2, COLD, (p.great ? .75 : .45) * smooth(p.great ? 900 : 260, 60, d) * (.8 + .2 * Math.sin(t * 1.7 + p.id)));
    }
    lanterns.done();
    // the lantern that has just woken lights the snow around it
    const p = BOATS[last]; if (p && s - p.s < 60 && !stage.nextLamp) { U.uLamp2.value.set(X(p.s, p.side, p.d - 2.2), Y(p.s) + 4, stage.z(p.s) + 1, 7 * glow[p.id] * smooth(60, 30, s - p.s)); U.uLampCol2.value.set(1, .66, .30, .12); }
  }

  // ---- flags that froze as they flew
  const COLS = [PAL.red, PAL.yellow, PAL.teal, PAL.cream];
  stage.along(FLAGS, { ahead: 210, behind: 50, make: p => { seed(60 + p.i); const c = COLS[p.i % 4], w = p.s < stage.s - 3; return { pole: stage.mesh(I.flagpole), stiff: stage.mesh(B => I.flag(B, c, true)), soft: stage.mesh(B => I.flag(B, c, false)), wake: w ? 1 : 0, side: p.i % 2 ? 1 : -1 }; }, drop: t => { for (const m of [t.pole, t.stiff, t.soft]) stage.remove(m); },
    tick(t, p, d, dt) { if (d < 14 && t.wake < 1) { if (!t.wake) { sound("flag", .7); stage.burst(a.set(t.stiff.position.x + 1, t.stiff.position.y, t.stiff.position.z), KNOCK, 14, 2); } t.wake = Math.min(1, t.wake + dt * 2); } const x = beside(p.s, t.side, 1.4), y = white.land(x, p.s), z = stage.z(p.s); t.pole.position.set(x, y, z); for (const m of [t.stiff, t.soft]) { m.position.set(x, y + 4.5, z); m.rotation.y = .5 + (m === t.soft ? .2 * Math.sin(stage.time * 1.9 + p.i) : 0); m.scale.setScalar(1.15); m.userData.noMirror = true; m.userData.noShadow = d > 60; } t.stiff.visible = !t.wake; t.soft.visible = !!t.wake; } });

  // ---- birds that stopped in the air. She comes by, and they remember what they were doing
  const bodies = lots(I.bird, 44, { shadow: true }), wings = lots(B => I.bird(B, "wing"), 88, { shadow: true }), flock = []; let flown = 0;
  const hang = () => { flock.length = 0; for (let i = 0; i < 40; i++) { const s = BIRDS + 14 + (h2(i, 1) - .4) * 78, side = h2(i, 2) < .56 ? -1 : 1; flock.push({ s, x: X(s, side, 2 + 15 * h2(i, 3)), y: 3.4 + 10 * h2(i, 4), p: new Vector3(), v: new Vector3(), turn: (h2(i, 5) - .5) * 1.5, beat: h2(i, 6) * 6.28, rate: 8 + 4 * h2(i, 7), wake: 0, i }); } };
  if (stage.s < BIRDS + 20) hang();
  /** They pass over you, toward the edge and beyond it. */
  const overhead = () => { flock.length = 0; for (let i = 0; i < 34; i++) { const s = stage.s - 40 - 30 * h2(i, 3); flock.push({ s, x: 0, y: 0, p: new Vector3(stage.pos.x + (h2(i, 1) - .5) * 26 - 6, stage.pos.y + 9 + 8 * h2(i, 2), stage.z(s)), v: new Vector3(0, 0, -15), turn: 0, beat: i, rate: 7 + 3 * h2(i, 7), wake: 1, over: true, i }); } flown = 0; };
  function birds(dt) {
    bodies.clear(); wings.clear(); if (!flock.length) { bodies.done(); wings.done(); return; }
    const awake = flock.some(f => f.wake); if (awake) flown += dt; if (flown > 26 || stage.s > BIRDS + 420 && !flock[0].over) { flock.length = 0; return; }
    for (const f of flock) {
      if (!f.wake) { f.p.set(f.x, f.y + Y(f.s), stage.z(f.s)); if (f.s - stage.s < 9 + 5 * h2(f.i, 9)) { f.wake = .001; f.v.set(rnd(-2, 2), 2, -4); stage.burst(f.p, KNOCK, 5, 1.6); if (f.i % 4 === 0) sound("birds", .6, f.i); } }
      else { f.wake += dt; f.beat += dt * f.rate * (f.wake < 1.5 ? 1.5 : 1); const g = f.wake * .6 + f.i * .5, away = Math.max(0, f.wake - 9); a.copy(stage.pos).addScaledVector(stage.ahead, 26 + (f.i % 7) * 3 + away * 16).add(b.set(Math.sin(g) * (5 + f.i % 5) + (f.i % 9 - 4) * 1.6 - 5, 7.5 + (f.i % 6) * 1.1 + Math.cos(g * 1.3) * 1.2 + away * 1.6, Math.cos(g) * 4)); a.sub(f.p).multiplyScalar(.9); const l = a.length(); if (l > 17) a.multiplyScalar(17 / l); f.v.lerp(a, Math.min(1, dt * (f.wake < 1 ? 1.1 : 2.2))); f.p.addScaledVector(f.v, dt); f.turn = Math.atan2(-f.v.x, -f.v.z); }
      const flap = f.wake ? .15 + .75 * Math.sin(f.beat) : .55 * Math.sin(f.beat), pitch = f.wake ? clamp(f.v.y * .05, -.5, .5) : .1 * Math.sin(f.i * 3), k = 1.05; bodies.add(f.p.x, f.p.y + (f.wake ? -.08 * Math.sin(f.beat) : 0), f.p.z, f.turn, pitch, 0, k); wings.add(f.p.x, f.p.y + .06, f.p.z, f.turn, pitch, flap, k); wings.add(f.p.x, f.p.y + .06, f.p.z, f.turn + Math.PI, -pitch, flap, k);
    }
    bodies.done(); wings.done();
  }

  // ---- the storm that stopped, and the bolt that is still on its way down
  let struck = stage.s > BOLT + 60 ? 9 : 0, flash = 0, shake = 0;
  const storm = stage.along((s0, s1) => (BOLT >= s0 && BOLT < s1 ? [{ s: BOLT, i: 0 }] : []), { ahead: 640, behind: 160, make() { const m = R.instances(ready.bolt, 1); m.userData.noShadow = true; R.world.add(m); m.setMatrixAt(0, new Matrix4()); m.instanceMatrix.needsUpdate = true; const cloud = stage.mesh(ready.cloud, { shadow: false }); return { m, cloud }; }, drop(t) { t.m.removeFromParent(); t.m.geometry.dispose(); stage.remove(t.cloud); },
    tick(t, p, d) {
      const x = white.centre(BOLT) - 27, z = stage.z(BOLT), y = Y(BOLT), flick = .75 + .25 * Math.sin(stage.time * 23) * Math.sin(stage.time * 7.1), step = ask?.kind === "bolt" ? ask.got / ask.n : 0, k = struck ? Math.max(0, 1 - (struck - .25) * 1.6) : 1; t.m.position.set(x, y, z); t.cloud.position.set(x + 20, y + 96, z - 30);
      const g = (.55 + 1.1 * step) * flick * k + (struck && struck < .35 ? 3 : 0); t.m.geometry.attributes.tint.setXYZW(0, 1, 1, 1, g); t.m.geometry.attributes.tint.needsUpdate = true; t.m.visible = k > 0; if (k > 0) { halos.add(x, y + 1, z, 16 + 12 * step, [.72, .70, 1], .55 * g); halos.add(x, y + 44, z, 60, [.55, .55, 1], .12 * g); }
    } });
  function weather(dt) {
    const s = stage.s, kind = kindAt(s), stormy = smooth(1160 * M, 1300 * M, s) * smooth(1900 * M, 1820 * M, s); if (struck) struck += dt; flash = Math.max(0, flash - dt * 1.4); const raining = struck && struck < 40 && stormy > 0;
    streak = toward(streak, stormy, dt); if (raining) rain += dt * 3.2; const edge = smooth(14300 * M, 14750 * M, s); blown += dt * (.25 * smooth(14000 * M, 14300 * M, s) + 9 * edge);
    dense = toward(dense, (s > 9120 * M && s < 10560 * M ? 0 : Math.max(FALLING[kind], stormy * 1.0, edge * .8)) * (stage.crossing ? .3 : 1), dt * .8); if (s > EDGE + 30) dense = toward(dense, 0, dt * .4); U.uFlakes.value.set(dense, streak, rain, blown);
    U.uFlash.value = struck && struck < 1.6 ? flash * (.6 + .4 * Math.sin(struck * 40)) : 0; near("wind", .5 * edge + .25 * stormy * (struck ? 1 : .3));
  }
  function strike() { if (struck) return; struck = .001; flash = 1.5; shake = 1; sound("thunder", 1); const x = white.centre(BOLT) - 27; for (let i = 0; i < 60; i++) { const t = Math.random(); stage.drop(x + rnd(-6, 6) * t, Y(BOLT) + 60 * t, stage.z(BOLT) + rnd(-3, 3), rnd(-5, 5), rnd(-2, 6), rnd(-5, 5), rnd(.10, .34), [.82, .80, 1], rnd(1.4, 3), 2, 6); } }

  // ---- the harbour: windows light up one by one, and the lamp that stopped in the middle of its turn goes round
  const panes = lots(B => { B.jit = .02; B.box([0, 0, 0], [.92, 1.02, .08], hex("#ffc266"), 0, [2.4, .3, .1]); B.box([0, 0, .05], [.08, 1.02, .06], PAL.cream); B.box([0, 0, .05], [.92, .08, .06], PAL.cream); }, 150, { jit: .02 }), homes = HOUSES.map(h => ({ ...h, x: beside(h.s, h.side, h.d), on: h.s < stage.s ? 1 : 0, wait: 0, y: null }));
  function windows(dt) {
    panes.clear(); const s = stage.s; if (s > 1500 * M && s < 2900 * M) for (const h of homes) {
      const d = h.s - s; if (d > 330 || d < -50) continue; h.y ??= white.land(h.x, h.s) - .3; if (d < 16) h.wait += dt; if (h.wait > h2(h.id, 31) * 2.4 && h.on < 1) { if (!h.on) { sound("window", .4, h.id); } h.on = Math.min(1, h.on + dt * 1.6); }
      const cs = Math.cos(h.turn), sn = Math.sin(h.turn); I.HOUSE.panes.forEach(([x, y, z], i) => { if (h2(h.id, i + 40) < .2 && h.on) return; const q = h.size, l = h.on; panes.add(h.x + (x * cs + (z + .04) * sn) * q, h.y + y * q, stage.z(h.s) + (-x * sn + (z + .04) * cs) * q, h.turn, 0, 0, q, q, q, lerp(.16, 1, l), lerp(.22, 1, l), lerp(.55, 1, l), l * (1 + .8 * Math.max(0, 1 - Math.abs(l - .6) * 3))); });
      if (h.on > .3 && d < 130 && d > -30 && h.id % 2) halos.add(h.x + 2.1 * sn * h.size, h.y + 1.8 * h.size, stage.z(h.s) + 2.1 * cs * h.size, 3.4, WARM, .28 * h.on);
    } panes.done();
  }
  let beamTurn = 2.30, beamGo = stage.s > BEAM ? 1 : 0, beamTo = 2.30, beamSpin = 0; const LAMP_Y = 28;
  const beamGeo = () => { const P = [], A = [], n = 14, L = 230; for (let i = 0; i < n; i++) { const q = (k, u) => { const w = k / n * 6.283, r = .9 + u * 15; P.push(u * L, Math.cos(w) * r - u * 27, Math.sin(w) * r); A.push(u, k); }; q(i, 0); q(i + 1, 0); q(i + 1, 1); q(i, 0); q(i + 1, 1); q(i, 1); } const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3)); g.setAttribute("at", new BufferAttribute(new Float32Array(A), 2)); return g; };
  U.uBeam = { value: 0 }; const beam = add(new Mesh(beamGeo(), raw(`in vec3 position; in vec2 at; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND} out vec2 vA; out vec3 vP; void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vA=at; vP=p; p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, `precision highp float; in vec2 vA; in vec3 vP; out vec4 o; uniform float uBeam; uniform vec3 uCam; void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))), v=normalize(uCam-vP); float soft=smoothstep(.0,.75,abs(dot(n,v))); o=vec4(vec3(1.,.86,.56)*uBeam*soft*pow(1.-vA.x,1.5)*(.8+.2*sin(vA.x*60.)),1.); }`, { blending: AdditiveBlending, transparent: true, depthWrite: false })), R.fx);
  stage.along((s0, s1) => (BEAM >= s0 && BEAM < s1 ? [{ s: BEAM, i: 0 }] : []), { ahead: 640, behind: 70, make: () => { seed(14); return stage.mesh(I.lighthouse); }, tick(m, p, d, dt) {
    const x = beside(BEAM, 1, 15), y = Y(BEAM) + .8, z = stage.z(BEAM); m.position.set(x, y, z); m.userData.noShadow = d > 140;
    beamSpin = toward(beamSpin, beamGo ? .62 : 0, dt * .5); beamTo += beamSpin * dt; beamTurn = beamGo ? beamTo : toward(beamTurn, beamTo, dt * 2.5); beam.position.set(x, y + LAMP_Y, z); beam.rotation.set(0, beamTurn, 0); U.uBeam.value = smooth(620, 420, d) * (beamGo ? .55 : .34 + .05 * Math.sin(stage.time * 11) * Math.sin(stage.time * 3)); const face = Math.max(0, Math.cos(beamTurn + Math.PI / 2 - .1)) ** 6; halos.add(x, y + LAMP_Y, z, 7 + 16 * face, WARM, .8 + .8 * face);
  } });

  // ---- under clear ice: nothing, a very long way down, and what comes up out of it
  const abyss = add(new Mesh(new PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2), raw(`in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`, `precision highp float; in vec3 vP; out vec4 o; uniform vec4 uLamp; uniform vec3 uSky[4]; void main(){ float d=length(vP.xz-uLamp.xz); o=vec4(vec3(.004,.016,.036)+uSky[1]*.06+vec3(.05,.13,.15)*exp(-d*d/2600.)*min(uLamp.w*.3,1.),1.); }`))); abyss.userData.noShadow = true; abyss.visible = false;
  let deepOne = null, seen = stage.s > WHALE + 40;
  function whale(dt) {
    const s = stage.s; if (!seen && s > WHALE - 62) { seen = true; const m = R.instances(ready.whale, 1); m.userData.noShadow = m.userData.noMirror = true; R.world.add(m); m.setMatrixAt(0, new Matrix4()); m.instanceMatrix.needsUpdate = true; m.geometry.attributes.tint.setXYZW(0, 2.6, 3.4, 3.8, 1); deepOne = { m, off: -62, t: 0 }; sound("whale", 1); }
    const w = deepOne; if (!w) return; w.t += dt; const resting = ask?.kind === "whale" || stage.speed < 2; w.off += dt * lerp(8.4, resting ? 1.5 : 3.4, smooth(w.off < 0 ? 46 : 60, 4, Math.abs(w.off))); const up = smooth(-70, -8, w.off) * smooth(120, 60, w.off);
    const side = -5.5 + 5 * Math.sin(w.off * .02), at = s + w.off; w.m.position.set(white.path(at) + side, -26 + 14.5 * up + .7 * Math.sin(w.t * .6), stage.z(at)); w.m.rotation.set(.05 * Math.cos(w.t * .6), white.heading(at) + .06 * Math.sin(w.t * .4), .10 * Math.sin(w.t * .33) + .16 * up, "YXZ"); w.m.scale.setScalar(.46);
    if (w.off > 150 || Math.abs(s - WHALE) > 420) { w.m.removeFromParent(); w.m.geometry.dispose(); deepOne = null; }
  }

  // ---- in the snow: a waterspout that stands, a camp where the tea has gone cold, and a balloon that came down. She goes by, and they go on
  let spin = 0; stage.along((s0, s1) => (SPOUT >= s0 && SPOUT < s1 ? [{ s: SPOUT, i: 0 }] : []), { ahead: 640, behind: 90, make: () => { seed(17); return stage.mesh(B => I.spout(B, 74)); }, tick(m, p, d, dt) { spin = toward(spin, d < 46 ? 1 : 0, dt * .3); m.rotation.y -= dt * spin * 1.5; const x = white.centre(SPOUT) - 47, z = stage.z(SPOUT); m.position.set(x + 2 * spin * Math.sin(stage.time * .5), Y(SPOUT) - .3, z); m.userData.noShadow = d > 170; if (spin > .15) { near("wind", .5 * spin); if (Math.random() < dt * 40 * spin) { const a1 = Math.random() * 6.28, r = rnd(5, 9); stage.drop(x + Math.cos(a1) * r, rnd(0, 5), z + Math.sin(a1) * r, -Math.sin(a1) * 8, rnd(4, 12), Math.cos(a1) * 8, rnd(.1, .3), KNOCK, 1.6, .3, 2); } } } });
  const tents = lots(I.tent, 3, { shadow: true }); let tea = stage.s > CAMP + 10 ? 1 : 0;
  function camp(dt) { tents.clear(); const d = CAMP - stage.s; if (d < 420 && d > -60) { if (d < 40) { if (!tea) sound("window", .8); tea = Math.min(1, tea + dt * .5); } for (let i = 0; i < 3; i++) { const s = CAMP + [-1, 5.5, 12][i], x = beside(s, 1, [9.5, 6.2, 12][i]), y = white.land(x, s) - .15, l = ease(tea * 3 - i), f = 1 + .08 * Math.sin(stage.time * (5 + i) + i); tents.add(x, y, stage.z(s), [-1.2, -1.75, -.9][i], 0, 0, 1.25, 1.25, 1.25, 1, 1, 1, .04 + l * f); if (l) halos.add(x - 1.5, y + 1.3, stage.z(s) + .5, 5, WARM, .30 * l * f); } if (tea) { const x = beside(CAMP + 1, 1, 4.4); if (Math.random() < dt * 5) stage.drop(x, 1.6, stage.z(CAMP + 1), rnd(-.1, .1), rnd(.5, .9), 0, rnd(.06, .12), [.9, .93, 1], 2, .1, -.1); } } tents.done(); }
  let up2 = stage.s > BALLOON + 20 ? 99 : 0; stage.along((s0, s1) => (Air.balloon && up2 < 90 && BALLOON >= s0 - 200 && BALLOON < s1 ? [{ s: BALLOON, i: 0 }] : []), { ahead: 460, behind: 60, make() { seed(18); const m = R.instances(stage.geo(B => Air.balloon(B, 13), .03), 1); R.world.add(m); m.setMatrixAt(0, new Matrix4()); m.instanceMatrix.needsUpdate = true; return m; }, drop() {}, tick(m, p, d, dt) {
    if (d < 92 && !up2) { up2 = .001; sound("balloon", 1); } if (up2) up2 += dt; const k = ease((up2 - .5) / 4.5), fly = Math.max(0, up2 - 5.5), x = lerp(beside(BALLOON, 1, 17) + 5 * (1 - k), white.centre(stage.s + 90) + 7, ease(fly / 13)), base = white.land(beside(BALLOON, 1, 19), BALLOON); m.position.set(x, base - .4 + 6.2 * (1 - k) + 1.2 * k + .7 * fly + .10 * Math.max(0, fly - 11) ** 2, stage.z(BALLOON + 7.5 * fly + .12 * Math.min(fly, 10) ** 2)); m.rotation.set(.12 * Math.sin(up2) * k, .5, lerp(-1.36, .05 * Math.sin(stage.time), k), "YXZ"); m.scale.set(1, lerp(.86, 1, k), lerp(.72, 1, k)); m.geometry.attributes.tint.setXYZW(0, lerp(.8, 1, k), lerp(.88, 1, k), 1, .04 + k); m.geometry.attributes.tint.needsUpdate = true; if (up2 > 60) up2 = 99; } });

  // ---- waterfalls that run again
  const shape = (() => { const P = [], A = []; I.fallShape(5, 14, (...ts) => { for (const t of ts) for (const [x, y, z] of t) { P.push(x, y, z); A.push(x, y); } }); const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3)); g.setAttribute("at", new BufferAttribute(new Float32Array(A), 2)); return g; })(), wakes = new InstancedBufferAttribute(new Float32Array(20), 1); wakes.setUsage(DynamicDrawUsage); shape.setAttribute("wake", wakes);
  const running = raw(runVS(R, 0), runFS(R, 0)), runningM = raw(runVS(R, 1), runFS(R, 1)); R.addMirror(running, runningM); const falls = add(new InstancedMesh(shape, running, 20)); falls.userData.noShadow = true;
  const cold = FALLS(0, END).map((p, i) => ({ ...p, side: i % 2 ? 1 : -1, wide: lerp(.8, 1.7, h2(i, 41)), high: lerp(.72, 1.15, h2(i, 42)), wake: p.s < stage.s ? 1 : 0, m: new Matrix4() })); { const q = new Quaternion(), k = new Vector3(), up = new Vector3(0, 1, 0); cold.forEach((f, i) => { f.x = beside(f.s, f.side, -.6); f.m.compose(a.set(f.x, 0, 0), q.setFromAxisAngle(up, f.side * -Math.PI / 2 - f.side * .25), k.set(f.wide, f.high, 1.3)); }); }
  function icefalls(dt) {
    let n = 0, loud = 0; for (const f of cold) { const d = f.s - stage.s; if (d > 330 || d < -50) continue; if (d < 7 && !f.wake) wakeFall(f); if (f.wake && f.wake < 1) f.wake = Math.min(1, f.wake + dt * .55); f.m.elements[14] = stage.z(f.s); falls.setMatrixAt(n, f.m); wakes.setX(n++, f.wake); if (f.wake) { loud = Math.max(loud, f.wake * smooth(60, 5, Math.abs(d))); if (d < 90 && d > -12 && Math.random() < dt * 26 * f.wake) stage.drop(f.x - f.side * rnd(.6, 2), .1, stage.z(f.s) + rnd(-2, 2) * f.wide, -f.side * rnd(.4, 2.2), rnd(1.5, 4), rnd(-.8, .8), rnd(.05, .13), [.9, 1, 1], .9, .1); } }
    falls.count = n; falls.visible = n > 0; falls.instanceMatrix.needsUpdate = wakes.needsUpdate = true; if (stage.s > 4200 * M && stage.s < 14000 * M) near("waterfall", .6 * loud);
  }
  const wakeFall = f => { f.wake = .001; sound("icefall", 1); };

  // ---- a ring of light that runs out from her through everything that is made of ice
  const wave = { r: -1, k: 0, x: 0, z: 0 }; U.uSunIn.value = 1; U.uReach.value.set(0, 0, 1e5, 1); U.uWave.value.set(0, 6, 0, 0);
  const ringOut = k => { wave.r = 1; wave.k = k; wave.x = moon.pos.x; wave.z = moon.pos.z; };
  function rings(dt) { if (wave.r >= 0) { wave.r += dt * 46; if (wave.r > 190) { wave.r = -1; wave.k = 0; } } U.uReach.value.x = wave.x; U.uReach.value.y = wave.z; U.uWave.value.x = Math.max(0, wave.r); U.uWave.value.y = 5 + wave.r * .05; U.uWave.value.z = wave.r < 0 ? 0 : .7 * wave.k * smooth(150, 40, wave.r); }

  // ---- a wall across the way
  const plates = lots(B => { seed(8); I.slab(B, [0, .3, 0], 3.1, 9, .55, 1.571, 0, .9, false); }, 40, { shadow: true, jit: .07 }), wall = []; let broken = stage.s > WALL - 4 ? 9 : 0, crackle = 0;
  for (let i = 0; i < 36; i++) { const row = i % 2, x = (Math.floor(i / 2) - 8.5) * 1.75 + row * .8; wall.push({ x, z: row * 1.1 - .5, k: lerp(.72, 1.35, h2(i, 61)) * (1 - .012 * x * x * .4), turn: (h2(i, 62) - .5) * .5, roll: (h2(i, 63) - .5) * .36, v: new Vector3(x * .42 + (x < 0 ? -1 : 1) * rnd(1.6, 3.4), rnd(3, 9), rnd(-9, -3)), w: rnd(-2.4, 2.4), u: rnd(-2, 2) }); }
  function barrier(dt) {
    plates.clear(); const d = WALL - stage.s; if (d < 460 && broken < 14) { if (broken) broken += dt; else if (d < 7.5) shatter(); crackle = Math.max(0, crackle - dt * 1.5); const step = ask?.kind === "wall" ? ask.got / ask.n : 0, t = broken;
      for (const q of wall) { const land = (q.v.y + Math.sqrt(q.v.y * q.v.y + 10)) / 7, T = Math.min(t, land), slid = Math.max(0, t - land), go = T + .25 * (1 - Math.exp(-slid * 3)), y = t ? q.v.y * T - 3.5 * T * T : 0, j = t ? 0 : crackle * .05 * Math.sin(q.x * 40 + stage.time * 60), lie = t ? ease(T / land) : 0; plates.add(white.centre(WALL) + q.x + q.v.x * go + j, Y(WALL) - .4 + y + .5 * lie, stage.z(WALL) + q.z + q.v.z * go, q.turn + q.u * T, lerp(q.w * T * .8, q.w > 0 ? 1.45 : -1.45, lie * lie) + .25 * step * Math.sin(q.x) * (1 - lie), q.roll + q.w * T * (1 - lie * .7), 1, q.k, 1, 1, 1, 1, .8 + 2.2 * step + 2 * crackle + (t ? 1.5 * Math.max(0, 1 - t) : 0)); }
      if (!t && step) halos.add(white.centre(WALL), 4, stage.z(WALL), 14, [.6, .95, 1], .5 * step + .4 * crackle);
    } plates.done();
  }
  function shatter() { if (broken) return; broken = .001; shake = .8; sound("shatter", 1); sound("crack", 1); a.set(white.centre(WALL), 3, stage.z(WALL)); stage.burst(a, KNOCK, 90, 9); }

  // ---- the empty boat, and what is under it
  let truth = null, below = null, earned = 0; const JETTY = HERE + 14, HOME_Y = -56, SIZE = 1.4, WINCH = 7.2;
  const scratch = lots(B => { B.jit = .02; seed(3); const p = [[0, 0, .75], [.05, 0, .25], [-.04, 0, -.3], [.03, 0, -.8]]; for (let i = 0; i < 3; i++) { const w = [.05, .085, .07, .015], f = (k, s) => [p[k][0] + s * w[k], 0, p[k][2]]; B.quad(f(i, -1), f(i, 1), f(i + 1, 1), f(i + 1, -1), [.9, .97, 1], [1.1, 0, .5]); } }, 24, { mirror: false }), marks = [];
  function makeTruth() {
    const x = white.path(HERE), look = stage.boat.look ?? {}, twin = makeBoat(R.mat.solid, geometry, look, { empty: true }); twin.set(1.22); R.world.add(twin.group);
    const cap = fit(twin.group, B => { const n = 9, r = (y, w) => Array.from({ length: n }, (_, k) => [Math.cos(k / n * 6.283) * w, y, .1 + Math.sin(k / n * 6.283) * w]); B.loft([r(.30, .19), r(.38, .20), r(.45, .15), r(.475, .05)], hex("#2f5fe0"), [1, 1]); B.quad([-.15, .31, .25], [.15, .31, .25], [.10, .30, .46], [-.10, .30, .46], hex("#2247b4")); B.ico([.17, .345, .235], .042, 1, 0, hex("#ffd24a"), [.35, .8, 0]); B.tube([[-.17, .345, .235], [-.20, .33, .27], [-.19, .31, .30]], .010, 3, hex("#d8cfc0"), [1, 1]); });      // the cap from the painting in the city: a button on one side, and on the other only a bit of thread
    fit(twin.group, runners);
    seed(90); const things = stage.mesh(B => { I.placed(B, [WINCH, 0, -(JETTY - HERE)], 0, () => I.windlass(B)); I.placed(B, [5.8, 0, -7], .3, () => I.telescope(B), { size: 1.15 }); I.placed(B, [6.1, 0, -3.5], Math.PI, () => I.staff(B)); B.tube([[10.6, .78, 7.1], [11.3, .30, 7.0], [11.5, .08, 4], [11.1, .08, -2], [10.2, .08, -7.5], [8.7, .5, -10.8], [7.4, 1.65, -12.2]], .075, 5, PAL.rope, [1, 1]); });
    truth = { twin, cap, things, x, t: -1, again: 0, trip: 0, there: 0, near: 0 };
  }
  function makeBelow() { const m = stage.mesh(ready.home, { shadow: false, mirror: false }), boat = stage.mesh(I.crossing, { shadow: false, mirror: false, jit: .02 }), hole = stage.mesh(B => { for (let i = 0; i < 12; i++) { const p = (k, r) => [Math.cos(k / 12 * 6.283) * r, .03, Math.sin(k / 12 * 6.283) * r]; B.quad(p(i, 1.05), p(i + 1, 1.05), p(i + 1, 1.45), p(i, 1.45), PAL.clear, [.5, .4, 0]); } }, { shadow: false }); below = { m, boat, hole, wake: 0 }; }
  function dropTruth() { if (truth) { R.world.remove(truth.twin.group); for (const k in truth.twin.parts) truth.twin.parts[k].geometry.dispose(); stage.remove(truth.things); truth = null; } if (below) { for (const k of ["m", "boat", "hole"]) stage.remove(below[k]); below = null; } }
  /** Where along the way your jetty lies. Something so far below seems to come along with whoever does not stop. */
  const homeAt = s => Math.max(JETTY, s + 13);
  function telling(dt) {
    const s = stage.s, d = HERE - s; if (d > 330 && d < 900) { const k = clamp(d / 900); halos.add(white.path(HERE) + 5.55, 4.6, stage.z(HERE + 3.5), lerp(3, 13, k), WARM, 1.2 * smooth(900, 640, d) * (1 + .10 * Math.sin(stage.time * 7.3) * Math.sin(stage.time * 3.1))); }      // the last lamp can be seen from far away
    if (d > 330 || d < -480) { if (truth || below) dropTruth(); return; } if (!truth) makeTruth(); if (!below && d < 230) makeBelow();
    const T = truth, bx = T.x + 8.7, bz = stage.z(HERE - 2), t = stage.time, flick = 1 + .10 * Math.sin(t * 7.3) * Math.sin(t * 3.1); T.twin.group.position.set(bx, .24, bz); T.twin.group.rotation.set(0, .34, .02, "YXZ"); T.things.position.set(T.x, 0, stage.z(HERE));
    lanterns.add(T.x + 5.55, 4.85, stage.z(HERE + 3.5), .1 * Math.sin(t), 0, 0, 1.15, 1.15, 1.15, 1, 1, 1, 1.5 * flick); lanterns.done(); halos.add(T.x + 5.55, 4.45, stage.z(HERE + 3.5), lerp(3, 5, clamp(d / 300)), WARM, 1.0 * flick); halos.add(T.x + 5.55, 4.4, stage.z(HERE + 3.5), 11, WARM, .16 * flick);      // the only light that was already burning
    U.uLamp2.value.set(T.x + 5.5, 4.3, stage.z(HERE + 3.5), 6.5 * flick); U.uLampCol2.value.set(1, .66, .30, .10);
    if (T.again > 0 && T.t < 0 && stage.speed > 1 && (T.again -= dt) <= 0) { T.t = 0; stage.voice?.tell(TOLD); }      // a row that begins in the middle of it hears it from the beginning
    if (T.t >= 0 && !(T.t > .65 && T.t < .8 && (told("white-09") || stage.voice?.queue?.[0]?.id === TOLD.id))) T.t += dt;      // whoever comes fast hears first what is still being told: the view waits for the words
    if (!below) return; const [p0, p1] = I.CROSS, hx = T.x + WINCH - (p0[0] - 1.2) * SIZE, far = homeAt(s), hz = stage.z(far); below.m.position.set(hx, HOME_Y, hz); below.m.scale.setScalar(SIZE); below.boat.scale.setScalar(SIZE); below.hole.position.set(T.x + WINCH, .02, stage.z(JETTY));
    // the small light goes over and comes back, and every time somebody up here makes a mark
    const go = T.t > 1 ? 1 : 0; T.trip += dt * go / 2.5; const leg = Math.floor(T.trip), u = ease((T.trip - leg) * 1.18), f = leg % 2 ? 1 - u : u; below.boat.position.set(hx + lerp(p0[0], p1[0], f) * SIZE, HOME_Y + .1, hz + lerp(p0[1], p1[1], f) * SIZE); below.boat.rotation.y = Math.PI / 2; if (leg > T.there && leg <= 20) { T.there = leg; const n = marks.length, g = Math.floor(n / 5), i = n % 5; if (!n || Math.abs(s - T.mark) > 16) T.mark = s + stage.speed * 2; marks.push({ x: T.x - 8.4, s: T.mark - 4 + g * 2.8, i, t: 0 }); sound("scratch", .8, n); }
  }
  function scratches(dt) { scratch.clear(); for (const m of marks) { m.t += dt; const k = ease(m.t / .35), five = m.i === 4; scratch.add(m.x + (five ? 0 : (m.i - 1.5) * .42), .05, stage.z(m.s), five ? 1.15 : .04 * (m.i - 1), 0, 0, 1.25, 1, k * (five ? 1.5 : 1.15), 1, 1, 1, .6 + 1.6 * Math.exp(-m.t * 1.5)); } if (marks.length && stage.s > marks.at(-1).s + 60) marks.length = 0; scratch.done(); }

  // ---- the sun comes up as far as you pull it
  let dawn = 0, dawnTo = 0;
  const sunK = s => Math.max(dawn, smooth(SUN[1] - 90, SUN[1] + 90, s));
  // ---- and a halo with it, on a cold morning: three suns, of which one is real
  U.uDogs = { value: 0 }; const dogVS = m => `in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform float uPlane; out vec2 vU; void main(){ vU=position.xy; vec3 p=(modelMatrix*vec4(position,1.)).xyz; ${m ? "p.y=2.*uPlane-p.y;" : ""} gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, dogFS = `precision highp float; in vec2 vU; out vec4 o; uniform float uDogs; void main(){ vec2 p=vU*1.35; float r=length(p), t=(r-1.)*9.; vec3 hue=mix(vec3(1.,.42,.20),mix(vec3(1.,.86,.55),vec3(.55,.75,1.),smoothstep(.2,1.4,t)),smoothstep(-.35,.5,t)); float ring=smoothstep(-.9,.0,t)*exp(-max(t,0.)*1.5), side=exp(-p.y*p.y*60.); float dog=side*exp(-pow((abs(p.x)-1.04)*9.,2.)), tail=side*exp(-max(abs(p.x)-1.04,0.)*5.)*step(1.,abs(p.x)), bar=exp(-p.y*p.y*900.)*.16*smoothstep(1.35,.2,r), pillar=exp(-p.x*p.x*700.)*exp(-abs(p.y)*2.2)*.35; o=vec4((hue*(ring*.40+dog*1.9)+vec3(.8,.9,1.)*tail*.35+vec3(1.,.8,.55)*(bar+pillar))*uDogs*smoothstep(1.,.80,max(abs(vU.x),abs(vU.y))),1.); }`;
  const dogs = raw(dogVS(0), dogFS, { blending: AdditiveBlending, transparent: true, depthWrite: false }), dogsM = raw(dogVS(1), dogFS, { blending: AdditiveBlending, transparent: true, depthWrite: false }); R.addMirror(dogs, dogsM); const halo = add(new Mesh(new PlaneGeometry(2, 2), dogs)); halo.userData.noShadow = true;
  // the first sun is a great one: it stands on the ice, and what it lights lies in the ice again
  U.uFirst = { value: 0 }; const firstFS = `precision highp float; in vec2 vU; out vec4 o; uniform float uFirst; void main(){ vec2 p=vU*3.; float r=length(p); vec3 c=mix(vec3(2.1,.50,.08),vec3(2.7,1.62,.50),smoothstep(-1.,.7,p.y)); float a=max(smoothstep(1.02,.97,r),.55*exp(-max(r-1.,0.)*1.9)*smoothstep(3.,1.4,r)); o=vec4(mix(vec3(1.6,.62,.16),c,smoothstep(1.05,.97,r)),a*uFirst); }`;
  const first = raw(dogVS(0), firstFS, { transparent: true, depthWrite: false }), firstM = raw(dogVS(1), firstFS, { transparent: true, depthWrite: false }); R.addMirror(first, firstM); const great1 = add(new Mesh(new PlaneGeometry(2, 2), first)); great1.userData.noShadow = true; let risen = stage.s > SUN[1];
  function firstSun() {
    const s = stage.s, up = s > SUN[0] - 40 && s < 11900 * M ? sunK(s) : 0, k = smooth(.04, .30, up) * smooth(11880 * M, 11520 * M, s); U.uFirst.value = k; great1.visible = k > 0;
    if (k > 0) { const q = R.camera.position, y = lerp(-.085, .095, up); great1.position.set(U.uSun.value.x, 0, U.uSun.value.z).normalize().multiplyScalar(1300); great1.position.y = 1300 * (up < 1 ? y : U.uSun.value.y / Math.hypot(U.uSun.value.x, U.uSun.value.z)); great1.position.add(q); great1.scale.setScalar(1300 * .062 * 3 * smooth(11900 * M, 11300 * M, s)); great1.lookAt(q); }
    if (!risen && up > .9) { risen = true; if (!flock.length) overhead(); sound("birds", .8); }      // and whatever slept in the snow gets up with it
  }
  function sundog() { const s = stage.s, k = smooth(11780 * M, 11960 * M, s) * smooth(12820 * M, 12600 * M, s); U.uDogs.value = k; halo.visible = k > 0; if (k > 0) { const q = R.camera.position; halo.position.copy(U.uSun.value).multiplyScalar(1300).add(q); halo.scale.setScalar(1300 * .36 * 1.35); halo.lookAt(q); } }

  // ---- a herd that stopped in the middle of a step
  const deers = lots(I.deer, 24, { shadow: true }), legs = lots(B => I.deer(B, "leg"), 96, { shadow: true }), load = lots(I.deerSnow, 24), herd = Array.from({ length: 24 }, (_, i) => { const side = i % 3 ? -1 : 1, s = HERD + (h2(i, 1) - .5) * 96; return { s, side, d: 1.5 + 9 * h2(i, 2) + (i % 4 === 0 ? 6 : 0), turn: (h2(i, 3) - .5) * .5, size: lerp(.95, 1.3, h2(i, 4)) * (i % 7 === 3 ? .66 : 1), beat: h2(i, 5) * 6.28, wake: 0, v: 0, off: 0, i }; }); let running2 = 0;
  function deer(dt) {
    deers.clear(); legs.clear(); load.clear(); const s = stage.s; if (s > HERD - 420 && s < HERD + 700) {
      if (running2 && herd.some(q => Math.abs(q.s - s) < 30)) running2 += dt; const got = ask?.kind === "herd" ? ask.got / ask.n : 0; let hoof = false;
      for (const q of herd) {
        if (!q.wake && (running2 || q.i / herd.length < got || q.s < s - 4)) { q.wake = .001; a.set(beside(q.s, q.side, q.d), white.land(beside(q.s, q.side, q.d), q.s) + 2.2, stage.z(q.s)); stage.burst(a, [.95, .97, 1], 9, 2); }
        const go = running2 && (q.s - s < 74 || q.v > 3) ? 1 : q.wake > 6 && !running2 ? .35 : 0, flee = running2 > 17 + q.i * .12 ? 1 : 0, want = go ? (running2 ? stage.speed + clamp((s + 10 + (q.i % 8) * 6 - q.s) * .35, -4, 7) + 1.6 * Math.sin(q.i) + flee * 5 : 2.2) : 0; q.v = toward(q.v, want, dt * 1.3); q.s += q.v * dt; q.off = flee ? q.off + dt * 5.5 : running2 ? toward(q.off, -.4 * q.d, dt * .5) : q.off;
        const d = q.s - s; if (d < -45 || d > 420) continue; if (q.wake) q.wake += dt; if (go) { q.beat += dt * (2.6 + q.v * 1.15); hoof ||= running2 > 0 && Math.abs(d) < 60; }
        const x = beside(q.s, q.side, q.d + q.off), y = white.land(x, q.s), h = white.heading(q.s) + q.turn * (1 - Math.min(1, q.v / 4)) + (flee ? -q.side * .6 : 0), run3 = clamp(q.v / 6), up = run3 * .30 * Math.abs(Math.sin(q.beat)), pitch = run3 * .13 * Math.sin(q.beat + .8), z = stage.z(q.s), k = q.size, cs = Math.cos(h), sn = Math.sin(h);
        deers.add(x, y + up, z, h, pitch, 0, k); const fr = 1 - ease(q.wake / .7); if (fr > 0) load.add(x, y + (fr - 1) * .8, z, h, 0, (1 - fr) * .7, k, k * Math.max(.05, fr), k);
        for (let l = 0; l < 4; l++) { const lx = (l & 1 ? .25 : -.25) * k, lz = (l < 2 ? -.8 : .9) * k, sw = q.wake ? run3 * .85 * Math.sin(q.beat + (l < 2 ? 0 : 2.3) + (l & 1) * .5) : [.35, -.25, -.4, .3][(l + q.i) % 4]; legs.add(x + lx * cs + lz * sn, y + up + 1.36 * k, z - lx * sn + lz * cs, h, sw, 0, k); }
      } if (hoof) near("hooves", .6);
    } deers.done(); legs.done(); load.done();
  }

  // ---- the great wave. You see it from a kilometre away, go through it, and then it finishes what it was doing: the crest
  // breaks off in pieces, from the middle outward, what carried it goes down after them, and the ship that hung in it sails out of the snow
  let tumble = stage.s > GREAT + 150 ? 99 : 0, split = null, named13 = false; const dust = lots(I.puff, 54, { jit: .03 }), rubble = lots(B => { B.ico([0, 0, 0], [1, .72, 1.15], 0, .24, () => PAL.ice[Math.floor(R0() * 3)], [.16, .7, 0]); B.ico([0, .5, 0], [.86, .34, .95], 0, .2, PAL.snow[0]); }, 22, { shadow: true });
  const FAR = 105, HUNG = [-52, 27, 21], WAY = 1.05;      // how much haze is held back from it far away; where in the wave the ship hangs, and how it lies in the end
  const hung = new Quaternion().setFromEuler(new Euler(.52, .9, -.42, "YXZ")), quat = new Quaternion(), lean = new Euler(0, 0, 0, "YXZ");
  /** The wave as it was built, taken apart into its pieces, with the ice where they broke. */
  function pieces() {
    const g = ready.wave.attributes, KEYS = ["position", "nrm", "col", "mat"];
    return Array.from({ length: I.PIECES * 2 }, (_, p) => {
      seed(400 + p); const B = new Builder(); I.greatWave(B, p); const cut = B.pack(), mine = parts.flatMap((q, i) => (q === p ? [i] : [])), all = {};
      for (const key of KEYS) { const from = g[key].array, n = g[key].itemSize * 3, out = new from.constructor(mine.length * n + cut[key].length); mine.forEach((t, i) => out.set(from.subarray(t * n, t * n + n), i * n)); out.set(cut[key], mine.length * n); all[key] = out; }
      for (let i = 2; i < all.mat.length; i += 4) all.mat[i] = Math.max(all.mat[i], FAR);
      const crest = p < I.PIECES, m = stage.mesh(geometry(all), { shadow: false, mirror: !crest }), c = p % I.PIECES, out = c - (I.PIECES - 1) / 2; m.visible = false; m.rotation.order = "YXZ";
      return { m, crest, c, out, at: I.waveAt(c), back: crest && [2, 4, 7, 9].includes(c), start: 2.3 + .55 * Math.abs(out) + .4 * h2(c, 71) + (crest ? 0 : 2.0), k: 0, hit: 0 };
    });
  }
  const BLOCKS = Array.from({ length: 22 }, (_, i) => ({ side: i % 2 ? 1 : -1, x: 9 + 46 * h2(i, 61) ** 1.3, from: -62 - 30 * h2(i, 62), far: 26 + 58 * h2(i, 63), r: lerp(.7, 3.1, h2(i, 64) ** 2), start: 5.0 + 2.6 * h2(i, 65), turn: 5 * (h2(i, 66) - .5) }));
  /** One piece at so many seconds after it came loose. Crests tip over the front, or slide down the long back toward you; the rest leans after them and sinks. */
  function fallen(q, t, x, y, z) {
    const { m, at, out } = q, g = Math.max(0, t - .8); let px = 0, py = 0, pz = 0, tip = 0, roll = 0;
    if (q.crest && !q.back) { tip = Math.min(1.7, .20 * t * t); py = -9 * g * g; pz = 7 * t * t * .5; roll = .05 * t * Math.sign(out || 1); }
    else if (q.crest) { const f = Math.min(1, .055 * t * t + .02 * t), n = at.back.length - 2, u = f * n, i = Math.min(n - 1, Math.floor(u)), a0 = at.back[0], [c0, c1] = [at.back[i], at.back[i + 1]]; py = lerp(c0[1], c1[1], u - i) - a0[1]; pz = lerp(c0[2], c1[2], u - i) - a0[2]; tip = -.62 * ease(t / 1.4) - .10 * Math.sin(t * 5); roll = .10 * Math.sin(t * 3 + q.c); py -= 24 * ease((f - .72) / .28); }
    else { const shake = t < 0 ? 0 : .25 * Math.sin(t * 40 + q.c) * smooth(1, 0, t); py = -2.7 * Math.max(0, t) ** 2 + shake; tip = .035 * t * t * .5; roll = -.018 * t * t * clamp(out * .5, -1, 1); }
    // turned about the place where it broke off, or its foot
    const by = q.crest ? at.y : 0, bz = q.crest ? at.z : 0; quat.setFromEuler(e.set(tip, 0, roll)); a.set(-at.x, -by, -bz).applyQuaternion(quat); m.quaternion.copy(quat); m.position.set(x + at.x + a.x + px, y + by + a.y + py, z + bz + a.z + pz); return py;
  }
  stage.along((s0, s1) => (GREAT >= s0 && GREAT < s1 ? [{ s: GREAT, i: 0 }] : []), { ahead: 2100, behind: 480, make: () => ["wave", "tunnel", "ship"].map(k => { const m = stage.mesh(ready[k]), h = m.geometry.attributes.mat.array; if (k !== "tunnel") for (let i = 2; i < h.length; i += 4) h[i] = Math.max(h[i], FAR); return m; }), drop: t => { t.forEach(m => stage.remove(m)); split?.forEach(q => stage.remove(q.m)); split = null; }, tick(t, p, D) {
    const nearer = D < 330 ? D : 330 + 190 * (1 - Math.exp(-(D - 330) / 800)), size = D < 330 ? 1 : Math.pow(nearer / D, .62), x = lerp(white.centre(stage.s + nearer), white.centre(GREAT), D < 330 ? 1 : smooth(520, 330, D)), y = Y(GREAT) - 1.5 * smooth(330, 900, D), z = stage.z(stage.s + nearer), [whole, tunnel, sail] = t;
    for (const m of t) { m.position.set(x, y, z); m.scale.setScalar(size); m.userData.noShadow = D > 330; } whole.visible = tumble < 2; tunnel.visible = D < 700 && tumble < 6; sail.visible = D < 1500;
    const free = ease((tumble - 6) / 7), rock = tumble > 5.6 ? Math.exp(-(tumble - 5.6) * .42) : 0; sail.position.set(x + lerp(HUNG[0], -34, free) * size, y + (tumble > 5 ? Math.max(.5 + 1.4 * rock * Math.sin(tumble * 2.1), HUNG[1] - 4.5 * (tumble - 5) ** 2) : HUNG[1] * size), z + lerp(HUNG[2] * size, -112, free));
    sail.quaternion.copy(hung); if (tumble > 5) sail.quaternion.slerp(quat.setFromEuler(lean.set(.10 * rock * Math.sin(tumble * 1.7), WAY, .30 * rock * Math.sin(tumble * 2.3))), ease((tumble - 5) / 1.6)); if (tumble > 7.5) { a.set(0, 5.5, 8.5).applyQuaternion(sail.quaternion).add(sail.position); halos.add(a.x, a.y, a.z, 5, WARM, .8 * ease((tumble - 7.5) / 1.5)); }
    if (tumble && tumble < 90 && !split) split = pieces();
    if (split) for (const q of split) {
      const f = tumble - q.start, m = q.m; if (tumble < 2 || q.hit) { m.visible = false; continue; } m.visible = true; const py = fallen(q, Math.max(0, f), x, y, z); if (q.c === (I.PIECES - 1) / 2 && !q.crest) tunnel.position.y = y + py;
      if (f > 0 && !q.k) { q.k = 1; if (q.crest) { sound("crack", .9 - .1 * Math.abs(q.out)); shake = Math.max(shake, .8); for (let i = 0; i < 9; i++) stage.drop(x + q.at.x + rnd(-16, 16), y + q.at.y + rnd(0, 14), z + q.at.z + rnd(-14, 6), rnd(-4, 4), rnd(0, 9), rnd(-9, 2), rnd(.5, 1.7), i % 3 ? [.95, .98, 1] : [.6, .92, .98], rnd(1.2, 2.2), .2, 9); } }
      if (py < (q.back ? -58 : -74)) { q.hit = 1; m.visible = false; if (q.back) shake = Math.max(shake, .7); }
    }
    // snow: it stands up behind the ridge where the pieces land, and then rolls over the ice toward you
    dust.clear(); if (tumble && tumble < 20) for (let i = 0; i < 54; i++) {
      const up = i < 24, t0 = clamp((tumble - (up ? 3.8 + 3.6 * h2(i, 80) : 5.2 + 4 * h2(i, 80))) / (up ? 5.6 : 8.5)); if (t0 <= 0 || t0 >= 1) continue; const r = (up ? 13 + 15 * h2(i, 83) : 8 + 17 * h2(i, 83)) * Math.sqrt(t0) * smooth(1, .55, t0), w = h2(i, 81) - .5;
      if (up) dust.add(x + w * 230, y + 98 * Math.sin(Math.min(1, t0 * 1.25) * 1.5708) * h2(i, 82) ** .5 - 95 * t0 ** 2.4, z + 30 + 20 * h2(i, 84), i, 0, 0, r, r * 1.2, r, 1, 1, 1.02, 1); else dust.add(x + w * 250, y + r * .34 + 9 * Math.sin(t0 * 2.6) * h2(i, 82), z + 6 - 150 * ease(t0 * .75) * (.35 + .65 * h2(i, 84)), i, 0, 0, r * 1.15, r * .8, r, 1, 1, 1.02, 1);
    } dust.done();
    // blocks that skid past on both sides, slower and slower
    rubble.clear(); if (tumble) BLOCKS.forEach((q, i) => { const f = tumble - q.start; if (f <= 0) return; const go = 1 - Math.exp(-f * .55), zz = z + q.from - q.far * go, s = stage.s - (zz - stage.z(stage.s)), xx = Math.min(150, q.x + 14 * go) * q.side; rubble.add(white.path(s) + xx, y + 1.5 + q.r * .28 + 2.2 * Math.max(0, Math.sin(f * 5)) * Math.exp(-f * 1.5), zz, q.turn * go * 3, 0, .16 * (h2(i, 67) - .5), q.r * ease(f * 3)); if (f < 4 && Math.random() < .10) stage.drop(white.path(s) + xx, y + 1.6, zz, rnd(-2, 2), rnd(1, 4), rnd(-7, -1), rnd(.12, .4), [.92, .98, 1], .9, .2, 8); }); rubble.done();
  } });
  function topple(dt) { if (tumble && tumble < 90) { if (tumble < 2.6 && tumble + dt >= 2.6) { sound("avalanche", 1); shake = 1.6; } if (tumble < 9 && tumble + dt >= 9) { sound("bell", .8, 3); } tumble += dt; if (tumble > 20 && !(tumble < 34 && told("white-14b"))) { tumble = 90; stage.behind = null; } } else if (!tumble && stage.s > GREAT + 132) { if (stage.s < GREAT + 180) { tumble = .001; stage.behind = 390; sound("groan", 1); } else tumble = 99; } }

  // ---- small whales with a horn. They were in the air when it stopped, and they would like to finish
  const leapers = lots(narwhal, 18, { shadow: true }), crowns = lots(B => I.crown(B, [0, 0, 0], 1.7, 1.5), 36), pods = [];
  function jump(dt) {
    const s = stage.s; if (podAt === null || Math.abs(s - podAt) > 30) { podAt = s; for (const p of PODS(s - 40, s + 330)) if (!pods.some(q => q.id === p.i)) for (let i = 0; i < 2; i++) pods.push({ id: p.i, s: p.s + i * 9 + 4 * h2(p.i, i), side: (p.i + i) % 2 ? 1 : -1, d: 7.6 + 5 * h2(p.i, i + 5), t: lerp(.30, .66, h2(p.i, i + 9)), wake: 0, left: p.i > 2 ? 4 : 2, free: p.i > 2, size: lerp(.85, 1.15, h2(p.i, i + 3)) }); }
    leapers.clear(); crowns.clear(); const LONG = 9, HIGH = 3.5;
    for (let i = pods.length - 1; i >= 0; i--) {
      const q = pods[i], d = q.s - s; if (d < -45 || q.left <= 0) { pods.splice(i, 1); continue; } if (d > 330) continue;
      if (!q.wake && d < (q.free ? 70 : 10)) { q.wake = .001; sound("splash", .3); } if (q.wake) { q.wake += dt; q.t += dt * .62; }
      const x = X(q.s, q.side, q.d), z = stage.z(q.s), fr = q.wake && !q.free ? 1 - ease(q.wake / .6) : q.wake ? 0 : 1;
      if (q.t > 1.06) { q.left--; q.t = -.5 - .4 * Math.random(); q.s += LONG + 6 + (q.free ? stage.speed * 1.1 : 2); a.set(x, .1, z - LONG / 2); stage.burst(a, [.88, .98, 1], 16, 3.4); if (Math.abs(d) < 60) sound("splash", .5); continue; }
      if (fr > 0) for (const e2 of [-1, 1]) crowns.add(x, Y(q.s) - .02, z + e2 * LONG / 2, q.id + e2, 0, 0, q.size * (e2 > 0 ? .9 : .7), q.size * fr * (e2 > 0 ? 1.2 : .7), q.size * (e2 > 0 ? .9 : .7));
      if (q.t > 0) { const u = q.t * 2 - 1; leapers.add(x, Y(q.s) + HIGH * (1 - u * u) - .5, z - u * LONG / 2, 0, -Math.atan(u * 4 * HIGH / LONG) * 1, .12 * q.side, q.size); if (q.wake && Math.random() < dt * 20) stage.drop(x + rnd(-.4, .4), Y(q.s) + HIGH * (1 - u * u) - .8, z - u * LONG / 2 + rnd(-2, 2), 0, -1, 0, rnd(.04, .1), [.9, 1, 1], 1, 0); }
    } leapers.done(); crowns.done();
  } let podAt = null;

  // ---- the edge, and what is past it
  const over = lots(I.puff, 90, { jit: .03 }), FLOES = [[60, -34, -4, 13], [95, 44, 8, 9], [150, -72, 14, 17], [190, 66, -20, 15], [250, -88, -28, 20], [330, 98, 20, 24], [420, -124, 4, 30]], floes = []; let off = 0, sag = 0, carried = 0, lift = 0;
  const CLOUDS = Array.from({ length: 86 }, (_, i) => { const q = 70 + 1300 * h2(i, 1) ** 1.5, tall = i % 9 === 0; return { s: EDGE + q, x: (h2(i, 2) - .5) * (260 + q * 2.1), y: -(tall ? 30 : 58) - 40 * h2(i, 3) - q * .02, k: (tall ? 46 : 26) * lerp(.7, 1.5, h2(i, 4)) * (1 + q / 900), turn: h2(i, 5) * 6 }; });
  function edge(dt) {
    const s = stage.s, d = EDGE - s, x0 = white.centre(EDGE); over.clear(); if (d < 1100) {
      const y0 = Y(EDGE); for (const c of CLOUDS) over.add(x0 + c.x + 3 * Math.sin(stage.time * .05 + c.turn), y0 + c.y, stage.z(c.s), c.turn, 0, 0, c.k, c.k * .72, c.k, 1, .97, .97, .6);
      if (!floes.length) FLOES.forEach(([q, x, y, r], i) => { seed(200 + i); const m = stage.mesh(B => I.floe(B, r)); m.userData.noMirror = true; floes.push({ m, s: EDGE + q, x: x0 + x, y: y0 + y, i }); }); for (const f of floes) { f.m.position.set(f.x, f.y + 1.6 * Math.sin(stage.time * .23 + f.i * 2), stage.z(f.s)); f.m.rotation.set(.04 * Math.sin(stage.time * .2 + f.i), f.i * 1.3 + stage.time * .012, .05 * Math.sin(stage.time * .17 + f.i)); f.m.userData.noShadow = true; }
      if (d < 150 && !flock.length && d > 20) { overhead(); sound("birds", .8); }
      if (d < -.5 && !off) { off = .001; sag = 1; sound("rope", 1); stage.boat.group.updateMatrixWorld(); } if (off) off += dt;
    } over.done();
    // for a moment there is nothing under you. Then the rope runs straight, the other way
    const fall = off ? -3.4 * Math.sin(Math.PI * clamp(off / 2.6)) * (1 - ease((off - 1.2) / 1.4)) : 0; if (off > 1.15 && !carried) { carried = .001; sound("lifted", 1); stage.hum(.8); ringOut(1.6); halos.add(moon.pos.x, moon.pos.y, moon.pos.z, 20, WARM, .8); } if (carried) carried += dt; lift = fall + (carried ? 7.5 * ease((carried - .2) / 9) + .5 * Math.sin(carried * .9) * ease(carried / 3) : 0);
  }

  // ---- small things that let go where she passes
  let drip = 0; function drips(dt) { const s = stage.s, kind = kindAt(s), wet = (kind === "waves" ? 5 : kind === "bergs" ? 6 : kind === "harbour" ? 3 : kind === "ridges" ? 3 : 0) * (s > SUN[1] ? 2.4 : 1); if (stage.speed < .5 || !wet) return; if ((drip += dt * wet) > 1) { drip -= 1; const side = Math.random() < .5 ? -1 : 1, d = rnd(5.5, 12), y = rnd(3, 6.5); for (let i = 0; i < 3; i++) stage.drop(X(s, side, d) + rnd(-.1, .1), Y(s) + y - i * .3, stage.z(s + rnd(-3, 16)), 0, 0, 0, rnd(.05, .11), [.75, .96, 1], 1.4, .3, 9); if (Math.random() < .3) sound("drip", .5, Math.floor(rnd(0, 6))); } }

  // ---- she. Towed until you know; after that she comes along by herself, and in the end it is she who pulls
  const beside2 = out => { const t = stage.time, y = stage.boat.group.rotation.y; out.copy(stage.pos).addScaledVector(stage.right, -(3.5 + moon.size * .6)).addScaledVector(stage.ahead, .4 + .5 * Math.sin(t * .23)); out.y += 1.9 + .16 * Math.sin(t * .9) - (truth?.t > 0 && truth.t < 34 ? .8 : 0); }, high = out => { const t = stage.time, k = ease(carried / 4); out.copy(stage.pos).addScaledVector(stage.ahead, lerp(4.5, 2.6, k) + .4 * Math.sin(t * .5)).addScaledVector(stage.right, .5 * Math.sin(t * .37)); out.y += lerp(5.4, 7.4, k) + .2 * Math.sin(t * 1.1); };
  const free = s => s > HERE - 60;

  // ---- the light, and where all this is seen from
  stage.tweak = m => {
    const s = stage.s; if (s > SUN[0] - 20 && s < SUN[1] + 100) { const k = sunK(s); m = named(white.light(lerp(SUN[0], SUN[1], k))); const y = Math.max(.012, lerp(-.085, .095, k)), l = Math.hypot(1, y); m.sun = [-.02 / l, y / l, -1 / l]; }
    if (m.north > .3) { const k = surge * .5 * m.north; m.sunCol = [m.sunCol[0] * (1 + k * .4), m.sunCol[1] * (1 + k * 1.2), m.sunCol[2] * (1 + k)]; } return m;
  };
  const wide = { wave: 0, storm: 0, whale: 0, back: 0, truth: 0, birds: 0, fall: 0, edge: 0, off: 0, sun: 0, cave: 0, north: 0, right: 0 };
  stage.shot = () => {
    const o = { ...white.view, off: 1.15, side: .23 + .09 * Math.sin(stage.s / 380 + 1.2), roll: shake ? .012 * shake * Math.sin(stage.time * 31) : 0 }, mix = (w, to) => { if (w > 0) for (const k in to) o[k] = lerp(o[k], to[k], w); };
    mix(wide.north, { pitch: -.05, fov: 51, high: 4.0 }); mix(wide.right, { side: .05, off: 1.7, fov: 49 }); mix(wide.birds, { pitch: -.06, fov: 52, side: .20 }); mix(wide.storm, { pitch: .03, fov: 58, high: 3.6, side: .30 }); mix(wide.whale, { pitch: -.56, high: 13, dist: 13, fov: 54, side: .22, off: .4 }); mix(wide.truth, { pitch: -clamp(Math.atan2(23 - HOME_Y, Math.max(1, homeAt(stage.s) - stage.s + 10.5)), .95, 1.38), high: 23, dist: 10.5, fov: 52, side: .04, off: 2.4 }); mix(wide.sun, { side: .25, pitch: -.085, fov: 48 }); mix(wide.wave, { fov: 57, pitch: .045, high: 3.3, side: .12 }); mix(wide.cave, { fov: 54, pitch: -.04, high: 3.6, side: .14 });
    mix(wide.back, { side: Math.PI - .28, dist: 14.5, high: 8.2, pitch: -.21, fov: 54, off: -1.4 }); mix(wide.fall, { side: Math.PI - .22, dist: 15, high: 3.6, pitch: lerp(.10, -.02, ease((tumble - 6.5) / 5)), fov: lerp(62, 46, ease((tumble - 6.5) / 5)), off: -2.4 }); mix(wide.edge, { high: 6.4, dist: 15.5, pitch: -.17, fov: 52, side: .12 }); mix(wide.off, { high: 4.8, dist: 13.4, pitch: -.12, fov: 55, side: .10, off: 1.6 });
    return o;
  };
  // most of what was left stands on the right, where neither the rower nor she is in the way: the view turns to it a little
  const pass = (at, far, near) => smooth(far, far * .6, at - stage.s) * smooth(near - 12, near, at - stage.s), last9 = s => { const k = Math.round((s - 12) / 2000); return k > 0 && k < 10 ? pass(k * 2000 + 12, 90, 6) : 0; };
  function look(dt) {
    const s = stage.s, d = BIRDS - s, u = EDGE - s, to = { wave: smooth(GREAT - 560, GREAT - 400, s) * smooth(GREAT - 70, GREAT - 120, s), birds: smooth(110, 60, d) * smooth(-90, -50, d), storm: smooth(330, 200, BOLT - s) * smooth(-10, 20, BOLT - s) * (struck > 5 ? 0 : 1), whale: deepOne ? smooth(-70, -45, deepOne.off) * smooth(80, 50, deepOne.off) : 0, truth: truth?.t > .8 && truth.t < 36 && s < HERE + 420 ? 1 : 0, back: backing > .8 ? 1 : 0, fall: tumble > .001 && (tumble < 16 || tumble < 34 && told("white-14b")) ? 1 : 0, sun: smooth(SUN[0] - 60, SUN[0], s) * smooth(SUN[1] + 260, SUN[1] + 120, s), cave: smooth(CAVE[0] - 30, CAVE[0], s) * smooth(CAVE[1], CAVE[1] - 30, s) + smooth(GREAT - 100, GREAT - 50, s) * smooth(GREAT + 104, GREAT + 80, s), edge: smooth(420, 200, u) * (off ? 0 : 1), off: off ? 1 : 0, north: smooth(.35, .8, stage.mood?.north ?? 0) * (deepOne ? 0 : 1), right: Math.max(pass(CAMP + 6, 110, 4), up2 > 0 && up2 < 13 ? 1 : pass(BALLOON, 150, 0) * (up2 > 13 ? 0 : 1), last9(s)) };
    if (deepOne) to.right = 0;
    for (const k in to) wide[k] = toward(wide[k], to[k], dt * (k === "back" || k === "fall" ? 1.6 : .9)); shake = Math.max(0, shake - dt * .7);
  }
  let backing = 0, keep = 0; function lookBack(dt) { if (ask?.kind === "yard") keep = 4.5; else keep = stage.speed > 3.5 ? 0 : Math.max(0, keep - dt); const on = keep > 0; backing = on ? backing + dt : 0; if (on && !stage.behind) { stage.behind = 430; for (const q of [small, great]) { q.behind = 430; q.at = undefined; } } else if (!on && stage.behind === 430 && wide.back < .04) { stage.behind = null; small.behind = great.behind = 70; } }

  const chips = (n, k) => { for (const q of [-1, 1]) { stage.boat.blade(q, a); for (let i = 0; i < n; i++) stage.drop(a.x + rnd(-.2, .2), Y(stage.s) + .06, a.z + rnd(-.4, .4), q * rnd(-.6, 1.4) * k, rnd(1, 3.4) * k, rnd(.5, 4.4) * k, rnd(.03, .085), i % 3 ? KNOCK : [.6, .9, 1], rnd(.6, 1.1), .25, 9); } };
  function meet(kind) { if (kind === "falls") { const f = cold.find(q => !q.wake && q.s > stage.s - 4 && q.s < stage.s + 200); if (f) wakeFall(f); } }

  return {
    tick(dt) {
      const s = stage.s, x = white.path(s), xa = white.path(s - 9) - x, xb = white.path(s - 26) - x;      // the way behind the boat, as a curve through three places
      const q = (xb / 26 - xa / 9) / 17, p = xa / 9 - q * 9; U.uTrack.value.set(p, q, 0, 0); U.uEdge.value = s > EDGE - 900 ? stage.z(EDGE) : -1e9; const m = stage.mood;
      line.position.set(R.camera.position.x, Y(s) - 4 - 260 * smooth(13500 * M, 14250 * M, s), R.camera.position.z); lights.position.set(R.camera.position.x, Y(s), R.camera.position.z); line.visible = s < 14300 * M; run += dt * .75; surge = Math.max(0, surge - dt * .45); U.uPull.value.set(run * 1.15 - .1, surge, 0, 0); const asked = ask?.kind === "north" ? .5 * ask.got / ask.n : 0; U.uNorth.value = m.north * (.75 + .5 * surge + asked + .5 * stage.boost); lights.visible = U.uNorth.value > .01;
      const clear = (s > WHALE - 420 && s < WHALE + 460) || (s > HERE - 420 && s < HERE + 500); abyss.visible = clear; abyss.position.set(stage.pos.x, s > HERE - 500 ? -84 : -34, stage.pos.z);
      stage.nextLamp = (stage.nextBig ?? 1e9) < 60 || (s > HERE - 330 && s < HERE + 480);
      if (free(s) && !off) stage.moonAt = beside2; else if (off) stage.moonAt = high; else stage.moonAt = null;
      moon.dim = clamp(1 - 1.02 / Math.max(.1, moon.bright)); quiet = s > 9150 * M && s < 10470 * M ? 1 : 0; if (!!quiet !== !!stage.quiet) { stage.quiet = !!quiet; const play = stage.play; if (play) { play.boosts = !quiet; if (quiet) { earned = play.charge; play.charge = 0; } else play.charge = Math.max(play.charge, earned); } } if (quiet && stage.play) stage.play.boosts = false;      // also for a row that begins in the quiet
      stage.hush = (s > 9900 * M && s < 10400 * M) || (s > SUN[0] && s < SUN[1]) || (s > GREAT - 80 && s < GREAT + 320);
      if (!named13 && s > GREAT - 400) { named13 = true; if (s < GREAT - 300 && !stage.o?.menu) stage.words?.call(white.markName(13), "place", 4.5, 1); }      // its name while it stands there, not when it is coming down
      if (quiet && s < 10240 * M) stage.sound?.quiet?.();
      dawn = toward(dawn, dawnTo, dt * .8); weather(dt); lamps(dt); gliding(dt); birds(dt); windows(dt); whale(dt); icefalls(dt); rings(dt); barrier(dt); telling(dt); scratches(dt); sundog(); firstSun(); deer(dt); topple(dt); jump(dt); edge(dt); drips(dt); camp(dt); lookBack(dt); look(dt);
      stage.liftBy = .23 + lift; for (const o of many) if (!o.n && o.mesh.visible) o.done();
    },
    event(name, d) {
      if (name === "drive") { glide = 0; chips(5, 1); if (stage.mood?.north > .1) { run = 0; surge = Math.max(surge, .45); } }
      if (name === "recovery") { glide = .001; front = Math.max(front, stage.s + 3); notes = 0; chips(3, .7); }
      if (name === "graded" && d.clean) { if (stage.mood?.north > .1) surge = 1; if (["needles", "flowers", "bergs", "harbour"].includes(kindAt(stage.s))) ringOut(.55); }
      if (name === "challenge") { ask = d; }
      if (name === "challengeStep") { ringOut(d.type === "rest" ? .4 : 1.2); if (d.kind === "falls") meet("falls"); if (d.kind === "wall") { crackle = 1; sound("crack", .5 + .5 * d.got / d.n); } if (d.kind === "beam") { beamTo += .26; sound("bell", .9, d.got); } if (d.kind === "needles") sound("chime", 1, d.got); if (d.kind === "flowers") sound("chime", .6, d.got); if (d.kind === "bolt") { flash = .5; sound("thunder", .16 + .06 * d.got); } if (d.kind === "sun") { dawnTo = d.got / d.n; sound("bloom", .9, d.got); } if (d.kind === "herd") sound("hoof", .7, d.got); if (d.kind === "north") surge = 1.6; }
      if (name === "challengeDone" || name === "challengeOver") { const won = name === "challengeDone", k = d.kind; if (ask === d) ask = null; if (k === "bolt" && won) strike(); if (k === "beam" && won) { beamGo = 1; sound("bell", 1, 7); } if (k === "herd") { running2 = won || d.got ? .001 : 0; if (running2) sound("herd", 1); } if (k === "sun" && won) { dawnTo = 1; sound("warmth", 1); } if (k === "whale" && won) sound("whale", 1); if (k === "north" && won) surge = 2.4; if (k === "wall" && won) crackle = 1.4; if ((k === "needles" || k === "flowers") && won) { ringOut(2.4); sound("chime", 1, 9); } }
      if (name === "beat" && d.do === "truth") { if (!truth) makeTruth(); truth.t = 0; }
      if (name === "enter" && d && d.metres * M >= HERE - 4 && d.metres * M < HERE + 90) { if (!truth) makeTruth(); truth.again = 4; truth.t = -1; }      // from the beat on: also in a second row, after one that was ended here
      if (name === "boost") surge = 2;
      if (name === "rebase") { for (const f of flock) f.p.z += d; wave.z += d; }
    },
    dispose() {
      for (const m of own) { m.removeFromParent(); m.geometry.dispose(); } for (const m of many) m.dispose(); for (const f of floes) stage.remove(f.m); for (const m of metal) { m.removeFromParent(); m.geometry.dispose(); } if (deepOne) { deepOne.m.removeFromParent(); deepOne.m.geometry.dispose(); } dropTruth(); stage.remove(line); for (const m of mats) m.dispose();
      U.uReach.value.set(0, 0, 0, 1); U.uWave.value.set(0, 1, 0, 0); U.uFlash.value = 0; U.uSunIn.value = 1; if (carried) stage.hum(0); stage.quiet = stage.hush = false; stage.nextLamp = false; stage.behind = null; near("wind", 0); near("waterfall", 0);
    },
  };
}
