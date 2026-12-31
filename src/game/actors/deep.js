// The Deep: water that has weight and colour, and everything in it that moves.
import { AdditiveBlending, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, SphereGeometry, Vector2, Vector3, Vector4, Group } from "../../../lib/three.module.min.js";
import { clamp, lerp, mulberry, seed, smooth } from "../maths.js";
import { MARK_EVERY, UNITS_PER_METRE } from "../course.js";
import deep, { ANGLER, BED, CALF, EDGE, END, FOUND, GREAT_SHIP, STATUES, WHALE, bellAt, jellies, poolAt, pools, room, schools, sleeper, smokers } from "../worlds/deep.js";
import * as D from "../worlds/deep-models.js";
import { telling } from "./told.js";

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), COLD = [.42, .74, 1], BOXES = 512;

// ---- what light does down here, shared by everything the Deep draws itself
const FIELDS = `uniform vec4 uHer,uHerGlow,uBeat[3],uShade,uPush,uBoat; uniform vec3 uPulse; uniform vec2 uKindle; uniform float uBelow,uShaft,uSnow;`;
const WATER = `${FIELDS}
float beat(vec3 p){ float a=0.; for(int i=0;i<3;i++){ vec4 b=uBeat[i]; if(b.w<=0.) continue; float d=(length(p.xz-b.xy)-b.z)/(2.5+b.z*.10); a+=b.w*exp(-d*d); } return a; }
float woken(vec3 p,float h){ if(uHer.w<=0.) return 0.; vec3 q=p-uHer.xyz; q.xz-=uBoat.zw*uHer.w*.32; float r=length(q*vec3(1.,.7,1.)); return smoothstep(uHer.w,uHer.w*.62,r*(.86+.28*h)); }
vec3 around(vec3 v){ return sky(normalize(vec3(v.x,max(v.y,0.)*.8+.012,v.z)))*mix(1.,1.-uBelow*.94,smoothstep(.03,.62,-v.y)); }
vec3 hers(vec3 v,float d){ vec3 t=uHer.xyz-uCam; float k=clamp(dot(t,v),0.,d); vec3 q=t-v*k; float e=dot(q,q); return uHerGlow.rgb*uHerGlow.w*(.62/(1.+e*.05)+.24/(1.+e*.008)); }
vec3 water(vec3 c,vec3 p,float keep){ vec3 v=p-uCam; float d=length(v); v/=d; float f=1.-exp(-pow(d*.00185*uHaze,1.18)); return mix(c,around(v),f*(1.-keep))+hers(v,d); }
float dimmed(vec3 p){ return 1.-uShade.w*smoothstep(1.15,.35,length((p.xz-uShade.xy)/vec2(uShade.z*.30,uShade.z))); }
// her own light, which reaches further than any lamp
vec3 kindled(vec3 p,vec3 n){ if(uKindle.x<=0.) return vec3(0.); vec3 q=uHer.xyz-p; float d=dot(q,q); return uHerGlow.rgb*uKindle.x*max(dot(n,q)/sqrt(d+.01)*.55+.45,0.)/(1.+d*uKindle.y); }
// glow is one number that says when: always, when a pull's ring of light runs over it, or once she has woken it.
// What sleeps shows its colour for a moment too, when a ring passes: it was there all along
vec3 shine(vec3 c,float g,float w,float b,out vec3 own){ own=c; float e; if(g>=5.5){ w=max(w,.55*min(b,1.)); e=(g-5.6)*w*(1.+.8*b); own=mix(mix(vec3(dot(c,vec3(.35,.5,.15)))*vec3(.62,.74,.90),c,.10)*.5,c,w); } else if(g>=2.95) e=(g-3.)*(.10+1.7*b+.5*w); else e=g; return own*max(e,0.); }
`;
const DRIFT = `${FIELDS} vec3 drift(vec3 p,float w){ if(w<=0.) return p; float a=sin(p.x*.05+uTime*.50+p.y*.04)+.5*sin(p.z*.0736311+uTime*.85+p.x*.11); p+=vec3(1.,-.18*abs(a),.45)*w*a*4.4; vec2 q=p.xz-uPush.xy; float l=dot(q,q); p.xz+=q/sqrt(l+4.)*w*exp(-l*.007)*(3.+7.*uPush.w); return p; }`;

