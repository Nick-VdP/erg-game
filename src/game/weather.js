// Rain: streaks in the air, and rings where drops meet the water. It lives in the graphics chip and follows the viewer.
import { AdditiveBlending, InstancedBufferAttribute, InstancedMesh, PlaneGeometry } from "../../lib/three.module.min.js";
import { mulberry } from "./maths.js";

export class Rain {
  constructor(stage, drops = 520, rings = 300) {
    const { R } = stage, r = mulberry(77), uRain = this.amount = { value: 0 }, uniforms = { ...R.U, uRain }, ADD = { uniforms, blending: AdditiveBlending, transparent: true, depthWrite: false };
    const layer = (count, vs, fs) => {
      const g = new PlaneGeometry(2, 2); g.deleteAttribute("normal"); g.deleteAttribute("uv"); g.setAttribute("seed", new InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, r), 4));
      const m = new InstancedMesh(g, R.raw(`in vec3 position; in vec4 seed; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uSky[4]; uniform float uRain; ${R.BEND} out vec2 vU; out vec3 vC;
        // places repeat every 128 units along the way, so the world can be moved back unseen
        vec2 around(vec2 s,vec2 box,out float edge){ vec2 f=fract(s-uCam.xz/box); vec2 e=abs(f-.5); edge=smoothstep(.5,.38,max(e.x,e.y)); return uCam.xz+(f-.5)*box; }
        void main(){ vU=position.xy; ${vs} }`, `precision highp float; in vec2 vU; in vec3 vC; out vec4 o; void main(){ ${fs} }`, ADD), count);
      m.frustumCulled = false; R.fx.add(m); return m;
    };
    this.made = [
      layer(drops, `float e, fall=fract(seed.y+uTime*(1.15+.5*seed.w)); vec2 q=around(seed.xz,vec2(56.,64.),e); vec3 p=vec3(q.x+fall*2.6,uCam.y+11.-fall*20.,q.y); p.y+=bend(p.xz); float d=length(p-uCam); vec4 v=viewMatrix*vec4(p,1.); v.x+=position.x*max(.010,d*.0011)-position.y*.10; v.y+=position.y*(.55+.35*seed.w);
        vC=(uSky[0]*.55+uSky[1]*.4+.05)*uRain*step(seed.w,uRain*1.2)*e*smoothstep(2.5,9.,d)*.55; gl_Position=projectionMatrix*v;`, `o=vec4(vC*(1.-vU.x*vU.x)*(1.-vU.y*vU.y),1.);`),
      layer(rings, `float e, t=uTime*(.75+.5*seed.w)+seed.y*9., k=fract(t), i=floor(t); vec2 q=around(fract(seed.xz+vec2(fract(sin(i*12.9+seed.x*78.)*437.5),fract(sin(i*7.1+seed.z*39.)*917.3))),vec2(48.,64.),e); vec3 p=vec3(q.x+position.x*(.08+.62*k),uPlane+.07,q.y+position.y*(.08+.62*k)); p.y+=bend(p.xz);
        vC=(uSky[0]*.6+uSky[1]*.5+.04)*uRain*step(seed.w,uRain*1.2)*e*(1.-k)*(1.-k); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);`, `float l=length(vU); o=vec4(vC*smoothstep(.62,.80,l)*smoothstep(1.,.86,l),1.);`),
    ];
  }
  /** How hard it rains, 0 to 1. */
  tick(amount) { this.amount.value = amount; for (const m of this.made) m.visible = amount > .01; }
  dispose() { for (const m of this.made) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}
