// The constellations: real animals, half drawn in stars. Every figure is a handful of joints that move; its lines, its stars and
// its skin are drawn from them each frame. drawn: 0 is only stars, 1 is the whole animal, facet by facet. The skin is no more than
// a hint: the sky seen through it, a little lighter, and it never hides the lines, which run through the middle of every limb.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Matrix4, Mesh, Quaternion, Vector3 } from "../../../lib/three.module.min.js";
import { clamp, h2, hex, lerp, seed, smooth } from "../maths.js";
import { pose as rowing } from "../boat.js";

// Joints are numbered; J holds x, y, z of each. An animal faces +z and stands on y = 0. One unit is about its height at the shoulder.
const put = (J, i, x, y, z) => { J[i * 3] = x; J[i * 3 + 1] = y; J[i * 3 + 2] = z; };
/** Four legs, a neck, a tail; how long and how thick makes a stag, a goat, a reindeer or a cat. */
function fourLegs({ leg = 1, neck = [.34, .46], body = .30, long = 1, head = .34, tail = [.10, -.28], horns = null, beam = [], stride = .30, ears = .16, slim = 1 }) {
  const N = 20, extra = horns ? horns.length : 0, limbs = [{ j: [0, 1, 2], r: [body * .78, body * .92, body], n: 6, c: 0 }, { j: [2, 3, 4], r: [body * .80, body * .50, body * .40], n: 5, c: 1 }, { j: [4, 5], r: [body * .44, body * .20], n: 5, c: 1 }, { j: [0, 6, 7], r: [body * .22, body * .16, body * .05], n: 3, c: 2 }];
  for (let k = 0; k < 4; k++) limbs.push({ j: [8 + k * 3, 9 + k * 3, 10 + k * 3], r: [body * .44 * slim, body * .20 * slim, body * .13], n: 4, c: k < 2 ? 0 : 2 });
  const lines = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 6], [6, 7]]; for (let k = 0; k < 4; k++) lines.push([k < 2 ? 2 : 0, 8 + k * 3], [8 + k * 3, 9 + k * 3], [9 + k * 3, 10 + k * 3]);
  const skins = [[4, 20 + extra * 2, 5], [4, 21 + extra * 2, 5]].map(t => ({ t, c: 2 }));
  if (horns) for (const s of [0, 1]) limbs.push({ j: [4, ...beam.map(i => N + i * 2 + s)], r: [.07, ...beam.map((_, i) => .062 * (1 - i / beam.length) + .012)], n: 4, c: 3 });
  if (horns) horns.forEach((h, i) => { for (const s of [0, 1]) lines.push([h[0] < 0 ? 4 : N + h[0] * 2 + s, N + i * 2 + s]); });
  return { n: N + extra * 2 + 2, limbs, lines, skins, small: horns ? [N, N + extra * 2] : null,
    pose(J, q) {
      const w = q.walk, m = q.move, bow = q.bow, up = .95 * leg, bob = .025 * Math.sin(w * 2) * m, b = Math.sin(q.t * 1.1) * .008;
      put(J, 0, 0, up + .02 + bob, -.62 * long); put(J, 1, 0, up + .07 + b - bob, -.08 * long); put(J, 2, 0, up + .14 - bob, .42 * long);
      const a = lerp(.95 + .06 * Math.sin(w * 2) * m + .05 * Math.sin(q.t * .7), -.55, bow), n1 = neck[0], n2 = neck[1], nx = Math.sin(q.t * .43) * .10 * (1 - m) + q.look;
      put(J, 3, nx * .3, up + .14 + Math.sin(a) * n1, .42 * long + Math.cos(a) * n1); put(J, 4, nx * .8, J[10] + Math.sin(a + .12) * n2, J[11] + Math.cos(a + .12) * n2 * .8); const d = lerp(-.38, -.75, bow); put(J, 5, nx * 1.3, J[13] + Math.sin(d) * head, J[14] + Math.cos(d) * head);
      const sw = Math.sin(q.t * 1.7) * .10; put(J, 6, sw * .5, up + tail[0], -.62 * long - Math.abs(tail[1]) * .7); put(J, 7, sw, up + tail[0] + (tail[1] > 0 ? tail[1] : -.16), -.62 * long - Math.abs(tail[1]) * (tail[1] > 0 ? 1.0 : 1.2) - (tail[1] > 0 ? Math.sin(q.t) * .1 : 0));
      for (let k = 0; k < 4; k++) { const front = k < 2, s = k % 2 ? 1 : -1, f = w + (k === 0 || k === 3 ? 0 : Math.PI) + (front ? 0 : .5), z0 = (front ? .38 : -.56) * long, z = Math.cos(f) * stride * m, y = Math.max(0, Math.sin(f)) * .20 * m * leg, x = s * body * .62, o = (8 + k * 3); put(J, o, x, up - .05, z0); put(J, o + 2, x * 1.05, y, z0 + z + (front ? 0 : -.04)); put(J, o + 1, x * 1.02, (up + y) * .5 + .03, z0 + z * .5 + (front ? .06 + y * .5 : -.12 - y * .3)); }
      const hx = J[12], hy = J[13], hz = J[14]; if (horns) horns.forEach((h, i) => { const c = Math.cos(bow * 1.1), t = Math.sin(bow * 1.1); for (const s of [0, 1]) put(J, N + i * 2 + s, hx + (s ? 1 : -1) * h[1], hy + h[2] * c - h[3] * t, hz + h[3] * c + h[2] * t); });
      for (const s of [0, 1]) put(J, N + extra * 2 + s, hx + (s ? 1 : -1) * ears * 1.1, hy + ears * (extra ? .4 : 1.25), hz - ears * .2);
    } };
}
// Antlers and horns: [grows from (another of these, or -1 for the head), out, up, forward]
const ANTLERS = [[-1, .16, .22, -.10], [0, .42, .42, -.22], [1, .62, .74, -.18], [2, .60, 1.08, -.02], [1, .50, .52, .16], [0, .22, .34, .26], [2, .92, .92, -.10], [3, .84, 1.24, .08]], RACK = [[-1, .12, .24, -.16], [0, .34, .56, -.36], [1, .52, .96, -.24], [2, .46, 1.30, .06], [3, .36, 1.42, .26], [0, .16, .34, .20], [5, .20, .40, .42], [2, .70, 1.14, -.20]], CURLS = [[-1, .08, .20, -.10], [0, .15, .30, -.32], [1, .25, .22, -.52], [2, .34, .04, -.52]];

