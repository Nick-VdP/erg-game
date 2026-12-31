// The eight worlds as land: the ground, the way through it, and what stands there. What kind of stretch follows what is
// asked of the worlds themselves, so the map has them in their real order.
import * as stair from "../worlds/stair.js";
import * as wood from "../worlds/wood.js";
import * as city from "../worlds/city.js";
import * as deep from "../worlds/deep.js";
import * as white from "../worlds/white.js";
import * as storm from "../worlds/storm.js";
import * as empty from "../worlds/empty.js";
import { WORLDS } from "../worlds/index.js";
import { UNITS_PER_METRE as U } from "../course.js";
import { clamp, fbm, h2, lerp, noise, smooth } from "../maths.js";
import { at, box, cloud, cut, disc, falls, glow, lighter, limb, line, mix, pen, pillar, ring, shade, star } from "./brush.js";
import { GOLD, facade, fish } from "./pictures.js";
import { WIDE, courseX, free, marks, metresAt } from "./plan.js";

// ---- for all of them
const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];
/** A colour that changes along the way. list: [[metre, colour], ...] */
const along = (list, m) => { let i = 0; while (i < list.length - 2 && list[i + 1][0] <= m) i++; const [a, p] = list[i], [b, q] = list[i + 1]; return mix(p, q, smooth(a, b, m)); };
/** What a world says about itself at m metres; if it no longer says so, the plainest kind it has. */
const asked = (f, other) => m => { try { return f(clamp(m, 1, 14999) * U) ?? other; } catch { return other; } };
const airs = new Map(), byte = v => { v = clamp(v); return Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)).toString(16).padStart(2, "0"); };
/** The air of world k at m metres, as colours for the brush, taken from the light of the world itself: { sky: [low, higher, high, top], belly, glow }. */
function air(k, m) {
  const q = Math.round(clamp(m, 0, 14990) / 30), id = k * 1000 + q, had = airs.get(id); if (had) return had; const l = WORLDS[k].light(Math.max(1, q * 30 * U)), hex = c => (c ? "#" + c.slice(0, 3).map(byte).join("") : null);
  const o = { sky: l.sky.map(hex), belly: hex(l.belly), glow: (l.neb ?? []).map(hex) }; airs.set(id, o); return o;
}
/** The way as a ribbon of facets. w(m): half its width. */
export function ribbon(p, y0, y1, w, colours, { alpha = 1, key = 1, x = (m, y) => courseX(p.k, m) } = {}) {
  const step = 19, a = Math.max(p.y0, y0 - step), b = Math.min(p.y1, y1 + step); let last = null;
  for (let j = Math.floor(a / step); j <= Math.ceil(b / step); j++) {
    const y = clamp(j * step, p.y0, p.y1), m = metresAt(p, y), c = x(m, y), slope = (x(metresAt(p, y + 4), y + 4) - x(metresAt(p, y - 4), y - 4)) / 8, half = w(m, y) * Math.min(1.6, Math.hypot(1, slope)), q = [[c - half * (.9 + .2 * h2(j, key)), y], [c + (h2(j, key + 1) - .5) * half * .8, y], [c + half * (.9 + .2 * h2(j, key + 2)), y]];
    if (last) for (const i of [0, 1]) { pen([last[i], last[i + 1], q[i + 1]], pick(colours, h2(j, i + key)), alpha); pen([last[i], q[i + 1], q[i]], pick(colours, h2(j + .5, i + key)), alpha); }
    last = q;
  }
}
/** Places things over a piece, one try in every cell. choose(x, y, r, m) gives { w: half its width, up: height, draw } or null. */
function scatter(p, wide, tall, key, choose, near = 24) {
  const out = []; for (let j = Math.ceil((p.y0 + 4) / tall); j * tall < p.y1; j++) for (let i = 0; i * wide < WIDE; i++) {
    const r = n => h2(i * 7.3 + key, j * 3.1 + n * 5.7), x = (i + r(1)) * wide, y = clamp((j + r(2) - .5) * tall, p.y0 + 1, p.y1 - 1), o = choose(x, y, r, metresAt(p, y)); if (!o || !free(p, x, y, o.w, o.up, o.near ?? near)) continue;
    out.push({ y, up: o.up + 8, down: 10, draw: () => at(x, y, 1, o.draw) });
  }
  return out;
}
const thing = (w, up, draw, near) => ({ w, up, draw, near });
const hill = (x, y, k) => fbm(x * .016 + k * 9, y * .016) * 3.2;

// ---- small things that stand about
const pine = (s, c = "#2f7a5a") => thing(s * .5, s * 1.9, () => { shade(0, 0, s); pen([[-s * .09, 0], [s * .09, 0], [s * .07, -s * .4], [-s * .07, -s * .4]], "#5b3b28"); for (let k = 0; k < 3; k++) { const b = -s * (.25 + k * .42), w = s * (.52 - k * .12), u = b - s * .72; pen([[-w, b], [w * .1, b + s * .08], [0, u]], lighter(c, .16)); pen([[w * .1, b + s * .08], [w, b], [0, u]], lighter(c, -.2)); } });
const round = (s, c) => thing(s * .55, s * 1.7, () => { shade(0, 0, s); pen([[-s * .08, 0], [s * .08, 0], [s * .06, -s * .6], [-s * .06, -s * .6]], "#6b4630"); disc(0, -s * 1.02, s * .6, c, 7); });
const rock = (s, c = "#8a9a9c") => thing(s * .6, s * .8, () => { shade(0, 0, s * .8); cut([[-s * .6, 0], [-s * .4, -s * .56], [s * .06, -s * .8], [s * .5, -s * .36], [s * .64, 0], [0, s * .12]], c, { on: [-s * .04, -s * .3], k: .32 }); });
const hut = (s, wall, roof, lit = 1) => thing(s * .7, s * 1.1, () => { shade(0, 0, s); pen([[-s * .5, 0], [s * .1, s * .12], [s * .1, -s * .5], [-s * .5, -s * .6]], lighter(wall, .08)); pen([[s * .1, s * .12], [s * .6, -s * .05], [s * .6, -s * .62], [s * .1, -s * .5]], lighter(wall, -.22)); pen([[-s * .58, -s * .58], [s * .1, -s * .46], [-s * .02, -s], [-s * .5, -s * 1.05]], lighter(roof, .12)); pen([[s * .1, -s * .46], [s * .66, -s * .6], [-s * .02, -s]], lighter(roof, -.2)); if (lit) { pen([[-s * .34, -s * .12], [-s * .14, -s * .09], [-s * .14, -s * .32], [-s * .34, -s * .36]], "#ffd98a"); pen([[s * .26, -s * .1], [s * .42, -s * .15], [s * .42, -s * .36], [s * .26, -s * .31]], "#ffc15a"); } });
const cypress = (s, c = "#3f7a48") => thing(s * .2, s * 1.9, () => { shade(0, 0, s * .6); pen([[-s * .2, -s * .2], [0, 0], [0, -s * 1.9], [-s * .13, -s * 1.2]], lighter(c, .14)); pen([[s * .2, -s * .2], [0, 0], [0, -s * 1.9], [s * .13, -s * 1.2]], lighter(c, -.22)); });
const umbrella = (s, c = "#4f8f4e") => thing(s * .8, s * 1.4, () => { shade(0, 0, s); limb([[0, 0], [s * .06, -s * .5], [0, -s]], [s * .16, s * .1], "#8a5f42"); cut([[-s * .8, -s * .98], [-s * .5, -s * 1.3], [s * .1, -s * 1.42], [s * .66, -s * 1.24], [s * .8, -s * .94], [0, -s * .86]], c, { on: [-s * .1, -s * 1.14], k: .32 }); });
const flowers = (s, c, g = "#6d9a48") => thing(s * .5, s * .5, () => { for (let i = 0; i < 6; i++) { const a = (h2(i, s) - .5) * s, b = -s * .34 * h2(i, s + 2); line([[a, b + 4], [a, b]], g, .9); disc(a, b, 1.9, pick(c, h2(i, 9)), 5); } });

// ---- 1. Home River. The real one changes too often for a map, so here the stretches go by the names of the lights
const RIVER = [[0, "meadow"], [3300, "pine"], [4500, "gorge"], [5500, "blossom"], [6500, "autumn"], [7500, "meadow"], [8400, "gorge"], [9400, "pine"], [10500, "autumn"], [11500, "blossom"], [12500, "gorge"], [13500, "meadow"], [14400, "autumn"]];
const riverAt = m => { let k = "meadow"; for (const [a, b] of RIVER) if (m >= a) k = b; return k; };
const GREEN = { meadow: ["#7fb45c", "#8cbf62"], pine: ["#4f8f5c", "#5a9a5e"], gorge: ["#b86f4a", "#c98a60"], blossom: ["#93bd72", "#a3c67e"], autumn: ["#c39a45", "#d0a84e"] };
const river = {
  fog: "#7f9fa6",
  ground(x, y, m, p) { const d = Math.abs(x - courseX(0, m)), z = hill(x, y, 0) + smooth(20, 130, d) * 1.6, k = riverAt(m + (noise(x * .02, y * .03) - .5) * 620), dry = m > 1000 && m < 3400; let c = mix(...GREEN[k], clamp(z - 1.6)); if (p.m1 && d < 33) c = mix(dry ? "#d8b684" : "#dcc48c", c, smooth(22, 33, d)); return { c: mix(c, "#38406e", .5 * smooth(1300, 0, m)), z }; },
  way(p, y0, y1) { ribbon(p, y0, y1, m => lerp(12, 21, m / 15000), ["#2b9aa8", "#339fae", "#2791a2", "#41adb5"]); },
  things(p) {
    const all = scatter(p, 25, 20, 5, (x, y, r, m) => { const k = riverAt(m + (r(3) - .5) * 300), s = 11 + r(4) * 8, q = r(5);
      if (k === "pine") return q < .85 ? pine(s) : rock(s * .8); if (k === "gorge") return q < .55 ? rock(s * 1.5, q < .3 ? "#a5563a" : "#c07a52") : q < .66 ? pine(s * .9, "#5a7a4a") : null; if (k === "blossom") return q < .5 ? round(s * .8, q < .36 ? "#f3a5c4" : "#8fc46c") : q < .62 ? flowers(18, ["#ffd0dc", "#fff3d6"]) : null; if (k === "autumn") return q < .55 ? round(s * .82, pick(["#e38a2e", "#d9572e", "#e8b84a"], r(6))) : null;
      return q < .24 ? round(s * .8, "#5fa04e") : q < .34 ? flowers(18, ["#fff3d6", "#ffd45e"]) : q < .40 ? thing(8, 9, () => { for (const [a, b] of [[-5, 0], [3, 2], [6, -4]]) { disc(a, b - 3, 3.2, "#fff6ea", 6, .8); disc(a - 3, b - 4, 1.4, "#4a3f3a", 5); } }) : q < .425 && m > 5000 ? hut(17, "#f0dfc0", "#b8543c") : null; });
    // a lamp by the water, and more and more of them
    for (let m = 5200; m < 14700; m += 260) if (h2(m, 3) < lerp(.3, .8, (m - 5000) / 9000)) { const y = p.y0 + (m - p.m0) / (p.m1 - p.m0) * (p.y1 - p.y0), x = courseX(0, m) + (h2(m, 1) < .5 ? -1 : 1) * 27; if (free(p, x, y, 3, 12, 14)) all.push({ y, up: 24, down: 4, draw: () => { line([[x, y], [x, y - 9]], "#5b4636", 1.3); glow(x, y - 10, 10, GOLD, .8); disc(x, y - 10, 1.9, "#ffe7a0", 5); } }); }
    return all;
  },
};

