// The passages from one world to the next, where the paper itself changes; the sea floor, which lies across both pages; the
// sky over your own jetty, and the end of the way. ground(x, y, t): t runs from 0 to 1 the way you row. draw: over the ground, at (0, 0) = the
// upper left corner of the piece.
import { clamp, fbm, h2, lerp, noise, smooth } from "../maths.js";
import { at, box, cloud, cut, disc, falls, glow, lighter, limb, line, mix, pen, ring, shade, star, wash } from "./brush.js";
import { GOLD, facade, her, pond, you } from "./pictures.js";
import { LANDS, ribbon } from "./lands.js";
import { FOLD, SPREAD, WIDE } from "./plan.js";

const steps = (list, t) => { let i = 0; while (i < list.length - 2 && list[i + 1][0] <= t) i++; return mix(list[i][1], list[i + 1][1], smooth(list[i][0], list[i + 1][0], t)); };
const rope = (a, b, sag = 8, c = "#e9d9bd", w = 1.4) => line(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + sag * Math.sin(Math.PI * t)]; }), c, w);
/** A wall of rock right across the page: rows of facets from y0 down to y1, each in colour(share of the height). */
function cliff(y0, y1, rows, key, colour, edge = 9) {
  const n = 13, w = WIDE / n, q = (i, j) => [(i + (i % n ? (h2(i + key, j) - .5) * .5 : 0)) * w, lerp(y0, y1, j / rows) + (h2(i, j + key) - .5) * (j % rows ? 16 : edge)];
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const c = colour((j + .5) / rows, (i + .5) * w), a = q(i, j), b = q(i + 1, j), d = q(i + 1, j + 1), e = q(i, j + 1), k = h2(i, j * 3 + key); pen([a, b, e], lighter(c, .10 * k)); pen([b, d, e], lighter(c, -.05 - .18 * k)); }
}
const stream = (p, y0, y1, w, colours, o) => ribbon(p, y0, y1, w, colours, { x: () => WIDE / 2, ...o });

