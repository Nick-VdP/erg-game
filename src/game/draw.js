// Small pictures for the menus, folded from flat triangles like everything else in the game. All of them are SVG
// text in a box of 100 by 100, except the moon, which is drawn on a canvas so that it can wax.
import { ICO, mulberry } from "./maths.js";

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * Math.min(1, Math.max(0, t))).toString(16).padStart(2, "0")).join(""); };
export const lighter = (c, t) => (t >= 0 ? mix(c, "#ffffff", t) : mix(c, "#04161f", -t));
const f1 = v => Math.round(v * 10) / 10;
export const poly = (pts, fill, more = "") => `<polygon points="${pts.map(p => `${f1(p[0])},${f1(p[1])}`).join(" ")}" fill="${fill}" stroke="${fill}" stroke-width=".5" stroke-linejoin="round" ${more}/>`;
const middle = pts => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
/** A shape cut into facets that meet in one point. Light comes from the top left. */
export function cut(pts, colour, { at, strength = .22, seed = 3 } = {}) {
  const r = mulberry(seed + pts.length), c = at ?? middle(pts);
  return pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length], ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey) || 1, turn = Math.sign((q[0] - p[0]) * (c[1] - p[1]) - (q[1] - p[1]) * (c[0] - p[0])) || 1;
    const nx = ey / l * turn, ny = -ex / l * turn;          // away from the middle
    return poly([p, q, c], lighter(colour, (-nx * .55 - ny * .85) * strength + (r() - .5) * .08));
  }).join("");
}
export const ring = (n, r, x = 50, y = 50, turn = -90, squash = 1) => Array.from({ length: n }, (_, i) => { const a = (turn + i * 360 / n) * Math.PI / 180; return [x + Math.cos(a) * r, y + Math.sin(a) * r * squash]; });
export const svg = (inner, { box = "0 0 100 100", cls = "", label = "" } = {}) => `<svg viewBox="${box}" class="${cls}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${inner}</svg>`;