// ---- 2. The Water Stair: one terrace for every kind of pool, and a wall down to the next
const TERRACES = (() => { const out = []; for (const q of stair.pools ?? []) { const a = Math.max(0, q.s0 / U), b = Math.min(15000, q.s1 / U); if (b <= 0 || a >= 15000) continue; if (out.at(-1)?.kind === q.kind) out.at(-1).m1 = b; else out.push({ kind: q.kind, m0: a, m1: b }); } return out.length ? out : [{ kind: "T", m0: 0, m1: 15000 }]; })();
const terrace = m => TERRACES.find(t => m < t.m1) ?? TERRACES.at(-1), HILL = { T: ["#e2cfa6", "#efdfbd"], G: ["#7db257", "#8fc067"], C: ["#b98350", "#cb9762"], K: ["#aab467", "#bcc07a"], L: ["#96c67c", "#a8d08a"] };
const dayStair = (c, m) => mix(mix(c, "#e8894a", .30 * smooth(10800, 13800, m)), "#4a2f5e", .74 * smooth(13900, 15000, m));
const lip = (t, x) => 5 * (noise(x * .03, t.m1 * .01) - .5) - 5;      // the edge of a terrace is not quite straight
const stairs = {
  fog: "#c9bfa0",
  ground(x, y, m) { const t = terrace(m), z = hill(x, y, 1) * .7 + (m - t.m0) / (t.m1 - t.m0) * -1.4; return { c: dayStair(mix(...HILL[t.kind], noise(x * .04, y * .05)), m), z }; },
  way(p, y0, y1) {
    ribbon(p, y0, y1, m => { const t = terrace(m), u = (m - t.m0) / (t.m1 - t.m0); return (t.kind === "L" ? 40 : t.kind === "K" ? 14 : t.kind === "C" ? 16 : 24) * (.55 + .5 * Math.sin(Math.PI * clamp(u)) ** .6) + 4; }, ["#3fc0c4", "#52ccca", "#34b2bd", "#6ad8d2"]);
    for (const t of TERRACES) {
      const y = p.y0 + t.m1 / 15000 * (p.y1 - p.y0); if (t.m1 >= 14990 || y < y0 - 30 || y > y1 + 30) continue; const c = dayStair({ T: "#cdb48a", G: "#a98f68", C: "#96623c", K: "#a89a7c", L: "#c0a878" }[t.kind], t.m1), tall = 13, w = 25, e = i => [i * w, y + lip(t, i * w)];
      for (let i = 0; i < 16; i++) { const [a, b] = [e(i), e(i + 1)], m = [(a[0] + b[0]) / 2, y + tall * (.3 + .5 * h2(i, t.m1))]; pen([a, b, m], lighter(c, .16)); pen([a, m, [a[0], a[1] + tall]], lighter(c, .02)); pen([b, m, [b[0], b[1] + tall]], lighter(c, -.18)); pen([m, [a[0], a[1] + tall], [b[0], b[1] + tall]], lighter(c, -.1)); line([a, b], lighter(c, .4), 1.1); if ((t.kind === "G" || t.kind === "C") && h2(i, t.m1) < (t.kind === "G" ? .6 : .3)) for (let k = 0; k < 4; k++) { const q = a[0] + w * (k + h2(i, k + 3)) / 4, d = 4 + 12 * h2(i + k, t.m1 + 1) ** 1.5, g = pick(["#5f9a4c", "#4d8745", "#6fae56"], h2(i, k + 7)); limb([[q, a[1] - 1], [q + 1.4, a[1] + d * .5], [q, a[1] + d]], [3, .8], g); if (t.kind === "G" && k % 2) disc(q, a[1] + d * .7, 2, pick(["#e87ab4", "#c79bff", "#ffb0a0"], h2(i, t.m1 + 5)), 5); } }
      const x = courseX(1, t.m1); falls(x, y - 9, 36, tall + 10, 6, 3); pen([[x - 24, y + tall - 1], [x + 24, y + tall - 2], [x + 30, y + tall + 7], [x - 30, y + tall + 8]], "#f4fffd", .85);
    }
  },
  things(p) {
    return scatter(p, 24, 17, 7, (x, y, r, m) => {
      const t = terrace(m), q = r(3), s = 9 + r(4) * 6, k = t.kind; if ((m - t.m0) * (p.y1 - p.y0) / 15000 < 15 || (t.m1 - m) * (p.y1 - p.y0) / 15000 < 6) return null;
      if (k === "T") return q < .32 ? thing(12, 5, () => { const w = 8 + r(5) * 5; cut(ring(9, 1, 0, 0).map(a => [a[0] * w, a[1] * w * .42]), "#fff6e0", { k: .1 }); cut(ring(9, 1, 0, -.6).map(a => [a[0] * w * .8, a[1] * w * .32]), "#3fc0cc", { k: .14 }); }) : q < .44 ? cypress(s) : q < .5 ? thing(9, 18, () => { for (const a of [-6, 0, 6]) limb([[a, 0], [a, -12 - 4 * r(a + 8)]], 2.8, "#f3ead2"); pen([[-8, -12], [2, -12], [2, -14.6], [-8, -14.6]], "#fff6e0"); }) : null;
      if (k === "G") return q < .22 ? cypress(s * .95) : q < .42 ? round(s * .82, pick(["#c79bdc", "#ff9fc0", "#5f9f4e"], r(6))) : q < .54 ? thing(6, 14, () => { round(9, "#4f9048").draw(); for (let i = 0; i < 4; i++) disc((h2(i, x) - .5) * 9, -9 - 5 * h2(i, y), 1.4, "#ff9a2a", 5); }) : q < .8 ? flowers(17, ["#ff6fb0", "#c79bff", "#ffb0a0"]) : null;
      if (k === "C") return q < .48 ? rock(s * 1.5, q < .25 ? "#9c6238" : "#c78c54") : q < .62 ? round(s * .7, "#4f8a4a") : q < .68 ? umbrella(s * .9) : null;
      if (k === "K") return q < .2 ? round(s * .7, "#8fa05a") : q < .3 ? cypress(s * .9) : q < .62 ? flowers(16, ["#ee4a2e", "#ff7a4a", "#fff3d6"]) : q < .70 ? thing(7, 14, () => { limb([[0, 0], [0, -13]], [6, 5], "#b9a486", .2); for (const v of [-5, -9]) line([[-3, v], [3, v + 1]], "#6a5844", 1.2); }) : null;
      return q < .34 ? umbrella(s) : q < .42 ? thing(8, 16, () => { cut(ring(9, 9, 0, 0, 0, .4), "#e2cfa6"); for (const a of [-5, 0, 5]) limb([[a, -1], [a, -10]], 1.8, "#fff6e0"); pen([[-7, -10], [7, -10], [0, -16]], "#e8896a"); }) : q < .5 ? flowers(16, ["#fff3d6", "#ffd0dc"]) : null;
    }, 34);
  },
};