/** Long legs or none, a neck like an S, and wings that open. q.fly: 0 stands or swims, 1 is in the air. */
function bird({ leg = 1, neck = 1, body = .24, wing = 1.5 }) {
  const limbs = [{ j: [0, 1, 2], r: [body * .30, body, body * .72], n: 6, c: 0 }, { j: [2, 3, 4, 5], r: [body * .52, body * .30, body * .26, body * .34], n: 5, c: 1 }, { j: [5, 6], r: [body * .34, .01], n: 4, c: 3 }], lines = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], skins = [];
  for (const o of [7, 14]) { lines.push([1, o], [o, o + 1], [o + 1, o + 2], [o + 2, o + 3]); for (const t of [[1, o, o + 4], [o, o + 5, o + 4], [o, o + 1, o + 5], [o + 1, o + 6, o + 5], [o + 1, o + 2, o + 6], [o + 2, o + 3, o + 6]]) skins.push({ t, c: t[1] === o + 3 || t[2] === o + 6 ? 2 : 0 }); }
  if (leg > .2) for (const o of [21, 24]) { limbs.push({ j: [o, o + 1, o + 2], r: [body * .20, .022, .016], n: 3, c: 3 }); lines.push([1, o], [o, o + 1], [o + 1, o + 2]); }
  return { n: 27, limbs, lines, skins, small: [7, 21],
    pose(J, q) {
      const f = q.fly, up = lerp(leg + body * .9, .3, f) + .03 * Math.sin(q.t * 1.3), beat = Math.sin(q.walk) * f, tilt = lerp(.30, .02, f);
      put(J, 0, 0, up - .05 - tilt * .5, -.62); put(J, 1, 0, up, -.05); put(J, 2, 0, up + .10 + tilt * .3, .32);
      const bow = q.bow, s = (1 - f) * neck; put(J, 3, 0, up + .30 * s + .10 + .02 * f, .44 + .06 * f - .02 * s); put(J, 4, q.look * .3, up + lerp(.66 * neck, .16, f) - bow * .3, lerp(.32, .62, f) + bow * .25); put(J, 5, q.look, up + lerp(.98 * neck, .22, f) - bow * .75 * neck, lerp(.50, .84, f) + bow * .35); put(J, 6, q.look * 1.4, J[16] - .07 - bow * .25, J[17] + .44 - bow * .16);
      for (const [o, k] of [[7, -1], [14, 1]]) {      // folded along the back, or spread and beating
        const a = beat * .55, b = beat * .95 - .15 * f, w = wing * f, x1 = k * (body * .7 + w * .42 * Math.cos(a)), y1 = up + .10 + w * .42 * Math.sin(a), x2 = x1 + k * w * .46 * Math.cos(b), y2 = y1 + w * .46 * Math.sin(b), x3 = x2 + k * w * .40 * Math.cos(b * 1.3), y3 = y2 + w * .40 * Math.sin(b * 1.3), g = 1 - f;
        put(J, o, k * body * .7, up + .12, .18); put(J, o + 1, x1 + k * .04 * g, y1 + .03 * g, lerp(-.10, .20, f)); put(J, o + 2, x2, y2 - .03 * g, lerp(-.45, .06, f)); put(J, o + 3, x3 - k * .06 * g, y3 - .10 * g, lerp(-.80, -.14, f)); put(J, o + 4, k * body * .5, up - .02, -.42); put(J, o + 5, x1 * lerp(.9, 1, f), y1 - .06 - .10 * g, lerp(-.50, -.42, f)); put(J, o + 6, x2 * lerp(.8, 1, f), y2 - .05 - .12 * g, lerp(-.75, -.40, f));
      }
      for (const [o, k] of [[21, -1], [24, 1]]) { const st = Math.cos(q.walk * .5 + (k > 0 ? Math.PI : 0)) * .22 * q.move * (1 - f); put(J, o, k * .09, up - body * .6, -.06); put(J, o + 1, k * .10, lerp(leg * .5, up - .08, f), lerp(-.10 + st * .6, -.55, f)); put(J, o + 2, k * .10, lerp(Math.max(0, st) * .15, up - .10, f), lerp(.02 + st, -1.05, f)); }
    } };
}
/** From salmon to whale. side: swims from side to side; otherwise up and down. */
function fish({ r, long = 1, side = true, wave = .12, fluke = .34, fins = .3 }) {
  const n = r.length, limbs = [{ j: r.map((_, i) => i), r, n: side ? 6 : 8, c: 0, belly: 1 }], lines = r.slice(1).map((_, i) => [i, i + 1]), T = n;      // T: two tips of the tail, back fin, two side fins with two points each
  lines.push([n - 1, T], [n - 1, T + 1], [T, T + 1], [2, T + 3], [2, T + 5]); const skins = [{ t: [n - 1, T, n - 2], c: 2 }, { t: [n - 1, T + 1, n - 2], c: 2 }, { t: [side ? 3 : n - 4, T + 2, side ? 4 : n - 3], c: 2 }, { t: [2, T + 3, T + 4], c: 2 }, { t: [2, T + 5, T + 6], c: 2 }];
  return { n: T + 7, limbs, lines, skins,
    pose(J, q) {
      const at = i => Math.sin(q.walk - i * .75) * wave * (.15 + i / n) * long;
      for (let i = 0; i < n; i++) { const z = (.5 - i / (n - 1)) * 2 * long; put(J, i, side ? at(i) : 0, side ? 0 : at(i), z); }
      const e = at(n + .8), z = -long * 1.22, f = fluke * long; put(J, T, side ? e : -f, side ? f : e, z - .06 * long); put(J, T + 1, side ? e : f, side ? -f : e, z - .06 * long);
      const m = side ? 3 : n - 4; put(J, T + 2, J[m * 3], J[m * 3 + 1] + r[m] + fins * .55 * long, J[m * 3 + 2] - .22 * long); const y = J[7], w = Math.sin(q.t * .9) * .12;
      for (const [o, k] of [[T + 3, -1], [T + 5, 1]]) { put(J, o, J[6] + k * (r[2] + fins * long), y - r[2] * .5 - fins * (.5 + w) * long, J[8] - fins * .7 * long); put(J, o + 1, J[6] + k * r[2] * .9, y - r[2] * .4, J[8] - fins * .85 * long); }
    } };
}
const moth = { n: 17, limbs: [{ j: [0, 1, 2], r: [.03, .13, .09], n: 5, c: 1 }], small: [3, 5], lines: [[0, 1], [1, 2], [2, 3], [2, 4], [1, 5], [5, 6], [6, 7], [1, 11], [11, 12], [12, 13], [0, 9], [0, 15]],
  skins: [5, 11].flatMap(o => [[1, o, o + 1], [1, o + 1, o + 2], [1, o + 2, o + 3], [1, o + 3, o + 4], [0, 1, o + 4], [0, o + 4, o + 5]].map((t, i) => ({ t, c: i === 1 || i === 4 ? 2 : i % 2 ? 3 : 0 }))),
  pose(J, q) { put(J, 0, 0, -.42, 0); put(J, 1, 0, 0, .05); put(J, 2, 0, .30, .04); put(J, 3, -.22, .72, .16); put(J, 4, .22, .72, .16); const a = .35 + .55 * Math.sin(q.walk) * (.25 + .75 * q.fly), c = Math.cos(a), s = Math.sin(a); for (const [o, k] of [[5, -1], [11, 1]]) [[.52, .52], [1.18, .74], [1.02, .10], [.72, -.12], [.74, -.66], [.26, -.62]].forEach(([x, y], i) => put(J, o + i, k * x * c, y, x * s)); } };