const GOLD = "#ffc545", AMBER = "#ff9a24", CREAM = "#fff0d9", RED = "#f0503a", WOOD = "#cf8443", TEAL = "#2c8a92", NAVY = "#26406b", SEA = "#35b7b0", LEAF = "#6fae5a", ROSE = "#f28bb0", SKY = "#8fc7d8", STONE = "#a9b6b6", ICE = "#cfe9f2", INK = "#2b2140", SEA_INK = "#1f5f66";
export const gem = (x = 50, y = 50, w = 26, h = 38, c = GOLD) => cut([[x, y - h], [x + w, y - h * .28], [x + w * .72, y + h * .55], [x, y + h], [x - w * .72, y + h * .55], [x - w, y - h * .28]], c, { at: [x - w * .18, y - h * .2], strength: .38 });
const diamond = (x, y, r, c = GOLD, h = 1.3) => cut([[x, y - r * h], [x + r, y], [x, y + r * h], [x - r, y]], c, { at: [x - r * .15, y - r * .2], strength: .36 });
const star = (x, y, r, c = GOLD, n = 5, inner = .45) => { const o = ring(n, r, x, y), i = ring(n, r * inner, x, y, -90 + 180 / n); return o.map((p, k) => poly([p, i[k], [x, y]], lighter(c, .22 - .1 * (k % 2))) + poly([p, i[(k + n - 1) % n], [x, y]], lighter(c, -.10 - .06 * (k % 2)))).join(""); };
const tree = (x, y, h, c = LEAF) => poly([[x - h * .05, y], [x + h * .05, y], [x + h * .04, y - h * .3], [x - h * .04, y - h * .3]], "#6b4630") + [0, 1, 2].map(k => { const t = y - h * (.2 + k * .24), w = h * (.30 - k * .07), u = t - h * .34; return poly([[x - w, t], [x, t + h * .04], [x, u]], lighter(c, .14)) + poly([[x, t + h * .04], [x + w, t], [x, u]], lighter(c, -.16)); }).join("");
/** The player's boat from the side: a white hull with a red stripe under a wooden edge that rises to both ends. */
const boat = (x, y, w, c = CREAM, s = RED) => {
  const h = w * .25, at = list => list.map(([a, b]) => [x + a * w, y + b * h]), left = poly(at([[-.95, -1.02], [-.6, -.34], [0, -.06], [-.12, .62], [-.5, .66], [-.84, -.12]]), lighter(c, .12)), right = poly(at([[.95, -1.02], [.6, -.34], [0, -.06], [-.12, .62], [.5, .66], [.84, -.12]]), lighter(c, -.14));
  return left + right + poly(at([[-.84, -.12], [-.12, .16], [-.12, .62], [-.5, .66]]), lighter(c, -.1)) + poly(at([[-.12, .16], [.84, -.12], [.5, .66], [-.12, .62]]), lighter(c, -.3)) + poly(at([[-1, -1.4], [-.62, -.78], [0, -.5], [0, -.06], [-.6, -.34], [-.95, -1.02]]), s) + poly(at([[1, -1.4], [.62, -.78], [0, -.5], [0, -.06], [.6, -.34], [.95, -1.02]]), lighter(s, -.18)) + poly(at([[-1, -1.4], [0, -1.02], [1, -1.4], [.62, -.78], [0, -.5], [-.62, -.78]]), WOOD) + poly(at([[-.3, -.98], [.3, -.98], [.18, -.62], [-.18, -.62]]), lighter(WOOD, -.4));
};
/** The boat with you in it, for the map. */
export const rowing = () => boat(50, 66, 48) + poly([[40, 58], [59, 58], [57, 48], [43, 48]], "#26406b") + poly([[42, 52], [49, 52], [48, 27], [41, 29]], "#ff6a50") + poly([[49, 52], [58, 52], [59, 29], [48, 27]], "#e0452f") + poly([[41, 38], [59, 38], [59, 43], [41.5, 43]], CREAM) + cut(ring(8, 9.5, 50, 19), "#e2a077") + poly([[40, 17], [43, 8], [51, 5], [58, 9], [60, 17]], "#fff8ef") + poly([[40, 17], [60, 17], [61, 21], [39, 21]], RED);
const wave = (y, c, a = 5, from = 8, to = 92, n = 5, h = 9) => Array.from({ length: n }, (_, i) => { const w = (to - from) / n, x = from + i * w; return poly([[x, y + a], [x + w / 2, y - a], [x + w / 2, y - a + h], [x, y + a + h]], lighter(c, .12)) + poly([[x + w / 2, y - a], [x + w, y + a], [x + w, y + a + h], [x + w / 2, y - a + h]], lighter(c, -.12)); }).join("");
const crescent = (x, y, r, c = CREAM) => { const o = ring(12, r, x, y, -100), i = ring(12, r * .82, x + r * .42, y - r * .16, -100); let s = ""; for (let k = 6; k < 13; k++) { const a = o[k % 12], b = o[(k + 1) % 12]; s += poly([a, b, i[(k + 1) % 12], i[k % 12]], lighter(c, k % 2 ? .1 : -.08)); } return s; };
const moon = (x, y, r, c = "#fff3d6") => cut(ring(9, r, x, y, -80), c, { at: [x - r * .25, y - r * .25], strength: .28 }) ;
const lantern = (x, y, h, c = GOLD) => cut([[x - h * .3, y - h * .3], [x + h * .3, y - h * .3], [x + h * .36, y + h * .1], [x + h * .24, y + h * .38], [x - h * .24, y + h * .38], [x - h * .36, y + h * .1]], c, { at: [x - h * .05, y], strength: .32 }) + poly([[x - h * .36, y - h * .3], [x + h * .36, y - h * .3], [x + h * .12, y - h * .5], [x - h * .12, y - h * .5]], "#5b4636") + poly([[x - h * .22, y + h * .38], [x + h * .22, y + h * .38], [x + h * .16, y + h * .5], [x - h * .16, y + h * .5]], "#5b4636");