// ---- 3. The Drowned Wood
const MIST = { hall: "#23666c", roots: "#2f5a40", village: "#2a4672", birch: "#4d6780", glade: "#3b3f7c", lotus: "#6e3f62", caps: "#56306c", lake: "#173350", shore: "#7a4c34" };
const woodAt = asked(s => wood.kindAt(s), "hall"), GLOWS = { hall: ["#8ff0d8", "#7fe8ff"], roots: ["#b8f07a", "#8ff0b0"], village: ["#ffc870", "#8fb4ff"], birch: ["#8fd8ff", "#c79bff"], glade: ["#ff9fc8", "#c79bff", "#fff0c0"], lotus: ["#ff9fc4", "#ffc0d8"], caps: ["#ff8fd0", "#c08aff", "#7fe8ff"], lake: ["#8fb4ff"], shore: ["#ffb060", "#ff9a8a"] };
const giant = (s, c = "#2b3444", leaf = "#24605c") => thing(s * .3, s * 1.5, () => { cut(ring(9, s * .42, 0, 1, 0, .3), "#0c2a34", { k: .06 }); limb([[0, 2], [-s * .03, -s * .5], [s * .03, -s * .9]], [s * .24, s * .14], c, .22); for (const e of [-1, 1]) pen([[e * s * .08, -s * .16], [e * s * .26, 3], [e * s * .02, 3]], lighter(c, e < 0 ? .05 : -.14)); disc(-s * .26, -s * .94, s * .32, leaf, 7); disc(s * .28, -s * .98, s * .3, lighter(leaf, -.08), 7); disc(0, -s * 1.2, s * .34, lighter(leaf, .05), 7); });
const mushroom = (s, c) => thing(s * .7, s * 1.3, () => { limb([[0, 1], [s * .06, -s * .8]], [s * .24, s * .16], "#d8cfe0"); glow(0, -s * .8, s * 1.4, c, .6); cut([[-s * .62, -s * .72], [-s * .32, -s * 1.12], [s * .06, -s * 1.24], [s * .4, -s * 1.08], [s * .64, -s * .72], [0, -s * .62]], c, { on: [-s * .1, -s * .92], k: .34 }); });
const blossom = (s, c) => thing(s * .3, s, () => { limb([[0, 1], [s * .1, -s * .5], [s * .02, -s * .8]], [1.8, 1], "#4a8a6a"); glow(0, -s * .76, s * .8, c, .55); cut([[-s * .26, -s * .56], [-s * .12, -s * .94], [s * .16, -s * .94], [s * .3, -s * .56], [s * .06, -s * .46]], c); });
const pad = (s, c) => thing(s * .8, 6, () => { disc(0, 0, s * .7, "#3f7a62", 8, .4); if (c) { disc(1, -2.6, s * .26, c, 6); glow(1, -3, s * .9, c, .4); } });
const woods = {
  fog: "#2a5a66",
  ground(x, y, m) { const k = woodAt(m + (noise(x * .02, y * .03) - .5) * 380), d = Math.abs(x - courseX(2, m)); return { c: mix(mix(MIST[k], air(2, m).sky[2], .42), "#0d2b38", clamp(.16 + d / 300 + (noise(x * .03, y * .03) - .5) * .5)), z: hill(x, y, 2) * .22 }; },
  way(p, y0, y1) { ribbon(p, y0, y1, () => 19, ["#ffffff", "#bfeee8", "#8fd0d8"], { alpha: .10 }); ribbon(p, y0, y1, () => 11, ["#ffffff", "#bfeee8"], { alpha: .10, key: 4 }); for (let j = Math.floor(y0 / 23); j * 23 < y1; j++) { const y = j * 23 + 9 * h2(j, 2); if (y < p.y0 || y > p.y1) continue; const m = metresAt(p, y), x = courseX(2, m) + (h2(j, 1) - .5) * 70; glow(x, y, 11, "#ffe7a0", .5); disc(x, y, 1.4, "#fff3c8", 4); } },
  things(p) {
    return scatter(p, 30, 21, 9, (x, y, r, m) => {
      const k = woodAt(m), q = r(3), s = 22 + r(4) * 14, g = pick(GLOWS[k], r(5));
      if (k === "hall") return q < .62 ? giant(s * 1.1) : q < .74 ? mushroom(9, g) : null; if (k === "roots") return q < .42 ? giant(s, "#3a3a34", "#2f6a48") : q < .72 ? thing(16, 14, () => { limb([[-15, 2], [-9, -10], [2, -13], [12, -8], [16, 2]], [4, 3], "#4a4438", .24); glow(1, -13, 9, g, .5); disc(1, -14, 1.8, g, 5); }) : q < .82 ? mushroom(8, g) : null;
      if (k === "village") return q < .44 ? thing(15, 20, () => { cut(ring(9, 16, 0, 1, 0, .3), "#132c4e", { k: .06 }); pen([[-12, 1], [-7, -13], [5, -14], [3, 2]], lighter(pick(["#96506a", "#4f7a5a", "#7a5a52"], r(6)), .1)); pen([[3, 2], [5, -14], [13, -2], [12, 2]], "#33304e"); if (r(7) < .6) { pen([[-5, -4], [-1, -4], [-1, -9], [-5, -9]], "#ffd27a"); glow(-3, -6, 11, GOLD, .6); } }) : q < .58 ? thing(3, 14, () => { line([[0, 1], [0, -11]], "#5a4a5a", 1.4); glow(0, -12, 12, GOLD, .8); disc(0, -12, 2, "#ffe7a0", 5); }) : q < .7 ? giant(s * .9) : null;
      if (k === "birch") return q < .8 ? thing(6, 36, () => { const c = pick(["#d9b862", "#c8a24e", "#b9c07a"], r(6)); limb([[0, 2], [1, -16], [-1, -30]], [2.8, 1.8], "#e6e0dc", .22); for (const v of [-7, -14, -21]) line([[-1, v], [1, v + .6]], "#4a4a5a", .9); disc(-4, -27, 6, c, 6); disc(4, -30, 5.4, lighter(c, .1), 6); disc(0, -35, 5, c, 6); }) : q < .9 ? blossom(12, g) : null;
      if (k === "glade") return q < .2 ? giant(s) : q < .72 ? blossom(14 + 12 * r(6), g) : null; if (k === "caps") return q < .7 ? mushroom(10 + 14 * r(6) ** 2, g) : null; if (k === "lotus") return q < .6 ? pad(11 + 7 * r(6), g) : null;
      if (k === "lake") return q < .16 ? pad(10, null) : q < .24 ? thing(4, 24, () => { limb([[0, 2], [2, -12], [-1, -22]], [3, 1], "#4a5468"); limb([[1, -11], [7, -18]], [2, .8], "#4a5468"); }) : q < .5 ? thing(2, 4, () => star(0, 0, 1.6, "#cfe4ff")) : null;
      return q < .3 ? giant(s * .8, "#4a3430", "#6a5a3a") : q < .6 ? thing(7, 20, () => { for (let i = 0; i < 6; i++) { const u = i * 2.2 - 5.5, l = 9 + 11 * h2(i, x), t = 3 * (h2(i, y) - .4); line([[u, 2], [u + t * .3, -l * .5], [u + t, -l]], i % 2 ? "#c08a4a" : "#a8743c", .9); if (i % 2) limb([[u + t, -l + 1], [u + t * 1.1, -l - 4]], [2, 1.6], "#7a4a2e"); } }) : null;
    }, 25);
  },
};

// ---- 4. Lantern City
const cityLook = m => { try { const l = city.look(clamp(m, 1, 14999) * U); let best = "back"; for (const k in l) if (l[k] > (l[best] ?? 0)) best = k; return best; } catch { return "back"; } };
const ROOFS = { sleep: "#2c3260", market: "#5a2f4a", back: "#28305c", grand: "#43305e", glass: "#5a2f38", garden: "#24504e", opera: "#5a2850", harbour: "#2f3570", heart: "#5e3a44" }, CANAL = { sleep: 15, market: 17, back: 13, grand: 27, glass: 17, garden: 30, opera: 27, harbour: 58, heart: 34 };
const WALLS = { sleep: ["#4c4a86", "#5b5f96", "#6a4a78"], market: ["#d98a4a", "#b9506a", "#3f8a86", "#c9a24a", "#5b6fae"], back: ["#4c5a94", "#7a4a6e", "#8a5a4a", "#3f6a78"], grand: ["#e2d0b0", "#d9a878", "#b9708a", "#c9bcd8"], glass: ["#9a4f3c", "#b0603f", "#8a4a4e"], garden: ["#b9708a", "#5b7fae", "#c9a24a"], opera: ["#c9a88a", "#b9506a", "#8a5a9a"], harbour: ["#a85a3f", "#8a4a3e", "#5b6fae"], heart: ["#e2d0b0", "#d98a5a", "#b9506a"] };
const canal = m => { let w = 0, n = 0; for (const d of [-160, -60, 60, 160]) { w += CANAL[cityLook(m + d)]; n++; } return w / n; };
const cities = {
  fog: "#4a4070",
  ground(x, y, m) { const k = cityLook(m + (noise(x * .03, y * .03) - .5) * 160); return { c: mix(ROOFS[k], "#1c2048", noise(x * .03, y * .03) * .5), z: hill(x, y, 3) * .4 }; },
  way(p, y0, y1) {
    ribbon(p, y0, y1, m => canal(m) + 6, ["#8a80a8", "#7a7098", "#9a90b4"]); ribbon(p, y0, y1, canal, ["#28407e", "#2c4a8a", "#243872", "#35508e"], { key: 3 });
    for (let j = Math.floor(y0 / 5); j * 5 < y1; j++) { const y = j * 5; if (y < p.y0 || y > p.y1) continue; const m = metresAt(p, y), k = cityLook(m), w = canal(m), much = { sleep: .25, back: .3, garden: .5 }[k] ?? .95; if (h2(j, 1) > much) continue; const x = courseX(3, m) + (h2(j, 2) - .5) * 1.7 * w, l = 2 + 4 * h2(j, 3); line([[x - l, y], [x + l, y]], pick(k === "garden" ? ["#9ff0d8", "#ffd98a"] : ["#ffb54a", "#ffd98a", "#ff7a5a", "#ff9ab0"], h2(j, 4)), 1.3, .75); }
  },
  things(p) {
    const out = [], row = 27; for (let j = Math.ceil((p.y0 + 26) / row); j * row < p.y1; j++) {
      const y = j * row; let x = 3; for (let i = 0; x < WIDE - 6; i++) {
        const r = n => h2(i * 5.3 + j * 11, n * 3.7 + j), m = metresAt(p, y), k = cityLook(m), w = ({ grand: 21, heart: 21, opera: 21, harbour: 20 }[k] ?? 15.5) * (.9 + .25 * r(1)), cx = x + w / 2; x += w + (r(2) < .16 ? 9 : .6); const d = Math.abs(cx - courseX(3, m)), c = canal(m) + 7;
        if (k === "garden" && r(3) < .72) { if (r(4) < .75 && free(p, cx, y, 7, 20, c + 2)) { const o = r(5) < .7 ? round(11, pick(["#3f8a5a", "#4f9a6a", "#e88ab0"], r(6))) : blossom(13, "#9ff0d8"); out.push({ y, up: 24, down: 6, draw: () => at(cx, y, 1, o.draw) }); } continue; }
        const h = (k === "back" ? 21 : k === "harbour" ? 16 : 19) + 9 * r(4); if (!free(p, cx, y, w * .42, h + w * .4, c)) continue;
        const wall = pick(WALLS[k], r(5)), lit = { sleep: .18, back: .3, garden: .5 }[k] ?? .8, near = d < c + 24; out.push({ y, up: h + w * .6 + 4, down: 8, draw: () => { if (k === "glass" && r(6) < .4) { box(cx, y, w, h * .6, wall, 3); pen([[cx - w * .3, y], [cx - w * .3, y - 6], [cx, y - 11], [cx + w * .3, y - 6], [cx + w * .3, y]], "#ffb54a"); glow(cx, y - 5, 15, "#ff8a3a", .8); return; } facade(cx, y, w, h, wall, { lit, key: i * 3 + j, roof: Math.floor(r(7) * 3), rows: h > 24 ? 3 : 2 }); if (k === "market" && near) pen([[cx - w * .5, y - 7], [cx + w * .3, y - 7], [cx + w * .36, y - 3.4], [cx - w * .58, y - 3.4]], pick(["#f0503a", "#ffc545", "#35b7b0"], r(8))); } });
      }
    }
    for (let y = p.y0 + 12; y < p.y1 - 6; y += 15) { const j = Math.round(y), m = metresAt(p, y), k = cityLook(m), w = canal(m); if (k === "sleep" && h2(j, 5) < .7 || k === "back" && h2(j, 5) < .5) continue; for (const e of [-1, 1]) { const x = courseX(3, m) + e * (w + 3) * 1.04, c = pick(["#ffb54a", "#ffd27a", "#ff7a5a", k === "opera" ? "#ff8fb0" : "#ffe0a0"], h2(j, e + 3)); out.push({ y, up: 20, down: 14, draw: () => { glow(x, y - 4, 13, c, .7); cut([[x - 2, y - 6.6], [x + 2, y - 6.6], [x + 2.6, y - 3], [x, y - .6], [x - 2.6, y - 3]], c, { k: .2 }); } }); }
      if (k === "harbour" && h2(j, 9) < .5) { const e = h2(j, 10) < .5 ? -1 : 1, x = courseX(3, m) + e * w * .62, c = pick(["#6a3f4e", "#3f4a80", "#8a5a3a"], h2(j, 11)); out.push({ y, up: 34, down: 8, draw: () => at(x, y, 1, () => { for (const [a, b] of [[-6, 24], [5, 28]]) { line([[a, -4], [a, -b]], "#2c2438", 1.4); line([[a - 5, -b * .7], [a + 5, -b * .7]], "#2c2438", 1.1); } cut([[-17, -8], [-9, -5], [9, -5], [18, -9], [12, 3], [-12, 3]], c, { k: .36 }); for (const a of [-7, -1, 5]) pen([[a, -1], [a + 2.6, -1], [a + 2.6, -3.4], [a, -3.4]], "#ffd27a"); }) }); }
      if ((k === "grand" || k === "opera" || k === "heart" || k === "harbour") && h2(j, 12) < .10) { const x = 34 + 332 * h2(j, 13), c = pick(["#ff9a4a", "#ff7ab0", "#8fe0ff", "#ffd45e"], h2(j, 14)); if (free(p, x, y - 16, 18, 36, 0)) out.push({ y, up: 60, down: 0, draw: () => { glow(x, y - 34, 26, c, .4); for (let i = 0; i < 11; i++) { const a = i * .571, l = 11 + 5 * h2(i, j); pen([[x + Math.cos(a) * 4, y - 34 + Math.sin(a) * 4], [x + Math.cos(a + .08) * l, y - 34 + Math.sin(a + .08) * l], [x + Math.cos(a - .08) * l, y - 34 + Math.sin(a - .08) * l]], c); } } }); } }
    return out;
  },
};

