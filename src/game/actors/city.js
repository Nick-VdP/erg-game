// Lantern City: the lights that wake with your strokes, the crowd, fireworks, flowers, the towers, and the night it all goes out.
import { CHAPTERS } from "../tale/index.js";
import { AdditiveBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, PlaneGeometry, Quaternion, Vector2, Vector3, Vector4 } from "../../../lib/three.module.min.js";
import { clamp, h2, hex, lerp, seed, smooth } from "../maths.js";
import { CHUNK, MARK_EVERY, UNITS_PER_METRE } from "../course.js";
import city, { BREAK, CHILD, DRAGONS, END, GLOBE, PLACES, RACES, beside, crowd, look, lots, operas, towerAt } from "../worlds/city.js";
import * as T from "../worlds/city-models.js";

// ---- the city's own paint. Like the usual one, but what shines wakes, breathes and goes dark together.
// uCity: how far ahead the waking has come, how many lamps are on already (0 to 1), how far from the boat it is dark again, how strong the beat of the music is; and a pulse that runs outward with each pull
const CITY = `uniform vec4 uBoat,uCity,uBlast,uPulse; uniform vec3 uBlastCol;
float lamp(vec3 p,float t,float keep){ float d=uBoat.y-p.z, r=length(p.xz-uBoat.xy), f=uCity.x-d-t*44.; float on=max(smoothstep(0.,4.,f),step(t,uCity.y)*step(t,.985)); if(t>.985) on=0.; on*=1.+1.5*exp(-max(f,0.)*.16)*step(uCity.y,t)*smoothstep(0.,4.,f);
  float w=(r-uPulse.x)/14.; on*=1.+uPulse.y*exp(-w*w); on*=(.93+.07*sin(uTime*(2.+t*5.)+t*90.))*(1.+.28*uCity.w*step(.5,fract(t*9.)));  if(keep<.45) on*=smoothstep(520.,430.,r); return on*smoothstep(-5.,5.,r+t*16.+max(0.,p.y-14.)*1.4-uCity.z); }
float warmth(vec3 p){ float d=uBoat.y-p.z, r=length(p.xz-uBoat.xy), w=(r-uPulse.x)/14.; return max(uCity.y*.8,smoothstep(-24.,8.,uCity.x-d-22.))*(1.+.7*uPulse.y*exp(-w*w))*smoothstep(-6.,8.,r+6.-uCity.z); }
vec3 blast(vec3 p,vec3 n){ vec3 q=uBlast.xyz-p; float d=length(q); return uBlastCol*uBlast.w*(.45+.55*max(dot(n,q/d),0.))*exp(-d*.011); }`;
const vs = ({ mirror = 0, inst = 0 } = {}) => R => `in vec3 position; in vec3 nrm; in vec4 col,mat; ${inst ? "in mat4 instanceMatrix; in vec4 tint;" : ""} uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND.replace("uRise,uPlane;", "uRise,uPlane;")}
out vec3 vP; flat out vec3 vN; out vec3 vC; out vec4 vM; out float vA; flat out float vT; ${inst ? "flat out vec4 vI;" : ""}
void main(){ bool own=mat.w>=.39; mat4 m=modelMatrix${inst ? "*instanceMatrix" : ""}; vec3 p=sway((m*vec4(position,1.)).xyz,own?mat.y*.6:mat.w*2.5); vP=p; vN=normalize(mat3(m)*nrm); vC=col.rgb*col.rgb; vA=col.a; vM=vec4(mat.x*8.,own?0.:mat.y,mat.z,own?1.:0.); vT=clamp((mat.w-.4)/.6,0.,1.); ${inst ? "vI=tint;" : ""}
  vec3 q=p; ${mirror ? "q.y=2.*uPlane-q.y;" : ""} q.y+=bend(q.xz); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
// Only what is painted white or grey takes the colour of its own: a face stays a face
const fs = ({ mirror = 0, inst = 0 } = {}) => R => R.COMMON + CITY + `uniform float uPlane; in vec3 vP; flat in vec3 vN; in vec3 vC; in vec4 vM; in float vA; flat in float vT; ${inst ? "flat in vec4 vI;" : ""} out vec4 o;
void main(){ ${mirror ? "if(vP.y<uPlane-.02) discard;" : ""} vec3 n=normalize(vN), e=uCam; ${mirror ? "e.y=2.*uPlane-e.y;" : ""} vec3 v=normalize(e-vP); if(dot(n,v)<0.) n=-n; vec3 C=vC${inst ? "*mix(vec3(1.),vI.rgb,smoothstep(.12,.04,max(vC.r,max(vC.g,vC.b))-min(vC.r,min(vC.g,vC.b))))" : ""}, L=light(vP,n,vA)+blast(vP,n), c;
  if(vM.w>.5) c=C*L*.10+sky(reflect(-v,n))*.05+C*vM.x*${inst ? "vI.a*" : ""}lamp(vP,vT,vM.z);
  else { c=C*(L+vec3(1.,.56,.24)*vM.x*warmth(vP)); if(vM.y>0.){ vec3 r=reflect(-v,n); c+=sky(r)*vM.y*(.05+.5*pow(1.-max(dot(n,v),0.),4.)); } }
  o=vec4(haze(c,vP,vM.z),1.); }`;
/** The crowd. Every one stands at place.xyz and turns to look at her; arms are lifted and feet leave the ground when you pull hard. */
const peopleVS = mirror => R => `in vec3 position; in vec3 nrm; in vec4 col,mat; in vec4 place,dress; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform vec4 uBoat,uLamp; uniform vec2 uCheer; ${R.BEND}
out vec3 vP; out vec3 vN; out vec3 vC; float hash(float a){ return fract(sin(a*91.7)*437.58); }
void main(){ float ph=dress.w*6.283, near=length((modelMatrix*vec4(place.xyz,1.)).xz-uBoat.xy), joy=clamp(uCheer.x*smoothstep(78.,18.,near)*(.6+.8*hash(dress.w))+uCheer.y*step(.86,hash(dress.w+3.))*smoothstep(60.,20.,near),0.,1.); float beat=uTime*(5.+2.5*hash(dress.w+1.))+ph;
  vec3 p=position, n=nrm; vec4 own=vec4(hash(dress.w+7.),hash(dress.w+8.),hash(dress.w+9.),hash(dress.w+11.)); float top=2.12;      // no two alike: tall or short, slight or stout, and what they wear on their heads
  bool arm=mat.w>.5, crown=col.r<.42&&position.y>1.35&&mat.z<.5; if(crown&&position.y>top) p.y=top+(position.y-top)*mix(.25,2.1,own.x*own.x); if(crown) p.xz*=mix(.86,1.45,own.y*own.y); if(crown&&col.r<.30) p.z=max(p.z,-.12-.6*max(0.,position.y-2.12));
  if(!arm&&position.y<1.7) p.xz*=mix(.86,1.32,own.z*own.z); p.y*=mix(.88,1.13,own.w); if(mat.w>.5){ float s=sign(p.x), a=s*joy*(2.55+.42*sin(beat*1.6)); vec2 o=vec2(s*.31,1.6)*place.w; vec2 q=p.xy-o; p.xy=o+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); n.xy=vec2(n.x*cos(a)-n.y*sin(a),n.x*sin(a)+n.y*cos(a)); }
  p.x+=p.y*.05*sin(uTime*1.3+ph); p.y+=joy*abs(sin(beat))*.62;
  vec3 at=(modelMatrix*vec4(place.xyz,1.)).xyz; vec2 f=normalize(uLamp.xz-at.xz); f=normalize(f+.5*vec2(sin(ph),cos(ph)));      // the front of a person is -z
  mat2 m=mat2(-f.y,f.x,-f.x,-f.y); p.xz=m*p.xz; n.xz=m*n.xz; p*=smoothstep(208.,186.,distance(at.xz,uCam.xz)); p+=at; vP=p; vN=n; float skin=hash(dress.w+5.); vC=col.rgb*col.rgb; if(crown) vC=own.x>.45?mix(vC*3.,dress.brg*.55,step(.5,own.y)):mix(vec3(.02,.012,.012),mix(vec3(.30,.10,.03),vec3(.55,.50,.46),step(.6,own.z)),own.w*own.w); else if(mat.y>.5) vC*=position.y<1.12&&own.y>.4?dress.gbr*.55+.12:dress.rgb; else if(col.r>.9) vC*=mix(vec3(.78,.52,.36),vec3(.20,.10,.065),skin*skin);
  vec3 q=p; ${mirror ? "q.y=2.*uPlane-q.y;" : ""} q.y+=bend(q.xz); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