function materials(R) {
  Object.assign(R.U, { uHer: { value: new Vector4() }, uHerGlow: { value: new Vector4(1, .70, .38, 0) }, uKindle: { value: new Vector2(0, .01) }, uBeat: { value: [0, 1, 2].map(() => new Vector4()) }, uPulse: { value: new Vector3() }, uShade: { value: new Vector4(0, 0, 60, 0) }, uPush: { value: new Vector4() }, uBelow: { value: 0 }, uShaft: { value: 0 }, uSnow: { value: 0 } });
  const DEPTH_FS = "precision highp float; out vec4 o; void main(){ o=vec4(1.); }", OUT = "out vec3 vP; flat out vec3 vN; out vec3 vC; out vec3 vM; out float vA; flat out float vH;";
  const lit = (normal, tint = "") => R.COMMON + WATER + `uniform float uPlane; in vec3 vP; flat in vec3 vN; in vec3 vC; in vec3 vM; in float vA; flat in float vH; out vec4 o;
void main(){ vec3 n=${normal}, v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; float w=woken(vP,vH), b=beat(vP); vec3 own, e=shine(vC,vM.x,w,b,own); float low=uPlane-vP.y, far=smoothstep(44.,66.,low); vec3 L=far<1.?light(vP,n,vA):vec3(0.); if(far>0.) L=mix(L,light(vP-vec3(0.,0.,4000.),n,vA),far);      // so far down nothing throws a sharp shadow
  vec3 c=own*((L+kindled(vP,n))*dimmed(vP)+uPulse*min(b,1.2)*(.8+.9*max(n.y,0.)))+e;      // the ring of a pull shows the place itself, not only what glows in it
  if(vM.y>0.){ vec3 r=reflect(-v,n); c+=around(r)*vM.y*(.05+.55*pow(1.-max(dot(n,v),0.),4.)); } ${tint}
  c=water(c,vP,vM.z); low=max(smoothstep(108.,180.,low),smoothstep(62.,82.,low)*smoothstep(34.,112.,abs(vP.x-uBoat.x))); if(low>0.) c=mix(c,around(-v)+hers(-v,400.),low); o=vec4(c,1.); }`;      // and deeper still there is only water
  const FIELDS4 = `in vec3 position; in vec3 nrm; in vec4 col,mat; uniform mat4 modelMatrix,viewMatrix,projectionMatrix;`, PASS = "vC=col.rgb*col.rgb; vA=col.a; vM=vec3(mat.x*8.,mat.y,mat.z); vH=fract(sin(float(gl_VertexID/3)*12.9898)*43758.5453);";
  const still = R.raw(`${FIELDS4} ${R.BEND} ${DRIFT} ${OUT} void main(){ vec3 p=drift((modelMatrix*vec4(position,1.)).xyz,mat.w); vP=p; vN=normalize(mat3(modelMatrix)*nrm); ${PASS} gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, lit("normalize(vN)"));
  R.addDepth(still, R.raw(`in vec3 position; in vec4 mat; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND} ${DRIFT} void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(drift((modelMatrix*vec4(position,1.)).xyz,mat.w),1.); }`, DEPTH_FS));
  /** Something with a body that swims. swim: where it is in its beat, how far the tail goes, how far the wings go, how long it is. */
  const swimmer = () => { const swim = new Vector4(0, 0, 0, 1), m = R.raw(`${FIELDS4} uniform vec4 uSwim; ${OUT} void main(){ vec3 q=position; float b=smoothstep(-.2,1.,q.z/uSwim.w); q.y+=uSwim.y*b*b*sin(uSwim.x-b*2.3); q.y+=uSwim.z*mat.w*sin(uSwim.x-mat.w*1.3+.8); q.x*=1.-.10*mat.w*abs(sin(uSwim.x-1.)); vec3 p=(modelMatrix*vec4(q,1.)).xyz; vP=p; vN=nrm; ${PASS} gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, lit("normalize(cross(dFdx(vP),dFdy(vP)))"), { uniforms: { ...R.U, uSwim: { value: swim } } }); m.swim = swim; return m; };
  /** Thousands of fish in one go. Each knows its own round; the shader moves them, and opens the school where the boat is. */
  const school = () => { const u = { uAt: { value: new Vector4() }, uForm: { value: new Vector4(1, 8, 5, 1) }, uTintA: { value: new Vector3(.7, .8, .9) }, uTintB: { value: new Vector3(.5, .7, .9) }, uLit: { value: 1 } }, m = R.raw(`${FIELDS4} in mat4 instanceMatrix; in vec4 tint; uniform vec4 uAt,uForm,uPush; uniform vec3 uTintA,uTintB,uCam; uniform float uTime,uLit; ${OUT}
vec3 place(float t){ float r=.22+.78*sqrt(tint.x), a=6.2832*tint.y+t*uForm.x*(1.15-.5*r); vec3 p=vec3(cos(a)*r*uAt.w,(tint.z*2.-1.)*uForm.y*(1.05-.45*r)+sin(a*2.+tint.w*6.+t*.4)*uForm.y*.14,sin(a)*r*uAt.w*.82); p+=.5*vec3(sin(t*1.7+tint.w*40.),sin(t*1.3+tint.w*70.),cos(t*1.5+tint.w*50.)); p+=uAt.xyz; vec3 q=p-vec3(uPush.x,uPush.z+.8,uPush.y); vec3 m=q*vec3(1.,1.15,q.z>0.?.26:.5); float d=length(m)+.01, k=sqrt(d*d+uForm.z*uForm.z)/d; p.xy+=q.xy*(k-1.); return p; }
void main(){ vec3 a=place(uTime), f=normalize(place(uTime+.06)-a), x=normalize(cross(vec3(0.,1.,0.),f)), y=cross(f,x); vec3 q=position*uForm.w*(.7+.6*tint.w)*smoothstep(5.,17.,length(a-uCam)); q.x+=sin(uTime*11.+tint.w*60.+q.z*3.)*.10*uForm.w*(q.z+.6); vec3 p=a+x*q.x+y*q.y-f*q.z; vP=p; vN=nrm; ${PASS} vC*=mix(uTintA,uTintB,step(.5,fract(tint.w*13.))); float tw=.5+.5*sin(uTime*(1.3+2.*tint.x)+tint.w*70.); vM.x*=uLit*mix(.12,1.,tw*tw*tw); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    lit("normalize(cross(dFdx(vP),dFdy(vP)))"), { uniforms: { ...R.U, ...u } }); Object.assign(m, { at: u.uAt.value, form: u.uForm.value, a: u.uTintA.value, b: u.uTintB.value, lit: u.uLit }); return m; };
  /** Jellyfish: light with an edge. uSong: 0 each for itself, 1 all with your stroke; and where in the beat you are. */
  Object.assign(R.U, { uSong: { value: new Vector4(0, 0, 0, 0) } });
  const jelly = R.raw(`${FIELDS4} in mat4 instanceMatrix; in vec4 tint; uniform vec4 uSong; uniform float uTime; out vec3 vP; flat out vec3 vT; out float vG,vS; void main(){ float own=fract(tint.w)*6.2832*7.+uTime*1.55, k=mix(sin(own),uSong.y,uSong.x), y=position.y, t=mat.w; vec3 q=position;
    float bell=1.+(t>0.?.12:.20)*k*(t>0.?1.-t:1.-.55*max(y,0.)); q.xz*=bell; if(t<=0.) q.y*=1.-.16*k; float a=own-t*4.4; q.x+=sin(a)*.42*t; q.z+=cos(a*.8+1.)*.36*t; q.y*=1.+.10*k*t; vec3 p=(modelMatrix*instanceMatrix*vec4(q,1.)).xyz; p.y+=k*.35; vP=p; vT=tint.rgb; vG=mat.x*8.; vS=t; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    R.COMMON + FIELDS + `uniform vec4 uSong; in vec3 vP; flat in vec3 vT; in float vG,vS; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))), v=uCam-vP; float d=length(v), e=1.-abs(dot(n,v/d)), a=(.10+.62*e*e)*vG*(1.-.75*vS)*(1.+uSong.z); o=vec4(vT*a*exp(-pow(d*.0021*uHaze,1.2)),1.); }`, { blending: AdditiveBlending, transparent: true, depthWrite: false });
  // the water itself, out to where nothing can be seen: its colour, the fan of light from above, and the dark below
  const far = R.raw(`in vec3 position; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uCam; out vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(uCam+position*900.,1.); }`,
    R.COMMON + WATER + `in vec3 vD; out vec4 o; void main(){ vec3 d=normalize(vD), c=around(d); vec3 s=normalize(uSun), x=normalize(cross(s,vec3(0.,0.,1.))), y=cross(s,x); float a=atan(dot(d,x),dot(d,y)), k=max(dot(d,s),0.);
    float r=(.5+.5*sin(a*9.+uTime*.11))*(.5+.5*sin(a*23.-uTime*.17+2.))+.6*(.5+.5*sin(a*41.+uTime*.23))*(.5+.5*sin(a*14.-uTime*.07)); c+=uSunCol*uShaft*r*(.05*pow(k,2.)+.16*pow(k,7.));
    if(uCaustic>0.&&d.y>.12){ vec2 p=d.xz/d.y*3.2; float w=sin(p.x*1.9+uTime*.7+sin(p.y*1.4+uTime*.5)*1.5)+sin(p.y*2.2-uTime*.6+sin(p.x*1.1)*1.7); c+=uSunCol*uCaustic*.22*pow(max(0.,1.-abs(w)*.6),2.)*smoothstep(.12,.7,d.y); }
    o=vec4(c+hers(d,400.),1.); }`, { depthTest: false, depthWrite: false });
  // ice that can be looked into: clear where you look straight at it, bright along its edges, with cracks that catch the light
  const pane = R.raw(`${FIELDS4} ${OUT} void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vP=p; vN=normalize(mat3(modelMatrix)*nrm); ${PASS} gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    R.COMMON + WATER + `in vec3 vP; flat in vec3 vN; in vec3 vC; in vec3 vM; in float vA; flat in float vH; out vec4 o; void main(){ vec3 n=normalize(vN), v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; float f=1.-dot(n,v), w=woken(vP,.5); vec3 q=vP-v*2.4; float k=abs(sin(q.y*.31+1.9*sin(q.x*.23+q.z*.17)+vH*5.)), crack=smoothstep(.045,.0,k)*smoothstep(.2,.7,sin(q.x*.4-q.y*.2+vH*9.)); vec3 c=mix(vec3(.16,.50,.66),vec3(.72,.95,1.),f)*(uSky[1]*1.1+.10)+around(reflect(-v,n))*.55*f+uHerGlow.rgb*w*(.10+.34*f*f+.7*crack); float a=.13+.50*f*f+.40*crack; o=vec4(water(c,vP,0.),a); }`, { transparent: true, depthWrite: false });
  return { still, far, jelly, swimmer, school, pane };
}

/** Beams of light that stand in the water. They stay where they are while you pass them. */
function shafts(R, count) {
  const g = new PlaneGeometry(2, 1, 1, 6), r = mulberry(5); g.deleteAttribute("normal"); g.deleteAttribute("uv");
  g.setAttribute("place", new InstancedBufferAttribute(new Float32Array(Array.from({ length: count * 4 }, (_, i) => (i % 4 === 2 ? 1.2 + 5.5 * r() ** 2 : r()))), 4));
  const m = new InstancedMesh(g, R.raw(`in vec3 position; in vec4 place; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uCam,uSun; uniform vec4 uBoat; uniform float uTime; out vec3 vU; out vec3 vP;
void main(){ vec2 box=vec2(170.,170.6666667), at=uBoat.xy+uBoat.zw*52., b=place.xy*box; b=mod(b-at+box*.5,box)-box*.5+at; float t=.5-position.y; vec3 p=vec3(b.x,uCam.y-30.,b.y)+uSun/uSun.y*(1.-t)*84.; vec3 s=normalize(cross(uSun,p-uCam)); p+=s*position.x*place.z*(.7+.6*t); vP=p; vU=vec3(position.x,t,place.w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `precision highp float; in vec3 vU; in vec3 vP; out vec4 o; uniform vec3 uCam,uSunCol; uniform float uShaft,uTime,uHaze; void main(){ float d=length(vP-uCam), a=1.-vU.x*vU.x; a=a*a*smoothstep(0.,.25,vU.y)*smoothstep(1.,.45,vU.y)*(.5+.5*sin(uTime*(.22+.3*vU.z)+vU.z*50.))*smoothstep(7.,34.,d)*exp(-d*uHaze*.0040); o=vec4(uSunCol*uShaft*a*.115,1.); }`, { blending: AdditiveBlending, transparent: true, depthWrite: false }), count);
  for (let i = 0; i < count; i++) m.setMatrixAt(i, new Matrix4());
  m.frustumCulled = false; return m;
}
/** What drifts down through the water, always: it is always around you, and never moves with you. */
function snow(R, count) {
  const g = new PlaneGeometry(2, 2), r = mulberry(8); g.deleteAttribute("normal"); g.deleteAttribute("uv");
  g.setAttribute("place", new InstancedBufferAttribute(new Float32Array(Array.from({ length: count * 4 }, () => r())), 4));
  const m = new InstancedMesh(g, R.raw(`in vec3 position; in vec4 place; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uCam,uSky[4]; uniform vec4 uBoat,uLamp,uLampCol; uniform float uTime,uSnow,uHaze; out vec2 vU; out vec3 vC;
void main(){ vec3 box=vec2(76.,64.).xxy; box.y=38.; vec3 at=vec3(uBoat.x,uCam.y,uBoat.y)+vec3(uBoat.z,0.,uBoat.w)*22., b=place.xyz*box; b.y-=uTime*(.25+.5*place.w); b.x+=sin(uTime*.3+place.w*40.)*.8; b=mod(b-at+box*.5,box)-box*.5+at; vec4 v=viewMatrix*vec4(b,1.); float d=-v.z, z=(.028+.075*place.w*place.w)*(d<2.5?0.:1.); v.xy+=position.xy*z*(1.+.012*d); vU=position.xy;
vec3 q=uLamp.xyz-b; vC=(uSky[2]*.75+uSky[3]*.35+vec3(.02,.03,.045)+uLampCol.rgb*uLamp.w*.9/(1.+dot(q,q)*.03))*smoothstep(1.,.75,place.w*.0+fract(place.w*7.3)/max(uSnow,.01)*.75)*exp(-d*.012*uHaze*.4); gl_Position=projectionMatrix*v; }`,
    `precision highp float; in vec2 vU; in vec3 vC; out vec4 o; void main(){ float r=length(vU); if(r>1.) discard; o=vec4(vC*(1.-r*r)*1.15,1.); }`, { blending: AdditiveBlending, transparent: true, depthWrite: false }), count);
  for (let i = 0; i < count; i++) m.setMatrixAt(i, new Matrix4());
  m.frustumCulled = false; return m;
}

/** The small cold light the boat has of its own: a soft bubble, brightest a little inside its edge. */
const shell = R => R.raw(`in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vP,vN; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*position; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  `precision highp float; in vec3 vP,vN; out vec4 o; uniform vec3 uCam; uniform vec4 uLampCol; uniform float uTime; void main(){ vec3 n=normalize(vN), v=normalize(uCam-vP); float e=1.-abs(dot(n,v)), w=.75+.25*sin(n.x*7.+uTime*.9)*sin(n.y*5.-uTime*.7); o=vec4(uLampCol.rgb*(.002+.075*e*e*smoothstep(1.,.62,e)*w),1.); }`, { blending: AdditiveBlending, transparent: true, depthWrite: false });

const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }, toward = (a, b, k) => a + (b - a) * Math.min(1, k), UP = V(0, 1, 0), rnd = (a, b) => a + (b - a) * Math.random();

export default function (stage) {
  const { R, halos, moon, boat } = stage, U = R.U, mats = R.deep ??= Object.assign(materials(R), { shell: shell(R) }), a = V(), b = V(), c = V(), q = new Quaternion(), m4 = new Matrix4(), k3 = V(), gone = [];
  const add = (m, scene = R.world) => { m.frustumCulled = false; m.userData.noMirror = true; scene.add(m); gone.push(m); return m; };
  const put = (mesh, i, p, r, size, tint, g = 1) => { m4.compose(p, r, typeof size === "number" ? k3.setScalar(size) : size); mesh.setMatrixAt(i, m4); if (tint) mesh.geometry.attributes.tint.setXYZW(i, tint[0], tint[1], tint[2], g); }, sent = (mesh, n) => { mesh.count = n; mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.tint.needsUpdate = true; };
  const metre = () => stage.s / UNITS_PER_METRE, FOUNDZ = () => stage.z(FOUND), sound = (name, k = 1, n) => stage.sound?.play?.(name, k, n);
  stage.landMat = mats.still;

  const back = add(new Mesh(new SphereGeometry(1, 24, 16), mats.far)); back.renderOrder = -10; R.ownSky = true;
  const beams = add(shafts(R, 46), R.fx), flakes = add(snow(R, 1500), R.fx);

  // ---- how the story stands: gone, then lying there, then tied to you again
  let floor = -8, roof = 8, waited = 0, knots = 0, tied = stage.s >= FOUND ? 99 : -1, lying = false, hum = 0, humSaid = -1, sink = 0, deeper = 0, ask = null, reach = 52, reachWant = 52, wave = 0, flare = 0, kick = 0, clock = 0, sinking = stage.s < 60;
  const herBed = out => out.set(deep.centre(FOUND) + 2.6, deep.waterY(FOUND) - 17.35 + BED + moon.size * .8, FOUNDZ());      // a little beside your way, or the boat would hide her
  /** Where she hangs while you haul: low behind you, so that you see what you are lifting. */
  const hauled = out => { const t = stage.time; return out.copy(stage.pos).addScaledVector(stage.ahead, -(5.6 + moon.size)).addScaledVector(stage.right, -.9 - 2.4 * wide.stone + Math.sin(t * .37) * .5).setY(stage.pos.y + 1.95 + Math.sin(t * 1.1) * .15); };
  // she goes up to the ice by herself, lays her cheek against it, and it begins to run
  const { told, since } = telling(stage), under9 = V(); let cheek = 0;
  function against(dt) {
    const up = told("deep-09") && since("deep-09", "went up") > 0 && since("deep-09", "not break it") < 1.6; cheek = clamp(cheek + dt * (up ? .42 : -.5)); if (cheek <= 0) return;
    const s = stage.s + 31, x = deep.path(s) - 6, roof = Math.min(roofAt(x, s), roofAt(x + 2, s + 3), roofAt(x - 2, s - 3)); under9.set(x, roof - moon.size * 1.25, stage.z(s)); if (cheek < .9) return;
    halos.add(x, roof - .3, under9.z, 13 + 2 * Math.sin(stage.time * 2), [1, .80, .46], .55 * (cheek - .9) * 10); if (Math.random() < dt * 26) stage.drop(x + rnd(-3, 3), roof - .4, under9.z + rnd(-3, 3), 0, -1, 0, rnd(.05, .12), [.8, .96, 1], 1.6, .5, 3);
  }
  const pin = p => { moon.pos.copy(p).addScaledVector(stage.moved, -.86); moon.vel.set(0, 0, 0); };
  stage.moonAt = out => {
    if (tied > 8.2) { hauled(out); if (cheek > .005) out.lerp(under9, cheek * cheek * (3 - 2 * cheek)); return; }
    if (tied >= 0) { herBed(a); a.z = stage.z(Math.max(FOUND, stage.s + 2)); b.copy(stage.pos).addScaledVector(stage.right, -5 - moon.size * .5).addScaledVector(stage.ahead, .6); b.y += 1.5; out.lerpVectors(a, b, ease((tied - .7) / 2.7)); hauled(b); out.lerp(b, ease((tied - 4.6) / 3.6)); pin(out); return; }      // up to the rower's side, where the two of them are in one picture, and only then behind
    if (sinking) { const d = Math.max(0, stage.s); out.set(deep.centre(stage.s + 12 + d * .3) + 2, stage.pos.y + 3.4 - d * .062, stage.z(stage.s + 12 + d * .3)); pin(out); return; }
    herBed(out); pin(out);
  };
  function her(dt) {
    const d = FOUND - stage.s, near = d < 420 && d > -200;
    if (tied < 0) {
      if (sinking && stage.s > 190) sinking = false;
      lying = !sinking && near; moon.ropeOn = false; moon.grow = lying ? 1.45 : 1;
      const menu = stage.o?.menu; moon.present = !menu && (lying || sinking) ? 1 : 0; if (menu) moon.shown = 0;
      moon.dim = sinking ? .95 * smooth(40, 188, stage.s) : .80 - .55 * (ask === "found" ? 1 : ask?.kind === "found" ? ask.got / ask.n : 0);
      if (lying && !menu && d > 250) moon.shown = 1;
      if (ask === "found") waited += dt; if (d < 5 || (ask === "found" && (d < 11 || waited > 3.2) && d < 80)) tie();
    } else { tied += dt; moon.grow = lerp(1.45, 1, ease(tied / 7)); moon.ropeOn = tied > 1.1; moon.present = 1; moon.dim = Math.max(0, .25 - tied * .25); if (knots < 3 && tied > 1.5 + knots * 1.1 && tied < 9) { knots++; ring(1.9 - .35 * knots, moon.pos); } }      // and the light runs out through the ribs
    // what she adds to the water. While she lies there only a breath of light, in time with the hum
    const breath = .5 + .5 * Math.sin(stage.time * 1.35), k = tied < 0 ? 0 : ease(tied / 3), m = stage.mood; flare = Math.max(0, flare - dt * 1.5);
    const quiet = stage.o?.menu && tied < 0 ? 0 : lying ? smooth(400, 40, d) * (.55 + .45 * breath) * (ask === "found" ? 1.9 : ask?.kind === "found" ? 1 + .9 * ask.got / ask.n : 1) : sinking ? 1 - smooth(60, 185, stage.s) : 0, flash = tied >= 0 ? Math.exp(-((tied - 1.6) ** 2) * .55) : 0, blaze = smooth(0, 3, tied) * smooth(FOUND + 330, FOUND + 90, stage.s);
    U.uHerGlow.value.w = (tied < 0 ? quiet * .13 : (.007 + .012 * flare + .02 * stage.boost) * k + flash * .30) * (1 - .55 * smooth(13200, 14600, metre()));
    const bright = 1 - .55 * smooth(11300, 13000, metre()); U.uKindle.value.set(tied < 0 ? quiet * .85 : (.80 + .7 * flare + .9 * stage.boost + 1.0 * blaze) * k * bright * Math.max(.55, m.lamp / 1.6) + flash * 2.0, tied < 0 ? .010 : lerp(.010, lerp(.0065, .0032, blaze), k));
    reachWant = tied < 0 ? 0 : 66 + Math.min(16, (stage.o?.streak || 0)) * 1.2 + (ask?.n && ask.kind !== "found" ? 55 * ask.got / ask.n : 0) + 26 * stage.boost;
    if (wave > 0) { wave -= dt; reachWant = 190; } reach = tied < 0 ? 0 : tied < 6 ? 1 + 130 * ease((tied - .9) / 4.5) : toward(reach, reachWant, dt * (reachWant > reach ? 1.1 : .5));
    U.uHer.value.set(moon.pos.x, moon.pos.y, moon.pos.z, reach); U.uHerGlow.value.x = 1; U.uHerGlow.value.y = .70; U.uHerGlow.value.z = .38;
    if (lying) halos.add(moon.pos.x, moon.pos.y + .2, moon.pos.z, -7 - 3 * breath, [1, .80, .50], .85 * quiet); if (sinking) halos.add(moon.pos.x, moon.pos.y, moon.pos.z, 12, [1, .82, .52], .42 * quiet);
    if (tied < 0 && !lying && !sinking) { U.uHer.value.set(stage.pos.x, stage.pos.y + 1.8, stage.pos.z, 0); U.uHerGlow.value.set(...COLD, .004); U.uKindle.value.set(.62, .011); }      // alone, all there is to see by is the lamp at the bow
    // the boat's own lamp gives way to her
    const w = tied < 0 ? 0 : ease((tied - 1) / 3); boatLamp.visible = shellMesh.visible = w < .98; shellMesh.scale.set(3.3, 2.7, 5.2).multiplyScalar(1 - w); bow(b);
    if (tied >= 0 && tied < 4) halos.add(moon.pos.x, moon.pos.y, moon.pos.z, -9, [1, .80, .50], .85 * (1 - tied / 4));
    const come = tied < 0 ? 0 : ease(tied / 7); if (tied >= 0) halos.add(moon.pos.x, moon.pos.y, moon.pos.z, 4.2, [1, .82, .54], (.12 + .16 * flare) * w);
    if (come < 1) { a.set(stage.pos.x, stage.pos.y + 2.2, stage.pos.z).lerp(moon.pos, come); U.uLamp.value.set(a.x, a.y, a.z, lerp(1.25, m.lamp * 1.25, w)); U.uLampCol.value.set(lerp(COLD[0], 1, w), lerp(COLD[1], .82, w), lerp(COLD[2], .56, w), lerp(.075, .055, w)); halos.add(b.x, b.y, b.z, 2.6, COLD, .55 * (1 - w)); halos.add(b.x, b.y, b.z, 9, COLD, .07 * (1 - w)); } else { U.uLamp.value.w = m.lamp * (1.1 + .6 * flare); U.uLampCol.value.set(1, .82, .56, .055); }
  }
  function tie() {
    if (tied >= 0) return; tied = 0; lying = false; ask = null; flare = 1;
    herBed(a); stage.event("found"); sound("found"); sound("rope"); for (let i = 0; i < 46; i++) { const r = Math.random() * 6.28, v = rnd(1, 4.5); stage.drop(a.x + Math.cos(r), a.y - .6, a.z + Math.sin(r), Math.cos(r) * v, rnd(.3, 2.4), Math.sin(r) * v, rnd(.06, .17), [.55, .55, .72], rnd(2.5, 5), .1, .35); }
  }
  // a small cold lamp at the bow, and the bubble it fills
  seed(6); const boatLamp = stage.mesh(B => { B.tube([[0, .34, -3.30], [0, 1.0, -3.52], [0, 1.08, -3.78], [0, 1.0, -3.92]], .022, 4, D.PAL.iron, [1, 1]); B.ico([0, .84, -3.92], .13, 1, 0, [.62, .86, 1], [2.6, 0, .5]); B.box([0, .99, -3.92], [.15, .05, .15], D.PAL.iron); }, { scene: boat.group }); gone.push(boatLamp); boatLamp.userData.noShadow = true;
  const bow = out => out.set(0, .84, -3.92).applyMatrix4(boat.group.matrixWorld);
  const shellMesh = add(new Mesh(new SphereGeometry(1, 28, 18), mats.shell), R.fx);

  // ---- the end of the rope: frayed, and dragging behind you for seven kilometres
  const LINKS = 14, LINK = .42, line = Array.from({ length: LINKS + 1 }, () => ({ p: V() })), cord = stage.rope(LINKS, .038, [.72, .56, .36]), Z1 = V(0, 0, 1); let slung = false;
  seed(4); const tuft = add(stage.mesh(B => { for (let i = 0; i < 9; i++) { const r = i * .7, w = .16 + .1 * (i % 3); B.tri([-.02, 0, 0], [.02, 0, 0], [Math.cos(r) * w, Math.sin(r) * w, .5 + .1 * (i % 4)], i % 2 ? [.72, .56, .36] : [.86, .72, .5]); } }));
  function rope(dt) {
    const loose = tied < 1.15; tuft.visible = loose; if (!loose) { cord.hide(); return; }
    stage.boat.spot("tie", a);
    if (!slung) { slung = true; line.forEach((n, i) => { n.p.copy(a).addScaledVector(stage.ahead, -i * LINK); n.p.y -= i * .05; }); }
    const pull = tied >= 0 ? ease(tied / 1.1) : 0; if (tied >= 0) c.copy(moon.pos);
    line[0].p.copy(a);
    for (let i = 1; i <= LINKS; i++) { const n = line[i], t = stage.time * 1.3 - i * .55; n.p.addScaledVector(stage.moved, .35); n.p.y -= dt * .55; n.p.x += Math.sin(t) * dt * .5; n.p.y += Math.cos(t * .8 + 1) * dt * .45; if (pull) n.p.lerp(b.lerpVectors(a, c, i / LINKS), pull * .35); }
    for (let r = 0; r < 4; r++) for (let i = 1; i <= LINKS; i++) { const n = line[i].p, o = line[i - 1].p; b.subVectors(n, o); const l = b.length() || .01, most = LINK * (1 + pull * 3); if (l > most) n.copy(o).addScaledVector(b, most / l); }
    const tint = cord.mesh.geometry.attributes.tint;
    for (let i = 0; i < LINKS; i++) { b.subVectors(line[i + 1].p, line[i].p); const l = b.length() || .01; m4.compose(line[i].p, q.setFromUnitVectors(Z1, b.divideScalar(l)), k3.set(1, 1, l * 1.05)); cord.mesh.setMatrixAt(i, m4); tint.setXYZW(i, 1, 1, 1, 0); }
    cord.mesh.visible = true; cord.mesh.count = LINKS; cord.mesh.instanceMatrix.needsUpdate = tint.needsUpdate = true; tuft.position.copy(line[LINKS].p); tuft.quaternion.copy(q);
  }

  // ---- every pull sends out a ring of light, and pushes the water
  const rings = [0, 1, 2].map(() => ({ s: 0, x: 0, r: 0, w: 0 })); let turn = 0;
  const ring = (w, from) => { const o = rings[turn++ % 3]; o.s = stage.s + (from ? stage.pos.z - from.z : 0); o.x = (from || stage.pos).x; o.r = 1; o.w = w; };
  function beats(dt) { rings.forEach((o, i) => { o.r += dt * 27; o.w *= Math.exp(-dt * .62); U.uBeat.value[i].set(o.x, stage.z(o.s), o.r, o.w < .02 ? 0 : o.w); }); kick = Math.max(0, kick - dt * 1.4); U.uPush.value.set(stage.pos.x, stage.pos.z, stage.pos.y, kick); }

  // ---- lanterns of the city, still coming down after you
  seed(12); const LAMPS = 54, fall = add(R.instances(stage.geo(B => D.lantern(B, [0, 0, 0], .62, [1, 1, 1], 1.5)), LAMPS)); fall.userData.noShadow = true;
  const drift = Array.from({ length: LAMPS }, (_, i) => ({ x: rnd(-34, 34), y: Math.random(), s: Math.random(), v: rnd(.5, 1.15), a: Math.random() * 6.28, c: D.LANTERNS[i % 4], on: rnd(.15, 1) }));
  function lanterns() {
    const s = stage.s, left = 1 - smooth(900, 1500, s); fall.visible = left > 0; if (!left) return; const WIDE = 170, HIGH = 46; let n = 0;
    for (const o of drift) { if (o.on > left * 1.05) continue; const t = stage.time, at = s - 14 + ((o.s * WIDE - s) % WIDE + WIDE) % WIDE, y = 24 - ((o.y * HIGH + t * o.v) % HIGH), x = deep.centre(at) + o.x + Math.sin(t * .4 + o.a) * 1.4; if (Math.abs(o.x) < 5.5) o.x += o.x < 0 ? -6 : 6; const lit = clamp((left - o.on * .8) * 5) * (.65 + .35 * Math.sin(t * 1.7 + o.a * 9)) * smooth(24, 18, y) * smooth(-22, -16, y); a.set(x, deep.waterY(at) + y, stage.z(at)); q.setFromAxisAngle(b.set(Math.cos(o.a), 0, Math.sin(o.a)), .35 * Math.sin(t * .8 + o.a)); put(fall, n++, a, q, 1, o.c, .15 + lit); if (at - s < 80) halos.add(a.x, a.y, a.z, 3.2, o.c, .30 * lit); }
    sent(fall, n);
  }

  // ---- the bells: one every thousand metres, on chains that come from nowhere
  const every = MARK_EVERY * UNITS_PER_METRE;
  stage.along((s0, s1) => { const out = []; for (let i = Math.max(1, Math.ceil((s0 - 40) / every)); i * every + 40 < Math.min(s1, END); i++) out.push(bellAt(i)); return out; }, {
    ahead: 420, behind: 60,
    make: p => { const g = new Group(); for (const part of ["body", "clapper"]) { seed(20 + p.i); const m = stage.mesh(B => D.bell(B, part), { mat: mats.still, scene: g }); m.userData.noMirror = true; } g.position.set(p.x, p.y, 0); g.scale.setScalar(1.25); R.world.add(g); return { g, rung: stage.s > p.s ? 9 : 0 }; },
    drop: t => { t.g.children.slice().forEach(m => stage.remove(m)); t.g.removeFromParent(); },
    tick(t, p, d, dt) {
      if (d < 24 && !t.rung) { t.rung = .001; stage.event("toll", p.i); sound("toll", 1, p.i); } if (t.rung) t.rung += dt;
      const swing = t.rung ? .30 * Math.exp(-t.rung * .16) * Math.sin(t.rung * 1.9) : .02 * Math.sin(stage.time * .5 + p.i); t.g.position.z = stage.z(p.s); t.g.rotation.z = swing * p.side; t.g.children[1].rotation.z = -swing * p.side * 1.7;
      const warm = tied >= 0 ? smooth(reach, reach * .6, Math.abs(d)) : 0, r = t.rung ? Math.exp(-t.rung * .5) : 0, y = p.y - 7 * 1.25, near = d < 330 ? 1 : smooth(420, 330, d); halos.add(p.x, y + (warm ? 2.5 : 0), t.g.position.z, 8 + 10 * r, warm > .3 ? [1, .74, .36] : [.3, .8, 1], (.20 + .45 * warm + .5 * r) * near);
    },
  });

  // ---- schools of fish: a wall of them, that opens where you pull
  const fishes = (count, mat) => { seed(31); const g = stage.geo(B => D.fish(B), .02), t = new Float32Array(count * 4).map(() => Math.random()); g.setAttribute("tint", new InstancedBufferAttribute(t, 4)); const m = new InstancedMesh(g, mat, count); for (let i = 0; i < count; i++) m.setMatrixAt(i, m4.identity()); m.frustumCulled = false; m.userData.noShadow = m.userData.noMirror = true; R.world.add(m); return m; };
  let open = 0; const STARRY = p => p.i === 1;      // one school carries its own light: over the reef that sleeps, the only stars there are
  stage.along(schools, {
    ahead: 300, behind: 460, make: p => { const mat = mats.school(), late = p.s > FOUND, m = fishes(2400, mat), night = STARRY(p); mat.form.set(night ? .20 : .42, night ? 13 : 9, 5, late ? .82 : night ? .62 : .76); mat.at.w = 25; mat.a.set(...(late ? [1, .50, .22] : night ? [.20, .46, .64] : [.30, .42, .62])); mat.b.set(...(late ? [1, .78, .30] : night ? [.42, .60, .66] : [.95, .80, .38])); mat.lit.value = night ? 28 : 1; return m; }, drop: m => m.material.dispose(),
    tick(m, p, d) { const f = m.material, s = STARRY(p) ? clamp(stage.s + 20, p.s, p.s + 340) : p.s; m.visible = s - stage.s > -90; f.at.set(deep.centre(s), deep.waterY(s) + 3.5, stage.z(s), STARRY(p) ? 38 : 27); f.form.z = 3.6 + 3.4 * kick + 5 * open; f.form.x = .42 + .5 * open; },
  });
  // a few that follow her light, and more with every kilometre. Drawn from the start, if only as none, so that no shader has to be made in the middle of a row
  const court = fishes(260, mats.school()); gone.push(court); court.material.form.set(.55, 4.2, 5.4, .46); court.material.a.set(1, .62, .30); court.material.b.set(1, .36, .42);
  function followers() { const n = tied < 8 ? 0 : Math.round(260 * smooth(8100, 12600, metre())); court.count = n; if (!n) return; a.copy(stage.pos).addScaledVector(stage.ahead, 19); court.material.at.set(a.x, a.y - .5, a.z, 12); court.material.form.z = 5.4 + 3 * kick; }

  // ---- jellyfish
  seed(8); const jell = add(R.instances(stage.geo(D.jelly, .02), 90), R.fx); jell.material = mats.jelly; let jells = [], jellAt = null, song = 0, sing = 0;
  const HUES = [[.35, .85, 1], [.72, .42, 1], [1, .42, .85], [.40, 1, .85]], WARM = [[1, .72, .35], [1, .45, .55], [.85, .5, 1], [1, .85, .55]];
  function jelly(dt) {
    if (jellAt === null || Math.abs(stage.s - jellAt) > 14) { jellAt = stage.s; jells = jellies(stage.s - 30, stage.s + 270).slice(0, 90); }
    song = toward(song, ask?.kind === "jelly" ? .35 + .65 * ask.got / ask.n : sing > 0 ? 1 : 0, dt * 1.2); sing = Math.max(0, sing - dt); const u = stage.u; U.uSong.value.set(song, u < 1 ? Math.cos(u * Math.PI) : -Math.cos((u - 1) * Math.PI), song * (.5 + 1.0 * kick), 0);
    let n = 0; jell.visible = jells.length > 0; const eyeAt = R.camera.position;
    for (const o of jells) { const t = stage.time, warm = tied >= 0, z = stage.z(o.s), near = o.s - stage.s, up = o.rises ? 26 * smooth(150, -20, near) - 12 : 0, r = o.r * (1 + .25 * song), hue = (warm ? WARM : HUES)[Math.floor(o.hue * 4)]; a.set(o.x + Math.sin(t * .13 + o.i) * 1.2, deep.waterY(o.s) + o.y + up + Math.sin(t * .21 + o.i * 2) * 1.4, z); if (near < 12 && near > -24) { const f = (z - eyeAt.z) / (stage.pos.z - eyeAt.z); if (f > -.3 && f < 1.7) { const gap = a.x - lerp(eyeAt.x, stage.pos.x, clamp(f, 0, 1.2)), room = r * 1.3 + 2.4; if (Math.abs(gap) < room) a.x += ((gap < 0 ? -room : room) - gap) * smooth(1.7, 1, f); } }      // never between the viewer and the rower
      q.setFromAxisAngle(b.set(Math.cos(o.i), 0, Math.sin(o.i)), .22 * Math.sin(t * .17 + o.i)); put(jell, n++, a, q, r, hue, .02 + (o.i * .1373) % .96); if (near < 120 && near > -8) halos.add(a.x, a.y, a.z, r * 3.6, hue, .13 + .22 * song); }
    sent(jell, n);
  }

  // ---- those that swim past
  const swimmers = (build, scale) => { const mat = mats.swimmer(), g = new Group(); g.scale.setScalar(scale); R.world.add(g); const m = stage.mesh(build, { mat, scene: g, jit: .04 }); m.userData.noShadow = m.userData.noMirror = true; return { g, m, swim: mat.swim }; }, dismiss = o => { o.g.traverse(x => x.isMesh && x.geometry.dispose()); o.g.removeFromParent(); };
  /** Turns a body so that its nose (-z) points from p to p2. */
  const face = (g, p, p2, roll = 0) => { b.subVectors(p2, p); g.rotation.order = "YXZ"; g.rotation.set(Math.atan2(b.y, Math.hypot(b.x, b.z)), Math.atan2(-b.x, -b.z), roll); };
  const warm = swimmers(B => B.tri([0, 0, 0], [.01, 0, 0], [0, .01, 0], [0, 0, 0]), 1);
  let cow = null, calf = null, eye = 0; const c2 = V();
  /** Where the whale is while she overtakes you: off is how far ahead of you her middle is. */
  const pass = (off, late, out) => { const over = smooth(40, 230, off), s = stage.s + off, x = lerp(late ? -38 : -35.5, late ? 6 : 16, over), way = smooth(20, 170, off); c2.copy(stage.pos).addScaledVector(stage.ahead, off).addScaledVector(stage.right, x); return out.set(lerp(c2.x, deep.path(s) + x, way), deep.waterY(stage.s) + (late ? 10.5 : 3.4) + (late ? 40 : 34) * smooth(30, 330, off) + Math.sin(stage.time * .5) * .7, lerp(c2.z, stage.z(s), way)); };
  const whaling = () => (stage.s > WHALE && stage.s < WHALE + 520 ? WHALE : stage.s > CALF && stage.s < CALF + 620 ? CALF : 0);
  function whales(dt) {
    const at = whaling(); if (!at) { if (cow && (cow.off += dt * 14) > 420) { dismiss(cow); cow = null; if (calf) { dismiss(calf); calf = null; } } if (!cow) { U.uShade.value.w = 0; return; } }
    if (!cow && at) {
      if (stage.s > at + 200) return; const late = at === CALF; seed(50); cow = swimmers(D.whale, 1.3); cow.swim.w = 70; cow.off = -128; cow.late = late; cow.t = 0;
      cow.eye = new Group(); cow.eye.position.set(16.7, -.6, -27); for (const part of ["lids", "ball"]) { seed(3); const m = stage.mesh(B => D.whaleEye(B, part), { mat: mats.still, scene: cow.eye, jit: .02 }); m.userData.noShadow = m.userData.noMirror = true; } cow.g.add(cow.eye);
      if (late) { seed(51); calf = swimmers(B => { D.whale(B); for (const e of [-1, 1]) { B.ico([e * 17.3, -.4, -27.5], 1.7, 1, 0, D.PAL.dark, [0, 1, 0]); B.ico([e * 18.7, .5, -28], .42, 0, 0, [1, 1, 1], [2.4, 0, .4]); } }, .40); calf.swim.w = 70; } sound("whale", late ? 1 : .8);
    }
    const late = cow.late, e = cow.off + 27 * 1.3, slow = ask?.kind === "whale" || ask?.kind === "calf" ? .22 : 1, v = (cow.off > 90 ? 9 : lerp(2.6, 15, clamp(Math.abs(e + 6) / 62)) * (Math.abs(e + 6) < 8 ? slow : 1)); cow.off += dt * v; cow.t += dt;
    pass(cow.off, late, a); pass(cow.off + 6, late, c); cow.g.position.copy(a); face(cow.g, a, c, -.10 * smooth(20, 160, cow.off)); cow.swim.x += dt * .62; cow.swim.y = 9; cow.swim.z = 7;
    const watching = smooth(-24, -13, e) * smooth(60, 24, e), blink = cow.t % 7 > 6.7 ? .15 : 1; eye = toward(eye, watching * blink, dt * 5); const ball = cow.eye.children[1]; ball.scale.set(1, .12 + .88 * eye, 1); ball.rotation.y = clamp((e + 2) * .035, -.6, .6); ball.rotation.z = clamp((stage.pos.y - a.y) * .02, -.25, .25);
    if (watching > .5 && !cow.saw) { cow.saw = true; sound("whale"); }
    U.uShade.value.set(a.x + 12, a.z, 92, .50 * smooth(-128, -70, cow.off) * smooth(170, 60, cow.off));
    if (calf) { const t = stage.time, r = 14 + 3 * Math.sin(t * .3), w = t * .34, f = smooth(-70, -20, cow.off) * smooth(170, 90, cow.off), pose = (o, out) => { out.copy(stage.pos).addScaledVector(stage.ahead, 23).add(k3.set(Math.cos(w + o) * r, 4 + 5 * Math.sin(w * 1.4 + o), Math.sin(w + o) * r * .9)); pass(cow.off - 20 + o * 20, true, b); b.x += 24; b.y += 10; return out.lerp(b, 1 - f); }; pose(0, calf.g.position); pose(.16, c); face(calf.g, calf.g.position, c, -.35 * f); calf.swim.x += dt * 1.9; calf.swim.y = 9; calf.swim.z = 9; }
  }
  // rays, flying the way geese do; and under the ice a family of narwhals
  let pod = null; const PODS = [[1775, "manta", 5], [3010, "manta", 3], [11300, "manta", 5], [13180, "manta", 4], [13420, "narwhal", 5], [13900, "narwhal", 3], [14560, "narwhal", 6]].map(([m, kind, n]) => ({ s: m * UNITS_PER_METRE, kind, n }));
  function pods(dt) {
    const o = !pod && PODS.find(p => stage.s > p.s && stage.s < p.s + 60); if (o) pod = { ...o, off: -36, list: Array.from({ length: o.n }, (_, i) => { seed(60 + i); return swimmers(D[o.kind], o.kind === "manta" ? rnd(1.05, 1.5) : rnd(1.0, 1.35)); }) };
    if (!pod) return; pod.off += dt * (pod.off < 60 ? 4.8 : 9); if (pod.off > 300) { pod.list.forEach(dismiss); pod = null; return; }
    const ray = pod.kind === "manta";
    pod.list.forEach((o, i) => {
      const w = Math.ceil(i / 2) * (i % 2 ? 1 : -1), P = (off, out) => { const s = stage.s + off - Math.abs(w) * (ray ? 8 : 5) - (ray ? 0 : i % 2 * 4); return out.set(deep.centre(s) + w * (ray ? 11 : 4) - (ray ? 5 : 20) + (ray ? 0 : 22 * smooth(50, 170, off)), deep.waterY(s) + (ray ? 9 - Math.abs(w) * 1.6 : 4.5 + 2.4 * Math.sin(s * .05 + i * 1.7)) + Math.sin(stage.time * .5 + i) * 1.2 + (ray ? 20 : -4) * smooth(90, 260, off), stage.z(s)); };
      P(pod.off, o.g.position); P(pod.off + 3, c); face(o.g, o.g.position, c, (ray ? .12 : .25) * Math.sin(stage.time * .4 + i)); if (ray) o.swim.set(o.swim.x + dt * (1.5 + i * .06), 0, 2.5, 6); else o.swim.set(o.swim.x + dt * (4 + i * .2), 1.1, .8, 5);
    });
  }
  // turtles, in no hurry
  const TURTLES = [700, 880, 1080, 1290, 1610, 12150, 12330, 12570, 12830, 13010, 13230].map((m, i) => ({ s: m * UNITS_PER_METRE, i }));
  // ---- he who sleeps in the ice. Her light gives him his colour back; one eye opens, looks, and closes again
  let looked = stage.s > sleeper().s - 30 ? 14 : 0, breath = 0;
  stage.along((s0, s1) => { const p = sleeper(); return p.s >= s0 && p.s < s1 ? [{ ...p, i: 0 }] : []; }, { ahead: 330, behind: 40, make: () => { seed(77); const m = stage.mesh(D.clearIce, { mat: mats.pane, scene: R.fx }); m.userData.noShadow = m.userData.noMirror = true; m.scale.setScalar(1.2); m.rotation.y = D.SLEEPER_TURN; return m; }, drop: m => stage.remove(m), tick(m, p, d, dt) {
    m.position.set(p.x, p.y, stage.z(p.s)); if (d < 104 && !looked) { looked = .001; sound("groan", .55); } if (looked && looked < 14) looked += dt; const open = smooth(.2, 1.1, looked) * smooth(13.4, 12.2, looked) * (Math.abs(looked - 5.2) < .13 || Math.abs(looked - 9.4) < .13 ? .1 : 1); m.updateMatrixWorld();
    for (const s of [-1, 1]) { a.set(D.SLEEPER_EYE[0] * s, D.SLEEPER_EYE[1], D.SLEEPER_EYE[2]).applyMatrix4(m.matrixWorld); if (open > .01) { halos.add(a.x, a.y, a.z, 1.5, [1, .78, .36], 1.5 * open); halos.add(a.x, a.y, a.z, 5, [1, .62, .26], .34 * open); } }
    breath -= dt; if (d < 130 && breath < 0) { breath = looked && looked < 12 ? .16 : 1.4 + Math.random(); b.fromArray(D.SLEEPER_TRUNK).applyMatrix4(m.matrixWorld); for (let i = 0; i < (looked && looked < 12 ? 2 : 1); i++) stage.drop(b.x + Math.random() - .5, b.y, b.z + Math.random() - .5, (Math.random() - .5) * .5, 1.6 + Math.random(), (Math.random() - .5) * .5, .10 + .16 * Math.random(), [.8, .95, 1], 4, .5, -.4); }
  } });

  stage.along((s0, s1) => TURTLES.filter(t => t.s >= s0 && t.s < s1), {
    ahead: 190, behind: 40, make: p => { seed(70 + p.i); return swimmers(D.turtle, 1.5 + .5 * (p.i % 3)); }, drop: dismiss,
    tick(o, p, d, dt) { const P = (t, out) => { const s = p.s + 16 * Math.cos(t * .12 + p.i) + t * 0, side = p.i % 2 ? 1 : -1; return out.set(deep.centre(s) + side * (10 + 5 * Math.sin(t * .12 + p.i)), deep.waterY(p.s) + 2.5 + 3 * Math.sin(t * .17 + p.i * 2), stage.z(s)); }; P(stage.time, o.g.position); P(stage.time + .8, c); face(o.g, o.g.position, c); o.swim.set(o.swim.x + dt * 1.8, 0, 1.6, 3); },
  });

  // ---- a light that is not her
  let fiend = null;
  function angler(dt) {
    const d = ANGLER - stage.s; if (d > 300 || d < -260 || tied >= 0) { if (fiend) { dismiss(fiend); fiend = null; } return; }
    if (!fiend) { seed(80); const g = new Group(); g.scale.setScalar(1.15); R.world.add(g); const m = {}; for (const part of ["body", "jaw", "bulb"]) { seed(81); m[part] = stage.mesh(B => D.angler(B, part), { mat: mats.still, scene: g, jit: .06 }); m[part].userData.noShadow = m[part].userData.noMirror = true; } m.bulb.position.set(...D.LURE); m.jaw.position.set(0, -.4, 0); fiend = { g, m, t: 0, state: d < 30 ? "gone" : "wait", back: 0, open: .1, p: V(), snap: 0 }; }
    const f = fiend, t = stage.time; f.t += dt;
    if (f.state === "gone") { f.g.visible = false; return; }
    if (f.state === "wait" && d < 62) { f.state = "hunt"; f.t = 0; stage.event("angler"); sound("dread"); }
    if (f.state === "hunt" && f.t > 34) f.state = "flee";
    // waiting: all you see is its lamp, hanging just where she might be. Then it turns, and comes along beside you
    const turned = f.state === "wait" ? 0 : ease(f.t / 2.6), lunge = f.state === "hunt" ? Math.max(0, Math.sin(f.t * .9)) ** 3 : 0; f.back = toward(f.back, f.state === "hunt" ? (ask?.kind === "angler" ? 9 * ask.got / ask.n : 0) : 0, dt * 2); if (f.state === "flee") f.away = (f.away || 0) + dt * (6 + 22 * f.t0 || 14);
    const away = f.away || 0, wait = a.set(deep.centre(ANGLER) + 3, deep.waterY(ANGLER) + 1.5, stage.z(ANGLER)), side = b.copy(stage.pos).addScaledVector(stage.ahead, 22 - 6 * lunge + away * .5).addScaledVector(stage.right, 9.5 - 3.5 * lunge + f.back * .6 + away); side.y += -3.6 + 1.2 * lunge + Math.sin(t * 1.3) * .6 - away * .35;
    f.p.lerpVectors(wait, side, turned); f.g.position.copy(f.p); const look = Math.atan2(-(stage.pos.x - f.p.x), -(stage.pos.z - f.p.z)); f.g.rotation.set(0, f.state === "flee" ? look + Math.PI * ease(away / 6) : lerp(.15, look, turned), .08 * Math.sin(t)); f.g.visible = away < 120; f.m.body.visible = f.m.jaw.visible = f.state !== "wait" && f.t > .5; f.m.bulb.visible = f.state === "wait" || f.t > .5;      // its lamp goes out for a moment. When it is back, there are teeth around it
    if (f.state === "flee" && away > 90) f.state = "gone";
    f.open = toward(f.open, f.state === "hunt" ? .30 + .75 * (1 - lunge) * turned : .15, dt * (lunge > .5 ? 12 : 3)); f.m.jaw.rotation.x = f.open * .9; if (f.state === "hunt" && lunge > .92 && t - f.snap > 4) { f.snap = t; sound("jaws", 1); }
    const lure = c.set(...D.LURE).applyMatrix4(f.g.matrixWorld), glow = (.75 + .25 * Math.sin(t * (f.state === "wait" ? 1.35 : 9))) * (f.state === "flee" ? Math.max(0, 1 - away / 50) : f.m.bulb.visible ? 1 : 0); const far = 1 - turned; halos.add(lure.x, lure.y, lure.z, 4.4 + 3 * far, [1, .84, .56], (.55 + .2 * far) * glow); halos.add(lure.x, lure.y, lure.z, 15 + 9 * far, [1, .72, .45], (.13 + .08 * far) * glow);
    U.uKindle.value.set((turned * 2.4 + .25) * glow, .010); U.uHerGlow.value.set(1, .72, .42, .004); U.uHer.value.set(lure.x, lure.y, lure.z, 0);      // its own lamp shows what hangs behind it
  }

  // ---- smoke from the chimneys
  seed(90); const PUFFS = 13, smoke = add(R.instances(stage.geo(B => B.ico([0, 0, 0], 1, 0, .12, [1, 1, 1]), .12), 130)); smoke.userData.noShadow = true; let vents = [], ventAt = null;
  function smokes() {
    if (ventAt === null || Math.abs(stage.s - ventAt) > 14) { ventAt = stage.s; vents = smokers(stage.s - 40, stage.s + 330).slice(0, 10); } let n = 0; smoke.visible = vents.length > 0;
    for (const o of vents) for (let i = 0; i < PUFFS; i++) { const f = (stage.time * .055 * (1 + .2 * (o.i % 3)) + i / PUFFS + o.i * .37) % 1, warm = tied >= 0 ? smooth(1, .1, f) : 0, y = o.top ??= deep.land(o.x, o.s) + o.h * .93; a.set(o.x + Math.sin(f * 5 + o.i + i * .7) * (1 + 3 * f) + f * f * 7, y + f * 27, stage.z(o.s) + Math.cos(f * 4 + i) * (1 + 2 * f)); q.setFromAxisAngle(UP, i * 1.3 + stage.time * .1); const w = (.55 + 3.6 * f) * smooth(0, .06, f) * smooth(1, .72, f); put(smoke, n++, a, q, w, tied >= 0 ? [lerp(.30, 1, warm * .7), lerp(.24, .42, warm), .26] : [.20, .25, .36], 0); }
    sent(smoke, n);
  }

  // ---- the hum, and the light on the sea floor that it comes from
  let glimmer = 0, clue = 0, asked = "";
  function calling(dt) {
    const m = metre(), d = FOUND - stage.s; clock += dt; clue = toward(clue, ask?.kind === "hum" || ask?.kind === "lake" ? .35 + .65 * ask.got / ask.n : glimmer > 0 ? 1 : 0, dt * .9); glimmer = Math.max(0, glimmer - dt);
    let want;
    if (tied >= 0) want = .30 * Math.max(0, 1 - Math.max(0, tied - 14) / 60) + .22 + (ask?.kind === "hum" ? .5 * ask.got / ask.n : 0) + (tied < 14 ? .45 * ease(tied / 3) : 0);
    else { const close = smooth(5900, 7480, m); want = .05 * smooth(300, 900, m) + .62 * close ** 1.4 + .42 * clue * (1 - close * .5) + Math.min(.15, Math.max(0, (stage.play?.resting ?? 0) - 3) * .03) - .05 * stage.alt / 7; if (fiend?.state === "wait") want = Math.max(want, .28 * smooth(-300, -80, -(ANGLER - stage.s))); }
    hum = toward(hum, clamp(want), dt * 1.2); if (clock > .12) { clock = 0; if (Math.abs(hum - humSaid) > .006) { humSaid = hum; stage.event("hum", hum); } }
    if (tied >= 0 || d < 30) return;
    // far off it is drawn nearer and smaller, low over the ground
    const far = Math.min(d, 170 + 60 * smooth(1200, 200, d)), at = stage.s + far, breath = .5 + .5 * Math.sin(stage.time * 1.35), k = Math.max(smooth(5900, 7300, m) * .8, clue) * smooth(20, 160, d); if (k < .01) return;
    const y = lerp(deep.waterY(at) - 9, deep.waterY(FOUND) - 10, smooth(1200, 200, d)); halos.add(deep.centre(at), y, stage.z(at), lerp(26, 60, k), [1, .72, .42], k * (.10 + .10 * breath)); halos.add(deep.centre(at), y, stage.z(at), 9 + 5 * k, [1, .86, .62], k * (.22 + .18 * breath));
  }
  /** The lakes shine back whatever hangs over them. In the great one, before she is found, it is not your lamp that you see. */
  function lakes() {
    for (const p of pools(stage.s - 50, stage.s + 160)) {
      const o = poolAt(p), eyeAt = R.camera.position, glint = (from, size, colour, w) => { const u = (o.y - eyeAt.y) / (2 * o.y - from.y - eyeAt.y), x = lerp(eyeAt.x, from.x, u), z = lerp(eyeAt.z, from.z, u), in_ = smooth(o.r, o.r * .8, Math.hypot(x - o.x, z - stage.z(o.s))); if (u > 0 && u < 1 && in_ > 0) halos.add(x, o.y + .25, z, size, colour, w * in_); };
      if (tied >= 0) { glint(moon.pos, 5, [1, .82, .52], .8); continue; }
      const seen = p.great ? clamp(.25 + clue) : 0; bow(b); glint(b, 2.4, COLD, .5 * (1 - seen)); if (seen) { b.y += 1.5; glint(b, 7, [1, .80, .48], .85 * seen); glint(b, 2.2, [1, .95, .82], 1.3 * seen); }
    }
  }

  // ---- the ice: every pull cracks it, and the last one opens it
  const roofAt = (x, s) => D.roofY(x, s, { END, waterY: deep.waterY, centre: deep.centre }), stars = [], shards = []; let through = 0, struck = 0, lift = 0;
  const crossing = () => stage.s > END - 420;
  function crack(big) {
    if (stars.length >= 14) return; seed(200 + stars.length); const near = !big || stars.length % 2 === 0, s = near ? Math.min(END - 14, stage.s + 36) : END + rnd(-6, 5), x = deep.path(Math.min(s, END)) + rnd(-4, 4), size = near ? .7 : 1.4;      // where it is brightest, and now and then right over you
    const under = (X, Z) => roofAt(x + X, s - Z) - .7, m = stage.mesh(B => {      // lines that run out from where it hit, close under every bump of the ice
      const quad = (p, q2, e, t0, t1) => { const P = (o, w) => [o[0] + e[0] * w, under(o[0], o[1]), o[1] + e[1] * w]; B.quad(P(p, -t0), P(p, t0), P(q2, t1), P(q2, -t1), [1, .52, .14], [1.7, 0, .85]); };      // warm, for it is day up there, and everything down here is blue

      const run = (p, w, long, t0, fork) => { let left = long; while (left > 0) { const l = 1.6 + 1.6 * Math.abs(Math.sin(left * 7 + w)), w1 = w + .55 * Math.sin(left * 13 + w * 5), p1 = [p[0] + Math.cos(w1) * l, p[1] + Math.sin(w1) * l], e = [-Math.sin(w1), Math.cos(w1)], k = left / long; quad(p, p1, e, t0 * k + .05, t0 * Math.max(0, k - l / long) + .04); if (fork && Math.sin(left * 5 + w * 3) > .1) run(p1, w1 + (Math.sin(left * 9) > 0 ? .8 : -.8), left * .45, t0 * k * .7, false); p = p1; left -= l; } };
      for (let i = 0; i < 9; i++) run([0, 0], i / 9 * 6.283 + stars.length, (near ? 12 : 24 + 3 * struck) * (.55 + .5 * Math.abs(Math.sin(i * 3.7 + stars.length))), near ? .34 : .75, true); if (near) for (const w of [-1.72, -1.40]) run([0, 0], w, 40, .52, true);      // over you it runs ahead, to where all of them meet
    }, { shadow: false }); m.userData.noMirror = true;
    stars.push({ m, s, x, y: under(0, 0), size, t: 0 }); stage.event("crack", big ? 1 : .6); sound("crack", big ? .55 : .3); if (big) sound("groan", .4); struck += big ? 1 : .35; flare = 1; ring(1.2, moon.pos);
    for (let i = 0; i < (big ? 16 : 6); i++) stage.drop(x + rnd(-6, 6), roofAt(x, s) - 2, stage.z(s) + rnd(-6, 6), rnd(-1, 1), rnd(-2.5, -.5), rnd(-1, 1), rnd(.08, .28), [.85, .96, 1], rnd(2, 4.5), .5, .5);
  }
  seed(300); const plate = add(R.instances(stage.geo(B => B.loft([[[-1, -.25, -.9], [.9, -.25, -1.05], [1.1, -.25, .8], [-.7, -.25, 1]], [[-1.1, .3, -.8], [.95, .3, -.95], [1.0, .3, .95], [-.8, .3, .9]]], [.86, .96, 1], [1, 1], [.55, .5, 0]), .08), 90)); plate.visible = false; plate.userData.noShadow = true;
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const x = (i + .3 * ((j * 7 + i * 3) % 3 - 1)) * 3.7, z = (j + .3 * ((i * 5 + j) % 3 - 1)) * 3.7; if (Math.hypot(x, z) < D.HOLE + 2.4) shards.push({ x, z, a: rnd(0, 6.28), v: V(x * rnd(.10, .34), rnd(2, 9), z * rnd(.10, .34)), w: rnd(-1.6, 1.6), ax: V(rnd(-1, 1), rnd(-.4, .4), rnd(-1, 1)).normalize(), k: rnd(1.9, 2.5) }); }
  function ice(dt) {
    const near = crossing(); plate.visible = near; for (const o of stars) { o.t += dt; const k = 1 - Math.exp(-o.t * 9); o.m.position.set(o.x, 0, stage.z(o.s)); o.m.scale.set(k, 1, k); o.m.visible = !through || o.s < END - 60; if (stage.s - o.s < 14) { halos.add(o.x, o.y - .4, stage.z(o.s), 9 * o.size, [1, .72, .38], .16 + .45 * Math.exp(-o.t * 3)); } }
    if (!near) { stage.liftBy = null; return; }
    const d = END - stage.s; if (through) through += dt; else if (d < 7) open_();
    const t = Math.max(0, through - .1), y0 = roofAt(deep.centre(END), END); let n = 0;
    for (const o of shards) { const heave = through ? 0 : .25 * Math.sin(stage.time * 2 + o.a) * clamp(struck / 8); a.set(deep.centre(END) + o.x + o.v.x * t * 5, y0 + heave + (through ? 1.8 * o.v.y * t - 2.2 * t * t : 0), stage.z(END) + o.z + o.v.z * t * 5); q.setFromAxisAngle(o.ax, through ? o.w * t * 1.7 : .08 * Math.sin(o.a)); put(plate, n++, a, q, k3.set(o.k, 1.5, o.k), through ? [1, 1, 1] : [1, .80, .50], through ? lerp(2, .7, ease(through / .7)) : .30 + struck * .10); } sent(plate, n);
    const glare = clamp(struck / 9) * .4 + (through ? .34 * ease(through / .8) : 0); halos.add(deep.centre(END), y0 + 1, stage.z(END), 30 + 34 * glare, [1, .78, .46], glare * .6); halos.add(deep.centre(END), y0 - 6, stage.z(END), 16 + 12 * glare, [1, .96, .86], glare * .4);
    // it lifts you until your head is under the ice, however strong the last pull was, and then right through it
    lift = toward(lift, smooth(300, 70, d) * (D.ROOF - 6.2 - stage.alt) + (through ? 28 * ease((through - .3) / 3) : 0), dt * (through ? 2.4 : 1.2)); stage.liftBy = lift;
  }
  const open_ = () => { if (through) return; through = .001; struck = 10; flare = 1.6; stage.event("through"); sound("crack"); sound("shatter"); sound("splash"); sound("warmth"); a.set(deep.centre(END), roofAt(deep.centre(END), END), stage.z(END)); stage.burst(a, [.9, .98, 1], 90, 8); };

  // ---- the camera leans in for the moments that need it
  const VIEW = deep.view, wide = { her: 0, knot: 0, stone: 0, whale: 0, find: 0, edge: 0, ice: 0, calf: 0, ship: 0, teeth: 0 };
  stage.shot = () => {
    const o = { ...VIEW, off: 1.15, side: .23 + .09 * Math.sin(stage.s / 380 + 1.2) }, mix = (w, to) => { if (w > 0) for (const k in to) o[k] = lerp(o[k], to[k], w); };
    mix(wide.edge, { pitch: -.30, dist: 16, high: 6.5, fov: 54 }); mix(wide.whale, { pitch: .02, dist: 15, high: 2.6, fov: 58, side: .34, off: 2.2 }); mix(wide.calf, { pitch: -.02, dist: 17, high: 3.6, fov: 58, side: .34, off: 2 });
    mix(wide.find, { pitch: -.17, dist: 16.5, high: 4.8, fov: 48, side: .17, off: 1.0 }); mix(wide.her, { pitch: -.21, dist: 11.5, high: 3.7, fov: 42, side: .20, off: 2.5 }); mix(wide.knot, { pitch: -.17, dist: 12.5, high: 3.6, fov: 44, side: .12, off: -.8 }); mix(wide.ice, { pitch: .13, dist: 15.5, high: 1.7, fov: 56, side: .16 }); mix(ease((through - .2) / 1.5), { pitch: .30, high: 5, dist: 18 }); mix(wide.teeth, { side: .02, fov: 52, pitch: -.12 }); mix(wide.ship, { pitch: -.02, fov: 52, high: 2.8, side: .06 }); mix(wide.stone, { pitch: -.115, fov: 54, side: 0, off: .9 });
    o.high += stage.alt * .17 + (stage.s < END - 330 ? (stage.liftBy ?? 0) * .12 : 0);      // the boat may rise and sink in the picture, but never behind the words
    return o;
  };
  const carved = d => smooth(190, 130, d) * smooth(-14, 6, d);
  function look(dt) {
    const s = stage.s, d = FOUND - s, w = cow ? smooth(-120, -60, cow.off) * smooth(330, 230, cow.off) : 0, to = { edge: smooth(-70, 0, s - EDGE) * smooth(330, 200, s - EDGE), whale: cow && !cow.late ? w : 0, calf: cow?.late ? w : 0, find: d > 0 ? smooth(90, 20, d) : smooth(-110, -50, d), her: tied < 0 ? (ask === "found" ? 1 : ask?.kind === "found" ? ask.got / ask.n : 0) : smooth(2.4, 1, tied), knot: tied < 0 ? 0 : smooth(.9, 2.2, tied) * smooth(8, 5.4, tied), ice: Math.max(smooth(330, 190, END - s), cheek), ship: smooth(130, 50, GREAT_SHIP - s) * smooth(-60, -10, GREAT_SHIP - s), teeth: fiend?.state === "hunt" ? 1 : 0, stone: carved(STATUES[0] - s) + carved(STATUES[1] - s) };
    for (const k in to) wide[k] = toward(wide[k], to[k], dt * (k === "her" || k === "knot" ? 1.5 : .8));
  }
  stage.tweak = m => { const w = cow ? .42 * smooth(-128, -70, cow.off) * smooth(170, 60, cow.off) : 0; if (w > 0) { m.sunCol = m.sunCol.map(v => v * (1 - w)); m.shaft *= 1 - w; m.amb *= 1 - .45 * w; } return m; };

  const heavy = kind => kind === "hum" || kind === "lake" || kind === "found";
  return {
    tick(dt) {
      const m = stage.mood; warm.g.position.copy(stage.pos);
      stage.quiet = tied < 0 || metre() < 7700; stage.hush = tied < 0;      // and until then nothing has a name either
       if (stage.play) { stage.play.boosts = tied >= 0 && metre() > 7900; if (tied < 0) stage.play.charge = 0; }      // no scores and no boost until she is found, and a while longer
      U.uBelow.value = m.below; U.uShaft.value = m.shaft; U.uSnow.value = m.snow; U.uPulse.value.set(...m.pulse); shellMesh.position.set(stage.pos.x, stage.pos.y + .9, stage.pos.z);
      // resting lets the boat sink, and asking her to be heard lets it sink further
      deeper = toward(deeper, ask === "found" || ask?.kind === "found" || (tied >= 0 && tied < 3) ? 6.5 : heavy(ask?.kind) ? 2 + 2.2 * ask.got / ask.n : ask?.kind === "haul" ? -2.2 * ask.got / ask.n : 0, dt * .6); sink = toward(sink, clamp(((stage.play?.resting ?? 0) - 3.2) * .5, 0, 3), dt * .5); if (!crossing()) { const [lo, hi] = room(stage.s); floor = toward(floor, lo, dt * 3); roof = toward(roof, hi, dt * 3); stage.liftBy = clamp(-sink - deeper, floor - stage.alt, Math.max(floor, roof) - stage.alt); lift = stage.liftBy; }
      open = toward(open, ask?.kind === "school" ? .3 + .7 * ask.got / ask.n : sing > 0 ? .7 : 0, dt);
      beats(dt); against(dt); her(dt); rope(dt); lanterns(); followers(); jelly(dt); whales(dt); pods(dt); angler(dt); smokes(); calling(dt); lakes(); ice(dt); look(dt);
    },
    event(name, d) {
      if (name === "enter") ask = null;
      if (name === "drive") { kick = 1; flare = Math.max(flare, .8); ring(tied < 0 ? .85 : 1, tied < 0 ? null : moon.pos); for (const e of [-1, 1]) { boat.blade(e, a); for (let i = 0; i < 4; i++) stage.drop(a.x, a.y, a.z, rnd(-.6, .6), rnd(.4, 1.2), rnd(-.4, 1), rnd(.03, .08), [.7, .9, 1], rnd(1.2, 2.6), .35, -1.1); } if (stage.s > END - 185 && ask?.kind !== "ice") crack(false); }
      if (name === "graded" && d.clean && tied < 0) ring(.5);
      if (name === "challenge") { ask = d; glimmer = 0; asked = d.kind; }
      if (name === "challengeStep") { flare = 1.3; ring(1.5, tied < 0 ? null : moon.pos); if (d.kind === "ice") crack(true); }
      if (name === "challengeStep" && d.kind !== "ice") sound(...({ jelly: ["glass", .7, d.got], school: ["shoal", .9], kelp: ["shoal", .5], hull: ["creak", .5], ships: ["lantern", 1, d.got], reef: ["bloom", .9, d.got], haul: ["rope", .6] }[d.kind] ?? ["ping", 0]));
      if (name === "challengeDone" || name === "challengeOver") {
        const won = name === "challengeDone", kind = d.kind; ask = won && kind === "found" ? "found" : null;
        if (won) { if (heavy(kind)) glimmer = 7; if (kind === "jelly" || kind === "school") sing = 12; if (tied >= 0) wave = 9; if (kind === "ice") open_(); if (kind === "whale" || kind === "calf") sound("whale"); }
        if (kind === "angler" && fiend && fiend.state === "hunt") { fiend.state = "flee"; fiend.t0 = 1; stage.burst(fiend.p, [.5, .7, .9], 40, 5); }
      }
      if (name === "rebase") { for (const n of line) n.p.z += d; under9.z += d; }
    },
    dispose() {
      for (const o of [warm, cow, calf, fiend, ...(pod?.list || [])]) if (o) dismiss(o); for (const o of stars) stage.remove(o.m); cord.dispose(); for (const m of gone) { m.removeFromParent(); m.geometry.dispose(); }
      stage.quiet = stage.hush = false; stage.liftBy = null; U.uLampCol.value.set(1, .86, .60, .22);
    },
  };
}
