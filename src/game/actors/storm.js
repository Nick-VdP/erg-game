// The Storm: the paint of the clouds, she who carries you, and everything that flies.
import { AdditiveBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, NormalBlending, PlaneGeometry, Quaternion, Vector3, Vector4 } from "../../../lib/three.module.min.js";
import { clamp, h2, lerp, seed, smooth } from "../maths.js";
import { UNITS_PER_METRE as M } from "../course.js";
import storm, * as W from "../worlds/storm.js";
import { door } from "../worlds/storm-clouds.js";
import * as T from "../worlds/storm-models.js";
import { telling } from "./told.js";
const { END, EDGE, floorAt, look, nimbi } = W;

// ---- the paint. Solid things as everywhere; whatever has a height in its cloud (mat.w above 0) is lit like cloud:
// light goes a little way in, the belly has a colour of its own, edges against the sun shine, and lightning shows from within.
const CLOUD = `uniform vec4 uFar; uniform vec3 uBelly; uniform vec4 uBolt[4]; uniform vec4 uBoltR; uniform vec3 uBoltCol; uniform vec4 uMist; uniform float uBase;
vec3 bolts(vec3 p,vec3 n){ float k=0.; for(int i=0;i<4;i++){ if(uBolt[i].w<=0.) continue; vec3 q=p-uBolt[i].xyz; float d=length(q)/uBoltR[i]; k+=uBolt[i].w*exp(-d*d)*(.6+.4*dot(n,normalize(q))); } return uBoltCol*k; }
vec3 cloud(vec3 p,vec3 n,vec3 v,float ao,float h,vec3 C){ float a=dot(n,uSun), s=a>-.45?mix(.16,1.,sunlit(p,n)):0., w=clamp((a+.34)/1.34,0.,1.); vec3 up=uSky[2]*.55+uSky[3]*.45, hz=uSky[0]*.6+uSky[1]*.4;
  vec3 L=uSunCol*(w*w*s*.46*mix(.34,1.,ao)+.06*smoothstep(-.6,.7,a)*ao);      // the light goes round the edge a little, shadows are never hard, and creases stay blue
  L+=(mix(uBelly,up*.62+hz*.22,smoothstep(-.55,.95,n.y+h*.4-.2))*uAmb)*mix(.40,1.,ao)*mix(.66,1.,h);
  float toSun=max(dot(-v,normalize(vec3(uSun.x,uSun.y*.6,uSun.z))),0.), rim=pow(1.-max(dot(n,v),0.),2.2); L+=uSunCol*rim*toSun*toSun*(.10+.55*h)*.62;
  vec3 q=uLamp.xyz-p; float d2=dot(q,q); L+=uLampCol.rgb*uLamp.w*max(dot(n,normalize(q))*.6+.4,0.)*(.7/(1.2+d2*.07)+.05*exp(-d2*.0012));
  q=uLamp2.xyz-p; d2=dot(q,q); L+=uLampCol2.rgb*uLamp2.w*max(dot(n,normalize(q))*.6+.4,0.)/(1.2+d2*uLampCol2.w);
  L/=1.+.27*dot(L,vec3(.3,.6,.1));      // even in full sun a cloud keeps its shape
  L+=bolts(p,n)*(.45+.55*h)+vec3(.75,.85,1.1)*uFlash*(.5+.5*n.y); return C*L; }
// large soft patches of light and shade, drawn out by the wind, across the single triangles: that is what tells a wall of cloud from a wall of rock
vec3 drawn(vec3 p,vec3 n){ vec3 q=vec3(p.x,p.y,uBase-p.z); float w=1.6*sin(q.x*.031+q.z*.017)+1.1*sin(q.z*.047-q.x*.013), a=sin(q.y*.155+w+.6*sin(q.z*.09+q.x*.06)), b=sin(q.z*.052+q.x*.045+1.7*sin(q.y*.06+q.z*.021)); return mix(vec3(1.),mix(vec3(.60,.66,.94),vec3(1.12,1.07,1.),smoothstep(-1.15,1.2,a+.9*b)),.85-.34*smoothstep(.45,.95,abs(n.y))); }
vec3 air(vec3 c,vec3 p,float keep){ vec3 d=p-uCam; float l=length(d); d/=l; c=haze(c,p,keep); float near=step(keep,.3), m=uMist.z*exp(-max(p.y-uMist.x,0.)/uMist.y)*smoothstep(30.,150.,l)*near; c=mix(c,mix(uSky[0],uBelly,.45),m); return mix(c,sky(d),smoothstep(400.,486.,l)*near); }`;
const vs = inst => R => `in vec3 position; in vec3 nrm; in vec4 col,mat; ${inst ? "in mat4 instanceMatrix; in vec4 tint;" : ""} uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND}
out vec3 vP; flat out vec3 vN; out vec3 vC; out vec4 vM; out float vA; ${inst ? "flat out vec4 vT;" : ""}
void main(){ mat4 m=modelMatrix${inst ? "*instanceMatrix" : ""}; vec3 p=(m*vec4(position,1.)).xyz; vP=p; vN=normalize(mat3(m)*nrm); vC=col.rgb*col.rgb; vA=col.a; vM=vec4(mat.x*8.,mat.y,mat.z,mat.w); ${inst ? "vT=tint;" : ""} p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const fs = inst => R => R.COMMON + CLOUD + `in vec3 vP; flat in vec3 vN; in vec3 vC; in vec4 vM; in float vA; ${inst ? "flat in vec4 vT;" : ""} out vec4 o;
void main(){ vec3 n=normalize(vN), v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; vec3 C=vC${inst ? "*vT.rgb" : ""}, c;
  if(vM.w>.05){ c=cloud(vP,n,v,vA,(vM.w-.1)/.9,C*drawn(vP,n)); float e=1.-max(dot(n,v),0.); c=mix(c,sky(-v)*1.05,.42*e*e*e); }      // where it turns away from you its edge goes over into the air

  else { c=C*(light(vP,n,vA)+bolts(vP,n)*.6); if(vM.y>0.){ vec3 r=reflect(-v,n); c+=sky(r)*vM.y*(.05+.5*pow(1.-max(dot(n,v),0.),4.)); } }
  c=mix(c,c*vec3(.34,.46,.72),uFar.w*smoothstep(uFar.z+75.,uFar.z+45.,vP.y)); c+=C*vM.x${inst ? "*vT.a" : ""}; o=vec4(air(c,vP,vM.z),1.); }`;
// Two endless floors, far away: the sea of clouds out to the horizon (uFar: its height, how whole it is) and, under it, the dark sea.
const FLOOR = `in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform float uBase; uniform vec4 uFar; ${""}`;
const farVS = R => `${FLOOR} ${R.BEND} out vec3 vP; out float vH;
void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vec2 q=vec2(p.x,uBase-p.z); float d=length(p.xz-uCam.xz), a=abs(sin(q.x*.021+sin(q.y*.013)*1.9)), b=abs(sin(q.y*.024+sin(q.x*.011+2.)*2.1)), c=sin(q.x*.006+1.)*sin(q.y*.0071); vH=clamp(.15+.5*a*b+.3*c,0.,1.); float e=abs(sin(q.x*.067+sin(q.y*.05)*1.3)*sin(q.y*.071+sin(q.x*.043)*1.2)); vH=clamp(vH*.75+.35*e,0.,1.); p.y=uFar.x+(a*b-.4)*17.+c*14.+e*9.-26.*smoothstep(520.,380.,d); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const farFS = R => R.COMMON + CLOUD + `in vec3 vP; in float vH; out vec4 o;
void main(){ vec2 q=vec2(vP.x,uBase-vP.z); float open=length(vP.xz-uCam.xz)-290.-uMist.w*(1.+.13*sin(q.x*.021+1.5*sin(q.y*.013))+.09*sin(q.y*.037+q.x*.019)+.03*sin(q.x*.11+q.y*.07)); if(open<0.) discard; if(uFar.y<.99){ float t=.5+.28*sin(q.x*.017+sin(q.y*.011)*2.)+.22*sin(q.y*.021+sin(q.x*.014)*2.); if(t>uFar.y*1.05) discard; } vec3 d=vP-uCam; float l=length(d); d/=l; vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(n.y<0.) n=-n; n=normalize(n+vec3(0.,1.5,0.)); vec3 c=cloud(vP,n,-d,.55+.45*vH,vH,vec3(.93)); c+=c*1.4*step(1.,uMist.w)*exp(-open*.045); c=haze(c,vP,0.); o=vec4(mix(c,sky(d),smoothstep(750.,1500.,l)),1.); }`;
const deepVS = R => `${FLOOR} ${R.BEND} out vec3 vP; void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vec2 q=vec2(p.x,uBase-p.z); p.y=uFar.z+3.2*sin(q.x*.09+uTime*.5+sin(q.y*.05))+2.6*sin(q.y*.12-uTime*.4+q.x*.03); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const deepFS = R => R.COMMON + CLOUD + `in vec3 vP; out vec4 o; uniform vec3 uDeep; void main(){ vec3 d=vP-uCam; float l=length(d); d/=l; vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(n.y<0.) n=-n; vec3 r=reflect(d,normalize(vec3(n.x*.8,1.,n.z*.8))); float f=.06+.6*pow(1.-max(-d.y,0.),3.); vec3 c=uDeep*(.6+.6*max(n.x*uSun.x+n.z*uSun.z,0.)+.25*n.y); c=mix(c,sky(vec3(r.x,abs(r.y)+.03,r.z)),f*.55); c+=uSunCol*pow(max(dot(r,normalize(vec3(uSun.x,uSun.y+.1,uSun.z))),0.),26.)*.55; c+=bolts(vP,n)*.12; c*=mix(vec3(1.),vec3(.10,.17,.32),uFar.w); vec3 h=haze(c,vP,.25+.6*uFar.w); o=vec4(mix(h,sky(d),smoothstep(700.,1500.,l)),1.); }`;
/** Rain that falls from a cloud, seen from afar. at: x, top, z, how wide. fall: how long, slant, strength, a number of its own. */
const rainVS = R => `in vec3 position; in vec4 at,fall; uniform mat4 viewMatrix,projectionMatrix; ${R.BEND} out vec2 vU; out vec3 vP; flat out vec2 vK; void main(){ vec3 r=normalize(vec3(uCam.z-at.z,0.,at.x-uCam.x)); vU=position.xy; float h=.5-.5*position.y; vec3 p=vec3(at.x,at.y-h*fall.x,at.z)+r*position.x*at.w*(1.-.18*h)+vec3(1.,0.,.25)*fall.y*h; vP=p; vK=fall.zw; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const rainFS = R => R.COMMON + CLOUD + `in vec2 vU; in vec3 vP; flat in vec2 vK; out vec4 o; float h1(float x){ return fract(sin(x*91.7)*437.58); }
void main(){ float x=vU.x*17.+vK.y*30., i=floor(x), f=fract(x), run=fract(vU.y*1.4+uTime*(.55+.3*h1(i))+h1(i+3.)); float s=mix(h1(i),h1(i+1.),smoothstep(0.,1.,f)); float a=(.35+.65*s)*(.72+.28*smoothstep(.2,.6,run)*smoothstep(1.,.8,run)); a*=smoothstep(1.,.45,abs(vU.x))*smoothstep(1.,.8,vU.y)*smoothstep(-1.,-.2,vU.y)*vK.x; vec3 d=normalize(vP-uCam); float g=pow(max(dot(d,normalize(vec3(uSun.x,uSun.y*.4,uSun.z))),0.),4.); vec3 c=mix(uBelly*1.1+uSky[1]*.35,uSky[0]*1.05+uSunCol*.10,.25+.6*g+.2*s)+bolts(vP,vec3(0.,0.,1.))*.35; o=vec4(c,a*.72); }`;
/** Small things in the air around the viewer: rain, ice that glitters, seeds. uAir: how many of them show, how long, how bright, how round (0: streaks). */
const airVS = R => `in vec3 position; in vec4 seed; uniform mat4 viewMatrix,projectionMatrix; uniform vec4 uAir; uniform vec3 uGo,uAirAt; ${R.BEND} out vec2 vU; out float vK; void main(){ vU=position.xy; if(seed.w>uAir.x){ gl_Position=vec4(2.,2.,2.,1.); return; } vec3 b=vec3(26.,18.,34.), p=(fract(seed.xyz-uAirAt/b)-.5)*b; p.z-=13.; float l=length(p); p+=uCam; vec4 e=viewMatrix*vec4(p,1.); vec3 g=mat3(viewMatrix)*uGo; vec2 u=normalize(g.xy+vec2(.0001,0.)); float w=mix(.012,.055,uAir.w)*(.6+.8*fract(seed.w*77.)); e.xy+=u*position.y*mix(uAir.y,w,uAir.w)+vec2(u.y,-u.x)*position.x*w; vK=smoothstep(1.5,4.,l)*smoothstep(17.,11.,l)*mix(1.,.25+.75*pow(.5+.5*sin(uTime*(2.+5.*fract(seed.w*31.))+seed.w*200.),6.),uAir.w); gl_Position=projectionMatrix*e; }`;
const airFS = `precision highp float; in vec2 vU; in float vK; uniform vec4 uAir; uniform vec3 uAirCol; out vec4 o; void main(){ float r=mix((1.-abs(vU.x))*(1.-vU.y*vU.y),max(0.,1.-length(vU)),uAir.w); o=vec4(uAirCol*uAir.z*vK*r,1.); }`;

/** Whatever has wings. mat.w is how far out on a wing a corner lies. */
const wingVS = R => `in vec3 position; in vec4 col,mat; in vec4 place,turn,beat; uniform mat4 viewMatrix,projectionMatrix; ${R.BEND} out vec3 vP; out vec3 vC; flat out float vG;
vec3 spin(vec3 p){ float a=turn.z,c=cos(a),s=sin(a); p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c); a=turn.y;c=cos(a);s=sin(a); p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c); a=turn.x;c=cos(a);s=sin(a); p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s); return p; }
void main(){ float w=mat.w<.02?0.:mat.w, f=sin(turn.w-w*1.0)*beat.y; vec3 p=position; p.y+=w*f*(.55+.45*w)*1.25; p.x*=1.-.30*w*abs(f); vC=col.rgb*col.rgb; vG=mat.x*8.*beat.z; p=spin(p)*place.w+place.xyz; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const wingFS = R => R.COMMON + CLOUD + `in vec3 vP; in vec3 vC; flat in float vG; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))), v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; vec3 L=light(vP,n,1.)+bolts(vP,n)*.8+uSunCol*.10*max(dot(-v,uSun),0.)+uBelly*.35; o=vec4(air(vC*L+vC*vG,vP,.12),1.); }`;
const bowVS = R => `in vec3 position; in vec4 at; in vec2 arc; uniform mat4 viewMatrix,projectionMatrix; ${R.BEND} out float vA; out float vR; flat out vec2 vK; void main(){ vA=abs(position.x); vR=position.y*.5+.5; vK=arc; float a=position.x*3.14159, r=at.w*(1.+.075*position.y); vec3 p=at.xyz+vec3(sin(a)*r,cos(a)*r,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const bowFS = `precision highp float; in float vA,vR; flat in vec2 vK; out vec4 o; void main(){ float u=vR; vec3 c=clamp(abs(fract(vec3(.78,.44,.11)-u*.80)*6.-3.)-1.,0.,1.); c=mix(c,vec3(dot(c,vec3(.33))),.15); o=vec4(c*1.35,vK.y*.62*smoothstep(0.,.18,u)*smoothstep(1.,.82,u)*(vK.x>=1.?1.:1.-smoothstep(vK.x-.10,vK.x,vA))); }`;
const beamVS = R => `in vec3 position; in vec4 at,to; uniform mat4 viewMatrix,projectionMatrix; ${R.BEND} out vec2 vU; flat out float vK; void main(){ float u=position.y*.5+.5; vec4 a=viewMatrix*vec4(at.xyz,1.), b=viewMatrix*vec4(to.xyz,1.), e=mix(a,b,u); vec2 d=normalize(b.xy-a.xy+vec2(.001,0.)); e.xy+=vec2(-d.y,d.x)*position.x*mix(.7,13.,u); vU=vec2(position.x,u); vK=to.w; gl_Position=projectionMatrix*e; }`;
const beamFS = `precision highp float; in vec2 vU; flat in float vK; out vec4 o; void main(){ float a=pow(1.-abs(vU.x),1.6)*pow(1.-vU.y,1.5)*vK; o=vec4(vec3(1.,.84,.50)*a*.62,1.); }`;
const spriteVS = R => `in vec3 position; in vec4 at; in vec2 life; uniform mat4 viewMatrix,projectionMatrix; ${R.BEND} out vec2 vU; flat out vec2 vK; void main(){ vU=position.xy; vK=life; vec4 e=viewMatrix*vec4(at.xyz,1.); e.xy+=position.xy*at.w*vec2(.55,1.); gl_Position=projectionMatrix*e; }`;
const spriteFS = `precision highp float; in vec2 vU; flat in vec2 vK; uniform float uTime; out vec4 o; float h1(float x){ return fract(sin(x*91.7+vK.y*50.)*437.58); }
void main(){ vec2 p=vU; float top=smoothstep(.62,.0,length((p-vec2(0.,.42))*vec2(1.,1.5))); float x=p.x*9./(.55+.45*smoothstep(-1.,.5,p.y)), i=floor(x), f=fract(x)-.5; float len=.25+.75*h1(i), thread=smoothstep(.34,.0,abs(f+.16*sin(p.y*9.+i*2.)))*smoothstep(-len,-len+.7,p.y)*smoothstep(.75,.35,p.y)*smoothstep(.62,.25,abs(p.x)); vec3 c=mix(vec3(.45,.18,1.),vec3(1.,.16,.22),smoothstep(-.7,.4,p.y)); o=vec4(c*(top*.75+thread*.8)*vK.x*(1.-smoothstep(.8,1.,length(p))),1.); }`;

export default function (stage) {
  const { R, halos } = stage, U = R.U, a = new Vector3(), b = new Vector3(), c = new Vector3(), k3 = new Vector3(), m4 = new Matrix4(), q4 = new Quaternion(), up = new Vector3(0, 1, 0), val = v => ({ value: v }), sound = (name, k = 1, n) => stage.sound?.play?.(name, k, n);
  Object.assign(U, { uBelly: val(new Vector3(.4, .4, .6)), uBolt: val([0, 1, 2, 3].map(() => new Vector4(0, 0, 0, 0))), uBoltR: val(new Vector4(34, 34, 34, 34)), uBoltCol: val(new Vector3(2.7, 1.7, .62)), uMist: val(new Vector4(0, 12, .5, 0)), uBase: val(0), uFar: val(new Vector4(0, 1, -150, 0)), uDeep: val(new Vector3(.02, .06, .10)), uAir: val(new Vector4(0, .6, 1, 0)), uGo: val(new Vector3(0, -1, 0)), uAirAt: val(new Vector3()), uAirCol: val(new Vector3(1, 1, 1)) });
  const paint = R.storm ??= (() => {      // made once, however often you come here
    const mat = i => R.raw(vs(i)(R), fs(i)(R)), over = { transparent: true, depthWrite: false }, add = { ...over, blending: AdditiveBlending }, p = { solid: mat(0), inst: mat(1), far: R.raw(farVS(R), farFS(R)), deep: R.raw(deepVS(R), deepFS(R)), rain: R.raw(rainVS(R), rainFS(R), { ...over, blending: NormalBlending }), air: R.raw(airVS(R), airFS, add), wings: R.raw(wingVS(R), wingFS(R)), bow: R.raw(bowVS(R), bowFS, { ...over, blending: NormalBlending }), beam: R.raw(beamVS(R), beamFS, add), sprite: R.raw(spriteVS(R), spriteFS, add) };
    const shade = i => R.raw(`in vec3 position; ${i ? "in mat4 instanceMatrix;" : ""} uniform mat4 modelMatrix,viewMatrix,projectionMatrix; void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix${i ? "*instanceMatrix" : ""}*vec4(position,1.); }`, "precision highp float; out vec4 o; void main(){ o=vec4(1.); }"); R.addDepth(p.solid, shade(0)); R.addDepth(p.inst, shade(1)); return p;
  })();
  stage.landMat = paint.solid;
  const mine = [], keep = m => { mine.push(m); return m; }, here = stage.kinds = {};
  /** Many of one thing: fields = { name: numbers per thing }. */
  function many(geometry, count, fields, mat, scene = R.world) {
    const g = new InstancedBufferGeometry(); for (const k in geometry.attributes) if (k !== "uv" && k !== "normal") g.setAttribute(k, geometry.attributes[k]); g.setIndex(geometry.index ?? null);
    for (const k in fields) { const at = new InstancedBufferAttribute(new Float32Array(count * fields[k]), fields[k]); at.setUsage(DynamicDrawUsage); g.setAttribute(k, at); }
    g.instanceCount = 0; const m = keep(stage.mesh(g, { mat, shadow: false, mirror: false, scene })); m.userData.at = g.attributes; m.userData.most = count; m.userData.show = n => { g.instanceCount = n; m.visible = n > 0; for (const k in fields) g.attributes[k].needsUpdate = true; }; return m;
  }
  const quad = new PlaneGeometry(2, 2);

  // ---- the two floors, and what stands on the horizon
  const grid = (w, z0, z1, cell) => stage.geo(B => { for (let x = -w; x < w; x += cell) for (let z = z0; z < z1; z += cell) { const f = (Math.round((x + z) / cell) & 1) === 0, p = [[x, 0, z], [x + cell, 0, z], [x + cell, 0, z + cell], [x, 0, z + cell]]; if (f) { B.tri(p[0], p[1], p[2], [1, 1, 1]); B.tri(p[0], p[2], p[3], [1, 1, 1]); } else { B.tri(p[0], p[1], p[3], [1, 1, 1]); B.tri(p[1], p[2], p[3], [1, 1, 1]); } } });
  const flat = (cell, mat) => { const m = keep(stage.mesh(grid(1500, -1700, 100, cell), { mat, shadow: false, mirror: false })); m.userData.cell = cell * 2; return m; }, plain = flat(31, paint.far), deep = flat(38, paint.deep);
  seed(31); const banks = keep(stage.mesh(T.banks, { mat: paint.solid, shadow: false, mirror: false, jit: .02 })); seed(47); const giant = keep(stage.mesh(T.giant, { mat: paint.solid, shadow: false, mirror: false, jit: .02 }));
  function horizon() {
    const s = stage.s, y = storm.waterY(s), cam = R.camera.position, open = here.sea + here.keepers + here.rain + here.lost + here.top + .4 * here.gates;
    for (const m of [plain, deep]) { const g = m.userData.cell, z = stage.base - cam.z; m.position.set(Math.round(cam.x / g) * g, 0, stage.base - Math.round(z / g) * g); }
    U.uFar.value.set(floorAt(s) - 4 - 90 * smooth(EDGE - 200, EDGE + 60, s), W.WHOLE.rain * here.rain + W.WHOLE.lost * here.lost + (1 - here.rain - here.lost), y - 150, Math.max(here.eye, Math.min(1, crossed))); deep.visible = s < 900 || here.rain + here.lost > .02 || crossed > .05 || (s > W.LOOKOUT[0] - 700 && s < W.LOOKOUT[1] + 300);
    banks.position.set(cam.x, U.uFar.value.x - 10, cam.z); banks.rotation.y = s * .00006; banks.scale.set(1, .55 + .75 * smooth(0, 5000 * M, s) - .75 * here.top, 1); banks.visible = open > .05 && here.hollow < .3;
    const near = smooth(200, 5700 * M, s), size = lerp(.42, 1.9, near * near); giant.visible = s < 5900 * M && open > .05; giant.position.set(cam.x * .4 - 250 + 60 * near, U.uFar.value.x - 8, cam.z - lerp(1050, 760, near)); giant.scale.setScalar(size);
  }

  // ---- lightning. It lights the clouds from inside, softly: at most one flash and its echo in a second, and never the whole picture
  const flashes = [], bolts = [1, 2, 3].map(i => { seed(300 + i); const m = keep(R.instances(stage.geo(T.bolt, 0), 1)); m.material = paint.inst; m.userData.noShadow = m.userData.noMirror = true; m.visible = false; R.world.add(m); return m; }); let calm = 3, slot = 0, struck = -9;
  /** ahead, across: where from the boat. high: above it. line: how long a visible bolt is, or 0. */
  function strike(ahead, across, high, power = 1, { reach = 36, line = 0, quiet = false } = {}) {
    if (stage.time - struck < 1.1) return false; struck = stage.time;      // with the echo that makes two flashes in a second at the very most
    const s = stage.s + ahead, f = { s, x: storm.centre(s) + across, y: storm.waterY(stage.s) + high, t: 0, power: power * (stage.calm ? .4 : 1), reach, i: slot++ % 3, bolt: line ? bolts[slot % 3] : null, line, loud: quiet ? 0 : clamp(1.15 - ahead / 420, .15, 1), wait: .25 + ahead / 190 };
    for (let i = flashes.length - 1; i >= 0; i--) if (flashes[i].i === f.i) end(flashes.splice(i, 1)[0]);
    flashes.push(f); if (f.bolt) { f.bolt.visible = true; f.turn = h2(slot, 5) * 6; }
    return true;
  }
  const end = f => { U.uBolt.value[f.i].w = 0; if (f.bolt) f.bolt.visible = false; };
  function thunder(dt) {
    const wild = here.wall + .7 * here.hollow + .45 * here.rain * smooth(4900 * M, 5300 * M, stage.s) + .35 * here.gates * smooth(6900 * M, 7000 * M, stage.s) * smooth(12000 * M, 11900 * M, stage.s) + .3 * here.keepers * smooth(6300 * M, 6400 * M, stage.s) + .25 * here.top; let all = 0;
    calm -= dt; if (calm < 0) {
      calm = lerp(7, 2.6, wild) * (.75 + .7 * Math.random()); const side = Math.random() < .5 ? -1 : 1;
      if (stage.s < 5800 * M && stage.s > 2300 * M && giant.visible && wild < .3) { const g = giant.position, r = giant.scale.x; if (strike(-g.z + stage.z(stage.s), 0, 0, .8, { reach: 60 * r, quiet: true })) flashes.at(-1).fixed = [g.x + (Math.random() - .5) * 130 * r, g.y + (60 + Math.random() * 110) * r, g.z + 50 * r]; if (Math.random() < .5) sound("thunder", .16); }
      else if (wild > .05 && here.top < .5) { const w = storm.halfWidth(stage.s + 100); strike(50 + Math.random() * 190, side * (w + 8 + Math.random() * 26), -8 + Math.random() * 40, (.7 + .5 * Math.random()) * Math.min(1, wild + .25), { reach: 30 + 26 * Math.random(), line: here.wall > .5 && Math.random() < .4 * wild ? 55 : 0 }); }
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i]; f.t += dt; const k = f.power * (Math.min(1, f.t / .05) * Math.exp(-Math.max(0, f.t - .05) * 4.6) + (f.t > .52 ? .55 * Math.min(1, (f.t - .52) / .05) * Math.exp(-Math.max(0, f.t - .57) * 3.4) : 0));
      const q = U.uBolt.value[f.i]; if (f.fixed) q.set(...f.fixed, k); else q.set(f.x, f.y, stage.z(f.s), k); U.uBoltR.value.setComponent(f.i, f.reach); all += k * (f.quiet ? .3 : 1);
      if (f.bolt) { m4.compose(a.set(f.x - Math.sign(f.x - stage.pos.x) * 6, f.y + f.line * .45, stage.z(f.s)), q4.setFromAxisAngle(up, .3 * Math.sin(f.turn)), k3.setScalar(f.line)); f.bolt.setMatrixAt(0, m4); f.bolt.instanceMatrix.needsUpdate = true; f.bolt.geometry.attributes.tint.setXYZW(0, 1, 1, 1, Math.min(1, k * 1.1)); f.bolt.geometry.attributes.tint.needsUpdate = true; f.bolt.visible = k > .06; }
      if (f.loud && f.t > f.wait) { sound("thunder", f.loud * (.5 + .5 * f.power)); f.loud = 0; }
      if (f.t > 1.9) { end(f); flashes.splice(i, 1); }
    }
    // and a slow glow that never quite goes out, deep in the wall ahead, now on one side and now on the other
    if (here.wall > .05 && !(Math.abs(stage.s - W.LIGHTHOUSE.s) < 330)) { const j = Math.floor((stage.s + 40) / 150), d = (j + 1) * 150 - stage.s, side = j % 2 ? 1 : -1, s = stage.s + d; U.uBolt.value[3].set(storm.centre(s) + side * (storm.halfWidth(s) + 9), storm.waterY(s) - 4 + 9 * Math.sin(j * 1.7), stage.z(s), here.wall * smooth(190, 150, d) * smooth(38, 60, d) * (.42 + .20 * Math.sin(stage.time * .9 + j) + .10 * Math.sin(stage.time * 2.3))); U.uBoltR.value.w = 30; } else if (here.hollow < .02) U.uBolt.value[3].w = 0;
    U.uFlash.value = Math.min(.05, all * .035);
  }

  // ---- rain: curtains under the clouds that carry it, and drops, seeds or ice in the air close by
  const curtains = many(quad, 14, { at: 4, fall: 4 }, paint.rain, R.fx); curtains.renderOrder = -1;
  const motes = many(quad, 420, { seed: 4 }, paint.air, R.fx); for (let i = 0; i < 420; i++) motes.userData.at.seed.setXYZW(i, h2(i, 1), h2(i, 2), h2(i, 3), (i + .5) / 420); motes.userData.show(420);
  const AIR = { sea: [.10, .03, .55, 1], gates: [.10, .03, .5, 1], keepers: [.12, .03, .5, 1], rain: [.55, .55, .34, 0], lost: [.2, .03, .6, 1], wall: [.95, .75, .42, 0], hollow: [.12, .4, .3, 0], eye: [.30, .03, .9, 1], top: [.8, .03, 1.5, 1] };
  let rainAt = null, clouds = [];
  function rain(dt) {
    if (rainAt === null || Math.abs(stage.s - rainAt) > 24) { rainAt = stage.s; clouds = nimbi(stage.s - 20, stage.s + 480).slice(0, 14); }
    clouds.forEach((n, i) => { const d = n.s - stage.s; curtains.userData.at.at.setXYZW(i, n.x, n.y + 4, stage.z(n.s), n.R * 1.15); curtains.userData.at.fall.setXYZW(i, 190, 34, smooth(480, 330, d) * smooth(6, 50, d) * .95, h2(n.i, 9)); }); curtains.userData.show(clouds.length);
    const v = [0, 0, 0, 0]; for (const k in here) for (let i = 0; i < 4; i++) v[i] += here[k] * AIR[k][i]; U.uAir.value.set(...v); const wet = 1 - v[3], g = U.uGo.value; g.set(lerp(.25, .30, wet), lerp(-.10, -1, wet), .16 + .02 * stage.speed); U.uAirAt.value.x -= 0;
    drift.addScaledVector(g, dt * lerp(2.2, 26, wet)); U.uAirAt.value.set(((R.camera.position.x - drift.x) % 26 + 26) % 26, ((R.camera.position.y - drift.y) % 18 + 18) % 18, ((R.camera.position.z - stage.base - drift.z) % 34 + 34) % 34);
    const h = stage.mood.sky[0], u = stage.mood.sunCol; U.uAirCol.value.set(h[0] * .7 + u[0] * .22, h[1] * .7 + u[1] * .22, h[2] * .7 + u[2] * .22 + .05);
  }
  const drift = new Vector3();

  // ---- flight. The less you pull, the higher she takes you: a rest lifts you far up, and you sink back slowly while you row
  let soar = 0, lull = 0, hope = 0, shake = 0, crossed = 0, opened = 0, bright = 0; const play = () => stage.play, asked = kind => { const q = play()?.challenge; return q && (!kind || q.kind === kind) ? q : null; };
  const roomAbove = () => { let r = 17 * (here.sea + here.rain + here.lost + here.eye + here.top) + 12 * (here.keepers + here.hollow) + 5 * (here.gates + here.wall); for (const q of W.ARCHES) if (Math.abs(q.s - stage.s - 14) < 46) r = Math.min(r, 3); return r; };
  function fly(dt, o) {
    const p = play(), g = p?.gaps, usual = g?.length ? g.reduce((x, y) => x + y, 0) / g.length : 2.7, resting = o.menu || !p || p.driveAt === null ? 0 : p.resting, want = resting > (asked() && asked().type === "rest" ? 1.7 : usual + .5) ? 1 : 0;
    if (want && lull < .05) sound("lift", .8); lull += (want - lull) * Math.min(1, dt * (want ? 1.8 : 1.1));
    soar = Math.max(0, Math.min(soar + (lull > .1 && want ? 3.6 * lull : -(.35 + .045 * soar)) * dt, Math.max(roomAbove(), soar - 4 * dt))); hope *= Math.exp(-dt * .35);
    stage.liftTo = o.menu ? 0 : clamp(.18 * Math.sin(stage.time * .23) + hope + lull, -1, 1); shake *= Math.exp(-dt * (stage.calm ? 30 : 2.2));
    stage.liftBy = soar + crossed * 22 + Math.sin(stage.time * 11) * shake * .10; stage.moon.dim = -.35 * lull - .25 * bright - .25 * crossed / 3;
  }
  const larger = (dt, menu) => { grow += ((menu ? 1 : 1.9) - grow) * Math.min(1, dt * .8); stage.moon.grow = grow; };      // in the menu she floats beside you, and must leave room for you
  const looking = () => smooth(W.LOOKOUT[0] - 215, W.LOOKOUT[0] - 90, stage.s) * smooth(W.LOOKOUT[1] + 5, W.LOOKOUT[1] - 120, stage.s);
  stage.shot = () => { const v = storm.view, l = looking(), n = crossed / 3; return { ...v, dist: v.dist + soar * .42 + 3 * l + 2.5 * n, high: v.high + soar * .36 + 3.2 * l + 4.4 * crossed + 2 * n, pitch: v.pitch - soar * .0055 - (.235 + .02 * (stage.told ?? 0)) * l - .19 * n, fov: v.fov + soar * .35 + 5 * l + 4 * n }; };

  // ---- she is above and ahead, and the boat hangs from her
  const lines = [stage.rope(12, .04, [.72, .56, .36]), stage.rope(12, .04, [.72, .56, .36]), stage.rope(10, .055, [.72, .56, .36])];
  stage.moon.ropeOn = false; let grow = 1, shove = 0; const shoved = new Vector3();      // shove: how far she has gone over to the lighthouse
  stage.moonAt = out => { const t = stage.time; out.copy(stage.pos).addScaledVector(stage.ahead, 6.4).addScaledVector(stage.right, -1.5 + Math.sin(t * .31) * .5).setY(stage.pos.y + 7.1 + Math.sin(t * .9) * .25 + .8 * lull); if (shove > 0) out.lerp(shoved, shove); };
  function ropes(menu) {
    const m = stage.moon, g = stage.boat.group, t = stage.time, wild = .5 + here.wall + .5 * here.rain; g.rotation.z += Math.sin(t * .8) * .03 * wild + Math.sin(t * 9) * .035 * shake; g.rotation.x += Math.sin(t * .63 + 1) * .02 + .05 * lull; g.updateMatrixWorld();
    c.lerpVectors(stage.pos, m.pos, menu ? .5 : .42); c.y += .3; const p = m.pulse, light = { glow: [1, .85, .5], strands: m.strands };
    stage.boat.spot("ring", a); lines[0].set(a, c, .02, { pulse: p, ...light }); stage.boat.spot("tie", a); lines[1].set(a, c, .02, { pulse: p, ...light });
    b.subVectors(c, m.pos).normalize().multiplyScalar(m.size * .96).add(m.pos); lines[2].set(c, b, .02, { pulse: p < 0 ? -1 : p - .5, ...light });
  }

  // ---- the oars grow feathers: one more pair with every long glide beside the birds
  const N = 9, plume = keep(R.instances(stage.geo(T.feather, .03), N * 2)); plume.material = paint.inst; plume.userData.noMirror = true; R.world.add(plume); let plumes = stage.s > 560 * M ? 1 : 0, grown = plumes, spread = 0; const dir = new Vector3(), sideways = new Vector3(), over = new Vector3(), foot = new Vector3();
  function wings(dt) {
    if (stage.metres > 640) plumes = 1; grown += (plumes - grown) * Math.min(1, dt * 2); spread += ((stage.pulling ? 1 : lull > .2 ? .65 : 0) - spread) * Math.min(1, dt * 4); const g = stage.boat.group.matrixWorld, sun = stage.mood.sunCol, dull = 1 / (1 + .24 * (sun[0] * .3 + sun[1] * .6 + sun[2] * .1)); let n = 0;      // dull: in full sun white feathers would be one white patch
    for (const s of [-1, 1]) { const e = stage.boat.parts["oar" + s].matrix.elements; for (let i = 0; i < N; i++) {
      const u = i / (N - 1), k = clamp(grown * N - i); if (k <= 0) continue; const at = .10 + 1.62 * u; foot.set(e[12] + e[8] * at, e[13] + e[9] * at, e[14] + e[10] * at);
      dir.set(s * (.10 + .95 * u ** 1.8), -.20 - .16 * Math.sin(stage.time * 5 + i * .7) * .35 - .10 * spread, 1.05 - .62 * u ** 2.2).normalize(); over.set(-s * .25, 1, .22 + .3 * spread).normalize(); sideways.crossVectors(over, dir).normalize(); over.crossVectors(dir, sideways);
      const long = k * (.62 + .55 * Math.sin(Math.PI * Math.min(1, .22 + u * .72))) * 1.02; m4.makeBasis(sideways, over, dir).scale(k3.set(s * long * 1.35, long, long)).setPosition(foot); m4.premultiply(g); plume.setMatrixAt(n, m4); plume.geometry.attributes.tint.setXYZW(n, dull, dull, dull, 1 + 2 * lull + 1.4 * (stage.mood.stars ?? 0)); n++;
    } }
    plume.count = n; plume.visible = n > 0; plume.instanceMatrix.needsUpdate = plume.geometry.attributes.tint.needsUpdate = true;
  }

  // ---- everything with wings: place (x, y, z, size), turn (yaw, pitch, roll, where in the beat), beat (how fast, how far, glow, light 0 to 1)
  const fleet = (build, count) => { const m = many(stage.geo(build, .03), count, { place: 4, turn: 4, beat: 4 }, paint.wings), A = m.userData.at; let n = 0; return { m, clear() { n = 0; }, add(x, y, z, size, yaw, pitch, roll, phase, rate, reach, glow = 1, light = 1) { if (n >= count || size < .01) return; A.place.setXYZW(n, x, y, z, size); A.turn.setXYZW(n, yaw, pitch, roll, phase); A.beat.setXYZW(n++, rate, reach, glow, light); }, done() { m.userData.show(n); } }; };
  const cranes = fleet(T.bird, 30), gliders = fleet(T.glider, 6), moths = fleet(T.moth, 66);
  // birds: they come and take you into their wedge. When you rest, one of them sits down behind you
  const FLIGHTS = [[415, 905], [2090, 2640], [4470, 5010], [10180, 10460], [11520, 11980], [12700, 13705]], flock = Array.from({ length: 24 }, (_, i) => ({ row: Math.ceil(i / 2), side: i % 2 ? 1 : -1, r: h2(i, 3), beat: i * .5 })); let perch = 0, joined = 0;
  function birds(dt) {
    let near = 0, leave = 0; const metre = stage.metres; for (const [m0, m1] of FLIGHTS) { const k = smooth(m0 - 45, m0 + 22, metre) * smooth(m1, m1 - 60, metre); if (k > near) { near = k; leave = metre > (m0 + m1) / 2 ? 1 : -1; } } joined += (near - joined) * Math.min(1, dt * 1.5); cranes.clear();
    perch += ((lull > .35 && joined > .5 ? 1 : 0) - perch) * Math.min(1, dt * (lull > .3 ? 1.3 : 2.6));
    if (joined > .01) for (const f of flock) {
      const t = stage.time, away = 1 - joined, d = 27 - f.row * 3.3 + Math.sin(t * .4 + f.r * 9) * .7, x = f.side * (f.row * 2.75 + (f.row ? 1.6 : 0)) + Math.sin(t * .53 + f.r * 20) * .5; 
      const s = stage.s + d + leave * away * 90, y = stage.pos.y + 6.8 - f.row * .62 + Math.sin(t * .7 + f.r * 30) * .35 + away * 26 * (.6 + f.r); a.set(storm.path(s) + x + f.side * away * 40, y, stage.z(s)); let size = 2.3, roll = -f.side * away * .5, rate = 4.6 + .5 * f.r, reach = .52 * (1 - .8 * lull);
      if (f.row === 4 && f.side === 1 && perch > .01) { stage.boat.spot("post", b); b.y += .07; a.lerp(b, smooth(0, 1, perch)); reach *= 1 - perch; size = lerp(2.3, 1.05, perch); }
      cranes.add(a.x, a.y, a.z, size, storm.heading(s) + leave * away * f.side * .6, .26 * (1 - perch * (f.row === 4 && f.side === 1 ? 1 : 0)), roll, t * rate - f.row * .55 + f.r, 0, reach);
    }
    cranes.done();
  }
  // the great gliders let you catch up with them, one passes underneath you and rises in front
  let greet = 0;
  function rays(dt) {
    gliders.clear(); greet *= Math.exp(-dt * .5);
    for (const s0 of W.GLIDERS) {
      const q = s0 - stage.s; if (q > 420 || q < -330) continue; const add = (i, d, x, y, size, pitch = 0) => { const t = stage.time * .55 + i * 1.9, s = stage.s + d; if (d < -40 || d > 330) return; gliders.add(storm.centre(s) + x + Math.sin(t * .3) * 3, storm.waterY(stage.s) + y + Math.sin(t) * 1.4 + 3 * greet, stage.z(s), size, storm.heading(s) + .12 * Math.sin(t * .23), pitch + .12 + .05 * Math.cos(t), (i > 4 ? 0 : -Math.sign(x) * (y < 0 ? -.30 : .42)) + .16 * Math.sin(t * .37 + i) + (i === greetWho ? greet * .9 : 0), t * 1.9, 0, .34, .5 + greet); };
      [[30, -30, -9, 16], [64, 33, -11, 21], [104, -36, -3, 21], [128, 40, 13, 17], [168, -22, 22, 15]].forEach(([d0, x, y, size], i) => add(i, q * .48 + d0 - 30, x, y, size));
      const k = clamp((170 - q) / 330); add(5, lerp(-40, 96, k), lerp(-2, 13, k), lerp(-25, 12, smooth(.34, .80, k)), 20, .35 * smooth(.3, .5, k) * smooth(.9, .6, k));      // this one comes from behind, underneath
    }
    gliders.done();
  }
  let greetWho = 0;
  // the moths: all this way behind her light, and now they bring some
  const swarm = Array.from({ length: 60 }, (_, i) => ({ i, a: i * 2.4, r: 2.6 + (i % 7) * .62, h: (i % 9) * .55 - 2.2, v: .5 + (i % 5) * .13, full: 1, give: 0 })); let come = 0;
  function mothsOf(dt) {
    const want = smooth(10150 * M, 10262 * M, stage.s) * smooth(10900 * M, 10790 * M, stage.s); come += (want - come) * Math.min(1, dt); bright = Math.max(0, bright - dt * (stage.s > 10900 * M ? .02 : 0)); moths.clear(); if (stage.metres > 10640 && stage.metres < 10650) for (const f of swarm) if (f.full) deliver(f.i % 6);
    if (come > .01) { const p = stage.moon.pos, t = stage.time; let shown = 0; for (const f of swarm) {
      f.a += dt * f.v; if (f.give > 0) f.give = Math.max(0, f.give - dt * .55); const dive = f.give > 0 ? Math.sin(f.give * Math.PI) : 0; if (f.give > 0 && f.give < .5 && f.full) { f.full = 0; stage.halos.add(p.x, p.y, p.z, 9, [1, .85, .5], .5); }
      const r = lerp(f.r + 1.5 + (1 - come) * 46, 1.9, dive), y = p.y + f.h * (1 - dive) + Math.sin(t * 1.7 + f.a * 3) * .3 - (1 - come) * 34, x = p.x + Math.cos(f.a) * r, z = p.z + Math.sin(f.a) * r * .8 + (1 - come) * 20; moths.add(x, y, z, .55, -f.a, .1, .2 * Math.sin(f.a * 2), t * 21 + f.i, 0, .75, .5 + f.full, 1); if (f.full && f.i % 2 === 0 && shown++ < 30) halos.add(x, y - .1, z, .9, [1, .78, .4], .55 * come);
    } } moths.done();
  }
  const deliver = n => { let some = false; for (const f of swarm) if (f.i % 6 === n && f.full && !f.give) { f.give = 1; some = true; } if (some) { bright = Math.min(1, bright + .17); sound("moths", .5); sound("gift", .7, n); } };

  // ---- landmarks: great balloons. Their fire burns up when she passes; from far off they are drawn nearer and smaller
  const glowing = (build, n = 1) => { const m = R.instances(stage.geo(build), n); m.material = paint.inst; m.userData.noMirror = true; m.count = n; R.world.add(m); return m; };
  const put = (m, i, x, y, z, k, turn, glow, tint = [1, 1, 1]) => { m4.compose(a.set(x, y, z), q4.setFromAxisAngle(up, turn), k3.setScalar(k)); m.setMatrixAt(i, m4); m.instanceMatrix.needsUpdate = true; const T = m.geometry.attributes.tint; T.setXYZW(i, ...tint, glow); T.needsUpdate = true; };
  stage.along((s0, s1) => { const out = []; for (let i = 1; i < 16; i++) { const q = W.balloonAt(i); if (q.s >= s0 && q.s < s1) out.push({ ...q, i }); } return out; }, {
    ahead: 1500, behind: 60, make: p => { seed(80 + p.i); return { m: glowing(B => T.balloon(B, p.i)), on: stage.s > p.s - 46 ? 1 : 0 }; }, drop: t => stage.remove(t.m),
    tick(t, p, d, dt) {
      const D = Math.max(d, 1), near = D < 330 ? D : 330 + 150 * (1 - Math.exp(-(D - 330) / 700)), size = 1.05 * (D < 330 ? 1 : Math.pow(near / D, .6)), time = stage.time + p.i * 3, dark = clamp(1.2 - stage.mood.sunCol[1] * .55);
      if (d < 50 && t.on < 1) { if (t.on === 0) sound("burner", p.i === 15 ? .25 : 1); t.on = Math.min(1, t.on + dt * .9); }
      const x = lerp(storm.centre(stage.s + near) + p.x - storm.centre(p.s), p.x, D < 330 ? 1 : smooth(480, 330, D)) + Math.sin(time * .3) * .8, y = p.y + Math.sin(time * .45) * .9 + 5 * smooth(330, 900, D), z = stage.z(stage.s + (d < 1 ? d : near)), flare = t.on > 0 && t.on < 1 ? 1 : 0, glow = lerp(.10 + .34 * dark, .35 + .65 * dark, t.on) * (1 + .06 * Math.sin(time * 9)) + .8 * flare;
      put(t.m, 0, x, y, z, size, Math.sin(time * .13) * .5, glow); t.m.userData.noShadow = D > 200; halos.add(x, y + 3.6 * size, z, (3 + 3 * flare) * size, [1, .72, .34], .35 + .5 * t.on); if (dark > .2) halos.add(x, y + 14 * size, z, -20 * size, [1, .62, .34], .10 * dark * (.4 + t.on));
    },
  });

  // ---- doors that the storm shuts. Three strong pulls push them open; the last one she opens, while you rest
  const solid = (build, o) => { const m = stage.mesh(build, { mat: paint.solid, mirror: false, ...o }); return m; };
  stage.along(W.doors, {
    ahead: 400, behind: 40, make: p => ({ w: [-1, 1].map(s => { seed(400 + p.i * 2 + s); return solid(B => door(B, s)); }), open: stage.s > p.s - 20 ? 1 : 0 }), drop: t => t.w.forEach(m => stage.remove(m)),
    tick(t, p, d, dt) {
      const last = p.s === W.LAST_DOOR, q = asked(last ? "last" : "door"), mineNow = q && p.s - q.s < 200, want = Math.max(mineNow ? .62 * q.got / q.n : 0, won === p.i ? 1 : 0, smooth(46, 20, d)); t.open += Math.max(0, want - t.open) * Math.min(1, dt * (last ? .8 : 1.7)); if (last) opened = d > -200 ? t.open : 0;
      t.w.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(storm.path(p.s) + s * (t.open * 24 - 1.5), storm.waterY(p.s) + Math.sin(stage.time * .5 + i) * .6 * (1 - t.open), stage.z(p.s)); m.rotation.y = -s * t.open * .7; m.rotation.z = -s * t.open * .12; });
      if (!last && d > -6 && d < 330) { const k = smooth(330, 200, d) * (1 - smooth(.15, .8, t.open)) * (.55 + .15 * Math.sin(stage.time * 5.1) * Math.sin(stage.time * 1.7)) + .9 * smooth(0, .3, t.open) * smooth(1, .5, t.open), x = storm.path(p.s), y = storm.waterY(p.s), z = stage.z(p.s) + 3; for (let i = 0; i < 6; i++) halos.add(x + 1.2 * Math.sin(i * 2.4), y - 13 + i * 8.4, z, 5.5 + 9 * t.open, [1, .74, .40], .75 * k); halos.add(x, y + 6, z - 6, 34, [1, .62, .34], .22 * k); }      // light from the other side, through the seam
      if (last && t.open > .02 && d > -20) { const y = storm.waterY(p.s) + 3, z = stage.z(p.s + 46), x = storm.path(p.s + 46); halos.add(x, y, z, 44, [1, .74, .36], .75 * t.open); halos.add(x, y, z, 90, [1, .66, .34], .30 * t.open); }
    },
  });
  let won = -1;

  // ---- windmills on ropes, and lamps at the keepers' windows
  let wind = 0, lamps = 0;
  stage.along(W.mills, {
    make: p => { seed(500 + p.i); const m = solid(B => T.mill(B, p.i)), r = solid(B => T.rotor(B, p.i)); return { m, r, turn: p.i, x: storm.centre(p.s) + p.side * p.off, y: storm.waterY(p.s) + p.up }; }, drop: t => { stage.remove(t.m); stage.remove(t.r); },
    tick(t, p, d, dt) { const time = stage.time + p.i * 2, yaw = p.side * -.35 + .16 * Math.sin(time * .4), y = t.y + Math.sin(time * .7) * .8, z = stage.z(p.s); t.turn += dt * (1.1 + 1.2 * here.wall + 5 * wind); t.m.position.set(t.x, y, z); t.m.rotation.set(.05 * Math.sin(time), yaw, .08 * Math.sin(time * .9)); t.r.position.set(t.x + Math.sin(yaw) * 1.75, y, z + Math.cos(yaw) * 1.75); t.r.rotation.set(0, yaw, t.turn, "YXZ"); if (d > 0 && d < 260) halos.add(t.x, y - 1.5, z + 1, 2.4, [1, .72, .36], .35 + .5 * wind); },
  });
  const homes = W.HUTS.map(h => ({ ...h, ...W.hutAt(h) }));
  function windows() { for (const h of homes) { const d = h.s - stage.s; if (d < -15 || d > 330) continue; const z = stage.z(h.s), k = (.35 + .4 * clamp(1.4 - stage.mood.sunCol[1])) * (1 + 1.2 * lamps); halos.add(h.x - h.side * 2.2, h.y + 1.8, z + 2.0, 3.2, [1, .70, .32], k); if (d < 160) halos.add(h.x - h.side * 1.2, h.y + 1.5, z + 1.2, 7, [1, .62, .3], k * .28); } }

  // ---- lost things: they turn round the way in a slow, wide whirl, and you fly through the middle of it
  const kinds = Object.keys(T.LOST).map((k, i) => { seed(600 + i); const m = keep(R.instances(stage.geo(T.LOST[k]), 14)); m.material = paint.inst; m.userData.noMirror = true; m.count = 0; R.world.add(m); return m; }), ax = new Vector3();
  function whirl() {
    const n = kinds.map(() => 0), s0 = Math.max(W.EDDY[0], stage.s - 25), s1 = Math.min(W.EDDY[1], stage.s + 330);
    for (let j = Math.ceil(s0 / 3.4); j * 3.4 < s1; j++) { const r = q => h2(j, q + .5), kind = Math.floor(r(1) * kinds.length), i = n[kind]; if (i >= 14) continue; const s = j * 3.4, rad = lerp(9, 34, r(2) ** .8), w = r(3) * 6.283 + stage.time * lerp(.16, .06, rad / 34), t = stage.time * (.3 + .5 * r(4)) + r(5) * 6; m4.compose(a.set(storm.path(s) + Math.cos(w) * rad, storm.waterY(s) + 2 + Math.sin(w) * rad * .55, stage.z(s)), q4.setFromAxisAngle(ax.set(r(6) - .5, r(7), r(8) - .5).normalize(), t), k3.setScalar(lerp(1.1, 1.9, r(9)))); kinds[kind].setMatrixAt(i, m4); kinds[kind].geometry.attributes.tint.setXYZW(i, 1, 1, 1, 1); n[kind]++; }
    kinds.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; if (n[i]) m.instanceMatrix.needsUpdate = m.geometry.attributes.tint.needsUpdate = true; });
  }
  let note = 0;
  const one = (s, build, tick, o = {}) => stage.along((s0, s1) => (s >= s0 && s < s1 ? [{ s, i: 0 }] : []), { ahead: 300, make: () => { seed(Math.round(s)); return solid(build, o); }, tick, ...o });
  one(W.PIANO, T.piano, (m, p, d) => { const t = stage.time; note *= .97; m.position.set(storm.path(p.s) - 8.5 - .06 * Math.max(0, d), storm.waterY(p.s) + 1.6 + Math.sin(t * .5) * .7, stage.z(p.s)); m.rotation.set(.22 + .1 * Math.sin(t * .4), 2.5 + t * .10, .16 + .1 * Math.sin(t * .33) + note * .08); m.scale.setScalar(1.9 + .1 * note); });
  let caught = 0;
  one(W.HAT, T.LOST.hat, (m, p, d, dt) => {
    const t = stage.time, near = smooth(70, 6, Math.abs(d)); if (d < 9 && (caught || d > -20)) caught += dt;
    if (caught) {      // with the oar, and then it lies at the bow for a while
      const g = stage.boat.group; g.updateMatrixWorld(); const k = smooth(0, .9, caught), j = smooth(1.5, 2.6, caught); a.set(storm.path(p.s) + 3.4, storm.waterY(p.s) + 2.6, stage.z(p.s)).lerp(stage.boat.blade(1, b), k).lerp(c.set(0, .52, -2.55).applyMatrix4(g.matrixWorld), j); a.y += Math.sin(j * Math.PI) * 1.8;
      m.position.copy(a); m.rotation.set(lerp(.35, .10, j), lerp(t * .9, .4, j), lerp(.25, .06, j)); m.scale.setScalar(lerp(lerp(1.5, .9, k), .46, j)); return;
    }
    m.position.set(storm.path(p.s) + lerp(9, 3.4, near), storm.waterY(p.s) + 2.6 + Math.sin(t) * .3, stage.z(p.s)); m.rotation.set(.35 + .2 * Math.sin(t * .8), t * .9, .25); m.scale.setScalar(1.5); halos.add(m.position.x, m.position.y + .4, m.position.z, -3.4, [1, .85, .6], .4 * near);
  }, { behind: 1100 });
  // toy balloons, let go of by every child there ever was; and one paper light that came by itself
  const toys = keep(R.instances(stage.geo(T.toy, .02), 120)); toys.material = paint.inst; toys.userData.noMirror = true; R.world.add(toys); let puffed = 0; const COLOURS = [[1, .22, .2], [1, .62, .12], [.98, .86, .30], [.24, .72, .70], [.42, .40, .95], [1, .45, .66], [.95, .95, .95]];
  function party(dt) {
    let n = 0; puffed *= Math.exp(-dt * .5); const s0 = Math.max(W.TOYS[0], stage.s - 25), s1 = Math.min(W.TOYS[1], stage.s + 330); lifted += dt * (.7 + 5 * puffed);
    for (let j = Math.ceil(s0 / 2.6); j * 2.6 < s1 && n < 120; j++) { const r = q => h2(j, q + .3), s = j * 2.6, side = r(1) < .5 ? -1 : 1, x = storm.path(s) + side * lerp(5.5, 48, r(2) ** 1.5) + Math.sin(stage.time * .4 + j) * .8, y = storm.waterY(s) - 30 + (r(3) * 78 + lifted * (.7 + .6 * r(4))) % 78, c = COLOURS[Math.floor(r(5) * 7)]; put(toys, n++, x, y, stage.z(s), 1.2 + .7 * r(6), j, .9 + 1.6 * puffed, c); }
    toys.count = n; toys.visible = n > 0;
  }
  let lifted = 0;
  one(W.PAPER, T.paperLight, (m, p, d) => { const t = stage.time, near = smooth(90, 10, Math.abs(d)); m.position.set(storm.path(p.s) + lerp(12, 4.2, near), storm.waterY(p.s) + 3.4 + Math.sin(t * .8) * .5, stage.z(p.s)); m.rotation.set(.1 * Math.sin(t), t * .3, .1 * Math.cos(t * .8)); m.scale.setScalar(1.7); halos.add(m.position.x, m.position.y, m.position.z, 6, [1, .62, .26], .55); }, { shadow: false });

  // ---- trunks of water, from the dark sea up into the clouds
  stage.along(W.spouts, { ahead: 440, make: p => { seed(700 + p.i); return solid(T.spout, { shadow: false }); }, tick(m, p, d) { const y = storm.waterY(p.s); m.position.set(storm.centre(p.s) + p.side * p.off + 6 * Math.sin(stage.time * .11 + p.i), y - 152, stage.z(p.s)); m.scale.set(150, 200 + 6 * p.i, 150); m.rotation.y = -stage.time * 1.1 + p.i; } });

  // ---- rainbows, whole and round as they are up here; the second one closes while you rest
  const hoop = many(new PlaneGeometry(2, 2, 96, 1), 5, { at: 4, arc: 2 }, paint.bow, R.fx); let closed = stage.s > 2948 * M - 40 ? 1 : 0, closing = closed;
  function rainbows(dt) { closed += (closing - closed) * Math.min(1, dt * 1.6); let n = 0; for (const q of W.bows(stage.s - 8, stage.s + 330)) { const d = q.s - stage.s; hoop.userData.at.at.setXYZW(n, storm.path(q.s), storm.waterY(q.s) + 4, stage.z(q.s), q.R); hoop.userData.at.arc.setXY(n++, q.i === W.BOW ? lerp(.36, 1.01, closed) : 1.01, q.light * smooth(330, 220, d) * smooth(-2, 26, d) * (1 + .5 * (q.i === W.BOW ? closed : 0))); } hoop.userData.show(n); }

  // ---- the lighthouse in the hollow of the storm: its beam goes round, and finds you
  const beam = many(quad, 2, { at: 4, to: 4 }, paint.beam, R.fx); let sweep = 0, found = 0;
  const { told, since } = telling(stage);
  // the lightning she does not move aside for: to the left of her, to the right of her, just as it is told
  const NEAR = [["to the left", -23, 36], ["to the right", 17, 54], ["did not even", -30, 60]]; let bolted = 0;
  function besideHer() { if (!told("storm-08")) { bolted = 0; return; } const q = NEAR[bolted]; if (q && since("storm-08", q[0]) > 0 && strike(q[2], stage.pos.x + stage.right.x * q[1] + stage.ahead.x * q[2] - storm.centre(stage.s + q[2]), 18, 1.25, { reach: 44, line: 62 })) { bolted++; shake = Math.max(shake, .5); } }
  let lhs = W.LIGHTHOUSE.s, aside = 1, push = 0, free = 0;
  one(W.LIGHTHOUSE.s, T.lighthouse, (m, p, d0, dt) => {
    // while it is told how she found it, it drifts along beside you. She goes over, gives it a push and then another one, and it sets off
    const nudge = since("storm-08b", "pushed"), again = since("storm-08b", "once more"), now = told("storm-08b"); if (now && since("storm-08b", "to move") < 0) push = 1; else if (push && !free) free = .01; if (free) free += dt;
    if (push) lhs = Math.max(lhs, Math.min(stage.s + 46, lhs + dt * (stage.speed + 22)), free ? lhs + dt * (stage.speed + 11 * smooth(0, 5, free)) : 0); const d = lhs - stage.s; aside += ((push ? 0 : 1) - aside) * Math.min(1, dt * .5);
    const jolt = now ? Math.exp(-(((nudge - .3) / .5) ** 2)) + Math.exp(-(((again - .3) / .5) ** 2)) : 0; shove = now ? smooth(-3, -.6, nudge) * smooth(3.4, 1.0, again) : Math.max(0, shove - dt * .7);
    const L = W.LIGHTHOUSE, t = stage.time, x = storm.centre(lhs) + L.side * lerp(24.5, L.off, aside) - 1.8 * jolt, y = storm.waterY(lhs) - 12 + Math.sin(t * .35) * 1.2, z = stage.z(lhs), q = asked("lighthouse"); if (d < -50) found = 0; else if (q) found = Math.max(found, q.got / q.n * .8); m.visible = d < 330; m.position.set(x, y, z); m.rotation.set(.03 * Math.sin(t * .4), .4, .035 * Math.sin(t * .31) + .05 * jolt); m.scale.setScalar(1.15);
    shoved.set(x + 8.6 - 3.0 * jolt, y + 20 + Math.sin(t * .9) * .3, z + 3);
    const mine = Math.atan2(stage.pos.x - x, stage.pos.z - z); let off = ((mine - sweep) % 6.283 + 9.425) % 6.283 - 3.1416; sweep += dt * lerp(.75, 0, found) + off * Math.min(1, dt * 2 * found * found); const top = y + 22.3;
    for (let i = 0; i < 2; i++) { const w = sweep + i * 3.1416, long = 150; beam.userData.at.at.setXYZW(i, x, top, z, 1); beam.userData.at.to.setXYZW(i, x + Math.sin(w) * long, top - (i ? 0 : 14 * found), z + Math.cos(w) * long, (.55 + .5 * found) * smooth(-40, 0, d)); }
    beam.userData.show(d > -40 && d < 330 ? 2 : 0); if (d > 330 || d < -60) return; halos.add(x, top, z, 9, [1, .84, .5], .9); const e = 70; if (!flashes.some(f => f.i === 3)) { U.uBolt.value[3].set(x + Math.sin(sweep) * e, top - 6, z + Math.cos(sweep) * e, .32); U.uBoltR.value.w = 30; }
  }, { behind: 760, drop: m => { stage.remove(m); shove = 0; beam.userData.show(0); U.uBolt.value[3].w = 0; } });

  // ---- the way you came, far below in the eye of the storm
  const mid = (W.LOOKOUT[0] + W.LOOKOUT[1]) / 2, PAST = mid - 60;
  /** The whole way in small, with its lamps. */
  const country = (m, x, y, z, k = 1) => { m.position.set(x, y, z); for (let i = 0; i < 15; i += 2) { const z = i * 8.6; halos.add(m.position.x + 26 * Math.sin(z / 46) + 9 * Math.sin(z / 19) + (i % 2 ? 4.6 : -4.6), m.position.y + 3, m.position.z - z, 4.2, [1, .76, .4], k * (.55 + .15 * Math.sin(stage.time * 2 + i))); } for (let i = 0; i < 9; i++) halos.add(m.position.x - 7 + 22 * Math.sin(i * 2.4), m.position.y + 4, m.position.z - 274 + 15 * Math.cos(i * 2.4), 7, [1, .6, .32], k * (.32 + .1 * Math.sin(stage.time * 3 + i * 2))); halos.add(m.position.x - 7, m.position.y + 12, m.position.z - 274, 13, [1, .78, .42], .6 * k); };
  one(PAST, T.below, m => country(m, storm.centre(mid) - 6, storm.waterY(mid) - 128, stage.z(PAST)), { ahead: 620, behind: 330, shadow: false });
  one(END - 60, T.below, m => { m.visible = crossed > .05; if (m.visible) country(m, storm.centre(END) + 5, storm.waterY(END) - 136, stage.z(END + 215), Math.min(1, crossed)); }, { ahead: 200, behind: 330, shadow: false });      // and once more as you leave, where the clouds part

  // ---- what holds the storm where it is
  let rung = 0; one(W.ANCHOR, T.anchor, (m, p, d) => { const x = storm.centre(p.s) + 41, y = W.seaAt(x, p.s) - 3.5; m.position.set(x, y, stage.z(p.s)); const L = T.ANCHOR_LAMP; halos.add(x + L[0], y + L[1], m.position.z + L[2], 7, [1, .74, .36], .6 + .1 * Math.sin(stage.time * 3)); if (!rung && d < 34 && d > 0) { rung = 1; sound("handbell", .7, 0); } }, { ahead: 480, behind: 150 });

  // ---- over the anvil, soundless red lights stand up from the clouds far off. Few people have ever seen them
  const red = many(quad, 5, { at: 4, life: 2 }, paint.sprite, R.fx), risen = []; let nextRed = 4;
  const rise = (big = 1) => { risen.push({ x: (Math.random() - .42) * 360, d: 380 + Math.random() * 160, t: 0, long: 2.6 + Math.random(), size: big * (90 + 50 * Math.random()), key: Math.random() }); if (risen.length > 5) risen.shift(); sound("sprite", .5); };
  function lights(dt) { if (here.top > .6 && (nextRed -= dt) < 0) { nextRed = 7 + Math.random() * 7; rise(.8); } let n = 0; for (let i = risen.length - 1; i >= 0; i--) { const f = risen[i]; f.t += dt; if (f.t > f.long) { risen.splice(i, 1); continue; } red.userData.at.at.setXYZW(n, stage.pos.x + f.x, floorAt(stage.s) + f.size * 1.02 + 6, stage.pos.z - f.d, f.size); red.userData.at.life.setXY(n++, (stage.calm ? .5 : .9 + .5 * clamp(stage.mood.sunCol[1] / 2)) * smooth(0, .5, f.t) * smooth(f.long, .9, f.t) * here.top, f.key); } red.userData.show(n); }

  // ---- off the top of the storm: three pulls, each with a rest after it. Every time the thunder is further off
  let steps = 0; const lit = Array.from({ length: 27 }, (_, i) => ({ yaw: (h2(i, 81) - .5) * 1.7, up: .06 + .55 * h2(i, 82), size: 5 + 9 * h2(i, 83) ** 3, on: 0, of: 1 + i % 3 }));
  function stars(dt) {      // every rest lights a few more, large ones
    if (stage.s < END - 230) return; const cam = R.camera.position, y0 = storm.heading(stage.s) + .15;
    for (const q of lit) { q.on += ((crossed > q.of - .45 ? 1 : 0) - q.on) * Math.min(1, dt * 1.2); if (q.on > .02) { const w = y0 + q.yaw, k = q.on * (.75 + .25 * Math.sin(stage.time * (1 + q.size * .1) + q.yaw * 40)); halos.add(cam.x - Math.sin(w) * 600, cam.y + Math.tan(q.up) * 600, cam.z - Math.cos(w) * 600, q.size, [.86, .93, 1.15], 1.5 * k); } }
    if (crossed < 2.6 && (nextGlow -= dt) < 0) { nextGlow = 1.6 + 1.4 * crossed + Math.random(); strike(120 + 160 * Math.random(), (Math.random() - .5) * 220, -30 - 60 * crossed * .7, .9 - .22 * crossed, { reach: 55, quiet: true }); }
  }
  let nextGlow = 1;
  function leave(dt) { const far = 3 * smooth(END - 104, END - 14, stage.s), want = Math.max(steps, far); crossed += (want - crossed) * Math.min(1, dt * .42); if (stage.s < END - 170) { crossed = 0; steps = 0; } }
  stage.tweak = m => {
    if (opened > .01 && stage.s < W.LAST_DOOR + 30) { const g = W.light(10000 * M); m = { ...W.mixKeys(m, g, .55 * opened), belly: m.belly }; }
    if (crossed > .01) { const k = crossed / 3; m = { ...m, stars: 1 + .8 * k, nebula: (m.nebula ?? 0) + .10 * k, haze: m.haze * (1 - .3 * k), sky: m.sky.map((q, i) => q.map(v => v * (1 - (.35 + .1 * i) * k))) }; }
    if (lull > .02) m = { ...m, sunCol: m.sunCol.map(v => v * (1 + .14 * lull)), haze: m.haze * (1 - .25 * lull) };
    return m;
  };

  /** Shreds of cloud that fly apart around the boat. */
  const burst = (n, force = 1) => { for (let i = 0; i < n; i++) { const w = Math.random() * 6.283, r = 3 + Math.random() * 7; stage.drop(stage.pos.x + Math.cos(w) * r, stage.pos.y + 2 + Math.sin(w) * r * .7, stage.pos.z - 10 - Math.random() * 26, Math.cos(w) * 9 * force, Math.sin(w) * 7 * force, 3, .10 + Math.random() * .22, [.8, .78, .92], 1.3, .15, 0); } };
  const page = globalThis.document?.documentElement.style; page?.setProperty("--call", "34%");      // she hangs where the large calls are everywhere else: here they come between her and the boat
  const answers = {      // what every step of a challenge does
    birds: (q, n) => { plumes = Math.max(plumes, n / q.n); sound("cranes", .8, n); for (const s of [-1, 1]) stage.burst(stage.boat.blade(s, a), [1, .97, .9], 5, 1.4); },
    farewell: (q, n) => sound("cranes", .7, n), lift: (q, n) => sound("lift", .5 + .1 * n, n), arches: (q, n) => sound("handbell", .9, n), mills: (q, n) => { wind = Math.min(1.4, wind + .35); lamps = n / q.n; sound("sails", .7, n); },
    gliders: (q, n) => { greet = 1; greetWho = n % 6; sound("whale", .6, n); }, bow: (q, n) => { closing = n / q.n; sound("shimmer", .7, n); }, piano: (q, n) => { note = 1; sound("piano", .9, n); }, toys: (q, n) => { puffed = 1; sound("toys", .7, n); },
    door: () => { shake = 1; burst(26, 1.2); strike(46 + Math.random() * 30, (Math.random() - .5) * 26, 6, 1, { reach: 32, line: 0 }); }, last: (q, n) => sound("lift", .6 + .1 * n, n), lighthouse: (q, n) => sound("handbell", 1, n), moths: (q, n) => deliver(n - 1), sprites: () => rise(1.15),
    stars: (q, n) => { steps = n; sound("thunder", [.34, .16, .06][n - 1]); sound("lift", .9, n * 3); },
  };
  return {
    tick(dt, o) {
      Object.assign(here, look(stage.s)); U.uBase.value = stage.base; U.uBelly.value.set(...stage.mood.belly); U.uMist.value.set(floorAt(stage.s + 60) + 1, 9, .36, 370 * smooth(0, 2.8, crossed)); wind *= Math.exp(-dt * .25); lamps *= Math.exp(-dt * .05);
      larger(dt, o.menu); leave(dt); stars(dt); fly(dt, o); horizon(); besideHer(); thunder(dt); rain(dt); ropes(o.menu); wings(dt); birds(dt); rays(dt); mothsOf(dt); windows(); whirl(); party(dt); rainbows(dt); lights(dt);
      stage.sound?.near?.("wind", .16 + .5 * here.wall + .2 * here.rain + .25 * here.gates - .1 * here.eye - .16 * crossed / 3); if (crossed > 2.3) stage.sound?.quiet?.(); stage.sound?.near?.("rain", .8 * here.rain); stage.sound?.hum?.(clamp(.75 * lull + .3 * crossed / 3)); if (here.wall > .6 && Math.random() < dt * .22) shake = Math.max(shake, .7);
    },
    event(name, q) {
      if (name === "graded") hope = q.slow ? Math.min(.75, hope + .3) : q.patient ? hope : -.7;
      else if (name === "challengeStep") answers[q.kind]?.(q, q.got);
      else if (name === "challengeDone") { if (q.kind === "door" || q.kind === "last") { won = W.doors(q.s, q.s + 200)[0]?.i ?? -1; sound(q.kind === "last" ? "shimmer" : "thunder", .8); burst(40, 1.6); } if (q.kind === "bow") closing = 1; if (q.kind === "lighthouse") found = 1; if (q.kind === "birds") plumes = 1; if (q.kind === "stars") stage.sound?.quiet?.(); }
      else if (name === "challengeOver") { if (q.kind === "bow") closing = Math.max(closing, .5); if (q.kind === "birds") plumes = 1; }
      else if (name === "rebase") shoved.z += q;
      else if (name === "enter" && stage.s < W.LIGHTHOUSE.s - 40) { lhs = W.LIGHTHOUSE.s; aside = 1; push = free = 0; }      // a new row may begin just behind the place where it is told of, and then it is told again
      else if (name === "beat" && q.do === "strike") { const side = h2(q.at, 1) < .5 ? -1 : 1, s = stage.s + 105; strike(105, side * (storm.halfWidth(s) + 3), 14, 1.25, { reach: 46, line: 62 }); shake = Math.max(shake, .5); }
    },
    dispose() { page?.removeProperty("--call"); lines.forEach(r => r.dispose()); mine.forEach(m => stage.remove(m)); stage.moon.grow = 1; U.uBolt.value.forEach(q => q.set(0, 0, 0, 0)); stage.sound?.near?.("wind", 0); stage.sound?.near?.("rain", 0); stage.sound?.hum?.(0); },
  };
}