const LINKS = 15, dragon = { n: LINKS + 7, small: [LINKS, LINKS + 7],
  limbs: [{ j: Array.from({ length: LINKS }, (_, i) => i), r: Array.from({ length: LINKS }, (_, i) => (i ? .20 * (1 - (i / LINKS) ** 2 * .85) : .17)), n: 6, c: 0, belly: 1 }, { j: [0, LINKS], r: [.24, .13], n: 5, c: 1 }], lines: [...Array.from({ length: LINKS - 1 }, (_, i) => [i, i + 1]), [0, LINKS], [0, LINKS + 1], [0, LINKS + 2], [LINKS, LINKS + 3], [LINKS, LINKS + 4], [LINKS - 1, LINKS + 5], [LINKS - 1, LINKS + 6]],
  skins: [...Array.from({ length: 6 }, (_, i) => ({ t: [i * 2 + 1, i * 2 + 2, i * 2 + 3], c: 2, crest: .34 })), { t: [LINKS - 1, LINKS + 5, LINKS + 6], c: 2 }],
  pose(J, q) { for (let i = 0; i < LINKS; i++) { const f = q.walk * .8 - i * .55; put(J, i, Math.sin(f) * .52 * Math.min(1, .35 + i * .2), Math.cos(f * .8) * .34, 2 - i * .36); } const L = LINKS, x = J[0], y = J[1], z = J[2]; put(J, L, x + .05 * Math.sin(q.t), y - .02, z + .52); put(J, L + 1, x - .22, y + .46, z - .24); put(J, L + 2, x + .22, y + .46, z - .24); for (const [o, k] of [[L + 3, -1], [L + 4, 1]]) put(J, o, x + k * .5, y - .16 + .12 * Math.sin(q.t * 2 + k), z + .16); const e = (L - 1) * 3; put(J, L + 5, J[e] - .30, J[e + 1] + .22, J[e + 2] - .42); put(J, L + 6, J[e] + .30, J[e + 1] - .16, J[e + 2] - .44); } };
