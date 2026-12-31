// Light, water and picture-making. One flat shader for everything solid, live shadows at two distances,
// a true reflection of the world in the water, and a soft glow around whatever shines.
import {
  BufferAttribute, BufferGeometry, DepthTexture, DoubleSide, DynamicDrawUsage, GLSL3, Group, HalfFloatType, InstancedBufferAttribute, InstancedMesh, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace,
  Matrix4, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, RawShaderMaterial, Scene, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderTarget, WebGLRenderer,
} from "../../lib/three.module.min.js";
import { lerp, mix3, norm } from "./maths.js";

// ---- the light of the day. sky: four colours from the horizon up; sun: direction and colour (at night: a faint light from the stars).
// stars, aurora, nebula, hero (how bright the boat and the rower stay at least), rain, bow (a rainbow; both drawn by the actors of a world): 0 to 1. lamp: how strongly the moon on her rope lights the world around her.
export const MOODS = {
  dawn: { sky: [[.90, .50, .36], [.74, .52, .50], [.38, .51, .64], [.12, .27, .50]], sun: [-.80, .30, -.42], sunCol: [3.0, 1.80, 1.08], glow: [1.0, .50, .28], amb: .82, haze: .92, lamp: 1.4 },
  gold: { sky: [[.96, .56, .30], [.86, .66, .44], [.38, .60, .64], [.07, .30, .52]], sun: [-.86, .50, .10], sunCol: [3.0, 1.98, 1.02], glow: [1.0, .50, .18], amb: .74, haze: .80, lamp: .8 },
  day: { sky: [[.74, .82, .80], [.56, .76, .86], [.24, .54, .80], [.06, .28, .62]], sun: [-.55, .74, .32], sunCol: [2.35, 2.0, 1.48], glow: [.6, .5, .3], amb: .86, haze: .8, lamp: .7 },
  rose: { sky: [[1.0, .46, .36], [.86, .44, .50], [.42, .34, .58], [.12, .15, .40]], sun: [.84, .26, -.44], sunCol: [3.0, 1.45, .92], glow: [1.0, .36, .22], amb: .95, haze: 1.2, lamp: 1.8, stars: .15 },
  night: { sky: [[.115, .205, .34], [.066, .125, .265], [.024, .054, .160], [.007, .016, .075]], sun: [.42, .58, -.40], sunCol: [.24, .42, .84], glow: [.03, .08, .14], amb: 1.0, haze: 1.15, lamp: 4.0, stars: 1 },
  mist: { sky: [[.98, .68, .44], [.76, .62, .57], [.37, .52, .68], [.11, .26, .48]], sun: [-.60, .30, -.62], sunCol: [3.2, 1.92, 1.06], glow: [1.3, .72, .30], amb: .74, haze: 1.5, lamp: 1.7 },
  rain: { sky: [[.36, .47, .52], [.26, .37, .45], [.15, .24, .34], [.07, .12, .21]], sun: [-.40, .80, .30], sunCol: [.62, .74, .84], glow: [.05, .06, .07], amb: 1.0, haze: 1.7, lamp: 2.8, rain: 1 },
  clear: { sky: [[.86, .84, .66], [.52, .78, .86], [.14, .50, .84], [.03, .20, .58]], sun: [-.70, .56, .30], sunCol: [2.9, 2.2, 1.35], glow: [.8, .55, .28], amb: .78, haze: .48, lamp: .7, bow: 1 },
};
/** How bright the rower stays at least, for a mood that does not say: much where there is light, little where even she has none. */
const HEROIC = x => { const k = Math.min(1, Math.max(0, (x - .04) / .18)); return .24 + .46 * k * k * (3 - 2 * k) + .16 * Math.min(1, x / 1.4); };
const FULL = m => ({ glow: [0, 0, 0], amb: 1, haze: 1, lamp: 1, stars: 0, aurora: 0, nebula: 0, caustic: 0, hero: HEROIC(m.sunCol[1]), ...m, sun: norm(m.sun) });
const mixMood = (a, b, k) => { const o = {}; for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) { const u = a[key], v = b[key]; o[key] = key === "sky" ? u.map((c, i) => mix3(c, v[i], k)) : Array.isArray(u) ? mix3(u, v, k) : lerp(u ?? 0, v ?? 0, k); } o.sun = norm(o.sun); return o; };
const named = m => FULL(typeof m === "string" ? MOODS[m] : m);
/** The light at a place in a world, blended from one to the next. A world gives a list, or a function of s. */
export function mood(w, s) {
  if (typeof w.light === "function") return named(w.light(s));
  const { every, order } = w.light, f = Math.max(0, s) / every, i = Math.floor(f), t = Math.max(0, (f - i - .55) / .45), k = t * t * (3 - 2 * t);
  return k <= 0 ? named(order[i % order.length]) : mixMood(named(order[i % order.length]), named(order[(i + 1) % order.length]), k);
}
export { mixMood, named };