// ---- 5. The Deep: asleep on the left page, awake on the right one
const deepAt = asked(s => { const m = s / U; let k = "street"; for (const [a, b] of deep.STRETCHES) if (m >= a) k = b; return k; }, "blue");
const FLOOR = { street: ["#2f4f74", "#28466a"], kelp: ["#3f8a72", "#34786a"], reef: ["#5f8fa4", "#4f7c94"], blue: ["#1c5a9a", "#164a86"], canyon: ["#2b3078", "#232762"], ships: ["#235443", "#1c4639"], meadow: ["#23387e", "#1c2c68"], ruins: ["#642c48", "#52233c"], vents: ["#4c2622", "#3c1d1d"], bones: ["#343a66", "#2a2f56"], ice: ["#3f9ed0", "#2f86bc"], crevasse: ["#7fcbe8", "#5fb4da"] };
const AWAKE = { ...FLOOR, reef: ["#a24fae", "#7a4a9e"], kelp: ["#86a83e", "#5f9450"], ships: ["#2c626a", "#26545e"], ruins: ["#a99762", "#8f8258"], meadow: ["#2f62b0", "#2a4e96"], canyon: ["#4f3f9a", "#3f3482"], blue: ["#2f92d0", "#2478b8"], vents: ["#5a2a3a", "#44223a"] };
const kelp = (s, c) => thing(7, s * 1.15, () => { for (let i = -1; i < 2; i++) { const pts = Array.from({ length: 7 }, (_, j) => [i * 5 + Math.sin(j * .8 + i * 2) * 2.4, 2 - j * s * (1 - Math.abs(i) * .16) / 6]); line(pts, lighter(c, -.18), 1.1); pts.slice(1).forEach(([a, b], j) => { const e = (j + i) % 2 ? 1 : -1, l = 6.4 - j * .5; pen([[a, b + 1.6], [a + e * l * .6, b - 1.4], [a + e * l, b - 4.6], [a + e * l * .3, b - 2.6]], lighter(c, e * -.1 + i * -.05)); }); } });
const coral = (s, c, k) => thing(s * .7, s, () => { if (k < .45) for (const [a, l] of [[-.7, .8], [-.2, 1.1], [.3, 1], [.8, .7]]) limb([[0, 1], [Math.sin(a) * s * .4, -s * .45], [Math.sin(a) * s * l, -Math.cos(a) * s * l]], [s * .2, s * .1], c); else if (k < .75) { limb([[0, 1], [0, -s * .6]], s * .15, lighter(c, -.2)); cut([[-s * .7, -s * .6], [-s * .26, -s * .86], [s * .36, -s * .82], [s * .7, -s * .54], [0, -s * .46]], c, { k: .34 }); } else disc(0, -s * .3, s * .5, c, 7, .8); });
const jelly = (s, c) => thing(s, s * 1.4, () => { glow(0, -s, s * 2, c, .6); for (let i = -2; i < 3; i++) line([[i * s * .3, -s * .8], [i * s * .36 + 1.4, -s * .2], [i * s * .3, s * .5]], c, .9, .7); cut([[-s, -s * .8], [-s * .7, -s * 1.4], [0, -s * 1.7], [s * .7, -s * 1.4], [s, -s * .8], [0, -s * .7]], c, { k: .36 }); });
const deeps = {
  fog: "#0f2a4e",
  ground(x, y, m, p) { const up = p.page === 1, k = deepAt(m + (noise(x * .02, y * .03) - .5) * 260), d = Math.abs(x - (p.floor ? 200 : courseX(4, m))); let c = mix(mix(...(up ? AWAKE : FLOOR)[k], noise(x * .04, y * .04)), air(4, m).sky[1], up ? .16 : .30); const n = noise(x * .06, y * .06); if (k === "meadow" && n > .60) c = up ? "#5fd0f0" : "#3f7ae0"; if (k === "vents" && Math.abs(n - .5) < .03) c = up ? "#ffa03a" : "#d06a2c"; if (k === "reef" && up && n > .6) c = "#e06ab0"; return { c: mix(c, "#081430", up ? .12 * smooth(12000, 8000, m) + d / 1400 : .12 + .42 * smooth(1700, 5400, m) + d / 1100), z: hill(x, y, 4) * .5 }; },
  way(p, y0, y1) { if (p.page) { ribbon(p, y0, y1, () => 15, ["#fff3d6", "#ffe9b8", "#cfeaf4"], { alpha: .16 }); ribbon(p, y0, y1, () => 7, ["#fff3d6", "#ffe9b8"], { alpha: .22, key: 5 }); } else ribbon(p, y0, y1, () => 13, ["#8fc8f0", "#6fb0e0"], { alpha: .16 }); for (let j = Math.floor(y0 / 13); j * 13 < y1; j++) { const y = j * 13; if (y < p.y0 || y > p.y1) continue; const x = courseX(4, metresAt(p, y)) + (h2(j, 1) - .5) * 60, r = 1 + 2.4 * h2(j, 2) ** 2; line(ring(8, r, x, y).concat([[x, y - r]]), "#bfe8fa", .8, .6); } },
  things(p) {
    const up = p.page === 1; return scatter(p, 27, 19, 6, (x, y, r, m) => {
      const k = deepAt(m), q = r(3), s = 14 + r(4) * 12;
      if (k === "street") return q < .62 ? thing(10, 34, () => at(0, 2, 1, () => facade(0, 0, 16, 22 + 8 * r(5), pick(["#7a5a72", "#4f7a5a", "#4c6a9a", "#8a7a4a"], r(6)), { lit: .12, key: x, roof: Math.floor(r(7) * 3), rows: 2 }), false, (r(8) - .5) * .4)) : q < .74 ? thing(4, 10, () => { glow(0, -5, 12, "#ffb54a", .8); disc(0, -5, 2.6, "#ffd27a", 6); }) : null;
      if (k === "kelp") return q < .72 ? kelp(s * 1.5, up ? "#c0c83f" : "#4f9f6a") : null; if (k === "reef") return q < .7 ? coral(s * .9, up ? pick(["#ff6a8a", "#ff9a4a", "#3fd0c0", "#d86af0", "#ffd04a"], r(5)) : pick(["#8fa4b4", "#7f98aa", "#9cb0b4"], r(5)), r(6)) : null;
      if (k === "blue") return q < .16 ? rock(s * 1.6, up ? "#2f6ea8" : "#1f4a80") : q < .34 ? thing(9, 10, () => { for (let i = 0; i < 4; i++) fish((h2(i, x) - .5) * 20, -4 - 8 * h2(i, y), .09, "#8fd0ff"); }) : null; if (k === "canyon") return q < .4 ? thing(s * .5, s * 1.9, () => cut([[-s * .5, 3], [-s * .34, -s], [-s * .06, -s * 1.8], [s * .2, -s * 1.1], [s * .5, 3]], up ? "#5a4aa0" : "#343a86", { k: .4 })) : q < .62 ? jelly(5 + 4 * r(5), pick(["#f08ad8", "#8ff0dc", "#c79bff"], r(6))) : null;
      if (k === "ships") return q < .2 ? thing(18, 34, () => at(0, 0, 1, () => { line([[-5, -5], [-7, -28]], "#4a3f4a", 1.8); line([[7, -5], [8, -23]], "#4a3f4a", 1.6); line([[-13, -20], [0, -21]], "#4a3f4a", 1.2); cut([[-18, -10], [-12, -5], [10, -5], [17, -12], [13, 4], [-13, 4]], up ? "#8a4a38" : "#5a3f46", { k: .36 }); if (up) for (const a of [-7, 0, 7]) { glow(a, -1, 7, GOLD, .9); disc(a, -1, 1.4, "#ffe7a0", 5); } }, false, (r(5) - .5) * .5)) : q < .36 ? thing(8, 12, () => { for (let i = 0; i < 4; i++) limb([[i * 5 - 9, 3], [i * 5 - 11, -7 - 4 * h2(i, x)]], [1.8, 1], "#6a5a5a"); }) : q < .48 ? kelp(s * .8, "#3f8a6a") : null;
      if (k === "meadow") return q < .62 ? thing(6, s, () => { const c = pick(up ? ["#bff4ff", "#d8c8ff", "#ffffff"] : ["#6fb8f0", "#9a8af0"], r(5)); glow(0, -s * .4, s * .8, c, .4); for (let i = -2; i < 3; i++) limb([[0, 1], [i * s * .14, -s * .5], [i * s * .26, -s * (.9 - Math.abs(i) * .14)]], [1.7, .6], c); }) : null; if (k === "ruins") return q < .5 ? thing(5, 26, () => { const h = 10 + 14 * r(5), c = up ? "#d8d8dc" : "#8a94b0"; limb([[0, 2], [0, -h]], 5, c, .2); box(0, -h, 8, 2.6, c, 2); if (up && r(6) < .4) { glow(0, -h - 5, 12, "#ffa04a", .9); pen([[-3, -h - 3], [3, -h - 3], [0, -h - 9]], "#ffc86a"); } }) : null;
      if (k === "vents") return q < .4 ? thing(6, 30, () => { const h = 12 + 8 * r(5); for (let i = 0; i < 4; i++) disc(2 * Math.sin(i * 2), -h - 4 - i * 5, 2.6 + i * .9, up ? "#8a5a5a" : "#4a3f50", 6); cut([[-5, 3], [-3.4, -h], [3, -h], [5.6, 3]], "#40303c", { k: .4 }); glow(0, -h, 12, "#ff8a3a", up ? .95 : .5); pen([[-3.2, -h], [3, -h], [2, -h + 3], [-2, -h + 3]], up ? "#ffc04a" : "#c0603a"); }) : null;
      if (k === "bones") return q < .16 ? thing(8, 18, () => limb([[-4, 3], [-7, -8], [0, -16]], [2.4, 1], "#b9b4a4")) : null; if (k === "ice" || k === "crevasse") return q < .42 ? thing(s * .5, s * 1.4, () => cut([[-s * .5, 2], [-s * .4, -s * .7], [0, -s * 1.3], [s * .36, -s * .8], [s * .5, 2]], pick(["#a8e0f4", "#7fcbe8", "#cfeefa"], r(5)), { k: .4 })) : q < .5 ? jelly(5, "#dff4ff") : null; return null;
    });
  },
};