// ---- the signs in the menus
export const ICONS = {
  map: () => cut([[10, 26], [37, 16], [37, 78], [10, 88]], "#4fa89a", { at: [24, 48] }) + cut([[37, 16], [64, 26], [64, 88], [37, 78]], "#2f7f86", { at: [50, 52] }) + cut([[64, 26], [90, 16], [90, 78], [64, 88]], "#4fa89a", { at: [76, 50] }) + [[20, 72], [32, 56], [47, 60], [57, 42], [70, 46]].map(([x, y]) => diamond(x, y, 4.6, CREAM, 1)).join("") + diamond(80, 30, 9),
  boat: () => poly([[50, 10], [90, 40], [82, 46], [50, 23]], "#d8432f") + poly([[50, 10], [10, 40], [18, 46], [50, 23]], "#ff7a5c") + poly([[22, 44], [50, 24], [78, 44], [78, 58], [22, 58]], "#1f6472") + boat(50, 72, 42),
  // the book: open, with the moon on one page and lines on the other
  tale: () => poly([[50, 88], [94, 76], [94, 84], [50, 96]], "#a02c1a") + poly([[50, 88], [6, 76], [6, 84], [50, 96]], RED) + cut([[50, 24], [86, 12], [92, 74], [50, 87]], "#f3e2bf", { at: [72, 46], strength: .14 }) + poly([[14, 12], [50, 24], [50, 87], [8, 74]], "#2b3a78") + poly([[14, 12], [50, 24], [30, 50]], "#364890") + poly([[8, 74], [14, 12], [30, 50]], "#24316a") + crescent(30, 46, 17, "#ffe9b0") + star(40, 68, 5, GOLD, 4, .35) + [[60, 34, 82, 27], [61, 46, 83, 40], [61, 58, 84, 53], [61, 70, 76, 66]].map(([a, b, x, y]) => poly([[a, b], [x, y], [x, y + 3.6], [a, b + 3.6]], "#8b7468")).join(""),
  // the journal: a closed notebook with a star on it, and a ribbon
  book: () => poly([[22, 18], [80, 12], [86, 82], [28, 92]], "#e9d9b8") + poly([[14, 16], [74, 8], [80, 78], [20, 88]], "#1f6a78") + poly([[14, 16], [74, 8], [46, 48]], "#2c8a92") + poly([[80, 78], [20, 88], [46, 48]], "#195866") + poly([[14, 16], [24, 14.6], [30, 86.4], [20, 88]], "#12444f") + poly([[62, 9.6], [70, 8.6], [72, 34], [67, 29], [63.4, 35]], RED) + star(52, 54, 17, GOLD, 5, .46),
  gear: () => ring(8, 42, 50, 50, -90).map(([x, y], i) => { const u = (x - 50) / 42, v = (y - 50) / 42, at = (r, w) => [50 + u * r - v * w, 50 + v * r + u * w]; return poly([at(26, -11), at(42, -7.5), at(42, 7.5), at(26, 11)], lighter("#8fb3b5", [.3, .16, 0, -.18, -.24, -.12, .06, .2][i])); }).join("") + cut(ring(8, 32, 50, 50, -112.5), "#7fa6a9", { at: [46, 45] }) + cut(ring(8, 13, 50, 50, -112.5), "#f3e2bf", { at: [52, 53], strength: .1 }),
  back: () => poly([[62, 18], [28, 50], [44, 50], [74, 24]], INK) + poly([[28, 50], [62, 82], [74, 76], [44, 50]], INK),
  say: () => poly([[10, 38], [28, 38], [52, 16], [52, 84], [28, 62], [10, 62]], SEA_INK) + [[62, 36, 70, 50, 62, 64], [72, 24, 86, 50, 72, 76]].map(([a, b, c, d, e, f]) => `<polyline points="${a},${b} ${c},${d} ${e},${f}" fill="none" stroke="${SEA_INK}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>`).join(""),
  stop: () => poly([[22, 24], [78, 21], [79, 77], [23, 79]], RED),
};
export const icon = (name, cls = "icon") => svg(ICONS[name](), { cls });

