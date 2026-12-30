// The White: the ice and what is under it, northern lights, snow that hangs in the air, the boats that were left, and everything that wakes when she passes.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3, Vector4 } from "../../../lib/three.module.min.js";
import { clamp, h2, hex, lerp, seed, smooth } from "../maths.js";
import white, { EDGE, END, kindAt } from "../worlds/white.js";
import * as I from "../worlds/white-models.js";
const { PAL } = I;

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
  vec2 uv=gl_FragCoord.xy/uRes+vec2(n.x,-abs(n.z))*.55*clamp(9./dist,.08,1.); vec3 rf=texture(tRef,clamp(uv,.002,.998)).rgb; rf=mix(rf,sky(normalize(vec3(-v.x,max(v.y,.02)+.02,-v.z))),smoothstep(.4,2.,abs(vP.y-uPlane)));
  float F=.05+.88*pow(1.-max(dot(vec3(0.,1.,0.),v),0.),3.4); float clear=max(-vF,0.)*(1.-snow); c=mix(c,rf*vec3(.93,.98,1.02),F*(1.-snow)*(1.-.5*line));
  c+=vec3(.72,.92,1.)*line*(L*.24+.03);
  vec3 white=mix(vec3(.80,.88,.99),vec3(.94,.95,.99),deep)*L*(.66+.10*r); float gl=hs(floor(w*7.),3584.); white+=(uSunCol*.5+uLampCol.rgb*uLamp.w*.06+.10)*smoothstep(.994,1.,gl)*step(.5,fract(gl*913.+dot(v,vec3(3.,5.,4.))*2.))*smoothstep(34.,8.,dist)*1.6;
  c=mix(c,white,snow); c=mix(c,mix(vec3(.75,.92,1.)*(L*.42+.04),vec3(.30,.48,.80)*L*.55,snow),groove*.85); c+=mix(vec3(0.),uWake.yzw,uGold)*groove*uGold*1.2; bright+=groove*uGold*.5;
  c+=foam*(L*.30+.05)+foam*bright*.9; c=haze(c,vP,0.); o=vec4(c,mix(1.,.10+.9*max(F,max(line,air*.6)),clear)); }`;

export default function (stage) {
  const { R, halos, moon } = stage, U = R.U, own = [], add = (m, scene = R.world) => { scene.add(m); own.push(m); return m; };
  Object.assign(U, { uTrack: { value: new Vector4() }, uEdge: { value: -1e9 }, uPull: { value: new Vector4(0, 0, 0, 0) }, uNorth: { value: 0 } });
  const ice = R.raw(iceVS(R), iceFS(R), { transparent: true }); stage.surfaceMat = ice;

  seed(31); const line = stage.mesh(I.skyline, { mat: R.mat.far, shadow: false });

  return {
    tick(dt) {
      const s = stage.s, x = white.path(s), xa = white.path(s - 9) - x, xb = white.path(s - 26) - x;      // the way behind the boat, as a curve through three places
      const b = (xb / 26 - xa / 9) / 17, a = xa / 9 - b * 9; U.uTrack.value.set(a, b, 0, 0); U.uEdge.value = s > EDGE - 900 ? stage.z(EDGE) : -1e9;
      line.position.set(R.camera.position.x, white.waterY(s) - 4, R.camera.position.z);
    },
    event() {},
    dispose() { for (const m of own) { m.removeFromParent(); m.geometry.dispose(); } stage.remove(line); ice.dispose(); },
  };
}