// ---- 6. The White: twilight and night until the truth is told, and then the sun
const SNOW = [[0, "#b7a5cf"], [900, "#dbb6c6"], [1650, "#8f94ba"], [2350, "#a48ab6"], [2900, "#5f6a9e"], [3500, "#356a80"], [4200, "#3f8094"], [4700, "#8fcfe6"], [5200, "#deb6d0"], [5900, "#dcc6da"], [6350, "#9fb0d8"], [6800, "#62b2d2"], [7300, "#6f68a8"], [8200, "#4d6296"], [9100, "#34476f"], [10300, "#33456e"], [10700, "#6a5580"], [11050, "#d98f86"], [11600, "#efbf9c"], [12200, "#ecd2c0"], [12800, "#d6dbe4"], [13500, "#cbdfee"], [14200, "#e9cdc2"], [14900, "#f2b28e"], [15000, "#f2b28e"]];
const whiteAt = asked(s => white.kindAt(s), "snow");
const snow = "#f7f9ff", foot = s => shade(0, 1, s * .7, "#33466a", .25);
/** Ice, never twice the same: a table, a peak, an arch, split slabs, a low wedge, or crumbs. r picks one. */
function berg(s, c, r) {
  if (r < .20) return thing(s * .62, s * .8, () => { foot(s); cut([[-s * .56, 2], [-s * .46, -s * .52], [s * .40, -s * .60], [s * .58, -s * .1], [s * .54, 2]], c, { on: [-s * .1, -s * .3], k: .4 }); pen([[-s * .46, -s * .52], [-s * .2, -s * .68], [s * .24, -s * .73], [s * .40, -s * .60], [s * .06, -s * .5]], snow); });
  if (r < .44) return thing(s * .5, s, () => { foot(s); cut([[-s * .5, 1], [-s * .36, -s * .42], [-s * .06, -s], [s * .2, -s * .62], [s * .46, -s * .3], [s * .54, 1]], c, { on: [-s * .04, -s * .44], k: .44 }); pen([[-s * .06, -s], [-s * .22, -s * .66], [-s * .05, -s * .72], [s * .02, -s * .58], [s * .11, -s * .80]], snow); });
  if (r < .56) return thing(s * .66, s * .72, () => { foot(s); limb([[-s * .5, 2], [-s * .44, -s * .36], [-s * .12, -s * .58], [s * .24, -s * .52], [s * .46, -s * .26], [s * .52, 2]], [s * .34, s * .26, s * .2, s * .2, s * .24, s * .3], c, .4); line([[-s * .46, -s * .46], [-s * .13, -s * .67], [s * .27, -s * .61]], snow, s * .08); });
  if (r < .76) return thing(s * .6, s * .9, () => { foot(s); for (const [a, b, w, t] of [[-.26, .82, .3, .10], [.12, .60, .34, .22], [.40, .36, .28, .3]]) { cut([[(a - w / 2) * s, 2], [(a - w * .3 + t * .4) * s, -b * s], [(a + w * .36 + t) * s, -b * s * .84], [(a + w / 2) * s, 2]], c, { k: .5 }); line([[(a - w * .3 + t * .4) * s, -b * s], [(a + w * .36 + t) * s, -b * s * .84]], snow, 1.6); } });
  if (r < .90) return thing(s * .8, s * .4, () => { foot(s); cut([[-s * .8, 2], [-s * .3, -s * .20], [s * .3, -s * .40], [s * .62, -s * .14], [s * .8, 2]], c, { on: [s * .1, -s * .1], k: .4 }); pen([[-s * .8, 2], [-s * .3, -s * .20], [s * .3, -s * .40], [-s * .1, -s * .08]], snow); });
  return thing(s * .6, s * .2, () => { for (let i = 0; i < 4; i++) { const a = (i - 1.5) * s * .3, b = s * (.10 + .12 * h2(i, s)); cut([[a - b, 2 + i % 2 * 3], [a - b * .5, -b], [a + b * .8, -b * .7], [a + b, 3]], c, { k: .5 }); } });
}
/** A wave that froze as it broke. */
const breaker = (s, c, flip) => thing(s * .8, s * 1.05, () => at(0, 0, s, () => { cut([[-.8, .12], [-.72, -.4], [-.34, -.86], [.24, -.98], [.68, -.74], [.36, -.70], [.10, -.46], [.16, .12]], c, { on: [-.3, -.4], k: .5 }); for (let i = 0; i < 4; i++) pen([[.14 + i * .15, -.76 + i * .02], [.24 + i * .15, -.75 + i * .02], [.19 + i * .15, -.46 + .10 * (i % 2)]], "#e8fbff"); limb([[-.66, -.52], [-.34, -.90], [.22, -1.02], [.66, -.78]], [.07, .15, .15, .06], snow, .1); line([[-.6, .02], [-.44, -.44], [-.12, -.72]], lighter(c, .5), .045); }, flip));
/** Far away: mountains of snow in the colour of the light. */
const ridge = (s, c) => thing(s * 1.1, s * .8, () => { cut([[-s * 1.1, 3], [-s * .62, -s * .34], [-s * .34, -s * .22], [s * .02, -s * .78], [s * .36, -s * .36], [s * .6, -s * .5], [s * 1.1, 3]], c, { on: [-s * .02, -s * .22], k: .36 }); });
const whites = {
  fog: "#b9bcd8",
  ground(x, y, m) { const k = whiteAt(m), c = along(SNOW, m), n = noise(x * .04, y * .05), clear = smooth(9100, 9500, m) * smooth(10450, 10200, m) + smooth(3750, 3880, m) * smooth(4180, 4050, m); let o = mix(c, "#ffffff", .34 * n); if (k === "glass") o = mix(o, mix(c, "#12305a", .62), clamp(.25 + n * .9)); return { c: mix(o, "#152c54", clamp(clear) * .72), z: hill(x, y, 5) * (k === "waves" ? 1.1 : .6) }; },
  way(p, y0, y1) { ribbon(p, y0, y1, () => 15, ["#12305a", "#2a5a8a", "#1c4474"], { alpha: .20 }); const w = Math.floor(y0 / 8); for (const e of [-4.2, 4.2]) { const pts = []; for (let j = w - 1; j * 8 < y1 + 9; j++) { const y = clamp(j * 8, p.y0, p.y1); pts.push([courseX(5, metresAt(p, y)) + e, y]); } line(pts, "#ffffff", 1.3, .85); }
    for (let j = Math.floor(y0 / 24) - 1; j * 24 < y1 + 24; j++) { const y = j * 24; if (y < p.y0 || y > p.y1 || whiteAt(metresAt(p, y)) !== "glass" || h2(j, 1) < .3) continue; let a = [WIDE * h2(j, 2), y]; const pts = [a]; for (let i = 0; i < 4; i++) pts.push(a = [a[0] + (h2(j, i + 3) - .5) * 80, a[1] + (h2(j, i + 8) - .3) * 26]); line(pts, "#d8f0fa", 1.1, .6); } },
  things(p) {
    return scatter(p, 28, 20, 12, (x, y, r, m) => {
      const k = whiteAt(m), q = r(3), s = 14 + r(4) * 14, quiet = m > 9150 && m < 10500, sky = m > 9000 && m < 10600 ? "#5f86b0" : "#8fd0e8"; if (quiet) return q < .5 ? thing(5, 6, () => { for (let i = 0; i < 4; i++) line([[i * 2.4 - 4, 1], [i * 2.4 - 3.4, -5]], "#dfe8f8", .9, .7); line([[-6, -1], [6, -3.4]], "#dfe8f8", .9, .7); }) : null;
      const ice = mix(["#6fc0de", "#8fd0e8", "#a9d8ee", "#5aa8d0"][Math.floor(r(9) * 4)], along(SNOW, m), .18 + .2 * r(10)), clump = noise(x * .014 + 5, y * .018);      // they stand in groups, with open snow between
      if (k === "waves") return q < .34 ? breaker(13 + 11 * r(4), ice, r(5) < .5) : q < .40 ? berg(s * .7, ice, .8 + .2 * r(6)) : null; if (k === "bergs") return q < .34 + .3 * clump ? berg(18 + 24 * r(4) ** 1.6, ice, r(6)) : null; if (k === "ridges") return q < .16 + .5 * clump ? thing(15, 24, () => { const n = 2 + Math.floor(3.4 * r(5)), e = r(6) < .5 ? -1 : 1; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 7, b = 7 + 17 * h2(i, x) ** 1.5, w = 5 + 6 * h2(i, y), t = e * (1 + 8 * h2(i, x + y)); cut([[a - w / 2, 3], [a - w * .3 + t, -b], [a + w * .3 + t, -b * (.7 + .3 * h2(i, y + 2))], [a + w * .6, 3]], mix(ice, "#ffffff", .25 * h2(i, 4)), { k: .46 }); } }) : null;
      if (k === "needles") return q < .66 ? thing(8, 28, () => { for (const [a, b, c] of [[-.4, 16, 0], [0, 25, 1], [.36, 18, 2], [.7, 11, 0]]) limb([[a * 5, 2], [a * 5 + Math.sin(a) * b * .6, -b]], [3.8, .4], ["#a8dcf0", "#cfe8fa", "#c0a8e4"][c], .24); }) : null; if (k === "flowers") return q < .66 ? thing(9, 18, () => { const c = pick(["#ff9fc0", "#c79bdc", "#8fd8e0"], r(5)); for (let i = -2; i < 3; i++) { const e = [Math.sin(i * .5) * 15, -Math.cos(i * .5) * 15]; limb([[0, 2], [e[0] * .5, e[1] * .6], e], [1.8, .8], c); for (const t of [.6, .85]) line([[e[0] * t - 2.6, e[1] * t - 1.6], [e[0] * t, e[1] * t + 1], [e[0] * t + 2.6, e[1] * t - 1.6]], lighter(c, .25), 1); } }) : null;
      if (k === "harbour") return q < .36 ? thing(10, 18, () => { const c = pick(["#c94f4a", "#e6b848", "#3f9aa0", "#efe0cc"], r(5)); box(-1, 2, 13, 10, c, 4); cut([[-9, -7], [6, -7], [9, -9], [2, -16], [-4, -16]], "#f6f8ff"); pen([[-5, -1], [-1, -1], [-1, -5], [-5, -5]], "#ffd98a"); glow(-3, -3, 9, GOLD, .7); }) : q < .5 ? thing(17, 32, () => { line([[-5, -4], [-8, -27]], "#4a3f4a", 1.8); line([[6, -4], [6, -24]], "#4a3f4a", 1.6); line([[-14, -19], [-1, -20]], "#e8ecfa", 2); cut([[-17, -9], [-11, -5], [10, -5], [17, -10], [12, 3], [-13, 3]], "#6a4a44", { k: .36 }); pen([[-17, -9], [-11, -6], [10, -6], [17, -10], [10, -8], [-11, -8]], "#ffffff"); }) : null;
      if (k === "yard") return q < .5 ? thing(12, 18, () => at(0, 0, 1, () => { const c = pick(["#a8503c", "#4a6a9a", "#c9a45a", "#5f8a7a", "#8a6a4a"], r(5)); cut([[-12, -7], [-6, -4], [6, -4], [12, -7], [8, 2], [-8, 2]], c, { k: .36 }); line([[-8, -2], [-9, -13]], "#5a4a42", 1.2); glow(-9, -14, 9, GOLD, .9); disc(-9, -14, 1.6, "#ffe7a0", 5); }, false, (r(6) - .5) * .7)) : null;
      if (clump > .58) return q < .5 ? berg(12 + 20 * r(4) ** 2, mix(ice, sky, .5), r(6)) : null; return q < .05 ? ridge(20 + 12 * r(4), mix(along(SNOW, m), "#ffffff", .3)) : q < .10 ? berg(10 + 6 * r(4), ice, .7 + .3 * r(6)) : null;
    });
  },
};