const peopleFS = mirror => R => R.COMMON + CITY + `uniform float uPlane; in vec3 vP; in vec3 vN; in vec3 vC; out vec4 o; void main(){ ${mirror ? "if(vP.y<uPlane-.02) discard;" : ""} vec3 n=normalize(cross(dFdx(vP),dFdy(vP))), v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; vec3 L=light(vP,n,1.)+blast(vP,n); L+=vec3(1.,.60,.30)*(.55+.45*n.y+.25*n.x)*warmth(vP)*.62; o=vec4(haze(vC*L,vP,.1),1.); }`;

/** Sparks that fly by themselves once they are lit: from.xyz and the moment, go.xyz and how long, look = colour and size, how = drag and weight. */
const FLY = `in vec3 position; in vec4 from,go,look; in vec2 how; uniform mat4 modelMatrix,viewMatrix,projectionMatrix;`;
const sparkVS = mirror => R => `${FLY} ${R.BEND} out vec2 vU; out vec4 vC;
void main(){ float age=uTime-from.w; if(age<0.||age>go.w){ gl_Position=vec4(2.,2.,2.,1.); return; } float k=age/go.w, d=(1.-exp(-how.x*age))/how.x; vec3 p=(modelMatrix*vec4(from.xyz+go.xyz*d-vec3(0.,.5*how.y*age*age,0.),1.)).xyz; ${mirror ? "p.y=2.*uPlane-p.y;" : ""}
  p.y+=bend(p.xz); vec3 v=mat3(viewMatrix)*(go.xyz*exp(-how.x*age)-vec3(0.,how.y*age,0.)); ${mirror ? "v.y=-v.y;" : ""} float l=length(v.xy); vec2 u=l>.01?v.xy/l:vec2(0.,1.), q=position.xy*look.w*(1.-.45*k); q.y*=1.+min(5.,l*.22); vec4 e=viewMatrix*vec4(p,1.); e.xy+=u*q.y+vec2(u.y,-u.x)*q.x; vU=position.xy; float t=fract(from.w*7.3+go.x*3.1+go.z);
  vC=vec4(mix(vec3(1.6,1.4,1.1),look.rgb*1.15,smoothstep(0.,.13,k)),pow(1.-k,1.1)*(.75+.25*sin(uTime*(22.+20.*t)+t*50.)*step(.35,k))); gl_Position=projectionMatrix*e; }`;
