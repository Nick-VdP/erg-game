// The painted sky of the last world: the sky itself with the gap in it, the river of stars, the paint of everything that
// stands there, and what drifts past close by. All of it lives in the graphics chip.
import { AdditiveBlending, InstancedBufferAttribute, InstancedMesh, Mesh, NormalBlending, PlaneGeometry, BufferAttribute, BufferGeometry, Vector3, Vector4 } from "../../../lib/three.module.min.js";
import { ICO, add, mul, mulberry, norm } from "../maths.js";

const NOISE = `float hs(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); } float ns(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
// uGap: where the gap is and how wide it looks, as an angle. uRim: how bright its edge. uDawn: her light on its way over the sky: how far, and how bright. uBand: across which direction the river of stars runs up the sky
const SKY = `uniform vec4 uGap; uniform vec4 uDawn; uniform vec3 uNeb[3]; uniform vec3 uBand; uniform float uStars,uRim;
float away(vec3 d){ return acos(clamp(dot(d,uGap.xyz),-1.,1.)); }
vec3 dome(vec3 f,float r){ float e=abs(f.y+.015+(r-.5)*.05); vec3 c=mix(uSky[0],uSky[1],smoothstep(.0,.15,e)); c=mix(c,uSky[2],smoothstep(.10,.40,e)); c=mix(c,uSky[3],smoothstep(.34,.95,e)); return c*.42; }`;

/** Triangles of a ball, a little uneven, each a bit of painted sky. */
function facets(detail) {
  let { v, f } = ICO[2]; v = v.slice(); f = f.slice();
  for (let d = 2; d < detail; d++) { const m = new Map(), out = [], mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let i = m.get(k); if (i === undefined) { i = v.length; v.push(norm(add(v[a], v[b]))); m.set(k, i); } return i; }; for (const [a, b, c] of f) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); out.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); } f = out; }
  const r = mulberry(33), k = 1.15 / 2 ** detail, w = v.map(p => norm(add(p, [(r() - .5) * k, (r() - .5) * k, (r() - .5) * k]))), P = new Float32Array(f.length * 9), F = new Float32Array(f.length * 12);
  f.forEach((t, i) => { const m = norm(mul(add(add(w[t[0]], w[t[1]]), w[t[2]]), 1 / 3)), q = r(); t.forEach((j, n) => { P.set(w[j], i * 9 + n * 3); F.set([...m, q], i * 12 + n * 4); }); });
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(P, 3)); g.setAttribute("face", new BufferAttribute(F, 4)); return g;
}

export function makeSky(stage) {
  const { R } = stage, U = R.U, made = [];
  U.uGap ??= { value: new Vector4(0, .1, -1, .02) }; U.uRim ??= { value: 1 }; U.uDawn ??= { value: new Vector4(0, 0, 0, 0) }; U.uBand ??= { value: new Vector3() }; U.uNeb ??= { value: [0, 1, 2].map(() => new Vector3()) }; U.uFlow ??= { value: new Vector4(1, 0, 0, 0) }; U.uAir ??= { value: new Vector4(1, 1, 0, 0) }; U.uWhirl ??= { value: new Vector4(0, 0, 0, 0) }; U.uFull ??= { value: 0 };
  const keep = m => { made.push(m); return m; }, raw = (v, f, o) => keep(R.raw(v, f, o));

  // ---- the sky: every facet one colour, stars and the gap drawn sharp on top
  // what is the same for a whole facet is worked out at its corners, which is far less work than for every pixel
  const skyVS = m => `precision highp float; in vec3 position; in vec4 face; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uCam,uSky[4]; uniform float uPlane; out vec3 vD; flat out vec3 vC; flat out vec3 vQ;` + NOISE + SKY + `
    void main(){ vD=position; vec3 f=face.xyz; float r=face.w; vec3 c=dome(f,r);
      vec3 q=f*vec3(1.,1.35,1.); float n1=ns(q*2.1+vec3(3.,1.,7.))*.62+ns(q*4.7+2.)*.28+ns(q*11.)*.10, n2=ns(q*1.8+vec3(9.,4.,1.))*.66+ns(q*4.1+5.)*.34, n3=ns(q*2.6+vec3(1.,8.,3.))*.6+ns(q*6.3)*.4;
      c+=uNeb[0]*.27*pow(smoothstep(.50,.80,n1+(r-.5)*.07),1.1)+uNeb[1]*.26*pow(smoothstep(.50,.82,n2+(r-.5)*.07),1.1)+uNeb[2]*.27*pow(smoothstep(.56,.84,n3+(r-.5)*.08),1.4);
      // the river of stars, running up the sky ahead and round the gap
      float af=away(f), x=dot(f,uBand)+(n2-.5)*.20, w=.12+.10*smoothstep(.9,.0,af), band=exp(-x*x/(w*w)), lane=smoothstep(.0,.06,abs(x+.03*sin(f.y*14.))+(n1-.5)*.10);
      c+=(mix(uNeb[0],vec3(1.,.86,.62),.45)*.15*band*lane+uNeb[1]*.06*exp(-x*x/(w*w*3.6)))*(.86+.28*r)*(.35+.65*uStars); c*=.93+.14*r;
      vC=c; vQ=vec3(band,af,r); vec3 p=uCam+position*2000.; ${m ? "p.y=2.*uPlane-p.y;" : ""} gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const skyFS = R.COMMON + NOISE + SKY + `in vec3 vD; flat in vec3 vC; flat in vec3 vQ; out vec4 o;
    vec3 starry(vec3 d,float dens){ vec3 c=vec3(0.); for(int k=0;k<2;k++){ vec3 p=d*(k==0?52.:96.), i=floor(p), f=fract(p)-.5; float h=hs(i+float(k)*9.1), cut=mix(.955,.72,dens); if(h>cut){ vec3 off=(vec3(hs(i+1.7),hs(i+4.3),hs(i+8.9))-.5)*.6; float l=length(f-off), b=(h-cut)/(1.-cut); c+=mix(vec3(.72,.86,1.1),vec3(1.15,.88,.62),hs(i+2.2))*smoothstep(k==0?.21:.17,.02,l)*(.55+4.2*b*b*b)*(.72+.28*sin(uTime*(.6+2.*b)+h*900.)); } } return c; }
    void main(){ vec3 d=normalize(vD), c=vC; float band=vQ.x, af=vQ.y, r=vQ.z, a=away(d), hole=smoothstep(uGap.w*.97,uGap.w*1.03,a); c+=starry(d,clamp(.30+.62*band,0.,1.))*uStars;
      // round the gap the stars stand closer
      if(a<uGap.w*3.4){ vec3 gx=normalize(cross(uGap.xyz,vec3(0.,1.,0.))), gy=cross(gx,uGap.xyz); float th=atan(dot(d,gy),dot(d,gx)), t2=a/uGap.w, cells=34., ci=floor(th/6.2831853*cells), cf=fract(th/6.2831853*cells)-.5, h=hs(vec3(ci,2.,5.)); vec2 at=vec2((cf-(h-.5)*.6)*6.2831853/cells*t2,t2-1.06-.20*h*h); float sz=(.045+.060*h*h);
        vec3 rim=mix(vec3(.80,.90,1.15),vec3(1.2,.95,.70),fract(h*7.))*(smoothstep(sz,sz*.25,length(at))*(1.6+2.2*h)*(.75+.25*sin(uTime*(1.+h*2.)+h*40.))); c+=(rim+vec3(.36,.42,.62)*(exp(-max(t2-1.,0.)*2.6)-.0025)*.36)*uRim; }
      c=mix(vec3(.0,.0,.002)+c*.012,c,hole);
      // her light going out over everything
      float k=smoothstep(uDawn.x,uDawn.x-.5,af+(r-.5)*.10)*uDawn.y, edge=exp(-pow((af-uDawn.x)/.085,2.)); c=c*(1.+.9*k)+vec3(.022,.042,.100)*k*(.7+.5*r)*hole+vec3(1.,.92,.74)*edge*uDawn.z*(.5+.8*r);
      o=vec4(c,1.); }`;
  const sky = raw(skyVS(0), skyFS), skyM = raw(skyVS(1), skyFS), ball = new Mesh(facets(5), sky); R.addMirror(sky, skyM);
  ball.frustumCulled = false; ball.renderOrder = 5;      // after everything solid, so that it is only worked out where it is seen; before the animals, which it shines through
  ball.userData.noShadow = true; R.world.add(ball); R.ownSky = true;

  // ---- the paint of whatever stands out there. It comes together facet by facet as you draw near, and gloss 1 is a fall of stars
  const paintVS = (inst, m) => `in vec3 position; in vec3 nrm; in vec4 col,mat; ${inst ? "in mat4 instanceMatrix; in vec4 tint;" : ""} uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND} out vec3 vP; flat out vec3 vN; out vec3 vC; out vec4 vM; out float vA; flat out float vR; ${inst ? "flat out vec4 vT;" : ""}
    void main(){ mat4 M=modelMatrix${inst ? "*instanceMatrix" : ""}; vec3 p=sway((M*vec4(position,1.)).xyz,mat.w); vP=p; vN=normalize(mat3(M)*nrm); vC=col.rgb*col.rgb; vA=col.a; vM=vec4(mat.x*8.,mat.y,mat.z,mat.w); ${inst ? "vT=tint;" : ""} float i=float(gl_VertexID/3)${inst ? "+float(gl_InstanceID)*37." : ""}; vR=fract(sin(i*12.9898)*43758.5453); ${m ? "p.y=2.*uPlane-p.y;" : ""} gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const paintFS = (inst, m) => R.COMMON + SKY + `uniform float uPlane; uniform vec4 uAir; in vec3 vP; flat in vec3 vN; in vec3 vC; in vec4 vM; in float vA; flat in float vR; ${inst ? "flat in vec4 vT;" : ""} out vec4 o;
    void main(){ ${m ? "if(vP.y<uPlane-.02) discard;" : ""} vec3 e=vP-uCam; ${m ? "e.y=vP.y-2.*uPlane+uCam.y;" : ""} float l=length(e); if(l>mix(372.,486.,vR)||l<2.4+vR*1.6) discard; vec3 v=-e/l, n=normalize(vN); if(dot(n,v)<0.) n=-n;
      vec3 C=vC${inst ? "*vT.rgb" : ""}, c=C*light(vP,n,vA); float g=vM.x${inst ? "*vT.a" : ""}, edge=pow(1.-max(dot(n,v),0.),3.); c+=C*g*uAir.y+(uNeb[0]*.55+uNeb[1]*.25)*edge*.42*uAir.y*step(vM.x,2.);
      if(vM.y>.95){ float run=fract(vP.y*.055+uTime*(.30+.12*vR)+vR); c+=C*uAir.w*(1.7*pow(run,6.)+.45*smoothstep(.6,1.,fract(vP.y*.021+uTime*.16))); } else if(vM.y>0.){ vec3 rf=reflect(-v,n); c+=dome(rf,vR)*vM.y*(.2+.9*edge)+uSunCol*vM.y*.5*pow(max(dot(rf,uSun),0.),24.); }
      if(vM.z>.9){ float rim=pow(1.-max(dot(n,v),0.),2.2); c=dome(-v,vR)*(1.02+.40*vR)+C*(.035+.05*n.y+.38*rim)*uAir.y+C*g*.35+c*.03; }      // the animals: the sky seen through them, a little lighter, and their edges in a colour of their own
      c*=1.+uDawn.w*.9; float f=1.-exp(-pow(l*.0018*uHaze,1.2)); c=mix(c,dome(-v,vR),clamp(max(f,smoothstep(230.,470.,l)*.86)*(1.-vM.z*.7),0.,1.)); o=vec4(c,1.); }`;
  const paint = raw(paintVS(0, 0), paintFS(0, 0)), paintI = raw(paintVS(1, 0), paintFS(1, 0)); R.addMirror(paint, raw(paintVS(0, 1), paintFS(0, 1))); R.addMirror(paintI, raw(paintVS(1, 1), paintFS(1, 1))); const paintF = raw(paintVS(0, 0), paintFS(0, 0), { depthWrite: false }); R.addMirror(paintF, raw(paintVS(0, 1), paintFS(0, 1), { depthWrite: false })); R.addDepth(paint, R.mat.depth); R.addDepth(paintI, R.mat.depthI);

  // ---- the river: dark glass with slow stars in it. dat.z tells where it thins out into nothing
  const river = raw(`in vec3 position; in vec3 dat; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform float uTime,uCalm; out vec3 vP; flat out vec3 vQ; out float vD,vDry; flat out float vR; void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vQ=p; p.y+=(sin(p.x*.5+p.z*.3436117+uTime*.8)+sin(-p.x*.31+p.z*.6872234+uTime*1.1)*.7)*.045*uCalm; vP=p; vD=-dat.x; vR=dat.y; vDry=dat.z; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    R.COMMON + NOISE + SKY + `in vec3 vP; flat in vec3 vQ; in float vD,vDry; flat in float vR; out vec4 o; uniform sampler2D tRef; uniform vec2 uRes; uniform vec4 uRing[${R.RINGS}]; uniform vec4 uRingCol[${R.RINGS}]; uniform vec4 uBoat,uWake,uFlow,uWhirl; uniform float uGold,uFull; uniform vec3 uRiver[3];
    float ns2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); i.y=mod(i.y,512.); float a=hs(vec3(i,1.)),b=hs(vec3(i.x+1.,i.y,1.)),c=hs(vec3(i.x,mod(i.y+1.,512.),1.)),d=hs(vec3(i.x+1.,mod(i.y+1.,512.),1.)); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
    void main(){ vec3 v=uCam-vP; float dist=length(v); v/=dist; vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(n.y<0.) n=-n; n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(60.,170.,dist))); float r=vR; vec3 foam=vec3(0.); float bright=0.;
      float left=smoothstep(.0,.9,1.-vDry), ragged=step(r*.97+.02,left); if(ragged<.5||dist>mix(372.,480.,r)) discard;
      for(int i=0;i<${R.RINGS};i++){ vec4 q=uRing[i]; if(q.w<=0.) continue; vec2 d=vP.xz-q.xy; float l=length(d), R=.5+q.z*1.5; if(l>R+1.5) continue; float a=q.w*exp(-q.z*.55), w1=smoothstep(.20+.06*q.z,.0,abs(l-R)), w2=smoothstep(.12,.0,abs(l-R*.55)); foam+=mix(vec3(.75,.90,1.1),uRingCol[i].rgb,uRingCol[i].a)*(w1+.6*w2)*a; bright+=(w1+.6*w2)*a*uRingCol[i].a; }
      vec2 b=vP.xz-uBoat.xy; float along=dot(b,uBoat.zw), across=dot(b,vec2(-uBoat.w,uBoat.z)), back=5.6-along; if(back>0.&&back<38.){ float w=.25+back*.20, s=smoothstep(.34,.0,abs(abs(across)-w))*exp(-back*.075)*uWake.x*uFlow.y; foam+=mix(uRiver[0],uWake.yzw,uGold)*s*(.18+.55*step(.45,fract(r*5.3+uTime*.6))); }
      // slow light that drifts along, and stars that come up and go under
      float z=vQ.z*.0625, cur=ns2(vec2(vQ.x*.16,z*2.+uTime*.10*uFlow.x))*.6+ns2(vec2(vQ.x*.42+7.,z*8.+uTime*.42*uFlow.x))*.4, spark=0.; for(int k=0;k<2;k++){ float g=k==0?.70:1.7; vec2 u=vec2(vP.x*g+float(k)*3.7,vP.z*(k==0?.75:1.75)-uTime*(.22+.2*float(k))*uFlow.x), i=floor(u), f=fract(u)-.5; i.y=mod(i.y,k==0?384.:896.); float h=hs(vec3(i,3.+float(k))); if(h>.80){ vec2 off=(vec2(hs(vec3(i,7.)),hs(vec3(i,11.)))-.5)*.7; float pt=length((f-off)/vec2(1.,1.+dist*.02)); spark+=smoothstep(k==0?.11:.13,.02,pt)*(.4+1.8*pow((h-.8)*5.,3.))*(.6+.4*sin(uTime*(1.+h*3.)+h*300.)); } }
      vec3 a=mix(uRiver[0],uRiver[1],smoothstep(.2,3.4,vD+(r-.5)*1.4)); a=mix(a,uRiver[2],smoothstep(2.4,10.,vD+(r-.5)*2.)); vec3 c=a*(.13+.17*r)+uRiver[1]*pow(smoothstep(.46,.86,cur),1.6)*.42+mix(uRiver[0],vec3(1.,.93,.80),.5)*spark*1.3*smoothstep(95.,30.,dist)*(.4+.6*uStars);
      if(uWhirl.z>0.){ vec2 m=vQ.xz-uWhirl.xy; float R=length(m)+(r-.5)*7., g=atan(m.y,m.x)-R*.024+uWhirl.w, arm=pow(.5+.5*cos(g*3.),2.4)*smoothstep(225.,120.,R)*(1.-.5*smoothstep(30.,6.,R)); vec3 hue=mix(vec3(1.,.66,.26),mix(vec3(.62,.30,.85),vec3(.20,.42,.95),smoothstep(80.,190.,R)),smoothstep(14.,95.,R)); c=c*(1.-.45*uWhirl.z)+hue*(arm*(.18+.60*r)+.8*exp(-R*R/150.)*(.4+.6*r))*uWhirl.z; }
      vec3 q=uLamp.xyz-vP; float d2=dot(q,q); c+=uLampCol.rgb*a*uLamp.w*.30/(1.2+d2*.10)+a*uSunCol*.10;
      float k=clamp(8./dist,.10,1.); vec2 uv=gl_FragCoord.xy/uRes+vec2(n.x*.40,-abs(n.z)*.30-(r-.5)*.020)*k; vec3 rf=textureLod(tRef,clamp(uv,.002,.998),1.7*smoothstep(15.,130.,dist)).rgb; float F=.10+.75*pow(1.-max(dot(normalize(vec3(n.x*1.6,1.,n.z*1.6)),v),0.),3.); c=mix(c,rf*vec3(.92,.97,1.04),F*.80);
      float shore=smoothstep(.9,.0,vD-.35*fract(r*7.3)); c+=uRiver[0]*shore*(.10+.30*fract(r*5.1+uTime*.05)); float ahead=dot(b,uBoat.zw)-uFlow.z; c+=(uRiver[0]*.5+vec3(.5,.45,.32))*uFlow.w*(exp(-ahead*ahead/90.)+.16*smoothstep(4.,-30.,ahead)*step(0.,uFlow.z))*(.5+.8*r); c+=foam*(.55+bright*.7); c*=1.+uDawn.w*.7;
      c=mix(c,dome(-v,r),smoothstep(210.,460.,dist)*.80); float body=mix(mix(.56,.94,uFull),.94,smoothstep(.0,1.,F*1.15))+dot(foam,vec3(.3)); o=vec4(c,clamp(body,0.,1.)*smoothstep(.02,.30,left+.15)); }`, { uniforms: Object.assign({ ...U }, { uRiver: U.uRiver ??= { value: [0, 1, 2].map(() => new Vector3()) } }), transparent: true, depthWrite: false, blending: NormalBlending });

  // ---- what drifts past: flakes of painted dust, close by, wherever you are. uAir: how much of it, how much things glow by themselves, how much only her light shows
  const r = mulberry(91), seeds = n => new InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, r), 4);
  const tri = new BufferGeometry(); tri.setAttribute("position", new BufferAttribute(new Float32Array([0, 1, 0, -.86, -.5, 0, .86, -.5, 0]), 3)); tri.setAttribute("seed", seeds(520));
  const flakes = new InstancedMesh(tri, raw(`in vec3 position; in vec4 seed; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uCam,uNeb[3],uSunCol; uniform vec4 uLamp,uAir,uDawn; uniform float uTime; out vec3 vC;
      void main(){ vec3 box=vec3(74.,30.,128.); vec3 f=fract(seed.xyz+vec3(sin(seed.w*50.)*.3,.12*sin(seed.x*70.),.4+.5*seed.w)*uTime/box-vec3(uCam.x,uCam.y,uCam.z)/box), e3=abs(f-.5); float edge=smoothstep(.5,.40,max(e3.x,max(e3.y,e3.z))); vec3 p=uCam+(f-.5)*box; float d=length(p-uCam), a=uTime*(.4+seed.w)+seed.x*40., b=uTime*.5+seed.y*40.;
      float size=mix(.035,.15,seed.w*seed.w)*(fract(seed.x*31.)>.93?2.1:1.); vec3 q=position; q.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xy; q=vec3(q.x,q.y*cos(b),q.y*sin(b)); p+=q*size;
      vec3 m=uLamp.xyz-p; float near=uLamp.w/(1.5+dot(m,m)*.22); float pickd=fract(seed.y*9.); vec3 own=pickd<.4?uNeb[0]:pickd<.75?mix(uNeb[1],vec3(1.),.3):vec3(1.,.90,.72); vC=(own*(.55+uSunCol*.35)*uAir.x*.75*(1.+uDawn.w)+vec3(1.,.86,.60)*near*.55*uAir.z)*edge*smoothstep(2.5,6.,d)*(.55+.45*abs(cos(b))); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `precision highp float; in vec3 vC; out vec4 o; void main(){ o=vec4(vC,1.); }`, { blending: AdditiveBlending, transparent: true, depthWrite: false }), 520); flakes.frustumCulled = false; R.fx.add(flakes);

  // ---- streaks of light: tails of comets, and everything else that leaves a trace. from, to: its two ends; look: width, waviness, strength, own number
  const MAX = 150, g = new PlaneGeometry(2, 2, 1, 12), slot = n => new InstancedBufferAttribute(new Float32Array(MAX * n), n), from = slot(3), to = slot(3), look = slot(4), tint = slot(3); g.deleteAttribute("normal"); g.deleteAttribute("uv"); g.setAttribute("from", from); g.setAttribute("to", to); g.setAttribute("look", look); g.setAttribute("tint", tint);
  const tails = new InstancedMesh(g, raw(`in vec3 position,from,to,tint; in vec4 look; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uCam; uniform float uTime; out vec2 vU; out vec3 vC; flat out float vS; void main(){ float t=position.y*.5+.5; vec3 p=mix(from,to,t), d=to-from, s=normalize(cross(d,p-uCam)); float w=look.y*t*length(d); p+=s*sin(t*5.-uTime*1.7+look.w*9.)*w*.10+vec3(0.,1.,0.)*sin(t*4.-uTime*1.3+look.w*5.)*w*.07; p+=s*position.x*look.x*mix(.35,1.,sqrt(t)); vU=vec2(position.x,t); vC=tint*look.z; vS=look.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `precision highp float; in vec2 vU; in vec3 vC; flat in float vS; uniform float uTime; out vec4 o; void main(){ float x=1.-abs(vU.x), a=x*x*pow(1.-vU.y,1.5)*smoothstep(0.,.04,vU.y); float cell=floor(vU.y*22.-uTime*5.+vS*7.)+floor(vU.x*3.)*17.; a*=.62+.55*fract(sin(cell*12.98)*43758.5); o=vec4(vC*a,1.); }`, { blending: AdditiveBlending, transparent: true, depthWrite: false }), MAX); tails.frustumCulled = false; tails.count = 0; R.fx.add(tails);
  let count = 0;

  return {
    sky, paint, paintI, paintF, river, raw,
    /** A streak from a to b that fades toward b. */
    streak(ax, ay, az, bx, by, bz, wide, wave, strength, colour, id = 0) { if (count >= MAX) return; from.setXYZ(count, ax, ay, az); to.setXYZ(count, bx, by, bz); look.setXYZW(count, wide, wave, strength, id); tint.setXYZ(count++, colour[0], colour[1], colour[2]); },
    clear() { count = 0; }, done() { tails.count = count; for (const a of [from, to, look, tint]) a.needsUpdate = true; },
    set(m) { m.neb.forEach((c, i) => U.uNeb.value[i].set(...c)); m.river.forEach((c, i) => U.uRiver.value[i].set(...c)); },
    dispose() { for (const m of [ball, flakes, tails]) { m.removeFromParent(); m.geometry.dispose(); } for (const m of made) m.dispose(); },
  };
}