const COMMON = `precision highp float; precision highp sampler2DShadow;
uniform vec3 uSun,uSunCol,uGlow,uSky[4],uCam; uniform float uAmb,uHaze,uTime; uniform mat4 mNear,mFar; uniform sampler2DShadow tNear,tFar; uniform vec4 uLamp,uLampCol,uLamp2,uLampCol2; uniform float uCaustic,uFlash; uniform vec4 uReach,uWave;
// a dark world lit by her alone. uReach: where her light is (x, z), how far it reaches (0: this world does not use it), how much glows beyond it. uWave: a ring of light on its way out: how far, how wide, how bright; and how strongly her reach lights the land
float reached(vec3 p){ return smoothstep(1.,.40,length(p.xz-uReach.xy)/uReach.z); } float ringed(vec3 p){ float d=(length(p.xz-uReach.xy)-uWave.x)/uWave.y; return uWave.z*exp(-d*d); }
vec3 sky(vec3 d){ float e=d.y; vec3 c=mix(uSky[0],uSky[1],smoothstep(-.01,.055,e)); c=mix(c,uSky[2],smoothstep(.045,.20,e)); c=mix(c,uSky[3],smoothstep(.17,.8,e));
  vec3 s=normalize(vec3(uSun.x,uSun.y*.25,uSun.z)); float g=max(dot(normalize(d*vec3(1.,.55,1.)),s),0.); return c+uGlow*(.22*pow(g,5.)+.28*pow(g,22.)); }
const vec2 PD[8]=vec2[8](vec2(-.33,-.94),vec2(.94,-.40),vec2(-.82,.38),vec2(.35,.88),vec2(-.10,.28),vec2(.42,-.12),vec2(-.48,-.30),vec2(.75,.45));
float tap(sampler2DShadow t,vec3 c,float r,vec2 rot){ float s=0.; for(int i=0;i<8;i++){ vec2 o=PD[i]; o=vec2(o.x*rot.x-o.y*rot.y,o.x*rot.y+o.y*rot.x); s+=texture(t,vec3(c.xy+o*r,c.z)); } return s*.125; }
float sunlit(vec3 p,vec3 n){ float a=6.283*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec2 rot=vec2(cos(a),sin(a));
  vec3 c=(mNear*vec4(p+n*.045,1.)).xyz*.5+.5; vec2 e=abs(c.xy-.5); float m=max(e.x,e.y);
  vec3 f=(mFar*vec4(p+n*.30,1.)).xyz*.5+.5; vec2 e2=abs(f.xy-.5); float far=max(e2.x,e2.y)<.495&&f.z<1.?tap(tFar,vec3(f.xy,f.z-.0012),.0011,rot):1.;
  if(m>.495||c.z>1.) return far; return mix(tap(tNear,vec3(c.xy,c.z-.0007),.0016,rot),far,smoothstep(.42,.49,m)); }
vec3 light(vec3 p,vec3 n,float ao){ float a=max(dot(n,uSun),0.); vec3 L=uSunCol*a*(a>0.?sunlit(p,n):0.);
  vec3 up=(uSky[2]*.55+uSky[3]*.45)*vec3(.95,1.,1.12)*.98, side=(uSky[0]*.35+uSky[1]*.35+uSky[2]*.3)*.62; float h=n.y*.5+.5;
  L+=mix(side*.75,up,h*h)*uAmb*ao; L+=vec3(.30,.27,.20)*(.55-.45*n.y)*ao*uAmb*(.35+.65*min(uSunCol.g*.42,1.));
  // two lamps in the world: the moon on her rope, and whatever else shines most nearby. w = strength, colour.w = how fast it fades
  vec3 q=uLamp.xyz-p; float d2=dot(q,q); L+=uLampCol.rgb*uLamp.w*max(dot(n,normalize(q))*.6+.4,0.)/(1.2+d2*uLampCol.w);
  q=uLamp2.xyz-p; d2=dot(q,q); L+=uLampCol2.rgb*uLamp2.w*max(dot(n,normalize(q))*.6+.4,0.)/(1.2+d2*uLampCol2.w);
  if(uCaustic>0.){ float c1=sin(p.x*1.155+uTime*.48+sin(p.z*.9326603+uTime*.9)*1.4)+sin(p.z*1.2640002+uTime*.39+sin(p.x*.715-uTime*.35)*1.6); L+=vec3(.55,.95,.9)*uCaustic*pow(max(0.,1.-abs(c1)*.62),3.)*max(n.y,0.)*1.6; }
  if(uReach.z>0.){ vec2 h=normalize(uReach.xy-p.xz+.001); float k=reached(p); L+=uLampCol.rgb*(k*k*uWave.w+ringed(p)*1.5)*(.62+.38*dot(n,normalize(vec3(h.x,.35,h.y)))); }
  L+=vec3(.75,.85,1.1)*uFlash*(.5+.5*n.y); return L; }
vec3 haze(vec3 c,vec3 p,float keep){ vec3 v=p-uCam; float d=length(v); v/=d; float f=1.-exp(-pow(d*.00185*uHaze,1.18)); vec3 fc=sky(normalize(vec3(v.x,max(v.y,0.)*.55+.015,v.z)))*vec3(.93,.96,1.04); return mix(c,fc,f*(1.-keep)*.95); }
`;
// The ground rises gently with distance, so that far bends of the river stay in view.
const BEND = `uniform vec3 uCam; uniform float uTime,uRise,uPlane; uniform vec4 uWind; float bend(vec2 p){ float t=max(0.,length(p-uCam.xz)-28.); return uRise*(sqrt(t*t+3600.)-60.); }
vec3 sway(vec3 p,float w){ float g=sin(p.x*.35+uTime*1.3)*.6+sin(p.z*.2699806+uTime*2.1+p.x*.2)*.4; return p+vec3(.55,0.,.3)*w*(g*.8+uWind.x)*uWind.y; }`;
const SOLID_IN = `in vec3 position; in vec3 nrm; in vec4 col,mat;`;
const solidVS = ({ mirror = 0, inst = 0, far = 0 } = {}) => `${SOLID_IN} ${inst ? "in mat4 instanceMatrix; in vec4 tint;" : ""} uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${BEND}
out vec3 vP; flat out vec3 vN; out vec3 vC; out vec3 vM; out float vA; ${inst ? "flat out vec4 vT;" : ""}
void main(){ mat4 m=modelMatrix${inst ? "*instanceMatrix" : ""}; vec3 p=sway((m*vec4(position,1.)).xyz,mat.w); vP=p; vN=normalize(mat3(m)*nrm); vC=col.rgb*col.rgb; vA=col.a; vM=vec3(mat.x*8.,mat.y,mat.z); ${inst ? "vT=tint;" : ""}
  vec3 q=p; ${mirror ? "q.y=2.*uPlane-q.y;" : ""} ${far ? "" : "q.y+=bend(q.xz);"} gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
const solidFS = ({ mirror = 0, inst = 0, far = 0, hero = 0 } = {}) => COMMON + `uniform float uPlane; ${hero ? "uniform vec4 uHero;" : ""} in vec3 vP; flat in vec3 vN; in vec3 vC; in vec3 vM; in float vA; ${inst ? "flat in vec4 vT;" : ""} out vec4 o;
void main(){ ${mirror && !far ? "if(vP.y<uPlane-.02) discard;" : ""} vec3 n=normalize(vN), e=uCam; ${mirror ? "e.y=2.*uPlane-e.y;" : ""} vec3 v=normalize(e-vP); if(dot(n,v)<0.) n=-n;
  vec3 C=vC${inst ? "*vT.rgb" : ""}; vec3 c=C*${far ? "(uSunCol*max(dot(n,uSun),0.)+(uSky[2]*.5+uSky[1]*.3)*uAmb*(.6+.4*n.y))" : hero ? "vec3(0.)" : "light(vP,n,vA)"};
  ${hero ? HERO : ""}
  if(vM.y>0.){ vec3 r=reflect(-v,n); c+=sky(r)*vM.y*(.05+.5*pow(1.-max(dot(n,v),0.),4.)); c+=uSunCol*vM.y*.8*pow(max(dot(r,uSun),0.),40.); }
  ${inst ? "c+=C*vM.x*vT.a;" : "float own=1.; if(uReach.z>0.) own=mix(min(1.7,mix(uReach.w,1.,reached(vP))+ringed(vP)),1.,min(1.,vM.z*1.6)); c+=C*vM.x*own;"} o=vec4(${far ? "mix(c,sky(normalize(vec3(vP.x-uCam.x,18.,vP.z-uCam.z))),clamp(.50+.12*uHaze,0.,.95))" : "haze(c,vP,vM.z)"},1.); }`;

// The boat and its rower are what the player looks for first. However dark or gaudy the place, they never fall below a brightness
// of their own (uHero: colour and how bright), her light reaches them more strongly than the banks, and their edges catch it.
// Strong light is held back on them, and loses a little of its colour: white stays white, and every paint can be told from the next.
const HERO = `vec3 L=light(vP,n,vA), q=uLamp.xyz-vP; float face=max(dot(n,v),0.); L+=uLampCol.rgb*uLamp.w*max(dot(n,normalize(q))*.65+.35,0.)*uHero.w/(3.+dot(q,q)*.06);
  float l=dot(L,vec3(.3,.55,.15)); L+=uHero.rgb*max(0.,uHero.w*(.30+.75*face)*(.55+.45*vA)-l)*.92;
  { float m=max(L.r,max(L.g,L.b)); L=mix(L,vec3(dot(L,vec3(.3,.55,.15))),.20)*(m>1.1?(1.1+(m-1.1)*.32)/m:1.); } c=C*L; c+=(uHero.rgb*.75+uSky[1]*.5)*(C*.7+.12)*uHero.w*pow(1.-face,3.)*(.6+.4*n.y);`;

const waterVS = `in vec3 position; in vec3 dat; uniform vec4 uBoat; uniform float uDrop; out float vF; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${BEND} uniform float uCalm,uSwell; out vec3 vP; out float vD; flat out float vR; flat out vec2 vQ;
float wave(vec2 p){ return sin(p.x*.62+p.y*0.4786020+uTime*1.1)+sin(-p.x*.41+p.y*0.8958448+uTime*1.5)*.8+sin(p.x*1.3+p.y*0.2822525-uTime*1.9)*.55+sin(p.x*.2+p.y*1.7057866+uTime*2.3)*.5; }   // the second numbers repeat every 512 units, so the world can be moved back by that much unseen
void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; p.y+=wave(p.xz)*.026*uCalm; if(uSwell!=0.){ vec2 b=p.xz-uBoat.xy; float al=dot(b,uBoat.zw), ac=dot(b,vec2(-uBoat.w,uBoat.z)); p.y+=uSwell*exp(-ac*ac*.022-al*al*(al>0.?.012:.0032))*(1.+.10*sin(p.x*1.7+p.z*1.3+uTime*3.)); }      // a hill of water under the boat, longer behind it
  vF=dat.z*smoothstep(8.,50.,uBoat.y-p.z); p.y-=uDrop*vF; vP=p; vQ=p.xz; vD=-dat.x; vR=dat.y; p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const RINGS = 14;