// ---- the medals: a plate in the colour of its kind, and a small picture on it
const NUM = { 1: [[[.1, .3], [.45, 0], [.45, 1]]], 2: [[[0, .22], [.2, 0], [.6, 0], [.8, .22], [.8, .4], [.05, 1], [.85, 1]]], 3: [[[0, .1], [.25, 0], [.6, 0], [.8, .2], [.55, .47], [.3, .47]], [[.55, .47], [.82, .72], [.6, 1], [.2, 1], [0, .88]]], 4: [[[.6, 0], [0, .7], [.9, .7]], [[.62, .42], [.62, 1.02]]], 5: [[[.78, 0], [.1, 0], [.06, .43], [.55, .4], [.82, .66], [.6, 1], [.18, 1], [0, .88]]], 0: [[[.25, 0], [.6, 0], [.83, .22], [.83, .78], [.6, 1], [.25, 1], [.02, .78], [.02, .22], [.25, 0]]] };
function digits(text, x, y, h, c = CREAM) {        // x: the middle
  const w = h * .62, gap = h * .20, narrow = ch => (ch === "1" ? .62 : 1), all = [...text].reduce((a, ch) => a + w * narrow(ch) * .95 + gap, -gap), t = h * .19; let cx = x - all / 2, back = "", front = "";
  for (const ch of text) {
    for (const line of NUM[ch]) for (let i = 0; i < line.length - 1; i++) {
      const a = [cx + line[i][0] * w, y + line[i][1] * h], b = [cx + line[i + 1][0] * w, y + line[i + 1][1] * h], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, nx = -uy * t / 2, ny = ux * t / 2, e = t * .34, p = [[a[0] - ux * e + nx, a[1] - uy * e + ny], [b[0] + ux * e + nx, b[1] + uy * e + ny], [b[0] + ux * e - nx, b[1] + uy * e - ny], [a[0] - ux * e - nx, a[1] - uy * e - ny]];
      back += poly(p.map(q => [q[0] + 1.6, q[1] + 3]), "#0a2632", 'stroke-width="3"'); front += poly(p, mix(c, AMBER, .08 + .42 * Math.abs(uy) * (i % 2 ? 1 : .6)));
    }
    cx += w * narrow(ch) * .95 + gap;
  }
  return back + front;
}
const hourglass = () => poly([[28, 22], [72, 22], [50, 50]], SKY) + poly([[36, 32], [64, 32], [50, 50]], GOLD) + poly([[50, 50], [72, 78], [28, 78]], "#6fa9bd") + poly([[50, 62], [68, 78], [32, 78]], AMBER) + poly([[24, 15], [76, 15], [76, 23], [24, 23]], WOOD) + poly([[24, 77], [76, 77], [76, 85], [24, 85]], lighter(WOOD, -.2));
const hill = (c, x0, x1, y0, y1, px) => poly([[x0, y0], [px, y1], [px + 3, y0]], lighter(c, .16)) + poly([[px, y1], [x1, y0], [px + 3, y0]], lighter(c, -.2));
export const PICTURES = {
  hourglass,
  mirror: () => moon(50, 26, 14) + hill("#8fd0c4", 10, 60, 54, 26, 32) + hill("#6fb8b4", 42, 92, 54, 32, 70) + poly([[10, 57], [60, 57], [32, 76]], "#3f8f94") + poly([[42, 57], [92, 57], [70, 72]], "#347f88") + poly([[34, 80], [66, 80], [62, 84], [38, 84]], "#fff3d6") + poly([[42, 88], [58, 88], [55, 91], [45, 91]], "#d9cda8"),
  metronome: () => cut([[40, 16], [60, 16], [76, 82], [24, 82]], WOOD, { at: [44, 50], strength: .26 }) + poly([[43, 26], [57, 26], [66, 66], [34, 66]], "#5b3420") + poly([[49, 66], [53, 66], [70, 24], [67, 22]], CREAM) + diamond(63, 38, 6.5, GOLD, 1) + poly([[20, 78], [80, 78], [84, 88], [16, 88]], lighter(WOOD, -.25)),
  low: () => wave(70, TEAL, 4, 10, 90, 4, 12) + poly([[12, 62], [70, 30], [73, 35], [15, 66]], WOOD) + cut([[66, 26], [80, 14], [90, 20], [88, 32], [74, 40]], RED, { at: [78, 27] }),
  feather: () => poly([[22, 84], [30, 58], [50, 34], [78, 16], [48, 52]], CREAM) + poly([[22, 84], [48, 52], [78, 16], [72, 44], [54, 64], [34, 74]], lighter(SKY, .1)) + poly([[16, 90], [48, 52], [50, 55], [19, 92]], WOOD) + poly([[50, 34], [48, 52], [58, 28]], lighter(CREAM, -.12)),
  sunset: () => ring(9, 40, 50, 58, 180).slice(0, 6).map((p, i, a) => (i < 5 ? poly([[50, 58], [50 + (p[0] - 50) * .62, 58 + (p[1] - 58) * .62], [50 + (a[i + 1][0] - 50) * .62, 58 + (a[i + 1][1] - 58) * .62]], i % 2 ? AMBER : GOLD) : "")).join("") + wave(62, TEAL, 3, 12, 88, 4, 9) + wave(74, "#1f6472", 3, 22, 78, 3, 9),
  rest: () => crescent(46, 48, 32, "#fff0c8") + star(70, 32, 10, GOLD, 4, .35) + star(76, 58, 6, SKY, 4, .35),
  leaf: () => poly([[50, 12], [22, 42], [26, 66], [50, 80]], lighter(LEAF, .16)) + poly([[50, 12], [78, 42], [74, 66], [50, 80]], lighter(LEAF, -.18)) + poly([[48, 30], [52, 30], [52, 92], [48, 92]], "#3d6b34") + poly([[50, 52], [30, 42], [50, 46]], "#4e8a42") + poly([[50, 64], [70, 52], [50, 58]], "#3b6c35"),
  flower: () => ring(5, 22, 50, 48).map((p, i) => cut(ring(5, 17, p[0], p[1], -90 + i * 72), ROSE, { at: [50 + (p[0] - 50) * .8, 48 + (p[1] - 48) * .8] })).join("") + cut(ring(6, 11, 50, 48), GOLD),
  sun: () => ring(12, 42).map((p, i) => { const a = ring(12, 25, 50, 50, -105)[i], b = ring(12, 25, 50, 50, -75)[i]; return poly([a, p, b], i % 2 ? AMBER : GOLD); }).join("") + cut(ring(9, 24), "#ffe08a", { at: [45, 44] }),
  oar: () => boat(50, 66, 38) + poly([[24, 22], [28, 19], [74, 74], [70, 77]], WOOD) + cut([[14, 14], [26, 10], [34, 22], [28, 30], [16, 26]], RED, { at: [24, 20] }) + wave(80, TEAL, 3, 14, 86, 4, 7),
  five: () => digits("5", 50, 22, 52) , ten: () => digits("10", 50, 26, 46), half: () => digits("21", 50, 26, 46),
  road: () => hill("#4d8f6a", 10, 60, 48, 20, 34) + hill("#3d7a6a", 44, 92, 48, 26, 68) + poly([[10, 48], [92, 48], [86, 84], [16, 84]], "#4f8f55") + poly([[44, 48], [52, 48], [64, 60], [50, 60]], SKY) + poly([[50, 60], [64, 60], [48, 72], [30, 72]], "#6fb4cc") + poly([[30, 72], [48, 72], [62, 84], [38, 84]], "#5aa3c0"),
  peak: () => poly([[50, 12], [18, 78], [46, 78]], "#7f9aa5") + poly([[50, 12], [46, 78], [84, 78]], "#4f6b7a") + poly([[50, 12], [38, 37], [46, 32], [49, 40]], "#ffffff") + poly([[50, 12], [49, 40], [57, 33], [63, 38]], "#d5e4ec") + poly([[56, 78], [70, 52], [92, 78]], "#3f5a68"),
  compass: () => cut(ring(12, 37), "#1f6472", { at: [46, 44], strength: .3 }) + star(50, 50, 32, GOLD, 4, .24) + star(50, 50, 18, CREAM, 4, .3).replace(/<polygon/g, '<polygon transform="rotate(45 50 50)"') + cut(ring(6, 6), RED),
  clock: () => cut(ring(12, 36), CREAM, { at: [44, 42], strength: .2 }) + poly([[48, 24], [52, 24], [52, 52], [48, 52]], NAVY) + poly([[48, 50], [50, 47], [70, 60], [68, 64]], RED) + cut(ring(6, 5), NAVY),
  wishes: () => star(50, 32, 20, GOLD, 4, .42) + star(27, 64, 16, CREAM, 4, .42) + star(73, 64, 16, "#ffd88a", 4, .42),
  jar: () => cut([[34, 28], [66, 28], [76, 42], [74, 80], [26, 80], [24, 42]], "#5fa9b8", { at: [42, 50], strength: .26 }) + poly([[32, 18], [68, 18], [68, 28], [32, 28]], WOOD) + star(42, 62, 10, GOLD, 4, .4) + star(60, 56, 8, CREAM, 4, .4) + star(55, 71, 7, GOLD, 4, .4),
  hoard: () => gem(32, 58, 14, 24, AMBER) + gem(68, 58, 14, 24, ROSE) + gem(50, 48, 18, 34, GOLD) + poly([[16, 78], [84, 78], [76, 88], [24, 88]], "#5b4636"),
  surf: () => poly([[10, 82], [16, 50], [36, 26], [62, 22], [52, 40], [54, 60], [70, 72], [92, 74], [92, 86], [10, 86]], "#2a8a9c") + poly([[36, 26], [62, 22], [80, 34], [76, 46], [64, 36], [52, 40]], CREAM) + poly([[10, 82], [16, 50], [36, 26], [34, 56]], "#46b4bf") + poly([[34, 56], [54, 60], [70, 72], [30, 86]], "#1f7284"),
  shirt: () => poly([[34, 20], [50, 28], [50, 86], [28, 86], [28, 48], [16, 54], [10, 38]], lighter(RED, .12)) + poly([[66, 20], [50, 28], [50, 86], [72, 86], [72, 48], [84, 54], [90, 38]], lighter(RED, -.14)) + poly([[28, 54], [50, 56], [50, 66], [28, 64]], CREAM) + poly([[72, 54], [50, 56], [50, 66], [72, 64]], lighter(CREAM, -.12)) + poly([[40, 17], [60, 17], [50, 28]], "#a83324"),
  // one for every world, seen only after rowing it to its end
  weir: () => poly([[10, 30], [90, 30], [90, 42], [10, 42]], STONE) + [0, 1, 2, 3, 4].map(i => poly([[12 + i * 16, 42], [26 + i * 16, 42], [28 + i * 16, 78], [10 + i * 16, 78]], i % 2 ? ICE : "#7cc6cf")).join("") + poly([[8, 78], [92, 78], [84, 88], [16, 88]], "#ffffff") + boat(50, 26, 20),
  stairs: () => [[14, 24], [32, 42], [50, 60]].map(([x, y], i) => poly([[x, y], [x + 34, y], [x + 34, y + 8], [x, y + 8]], lighter("#e0b878", .1)) + poly([[x + 6, y + 8], [x + 22, y + 8], [x + 22, y + 26], [x + 6, y + 26]], i % 2 ? ICE : "#8fd6dc") + poly([[x + 22, y + 8], [x + 34, y + 8], [x + 34, y + 26], [x + 22, y + 26]], "#b98a52")).join("") + star(76, 26, 11, GOLD, 8, .6),
  grove: () => poly([[8, 74], [92, 74], [82, 88], [18, 88]], "#1c4f5c") + tree(28, 76, 54, "#2f6f62") + tree(72, 78, 58, "#27604f") + tree(50, 82, 40, "#3f8a70") + diamond(50, 30, 6, "#fff3c0", 1),
  lamps: () => lantern(18, 40, 30, "#ff6f61") + lantern(83, 42, 30, "#ffd45e") + lantern(50, 56, 56, "#ffae3c"),
  ribs: () => [0, 1, 2, 3].map(i => { const w = 36 - i * 5, x = 50, y = 24 + i * 13; return poly([[x - w, y + 26], [x - w + 5, y + 26], [x - w * .7 + 4, y + 6], [x, y + 3], [x, y - 2], [x - w * .75, y + 1]], lighter(CREAM, -.05 * i)) + poly([[x + w, y + 26], [x + w - 5, y + 26], [x + w * .7 - 4, y + 6], [x, y + 3], [x, y - 2], [x + w * .75, y + 1]], lighter(CREAM, -.14 - .05 * i)); }).join("") + moon(50, 72, 11),
  frost: () => ring(6, 40).map((p, i) => poly([[50, 50], [50 + (p[0] - 50) * .55 - (p[1] - 50) * .14, 50 + (p[1] - 50) * .55 + (p[0] - 50) * .14], p], lighter(ICE, .3)) + poly([[50, 50], [50 + (p[0] - 50) * .55 + (p[1] - 50) * .14, 50 + (p[1] - 50) * .55 - (p[0] - 50) * .14], p], i % 2 ? "#8fbbd6" : "#a7cde2")).join("") + cut(ring(6, 12, 50, 50, -60), "#ffffff"),
  thunder: () => cut([[14, 52], [22, 34], [40, 24], [62, 26], [82, 38], [88, 54]], "#7a7fae", { at: [46, 38], strength: .3 }) + poly([[54, 52], [36, 72], [48, 72], [40, 92], [66, 64], [53, 64], [62, 52]], GOLD),
  gap: () => cut(ring(10, 38), "#141a3c", { at: [44, 44], strength: .2 }) + [[30, 34, 4], [66, 28, 5], [74, 56, 4], [36, 70, 5], [60, 74, 3.5], [24, 52, 3]].map(([x, y, r]) => star(x, y, r, CREAM, 4, .35)).join("") + `<circle cx="50" cy="50" r="12" fill="#04061a" stroke="#fff3d6" stroke-width="2.5"/>`,
  fifty: () => digits("50", 50, 24, 40) + diamond(50, 80, 8), hundred: () => digits("100", 50, 28, 36) + diamond(38, 80, 7) + diamond(62, 80, 7),
};
// a postage stamp: its edge full of small round bites, and a field in the colour of its kind
const FIELD = { calm: "#1f6a78", far: "#a4402c", play: "#5a3f7c", place: "#b0791c" }, BITE = 2.7;
const EDGE = (() => {
  const w = 100, h = 116, bites = (n, l, at, turn) => Array.from({ length: n }, (_, i) => { const m = (i + .5) * l / n, k = turn * BITE; return `L${at(m - k)}A${BITE} ${BITE} 0 0 0 ${at(m + k)}`; }), back = a => a.reverse();
  return `M0 0${bites(11, w, x => `${f1(x)} 0`, 1).join("")}L${w} 0${bites(13, h, y => `${w} ${f1(y)}`, 1).join("")}L${w} ${h}${back(bites(11, w, x => `${f1(x)} ${h}`, -1)).join("")}L0 ${h}${back(bites(13, h, y => `0 ${f1(y)}`, -1)).join("")}Z`;
})();
/** won: the stamp itself. Otherwise the empty place for it in the album: known: with a hint of the picture, else a question mark. */
export function emblem(picture, kind, { won = true, known = true } = {}) {
  const inner = known ? `<g transform="translate(50 58) scale(.76) translate(-50 -50)" ${won ? "" : 'class="unwon"'}>${PICTURES[picture]()}</g>` : `<text x="50" y="75" text-anchor="middle">?</text>`;
  const ground = won ? `<path d="${EDGE}" fill="#fdf5e4"/>` + cut([[8.5, 9], [91.5, 8.5], [91.5, 107.5], [8.5, 107]], FIELD[kind], { at: [40, 44], strength: .13 }) : `<path d="M3 3H97V113H3Z" fill="#6b452012" stroke="#8d7a5c" stroke-width="2" stroke-dasharray="6 5"/>`;
  return svg(ground + inner, { cls: won ? "emblem won" : "emblem", box: "0 0 100 116" });
}
const STAR = ring(4, 45).flatMap((p, i) => [p, ring(4, 19.5, 50, 50, -45)[i]]).map(p => p.map(f1).join()).join(" ");
/** A goal: reached, or only the place for its star. */
export const wishStar = on => svg(on ? `<polygon points="${STAR}" fill="${GOLD}" stroke="#7a4300" stroke-width="7" stroke-linejoin="round"/>${star(50, 50, 45, GOLD, 4, .44)}` : `<polygon points="${STAR}" fill="#2b214012" stroke="#2b2140a8" stroke-width="4.5" stroke-linejoin="round"/>`, { cls: "wish" });