const sparkFS = `precision highp float; in vec2 vU; in vec4 vC; out vec4 o; void main(){ float r=length(vU); if(r>1.) discard; o=vec4(vC.rgb*vC.a*(pow(1.-r,2.)*1.1+pow(max(0.,1.-r*2.2),2.)*2.2),1.); }`;
/** Flowers and paper: tumble, land, and lie on the water. */
const petalVS = R => `${FLY} in vec4 col; ${R.BEND} out vec3 vP; out vec3 vC;
void main(){ float age=uTime-from.w; if(age<0.||age>go.w){ gl_Position=vec4(2.,2.,2.,1.); return; } float c=how.x, d=(1.-exp(-c*age))/c, t=fract(from.w*7.3+go.x*3.1+go.z), a=age*(4.+5.*t)+t*40.; vec3 p=from.xyz+go.xyz*d; p.y-=how.y/c*(age-d); p.x+=sin(age*2.1+t*30.)*.25*min(1.,age); float down=smoothstep(.25,.0,p.y-uPlane-.07); p.y=max(p.y,uPlane+.07);
  vec3 q=position*look.w*smoothstep(0.,.12,age)*smoothstep(go.w,go.w-.8,age); q.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.yz; q=mix(q,vec3(position.x,0.,position.y)*look.w*smoothstep(go.w,go.w-.8,age),down); float b=t*20.+a*.4*(1.-down); q.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*q.xz;
  p=(modelMatrix*vec4(p,1.)).xyz; p+=q*smoothstep(3.,8.,distance(p,uCam)); vP=p; vC=look.rgb*col.rgb*col.rgb; p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const petalFS = R => R.COMMON + CITY + `in vec3 vP; in vec3 vC; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(n.y<0.) n=-n; o=vec4(haze(vC*(light(vP,n,1.)+blast(vP,n)+vec3(1.,.65,.35)*.75*warmth(vP)),vP,0.),1.); }`;
/** Paper lights on the water and in the air. fly = kind (0 floats, 1 rises for ever, 2 let go at a moment), speed, moment, how high. */
const lightVS = mirror => R => `in vec3 position; in vec3 nrm; in vec4 col; in vec4 place,dress,fly; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform vec4 uBoat; ${R.BEND} out vec3 vP; flat out vec3 vN; out vec4 vC; flat out float vT;
void main(){ float ph=dress.w*6.283, k=1.; vec3 at=(modelMatrix*vec4(place.xyz,1.)).xyz; if(fly.x<.5){ vec2 d=at.xz-uBoat.xy; float l=length(d); at.xz+=d/max(l,.01)*max(0.,4.4-l)*.9; at.y+=.05*sin(uTime*1.4+ph)-.05; at.xz+=.35*vec2(sin(uTime*.31+ph),cos(uTime*.23+ph)); }
  else { float h=fly.x<1.5?mod(uTime*fly.y+dress.w*fly.w,fly.w):max(0.,uTime-fly.z)*fly.y; k=smoothstep(0.,.06*fly.w,h)*smoothstep(fly.w,.8*fly.w,h); if(fly.x>1.5) k=step(0.,uTime-fly.z)*smoothstep(fly.w,.75*fly.w,h); at.y+=h; at.xz+=(.6+h*.06)*vec2(sin(uTime*.5+ph+h*.13),cos(uTime*.37+ph*2.)); }
  vec3 p=at+position*place.w*k*smoothstep(2.,5.,distance(at,uCam))*smoothstep(345.,310.,distance(at.xz,uCam.xz)); vP=p; vN=nrm; vC=vec4(col.rgb*col.rgb*dress.rgb*(1.25-position.y*.7),1.); vT=dress.w; ${mirror ? "p.y=2.*uPlane-p.y;" : ""} p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const lightFS = mirror => R => R.COMMON + CITY + `uniform float uPlane; in vec3 vP; flat in vec3 vN; in vec4 vC; flat in float vT; out vec4 o; void main(){ ${mirror ? "if(vP.y<uPlane-.02) discard;" : ""} float r=length(vP.xz-uBoat.xy), w=(r-uPulse.x)/14., on=(1.+uPulse.y*exp(-w*w))*(.86+.14*sin(uTime*(3.+4.*vT)+vT*60.))*smoothstep(-5.,5.,r+vT*16.-uCity.z); o=vec4(haze(vC.rgb*(1.15*on+.05)*(.85+.15*abs(vN.x)),vP,.3),1.); }`;
/** She, under water: what is left of a light that sinks. uSink: how deep, how bright. */
const sinkVS = R => `in vec3 position; uniform mat4 viewMatrix,projectionMatrix; uniform vec4 uSink; uniform float uSinkD; ${R.BEND} out vec2 vU; void main(){ vU=position.xy; vec3 p=uSink.xyz; p.y+=bend(p.xz); vec4 e=viewMatrix*vec4(p,1.); e.xy+=position.xy*(5.5+uSinkD*.5); gl_Position=projectionMatrix*e; }`;
const sinkFS = `precision highp float; in vec2 vU; uniform vec4 uSink; uniform float uSinkD,uTime; out vec4 o; void main(){ vec2 u=vU+vec2(sin(vU.y*17.+uTime*2.3),sin(vU.x*15.-uTime*1.9))*.007*(1.+uSinkD*.12); float r=length(u)*(5.5+uSinkD*.5), a=atan(u.y,u.x); float ball=smoothstep(.98,.80,r), k=clamp(uSinkD/10.,0.,1.);
  vec3 near=vec3(1.5,1.28,.92), far=vec3(.06,.42,.50), c=mix(near,far,pow(k,.55)); float ray=.72+.28*sin(a*9.+uTime*.7)*sin(a*5.-uTime*.5); o=vec4(uSink.w*c*(ball*1.1+.62*exp(-r*1.05)*ray+.20*exp(-r*.42))*(1.-length(vU)*length(vU)),1.); }`;

const CUT = CHAPTERS[3].passages.at(-1);      // told while the last pulls are pulled
export default function (stage) {
  const { R, halos } = stage, U = R.U, a = new Vector3(), b = new Vector3(), m4 = new Matrix4(), q4 = new Quaternion(), q5 = new Quaternion(), q6 = new Quaternion(), k3 = new Vector3(1, 1, 1), up = new Vector3(0, 1, 0), side = new Vector3(1, 0, 0), START = stage.s;
  Object.assign(U, { uCity: { value: new Vector4(40, .3, -60, 0) }, uBlast: { value: new Vector4(0, 40, 0, 0) }, uBlastCol: { value: new Vector3(1, .6, .3) }, uPulse: { value: new Vector4(0, 0, 0, 0) }, uCheer: { value: new Vector2(0, .6) }, uSink: { value: new Vector4(0, 0, 0, 0) }, uSinkD: { value: 0 } });
  const paint = R.city ??= (() => {      // made once, however often you come here
    const mat = o => R.raw(vs(o)(R), fs(o)(R)), glow = { blending: AdditiveBlending, transparent: true, depthWrite: false }, p = { solid: mat({}), inst: mat({ inst: 1 }), people: R.raw(peopleVS(0)(R), peopleFS(0)(R)), lights: R.raw(lightVS(0)(R), lightFS(0)(R)), sparks: R.raw(sparkVS(0)(R), sparkFS, glow), petals: R.raw(petalVS(R), petalFS(R)), sink: R.raw(sinkVS(R), sinkFS, { ...glow, depthTest: false }) };
    R.addMirror(p.solid, mat({ mirror: 1 })); R.addMirror(p.inst, mat({ inst: 1, mirror: 1 })); R.addMirror(p.people, R.raw(peopleVS(1)(R), peopleFS(1)(R))); R.addMirror(p.lights, R.raw(lightVS(1)(R), lightFS(1)(R))); R.addMirror(p.sparks, R.raw(sparkVS(1)(R), sparkFS, glow));
    R.addDepth(p.solid, R.raw("in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }", "precision highp float; out vec4 o; void main(){ o=vec4(1.); }"));
    return p;
  })();
  stage.landMat = paint.solid;
  const mine = [], keep = m => { mine.push(m); return m; }, sound = (name, k = 1, n) => stage.sound?.play?.(name, k, n), play = () => stage.play;
  /** Many of one thing: fields = { name: numbers per thing }. */
  function many(geometry, count, fields, mat, scene = R.world) {
    const g = new InstancedBufferGeometry(); for (const k in geometry.attributes) if (k !== "uv" && k !== "normal") g.setAttribute(k, geometry.attributes[k]); g.setIndex(geometry.index ?? null);
    for (const k in fields) { const at = new InstancedBufferAttribute(new Float32Array(count * fields[k]), fields[k]); at.setUsage(DynamicDrawUsage); g.setAttribute(k, at); }
    g.instanceCount = 0; const m = keep(stage.mesh(g, { mat, shadow: false, scene })); m.userData.most = count; m.userData.at = g.attributes; return m;
  }
  const fresh = m => { for (const k in m.userData.at) if (m.userData.at[k].isInstancedBufferAttribute) m.userData.at[k].needsUpdate = true; };
  const instances = (build, n) => { const m = keep(R.instances(stage.geo(build), n)); m.material = paint.inst; m.userData.noShadow = true; m.count = 0; R.world.add(m); return m; };
  const put = (m, i, p, q, k, c, glow = 1) => { m4.compose(p, q, k); m.setMatrixAt(i, m4); m.geometry.attributes.tint.setXYZW(i, c[0], c[1], c[2], glow); };
  const shown = (m, n) => { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = m.geometry.attributes.tint.needsUpdate = true; };

  // ---- the crowd, and the paper lights on the water: lists of places that are renewed as you go
  const CLOTHES = [...T.C.wall, ...T.C.cloth, ...T.C.bloom].map(c => c.map(v => Math.min(1, v * 1.15))), PAPER = [...T.C.paper, T.C.moon];
  const folk = [520, 520, 240].map((n, kind) => { seed(60 + kind); return many(stage.geo(B => T.person(B, kind)), n, { place: 4, dress: 4 }, paint.people); });
  seed(70); const FREE = 130, papers = many(stage.geo(B => T.paperLight(B, [1, 1, 1])), 620, { place: 4, dress: 4, fly: 4 }, paint.lights);
  const FLOATS = { sleep: 2, market: 10, back: 3, grand: 24, glass: 8, garden: 34, opera: 30, harbour: 24, heart: 44 }, RISING = { sleep: 0, market: 3, back: 0, grand: 6, glass: 2, garden: 9, opera: 6, harbour: 8, heart: 16 };
  function lightsOf(i) {      // [x, y, s, size, colour, kind, speed, height]
    const s0 = i * CHUNK, l = look(s0 + CHUNK / 2), out = []; if (i < 0) return out; let n = 0, m = 0; for (const k in l) { n += FLOATS[k] * l[k]; m += RISING[k] * l[k]; }
    for (let j = 0; j < Math.round(n); j++) { const r = k => h2(i * 7.3 + j * 1.9, k + .7), s = s0 + r(1) * CHUNK, w = city.halfWidth(s) - 1, g = Math.sign(r(2) - .5) * lerp(5.2, w, r(3) ** 1.3); if (w > 5.4) out.push([city.centre(s) + g, 0, s, .46 + .34 * r(4), PAPER[Math.floor(r(5) * 6)], 0, 0, 0]); }
    for (let j = 0; j < Math.round(m); j++) { const r = k => h2(i * 3.7 + j * 2.3 + 50, k + .7), s = s0 + r(1) * CHUNK, w = city.halfWidth(s); out.push([city.centre(s) + (r(2) * 2 - 1) * (w + 12), 6 + 12 * r(3), s, .9 + .5 * r(4), PAPER[Math.floor(r(5) * 3)], 1, .5 + .5 * r(6), 34 + 20 * r(7)]); }
    return out;
  }
  const known = new Map(); let listAt = null, from = 0, freed = 0;
  function lists() {
    if (listAt === null || Math.abs(stage.s - listAt) > 16) {
      listAt = stage.s; const was = from; from = Math.floor(stage.s / 512) * 512; const i0 = Math.floor((stage.s - 40) / CHUNK), n = [0, 0, 0]; let q = 0;
      for (const i of known.keys()) if (i < i0 || i > i0 + 9) known.delete(i);
      if (was !== from) for (let k = papers.userData.most - FREE; k < papers.userData.most; k++) papers.userData.at.place.setZ(k, papers.userData.at.place.getZ(k) + from - was);
      for (let i = i0; i <= i0 + 8; i++) {
        let l = known.get(i); if (!l) known.set(i, l = { folk: i <= i0 + 5 ? crowd(i) : null, lights: lightsOf(i) }); if (i <= i0 + 5) l.folk ??= crowd(i);
        for (const p of i <= i0 + 5 ? l.folk : []) { if (p.s < stage.s - 34) continue; const m = folk[p.kind], k = n[p.kind]; if (k >= m.userData.most) continue; const c = CLOTHES[Math.floor(h2(p.id, 1) * CLOTHES.length)]; m.userData.at.place.setXYZW(k, p.x, p.y, -(p.s - from), (p.size ?? 1) * (p.kind === 2 ? .68 : 1)); m.userData.at.dress.setXYZW(k, c[0], c[1], c[2], h2(p.id, 2)); n[p.kind]++; }
        for (const p of l.lights) { if (p[2] < stage.s - 30 || q >= papers.userData.most - FREE) continue; papers.userData.at.place.setXYZW(q, p[0], p[1], -(p[2] - from), p[3]); papers.userData.at.dress.setXYZW(q, ...p[4], h2(p[2], 3)); papers.userData.at.fly.setXYZW(q++, p[5], p[6], 0, p[7]); }
      }
      for (; q < papers.userData.most - FREE; q++) papers.userData.at.place.setW(q, 0);
      folk.forEach((m, i) => { m.geometry.instanceCount = n[i]; fresh(m); }); papers.geometry.instanceCount = papers.userData.most; fresh(papers);
    }
    for (const m of folk) m.position.z = stage.z(from); papers.position.z = stage.z(from);
  }
  /** Lets n paper lights go from the banks beside you. */
  function release(n, near = 10, far = 90) {
    for (let j = 0; j < n; j++) { const k = papers.userData.most - FREE + freed++ % FREE, s = stage.s + near + Math.random() * (far - near), g = (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * (city.halfWidth(s) - 5)), c = PAPER[Math.floor(Math.random() * 6)]; papers.userData.at.place.setXYZW(k, city.centre(s) + g, .4, -(s - from), .8 + Math.random() * .5); papers.userData.at.dress.setXYZW(k, ...c, Math.random()); papers.userData.at.fly.setXYZW(k, 2, 1.7 + Math.random() * 1.3, stage.time + Math.random() * 1.4, 42); }
    fresh(papers);
  }

  // ---- fireworks, flowers, paper
  const quad = new PlaneGeometry(2, 2), sparks = many(quad, 2600, { from: 4, go: 4, look: 4, how: 2 }, paint.sparks), petals = many(stage.geo(B => { for (const [a, b] of [[-1, .9], [1, .7]]) { B.tri([0, -1, 0], [a * .62, -.1, .25], [0, 1, 0], [b, b, b]); B.tri([0, -1, 0], [a * .5, -.55, .16], [a * .62, -.1, .25], [b, b, b]); } }, 0), 900, { from: 4, go: 4, look: 4, how: 2 }, paint.petals); sparks.userData.next = petals.userData.next = 0; sparks.renderOrder = 5; petals.userData.noMirror = true;
  const one = (m, x, y, z, t, vx, vy, vz, life, c, size, drag, fall) => { const i = m.userData.next++ % m.userData.most, A = m.userData.at; A.from.setXYZW(i, x, y, z - m.position.z, t); A.go.setXYZW(i, vx, vy, vz, life); A.look.setXYZW(i, c[0], c[1], c[2], size); A.how.setXY(i, drag, fall); m.geometry.instanceCount = Math.min(m.userData.most, m.userData.next); m.userData.dirty = true; };
  const flashes = [], FIRE = [...T.C.glass, ...T.C.paper, T.C.moon].map(c => c.map(v => v * 1.6));
  /** One rocket. where: ahead, to the side, up. shape: 0 ball, 1 ring, 2 willow, 3 a crescent moon. after: seconds until it goes up. */
  function rocket(ahead, across, high, shape = 0, after = 0, colour = FIRE[Math.floor(Math.random() * FIRE.length)], power = 1) {
    // inside the picture, and clear of the display in its corners: between a little left and well right of where the view points, and no higher than its upper edge
    const s = stage.s + ahead, z = stage.z(s), cam = R.camera, fx = -Math.sin(stage.yaw ?? 0), fz = -Math.cos(stage.yaw ?? 0), x0 = city.centre(s) + across, deep = Math.max(40, (x0 - cam.position.x) * fx + (z - cam.position.z) * fz), at = (-(x0 - cam.position.x) * fz + (z - cam.position.z) * fx) / deep, x = x0 - (clamp(at, -.24, .44) - at) * deep * fz; high = Math.min(high, .25 * deep + 5 - 11 * power);
    const t0 = stage.time + after, t = t0 + .95, rise = high / .95, n = [130, 90, 110, 150][shape], c2 = FIRE[Math.floor(Math.random() * FIRE.length)];
    for (let i = 0; i < 9; i++) one(sparks, x, 1, z, t0 + i * .02, 0, rise * 1.02, 0, .95 - i * .02, [1.4, .8, .35], .32 - i * .02, .04, 2);
    for (let i = 0; i < n; i++) {
      const e = Math.acos(1 - 2 * (i + .5) / n), g = i * 2.39996, r = .9 + .2 * Math.random(); let v = [Math.sin(e) * Math.cos(g), Math.cos(e), Math.sin(e) * Math.sin(g)], w = 54 * power, life = 2.2 + Math.random() * .9, drag = 2.2, fall = 2.2, c = i % 3 ? colour : c2, size = 1.15;      // it opens at once, then hangs
      if (shape === 1) { const q = i / n * 6.283; v = [Math.cos(q), Math.sin(q) * .35 + .1, Math.sin(q)]; w = 60 * power; c = colour; } else if (shape === 2) { w = 27 * power; life = 3 + Math.random(); drag = 1.1; fall = 3.4; c = [1.6, .95, .38]; size = .7; }
      else if (shape === 3) { const q = -2.0 + 4 * (i % 75) / 74, inner = i >= 75; v = inner ? [Math.cos(q) * .80 - .42, Math.sin(q) * .98, 0] : [Math.cos(q), Math.sin(q), 0]; v = [-(v[0] * .86 - v[1] * .5), v[0] * .5 + v[1] * .86, 0]; w = 38 * power; c = [1.7, 1.45, .95]; drag = 1.6; fall = .5; life = 3 + Math.random() * .3; }
      one(sparks, x, 1 + high, z, t + Math.random() * .03, v[0] * w * r, v[1] * w * r, v[2] * w * r, life, c, size, drag, fall);
    }
    flashes.push({ t, x, y: high, s, c: shape > 1 ? [1.4, 1.0, .55] : colour, k: 1.5 * power });
  }
  function flash(dt) {
    U.uBlast.value.w *= Math.exp(-dt * 2.6); for (const f of flashes) if (!f.up && f.t - .95 <= stage.time) { f.up = true; sound("rocket", .8); }
    for (let i = flashes.length - 1; i >= 0; i--) if (flashes[i].t <= stage.time) { const f = flashes.splice(i, 1)[0]; if (U.uBlast.value.w < .6) { U.uBlast.value.set(f.x, f.y, stage.z(f.s), f.k * (stage.calm ? .3 : 1)); U.uBlastCol.value.set(...f.c); } if (f.y > 12) sound("firework", clamp(1.2 - Math.abs(f.s - stage.s) / 260, .3, 1)); }
  }
  /** Flowers from both quays, thrown to where the boat will be. */
  function flowers(n) { for (let i = 0; i < n; i++) { const sd = i % 2 ? 1 : -1, s = stage.s + 6 + Math.random() * 34, w = Math.min(24, city.halfWidth(s) + 1.5), x = city.centre(s) + sd * w, t = Math.random() * .5, go = (Math.random() * .8 + .15) * w; one(petals, x, 3.2, stage.z(s), stage.time + t, -sd * go * 1.05, 5.5 + Math.random() * 4, (Math.random() - .5) * 3, 6 + Math.random() * 3, T.C.bloom[i % 5], .13 + Math.random() * .12, .75, 3.2); } }
  /** Coloured paper out of the sky over the boat. */
  function confetti(n) { for (let i = 0; i < n; i++) { const s = stage.s + Math.random() * 46 - 4; one(petals, stage.pos.x + (Math.random() - .5) * 26, 10 + Math.random() * 7, stage.z(s), stage.time + Math.random() * 1.2, (Math.random() - .5) * 5, Math.random() * 3, (Math.random() - .5) * 5, 7 + Math.random() * 2, i % 4 ? T.C.paper[i % 5] : T.C.glass[i % 6], .10 + Math.random() * .12, 1.3, 2.4); } }
  const up2 = m => { if (m.userData.dirty) { m.userData.dirty = false; fresh(m); } };

  // ---- the lamps: each pull wakes the next stretch of street, and a pulse of light runs outward from the oars
  let front = START + (START < 60 ? -8 : 60), goal = front, pulse = 99, beat = 0, cheer = 0, wish = null, dark = START > BREAK ? 900 : -60;
  function lamps(dt) {
    const s = stage.s, early = smooth(560 * UNITS_PER_METRE, 900 * UNITS_PER_METRE, s), lit = lerp(.10, lerp(.34, .85, smooth(0, 6000 * UNITS_PER_METRE, s)), early);
    goal = Math.max(goal, s + lerp(4, 40, early)); front += (goal - front) * Math.min(1, dt * 2.6); pulse += dt * 120; beat *= Math.exp(-dt * 1.1); cheer *= Math.exp(-dt * (wish?.kind === "last" ? .2 : .5));
    U.uCity.value.set(front - s, lit, dark, (stage.sound?.beat ?? 0) * (stage.sound?.energy ?? 0)); U.uPulse.value.set(pulse, beat, 0, 0); U.uCheer.value.set(dark > 0 ? 0 : Math.min(1, cheer), dark > 0 ? 0 : .6);
    const l = stage.kinds = look(s); stage.sound?.near?.("crowd", dark > 0 ? 0 : clamp(.75 * (l.market + l.grand + l.opera) + .4 * l.harbour + l.heart + .5 * cheer - .1));
  }

  // ---- she: every loud pull makes her dimmer, smaller and lower; the quiet water brings her back, each time a little less
  let faded = lerp(.05, .4, START / END);
  const loss = () => lerp(.02, .34, stage.s / END);
  const sunk = out => { const t = stage.time, k = faded - .3; out.copy(stage.pos).addScaledVector(stage.ahead, -(5.7 + stage.moon.size + .6 * k)).addScaledVector(stage.right, Math.sin(t * .37) * .5).setY(stage.pos.y + 1.75 + stage.moon.size * .4 - .7 * k + Math.sin(t * 1.1) * .13); }; sunk.clear = true;
  function she(dt) {
    faded = clamp(faded - dt * .004 * (faded > loss() + .15 ? 1 : 0)); stage.moon.halo = gone ? 1 : .58; if (gone) return;      // among so many lamps her glow would only lie over the rower like fog
    stage.moon.dim = .93 * faded; U.uMoon.value.z *= 1 - .78 * faded; U.uMoonCol.value.set(lerp(1.35, .62, faded), lerp(1.16, .66, faded), lerp(.84, .78, faded)); stage.moon.present = 1 - .42 * faded; const calm = (stage.kinds?.back ?? 0) + (stage.kinds?.garden ?? 0); stage.sound?.hum?.(.5 * calm * (1 - faded));
    stage.moonAt = faded > .3 && stage.still < 3 ? sunk : null;
  }

  // ---- the towers of the quarters. Seen from a kilometre away, drawn nearer and smaller; the crown wakes while it can still be seen: right below it, it is far above the picture
  const every = MARK_EVERY * UNITS_PER_METRE;
  stage.along((s0, s1) => { const out = []; for (let i = Math.max(1, Math.ceil((s0 - 40) / every)); i * every + 40 < s1 && i < 15; i++) out.push({ s: i * every + 40, i }); return out; }, {
    ahead: 2060, behind: 130, make: p => { seed(300 + p.i); const m = [0, 1].map(k => stage.mesh(B => T.belfry(B, p.i, k === 1), { mat: paint.solid, shadow: false })); return { m, on: stage.s > p.s - 200 ? 1 : 0 }; }, drop: t => t.m.forEach(m => stage.remove(m)),
    tick(t, p, d, dt) {
      const q = towerAt(p.i), D = Math.max(d, 1), near = D < 300 ? D : 300 + 150 * (1 - Math.exp(-(D - 300) / 700)), size = D < 300 ? 1 : (near / D) ** .5, x = lerp(city.centre(stage.s + near) + (q.x - city.centre(q.s)), q.x, D < 300 ? 1 : smooth(480, 300, D)), z = stage.z(stage.s + (d < 1 ? d : near)); if (d < 200 && t.on < 1) t.on = Math.min(1, t.on + dt * .5);
      t.m.forEach((m, k) => { m.position.set(x, 1, z); m.scale.setScalar(size); m.rotation.y = q.side * -.5; m.visible = k === 0 || t.on > 0; }); if (t.on > 0 && dark < 0) halos.add(x, 1 + 38.4 * size, z, (9 + 12 * (1 - t.on)) * size, [1, .74, .40], .75 * t.on + 3.4 * t.on * (1 - t.on));
    },
  });
  // The tower at the heart, over the roofs for the whole of the way, and the rest of the city round about.
  seed(900); const heart = keep(stage.mesh(B => T.hookTower(B), { mat: paint.solid, shadow: false })), HX = city.centre(END + 105), HS = END + 105; seed(901); const sky = keep(stage.mesh(B => T.skyline(B), { mat: paint.solid, shadow: false }));
  seed(902); const hook = keep(stage.mesh(B => T.crescentHook(B), { mat: paint.solid, shadow: false })), chain = stage.rope(26, .22, [.55, .42, .22]); let low = 0;
  function far(dt) {
    const D = Math.max(1, HS - stage.s), near = D < 400 ? D : 400 + 90 * (1 - Math.exp(-(D - 400) / 5000)), size = D < 400 ? 1 : lerp(.62, 1, Math.exp(-(D - 400) / 7000)), k = smooth(620, 400, D); heart.position.set(lerp(city.centre(stage.s + near) * .75 + city.centre(stage.s) * .25, HX, k), 0, stage.z(stage.s + near)); heart.scale.setScalar(size); heart.rotation.y = -1.25;
    sky.position.set(R.camera.position.x, 0, R.camera.position.z);
    const want = wish?.kind === "last" ? wish.got / wish.n : gone ? 1 : 0; low += (want - low) * Math.min(1, dt * 1.2); hook.visible = D < 700; if (!hook.visible) { chain.hide(); return; }
    const X = heart.position.x - 24.2, z = heart.position.z + 8, y = lerp(92, 19, low); a.set(X, 107, z); b.set(X + Math.sin(stage.time * .7) * 1.2 * low, y + 5, z); chain.set(a, b, 0); hook.position.set(b.x, y, z); hook.scale.setScalar(5); if (dark < 0) halos.add(b.x, y - 8, z + 2, 16, [1, .75, .35], .35 * low); hook.rotation.y = .25 * Math.sin(stage.time * .4);
  }

  const told = id => !!stage.voice?.now?.passage.id.startsWith(id);       // is this passage told now, or the end of it once more?

  // ---- racing crews: four boats that row beside you, stroke for stroke, and raise their oars when it is over
  seed(80); const hulls = instances(B => T.racer(B, [1, 1, 1]), 4), crews = instances(B => T.crew(B), 16), sweeps = instances(B => T.sweep(B), 16);
  const RACERS = [[-9.2, 26, T.C.wall[0]], [9.4, 20, T.C.wall[3]], [-14.4, 12, T.C.wall[4]], [14.6, 32, T.C.wall[1]]].map(([x, s, c], i) => ({ x, off: -70 - i * 9, at: s, c, i })); let salute = 0;
  function race(dt) {
    const r = RACES.find(q => stage.s > q[0] - 20 && stage.s < q[1] + 160); if (!r) { if (hulls.count) for (const m of [hulls, crews, sweeps]) shown(m, 0); for (const q of RACERS) q.off = -70 - q.i * 9; salute = 0; return; }
    const over = stage.s > r[1], win = wish?.kind === "race" ? wish.got / wish.n : won > 0 ? 1 : 0, u = stage.u, pull = u < 1 ? u * u * (3 - 2 * u) : 1 - (u - 1) ** 2 * (3 - 2 * (u - 1)); salute += ((over || stage.time < won + 8 ? 1 : 0) - salute) * Math.min(1, dt * 1.6); let n = 0;
    for (const q of RACERS) {
      const want = q.at - win * 17 + 3 * Math.sin(stage.time * .33 + q.i * 2); q.off += over ? -.5 * stage.speed * dt : clamp((want - q.off) * .35, -9, 11) * dt; const s = stage.s + q.off, x = city.centre(s) + q.x, turn = -Math.atan(city.centre(s + 1) - city.centre(s - 1)) / 2 * 1; a.set(x, stage.level(s) + .05 + .04 * Math.sin(stage.time * 1.7 + q.i), stage.z(s)); q4.setFromAxisAngle(up, turn); k3.setScalar(1.12); put(hulls, q.i, a, q4, k3, q.c);
      const c = Math.cos(turn), sn = Math.sin(turn), place = (v, X, Y, Z) => v.set(a.x + (X * c + Z * sn) * 1.12, a.y + Y * 1.12, a.z + (-X * sn + Z * c) * 1.12);
      for (let i = 0; i < 4; i++, n++) {
        const z = -2.6 + i * 1.9, sd = i % 2 ? 1 : -1, row = 1 - salute; place(b, 0, .30, z + lerp(.34, -.34, pull) * row); q5.setFromAxisAngle(side, lerp(.42, -.42, pull) * row).premultiply(q4); k3.setScalar(1); put(crews, n, b, q5, k3, q.c);
        place(b, sd * 1.05, .62 + .3 * salute, z - .2); const sweep = lerp(-.62, .62, pull) * row, dip = lerp(u < 1 ? .17 : .02, -1.32, salute); q5.setFromAxisAngle(up, sd * (1.571 + sweep)); q5.multiply(q6.setFromAxisAngle(side, dip)); q5.premultiply(q4); put(sweeps, n, b, q5, k3, [1, 1, 1]);
      }
      if (u < .12 && stage.pulling && Math.random() < .5) for (const e of [-1, 1]) stage.drop(a.x + e * 3.4, .1, a.z + Math.random() * 6 - 3, 0, 1.2, 0, .06, [.9, 1, .98], .5, 0);
      halos.add(a.x, a.y + 1.3, a.z - 6.8, 1.7, [1, .7, .35], .5);
    }
    shown(hulls, 4); shown(crews, 16); shown(sweeps, 16);
  }
  let won = -99;

  // ---- a paper dragon on poles, along the left quay
  seed(81); const body = instances(B => T.dragon(B, "body"), 13), ends = ["head", "tail"].map(p => instances(B => T.dragon(B, p), 1)); let leap = 0;
  function dragon(dt) {
    const r = DRAGONS.find(q => stage.s > q[0] - 90 && stage.s < q[1]); if (!r) { if (body.count) { shown(body, 0); ends.forEach(m => shown(m, 0)); } return; }
    leap *= Math.exp(-dt * .9); const lead = r[0] + Math.max(0, stage.s + 44 - r[0]) + smooth(r[1] - 120, r[1], stage.s) * 130, t = stage.time, wave = k => Math.sin(t * 3.4 - k * .55) * (.45 + 1.1 * leap);
    for (let k = 0; k < 15; k++) { const s = lead - k * 1.75, f = beside(s, -1), v = 2.5 + .8 * Math.sin(t * 1.3 - k * .4), p = f(0, v), q = beside(s + 1.75, -1)(0, 2.5 + .8 * Math.sin(t * 1.3 - k * .4 + .4)); a.set(p[0], 4.9 + wave(k), stage.z(p[1])); q4.setFromAxisAngle(up, Math.atan2(-(q[0] - p[0]), q[1] - p[1])); q5.setFromAxisAngle(side, (wave(k - 1) - wave(k + 1)) * .25); q4.multiply(q5); k3.setScalar(1.05); const m = k === 0 ? ends[0] : k === 14 ? ends[1] : body; put(m, k === 0 || k === 14 ? 0 : k - 1, a, q4, k3, [1, 1, 1], 1 + leap); if (k % 4 === 0 && dark < 0) halos.add(a.x, a.y, a.z, 2.8, [1, .45, .2], .22 + .25 * leap); }
    shown(body, 13); ends.forEach(m => shown(m, 1));
  }

  // ---- boats that pass, with a lantern and someone who stands and rows
  seed(82); const ferries = instances(B => { T.hull(B, 7.6, .8, .5, [1, 1, 1], { sheer: 1.0, fine: 2 }); T.within(B, T.set(0, .35, 2.3), () => T.crew(B)); B.tube([[.2, 1.5, 2.2], [1.4, -.4, 3.4]], .04, 4, T.C.wood[2], [1, 1]); T.lantern(B, [0, 2.3, -3.7], .24, 0, T.C.lamp[2], 0, 0, 3); B.tube([[0, 1.3, -3.6], [0, 2.3, -3.75]], .04, 3, T.C.iron, [0, 0]); T.within(B, T.set(0, .5, -.6, Math.PI, .85), () => T.crew(B)); }, 7);
  function ferry() {
    let n = 0; const l = stage.kinds, busy = l ? l.market * .5 + l.grand + l.opera + l.harbour + l.heart + l.garden * .7 : 0, i0 = Math.floor((stage.s - 60 + stage.time * 2.2) / 62);
    for (let i = i0; i < i0 + 6 && busy > .4; i++) { const s = i * 62 + 30 * h2(i, 3) - stage.time * 2.2, w = city.halfWidth(s), sd = h2(i, 4) < .5 ? -1 : 1; if (w < 17 || s > END - 60 || RACES.some(q => stage.s > q[0] - 40 && stage.s < q[1] + 60)) continue; const x = city.centre(s) + sd * lerp(8.6, Math.min(w - 5, 15), h2(i, 5)); a.set(x, .06 + .04 * Math.sin(stage.time * 1.3 + i), stage.z(s)); q4.setFromAxisAngle(up, Math.PI - Math.atan(city.centre(s + 1) - city.centre(s - 1)) / 2); k3.setScalar(1.15); put(ferries, n++, a, q4, k3, CLOTHES[i % 10 < 0 ? 0 : i % 10]); if (dark < 0) halos.add(x, 2.4, a.z + 4.2, 1.8, [1, .72, .38], .45); }
    shown(ferries, n);
  }

  // ---- cats. They sit still, and only their heads follow her
  seed(83); const CATS = [hex("#2c2733"), hex("#c98a4a"), hex("#e8dccb"), hex("#6d6472")], cats = instances(B => T.cat(B, [1, 1, 1], "body"), 22), heads = instances(B => T.cat(B, [1, 1, 1], "head"), 22);
  const sat = []; let satAt = null;
  function catwalk() {
    if (satAt === null || Math.abs(stage.s - satAt) > 8) {
      satAt = stage.s; sat.length = 0; const step = 8.5;
      for (let j = Math.ceil((stage.s - 22) / step); j * step < stage.s + 84; j++) for (const sd of [-1, 1]) {
        const r = k => h2(j * 1.9 + sd * 7, k + .2), s = j * step + 5 * r(1); if (r(2) > .55 || sat.length >= 22) continue; const l = look(s); if (l.back + .5 * l.sleep + .25 * l.market < r(3)) continue;
        const p = beside(s, sd)(0, .22); sat.push({ x: p[0], s: p[1], c: CATS[Math.floor(r(4) * 4)], rest: sd * Math.PI / 2 + (r(5) - .5) * 1.6 });
      }
    }
    sat.forEach((c, n) => {
      const z = stage.z(c.s), d = ((Math.atan2(-(stage.moon.pos.x - c.x), -(stage.moon.pos.z - z)) - c.rest + 9.425) % 6.283) - 3.1416; k3.setScalar(1.25);
      a.set(c.x, T.TOP, z); q4.setFromAxisAngle(up, c.rest + d * .25); put(cats, n, a, q4, k3, c.c); a.y += .62 * 1.25; q4.setFromAxisAngle(up, c.rest + clamp(d, -1.9, 1.9)); put(heads, n, a, q4, k3, c.c, dark > 0 ? 0 : 1);
    });
    shown(cats, sat.length); shown(heads, sat.length);
  }

  // ---- a child's paper lantern, let go at the quay. It takes you for its own and follows, all the way to the end
  seed(84); const toy = keep(stage.mesh(B => T.paperLight(B, [1.5, .82, .42]), { mat: paint.solid, shadow: false })), at = { s: CHILD + 2, x: 0, v: 0, y: 0, follows: START > CHILD, off: 5.4, near: 0 }; toy.visible = false; if (at.follows) { at.s = START - 2; at.x = city.path(START) + 4.5; }
  function child(dt) {
    const s = stage.s; toy.visible = s > CHILD - 220; if (!toy.visible) return; if (!at.follows && s > CHILD - 3) at.follows = true;
    if (!at.follows) { at.s = CHILD + 2; at.x = city.centre(at.s) - city.halfWidth(at.s) + 1.6; } else {      // hard pulls leave it behind; when you go easily it catches up
      const loud = wish?.type === "strong" ? 1 : 0, want = s - (loud ? 11 : 2) + Math.sin(stage.time * .4) * 1.2, wide = Math.min(city.halfWidth(s) - 2.2, 5.6); at.s += gone ? dt * 1.6 * Math.exp(-(stage.time - gone) * .5) : (stage.speed + clamp((want - at.s) * .6, -5, 6)) * dt; at.x += (city.path(at.s) + wide - at.x) * Math.min(1, dt * .7);
    }
    toy.scale.setScalar(1.1); toy.position.set(at.x, 1.7 + .3 * Math.sin(stage.time * .9), stage.z(at.s)); toy.rotation.set(.05 * Math.sin(stage.time * 1.5), city.heading(at.s) + .3 * Math.sin(stage.time * .5), .06 * Math.sin(stage.time * 1.2)); const on = gone ? smooth(gone + 10.5, gone + 9, stage.time) : 1; toy.material = on > .1 ? R.mat.solid : paint.solid;      // the last light of all to go out
    halos.add(at.x, toy.position.y + .6, toy.position.z, 1.9, [1, .62, .28], .46 * on * (.9 + .1 * Math.sin(stage.time * 7)));
  }

  // ---- the glassblowers' moon: it grows with even pulls, and floats up until you are past it
  seed(85); const globe = keep(stage.mesh(B => { T.shine(B, 0, () => B.ico([0, 0, 0], 1, 2, .015, hex("#ffe0b0"), [.85, 0, .3])); for (let i = 0; i < 6; i++) { const q = i / 6 * 6.283; B.sway = 0; T.shine(B, 0, () => B.tube(Array.from({ length: 9 }, (_, k) => { const e = -1.45 + k / 8 * 2.9; return [Math.cos(q + e * .6) * Math.cos(e) * 1.02, Math.sin(e) * 1.02, Math.sin(q + e * .6) * Math.cos(e) * 1.02]; }), .03, 3, T.C.glass[i], [0, 0], [1.6, 0, .3])); } }, { mat: paint.solid, shadow: false })); globe.visible = false; let swell = 0, lift = 0;
  function glass(dt) {
    const d = GLOBE - stage.s; globe.visible = d < 260 && d > -60; if (!globe.visible) return; if (lift === 0 && wish?.kind !== "globe" && told("city-12")) lift = .01; const want = wish?.kind === "globe" ? wish.got / wish.n : lift > 0 ? 1 : swell; swell += (want - swell) * Math.min(1, dt * 1.6); if (lift > 0) lift += dt;
    const p = beside(GLOBE, -1)(0, -4.4), y = 2.4 + 3.4 * swell + (lift > 0 ? .6 * (1 - Math.exp(-lift * .12)) : 0); a.set(p[0], y, stage.z(p[1])); globe.position.copy(a); globe.scale.setScalar(.4 + 3.3 * swell * (1 + .03 * Math.sin(stage.time * 5))); globe.rotation.y = stage.time * .3; halos.add(a.x, a.y, a.z, 4 + 9 * swell, [1, .72, .4], .5);
  }

  // ---- the night it all goes out
  let gone = START > BREAK ? stage.time - 99 : 0, sighed = false; const sink = keep(many(quad, 1, {}, paint.sink, R.fx)), loose = stage.rope(16, .030, [.74, .58, .36]), drop = new Vector3(), fall = new Vector3(); sink.geometry.instanceCount = 1; sink.visible = false; sink.renderOrder = 9; let wet = 0, deep = 0, left = 0;
  if (gone) { stage.quiet = true; stage.moon.present = stage.moon.shown = 0; stage.moon.ropeOn = false; }
  function snap() {      // it breaks while you pull, on the hardest pull of all
    gone = stage.time; left = stage.s; stage.behind = 140; drop.copy(stage.moon.pos); fall.set(0, 1.6, 0).addScaledVector(stage.ahead, stage.speed * .5); stage.moon.ropeOn = false; stage.burst(a.copy(stage.pos).addScaledVector(stage.ahead, -4.5).setY(1), [1, .85, .6], 40, 5); sound("snap", 1); wish = null; cheer = .15; beat = 0;
    const p = play(); if (p) { p.challenge = null; p.boost = 0; p.charge = 0; p.boosts = false; p.power = null; } stage.quiet = true; stage.voice?.hush(); stage.words?.clear?.(); stage.sound?.quiet?.();
  }
  function night(dt) {
    if (!gone || stage.time - gone > 60) return; const t = stage.time - gone;
    drop.addScaledVector(fall, dt); fall.x *= Math.exp(-dt * (wet ? 2.4 : .5)); fall.z *= Math.exp(-dt * (wet ? 2.4 : .5));
    if (!wet) { fall.y -= 9 * dt; if (drop.y < .1) { wet = stage.time; for (let i = 0; i < 46; i++) { const g = Math.random() * 6.283, v = 1 + Math.random() * 2.6; stage.drop(drop.x + Math.cos(g) * .5, .15, drop.z + Math.sin(g) * .5, Math.cos(g) * v, 2.4 + Math.random() * 3.6, Math.sin(g) * v, .05 + Math.random() * .08, [1, .95, .8], 1.1, .4, 9); } sound("splash", 1); } } else { fall.y = 0; drop.y = -.2; deep = .8 * (stage.time - wet) + .035 * (stage.time - wet) ** 2; }
    const under = smooth(0, .5, wet ? stage.time - wet : 0); stage.moonAt = out => out.copy(drop); stage.moon.pos.copy(drop); stage.moon.vel.set(0, 0, 0); stage.moon.dim = 0; stage.moon.present = 1; if (wet) { stage.moon.present = 0; stage.moon.shown = Math.min(stage.moon.shown, 1 - under); }
    const bright = under * smooth(13, 6, deep) * (1 + .1 * Math.sin(stage.time * 2)); sink.visible = bright > .005; U.uSink.value.set(drop.x, -deep * .42 - .1, drop.z, bright); U.uSinkD.value = deep; if (wet) { U.uLamp.value.set(drop.x, .4 - deep * .4, drop.z, 5 * bright); U.uLampCol.value.set(.8, .95, .85, .07); }
    // the end of your own rope trails after the boat
    stage.boat.spot("tie", a); b.copy(a).addScaledVector(stage.ahead, -lerp(.6, 3.2, smooth(.2, 1.4, t))); b.y = lerp(1.6, .02, smooth(.1, .9, t)); loose.set(a, b, lerp(-.5, .25, smooth(0, .9, t)));
    dark = t < 1.6 ? -60 : -8 + 22 * (t - 1.6) + 15 * (t - 1.6) ** 2; if (dark > 900) dark = 900; if (t > 1.5 && t < 4 && !sighed) { sighed = true; sound("dark", 1); }      // every light in the city, from near to far
    U.uCheer.value.set(0, 0);
  }
  // A sentence that is never finished: it begins after the second pull, and the rope takes the voice with it.
  let warned = gone > 0; const warn = () => { if (!warned) { warned = true; stage.voice?.tell(CUT, true); } };
  // over the gardens it is dark enough to see the sky, and the place in it where she belongs, as big as the fireflies' picture
  const SKY = [7650, 12600].map(m => ({ s: m * UNITS_PER_METRE, yaw: city.heading(m * UNITS_PER_METRE + 13) + .17 })), WALL = PLACES.find(p => p.kind === "mural").s;
  // The view opens for what is told of high up: that place, and for the rest after it; the glass moon; the painting. The words lie over the lower part of the picture, so it has to be wider, not only higher
  const PLAIN = { fov: 46, high: 3.9, pitch: -.105, turn: 0 }, UP = { fov: 60, high: 2.7, pitch: .13, turn: 0 }, GLASS = { fov: 54, high: 3.5, pitch: -.06, turn: 0 }, PAINTED = { fov: 57, high: 3.2, pitch: -.02, turn: .26 }, sight = { ...PLAIN }; let gaze = 0, open = false;
  function hole(dt) {
    const q = SKY.find(q => Math.abs(stage.s - q.s) < 700), d = q ? stage.s - q.s : 0, k = q ? smooth(-420, -250, d) * smooth(620, 480, d) : 0, up = q && !gone && (wish?.kind === "glide" || told("city-10") || told("city-14")) ? 1 : 0; gaze += (up - gaze) * Math.min(1, dt * .9); if (gaze < .002 && !up) gaze = 0;
    const want = gone ? PLAIN : up ? UP : told("city-12") && stage.s < GLOBE - 10 && stage.s > GLOBE - 200 ? GLASS : told("city-15") && stage.s < WALL + 4 && stage.s > WALL - 180 ? PAINTED : PLAIN; open = want !== PLAIN; for (const f in PLAIN) { sight[f] += (want[f] - sight[f]) * Math.min(1, dt * .9); if (Math.abs(sight[f] - want[f]) > (f === "fov" ? .15 : .004)) open = true; } sight.side = .23 + .09 * Math.sin(stage.s / 380 + 1.2) + sight.turn;
    if (!k) { U.uHole.value.w = 0; return; } const e = .30; U.uHole.value.set(-Math.sin(q.yaw) * Math.cos(e), Math.sin(e), -Math.cos(q.yaw) * Math.cos(e), .089 * k);
  }
  const still = t => smooth(1.2, 6, t);
  stage.tweak = m => { if (!gone) { if (gaze > 0) { m.stars = lerp(m.stars, 1.9, gaze); m.sky = m.sky.map(c => c.map(v => v * lerp(1, .62, gaze))); } return m; } const k = still(stage.time - gone); m.amb = lerp(m.amb, .34, k); m.hero = lerp(m.hero, .20, k); m.sky = m.sky.map((c, i) => c.map((v, j) => lerp(v, [[.030, .046, .085], [.022, .036, .075], [.012, .022, .055], [.005, .010, .032]][i][j], k))); m.sunCol = m.sunCol.map((v, i) => lerp(v, [.05, .08, .14][i], k)); m.glow = m.glow.map(v => v * (1 - k)); m.stars = lerp(m.stars, .55, k); return m; };
  // The camera stays with her for a while; the boat glides on without her.
  stage.shot = () => { if (!gone) return wish?.kind === "last" ? { pitch: -.085, fov: 49 } : open ? sight : fires ? { pitch: -.045, fov: 50 } : null; const t = stage.time - gone, back = smooth(10, 14, t); return t > 15 ? null : { dist: lerp(13 + (stage.s - left) + 9 * smooth(0, 3, t), 13, back), high: lerp(3.9 + 4 * smooth(.2, 3.5, t), 3.9, back), pitch: lerp(-.105 - .15 * smooth(.3, 2.6, t) - .07 * smooth(5, 9, t), -.105, back), side: .16, fov: 48 }; };
  let fires = 0;

  // ---- what every loud pull gets you
  const loud = (d, n) => { flowers(26 + 5 * n); cheer = Math.min(1.35, cheer + .75); goal += 24; beat = 1.1; sound("cheer", clamp(.45 + .55 * n / 7)); faded = clamp(faded + lerp(.10, .13, stage.s / END), 0, .97); };
  const spot = () => { const s = stage.s + 40; return { over: () => (Math.random() - .5) * 2 * Math.min(34, city.halfWidth(s) + 8) }; };
  function step(d) {
    const n = d.got; if (d.type === "strong") { loud(d, n); if (play()) play().score += 100; }
    if (d.kind === "wake") { sound("window", 1, n); goal = Math.max(goal, stage.s + 55 + 62 * n); if (n > 1) rocket(140 + 10 * n, spot().over() * .5, 21, n % 2, .2, undefined, .7); }
    else if (d.kind === "show") { rocket(140 + 10 * n, spot().over() * .6, 20 + 1.5 * n, n % 3 === 0 ? 1 : 0, .1, undefined, .9); if (n > 3) rocket(175, spot().over() * .7, 30, 2, .6); }
    else if (d.kind === "fire") { for (let i = 0; i < 1 + n / 2; i++) rocket(135 + 60 * Math.random(), spot().over(), 26 + 14 * Math.random(), Math.floor(Math.random() * 3), i * .35, undefined, 1 + .05 * n); }
    else if (d.kind === "forge") { forge(n); sound("forge", 1); } else if (d.kind === "globe") sound("glass", .9, n);
    else if (d.kind === "dragon") { leap = Math.min(1.4, leap + .8); beat = 1.2; sound("drums", 1, n); cheer = Math.min(.8, cheer + .4); }
    else if (d.kind === "aria") { sound("aria", 1, n); beat = 1.3; pulse = 0; goal += 20; cheer = Math.min(.5, cheer + .2); for (const p of operas(stage.s - 40, stage.s + 260)) { const q = beside(p.s, p.side)(0, -7.4); for (let i = 0; i < 46 + 10 * n; i++) { const g = Math.random() * 6.283, v = 3 + Math.random() * 5; one(sparks, q[0], 3, stage.z(q[1]), stage.time + Math.random() * .7, Math.cos(g) * v, 9 + Math.random() * (5 + 2 * n), Math.sin(g) * v, 2.4 + Math.random(), i % 2 ? [1.7, 1.1, .4] : [1.6, .5, .6], .22, .8, 3); } } }
    else if (d.kind === "quiet") { faded = Math.max(loss(), faded - .17); beat = .5; if (n > 1) release(3, 8, 40); sound("gift", .8, n); }
    else if (d.kind === "glide") { sound("gift", .8, n); release(16); faded = Math.max(loss(), faded - .13); }
    else if (d.kind === "race") { rocket(165, spot().over() * .7, 24, n % 2, .1, undefined, .85); }
    else if (d.kind === "last") { for (const e of [-1, 1]) rocket(130 + 50 * Math.random(), e * (14 + 20 * Math.random()), 20 + 14 * Math.random(), n % 3, .25 * (e + 1), undefined, 1.1); goal += 60; faded = clamp(Math.max(faded, .45 + .5 * n / d.n), 0, .97); if (n === 2) warn(); }
  }
  /** The furnaces answer: fire out of the arches, sparks from every chimney. */
  function forge(n) {
    const i0 = Math.floor(stage.s / CHUNK); let k = 0; for (let i = i0; i < i0 + 4; i++) for (const sd of [-1, 1]) for (const l of lots(i, sd)) if (l.kind === "glass" && l.r(20) < .62 && l.s > stage.s + 4) {
      const f = beside(l.s, sd), p = f(0, l.v - .4), t = stage.time + k * .06; if (k++ === 0) { U.uBlast.value.set(p[0], 4, stage.z(p[1]), 2.4 + .4 * n); U.uBlastCol.value.set(1.6, .6, .18); }
      for (let j = 0; j < 16 + 3 * n; j++) { const w = f(0, l.v - 3 - Math.random() * 5); one(sparks, p[0], 2.6 + Math.random() * 1.4, stage.z(p[1]), t + Math.random() * .4, (w[0] - p[0]) * 1.4, 2 + Math.random() * 5, -(w[1] - p[1]) * 1.4 + (Math.random() - .5) * 5, .9 + Math.random() * .8, [1.8, .75, .2], .16, .9, 5); }
      for (const e of [-1, 1]) { const c = f(e * Math.min(14, l.w - .3) * .33, l.v + 7); for (let j = 0; j < 14 + 4 * n; j++) one(sparks, c[0], 20 + 3 * Math.random(), stage.z(c[1]), t + Math.random() * .9, (Math.random() - .5) * 6, 8 + Math.random() * (7 + 1.5 * n), (Math.random() - .5) * 6, 1.7 + Math.random(), [1.8, .8, .25], .24, .7, 3); }
    }
  }
  function done(d) {
    if (d.type === "strong" || d.kind === "aria" || d.kind === "dragon") confetti(d.type === "strong" ? 260 : 120); cheer = d.type === "soft" || d.type === "rest" ? cheer : 1.4; if (d.type === "strong") { sound("cheer", 1); beat = 1.6; pulse = 0; goal += 60; }
    if (d.kind === "aria" || d.kind === "dragon") sound("cheer", .9);
    if (d.kind === "wake") for (let i = 0; i < 6; i++) rocket(135 + 12 * i, spot().over() * .8, 20 + 2.5 * i, i % 3, .3 + i * .4, undefined, .9);
    else if (d.kind === "show" || d.kind === "race") { for (let i = 0; i < 8; i++) rocket(135 + 12 * i, spot().over() * .8, 20 + 13 * Math.random(), i % 3, .2 + i * .35); if (d.kind === "race") won = stage.time; }
    else if (d.kind === "fire") { for (let i = 0; i < 13; i++) rocket(135 + 70 * Math.random(), spot().over(), 25 + 22 * Math.random(), i % 3, .2 + i * .33, undefined, 1.15); rocket(190, -4, 38, 3, 5.0, undefined, 1.5); }      // the last one is a moon
    else if (d.kind === "globe") lift = .01; else if (d.kind === "glide") release(50, 6, 120); else if (d.kind === "quiet") release(10, 8, 60);
  }

  return {
    tick(dt) {
      const last = RACES.some(q => stage.s > q[0] - 20 && stage.s < q[1] + 160); if (!last) won = -99; fires += ((wish?.kind === "fire" ? 1 : 0) - fires) * Math.min(1, dt); if (fires < .02) fires = 0;
      lamps(dt); she(dt); lists(); flash(dt); far(dt); race(dt); dragon(dt); ferry(); catwalk(); child(dt); glass(dt); hole(dt); night(dt); up2(sparks); up2(petals); if (!gone && stage.s > BREAK - 34) warn(); if (!gone && stage.s > END - 45) snap();
    },
    event(name, d) {
      if (name === "drive") { if (!gone && ((wish?.kind === "last" && wish.got >= wish.n - 1) || stage.s > BREAK)) return snap(); goal = Math.max(goal, stage.s + lerp(27, 62, smooth(0, 110 * UNITS_PER_METRE, stage.s))) + 7; pulse = 0; beat = Math.max(beat, .5); if (gone) stage.sound?.quiet?.(); }
      else if (gone) return;
      else if (name === "graded" && !wish) { const k = play()?.lift ?? 0, calm = (stage.kinds?.back ?? 0) + (stage.kinds?.garden ?? 0); if (k > .7 && stage.s > 300 * UNITS_PER_METRE && calm < .5) { flowers(14); cheer = Math.min(1, cheer + .5); goal += 16; sound("cheer", .35); faded = clamp(faded + .05, 0, .9); } else if (d.clean && calm > .5) faded = Math.max(loss(), faded - .035); }
      else if (name === "beat" && d.do === "hello") { goal += 170; cheer = 1.3; beat = 1.5; pulse = 0; confetti(150); sound("cheer", 1); for (let i = 0; i < 5; i++) rocket(140 + 12 * i, spot().over() * .8, 20 + 3 * i, i % 3, .4 + i * .45); }
      else if (name === "boost") { cheer = 1.4; confetti(160); for (let i = 0; i < 5; i++) rocket(110 + 14 * i, spot().over(), 26 + 12 * Math.random(), i % 3, .2 + i * .4); faded = clamp(faded + .12, 0, .9); }
      else if (name === "challenge") { if (d.kind !== "plan") wish = d; if (d.kind === "last") stage.behind = 140; } else if (name === "challengeStep") step(d); else if (name === "challengeDone") { wish = null; done(d); } else if (name === "challengeOver") { wish = null; }
      else if (name === "mark") { beat = 1.4; pulse = 0; cheer = Math.min(1, cheer + .4); }
      if (name === "rebase") for (const m of [sparks, petals]) m.position.z += d;
    },
    dispose() { U.uHole.value.w = 0; for (const m of mine) stage.remove(m); chain.dispose(); loose.dispose(); stage.landMat = null; U.uMoonCol.value.set(1.35, 1.16, .84); if (gone) stage.quiet = false; },
  };
}