const waterFS = COMMON + `in vec3 vP; in float vD,vF; flat in float vR; flat in vec2 vQ; out vec4 o; uniform sampler2D tRef; uniform vec2 uRes; uniform vec4 uRing[${RINGS}]; uniform vec4 uRingCol[${RINGS}]; uniform vec4 uBoat; uniform vec4 uWake; uniform float uCalm,uGold,uPlane,uSwell; uniform vec3 uWater[3]; uniform vec4 uPath;
void main(){ vec3 v=uCam-vP; float dist=length(v); v/=dist; vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(n.y<0.) n=-n; n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(70.,190.,dist)));
  float r=vR, tw=.5+.5*sin(uTime*(.8+r)+r*40.); vec3 foam=vec3(.86,.97,.95)*smoothstep(.992,.955,n.y)*step(.42,fract(r*9.7+uTime*.4))*.8*step(.001,abs(uSwell)); float bright=0.;
  // rings where the oars were: how clean the stroke was decides how much they glow
  for(int i=0;i<${RINGS};i++){ vec4 q=uRing[i]; if(q.w<=0.) continue; vec2 d=vP.xz-q.xy; float l=length(d), R=.5+q.z*1.15; if(l>R+1.5) continue; float a=q.w*exp(-q.z*.62);
    float w1=smoothstep(.16+.05*q.z,.0,abs(l-R+.10*sin(atan(d.y,d.x)*7.+q.z))), w2=smoothstep(.10,.0,abs(l-R*.55)); float k=(w1+.6*w2)*a; foam+=mix(vec3(.80,.95,.90),uRingCol[i].rgb,uRingCol[i].a)*k; n.xz+=normalize(d+.001)*w1*a*.35; bright+=k*uRingCol[i].a; }
  // where the river is filling up again, the water arrives with a white edge
  float edge=smoothstep(.06,.30,vF)*smoothstep(.72,.42,vF); foam+=vec3(.85,.97,.95)*edge*(.35+.65*step(.45,fract(r*5.3+uTime*.35)));
  // the boat's wake: two lines of shards spreading from the bow, every facet of the water shifting its own piece, and a churned line behind
  vec2 b=vP.xz-uBoat.xy; float along=dot(b,uBoat.zw), across=dot(b,vec2(-uBoat.w,uBoat.z)); float back=5.4-along; if(back>0.&&back<36.){ vec2 q=mix(b,vQ-uBoat.xy,.16); float qb=5.4-dot(q,uBoat.zw), w=.20+qb*.19, wide=.028+back*.011, side=abs(abs(dot(q,vec2(-uBoat.w,uBoat.z)))-w); float f=smoothstep(wide,wide*.5,side)*exp(-back*.085)*uWake.x*(.72+.28*step(.4,r))*smoothstep(0.,1.2,back); foam+=mix(vec3(.75,.93,.90),uWake.yzw,uGold)*f*.8; bright+=f*uGold;
    float hull=smoothstep(.75,.60,abs(across)+(r-.5)*.7)*smoothstep(8.6,9.4,back)*exp(-(back-9.)*.17)*uWake.x; foam+=mix(vec3(.70,.90,.88),uWake.yzw,max(.3,uGold))*hull*(.08+.40*tw*step(.35,r)); bright+=hull*uGold; }
  float d=vD, dd=d+(r-.5)*1.1; vec3 a=mix(uWater[0],uWater[1],smoothstep(.1,2.6,dd)); a=mix(a,uWater[2],smoothstep(2.,7.5,dd)); a=mix(a,uSky[2]*vec3(.35,.6,.7),.18); a*=.86+.28*r;
  vec3 L=light(vP,normalize(vec3(n.x*2.,1.,n.z*2.)),1.); vec3 body=a*(L*.36+.08);
  // the mirror picture is a little softer the further away: one facet there is smaller than a point of the screen, and sharp edges would crawl
  float k=clamp(7./dist,.10,1.); vec2 uv=gl_FragCoord.xy/uRes+vec2(n.x*.42,-abs(n.z)*.34-(r-.5)*.012*uCalm)*k; vec3 rf=textureLod(tRef,clamp(uv,.002,.998),1.7*smoothstep(15.,130.,dist)).rgb;
  rf=mix(rf,sky(normalize(vec3(-v.x,max(v.y,.02)+.04,-v.z))),smoothstep(2.,4.,abs(vP.y-uPlane)));      // a pool on another level mirrors the sky: the picture in tRef is true for one height only
  // round the boat the picture in the water quietens, so that nothing competes with it; and she lays her light on the facets
  float pool=exp(-(across*across*.030+along*along*.014)), lum=dot(rf,vec3(.3,.55,.15)); rf=mix(rf,rf*min(1.,(.13+.36*min(uSunCol.g,1.6))/max(lum,.001)),pool*.92);
  float f=1.-max(dot(normalize(vec3(n.x*1.6,1.,n.z*1.6)),v),0.), F=.05+.80*pow(f,3.2); vec3 c=mix(body,rf*vec3(.90,.98,.97),F);
  { vec3 q=uLamp.xyz-vP; float m2=dot(q.xz,q.xz), k=fract(r*7.7); q=normalize(q); float gl=pow(max(dot(reflect(-v,normalize(vec3(n.x*3.6+(r-.5)*.18,1.,n.z*3.6+(k-.5)*.18))),q),0.),36.); c+=uLampCol.rgb*vec3(1.,.70,.34)*min(uLamp.w,5.)*((.005+.036*smoothstep(.50,.95,r)*(.6+.4*sin(uTime*(.6+k)+k*40.)))*exp(-m2*.036)+gl*(.04+.30*smoothstep(.55,.85,fract(r*5.7+uTime*.23)))*smoothstep(6.,15.,dist)*exp(-m2*.012))*(1.-.75*min(uSunCol.g,1.)); }
  c=mix(c,uSky[0]*vec3(1.05,1.2,1.35)*(.80+.36*r),smoothstep(80.,230.,dist)*.42);
  vec3 h=reflect(-v,normalize(vec3(n.x*3.2,1.,n.z*3.2))); float sp=pow(max(dot(h,normalize(vec3(uSun.x,uSun.y*.7+.05,uSun.z))),0.),90.)*step(.45,r)*tw*smoothstep(.35,.85,lum/max(dot(uSky[1],vec3(.3,.55,.15)),.001)); c+=uSunCol*.24*sp*smoothstep(5.,18.,dist);      // only where the water mirrors open sky: a tree there would hide the sun. Close by, where facets are large, they would look like scraps of paper
  // a full moon low over the water lays a path of light on it, from under her to the boat, and every facet decides for itself when to shine. uPath: its colour, how bright (0: none)
  if(uPath.w>0.){ vec2 f0=normalize(vP.xz-uCam.xz), s0=normalize(uSun.xz); float off=(f0.x*s0.y-f0.y*s0.x)/(.040+1.1/(dist+7.)), lit=exp(-off*off)*step(0.,dot(f0,s0)), on=step(.34+.40*min(1.,abs(off)),fract(r*9.1+n.x*2.+uTime*(.05+.16*fract(r*5.)))); c+=uPath.rgb*uPath.w*lit*(.10+.90*on)*smoothstep(5.,26.,dist); }
  float fo=smoothstep(0.,.03,.17+.22*fract(r*7.3)*step(.4,r)+.05*sin(uTime*1.4+vP.z*.5)+dist*.0035-d); c=mix(c,vec3(.80,.95,.90)*(L*.30+.03+.15*min(uSunCol.g,1.)),fo*.80);
  c+=foam*(L*.28+.05+.17*min(uSunCol.g,1.))+foam*bright*.8; o=vec4(haze(c,vP,0.),1.); }`;