const jelly = { n: 1 + 8 + 8 + 24, small: [17, 41], limbs: Array.from({ length: 8 }, (_, i) => ({ j: [9 + i, 17 + i * 3, 18 + i * 3, 19 + i * 3], r: [.035, .035, .025, .01], n: 3, c: i % 2 ? 3 : 1 })), lines: Array.from({ length: 8 }, (_, i) => [[0, 1 + i], [1 + i, 9 + i], [9 + i, 9 + (i + 1) % 8], [9 + i, 17 + i * 3], [17 + i * 3, 18 + i * 3]]).flat(),
  skins: Array.from({ length: 8 }, (_, i) => { const n = (i + 1) % 8; return [{ t: [0, 1 + i, 1 + n], c: 2 }, { t: [1 + i, 9 + i, 9 + n], c: i % 2 ? 0 : 1 }, { t: [1 + i, 9 + n, 1 + n], c: i % 2 ? 0 : 1 }]; }).flat(),
  pose(J, q) { const p = Math.sin(q.walk), w = 1 - .14 * p; put(J, 0, 0, 1.0 + .06 * p, 0); for (let i = 0; i < 8; i++) { const a = i * .7854, c = Math.cos(a), s = Math.sin(a); put(J, 1 + i, c * .52 * w, .78 + .03 * p, s * .52 * w); put(J, 9 + i, c * .80 * w, .30 - .05 * p, s * .80 * w); for (let k = 0; k < 3; k++) { const y = -.12 - k * .46, d = (.66 - k * .10) * (1 - .1 * p), t = q.t * .8 + i - k * .9; put(J, 17 + i * 3 + k, c * d + Math.sin(t) * .10 * (k + 1), y, s * d + Math.cos(t * .8) * .10 * (k + 1)); } } } };