export const WAY = [
  { // the great weir: green water piled up behind a wall, and in front of it another country, in the sun
    ground: (x, y, t) => { const c = t < .5 ? mix("#8cab4e", "#6f9a56", noise(x * .03, y * .03)) : mix("#e2cfa6", "#efdfbd", noise(x * .04, y * .05)); return { c: mix(c, "#cdb48a", smooth(.42, .5, t) * smooth(.62, .5, t)), z: fbm(x * .02, y * .02) * 3 }; },
    water: (p, y0, y1) => { stream(p, y0, Math.min(y1, p.y0 + 104), (m, y) => 21 + 84 * smooth(p.y0, p.y0 + 80, y), ["#2b9aa8", "#339fae", "#2791a2", "#41adb5"]); stream(p, Math.max(y0, p.y0 + 150), y1, (m, y) => 58 - 32 * smooth(p.y0 + 170, p.y1, y), ["#3fc0c4", "#52ccca", "#34b2bd", "#6ad8d2"], { key: 3 }); },
    draw() {
      for (let i = 0; i < 4; i++) line([[108 + i * 8, 48 + i * 11], [160, 44 + i * 11], [240, 44 + i * 11], [292 - i * 8, 48 + i * 11]], "#bfeef0", 1.3, .6);
      for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const x = WIDE / 2 + e * (76 + i * 30); box(x, 160 - i * 3, 31, 66 - i * 5, i % 2 ? "#a9b0a6" : "#b9beb2", 4); pen([[x - 9, 160 - i * 3], [x + 9, 160 - i * 3], [x + 9, 128 - i * 3], [x, 119 - i * 3], [x - 9, 128 - i * 3]], "#5f7476"); if (i < 3) falls(x, 126 - i * 3, 11, 38, 3, 2); }
      falls(200, 88, 124, 86, 13, 9, "#cdeff2"); pen([[134, 90], [200, 82], [266, 90], [262, 97], [200, 89], [138, 97]], "#ffffff"); for (let i = 0; i < 15; i++) disc(118 + i * 12, 174 + 5 * h2(i, 1), 8 + 5 * h2(i, 2), "#ffffff", 7, .7);
      const c = ["#ff7a6a", "#ffc25a", "#8fdc8a", "#6fc8f0", "#a88ae8"]; c.forEach((q, i) => line(ring(36, 84 - i * 4, 200, 196).slice(28).concat(ring(36, 84 - i * 4, 200, 196).slice(0, 9)), q, 3.6, .42)); you(200, 88, 25); rope([222, 82], [240, 54], 4); her(243, 45, 9.5, .7, .35);
      for (const [x, y, s] of [[34, 92, 20], [62, 78, 16], [352, 88, 19], [330, 74, 15]]) { shade(x, y, s); limb([[x, y], [x, y - s * .6]], 3, "#6b4630"); disc(x, y - s, s * .62, "#d9812e", 7); } for (const [x, y, s] of [[46, 226, 13], [74, 238, 11], [344, 222, 14], [370, 240, 12]]) { pen([[x - s * .2, y], [x, y], [x, y - s * 1.9], [x - s * .13, y - s]], "#5f9a58"); pen([[x + s * .2, y], [x, y], [x, y - s * 1.9], [x + s * .13, y - s]], "#2f6a40"); }
    } },
  { // the highest step: evening above, and night at the foot of it
    ground: (x, y, t) => ({ c: steps([[0, "#5c3f66"], [.12, "#6a4460"], [.2, "#4a3058"], [.8, "#0d1c30"], [.92, "#0f3340"], [1, "#1a4c56"]], t + (noise(x * .03, y * .03) - .5) * .06), z: fbm(x * .02, y * .02) * 2 }),
    water: (p, y0, y1) => { stream(p, y0, Math.min(y1, p.y0 + 52), () => 24, ["#5f6fae", "#6f7fbe", "#53629e"]); stream(p, Math.max(y0, p.y0 + 270), y1, (m, y) => 60 - 34 * smooth(p.y0 + 280, p.y1, y), ["#1d4f5e", "#245a68", "#184452"], { key: 2 }); },
    draw() {
      cliff(46, 286, 7, 5, (t, x) => steps([[0, "#d0804e"], [.14, "#a05a50"], [.4, "#4f3258"], [.75, "#1d2244"], [1, "#0f2232"]], t + Math.abs(x - 200) / 1400)); glow(200, 40, 150, "#ff9a5a", .32, .5);
      for (const e of [-1, 1]) { limb([[200 + e * 52, 56], [200 + e * 50, 6]], [17, 13], "#ecc9a0", .22); for (let i = 0; i < 4; i++) limb([[200 + e * (44 - i * 6), 14 + i * 2], [200 + e * (43 - i * 6), 24 + i * 5]], [3, 1], i % 2 ? "#d86aa8" : "#4d7a45"); } pen([[142, 9], [258, 9], [250, -2], [150, -2]], "#ecc9a0"); limb([[200, -1], [200, 8]], 2, "#6a5040"); cut([[195, 7], [205, 7], [209, 20], [191, 20]], "#ffc545", { k: .4 });
      const h = 228; for (let i = 0; i < 9; i++) { const a = 172 + i * 6.2, n = 6, w = u => 1 + u * .5; for (let j = 0; j < n; j++) { const y = 50 + h * j / n, z = 50 + h * (j + 1) / n, q = (x, u) => 200 + (x - 200) * w(u); pen([[q(a, j / n), y], [q(a + 6.2, j / n), y], [q(a + 6.2, (j + 1) / n), z], [q(a, (j + 1) / n), z]], mix(i % 2 ? "#f6ecff" : "#a9b8ea", i % 3 ? "#27446e" : "#3a5a88", (j + .5) / n * 1.05)); } }
      for (let i = 0; i < 11; i++) disc(150 + i * 10, 282 + 5 * h2(i, 3), 7 + 5 * h2(i, 4), "#6f8fa8", 7, .7); at(206, 124, 1, () => { you(0, 0, 21, { turn: .5, oars: false }); }); rope([218, 134], [228, 172], -3); glow(230, 182, 34, "#fff0c4", .8); disc(230, 182, 6.4, "#fff3d6", 9); for (let i = 0; i < 26; i++) { const x = WIDE * h2(i, 7), y = 120 + 150 * h2(i, 8); if (Math.abs(x - 200) > 50) star(x, y, .9 + h2(i, 9), "#cfd8ff"); }
    } },
  { // a city wakes: warm light at the end of the trees, and then the first quay
    ground: (x, y, t) => ({ c: steps([[0, "#5a4438"], [.22, "#8a5a3c"], [.5, "#b8703e"], [.7, "#5e3a50"], [1, "#2a2f5e"]], t + (noise(x * .03, y * .04) - .5) * .1), z: fbm(x * .02, y * .02) * 1.6 }),
    water: (p, y0, y1) => { stream(p, y0, y1, (m, y) => lerp(26, 18, smooth(p.y0, p.y1, y)), ["#7a5a4a", "#8a6650", "#6a5050"], { alpha: .55 }); },
    draw() {
      glow(200, 150, 220, "#ffb04e", .6, .6); const w = 17; for (let row = 0; row < 3; row++) for (let i = 0; i < 25; i++) { const x = i * w + (row % 2) * 8 - 4, y = 132 + row * 24, h = 26 + 20 * h2(i, row) + (row ? 0 : 14 * h2(i, 9)); if (row && Math.abs(x - 200) < 24 + row * 4) continue; facade(x, y, w * 1.06, h, mix(["#7a4a58", "#5a4a78", "#8a5a4a", "#4a5078"][Math.floor(h2(i, row + 5) * 4)], "#c07a4a", .34 - row * .15), { lit: .82, key: i * 3 + row, roof: Math.floor(h2(i, row + 2) * 3), rows: 3 }); }
      for (const [x, h, c] of [[64, 86, "#8f5f6a"], [150, 104, "#7a5a7a"], [262, 92, "#8a5a5a"], [344, 100, "#6a5a88"]]) { box(x, 120, 13, h - 34, c, 4); cut([[x - 9, 120 - h + 34], [x + 9, 120 - h + 34], [x + 2, 120 - h + 6], [x, 120 - h - 8], [x - 2, 120 - h + 6]], "#4a4470", { k: .34 }); for (let k = 0; k < 3; k++) pen([[x - 2, 108 - k * 14], [x + 2, 108 - k * 14], [x + 2, 102 - k * 14], [x - 2, 102 - k * 14]], "#ffe0a0"); }
      for (let i = 0; i < 40; i++) { const x = 10 + 380 * h2(i, 1), y = 6 + 74 * h2(i, 2), s = 2 + 2.4 * h2(i, 3); glow(x, y, s * 4, i % 3 ? "#ffc86a" : "#ff9a6a", .7); disc(x, y, s, i % 3 ? "#ffd98a" : "#ffb08a", 6); } you(200, 58, 22); rope([180, 52], [160, 34], 4); her(154, 27, 10, .8, .7);
      for (const [x, y, s] of [[22, 52, 38], [376, 58, 42], [52, 26, 26]]) { limb([[x, y], [x, y - s]], [s * .22, s * .12], "#33283a"); disc(x - s * .22, y - s, s * .32, "#4a3f44", 7); disc(x + s * .24, y - s * 1.06, s * .3, "#40383f", 7); }
    } },
  { // the rope breaks: the great tower and all the people above; below the water the page goes dark
    ground: (x, y, t) => ({ c: steps([[0, "#5e3a44"], [.3, "#6a4048"], [.42, "#1c2c60"], [.62, "#0c1a40"], [.86, "#122e58"], [1, "#274264"]], t + (noise(x * .03, y * .03) - .5) * .04), z: fbm(x * .02, y * .02) * 1.4 }),
    water: () => {},
    draw() {
      glow(200, 90, 190, "#ff9a4e", .5, .7); pond(200, 118, 176, 40, "#2c3f80", "#a89ab8"); for (let i = 0; i < 26; i++) line([[60 + 270 * h2(i, 1), 98 + 40 * h2(i, 2)], [70 + 270 * h2(i, 1), 98 + 40 * h2(i, 2)]], i % 3 ? "#ffb54a" : "#ff7a5a", 1.4, .8);
      for (let i = 0; i < 15; i++) { const u = i / 14 * 2 - 1, y = 84 - 30 * (1 - u * u), x = 200 + u * 186; if (Math.abs(x - 200) > 24) facade(x, y, 24, 34 + 12 * h2(i, 3), ["#d98a5a", "#b9506a", "#e2d0b0", "#5b6fae"][i % 4], { lit: .95, key: i, roof: i % 3 }); }
      limb([[200, 82], [200, 44], [200, -8], [200, -46]], [34, 22, 15, 12], "#c8795a", .22); for (const y of [70, 34, 4, -22]) pen([[200 - 14 - y * .06, y], [214 + y * .06, y], [214 + y * .06, y - 4], [186 - y * .06, y - 4]], "#ffc86a"); for (let k = 0; k < 6; k++) for (const e of [-5, 5]) pen([[199 + e - 1.6, 62 - k * 17], [201 + e + .6, 62 - k * 17], [201 + e + .6, 56 - k * 17], [199 + e - 1.6, 56 - k * 17]], "#ffe0a0"); limb([[200, -44], [204, -62], [222, -70], [240, -60], [240, -44], [232, -40]], [9, 8, 7, 6, 5, 3], "#d98a62", .24); glow(236, -44, 22, GOLD, .5);
      // under the surface
      for (let i = 0; i < 17; i++) { const a = i * 25 - 6, b = a + 25, y = u => 152 + 4 * Math.sin(u * .05); pen([[a, y(a)], [b, y(b)], [b, y(b) + 7], [a, y(a) + 7]], i % 2 ? "#6f9ad0" : "#5a86c0"); } for (const e of [-1, 1]) for (let j = 0; j < 3; j++) cut([[200 + e * 200, 160 + j * 34], [200 + e * (150 + j * 12), 162 + j * 34], [200 + e * (156 + j * 14), 194 + j * 34], [200 + e * 200, 200 + j * 34]], mix("#3a3a62", "#14224a", j / 3), { k: .2 });
      wash(0, 158, WIDE, 60, [[0, "#ff9a4e", .30], [1, "#ff9a4e", 0]]); you(170, 152, 27); limb([[196, 142], [214, 146], [222, 156]], 2, "#e9d9bd"); for (const [a, b] of [[226, 162], [228, 157], [221, 164]]) line([[222, 156], [a, b]], "#e9d9bd", 1);
      for (let i = 0; i < 9; i++) glow(236 + i * 2.6, 176 + i * 9, 7 + i * 1.4, "#fff0c4", .16 + i * .04); limb([[262, 232], [254, 214], [262, 200], [252, 190]], 1.6, "#e9d9bd"); her(264, 246, 13, .95); for (const [x, y, s] of [[96, 196, 4], [128, 232, 5], [330, 206, 4.4], [70, 262, 4], [310, 276, 4.6], [190, 288, 4], [356, 312, 4]]) { glow(x, y, s * 4, "#ffb54a", .6); cut([[x - s * .6, y - s], [x + s * .6, y - s], [x + s * .8, y], [x + s * .5, y + s], [x - s * .5, y + s], [x - s * .8, y]], "#ffc06a"); }
    } },
  { // through the ice: blue water, a white ceiling, and out
    ground: (x, y, t) => ({ c: steps([[0, "#4aa4d0"], [.3, "#5fb8de"], [.46, "#a8e0f2"], [.52, "#e6eefa"], [.66, "#cdbfe2"], [1, "#b7a5cf"]], t + (noise(x * .03, y * .03) - .5) * .05), z: fbm(x * .02, y * .02) * 1.6 }),
    water: () => {},
    draw(p) {
      const h = p.y1 - p.y0, y = h * .5; for (const [x, w] of [[150, 18], [186, 34], [236, 20]]) pen([[x, y], [x + w, y], [x + w + (x - 180) * .9 + 20, h], [x + (x - 180) * .9 - 14, h]], "#f4ffff", .22); for (let i = 0; i < 16; i++) { const a = i * 27 - 8, b = a + 27, gap = Math.abs(a + 13 - 200) < 40; if (gap) continue; const d = 22 + 34 * h2(i, 2), m = a + 8 + 12 * h2(i, 3); pen([[a, y], [b, y], [m, y + d]], i % 2 ? "#d8f2fb" : "#bfe6f5"); pen([[m, y + d], [b, y], [b + 6, y + d * .3]], "#8fcfe8"); pen([[a, y - 15 - 5 * h2(i, 4)], [b, y - 15 - 5 * h2(i + 1, 4)], [b, y + 1], [a, y + 1]], i % 2 ? "#f8fbff" : "#e8eefb"); }
      glow(200, y - 4, 120, "#ffffff", .75); for (let i = 0; i < 17; i++) { const a = -2.7 + i * .15 + .1 * h2(i, 1), r = 44 + 54 * h2(i, 2), s = 6 + 9 * h2(i, 3), x = 200 + Math.cos(a) * r * 1.1, v = y - 4 + Math.sin(a) * r; at(x, v, 1, () => cut([[-s, -s * .4], [s * .2, -s * .8], [s, s * .1], [s * .1, s * .7], [-s * .8, s * .4]], "#d4f0fb", { k: .44 }), false, i); }
      for (const [a, b] of [[[158, y - 8], [96, y - 22]], [[96, y - 22], [40, y - 14]], [[242, y - 8], [306, y - 24]], [[306, y - 24], [366, y - 16]], [[172, y - 14], [140, y - 56]], [[232, y - 14], [268, y - 60]]]) line([a, b], "#6fb0d8", 1.6, .8); you(200, y - 24, 28, { turn: -.12 }); rope([176, y - 34], [158, y - 62], 3); her(152, y - 74, 14, .85); for (let i = 0; i < 12; i++) star(20 + 360 * h2(i, 8), 6 + (y - 60) * h2(i, 9), 1.6, "#ffffff");
    } },
  { // the edge: the last of the ice, pieces of it that are not falling, and nothing under you
    ground: (x, y, t) => ({ c: t < .28 ? mix(mix("#f2b28e", "#ffffff", .3 * noise(x * .04, y * .05)), "#d8c0dc", smooth(.02, .24, t)) : steps([[0, "#f6cf94"], [.42, "#f2c08e"], [.66, "#d8a4b4"], [1, "#d8a4b4"]], t + (noise(x * .03, y * .03) - .5) * .05), z: fbm(x * .02, y * .02) * 2.4 }),
    water: (p, y0, y1) => { const top = p.y0 + (p.y1 - p.y0) * .735; stream(p, Math.max(y0, top + 19), y1, () => 15, ["#12305a", "#2a5a8a", "#1c4474"], { alpha: .2 }); if (y1 > top) for (const e of [-4.2, 4.2]) line([[200 + e, p.y1], [200 + e, top]], "#ffffff", 1.3, .85); },
    draw(p) {
      const h = p.y1 - p.y0, y = h * .72; glow(320, 96, 110, "#fff0c8", .9); disc(320, 96, 12, "#fff6dc", 12); for (const [x, v, s, k] of [[54, 60, 46, 1], [344, 190, 44, 2], [40, 200, 40, 3], [214, 34, 40, 4], [130, 150, 34, 5], [380, 40, 36, 6]]) cloud(x, v, s, "#f6d6cc", 5, k, "#c490a8");
      const isle = (x, v, s) => { cut([[x - s, v], [x - s * .7, v + s * .5], [x - s * .1, v + s * 1.35], [x + s * .5, v + s * .6], [x + s, v]], "#7fb8d8", { on: [x - s * .1, v + s * .4], k: .4 }); cut([[x - s, v], [x - s * .5, v - s * .22], [x + s * .5, v - s * .2], [x + s, v], [x, v + s * .16]], "#f6f0fa", { k: .1 }); cut([[x - s * .3, v - s * .06], [x - s * .22, v - s * .6], [x + s * .26, v - s * .54], [x + s * .34, v - s * .06]], "#9fcfe6", { k: .36 }); }; for (const q of [[92, 176, 24], [318, 158, 20], [62, 112, 13], [260, 206, 13], [356, 226, 17]]) isle(...q);
      const rim = i => [i * 20, y + 5 + 7 * (h2(i, 11) - .5)]; for (let i = 0; i < 20; i++) { const [a, b] = [rim(i), rim(i + 1)], d = 12 + 15 * h2(i, 12); pen([a, b, [a[0] + 10, a[1] - d]], i % 2 ? "#8fc8e4" : "#a8d8ec"); pen([[a[0] - 4, a[1] - 2], a, [a[0] + 2, a[1] - d * .7]], "#6fb0d4"); pen([a, b, [b[0], b[1] + 7], [a[0], a[1] + 7]], "#fbf6fc"); }
      for (let i = 0; i < 17; i++) { const x = i * 25 + 2; if (Math.abs(x - 200) < 34) continue; const s = 16 + 24 * h2(i, 2) * (1 + .5 * h2(i, 21)), t = (h2(i, 3) - .5) * 16, v = y + 16 + 8 * h2(i, 4); shade(x, v, 11, "#5a4a7a", .25); cut([[x - 9, v], [x - 7 + t, v - s], [x + 5 + t, v - s * .8], [x + 11, v]], i % 2 ? "#8fc8e4" : "#a8d8ec", { k: .46 }); }
      const Y = y - 86; you(196, Y, 26, { oars: true }); her(204, Y - 92, 16, .9); line([[174, Y - 8], [202, Y - 78]], "#e9d9bd", 1.3); line([[220, Y - 8], [206, Y - 78]], "#e9d9bd", 1.3);
    } },
  { // the top of the storm: the last clouds, and the paper comes apart into stars
    ground: (x, y, t) => { const c = steps([[0, "#182650"], [.3, "#141e46"], [.7, "#1a2458"], [1, "#2f4380"]], t); return { c: mix(c, "#c8587c", clamp(fbm(x * .014, y * .014) * 1.6 - .95 + t * .22)), z: fbm(x * .02, y * .02) * 2 }; },
    water: (p, y0, y1) => { stream(p, y0, y1, () => 2.4, ["#fff6e0", "#ffe9b8"], { alpha: .6 }); },
    draw(p) {
      const h = p.y1 - p.y0; glow(200, h, 240, "#5a78c8", .5, .4); for (let i = 0; i < 14; i++) { const x = i * 32 - 8, s = 34 + 22 * h2(i, 1); cloud(x, h + 14 - 34 * h2(i, 2), s, mix("#6a7ab8", "#44528a", h2(i, 3)), 5, i, "#232c5e"); } for (let i = 0; i < 6; i++) { const x = 30 + i * 68; for (let k = -1; k < 2; k++) limb([[x, h - 26], [x + k * 5, h - 48 + Math.abs(k) * 6]], [2.4, .5], "#cfe0ff"); }
      for (let i = 0; i < 62; i++) { const t = h2(i, 5), x = WIDE * h2(i, 6), y = h * (.86 - .84 * t), s = 13 * (1 - t) + 2; at(x, y, 1, () => pen([[-s, s * .5], [s * .2, -s], [s, s * .6]], mix("#7a8ad0", "#fff0d0", t * .6 + .2 * h2(i, 8)), .9 - .3 * t), false, i); }
      for (const [r, a] of [[34, .7], [62, .45], [94, .25]]) line(ring(40, r, 200, h * .52).concat([[200, h * .52 - r]]), "#dfe8ff", 1.5, a); you(200, h * .56, 25); her(206, h * .56 - 92, 18, .95); line([[180, h * .56 - 8], [204, h * .56 - 76]], "#e9d9bd", 1.2); line([[222, h * .56 - 8], [208, h * .56 - 76]], "#e9d9bd", 1.2); for (let i = 0; i < 50; i++) star(WIDE * h2(i, 11), h * .8 * h2(i, 12), .8 + 2.6 * h2(i, 13) ** 3, i % 4 ? "#ffffff" : "#ffe3a8");
    } },
];

