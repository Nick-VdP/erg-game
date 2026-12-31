// The earth from above: a round plate of land with the whole journey on it, small enough to hold. It lies dark below the sky
// from the first metre on, and at the end the tide runs over it, back to where you began.
import { Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from "../../../lib/three.module.min.js";
import { R, add, clamp, h2, hex, lerp, mix3, noise, pick, rr, seed, smooth } from "../maths.js";
import * as M from "../models.js";
const { PAL } = M;

// ---- the way over the plate, from your own jetty (0) to the edge of the ice (1). Everything that lights up knows its place on it.
// It lies there as you see it at the end, all at once: the ice furthest away, right under her, and your own jetty nearest
const POINTS = [[6, 140], [6, 114], [4, 94], [-14, 78], [10, 62], [42, 56], [56, 34], [34, 12], [4, 18], [-26, 34], [-56, 44], [-86, 26], [-90, -4], [-70, -26], [-38, -36], [-4, -36], [30, -32], [60, -34], [86, -52], [72, -80], [38, -98], [-2, -106], [-46, -100], [-82, -80]];
export const AT = { stair: .245, wood: .345, city: .545, sea: .70, ice: .845 }, RADIUS = 128;
const way = (() => {
  const raw = []; for (let i = 1; i < POINTS.length - 2; i++) for (let k = 0; k < 24; k++) { const t = k / 24, [a, b, c, d] = [POINTS[i - 1], POINTS[i], POINTS[i + 1], POINTS[i + 2]], f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); raw.push([f(0), f(1)]); }
  const l = [0]; for (let i = 1; i < raw.length; i++) l.push(l[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1])); return { raw, l, length: l.at(-1) };
})();
/** Place at u (0 to 1) of the way: [x, z, direction]. */
export function wayAt(u, out = [0, 0, 0, 0]) { const { raw, l, length } = way, d = clamp(u) * length; let i = 1; while (i < l.length - 1 && l[i] < d) i++; const t = (d - l[i - 1]) / (l[i] - l[i - 1] || 1), a = raw[i - 1], b = raw[i], q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; out[0] = lerp(a[0], b[0], t); out[1] = lerp(a[1], b[1], t); out[2] = (b[0] - a[0]) / q; out[3] = (b[1] - a[1]) / q; return out; }
function nearest(x, z) { let best = 1e9, at = 0; for (let i = 0; i < way.raw.length; i += 3) { const p = way.raw[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < best) { best = d; at = i; } } return [way.l[at] / way.length, Math.sqrt(best)]; }
/** Height of the water along the way: the river high up, then down the stairs. */
export const waterOn = u => { if (u < AT.stair) return 11; if (u > AT.wood) return 0; const k = (u - AT.stair) / (AT.wood - AT.stair) * 6, i = Math.floor(k); return 11 * (1 - (i + smooth(.78, 1, k - i)) / 6); };
const kind = u => (u < AT.stair ? 0 : u < AT.wood ? 1 : u < AT.city ? 2 : u < AT.sea ? 3 : u < AT.ice ? 4 : 5);
const wide = u => [2.8, 6.4, 11, 5.4, 30, 34][kind(u)];
function ground(x, z) {
  const [u, d] = nearest(x, z), k = kind(u), w = waterOn(u), e = d - wide(u), n = noise(x * .09 + 5, z * .09), m = noise(x * .035 + 2, z * .035 + 9); let y;
  if (k === 0) y = w - 1 + 1.8 * smooth(-.6, .8, e) + smooth(1, 22, e) * (n * 3 + m * 9); else if (k === 1) y = w - 1 + 2.0 * smooth(-.6, .6, e) + smooth(0, 9, e) * (5 + 6 * m) * (1 - u + AT.stair); else if (k === 2) y = -.9 + 1.4 * smooth(-1, 4, e) + smooth(4, 22, e) * m * 4; else if (k === 3) y = -.9 + 1.5 * smooth(-.3, .5, e) + n * .3; else y = -2.4 + 3.4 * smooth(-2, 6, e) + smooth(4, 24, e) * m * 6;
  return [y, u, e, k];
}

/** The land round your own jetty. The glide ends low over it, so it is made as finely there as the river itself. */
const FINE = .075, NEAR = { x0: -34, x1: 44, z0: 72, z1: 121 }, within = (x, z, by = 0) => x > NEAR.x0 + by && x < NEAR.x1 - by && z > NEAR.z0 + by && z < NEAR.z1 - by;