// ---- 7. The Storm: clouds are the ground here, the walls and the halls. All its colours are its own light, by the metre
const stormAt = asked(s => storm.kindAt(s), "sea"), LONG = [[13230, 13800], [14080, 14580]];           // on top of it: a wood of ice needles, and a field of feathers
const lit = m => { const a = air(6, m); return [lighter(mix(a.sky[0], a.sky[1], .55), .12), a.belly ?? lighter(a.sky[1], -.3)]; };
/** A wall of cloud along pts, [[x, foot, height], ...]: one piece of cloth in soft folds, light on its shoulders and dark at its foot. */
function curtain(pts, c, dark, key) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [p, q] = [pts[i], pts[i + 1]], up = (o, t) => [o[0], o[1] - o[2] * t], face = q[2] - p[2], v = clamp(.46 + face * .05 + (i % 2 ? .13 : -.09) + .10 * (h2(i, key) - .5)), a = .50 + .12 * h2(i, key + 1), b = .50 + .12 * h2(i + 1, key + 1);
    const low = mix(dark, c, v * .62), mid = mix(dark, c, clamp(v + .18)), high = lighter(c, .06 + .30 * v); pen([up(p, 0), up(q, 0), up(q, b), up(p, a)], low); pen([up(p, a), up(q, b), up(q, .84)], mid); pen([up(p, a), up(q, .84), up(p, .84)], lighter(mid, .07)); pen([up(p, .84), up(q, .84), up(q, 1), up(p, 1)], high);
  }
}
const anvil = (s, c, dark) => thing(s * .8, s, () => { pillar(0, 3, s * .72, s * .26, c, dark, 4); cut([[-s * .84, -s * .66], [-s * .62, -s * .84], [s * .04, -s * .95], [s * .66, -s * .82], [s * .88, -s * .64]], lighter(c, .12), { on: [-s * .1, -s * .74], k: .22 }); pen([[-s * .84, -s * .66], [s * .88, -s * .64], [s * .3, -s * .54], [-s * .3, -s * .55]], dark); });
const heap = (s, c, dark, key) => thing(s * 1.1, s * .9, () => cloud(0, 3, s, c, 5, key, dark));
const plume = (s, c, e, key) => thing(s * .5, s, () => { const q = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [e * s * (.06 * t + .78 * t ** 2.4), -s * Math.sin(t * 2.0) * .98]; }); limb(q, [2, .5], c); q.slice(2).forEach(([a, b], i) => { for (const f of [0, .5]) { const l = s * (.13 + .15 * h2(i + f, key)); line([[a + f * 3 * e, b], [a + e * l * .3 + f * 3 * e, b + l]], lighter(c, i % 2 ? .25 : -.05), 1.3, .85); } }); });
const storms = {
  fog: "#9a90b8",
  ground(x, y, m) {
    const k = stormAt(m), [c, dark] = lit(m), n = fbm(x * .02 + 4, y * .024), roll = k === "sea" || k === "gates" || k === "rain" ? .16 * Math.sin((y + 22 * noise(x * .02, y * .01)) / 5.4) : 0; let o = mix(dark, c, clamp(n * 1.9 - .36 + roll));
    if (k === "eye") o = lighter(o, Math.floor((Math.abs(x - courseX(6, m)) + 24 * noise(x * .02, y * .03)) / 19) % 2 ? .16 : -.06); if (k === "wall" || k === "hollow") o = mix(o, dark, .45); if (k === "rain") o = mix(o, "#33506c", .62 * smooth(.52, .60, noise(x * .026 + 3, y * .03)));
    return { c: o, z: n * 7 };
  },
  way(p, y0, y1) { ribbon(p, y0, y1, () => 13, ["#fff6e0", "#ffe9c0"], { alpha: .16 }); ribbon(p, y0, y1, () => 4.6, ["#fff6e0", "#ffe9b8", "#ffd98a"], { alpha: .7, key: 6 }); },
  things(p) {
    const out = scatter(p, 40, 25, 4, (x, y, r, m) => {
      const k = stormAt(m), [c, dark] = lit(m), q = r(3), s = 15 + 15 * r(4), key = Math.round(x * 3 + y);
      if (k === "gates" || k === "wall") return null; if (k === "sea") return q < .56 ? heap(s * 1.25, lighter(c, .08), dark, key) : q < .68 ? anvil(26 + 18 * r(5), c, dark) : null;
      if (k === "keepers") return q < .24 ? thing(13, 44, () => { const l = [9, 14, 8, 12]; for (let i = 0; i < 4; i++) cut(ring(9, l[i], 0, 1 - i * 7.6, 0, .42), i % 2 ? c : lighter(c, .1), { on: [-3, -1 - i * 7.6], k: .34 }); at(0, -26, 1, hut(12, "#d8875a", "#3f8a86").draw); }) : q < .34 ? anvil(22 + 12 * r(5), c, dark) : q < .58 ? heap(s * .8, c, dark, key) : null;
      if (k === "rain") return q < .5 ? thing(s, s * 1.6, () => { for (let i = 0; i < 6; i++) pen([[-s * .8 + i * s * .28, -s * .62], [-s * .66 + i * s * .28, -s * .62], [-s * .76 + i * s * .28, 5], [-s * .94 + i * s * .28, 5]], "#e4ecff", .16 + .1 * (i % 2)); cloud(0, -s * .62, s * .92, c, 5, key, mix(dark, "#2c2c5a", .25)); }) : null;
      if (k === "hollow") return q < .62 ? thing(12, 70, () => { pillar(0, 6, 66, 13, mix(c, dark, .3), mix(dark, "#141a44", .35), 6); }) : null;
      if (k === "lost") return q < .22 ? heap(s * .8, c, dark, key) : q < .40 ? thing(6, 14, () => { const o = pick(["#d8405a", "#ffc545", "#35b7b0", "#fff6e6", "#8d79d6"], r(5)); line([[0, -4], [2, 2], [0, 6]], "#f3ead8", .8); if (r(6) < .5) cut([[-5, -9], [0, -15], [5, -9], [0, -4]], o, { k: .4 }); else disc(0, -9, 5, o, 8, 1.1); }) : null; if (k === "eye") return q < .34 ? heap(s, lighter(c, .2), dark, key) : null;
      if (m > LONG[0][0] && m < LONG[0][1]) return q < .74 ? thing(8, 30, () => { for (let i = 0; i < 5; i++) { const u = (i - 2) * 3.4, h = 12 + 18 * h2(i, key); limb([[u * .5, 3], [u + 3 * (h2(i, key + 1) - .5), -h]], [3.4, .3], i % 2 ? "#e6f0ff" : "#a9c0f0", .3); } }) : null; if (m > LONG[1][0] && m < LONG[1][1]) return q < .70 ? plume(22 + 16 * r(5), lighter(c, .5), r(6) < .5 ? -1 : 1, key) : null;
      return q < .12 ? heap(s * .8, lighter(c, .3), dark, key) : q < .2 ? thing(7, 14, () => { for (let i = -2; i < 3; i++) limb([[0, 2], [i * 2.6, -7 - 6 * h2(i, key)]], [1.7, .3], "#eaf2ff"); }) : null;
    }, 22);
    // the canyons and the tunnels: walls of cloud on both sides, one behind the other
    for (let j = Math.ceil((p.y0 + 10) / 21); j * 21 < p.y1 - 4; j++) {
      const y = j * 21, m = metresAt(p, y), k = stormAt(m); if (k !== "gates" && k !== "wall") continue; const [c, dark] = lit(m), tunnel = k === "wall", mid = courseX(6, m), tint = tunnel ? mix(c, dark, .30) : lighter(c, .06);
      for (const e of [-1, 1]) {
        const close = (tunnel ? 32 : 45) + 7 * h2(j, e + 9); let run = []; const done = () => { if (run.length > 3) { const q = run.sort((a, b) => a[0] - b[0]); q[0][2] *= .55; q.at(-1)[2] *= .55; const key = j * 7 + e; out.push({ y, up: 62, down: 6, draw: () => curtain(q, tint, dark, key) }); } run = []; };
        for (let i = 0; ; i++) { const x = mid + e * (close + i * 8); if (x < -8 || x > WIDE + 8) break; const far = Math.min(1, .5 + i * .16), h = far * ((tunnel ? 25 : 19) + 22 * noise(x * .027 + j * 5, e + j) + 4.5 * Math.abs(Math.sin(i * .9 + j))); if (i * 8 + close < 400 && !free(p, clamp(x, 5, WIDE - 5), y, 5, h, 10)) { done(); continue; } run.push([x, y + 3 * h2(i, j), h]); } done();
      }
    }
    // arches over the way, and strings of lamps through the hall
    let last = 1e9; for (const q of storm.ARCHES ?? []) { if (stormAt(q.s / U) !== "gates") continue; const m = q.s / U, y = p.y1 - m / 15000 * (p.y1 - p.y0), x = courseX(6, m); if (Math.abs(y - last) < 52 || marks[6].some(o => y > o.y - 44 && y - 44 < o.y + 60 && Math.abs(o.x - x) < 66)) continue; last = y; const [c, dark] = lit(m); out.push({ y: y + 9, up: 64, down: 12, draw: () => { const o = Array.from({ length: 9 }, (_, i) => { const t = Math.PI * i / 8; return [x - Math.cos(t) * 44, y + 6 - Math.sin(t) * 44]; }); limb(o, [22, 15, 12, 10, 9, 10, 12, 15, 22], lighter(mix(c, dark, .12), .08), .3); } }); }
    for (let j = Math.ceil(p.y0 / 22); j * 22 < p.y1; j++) { const y = j * 22, m = metresAt(p, y); if (stormAt(m) !== "hollow" || stormAt(m + 160) !== "hollow") continue; const x = courseX(6, m), l = Array.from({ length: 11 }, (_, i) => [x - 80 + i * 16, y - 40 + 18 * Math.sin(Math.PI * i / 10)]); out.push({ y, up: 50, down: 0, draw: () => { line(l, "#c8b48a", .7, .8); for (const [a, b] of l) { glow(a, b + 2, 8, GOLD, .85); disc(a, b + 2, 1.6, "#fff0c0", 5); } } }); }
    for (let m = 13700; m < 15000; m += 26) { const y = p.y1 - m / 15000 * (p.y1 - p.y0), x = WIDE * h2(m, 1); out.push({ y, up: 4, down: 4, draw: () => star(x, y, 1 + 1.6 * h2(m, 2), "#ffffff") }); }
    return out;
  },
};