// Ice: a hard sheet with cracks that run between facets, blown snow in patches, and a clear dark reflection where it is swept.
const iceFS = COMMON + `in vec3 vP; in float vD,vF; flat in float vR; out vec4 o; uniform sampler2D tRef; uniform vec2 uRes; uniform vec4 uRing[${RINGS}]; uniform vec4 uRingCol[${RINGS}]; uniform vec4 uBoat; uniform vec4 uWake; uniform float uCalm,uGold; uniform vec3 uWater[3];
// patterns repeat every 512 units along the way (n cells), so the world can be moved back by that much unseen
float hs(vec2 p,float n){ p.y=mod(p.y,n); return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float ns(vec2 w,float n){ vec2 p=w*n/512.,i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i,n),hs(i+vec2(1,0),n),f.x),mix(hs(i+vec2(0,1),n),hs(i+vec2(1,1),n),f.x),f.y); }
void main(){ vec3 v=uCam-vP; float dist=length(v); v/=dist; float r=vR; vec2 w=vP.xz; float snow=smoothstep(.46,.66,ns(w,46.)+.25*ns(w,160.)-.10+smoothstep(-3.,.5,-vD)*.5);
  vec2 g=w*112./512.; vec2 ip=floor(g),fp=fract(g); float d1=9.,d2=9.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 q=vec2(i,j), h=vec2(hs(ip+q,112.),hs(ip+q+vec2(17.,0.),112.)); float d=length(q+h-fp); if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d; } float crack=smoothstep(.035,.0,d2-d1)*(1.-snow);
  vec3 n=normalize(vec3((r-.5)*.10*(1.+snow*3.),1.,(fract(r*7.7)-.5)*.10*(1.+snow*3.))), foam=vec3(0.); float bright=0.;
  for(int i=0;i<${RINGS};i++){ vec4 q=uRing[i]; if(q.w<=0.) continue; vec2 d=vP.xz-q.xy; float l=length(d); if(l>3.4) continue; float a=q.w*exp(-q.z*.5), star=pow(abs(cos(atan(d.y,d.x)*3.+q.x)),18.)*smoothstep(1.+q.z*1.4,.1,l), dot_=smoothstep(.34,.05,l); float k=(star*.8+dot_)*a; foam+=mix(vec3(.85,.95,1.),uRingCol[i].rgb,uRingCol[i].a)*k; bright+=k*uRingCol[i].a; }
  vec2 b=vP.xz-uBoat.xy; float along=dot(b,uBoat.zw), across=dot(b,vec2(-uBoat.w,uBoat.z)), back=4.-along; if(back>0.&&back<60.){ float line=smoothstep(.09,.02,abs(abs(across)-.42))*exp(-back*.05); foam+=mix(vec3(.9,.97,1.),uWake.yzw,uGold)*line*.8*step(.02,uWake.x); bright+=line*uGold; }
  vec3 L=light(vP,n,1.), a=mix(mix(uWater[1],uWater[0],r*.5),uWater[2],smoothstep(.2,.8,ns(w+vec2(90.,0.),26.))); vec3 body=a*(L*.42+.05); vec2 uv=gl_FragCoord.xy/uRes+vec2(n.x,-abs(n.z))*.10*clamp(9./dist,.1,1.); vec3 rf=textureLod(tRef,clamp(uv,.002,.998),1.7*smoothstep(15.,130.,dist)).rgb;
  float F=.10+.72*pow(1.-max(dot(n,v),0.),3.); vec3 c=mix(body,rf*vec3(.92,.98,1.02),F*(1.-snow)); c=mix(c,vec3(.93,.96,1.)*L*(.40+.08*r),snow); c+=vec3(.8,.95,1.)*crack*(.10+.25*L.g); c+=foam*(L*.3+.06)+foam*bright*.9; o=vec4(haze(c,vP,0.),1.); }`;