export function makeEarth(stage, sky) {
  const { R: G } = stage, U = G.U; U.uTide ??= { value: 2 }; U.uEarth ??= { value: 1 };
  // the paint: dark until the tide has come by. mat.w: place on the way; gloss 1: water; glow: lights that go on one by one
  const vs = inst => `in vec3 position; in vec3 nrm; in vec4 col,mat; ${inst ? "in mat4 instanceMatrix; in vec4 tint;" : ""} uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vP,vL; flat out vec3 vN; out vec3 vC; out vec4 vM; flat out float vR; void main(){ mat4 M=modelMatrix${inst ? "*instanceMatrix" : ""}; vL=position; vec3 p=(M*vec4(position,1.)).xyz; vP=p; vN=normalize(mat3(M)*nrm); vC=col.rgb*col.rgb*col.a; vM=vec4(mat.x*8.,mat.y,mat.z,${inst ? "tint.x" : "mat.w"}); vR=fract(sin(float(gl_VertexID/3)*12.9898)*43758.5453); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const fs = `precision highp float; in vec3 vP,vL; flat in vec3 vN; in vec3 vC; in vec4 vM; flat in float vR; out vec4 o; uniform float uTide,uTime,uEarth; uniform vec4 uGap; uniform vec3 uCam;
    void main(){ vec3 n=normalize(vN), v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; float u=vM.w, lit=smoothstep(uTide-.006,uTide+.022,u+(vR-.5)*.018), here=exp(-pow((u-uTide-.004)/.011,2.)), up=.5+.5*n.y;
      vec3 night=vC*mix(vec3(.05,.07,.18),vec3(.13,.17,.34),up)*uEarth, day=vC*(vec3(.10,.15,.33)*(.45+.55*up)+vec3(.46,.56,.80)*pow(max(dot(n,normalize(vec3(uGap.x*.4+.30,.80,uGap.z*.6))),0.),1.5)*.95); day=mix(vec3(dot(day,vec3(.3,.5,.2)))*vec3(.72,.92,1.25),day,.70)*1.5; vec3 c=mix(night,day,lit);
      if(vM.y>.95){ float w=sin(vL.x*1.9+uTime*1.3+vR*4.)*sin(vL.z*1.7-uTime*1.1+vR*3.); float fine=step(.2,vM.z)*step(vM.z,.4); vec3 r=reflect(-v,normalize(vec3((w*.14+(vR-.5)*.24)*(1.-.25*fine),1.,(fract(vR*7.3)-.5)*.34))); float m=pow(max(dot(r,uGap.xyz),0.),mix(44.,190.,fine)), run=step(.55,fract(vR*7.+uTime*(.6+vR))); vec3 wet=vC*(.60+.40*vR)+vec3(.12,.20,.34)*pow(1.-max(v.y,0.),2.)+vec3(1.,.96,.86)*(m*(.7+1.1*fract(vR*5.7))+here*2.6+(vM.z>.5?.9+.9*run:0.)); c=mix(vec3(.004,.006,.016)*uEarth+vC*vec3(.05,.07,.13)*uEarth*step(.5,vM.z),wet,lit); }
      else c+=vec3(.80,.90,1.1)*here*.42*(.4+up);
      float on=smoothstep(0.,.012,u-uTide-.004-.030*fract(vR*5.3)); c+=vC*vM.x*on*(vM.z>.7?1.:.80+.20*sin(uTime*(1.+vR*3.)+vR*40.)); o=vec4(c,1.); }`;
  const paint = sky.raw(vs(0), fs), paintI = sky.raw(vs(1), fs), group = new Group(), own = []; G.world.add(group); group.matrixAutoUpdate = true;
  const add3 = (build, jit = .06) => { const m = new Mesh(stage.geo(build, jit), paint); m.frustumCulled = false; m.userData.noShadow = m.userData.noMirror = true; group.add(m); own.push(m); return m; };
  const at = (B, u) => { B.sway = clamp(u, .004, 1); }, c = [0, 0, 0, 0], beside = (u, off) => { wayAt(u, c); return [c[0] - c[3] * off, c[1] + c[2] * off]; };

  // ---- the land
  seed(41);
  add3(B => {
    const S = 4.1, n = Math.ceil(RADIUS / S), V = new Map(), get = (i, j) => { const k = i * 1000 + j; let v = V.get(k); if (!v) { let x = (i + (h2(i, j) - .5) * .7) * S, z = (j + (h2(j, i + 7) - .5) * .7) * S; const d = Math.hypot(x, z), rim = RADIUS * (1 - .05 * noise(Math.atan2(z, x) * 4 + 9, 3)); if (d > rim) { x *= rim / d; z *= rim / d; } const g = ground(x, z); V.set(k, v = { p: [x, g[0], z], u: g[1], e: g[2], k: g[3], d }); } return v; };
    const LAND = [["#6fa05a", "#5a9a5c", "#c49a52", "#4a8a58"], ["#e6bd80", "#dcaa68", "#e8c48c", "#c9a060"], ["#1f6f62", "#1b5e58", "#3f8468", "#2a7a66"], ["#8a5a7c", "#7a5078", "#6f5a86", "#9a6a7a"], ["#caa878", "#b89a74", "#8a7a88", "#a08a70"], ["#e8f2fa", "#d4e4f2", "#f4f8fc", "#c4d8ea"]].map(a => a.map(hex)), rock = [hex("#8d8092"), hex("#a08f93"), hex("#75697e")];
    const face = (a, b, d) => { if (Math.min(a.d, b.d, d.d) > RADIUS * 1.02 || [a, b, d].every(q => within(q.p[0], q.p[2], 4.4))) return; const k = a.k, y = Math.max(a.p[1], b.p[1], d.p[1]) - Math.min(a.p[1], b.p[1], d.p[1]), e = (a.e + b.e + d.e) / 3; let col = LAND[k][R() < .14 ? 3 : noise(a.p[0] * .07 + 3, a.p[2] * .07 + k * 9) < .5 ? 0 : 1]; if (e < 0) col = k === 5 ? hex("#3f6f94") : k === 4 ? hex("#28506c") : hex("#c8a878"); else if (y > 4.4) col = pick(rock); at(B, Math.max(a.u, b.u, d.u) - .002); B.tri(a.p, b.p, d.p, col); };
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { const a = get(i, j), b = get(i + 1, j), d = get(i + 1, j + 1), e = get(i, j + 1); if ((i + j) % 2) { face(a, d, b); face(a, e, d); } else { face(a, e, b); face(b, e, d); } }
    // what it is broken from: rock below the rim
    for (let i = 0; i < 72; i++) { const f = (k, r, y) => { const a = k / 72 * 6.283, q = RADIUS * (1 - .05 * noise(a * 4 + 9, 3)) * r; return [Math.cos(a) * q, y - 5 * h2(k % 72, r * 9), Math.sin(a) * q]; }, [u] = nearest(...[0, 2].map(q => f(i, 1, 0)[q])); at(B, u); B.quad(f(i, 1.0, 2), f(i + 1, 1.0, 2), f(i + 1, .90, -14), f(i, .90, -14), pick(rock)); B.quad(f(i, .90, -14), f(i + 1, .90, -14), f(i + 1, .5, -34), f(i, .5, -34), rock[2]); }
  });
  // ---- the water
  add3(B => {
    const N = 260, deep = hex("#1f5f86"), pale = hex("#3f94a8"); for (let i = 0; i < N; i++) { const u = i / N * (AT.wood + .02), v = (i + 1) / N * (AT.wood + .02); if (v < FINE) continue; const w = wide(Math.min(u, AT.wood - .01)) * .92, y0 = waterOn(u) - .35, y1 = waterOn(v) - .35, L = beside(u, -w), m = beside(u, 0), r = beside(u, w), l2 = beside(v, -w), m2 = beside(v, 0), r2 = beside(v, w), falls = y0 - y1 > .5, col = falls ? hex("#dff4fa") : mix3(deep, pale, R()); at(B, u); const f = [0, 1, falls ? 1 : 0]; B.quad([L[0], y0, L[1]], [m[0], y0, m[1]], [m2[0], y1, m2[1]], [l2[0], y1, l2[1]], col, f); B.quad([m[0], y0, m[1]], [r[0], y0, r[1]], [r2[0], y1, r2[1]], [m2[0], y1, m2[1]], col, f); }
    const S = 4.6, n = Math.ceil(RADIUS / S); for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { const p = (a, b) => [(a + (h2(a, b + 3) - .5) * .7) * S, -.32, (b + (h2(b, a + 5) - .5) * .7) * S], q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]; for (const t of [[0, 1, 2], [0, 2, 3]]) { const x = (q[t[0]][0] + q[t[1]][0] + q[t[2]][0]) / 3, z = (q[t[0]][2] + q[t[1]][2] + q[t[2]][2]) / 3; if (Math.hypot(x, z) > RADIUS * .95) continue; const [u, d] = nearest(x, z); if (u < AT.wood || d > wide(u) + 6) continue; at(B, u); B.tri(q[t[0]], q[t[1]], q[t[2]], u > AT.sea ? mix3(hex("#123f6c"), deep, R()) : mix3(deep, pale, R()), [0, 1, 0]); } }
  });
  // ---- your own bank, from close by: a shore of sand, long grass, flowers, the same trees as at home, and a river of small waves
  add3(B => {
    const fix = (u, build) => { const from = B.M.length; build(); for (let i = from; i < B.M.length; i += 4) { B.M[i] = Math.min(B.M[i], 40); B.M[i + 1] = Math.min(B.M[i + 1], 40); B.M[i + 3] = Math.max(1, clamp(u) * 255); } };      // models know wind and gloss; here that number says when the tide comes by
    seed(61); const S = 1.12, i0 = Math.ceil(NEAR.x0 / S), i1 = Math.floor(NEAR.x1 / S), j0 = Math.ceil(NEAR.z0 / S), j1 = Math.floor(NEAR.z1 / S), V = new Map();
    /** The same land, with a flatter shore and small humps. */
    const lie = (x, z) => { const g = ground(x, z), e = g[2]; if (!g[3]) g[0] += 1.8 * (smooth(-1.4, 2.4, e) - smooth(-.6, .8, e)) + .10 + .34 * noise(x * .32, z * .32) * smooth(1, 4, e); return g; };
    const get = (i, j) => { const k = i * 1000 + j; let v = V.get(k); if (!v) { const x = (i + (h2(i, j + 60) - .5) * .7) * S, z = (j + (h2(j, i + 67) - .5) * .7) * S, g = lie(x, z), rim = Math.min(x - NEAR.x0, NEAR.x1 - x, z - NEAR.z0, NEAR.z1 - z); V.set(k, v = { p: [x, g[0] - 1.3 * smooth(4.2, .6, rim), z], u: g[1], e: g[2] }); } return v; };
    const GREEN = ["#6f9c4e", "#83ad55", "#5d8a4c", "#98b85e", "#4f7f4c"].map(hex), SAND = ["#f0cf8e", "#e0b878"].map(hex);
    const face = (a, b, d) => { const e = (a.e + b.e + d.e) / 3, m = [(a.p[0] + b.p[0] + d.p[0]) / 3, (a.p[2] + b.p[2] + d.p[2]) / 3], n = noise(m[0] * .13 + 7, m[1] * .13), col = e < .85 ? pick(SAND) : mix3(GREEN[n < .42 ? 2 : n < .60 ? 0 : 1], pick(GREEN), .34); at(B, Math.max(a.u, b.u, d.u)); B.tri(a.p, b.p, d.p, col); };
    for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) { const a = get(i, j), b = get(i + 1, j), d = get(i + 1, j + 1), e = get(i, j + 1); if ((i + j) % 2) { face(a, d, b); face(a, e, d); } else { face(a, e, b); face(b, e, d); } }
    // the river, on past where it began, so that it runs under you
    const len = way.length, L = Math.round(FINE * len / .55), deep = ["#174d74", "#1f5f86", "#134262"].map(hex), row = i => { const d = i * .55, u = Math.max(0, d) / len; beside(u, 0); const w = wide(u) * .94; return Array.from({ length: 8 }, (_, k) => { const o = (k / 7 * 2 - 1) * w + (k && k < 7 ? (h2(i, k) - .5) * .5 : 0), back = d < 0 ? -d : 0; return [c[0] - c[3] * o - c[2] * back + (h2(k, i) - .5) * .2, waterOn(u) - .34, c[1] + c[2] * o - c[3] * back + (h2(k + 9, i) - .5) * .3]; }); };
    let last = row(-14); for (let i = -13; i <= L; i++) { const next = row(i), f = [0, 1, .3]; at(B, Math.max(1, i) * .55 / len); for (let k = 0; k < 7; k++) { if ((i + k) % 2) { B.tri(last[k], last[k + 1], next[k + 1], pick(deep), f); B.tri(last[k], next[k + 1], next[k], pick(deep), f); } else { B.tri(last[k], last[k + 1], next[k], pick(deep), f); B.tri(last[k + 1], next[k + 1], next[k], pick(deep), f); } } last = next; }
    // what grows there. Nothing between you, the house and the light on the jetty
    const hx = beside(.018, -3.4), clear = (x, z) => Math.hypot(x - hx[0], z - hx[1]) < 4.6 || (z > hx[1] && Math.abs(x - lerp(hx[0], 7, (z - hx[1]) / (121 - hx[1]))) < 3.4) || Math.hypot(x - 7, z - 121) < 12.5;
    const spots = []; for (let i = 0; i < 1500 && spots.length < 104; i++) { const x = rr(NEAR.x0 + 3, NEAR.x1 - 3), z = rr(NEAR.z0 + 3, NEAR.z1 - 3), g = lie(x, z); if (g[2] < 1.5 || g[3] || clear(x, z) || spots.some(q => Math.hypot(q[0] - x, q[2] - z) < 1.9) || (g[2] > 9 && R() < .35)) continue; spots.push([x, g[0], z, g[1], g[2]]); }
    for (const [x, y, z, u, e] of spots) fix(u, () => { const p = [x, y - .05, z], far = z < 86, k = noise(x * .06 + 3, z * .06 + 1), q = R(); if (k > .62 || (e > 12 && q < .45)) M.pine(B, p, rr(2.9, 5.0), far ? { tiers: 4 } : {}); else M.round(B, p, rr(2.2, 3.4), { pal: q < .66 ? PAL.blossom : q < .84 ? PAL.leaf : PAL.gold, det: far ? 0 : 1, mid: true }); });
    for (let i = 0; i < 190; i++) { const x = rr(-16, 28), z = rr(80, 117), g = lie(x, z); if (g[3] || g[2] < .1 || g[2] > 7) continue; const p = [x, g[0], z]; fix(g[1], () => { if (g[2] < .9) { if (R() < .6) M.cattail(B, p, rr(.8, 1.25)); else M.rock(B, [x, g[0], z], rr(.16, .42), { moss: true }); } else if (R() < .16) M.bush(B, p, rr(.35, .7), R() < .35 ? PAL.blossom : PAL.leaf); else M.grass(B, p, rr(.45, .8), 4); }); }
    for (let i = 0; i < 520; i++) { const x = rr(-20, 32), z = rr(82, 118), g = lie(x, z); if (g[3] || g[2] < .8 || noise(x * .22 + 11, z * .22) < .50) continue; const y = g[0] + .30, a = R() * 6, r = rr(.07, .13), col = pick([hex("#fff4ee"), hex("#ffd0d6"), hex("#ffd45e"), hex("#cdb4ff")]); at(B, g[1]); for (let k = 0; k < 2; k++) B.tri([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(a + 2.2 + k) * r, y + .02, z + Math.sin(a + 2.2 + k) * r], [x + Math.cos(a + 4.2) * r, y + .10, z + Math.sin(a + 4.2) * r], col); }
    for (let i = 0; i < 46; i++) { const x = rr(-12, 24), z = rr(84, 114), g = lie(x, z); if (g[3] || g[2] < 0) continue; at(B, g[1]); B.ico([x, g[0] + rr(.8, 2.1), z], .035, 0, 0, hex("#ffe08a"), [6, 0, .3]); }      // fireflies
    for (const [u, off] of [[.006, 1.7], [.012, -1.8], [.030, 1.9], [.036, 1.5], [.044, -1.7]]) { const [x, z] = beside(u, off); fix(u, () => M.lily(B, [x, waterOn(u) - .30, z], rr(.26, .42), true)); }
  }, .05);
  // ---- what stands on it
  const warm = [4.2, 0, .8], lampCol = hex("#ffcf78");
  add3(B => {
    const cone = (p, h, r, col) => { for (let k = 0; k < 5; k++) { const a = k * 1.2566, b = a + 1.2566; B.tri(add(p, [Math.cos(a) * r, 0, Math.sin(a) * r]), add(p, [Math.cos(b) * r, 0, Math.sin(b) * r]), add(p, [0, h, 0]), col); } }, blob = (p, r, col) => B.ico(p, [r, r * .8, r], 0, .12, col), house = (p, w, h, d, turn, wall, roof) => { B.box(add(p, [0, h / 2, 0]), [w, h, d], wall, turn); const cs = Math.cos(turn), sn = Math.sin(turn), q = (x, y, z) => [p[0] + x * cs + z * sn, p[1] + y, p[2] - x * sn + z * cs]; B.quad(q(-w * .56, h, d * .56), q(w * .56, h, d * .56), q(w * .56, h + d * .55, 0), q(-w * .56, h + d * .55, 0), roof); B.quad(q(-w * .56, h, -d * .56), q(w * .56, h, -d * .56), q(w * .56, h + d * .55, 0), q(-w * .56, h + d * .55, 0), roof); for (let k = 0; k < 2 + h; k++) { const s = k % 2 ? 1 : -1; B.box(q(rr(-.3, .3) * w, h * rr(.2, .85), s * d * .5), [.80, 1.05, .16], lampCol, turn, warm); }
      for (let k = 0; k < h - 1; k++) { const s = k % 2 ? 1 : -1; B.box(q(s * w * .5, h * rr(.2, .85), rr(-.3, .3) * d), [.16, 1.05, .80], lampCol, turn, warm); } };
    seed(43);
    for (let i = 0; i < 380; i++) {      // trees, by the kind of land. Everything is far too large for the land it stands on, as on an old map, or nobody would know it from up here
      const u = rr(.0, AT.city - .01), k = kind(u), side = R() < .5 ? -1 : 1, off = side * (k === 2 ? rr(4, 26) : wide(u) + rr(1.4, 20)), [x, z] = beside(u, off); if (Math.hypot(x, z) > RADIUS * .93) continue; const g = ground(x, z); if (g[3] !== k || k !== 2 && g[2] < 1 || within(x, z, 2)) continue; const p = [x, Math.max(g[0], k === 2 ? -.4 : -9) - .1, z]; at(B, g[1]);
      if (k === 0) { const zone = Math.floor(u / AT.stair * 5); if (zone === 3 || zone === 0 && R() < .5) cone(p, rr(2.6, 4.4), rr(.9, 1.4), pick(PAL.pine)); else { B.tube([p, add(p, [0, 1.2, 0])], .16, 3, PAL.trunk, [0, 0]); blob(add(p, [0, 2.0, 0]), rr(1.0, 1.7), pick(zone === 1 ? PAL.blossom : zone === 4 ? PAL.gold : PAL.leaf)); } } else if (k === 1) cone(p, rr(3, 5), 1.0, pick(PAL.leaf)); else { const h = rr(7, 14); B.tube([p, add(p, [0, h, 0])], [h * .09, h * .05], 4, hex("#4a3a52"), [0, 0]); blob(add(p, [0, h, 0]), h * .40, pick([hex("#2f8f74"), hex("#3fa07c"), hex("#2a7a74")])); for (let e = 0; e < 3; e++) B.ico(add(p, [rr(-1, 1) * h * .42, h * rr(.35, .8), h * rr(.2, .46)]), rr(.38, .62), 0, 0, pick([hex("#8ff0d8"), hex("#ffd08a"), hex("#f0a0e0")]), [4.2, 0, .8]); }
    }
    for (let i = 0; i < 150; i++) {      // the city
      const u = rr(AT.city + .006, AT.sea - .010), side = i % 2 ? 1 : -1, off = side * (7.6 + 22 * R() ** 1.3), [x, z] = beside(u, off), g = ground(x, z); if (g[3] !== 3 || g[2] < .6) continue; at(B, g[1]); house([x, .4, z], rr(2.8, 4.2), rr(3.6, 11), rr(2.6, 3.8), Math.atan2(c[2], c[3]) + (R() < .5 ? 0 : 1.57), pick([hex("#d98a5c"), hex("#b7597a"), hex("#5b6fae"), hex("#d9b070")]), pick([hex("#6b2f4a"), hex("#33406e"), hex("#8a3a34")]));
    }
    { const u = (AT.city + AT.sea) / 2, [x, z] = beside(u, -10); at(B, u); B.tube([[x, 0, z], [x, 15, z], [x, 21, z]], [2.9, 2.1, 1.8], 6, hex("#c88a6c"), [0, 0]); cone([x, 21, z], 8, 2.8, hex("#7a3050")); B.ico([x, 29.6, z], 1.2, 1, 0, lampCol, [6, 0, .9]); for (let k = 0; k < 8; k++) B.box([x, 3 + k * 2.1, z + 2.3], [.8, 1.1, .3], lampCol, 0, warm); }
    for (let i = 0; i < 26; i++) { const u = lerp(AT.city + .01, AT.sea - .01, i / 25), p = beside(u, -5.4), q = beside(u, 5.4); at(B, u); for (let k = 0; k < 5; k++) { const t = (k + .5) / 5; B.ico([lerp(p[0], q[0], t), 2.6 - 4 * t * (1 - t), lerp(p[1], q[1], t)], .40, 0, 0, pick([lampCol, hex("#ff8a6a"), hex("#ffb0c0")]), [4, 0, .8]); } }      // strings of lanterns over the canal
    for (let i = 0; i < 6; i++) { const u = lerp(AT.stair, AT.wood, (i + .5) / 6); for (const s of [-1, 1]) { const [x, z] = beside(u, s * 8.6), y = ground(x, z)[0]; at(B, u); B.box([x, y + 1.6, z], [2.2, 4.4, 2.2], pick(PAL.rock), 0); B.ico([x, y + 4.6, z], .60, 0, 0, lampCol, [4, 0, .9]); } }
    for (const [u, off] of [[.055, 9], [.105, -8.5], [.150, 9], [.205, -9]]) { const [x, z] = beside(u, off); at(B, u); house([x, ground(x, z)[0] - .2, z], 2.6, 1.7, 1.9, rr(0, 3), PAL.cream, pick(PAL.roof)); }
    { const [x, z] = beside(.225, 0), q = [c[2], c[3]]; at(B, .225); for (let k = -5; k <= 5; k++) B.box([x - q[1] * k * .9, 11, z + q[0] * k * .9], [.95, 1.6, 1.1], pick(PAL.rock), Math.atan2(-q[0], -q[1]) + 1.57); }      // the great weir
  });
  // ---- the towers you lit, one for every thousand metres, and your own jetty with its lamp
  const towers = Array.from({ length: 15 }, (_, i) => { const u = .024 + (i + 1) / 15 * (AT.stair - .045), side = i % 2 ? 1 : -1, [x, z] = beside(u, side * 5.6); return { u, x, z, y: ground(x, z)[0] - .3, on: 0, lamp: 0 }; });
  add3(B => { seed(47); for (const [i, t] of towers.entries()) { at(B, t.u); const p = [t.x, t.y, t.z], up = y => add(p, [0, y, 0]); B.tube([up(-1), up(3.6)], [.75, .5], 6, PAL.cream, [0, 1]); B.tube([up(3.6), up(4.0)], .78, 6, hex("#d8c2a6"), [1, 1]); B.tube([up(4.0), up(5.0)], .46, 6, lampCol, [0, 0], [6.5, 0, .9]); B.tube([up(5.0), up(6.4)], [.78, .02], 6, [PAL.roof[0], hex("#3f7f93"), hex("#d99a2e"), hex("#7b5aa0")][i % 4], [1, 0]); } });
  const HOMES = beside(.018, -3.4), home = { x: HOMES[0], z: HOMES[1], y: 11.4, turn: Math.atan2(c[2], c[3]) }, k = .42;
  add3(B => { const cs = Math.cos(home.turn), sn = Math.sin(home.turn); B.tf = p => [home.x + (p[0] * cs + p[2] * sn) * k, home.y + p[1] * k, home.z + (-p[0] * sn + p[2] * cs) * k]; at(B, .006); seed(5); M.cabin(B, [7.2, .2, 1], -Math.PI / 2); at(B, .006); M.jetty(B, -4.2, 0, -1, 8); at(B, .006); B.tube([[-3.6, .5, 1.1], [-3.6, 3.2, 1.1]], .09, 5, PAL.dark, [0, 1]); B.ico([-3.6, 3.5, 1.1], .42, 1, 0, lampCol, [7, 0, .95]); B.tf = null; }, .04);
  // ---- the ice, whole until she shines on it, and the boats that were caught in it
  seed(51); const plates = [], inst = (build, n) => { const m = G.instances(stage.geo(build, .04), n); m.material = paintI; m.userData.noShadow = m.userData.noMirror = true; group.add(m); own.push(m); return m; };
  const floe = inst(B => { const n = 7, r = Array.from({ length: n }, (_, i) => rr(.82, 1.1)), f = (i, y) => [Math.cos(i / n * 6.283) * r[i % n], y, Math.sin(i / n * 6.283) * r[i % n]]; for (let i = 0; i < n; i++) { B.tri([0, .10, 0], f(i, .08), f(i + 1, .08), mix3(hex("#eaf4fc"), hex("#c4dcee"), R())); B.quad(f(i, .08), f(i + 1, .08), f(i + 1, -.1), f(i, -.1), hex("#8fc0dc")); } }, 70), hulls = inst(B => { const q = (x, y, z) => [x, y, z]; for (const s of [-1, 1]) { B.quad(q(0, .5, -1.5), q(s * .5, .42, 0), q(0, -.1, 0), q(0, 0, -1.2), hex("#c0603c")); B.quad(q(s * .5, .42, 0), q(0, .5, 1.4), q(0, 0, 1.1), q(0, -.1, 0), hex("#a84f34")); } B.tri(q(0, .4, -.2), q(0, 2.6, -.2), q(0, .5, 1.1), hex("#fff0dc")); B.ico(q(0, .9, -1.1), .16, 0, 0, lampCol, [6, 0, .9]); }, 12);
  for (let i = 0; i < 70; i++) { const u = lerp(AT.ice + .004, .995, h2(i, 1)), [x, z] = beside(u, (h2(i, 2) - .5) * 52), d = Math.hypot(x, z); if (d > RADIUS * .93) { plates.push(null); continue; } plates.push({ u, x, z, r: lerp(3.2, 6.6, h2(i, 3)), turn: h2(i, 4) * 6, a: Math.atan2(z - c[1], x - c[0]) + (h2(i, 5) - .5), t: 0 }); }
  const caught = Array.from({ length: 12 }, (_, i) => { const u = lerp(AT.ice + .012, .985, (i + .5) / 12), [x, z] = beside(u, (i % 2 ? 1 : -1) * (3 + 12 * h2(i, 9))); return { u, x, z, dx: -c[2], dz: -c[3], lean: (h2(i, 6) - .5) * 1.1, turn: h2(i, 7) * 6, go: Math.atan2(-c[2], -c[3]) + (h2(i, 8) - .5) * .5, t: 0 }; });
  const m4 = new Matrix4(), q4 = new Quaternion(), e4 = new Quaternion(), p3 = new Vector3(), k3 = new Vector3(), UP = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), w3 = new Vector3();
  /** The one who sang down there comes up to breathe. */
  const whale = add3(B => { at(B, .79); B.loft([[-3, .1, .2], [-2, .7, .6], [0, 1, 1], [2, .7, .8], [3, .2, .3]].map(([z, w, h]) => Array.from({ length: 7 }, (_, i) => [Math.cos(i / 7 * 6.283) * w, Math.sin(i / 7 * 6.283) * h, -z])), hex("#4a76a8"), [1, 1]); for (const s of [-1, 1]) B.tri([0, 0, 3], [s * 1.7, .5, 4], [0, .1, 3.7], hex("#3a5f90")); }); const [wx, wz] = beside(.790, 6); whale.userData.x = wx; whale.userData.z = wz;

  // the glow over the roofs, over the wood, over the falls
  const glows = [...Array.from({ length: 12 }, (_, i) => [lerp(AT.city + .01, AT.sea - .015, i / 11), (i % 2 ? 1 : -1) * (5 + 10 * h2(i, 61)), 7, 19, [1, .68, .32]]), ...Array.from({ length: 9 }, (_, i) => [lerp(AT.wood + .01, AT.city - .01, i / 8), (i % 2 ? 1 : -1) * 9, 7, 17, [.30, .95, .74]]), ...Array.from({ length: 6 }, (_, i) => [lerp(AT.stair + .01, AT.wood - .01, i / 5), 0, 6, 11, [.70, .92, 1.1]])].map(([u, off, up, r, col]) => { const [x, z] = beside(u, off); return { u, x, z, y: waterOn(u) + up - 2, r, c: col, on: 0 }; });

  let tide = 2;
  return {
    group, towers, home, way: wayAt,
    /** A place on the plate, in the world. */
    world(x, y, z, out) { return out.set(x, y, z).applyMatrix4(group.matrixWorld); },
    get tide() { return tide; }, set tide(v) { tide = v; },
    tick(dt) {
      U.uTide.value = tide; const t = stage.time;
      if (!group.visible) return;
      plates.forEach((p, i) => { if (!p) { floe.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; } if (p.u > tide) p.t += dt; const o = 9 * (1 - Math.exp(-p.t * .32)), s = p.r * (1 - .35 * (1 - Math.exp(-p.t * .3))); m4.compose(p3.set(p.x + Math.cos(p.a) * o, -.16 + Math.sin(t * .9 + i) * .05 * Math.min(1, p.t), p.z + Math.sin(p.a) * o), q4.setFromAxisAngle(UP, p.turn + p.t * .05 * (i % 2 ? 1 : -1)), k3.set(s, 1, s)); floe.setMatrixAt(i, m4); floe.geometry.attributes.tint.setXYZW(i, p.u, 1, 1, 1); });
      caught.forEach((p, i) => { if (p.u > tide) p.t += dt; const f = smooth(.2, 1.8, p.t), o = Math.max(0, p.t - 1) * 2.6; e4.setFromAxisAngle(X, p.lean * (1 - f) + Math.sin(t * 1.4 + i) * .06 * f); m4.compose(p3.set(p.x + Math.sin(p.go) * o, .1 + Math.sin(t * 1.2 + i) * .06 * f, p.z + Math.cos(p.go) * o), q4.setFromAxisAngle(UP, lerp(p.turn, p.go, f)).multiply(e4), k3.setScalar(2.4)); hulls.setMatrixAt(i, m4); hulls.geometry.attributes.tint.setXYZW(i, p.u, 1, 1, 1); });
      for (const m of [floe, hulls]) m.instanceMatrix.needsUpdate = m.geometry.attributes.tint.needsUpdate = true;
      const wt = tide < .80 ? whale.userData.t = (whale.userData.t ?? 0) + dt : 0, rise = Math.sin(clamp(wt / 5) * Math.PI); whale.visible = rise > .02; whale.position.set(whale.userData.x + wt * 1.1, -4.4 + rise * 4.6, whale.userData.z - wt * .8); whale.rotation.set(.35 * Math.cos(clamp(wt / 5) * Math.PI) * -1, -2.2, 0, "YXZ"); whale.scale.setScalar(3.0);
      if (whale.visible && wt > 1.6 && wt < 2.6 && Math.random() < dt * 60) { this.world(whale.position.x, 2.4, whale.position.z, w3); const f = group.scale.x; stage.drop(w3.x, w3.y, w3.z, (Math.random() - .5) * 3 * f, (7 + Math.random() * 5) * f, (Math.random() - .5) * 3 * f, .16 * f, [.9, .97, 1], 1.4, 1.2, 9 * f); }
      group.updateMatrixWorld();
      for (const q of towers) if (q.u > tide) { q.on = Math.min(1, q.on + dt * 2); this.world(q.x, q.y + 4.5, q.z, w3); const f = group.scale.x; stage.halos.add(w3.x, w3.y, w3.z, (3.2 + 7 * (1 - q.on)) * f, [1, .78, .42], .85 + 1.3 * (1 - q.on)); }
      for (const q of glows) if (q.u > tide) { q.on = Math.min(1, q.on + dt * 1.5); this.world(q.x, q.y, q.z, w3); stage.halos.add(w3.x, w3.y, w3.z, q.r * group.scale.x, q.c, q.on * (.24 + .05 * Math.sin(t * 2 + q.u * 900))); }
      if (tide < .010) { const cs = Math.cos(home.turn), sn = Math.sin(home.turn), x = -3.6 * k, z = 1.1 * k; this.world(home.x + x * cs + z * sn, home.y + 3.5 * k, home.z - x * sn + z * cs, w3); stage.halos.add(w3.x, w3.y, w3.z, 1.9 * group.scale.x, [1, .78, .42], .9); }
    },
    dispose() { group.removeFromParent(); for (const m of own) { m.geometry.dispose(); m.dispose?.(); } },
  };
}