/** Somebody who rows. Pulls when you pull. */
const rower = (() => {
  const H = [[0, .36, -3.65], [.34, .30, -1.6], [.35, .27, 0], [.30, .26, 1.4], [0, .20, 2.4], [-.30, .26, 1.4], [-.35, .27, 0], [-.34, .30, -1.6]], K = [0, -.14, -.6], hull = 14, lines = [...H.map((_, i) => [hull + i, hull + (i + 1) % 8]), [hull, 22], [22, hull + 4]];
  const limbs = [{ j: [0, 1], r: [.19, .23], n: 6, c: 1 }, { j: [1, 2], r: [.09, .15], n: 6, c: 3 }]; for (const o of [3, 8]) { limbs.push({ j: [1, o, o + 1], r: [.09, .075, .055], n: 4, c: 1 }, { j: [0, o + 2, o + 3], r: [.12, .09, .06], n: 4, c: 2 }); lines.push([1, o], [o, o + 1], [0, o + 2], [o + 2, o + 3], [o + 1, o + 4]); } lines.push([0, 1], [1, 2]);
  const skins = H.map((_, i) => ({ t: [hull + i, hull + (i + 1) % 8, 22], c: 0 }));
  return { n: 23, limbs, lines, skins, pose(J, q) { const p = rowing(q.u); put(J, 0, ...p.hip); put(J, 1, ...p.neck.map((v, i) => (i === 1 ? v - .08 : v))); put(J, 2, 0, p.neck[1] + .26, p.neck[2] + .04); H.forEach((h, i) => put(J, hull + i, ...h)); put(J, 22, ...K); for (const [o, s] of [[3, -1], [8, 1]]) { const lock = [s * .88, .455, .34], dz = clamp((p.handZ - lock[2]) / .79, -.86, .86), dy = clamp((p.handY - lock[1]) / .79, -.4, .4), dx = Math.sqrt(1 - dz * dz - dy * dy), d = [s * dx, -dy, -dz]; const hand = lock.map((v, i) => v - d[i] * .79); put(J, o + 1, ...hand); put(J, o + 4, ...lock.map((v, i) => v + d[i] * 1.8)); put(J, o, (hand[0] + s * .24) * .5 + s * .10, (hand[1] + p.neck[1]) * .5 - .10, (hand[2] + p.neck[2]) * .5 - .04); put(J, o + 2, s * .14, .42 + .32 * (1 - smooth(-.17, .22, -p.hip[2] + .05)) + .05, (p.hip[2] + .84) * .5); put(J, o + 3, s * .105, .28, .84); } } };
})();
/** A lit tower, like the ones on the river. */
const lamp = (() => { const R = (y, r) => [0, 1, 2, 3, 4, 5].map(k => [Math.cos(k * 1.0472 + .3) * r, y, Math.sin(k * 1.0472 + .3) * r]), rows = [R(0, .62), R(1.5, .34), R(3.1, .28), R(3.2, .46), R(3.75, .40)], P = [...rows.flat(), [0, 4.7, 0], [0, 3.46, 0]], lines = [], skins = []; rows.forEach((_, r) => { for (let k = 0; k < 6; k++) { const a = r * 6 + k, b = r * 6 + (k + 1) % 6; lines.push([a, b]); if (r < 4) { if (k % 2 === 0 || r === 3) lines.push([a, a + 6]); if (r !== 3) skins.push({ t: [a, b, a + 6], c: r % 2 }, { t: [b, b + 6, a + 6], c: r % 2 }); } else { lines.push([a, 30]); skins.push({ t: [a, b, 30], c: 2 }); } } }); return { n: 32, limbs: [], lines, skins, big: 31, pose(J) { P.forEach((p, i) => put(J, i, ...p)); } }; })();