const FIVE = [0, 1, 2].map(k => { const x = 50 + k * 100, y = 52, tips = ring(5, 44, x, y).flatMap((p, i) => [p, ring(5, 20, x, y, -54)[i]]); return { x, y, tips, line: tips.map(p => p.map(f1).join()).join(" ") }; });
/** The three stars of a landmark: gold for those you have, and empty places for the others. */
export const starline = n => svg(FIVE.map(({ x, y, tips, line }, k) => (k < n ? `<polygon points="${line}" fill="#7a4300" stroke="#7a4300" stroke-width="13" stroke-linejoin="round"/>${tips.map((p, i) => poly([p, tips[(i + 1) % 10], [x, y]], lighter("#ffc531", [.42, -.10, -.02, -.2, -.12, -.22, .02, .2, .34, .5][i]))).join("")}` : `<polygon points="${line}" fill="#fffaf0" stroke="#6b5a72" stroke-width="8" stroke-linejoin="round"/>`)).join(""), { cls: "stars", box: "0 0 300 100" });

// ---- what was found in the boat: eight plain shapes in any colour
const SHAPES = {
  disc: c => cut(ring(9, 34, 50, 50), c, { at: [42, 40], strength: .34 }) + cut(ring(7, 15, 50, 50), lighter(c, -.22), { at: [54, 56], strength: .3 }),
  cloth: c => cut([[26, 18], [62, 14], [68, 44], [88, 62], [80, 82], [34, 84], [22, 60]], c, { at: [48, 52], strength: .3 }) + poly([[26, 18], [62, 14], [64, 26], [25, 30]], lighter(c, .3)),
  shard: c => cut([[50, 10], [76, 34], [68, 74], [44, 90], [24, 58], [30, 28]], c, { at: [44, 44], strength: .4 }),
  feather: c => poly([[22, 84], [30, 58], [50, 34], [78, 16], [48, 52]], lighter(c, .16)) + poly([[22, 84], [48, 52], [78, 16], [72, 44], [54, 64], [34, 74]], lighter(c, -.16)) + poly([[16, 90], [48, 52], [50, 55], [19, 92]], lighter(c, -.4)),
  jar: c => cut([[36, 32], [64, 32], [76, 46], [72, 84], [28, 84], [24, 46]], c, { at: [42, 54], strength: .32 }) + poly([[34, 20], [66, 20], [66, 32], [34, 32]], lighter(c, -.34)) + poly([[34, 20], [50, 20], [50, 32], [34, 32]], lighter(c, -.2)),
  key: c => cut(ring(7, 19, 34, 32), c, { at: [30, 26], strength: .34 }) + cut(ring(6, 8, 34, 32), "#f3e2bf") + poly([[44, 40], [50, 35], [84, 76], [78, 82]], lighter(c, .06)) + poly([[70, 72], [62, 80], [57, 74], [65, 66]], lighter(c, -.16)) + poly([[80, 82], [72, 90], [67, 84], [75, 76]], lighter(c, -.2)),
  paper: c => poly([[18, 26], [74, 16], [84, 70], [28, 82]], c) + poly([[18, 26], [74, 16], [50, 50]], lighter(c, .22)) + poly([[74, 16], [84, 70], [50, 50]], lighter(c, -.14)) + [[34, 62, 66, 56], [36, 70, 60, 65]].map(([a, b, x, y]) => poly([[a, b], [x, y], [x + .6, y + 3], [a + .6, b + 3]], lighter(c, -.45))).join(""),
  seed: c => cut([[50, 14], [70, 40], [66, 72], [50, 88], [34, 72], [30, 40]], c, { at: [44, 44], strength: .36 }) + poly([[50, 14], [58, 8], [56, 20]], lighter(c, -.3)),
};
/** One found thing, or only its place on the shelf. */
export const find = t => svg(t ? SHAPES[t.shape](t.colour) : `<path d="M50 9L79 21 91 50 79 79 50 91 21 79 9 50 21 21Z" fill="#6b452012" stroke="#8d7a5c" stroke-width="2.4" stroke-dasharray="7 6"/><text x="50" y="66" text-anchor="middle">?</text>`, { cls: t ? "find won" : "find" });