// ---- 8. The Empty: near the river its banks of dust, and behind them the sky, all in the colours the world itself has there
const emptyAt = asked(s => empty.kindAt(s), "open"), WET = { shallows: 1, isles: 1.4, brink: 1, ledge: 1, viaduct: .9, under: 1, meadow: 1, cliffs: 1, trees: 1, harbour: 1.3, lake: 1, reach: 1, moons: 1, banks: 1 };
/** Where the river has no bank on one side and runs over the edge: -1 left, 1 right. */
const EDGE = { brink: 1, ledge: -1 };
const wet = m => { let v = 0; for (const d of [-90, -30, 30, 90]) v += (WET[emptyAt(m + d)] ?? 0) * .25; return v; };
/** What the banks are made of there; null if the world no longer says so, and then the sky will do. */
const paletteAt = m => { try { return empty.palAt(Math.max(1, m * U)); } catch { return null; } };
const dusts = new Map(), dust = m => { const q = Math.round(clamp(m, 1, 14990) / 30), had = dusts.get(q); if (had) return had; const l = paletteAt(q * 30); const a = air(7, m), hex = (c, other) => (Array.isArray(c) ? "#" + (Array.isArray(c[0]) ? c[0] : c).slice(0, 3).map(byte).join("") : other), o = { sand: hex(l?.sand, a.glow[0]), mid: hex(l?.mid, a.sky[0]), light: hex(l?.light, "#ffffff"), deep: hex(l?.deep, a.sky[2]) }; dusts.set(q, o); return o; };
const bonsai = (s, c, trunk) => thing(s * .5, s * 1.3, () => { limb([[0, 2], [s * .12, -s * .36], [-s * .04, -s * .74]], [s * .15, s * .07], trunk, .2); for (const [a, b, w, t] of [[-.32, -.80, .36, -.08], [.34, -.72, .34, -.16], [.02, -1.02, .38, .08]]) cut([[(a - w) * s, b * s + 2], [(a - w * .6) * s, (b - .20) * s], [(a + w * .1) * s, (b - .27) * s], [(a + w * .75) * s, (b - .16) * s], [(a + w) * s, b * s + 2], [a * s, (b + .07) * s]], lighter(c, t), { k: .34 }); star(-s * .2, -s * .9, 1.4); star(s * .3, -s * .84, 1.2); });
const crag = (s, c, rim) => thing(s * .5, s * 1.9, () => { let w = s * .5; for (let i = 0; i < 4; i++) { const y0 = 3 - i * s * .42, n = w * .88; cut([[-w, y0], [-w * .94, y0 - s * .42], [n, y0 - s * .42], [w, y0]], c, { k: .36 }); line([[-w * .94, y0 - s * .42], [n, y0 - s * .42]], rim, 1.2, .9); w = n; } });
const empties = {
  fog: "#2a2f5e",
  ground(x, y, m) {
    const a = air(7, m), k = emptyAt(m), n = fbm(x * .013 + 3, y * .015), off = x - courseX(7, m), d = Math.abs(off), u = dust(m), v = h2(x, y), bare = !WET[k] || k === "lake" || k === "viaduct" || EDGE[k] === Math.sign(off);
    const sky = mix(mix(a.sky[0], a.sky[2], clamp(.72 - n * .9)), a.glow[0] ?? a.sky[1], clamp(n * 1.5 - .84 + (v - .5) * .24)); if (bare) return { c: sky, z: n * 2.4 };
    return { c: mix(mix(u.sand, mix(u.mid, u.deep, .25 + .5 * noise(x * .05, y * .05)), smooth(24, 46, d)), sky, smooth(52, 112, d + 30 * (noise(x * .03, y * .03) - .5))), z: n * 2.4 };
  },
  way(p, y0, y1) {
    ribbon(p, y0, y1, m => 24 * wet(m) + 2, ["#ffe9b8", "#fff3d6", "#ffd98a"], { alpha: .55 });
    // arches under the river where it goes over nothing, on the side that is turned to you; and where it has no bank, it falls
    for (let j = Math.floor(y0 / 25) - 3; j * 25 < y1 + 5; j++) {
      const y = j * 25, m = metresAt(p, y); if (y < p.y0 + 4 || y + 25 > p.y1 - 4 || emptyAt(m) !== "viaduct") continue; const n = metresAt(p, y + 25), [x, z] = [courseX(7, m), courseX(7, n)], e = z > x ? -1 : 1, u = dust(m), w = (24 * wet(m) + 3) * Math.min(1.6, Math.hypot(1, (z - x) / 25));
      const on = (t, d) => [lerp(x, z, t) + e * w, y + 25 * t + d]; pen([on(0, -4), on(1, -4), on(1, 40), on(0, 40)], lighter(u.mid, e < 0 ? .12 : -.10)); pen([on(.16, 40), on(.16, 20), on(.32, 10), on(.5, 6), on(.68, 10), on(.84, 20), on(.84, 40)], "#0c1f3a"); line([on(0, 1), on(1, 1)], u.light, 2.4);
    }
    for (let j = Math.floor(y0 / 17) - 1; j * 17 < y1 + 30; j++) {
      const y = j * 17; if (y < p.y0 + 4 || y > p.y1 - 4) continue; const m = metresAt(p, y), k = emptyAt(m), u = dust(m), x = courseX(7, m), w = 24 * wet(m);
      if (EDGE[k]) { const e = EDGE[k]; for (let i = 0; i < 4; i++) { const a = x + e * (w - 3 + i * 5.6), l = 20 + 26 * h2(j, i); pen([[a, y - 8 + i * 5], [a + e * 5.4, y - 6 + i * 6], [a + e * 6.4, y + l + i * 5], [a + e * 1.6, y + l + i * 5]], i % 2 ? lighter(u.light, .55) : lighter(u.sand, .22), .9 - i * .15); } }
    }
    ribbon(p, y0, y1, m => 19 * wet(m), ["#141c4e", "#1c2a66", "#0f1a44"], { key: 3 });
    for (let j = Math.floor(y0 / 4); j * 4 < y1; j++) { const y = j * 4; if (y < p.y0 || y > p.y1) continue; const m = metresAt(p, y), w = wet(m), dark = m > 13250; if (dark && h2(j, 5) < .8) continue; const x = courseX(7, m) + (h2(j, 1) - .5) * (w > .4 ? 36 : 14); star(x, y, .7 + 1.7 * h2(j, 2) ** 3, h2(j, 3) < .7 ? "#ffffff" : "#ffe3a8"); }
  },
  things(p) {
    const out = scatter(p, 30, 22, 14, (x, y, r, m) => {
      const a = air(7, m), u = dust(m), k = emptyAt(m), q = r(3), s = 14 + r(4) * 14, c = mix(u.mid, a.glow[0] ?? u.sand, .3), side = Math.sign(x - courseX(7, m)), far = Math.abs(x - courseX(7, m)) > 92, trunk = mix(u.deep, "#1a1030", .4);
      if (EDGE[k] === side) return q < .16 && far ? heapOf(s, c) : null; if (k === "brink") return q < .5 ? crag(s, mix(u.mid, "#c8402e", .62), "#ffc890") : null; if (k === "ledge" || k === "cliffs") return q < .62 ? crag(s, k === "ledge" ? mix(u.mid, "#c8406a", .4) : u.mid, u.light) : null;
      if (k === "trees") return q < .6 ? bonsai(s * 1.1, a.glow[0] ?? u.sand, trunk) : null; if (k === "isles") return q < .26 ? bonsai(s * 1.1, r(6) < .4 ? a.glow[1] ?? u.light : u.mid, trunk) : q < .44 ? heapOf(s * .8, u.mid) : null; if (k === "under") return q < .34 ? bonsai(s, r(6) < .4 ? "#2f8a86" : u.mid, trunk) : q < .46 ? heapOf(s * .8, c) : null;
      if (k === "shallows" || k === "banks" || k === "meadow" || k === "reach") return q < (k === "meadow" ? .42 : .30) ? thing(8, 26, () => { for (let i = -2; i < 3; i++) { const h = ((k === "meadow" ? 10 : 17) + 7 * h2(i, x)) * (1 - Math.abs(i) * .15), t = i * 2.6 + 5 * (h2(i, y) - .5); limb([[i * .9, 2], [i * 1.5 + t * .3, -h * .55], [i * 1.6 + t, -h]], [1.9, .5], lighter(mix(u.sand, u.light, .4), i * .07 + .02)); if (h2(i, y + 3) < .4) star(i * 1.6 + t, -h - 1.4, 2); } }) : q < .40 && k !== "meadow" ? bonsai(s * .8, k === "reach" ? "#5a3f98" : u.mid, trunk) : q < .5 && far ? heapOf(s, c) : null;
      if (k === "moons") return q < .5 ? thing(9, 16, () => { const t = clamp((m - 11060) / 1000), R = 5 + 4 * r(5), o = ring(16, R, 0, -R, -90); glow(0, -R, R * 2.2, "#fff0c4", .4); disc(0, -R, R, mix(a.sky[0], "#ffffff", .1), 10); pen([...o.slice(8), o[0], ...o.slice(9).reverse().map(([b, v]) => [b * (1 - t * 2), v])], "#fff3d6"); }) : null; if (k === "harbour") return q < .4 ? thing(12, 12, () => { for (let i = 0; i < 4; i++) box(i * 6 - 10, 0, 5, 1.6, "#e9d0b0", 1.6); for (const b of [-10, 8]) line([[b, 2], [b, -6]], "#e9d0b0", 1.5); }) : null;
      if (k === "rings") return q < .22 ? thing(10, 22, () => { line(ring(14, 9, 0, -10).concat([[0, -19]]), "#dff0ff", 2.2, .85); glow(0, -10, 14, "#dff0ff", .3); }) : null; if (k === "dark" || k === "gap") return null; return q < .28 ? heapOf(s, c) : null;
    }, 32);
    const Y = m => p.y1 - m / 15000 * (p.y1 - p.y0), span = p.y1 - p.y0, n = Math.round(span * .42); for (let i = 0; i < n; i++) { const y = p.y0 + span * h2(i, 21), x = WIDE * h2(i, 22), m = metresAt(p, y), s = .7 + h2(i, 23) ** 5 * 3.6; if (m > 13250 && h2(i, 24) < (m > 14350 ? .5 : .96)) continue; out.push({ y, up: 14, down: 14, draw: () => star(x, y, s, i % 5 ? "#ffffff" : "#ffe3a8", s > 2.6 ? .4 : 0) }); }
    for (let m = 60; m < 13000; m += 125) {
      const k = emptyAt(m), y = Y(m), x = courseX(7, m), u = dust(m), j = Math.round(m / 125);
      // islands in the river, each with a tree; and lamps along the arches
      if (k === "isles" && emptyAt(m + 125) === "isles") { const e = j % 2 ? 1 : -1, tree = bonsai(17, j % 3 ? air(7, m).glow[1] ?? u.light : u.sand, mix(u.deep, "#1a1030", .4)); out.push({ y, up: 26, down: 10, draw: () => at(x + e * 13, y, 1, () => { cut(ring(9, 11, 0, 0, 0, .56), u.sand, { k: .2 }); cut(ring(8, 7, -1, -1, 0, .5), u.mid, { k: .2 }); if (j % 2) tree.draw(); }) }); }
      if (k === "viaduct") for (const e of [-1, 1]) out.push({ y, up: 22, down: 4, draw: () => { const a = x + e * 25; line([[a, y], [a, y - 11]], u.light, 1.6); star(a, y - 14, 3.4, "#ffffff", .5); } });
    }
    // a second river, over your head
    for (let m = 1; m < 13000; m += 40) if (emptyAt(m) === "under" && emptyAt(m - 40) !== "under") { const y = Y(m + 300), u = dust(m + 300); out.push({ y: y + 40, up: 130, down: 30, draw: () => { let last = null; for (let i = 0; i <= 22; i++) { const x = i * WIDE / 22, v = y + 34 - i * 4.4 + 9 * Math.sin(i * .5), q = [[x, v - 15 - 3 * h2(i, 1)], [x + 4, v], [x, v + 14 + 3 * h2(i, 2)]]; if (last) for (const b of [0, 1]) { pen([last[b], last[b + 1], q[b + 1]], mix(u.light, "#8fb8f0", h2(i, b)), .82); pen([last[b], q[b + 1], q[b]], mix("#ffffff", u.mid, .25 + .5 * h2(i, b + 4)), .82); } if (i % 3 === 1) line([[x, v + 18], [x, v + 28 + 12 * h2(i, 3)]], "#ffffff", 1, .5); last = q; } for (let i = 0; i < 26; i++) star(WIDE * h2(i, 7), y + 34 - WIDE * h2(i, 7) / WIDE * 97 + 22 * (h2(i, 8) - .5), 1.5, "#ffffff"); } }); }
    return out;
  },
};
/** Coloured dust, heaped up big enough to have weather. */
function heapOf(s, c) { return thing(s, s * .8, () => { disc(-s * .4, -s * .2, s * .5, c, 8, .78); disc(s * .4, -s * .16, s * .46, lighter(c, -.1), 8, .78); disc(0, -s * .34, s * .56, lighter(c, .08), 8, .8); }); }
export const LANDS = [river, stairs, woods, cities, deeps, whites, storms, empties];