/** colours: body, neck and head, fins and back, thin parts. Each recalls the place where you met. */
const c4 = (...a) => a.map(h => hex(h));
export const KINDS = {
  heron: { rig: bird({}), col: c4("#6fa8c8", "#cfe4ea", "#3f6f9c", "#e8b45c"), size: 11 }, salmon: { rig: fish({ r: [.10, .24, .31, .30, .24, .15, .07], long: 1.25 }), col: c4("#f08a72", "#ffc0a0", "#c04f6c", "#fff0d0"), size: 4.6 },
  goat: { rig: fourLegs({ leg: .92, neck: [.30, .30], body: .32, long: .9, head: .32, tail: [.12, .14], horns: CURLS, beam: [0, 1, 2, 3], ears: .14 }), col: c4("#e8cf9c", "#fff0cc", "#b98a5c", "#8a5f48"), size: 9 }, stag: { rig: fourLegs({ leg: 1.22, neck: [.40, .46], body: .33, head: .36, horns: ANTLERS, beam: [0, 1, 2, 6] }), col: c4("#4f9a88", "#8fd0a0", "#2f6f74", "#e8c87a"), size: 12 },
  moth: { rig: moth, col: c4("#ffe2a8", "#a8764c", "#e89a58", "#fff6dc"), size: 9 }, cat: { rig: fourLegs({ leg: .66, neck: [.16, .20], body: .25, long: .95, head: .20, tail: [.24, .62], ears: .17, stride: .24 }), col: c4("#7a4f86", "#a86a94", "#54376e", "#ffc46a"), size: 10 },
  dragon: { rig: dragon, col: c4("#e85a44", "#ffc04a", "#ffd878", "#fff0c0"), size: 9 }, whale: { rig: fish({ r: [.24, .48, .60, .58, .46, .32, .19, .08], long: 1.9, side: false, wave: .11, fluke: .36, fins: .46 }), col: c4("#3f6fb0", "#7fb0e0", "#2c4f94", "#cfe6ff"), size: 13 },
  jelly: { rig: jelly, col: c4("#8fd8e8", "#c890e0", "#e8f4ff", "#ffb0d0"), size: 12 }, deer: { rig: fourLegs({ leg: 1.0, neck: [.34, .34], body: .33, head: .34, horns: RACK, beam: [0, 1, 2, 3], ears: .13 }), col: c4("#cfe0f0", "#ffffff", "#9fb4d8", "#e8d8c0"), size: 11 },
  swan: { rig: bird({ leg: 0, neck: 1.25, body: .36, wing: 1.9 }), col: c4("#f4f0ff", "#ffffff", "#c8bce8", "#ff9a5c"), size: 11 }, rower: { rig: rower, col: c4("#e8a85c", "#f0705c", "#5a7ac0", "#ffe0c0"), size: 12 }, lamp: { rig: lamp, col: c4("#fff0d0", "#e8cfa8", "#e07050", "#ffd070"), size: 8 },
};