/** Her place among the stars, and she in it. */
export const END = {
  ground: (x, y, t) => { const d = Math.hypot(x - 200, y - 190); return { c: mix(mix("#1a2450", "#0c1130", clamp(fbm(x * .012, y * .012) * 1.5 - .2)), "#8a7a9a", .5 * smooth(230, 60, d)), z: fbm(x * .02, y * .02) * 1.6 }; }, water: () => {},
  draw(p) {
    for (let i = 0; i < 130; i++) { const x = WIDE * h2(i, 31), y = (p.y1 - p.y0) * h2(i, 32), s = .8 + 3 * h2(i, 33) ** 4; if (Math.hypot(x - 200, y - 190) > 78) star(x, y, s, i % 5 ? "#ffffff" : "#ffe3a8", s > 2.4 ? .4 : 0); }
    glow(200, 190, 210, "#fff0c4", .75); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; star(200 + Math.cos(a) * 82, 190 + Math.sin(a) * 82, i % 2 ? 2 : 3.2, "#fff6dc", .3); } disc(200, 190, 66, "#fff3d6", 18, 1, { k: .2 }); for (const [a, b, r] of [[176, 172, 13], [222, 214, 16], [226, 164, 8], [184, 222, 9], [204, 188, 6]]) disc(a, b, r, "#e8d9b4", 8);
    line([[200, 256], [206, 290], [196, 318], [202, 344]], "#e9d9bd", 1.4, .85); you(200, 372, 24, { oars: false }); limb([[186, 364], [188, 350]], [7, 8], "#3a4668"); disc(189, 345, 4.6, "#e2b090", 7); pen([[184, 345], [185.4, 340], [190, 339.4], [193.4, 342.6], [188, 342.4], [186, 347]], "#eef0f4"); glow(170, 356, 16, GOLD, .9); disc(170, 356, 2.4, "#ffe7a0", 6);
  },
};
/** The sky over your own jetty: no moon in it, until the way is rowed to its end. */
export const HEAD = {
  ground: (x, y) => { const h = 96 + 16 * noise(x * .02, 2); if (y > h + 30) return LANDS[0].ground(x, y, 0, {}); return { c: mix("#262f5e", "#c98a7a", smooth(-10, h, y)), z: noise(x * .02, y * .03) }; }, water: () => {},
  draw(p, over) {
    for (let i = 0; i < 26; i++) star(WIDE * h2(i, 1), 62 * h2(i, 2), .8 + 1.2 * h2(i, 3), "#fff6ea"); if (over) her(312, 40, 13, .9);
    for (const [y, c, k] of [[104, "#6a5f86", 2], [122, "#4a5a78", 7], [140, "#3f6a62", 5]]) for (let i = -1; i < 9; i++) { const x = i * 50 + 20 * h2(i, k), s = 26 + 22 * h2(i, k + 1); cut([[x - 38, y + 8], [x - 10, y - s], [x + 8, y - s * .8], [x + 44, y + 8]], c, { on: [x - 2, y - s * .3], k: .22 }); }
    const y = p.y1 - 4; pond(200, y, 66, 13, "#2b8f9e"); shade(118, y - 4, 34); box(116, y - 4, 44, 30, "#f0dfc0", 14); cut([[88, y - 33], [138, y - 33], [154, y - 39], [132, y - 62], [100, y - 60]], "#c5543a", { k: .3 }); for (const x of [98, 114]) pen([[x, y - 13], [x + 9, y - 13], [x + 9, y - 25], [x, y - 25]], "#ffd98a"); pen([[126, y - 4], [134, y - 4], [134, y - 21], [126, y - 21]], "#8a5a3c"); glow(112, y - 18, 40, GOLD, .5); box(120, y - 58, 7, 12, "#9a5a48", 2); for (let i = 0; i < 7; i++) box(150 + i * 6, y + 1, 5, 2, "#a87448", 2); for (const x of [152, 172, 188]) line([[x, y + 1], [x, y + 9]], "#6b4630", 2);
    for (const [x, v, s] of [[52, y, 22], [30, y + 6, 17], [300, y - 6, 20], [328, y + 2, 25], [362, y - 2, 19], [70, y - 10, 15]]) { shade(x, v, s); pen([[x - s * .09, v], [x + s * .09, v], [x + s * .07, v - s * .4], [x - s * .07, v - s * .4]], "#5b3b28"); for (let k = 0; k < 3; k++) { const b = v - s * (.25 + k * .42), w = s * (.52 - k * .12), u = b - s * .72; pen([[x - w, b], [x + w * .1, b + s * .08], [x, u]], lighter("#2f6a5a", .12)); pen([[x + w * .1, b + s * .08], [x + w, b], [x, u]], lighter("#2f6a5a", -.24)); } }
    limb([[246, y + 4], [246, y - 22]], 3, "#6b4630"); line([[190, y - 2], [214, y - 12], [246, y - 20]], "#4a4038", 1.2); line([[190, y - 2], [184, y + 5]], "#4a4038", 1.2);
  },
};
/** The bottom of the sea. Painted once over both pages, in their common measure: x from 0 to SPREAD. */
export const FLOOR = {
  /** Where the two pages become one: low rocks, instead of a straight line. */
  rim() { for (let i = 0; i < 24; i++) { const x = i * 36 - 6 + 14 * h2(i, 41), w = 24 + 20 * h2(i, 42), h = 5 + 11 * h2(i, 43) ** 2, u = smooth(SPREAD * .44, SPREAD * .60, x); cut([[x - w, 9], [x - w * .5, -h * .5], [x - w * .1, -h], [x + w * .5, -h * .4], [x + w, 9], [x, 15]], mix(mix("#20305f", "#16203f", h2(i, 44)), mix("#5a2f42", "#3a1f34", h2(i, 45)), u), { on: [x - w * .1, 0], k: .26 }); } },
  ground(x, y, y0) { const u = smooth(SPREAD * .44, SPREAD * .60, x), n = noise(x * .03, y * .03), d = Math.hypot(x - SPREAD / 2, (y - y0 - 262) * 1.3), page = x > SPREAD / 2 ? 1 : 0, c = mix(mix(mix("#22305e", "#1a2448", n), mix("#5a3246", "#3a2440", n), u), "#8a7a80", .55 * smooth(210, 30, d)); return { c: mix(LANDS[4].ground(x - page * (WIDE + FOLD), y, 7000 + page * 1000, { page }).c, c, smooth(0, 90, y - y0 + 50 * (noise(x * .02, 3) - .5))), z: fbm(x * .02, y * .02) * 2.2 }; },
  draw() {
    const X = SPREAD / 2, bone = "#e6dfcc", back = "#8f8a94", spine = u => [X + u * 268, 172 - 34 * (1 - u * u) + (u > .5 ? (u - .5) * 60 : 0)]; glow(X, 262, 230, "#ffe7a8", .55, .8);
    for (let i = 0; i < 9; i++) { const x = 40 + 730 * h2(i, 3), y = 300 + 110 * h2(i, 4); limb([[x - 10, y], [x - 3, y - 7], [x + 9, y - 3]], [3.4, 1.4], "#b9b2a8"); }
    const rib = (u, e, c, w) => { const [x, y] = spine(u), s = (1 - u * u * .62) * 128, lean = u * 20; limb([[x, y], [x + e * 26 + lean * .3, y + s * .18], [x + e * 38 + lean * .7, y + s * .56], [x + e * 26 + lean, y + s * .96], [x + e * 8 + lean, y + s * 1.12]], [w, w * .92, w * .8, w * .6, w * .3], c, .2); }; for (let i = 0; i < 9; i++) rib(-.62 + i * .155, 1, back, 6.4);
    pond(X, 296, 70, 16, "#4a4460"); you(X - 38, 290, 26); her(X + 26, 262, 25, 1); rope([X - 14, 282], [X + 4, 268], 5);
    for (let i = 0; i < 22; i++) { const [x, y] = spine(-.78 + i * .083), s = 9 - Math.max(0, i - 9) * .42; cut([[x - s, y - s * .5], [x, y - s * 1.1], [x + s, y - s * .5], [x + s * .8, y + s * .6], [x - s * .8, y + s * .6]], bone, { k: .34 }); } for (let i = 0; i < 9; i++) rib(-.70 + i * .155, -1, bone, 7.4);
    at(X - 268, 196, 1, () => { cut([[-86, 32], [-94, 8], [-62, -12], [-20, -40], [22, -44], [46, -20], [40, 14], [10, 26], [-40, 26]], bone, { on: [-12, -10], k: .32 }); cut([[-10, -14], [8, -22], [22, -10], [14, 4], [-4, 2]], "#2a2f56", { k: .1 }); cut([[-92, 40], [-50, 34], [16, 36], [42, 22], [38, 40], [-10, 52], [-70, 50]], lighter(bone, -.1), { k: .3 }); for (let i = 0; i < 6; i++) line([[-78 + i * 13, 26], [-77 + i * 13, 36]], back, 1.6); });
    at(X + 300, 214, 1, () => { cut([[-10, -6], [30, -34], [66, -40], [44, -14], [60, 14], [22, 6]], bone, { k: .34 }); }); for (let i = 0; i < 30; i++) { const x = SPREAD * h2(i, 6), y = 20 + 370 * h2(i, 7); disc(x, y, 1 + h2(i, 8), "#a9c8e8", 5); } for (const [x, h] of [[620, 46], [716, 60], [770, 38], [660, 30]]) { const y = 366 - (770 - x) * .12; cut([[x - 9, y + 4], [x - 6, y - h], [x + 6, y - h], [x + 11, y + 4]], "#40303c", { k: .4 }); glow(x, y - h, 24, "#ff8a3a", .85); pen([[x - 6, y - h], [x + 6, y - h], [x + 4, y - h + 5], [x - 4, y - h + 5]], "#ffc04a"); } for (const [x, y] of [[640, 392], [590, 372], [700, 400], [744, 384]]) pen([[x - 16, y], [x, y - 3], [x + 18, y + 1], [x, y + 3]], "#ffa03a");
  },
};