const depthVS = inst => `in vec3 position; in vec4 mat; ${inst ? "in mat4 instanceMatrix;" : ""} uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${BEND} void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(sway((modelMatrix${inst ? "*instanceMatrix" : ""}*vec4(position,1.)).xyz,mat.w),1.); }`;

export const geometry = p => {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(p.position, 3));
  if (p.dat) g.setAttribute("dat", new BufferAttribute(p.dat, 3));
  else { g.setAttribute("nrm", new BufferAttribute(p.nrm, 4, true)); g.setAttribute("col", new BufferAttribute(p.col, 4, true)); g.setAttribute("mat", new BufferAttribute(p.mat, 4, true)); }
  return g;
};

export function makeRenderer(canvas) {
  const gl = new WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: "high-performance", alpha: false });      // the canvas itself only ever gets the finished picture
  gl.autoClear = false; gl.outputColorSpace = LinearSRGBColorSpace; gl.setPixelRatio(1); gl.info.autoReset = false;
  const camera = new PerspectiveCamera(42, 2, .3, 2600); camera.rotation.order = "YXZ";
  const M = () => ({ value: new Matrix4() });
  const U = {
    uSun: { value: new Vector3(0, 1, 0) }, uSunCol: { value: new Vector3() }, uGlow: { value: new Vector3() }, uSky: { value: [0, 1, 2, 3].map(() => new Vector3()) }, uCam: { value: new Vector3() }, uAmb: { value: 1 }, uHaze: { value: 1 }, uTime: { value: 0 },
    mNear: M(), mFar: M(), tNear: { value: null }, tFar: { value: null }, uLamp: { value: new Vector4(0, 0, 0, 0) }, uLampCol: { value: new Vector4(1, .86, .60, .25) }, uLamp2: { value: new Vector4(0, 0, 0, 0) }, uLampCol2: { value: new Vector4(1, .62, .16, 1) }, uCaustic: { value: 0 }, uFlash: { value: 0 }, uReach: { value: new Vector4(0, 0, 0, 1) }, uWave: { value: new Vector4(0, 1, 0, 0) }, uRise: { value: .085 }, uPlane: { value: 0 }, uSunIn: { value: 1 }, uDrop: { value: 0 }, uSwell: { value: 0 }, uPath: { value: new Vector4(1, .93, .76, 0) }, uHero: { value: new Vector4(1, .93, .84, .5) }, uStars: { value: 0 }, uHole: { value: new Vector4(0, 1, 0, 0) }, uAurora: { value: 0 }, uNebula: { value: 0 },
    uWater: { value: [new Vector3(.40, .70, .52), new Vector3(.075, .50, .47), new Vector3(.018, .255, .33)] }, uWind: { value: new Vector4(.3, 1, 0, 0) },
    tRef: { value: null }, uRes: { value: new Vector2(1, 1) }, uRing: { value: Array.from({ length: RINGS }, () => new Vector4()) }, uRingCol: { value: Array.from({ length: RINGS }, () => new Vector4()) }, uBoat: { value: new Vector4(0, 0, 0, -1) }, uWake: { value: new Vector4(0, .7, .9, .88) }, uCalm: { value: 1 }, uGold: { value: 0 },
  };
  const unready = [], raw = (vertexShader, fragmentShader, o = {}) => { const m = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: U, side: DoubleSide, ...o }); unready.push(m); return m; };
  const DEPTH_FS = "precision highp float; out vec4 o; void main(){ o=vec4(1.); }";
  const mat = {
    solid: raw(solidVS(), solidFS()), solidM: raw(solidVS({ mirror: 1 }), solidFS({ mirror: 1 })), hero: raw(solidVS(), solidFS({ hero: 1 })), inst: raw(solidVS({ inst: 1 }), solidFS({ inst: 1 })), instM: raw(solidVS({ inst: 1, mirror: 1 }), solidFS({ inst: 1, mirror: 1 })),
    far: raw(solidVS({ far: 1 }), solidFS({ far: 1 })), farM: raw(solidVS({ far: 1, mirror: 1 }), solidFS({ far: 1, mirror: 1 })), water: raw(waterVS, waterFS), ice: raw(waterVS, iceFS), depth: raw(depthVS(0), DEPTH_FS), depthI: raw(depthVS(1), DEPTH_FS),
  };
  const MIRROR = new Map([[mat.solid, mat.solidM], [mat.hero, mat.solidM], [mat.inst, mat.instM], [mat.far, mat.farM]]), DEPTH = new Map([[mat.solid, mat.depth], [mat.hero, mat.depth], [mat.inst, mat.depthI]]);
  const all = new Scene(), world = new Scene(), water = new Group(), skies = new Group(), fx = new Group();      // solid things, the surface, the sky behind them, and what glows in the air
  water.renderOrder = 1; skies.renderOrder = 1.5; fx.renderOrder = 2; all.add(world, water, skies, fx);      // drawn in this order, in one go: each new go would make the phone store and fetch all four samples of every point again
  world.matrixWorldAutoUpdate = true;

  // ---- full-screen passes
  const quad = new PlaneGeometry(2, 2), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (fs, uniforms, o = {}) => {
    const m = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: "in vec3 position; out vec2 uv; void main(){ uv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...o }), s = new Scene(), q = new Mesh(quad, m);
    q.frustumCulled = false; s.add(q);
    return { u: m.uniforms, draw() { gl.render(s, flat); } };
  };
  const uInv = M(), skyFS = COMMON + `in vec2 uv; out vec4 o; uniform mat4 uInv; uniform float uFlip,uSunIn,uStars,uAurora,uNebula; uniform vec4 uHole;
    float hs(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); } float ns(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }
    vec3 starry(vec3 d){ vec3 c=vec3(0.); for(int k=0;k<2;k++){ vec3 p=d*(k==0?64.:118.), i=floor(p), f=fract(p)-.5; float h=hs(i+float(k)*9.1); if(h>.955){ vec3 off=(vec3(hs(i+1.7),hs(i+4.3),hs(i+8.9))-.5)*.6; float l=length(f-off), b=(h-.955)/.045; c+=mix(vec3(.75,.85,1.1),vec3(1.1,.9,.7),hs(i+2.2))*smoothstep(k==0?.14:.11,.02,l)*(.35+1.9*b*b)*(.75+.25*sin(uTime*(1.+3.*b)+h*900.)); } } return c; }
    vec3 wreath(vec3 d){ vec3 p=d*68., i=floor(p), f=fract(p)-.5; float h=hs(i+3.7); if(h<.80) return vec3(0.); vec3 off=(vec3(hs(i+1.7),hs(i+4.3),hs(i+8.9))-.5)*.5; float b=(h-.80)/.20; return mix(vec3(.75,.85,1.1),vec3(1.1,.9,.7),hs(i+2.2))*smoothstep(.23,.04,length(f-off))*(.45+2.*b*b*b)*(.75+.25*sin(uTime*(1.+3.*b)+h*900.)); }      // many stars, close together: round the place where one is missing
    void main(){ vec4 q=uInv*vec4(uv*2.-1.,1.,1.); vec3 d=normalize(q.xyz/q.w-uCam); if(uFlip>.5) d=normalize(vec3(d.x,abs(d.y)+.02,d.z)); vec3 c=sky(d);
      if(uNebula>0.){ vec3 p=d*2.2+vec3(3.,1.,7.); float n1=ns(p)*.6+ns(p*2.1)*.3+ns(p*4.7)*.14, n2=ns(p*1.3+5.)*.7+ns(p*3.1+2.)*.3; c+=uNebula*(vec3(.34,.10,.42)*pow(smoothstep(.42,.86,n1),1.5)+vec3(.05,.24,.40)*pow(smoothstep(.40,.9,n2),1.4)+vec3(.55,.28,.16)*pow(smoothstep(.60,.95,n1*n2*1.9),2.)); }
      if(uStars>0.){ vec3 st=starry(d); if(uHole.w>0.){ float a=acos(clamp(dot(d,uHole.xyz),-1.,1.))/uHole.w, out1=smoothstep(.97,1.03,a), by=exp(-max(0.,a-1.)*.75); st=(st*(1.4+by)+starry(d*.55)*1.1+wreath(d)*by*1.7)*out1; c*=mix(.45,1.,out1); } c+=st*uStars*mix(1.,smoothstep(.02,.22,d.y),1.-uNebula); }
      if(uAurora>0.&&d.y>0.){ vec2 p=d.xz/(d.y+.22); for(int k=0;k<3;k++){ float f=float(k), w=sin(p.x*(1.1+.3*f)+uTime*.10*(1.+f*.4)+sin(p.y*.9+uTime*.07+f*2.)*1.3)*.5+p.y*.5-.6-f*.55, a=exp(-w*w*34.)*(.55+.45*sin(p.x*9.+uTime*.6+f)); c+=uAurora*a*mix(vec3(.08,.72,.42),vec3(.42,.16,.72),clamp(d.y*1.5+f*.15,0.,1.))*smoothstep(.02,.22,d.y)*.55; } }
      vec3 s=normalize(uSun); float a=max(dot(d,s),0.); c+=uSunCol*(smoothstep(.99955,.99985,a)*2.+pow(a,400.)*.35)*step(0.,d.y)*(uFlip>.5?.55*uSunIn:1.)*smoothstep(.5,1.5,uSunCol.r); c+=vec3(.7,.8,1.05)*uFlash*(.35+.4*smoothstep(-.1,.5,d.y)); o=vec4(c,1.); }`;
  // the sky comes last and lies behind everything, so it is worked out only where it is seen. [0] as it is, [1] as the water mirrors it
  const sky = [0, 1].map(flip => { const m = new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: "in vec3 position; out vec2 uv; void main(){ uv=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }", fragmentShader: skyFS, uniforms: { ...U, uInv, uFlip: { value: flip } }, depthWrite: false })); m.frustumCulled = false; skies.add(m); return m; });
  const H = "precision highp float; in vec2 uv; out vec4 o; ";
  const blurU = { t: { value: null }, d: { value: new Vector2() }, th: { value: 0 } };
  const blur = pass(H + `uniform sampler2D t; uniform vec2 d; uniform float th; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-6;i<=6;i++){ float g=exp(-float(i*i)/13.); vec3 x=min(texture(t,uv+d*float(i)).rgb,vec3(12.)); if(th>0.){ float l=max(x.r,max(x.g,x.b)); x*=smoothstep(th,th*1.9,l); } c+=x*g; w+=g; } o=vec4(c/w,1.); }`, blurU);
  const finalU = { t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, uAspect: { value: 2 }, uBoost: { value: 0 }, uTime: U.uTime, uFade: { value: 1 }, uFadeCol: { value: new Vector3(.86, .92, .95) }, uVig: { value: 1 }, uTint: { value: new Vector3(1, 1, 1) } };
  const final = pass(H + `uniform sampler2D t,b0,b1,b2; uniform float uAspect,uBoost,uTime,uFade,uVig; uniform vec3 uFadeCol,uTint; vec3 film(vec3 x){ x*=.86; return clamp((x*(2.35*x+.06))/(x*(2.18*x+.62)+.12),0.,1.); }
    void main(){ vec2 q=uv-vec2(.5,.52); float rad=length(q*vec2(1.,.86)); vec3 c; if(uBoost>.01){ vec2 s=q*uBoost*.010*rad; c=vec3(texture(t,uv-s).r,texture(t,uv).g,texture(t,uv+s).b); } else c=texture(t,uv).rgb;
      c+=texture(b0,uv).rgb*.22+texture(b1,uv).rgb*.30+texture(b2,uv).rgb*.34;
      if(uBoost>.01){ float a=atan(q.y,q.x*uAspect)*22., i=floor(a), h=fract(sin(i*91.7)*437.5), l=smoothstep(.5,.0,abs(fract(a)-.5)*(3.+4.*h)); float run=fract(h*7.+uTime*(1.1+h)); c+=vec3(1.,.80,.45)*l*smoothstep(.30,.62,rad)*smoothstep(.0,.25,run)*smoothstep(1.,.5,run)*uBoost*.30*step(.45,h); }
      c*=1.-.50*uVig*smoothstep(.32,.82,rad); c=film(c*uTint); float l=dot(c,vec3(.25,.65,.10)); c=mix(vec3(l),c,1.10); c=pow(max(c,0.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.22); c+=vec3(.012,.0,.02)*(1.-l);
      float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5; o=vec4(mix(uFadeCol,c,uFade)+n/255.,1.); }`, finalU);

  // ---- surfaces to draw on
  const target = (w, h, o = {}) => new WebGLRenderTarget(w, h, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, ...o });
  const shadow = size => { const t = new WebGLRenderTarget(size, size); t.depthTexture = new DepthTexture(size, size, UnsignedIntType); t.depthTexture.compareFunction = LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = LinearFilter; return t; };
  const near = shadow(2048), far = shadow(2048);
  U.tNear.value = near.depthTexture; U.tFar.value = far.depthTexture;
  const reflection = target(8, 8, { samples: 4, minFilter: LinearMipmapLinearFilter, resolveDepthBuffer: false }), frame = target(8, 8, { samples: 4, resolveDepthBuffer: false }), glow = [4, 8, 20].map(() => [target(8, 8, { depthBuffer: false }), target(8, 8, { depthBuffer: false })]);
  U.tRef.value = reflection.texture; finalU.t.value = frame.texture; glow.forEach((g, i) => { finalU["b" + i].value = g[1].texture; });
  let W = 0, Hh = 0;
  function resize(w, h) {
    if (w === W && h === Hh) return;
    W = w; Hh = h;
    gl.setSize(w, h, false);
    frame.setSize(w, h); reflection.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    glow.forEach((g, i) => g.forEach(t => t.setSize(Math.ceil(w / [4, 8, 20][i]), Math.ceil(h / [4, 8, 20][i]))));
    U.uRes.value.set(w, h); finalU.uAspect.value = w / h; camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  /** The four samples of every point have been made into one: the phone need not store them. */
  function forget(t) { const f = gl.properties.get(t).__webglMultisampledFramebuffer, c = gl.getContext(); if (!f) return; gl.state.bindFramebuffer(c.DRAW_FRAMEBUFFER, f); c.invalidateFramebuffer(c.DRAW_FRAMEBUFFER, [c.COLOR_ATTACHMENT0, c.DEPTH_ATTACHMENT]); }
  /** Smaller copies of the mirror picture, for water further off: only after forget(), or the four samples would be stored after all, and no more than the two that are looked at. */
  function soften(t) { const c = gl.getContext(); gl.state.bindTexture(c.TEXTURE_2D, gl.properties.get(t.texture).__webglTexture); c.texParameteri(c.TEXTURE_2D, c.TEXTURE_MAX_LEVEL, 2); c.generateMipmap(c.TEXTURE_2D); gl.state.unbindTexture(); }
  /** Every pass begins with a clear, also where all of it is painted over: otherwise the phone fetches what was there before. */
  function onto(t) { gl.setRenderTarget(t); gl.clear(); }
  const swapped = [];
  function withMaterials(map, keep, draw) {      // draw the same world with other shaders, leaving out what does not take part
    swapped.length = 0;
    world.traverse(m => { if (!m.isMesh) return; const to = map.get(m.material), ok = to && keep(m); swapped.push([m, m.material, m.visible]); if (ok) m.material = to; else m.visible = false; });
    draw();
    for (const [m, was, vis] of swapped) { m.material = was; m.visible = vis; }
  }
  const light = new OrthographicCamera(), at = new Vector3(), dir = new Vector3();
  function drawShadow(t, matrix, centre, radius, depth, reach) {
    dir.copy(U.uSun.value);
    light.left = light.bottom = -radius; light.right = light.top = radius; light.near = 1; light.far = depth * 2; light.updateProjectionMatrix();
    light.up.set(0, 0, 1); light.position.copy(centre).addScaledVector(dir, depth); light.lookAt(centre); light.updateMatrixWorld();
    // step in whole shadow pixels, or edges crawl while the boat moves
    const px = radius * 2 / 2048, e = light.matrixWorld.elements, rx = at.set(e[0], e[1], e[2]).dot(centre), ry = at.set(e[4], e[5], e[6]).dot(centre);
    const mx = Math.round(rx / px) * px - rx, my = Math.round(ry / px) * px - ry;
    light.position.x += e[0] * mx + e[4] * my; light.position.y += e[1] * mx + e[5] * my; light.position.z += e[2] * mx + e[6] * my; light.updateMatrixWorld();
    matrix.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse);
    onto(t); withMaterials(DEPTH, m => !m.userData.noShadow && (!m.userData.s || Math.abs(m.userData.s() - centre.z) < reach), () => gl.render(world, light));
    const c = gl.getContext(); c.invalidateFramebuffer(c.FRAMEBUFFER, [c.COLOR_ATTACHMENT0]);      // only how far everything is from the light is wanted, not a white picture of it
  }
  let farAt = new Vector3(1e9, 0, 0), farSun = new Vector3(), farAge = 0;
  const nearC = new Vector3(), farC = new Vector3();
  canvas.addEventListener("webglcontextrestored", () => farAt.set(1e9, 0, 0));      // the far shadows went with everything else

  /** Shaders are made ready as soon as they are known, mostly behind the fade into a world. Otherwise the picture stumbles when a thing is seen for the first time. */
  function makeReady() { const s = new Scene(); for (const m of unready.splice(0)) s.add(new Mesh(quad, m)); gl.compile(s, camera); }
  function render(o) {
    if (unready.length) makeReady();
    camera.updateMatrixWorld(); U.uCam.value.copy(camera.position);
    gl.info.reset();
    nearC.copy(o.focus); farC.copy(o.focus).addScaledVector(o.ahead, 78); farC.y = 6 + (o.level ?? 0);
    drawShadow(near, U.mNear.value, nearC, 24, 60, 60);
    if (farAt.distanceTo(farC) > 7 || farSun.distanceTo(U.uSun.value) > .02 || ++farAge > 240) { farAge = 0; farAt.copy(farC); farSun.copy(U.uSun.value); drawShadow(far, U.mFar.value, farC, 128, 230, 170); }
    uInv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    skies.visible = !R.ownSky;
    if (water.children.length) {      // no water, no mirror
      water.visible = fx.visible = sky[0].visible = false; sky[1].visible = true; onto(reflection);
      withMaterials(MIRROR, m => !m.userData.noMirror && (!m.userData.s || Math.abs(m.userData.s() - camera.position.z) < 270), () => gl.render(all, camera)); forget(reflection); soften(reflection);
    }
    water.visible = fx.visible = sky[0].visible = true; sky[1].visible = false; onto(frame); gl.render(all, camera); forget(frame);
    glow.forEach(([a, b], i) => {
      const src = i ? glow[i - 1][1] : frame, w = a.width, h = a.height;
      blurU.t.value = src.texture; blurU.th.value = i ? 0 : 1.25; blurU.d.value.set(1 / w, 0); onto(a); blur.draw();
      blurU.t.value = a.texture; blurU.th.value = 0; blurU.d.value.set(0, 1 / h); onto(b); blur.draw();
    });
    onto(null); final.draw();
  }
  function setMood(m) {
    U.uSun.value.set(...m.sun); U.uSunCol.value.set(...m.sunCol); U.uGlow.value.set(...m.glow); m.sky.forEach((c, i) => U.uSky.value[i].set(...c));
    U.uAmb.value = m.amb; U.uHaze.value = m.haze; U.uStars.value = m.stars; U.uAurora.value = m.aurora; U.uNebula.value = m.nebula; U.uCaustic.value = m.caustic; U.uHero.value.w = m.hero;
  }
  function instances(geo, count) {
    const m = new InstancedMesh(geo, mat.inst, count); m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage);
    geo.setAttribute("tint", new InstancedBufferAttribute(new Float32Array(count * 4).fill(1), 4)); return m;
  }
  gl.setClearColor(0x000000, 1);
  /** Tell how a material of your own is drawn in the reflection, and (optionally) how it casts shadows. */
  const addMirror = (own, mirrored) => MIRROR.set(own, mirrored), addDepth = (own, depth) => DEPTH.set(own, depth);
  /** ownSky: this world paints its own sky all round. Reset on entering a world. */
  const R = { ownSky: false, gl, camera, U, addMirror, addDepth, mat, world, water, fx, resize, render, setMood, instances, finalU, RINGS, raw, COMMON, BEND, size: () => [W, Hh] };
  return R;
}
