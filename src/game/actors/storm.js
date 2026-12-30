// The Storm: the paint of the clouds, she who carries you, and everything that flies.
import { AdditiveBlending, Vector3, Vector4 } from "../../../lib/three.module.min.js";
import { clamp, h2, hex, lerp, seed, smooth } from "../maths.js";
import { MARK_EVERY, UNITS_PER_METRE } from "../course.js";
import storm, { END, floorAt, light, look } from "../worlds/storm.js";
import * as T from "../worlds/storm-models.js";

// ---- the paint. Solid things as everywhere; whatever has a height in its cloud (mat.w above 0) is lit like cloud:
// light goes a little way in, the belly has a colour of its own, edges against the sun shine, and lightning shows from within.
const CLOUD = `uniform vec3 uBelly; uniform vec4 uBolt[4]; uniform vec3 uBoltCol; uniform vec4 uMist;
vec3 bolts(vec3 p,vec3 n){ float k=0.; for(int i=0;i<4;i++){ vec3 q=p-uBolt[i].xyz; float d=length(q); k+=uBolt[i].w*exp(-d*d*.0011)*(.55+.45*dot(n,q/(d+.01))); } return uBoltCol*k; }
vec3 cloud(vec3 p,vec3 n,vec3 v,float ao,float h,vec3 C){ float a=dot(n,uSun), s=a>-.4?sunlit(p,n):0.; vec3 up=uSky[2]*.55+uSky[3]*.45, hz=uSky[0]*.6+uSky[1]*.4;
  vec3 L=uSunCol*(max(a,0.)*s*.52*mix(.6,1.,ao)+.09*smoothstep(-.6,.7,a)*(.35+.65*s)*ao);
  L+=(mix(uBelly,up*.62+hz*.22,smoothstep(-.55,.95,n.y+h*.4-.2))*uAmb)*mix(.40,1.,ao)*mix(.66,1.,h);
  float toSun=max(dot(-v,normalize(vec3(uSun.x,uSun.y*.6,uSun.z))),0.), rim=pow(1.-max(dot(n,v),0.),2.2); L+=uSunCol*rim*toSun*toSun*(.10+.55*h)*.62;
  vec3 q=uLamp.xyz-p; float d2=dot(q,q); L+=uLampCol.rgb*uLamp.w*max(dot(n,normalize(q))*.6+.4,0.)*(.7/(1.2+d2*.07)+.05*exp(-d2*.0012));
  q=uLamp2.xyz-p; d2=dot(q,q); L+=uLampCol2.rgb*uLamp2.w*max(dot(n,normalize(q))*.6+.4,0.)/(1.2+d2*uLampCol2.w);
  L+=bolts(p,n)*(.45+.55*h)+vec3(.75,.85,1.1)*uFlash*(.5+.5*n.y); return C*L; }
vec3 air(vec3 c,vec3 p,float keep){ vec3 d=p-uCam; float l=length(d); d/=l; c=haze(c,p,keep); float m=uMist.z*exp(-max(p.y-uMist.x,0.)/uMist.y)*smoothstep(30.,150.,l); c=mix(c,mix(uSky[0],uBelly,.45),m*(1.-keep)); return mix(c,sky(d),smoothstep(400.,486.,l)*(1.-keep)); }`;
const vs = inst => R => `in vec3 position; in vec3 nrm; in vec4 col,mat; ${inst ? "in mat4 instanceMatrix; in vec4 tint;" : ""} uniform mat4 modelMatrix,viewMatrix,projectionMatrix; ${R.BEND}
out vec3 vP; flat out vec3 vN; out vec3 vC; out vec4 vM; out float vA; ${inst ? "flat out vec4 vT;" : ""}
void main(){ mat4 m=modelMatrix${inst ? "*instanceMatrix" : ""}; vec3 p=(m*vec4(position,1.)).xyz; vP=p; vN=normalize(mat3(m)*nrm); vC=col.rgb*col.rgb; vA=col.a; vM=vec4(mat.x*8.,mat.y,mat.z,mat.w); ${inst ? "vT=tint;" : ""} p.y+=bend(p.xz); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const fs = inst => R => R.COMMON + CLOUD + `in vec3 vP; flat in vec3 vN; in vec3 vC; in vec4 vM; in float vA; ${inst ? "flat in vec4 vT;" : ""} out vec4 o;
void main(){ vec3 n=normalize(vN), v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; vec3 C=vC${inst ? "*vT.rgb" : ""}, c;
  if(vM.w>.05) c=cloud(vP,n,v,vA,(vM.w-.1)/.9,C);
  else { c=C*(light(vP,n,vA)+bolts(vP,n)*.6); if(vM.y>0.){ vec3 r=reflect(-v,n); c+=sky(r)*vM.y*(.05+.5*pow(1.-max(dot(n,v),0.),4.)); } }
  c+=C*vM.x${inst ? "*vT.a" : ""}; o=vec4(air(c,vP,vM.z),1.); }`;

export default function (stage) {
  const { R, halos } = stage, U = R.U, a = new Vector3(), b = new Vector3(), k = new Vector3();
  Object.assign(U, { uBelly: { value: new Vector3(.4, .4, .6) }, uBolt: { value: [0, 1, 2, 3].map(() => new Vector4(0, 0, 0, 0)) }, uBoltCol: { value: new Vector3(1.1, .85, 1.3) }, uMist: { value: new Vector4(0, 12, .5, 0) } });
  const paint = R.storm ??= (() => { const p = { solid: R.raw(vs(0)(R), fs(0)(R)), inst: R.raw(vs(1)(R), fs(1)(R)) }, deep = "precision highp float; out vec4 o; void main(){ o=vec4(1.); }"; R.addDepth(p.solid, R.raw("in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }", deep)); return p; })();
  stage.landMat = paint.solid;

  // ---- she is above and ahead, and the boat hangs from her
  const lines = [stage.rope(12, .04, [.72, .56, .36]), stage.rope(12, .04, [.72, .56, .36]), stage.rope(10, .055, [.72, .56, .36])]; let sway = 0;
  stage.moon.ropeOn = false; stage.moon.grow = 1.9;
  stage.moonAt = out => { const t = stage.time; out.copy(stage.pos).addScaledVector(stage.ahead, 6.4).addScaledVector(stage.right, .4 + Math.sin(t * .31) * .6).setY(stage.pos.y + 8.4 + Math.sin(t * .9) * .25); };
  function ropes(dt) {
    const m = stage.moon, g = stage.boat.group, t = stage.time; sway += dt; g.rotation.z += Math.sin(t * .8) * .035; g.rotation.x += Math.sin(t * .63 + 1) * .02; g.updateMatrixWorld();
    k.lerpVectors(stage.pos, m.pos, .42); k.y += .3; const c = m.pulse, light = { glow: [1, .85, .5], strands: m.strands };
    a.set(0, .30, -3.3).applyMatrix4(g.matrixWorld); lines[0].set(a, k, .02, { pulse: c, ...light }); a.set(0, .36, 2.3).applyMatrix4(g.matrixWorld); lines[1].set(a, k, .02, { pulse: c, ...light });
    b.subVectors(k, m.pos).normalize().multiplyScalar(m.size * .96).add(m.pos); lines[2].set(k, b, .02, { pulse: c < 0 ? -1 : c - .5, ...light });
  }
  return {
    tick(dt) { U.uBelly.value.set(...(stage.mood.belly ?? [.4, .4, .6])); U.uMist.value.set(floorAt(stage.s + 60) + 2, 11, .55, 0); ropes(dt); },
    event() {},
    dispose() { lines.forEach(r => r.dispose()); stage.moon.grow = 1; },
  };
}