// ---- the moon, as she hangs behind the boat: the same triangles, lit from the same side
const BALL = (() => { const { v, f } = ICO[2], r = mulberry(12), pits = Array.from({ length: 9 }, () => { const y = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q, .2 + r() * .24]; }); return f.map(t => { const p = t.map(i => v[i]), n = [0, 1, 2].map(k => (p[0][k] + p[1][k] + p[2][k]) / 3), l = Math.hypot(...n); let s = .95 + r() * .1; for (const q of pits) if (Math.hypot(n[0] / l - q[0], n[1] / l - q[1], n[2] / l - q[2]) < q[3]) s *= .86; return { p, n: n.map(x => x / l), s }; }); })();
/** full: 0 is new, 1 is full. Draws her in the middle of the canvas with her glow around her. */
export function drawMoon(canvas, full, spin = .4, glow = 1) {
  const size = canvas.clientWidth || +canvas.getAttribute("width") || 120, k = Math.min(3, globalThis.devicePixelRatio || 1); if (canvas.width !== Math.round(size * k)) canvas.width = canvas.height = Math.round(size * k);
  const g = canvas.getContext("2d"), c = canvas.width / 2, r = c * .62; g.clearRect(0, 0, canvas.width, canvas.height);
  const h = g.createRadialGradient(c, c, r * .8, c, c, c); h.addColorStop(0, `rgba(255,222,150,${.42 * glow})`); h.addColorStop(1, "rgba(255,222,150,0)"); g.fillStyle = h; g.fillRect(0, 0, canvas.width, canvas.height);
  const a = Math.acos(Math.min(1, Math.max(-1, 2 * full - 1))), L = [Math.sin(a), .10, Math.cos(a)], ll = Math.hypot(...L), cs = Math.cos(spin), sn = Math.sin(spin), turn = q => [q[0] * cs + q[2] * sn, q[1], -q[0] * sn + q[2] * cs];
  for (const t of BALL) {
    const n = turn(t.n); if (n[2] < -.12) continue;
    const e = (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / ll, x = Math.min(1, Math.max(0, (e + .10) / .26)), lit = x * x * (3 - 2 * x), q = (.72 + .28 * Math.max(0, e)) * t.s, col = [[38, 48, 78], [255, 240, 208]].map(b => b.map(v => v * (b[0] > 99 ? q : t.s)));
    g.fillStyle = g.strokeStyle = `rgb(${[0, 1, 2].map(i => Math.round(col[0][i] + (col[1][i] - col[0][i]) * lit)).join()})`; g.lineWidth = k * .6; g.beginPath();
    t.p.forEach((p, i) => { const s = turn(p); g[i ? "lineTo" : "moveTo"](c + s[0] * r, c - s[1] * r); }); g.closePath(); g.fill(); g.stroke();
  }
}
/** The moon's fullness for a place on the way, as the game shows her. */
export const fullness = share => {
  const s = Math.min(1, Math.max(0, share)), ease = (a, b) => { const t = Math.min(1, Math.max(0, (s - a) / (b - a))); return t * t * (3 - 2 * t); }, whole = .08 + .92 * s ** .7;
  return whole + (.47 - whole) * ease(.385, .497) * (1 - ease(.5728, .5967));       // where she is kept there is a little less of her every day, and she is that thin until, long after, she has begun to shine again
};
/** Has she come up behind the boat yet? metres: on the whole way. Whoever stops before that is told it again from the beginning, and nothing in the menus shows her or names her. */
export const met = metres => metres >= 81;