const MOST = 64, F3 = n => new Float32Array(n * 3);
export function makeFigures(stage, sky) {
  const { R } = stage, m4 = new Matrix4(), q4 = new Quaternion(), a = new Vector3(), b = new Vector3(), d = new Vector3(), k3 = new Vector3(), Z = new Vector3(0, 0, 1), W = F3(MOST), J = F3(MOST), ring = F3(16), MAXS = 330, MAXL = 420;
  seed(3); const stars = R.instances(stage.geo(B => { const p = [[0, 1.5, 0], [0, -1.5, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]; for (const [t, x, y] of [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 4, 2], [1, 3, 4], [1, 5, 3], [1, 2, 5]]) B.tri(p[t], p[x], p[y], [1, .95, .84], [4, 0, .5]); }, 0), MAXS), rays = R.instances(stage.geo(B => B.tube([[0, 0, 0], [0, 0, 1]], 1, 3, [.75, .86, 1], [0, 0], [1.6, 0, .5]), 0), MAXL);
  for (const m of [stars, rays]) { m.renderOrder = 11; m.material = sky.paintI; m.userData.noShadow = true; R.world.add(m); } let ns = 0, nl = 0;

  class Figure {
    constructor(kind) {
      const k = KINDS[kind]; Object.assign(this, { kind, rig: k.rig, size: k.size, drawn: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, q: { t: Math.random() * 60, walk: Math.random() * 6, move: 0, bow: 0, look: 0, fly: 0, u: 0 }, light: 1 });
      let n = 0; for (const l of k.rig.limbs) n += (l.j.length - 1) * l.n * 2 + l.n; n += k.rig.skins.length; this.n = n;
      const g = this.g = new BufferGeometry(), col = new Uint8Array(n * 12), mat = new Uint8Array(n * 12); this.p = new Float32Array(n * 9); this.w = new Float32Array(n * 9); this.h = Float32Array.from({ length: n }, (_, i) => h2(i, k.rig.n)); let t = 0; const paint = (c, up = 0) => { const v = k.col[c], j = .82 + .34 * h2(t, 3) + up; for (let i = 0; i < 3; i++) { for (let e = 0; e < 3; e++) col[(t * 3 + i) * 4 + e] = Math.min(255, Math.sqrt(v[e] * j) * 255); col[(t * 3 + i) * 4 + 3] = 255; mat[(t * 3 + i) * 4] = (c === 3 ? .5 : .10 + .16 * h2(t, 7) ** 2) / 8 * 255; mat[(t * 3 + i) * 4 + 2] = 250; } t++; };      // the last number tells the paint: a body of nothing but sky
      for (const l of k.rig.limbs) { for (let s = 0; s < l.j.length - 1; s++) for (let i = 0; i < l.n * 2; i++) paint(l.c, l.belly && (i >> 1) > l.n / 2 ? .5 : 0); for (let i = 0; i < l.n; i++) paint(l.c); } for (const s of k.rig.skins) paint(s.c);
      for (const [name, array, size, norm] of [["position", this.p, 3, false], ["nrm", this.w, 3, false], ["col", col, 4, true], ["mat", mat, 4, true]]) { const at = new BufferAttribute(array, size, norm); if (size === 3) at.setUsage(DynamicDrawUsage); g.setAttribute(name, at); }
      this.mesh = new Mesh(g, sky.paintF); this.mesh.renderOrder = 10; this.mesh.frustumCulled = false; this.mesh.userData.noShadow = true; R.world.add(this.mesh);
    }
    /** Moves the joints and draws everything anew. at: where it is, set x, y, z, yaw, pitch, size before. */
    draw(dt) {
      const { rig, q, size, drawn } = this; q.t += dt; this.mesh.visible = drawn > .02; rig.pose(J, q);
      const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), cr = Math.cos(this.roll), sr = Math.sin(this.roll);
      for (let i = 0; i < rig.n; i++) { let x = J[i * 3], y = J[i * 3 + 1], z = J[i * 3 + 2], u = x * cr - y * sr; y = x * sr + y * cr; x = u; u = y * cp + z * sp; z = z * cp - y * sp; y = u; W[i * 3] = this.x + (x * cy + z * sy) * size; W[i * 3 + 1] = this.y + y * size; W[i * 3 + 2] = this.z + (z * cy - x * sy) * size; }
      const thick = Math.max(.055, size * .0090), near = this.light, small = rig.small;
      for (const l of rig.lines) { if (nl >= MAXL) break; a.fromArray(W, l[0] * 3); b.fromArray(W, l[1] * 3); d.subVectors(b, a); const len = d.length(); if (len < .01) continue; m4.compose(a, q4.setFromUnitVectors(Z, d.divideScalar(len)), k3.set(thick, thick, len)); rays.setMatrixAt(nl, m4); const g = near * lerp(1, .9, drawn); rays.geometry.attributes.tint.setXYZW(nl++, 1, 1, 1, g); }
      for (let i = 0; i < rig.n; i++) { if (ns >= MAXS) break; const s = size * (i === rig.big ? .10 : small && i >= small[0] && i < small[1] ? .017 : .027 + .016 * h2(i, 5)) * (.88 + .16 * Math.sin(q.t * (1 + h2(i, 6)) + i)); a.fromArray(W, i * 3); m4.compose(a, q4.identity(), k3.setScalar(s)); stars.setMatrixAt(ns, m4); stars.geometry.attributes.tint.setXYZW(ns++, 1, lerp(1, .9, h2(i, 8)), lerp(1, .74, h2(i, 8)), near); }
      if (rig.big !== undefined) { const i = rig.big * 3; stage.halos.add(W[i], W[i + 1], W[i + 2], size * .9, [1, .80, .46], .5 * near + .5 * drawn); }
      if (this.mesh.visible) this.skin(size);
    }
    tri(t, ax, ay, az, bx, by, bz, cx, cy, cz) {
      const k = smooth(0, 1, (this.drawn * 1.16 - this.h[t]) / .3), { p, w } = this, o = t * 9; if (k <= 0) { p.fill(0, o, o + 9); return; }
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1, mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3;
      p[o] = mx + (ax - mx) * k; p[o + 1] = my + (ay - my) * k; p[o + 2] = mz + (az - mz) * k; p[o + 3] = mx + (bx - mx) * k; p[o + 4] = my + (by - my) * k; p[o + 5] = mz + (bz - mz) * k; p[o + 6] = mx + (cx - mx) * k; p[o + 7] = my + (cy - my) * k; p[o + 8] = mz + (cz - mz) * k;
      for (let i = 0; i < 9; i += 3) { w[o + i] = nx / l; w[o + i + 1] = ny / l; w[o + i + 2] = nz / l; }
    }
    skin(size) {
      let t = 0; const { rig } = this;
      for (const l of rig.limbs) {
        const n = l.n;
        for (let s = 0; s < l.j.length; s++) {
          const i = l.j[s] * 3, e = l.j[Math.min(s + 1, l.j.length - 1)] * 3, f = l.j[Math.max(0, s - 1)] * 3; let dx = W[e] - W[f], dy = W[e + 1] - W[f + 1], dz = W[e + 2] - W[f + 2]; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
          // two directions across the limb
          let ux, uy, uz; if (Math.abs(dy) > .9) { ux = 0; uy = dz; uz = -dy; } else { ux = dz; uy = 0; uz = -dx; } const Q = Math.hypot(ux, uy, uz) || 1; ux /= Q; uy /= Q; uz /= Q; const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, r = l.r[s] * size;
          const last = s ? ring.copyWithin(24, 0, 24) : ring; for (let k = 0; k < n; k++) { const g = (k + .5) / n * 6.28318, c = Math.cos(g) * r, z = Math.sin(g) * r; ring[k * 3] = W[i] + ux * c + vx * z; ring[k * 3 + 1] = W[i + 1] + uy * c + vy * z; ring[k * 3 + 2] = W[i + 2] + uz * c + vz * z; }
          if (!s) continue;
          for (let k = 0; k < n; k++) { const A = 24 + k * 3, B = 24 + ((k + 1) % n) * 3, C = k * 3, D = ((k + 1) % n) * 3; this.tri(t++, last[A], last[A + 1], last[A + 2], last[B], last[B + 1], last[B + 2], ring[C], ring[C + 1], ring[C + 2]); this.tri(t++, last[B], last[B + 1], last[B + 2], ring[D], ring[D + 1], ring[D + 2], ring[C], ring[C + 1], ring[C + 2]); }
          if (s === l.j.length - 1) for (let k = 0; k < n; k++) { const C = k * 3, D = ((k + 1) % n) * 3; this.tri(t++, ring[C], ring[C + 1], ring[C + 2], ring[D], ring[D + 1], ring[D + 2], W[i] + dx * r * .6, W[i + 1] + dy * r * .6, W[i + 2] + dz * r * .6); }
        }
      }
      for (const s of rig.skins) { const [A, B, C] = s.t.map(i => i * 3), up = (s.crest ?? 0) * size; this.tri(t++, W[A], W[A + 1], W[A + 2], W[B], W[B + 1] + up, W[B + 2], W[C], W[C + 1], W[C + 2]); }
      this.g.attributes.position.needsUpdate = this.g.attributes.nrm.needsUpdate = true;
    }
    dispose() { this.mesh.removeFromParent(); this.g.dispose(); }
  }
  return {
    make: kind => new Figure(kind), clear() { ns = nl = 0; },
    /** A star or a line of one's own among theirs. */
    star(x, y, z, size, r = 1, g = .95, l = .84, glow = 1) { if (ns >= MAXS) return; a.set(x, y, z); m4.compose(a, q4.identity(), k3.setScalar(size)); stars.setMatrixAt(ns, m4); stars.geometry.attributes.tint.setXYZW(ns++, r, g, l, glow); },
    line(ax, ay, az, bx, by, bz, thick, glow = 1) { if (nl >= MAXL) return; a.set(ax, ay, az); d.set(bx - ax, by - ay, bz - az); const len = d.length() || .01; m4.compose(a, q4.setFromUnitVectors(Z, d.divideScalar(len)), k3.set(thick, thick, len)); rays.setMatrixAt(nl, m4); rays.geometry.attributes.tint.setXYZW(nl++, 1, 1, 1, glow); },
    done() { stars.count = ns; rays.count = nl; for (const m of [stars, rays]) { m.instanceMatrix.needsUpdate = m.geometry.attributes.tint.needsUpdate = true; } },
    dispose() { for (const m of [stars, rays]) stage.remove(m); },
  };
}
