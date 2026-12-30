// The whole way on one drawn map, from your own jetty upward. Every world is painted here in flat triangles, by a few
// rules of its own; what has not been reached lies under mist, without a name or a shape that would tell.
import { WORLDS, TOTAL, along } from "../worlds/index.js";
import { MARK_EVERY } from "../course.js";
import { clamp, fbm, h2, lerp, mulberry, noise, smooth } from "../maths.js";
import { cut, drawMoon, fullness, lighter, mix, poly, svg } from "../draw.js";
import { far } from "../records.js";
import { anew, whereabouts } from "../journey.js";
import { FINDS, foundIn } from "../finds.js";
import { bar, h, pic, sign } from "./ui.js";

const W = 400, TALL = 980, MIST = 170, FOOT = 150, SKY = 110;         // in the map's own measure: width, a reached world, a hidden one, and room below the first and above the last
const BENDS = [[92, 2.1, .3], [78, 1.6, 1.4], [104, 2.4, 2.2], [70, 2.8, .5], [88, 1.4, 3.0], [96, 1.7, .9], [110, 2.0, 1.9], [82, 1.3, .2]];
/** Where the course runs in world k at t, from 0 at its beginning (below) to 1. */
const course = (k, t) => { const [a, n, p] = BENDS[k]; return W / 2 + a * Math.sin(6.283 * n * t + p) * Math.sin(Math.PI * clamp(t)) ** .5; };

// ---- painting
const pen = (g, pts, fill, alpha = 1) => { g.globalAlpha = alpha; g.fillStyle = g.strokeStyle = fill; g.lineWidth = .6; g.beginPath(); pts.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.closePath(); g.fill(); if (alpha === 1) g.stroke(); g.globalAlpha = 1; };
const glow = (g, x, y, r, c, a = .5) => { const q = g.createRadialGradient(x, y, 0, x, y, r), [R, G, B] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); q.addColorStop(0, `rgba(${R},${G},${B},${a})`); q.addColorStop(1, `rgba(${R},${G},${B},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
/** A field of triangles from y0 down to y1. at(x, y) gives { c: colour, z: height } for the middle of one. */
function field(g, y0, y1, seed, at, step = 36, alpha = 1) {
  const n = Math.round(W / step), m = Math.max(1, Math.round((y1 - y0) / step)), r = mulberry(seed), jig = (i, j) => [(i + (i % n ? (h2(i + seed, j) - .5) * .72 : 0)) * W / n, y0 + (j + (j % m ? (h2(i, j + seed) - .5) * .72 : 0)) * (y1 - y0) / m];
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const a = jig(i, j), b = jig(i + 1, j), c = jig(i + 1, j + 1), d = jig(i, j + 1);
    for (const t of (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
      const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3, q = at(x, y); if (!q) continue;
      // light from the top left: a slope that falls away to the lower right is in shade
      const e = 14, lit = clamp((at(x + e, y + e)?.z ?? q.z) - q.z, -1, 1) * .8;
      pen(g, t, lighter(q.c, clamp(lit * .5 + (r() - .5) * .09, -.42, .34)), q.a ?? alpha);
    }
  }
}
/** The course as a ribbon of facets. w(t): half its width. */
function ribbon(g, k, y, w, colours, { from = 0, to = 1, alpha = 1, seed = 1 } = {}) {
  const n = 44, r = mulberry(seed + k); let last = null;
  for (let i = 0; i <= n; i++) {
    const t = lerp(from, to, i / n), x = course(k, t), dx = course(k, t + .004) - course(k, t - .004), l = Math.hypot(dx, .008 * TALL), nx = .008 * TALL / l, ny = dx / l, ww = w(t) * (.86 + .28 * r()), p = [[x - nx * ww, y(t) - ny * ww], [x + nx * (r() - .5) * ww * .7, y(t)], [x + nx * ww, y(t) + ny * ww]];
    if (last) for (const [a, b] of [[0, 1], [1, 2]]) { pen(g, [last[a], last[b], p[b]], colours[Math.floor(r() * colours.length)], alpha); pen(g, [last[a], p[b], p[a]], colours[Math.floor(r() * colours.length)], alpha); }
    last = p;
  }
}
const shade = (g, x, y, w) => pen(g, [[x - w * .2, y - w * .1], [x + w * .5, y - w * .22], [x + w * 1.2, y + w * .1], [x + w * .5, y + w * .3], [x - w * .1, y + w * .18]], "#04161f", .22);
const pine = (g, x, y, s, c = "#2f7a5a") => { shade(g, x, y, s); pen(g, [[x - s * .09, y], [x + s * .09, y], [x + s * .07, y - s * .4], [x - s * .07, y - s * .4]], "#5b3b28"); for (let k = 0; k < 3; k++) { const b = y - s * (.25 + k * .42), w = s * (.52 - k * .12), u = b - s * .72; pen(g, [[x - w, b], [x + w * .1, b + s * .08], [x, u]], lighter(c, .16)); pen(g, [[x + w * .1, b + s * .08], [x + w, b], [x, u]], lighter(c, -.2)); } };
const round = (g, x, y, s, c) => { shade(g, x, y, s); pen(g, [[x - s * .08, y], [x + s * .08, y], [x + s * .06, y - s * .6], [x - s * .06, y - s * .6]], "#6b4630"); const o = Array.from({ length: 7 }, (_, i) => [x + Math.cos(i * .8976 + .3) * s * .58, y - s * 1.05 + Math.sin(i * .8976 + .3) * s * .56]), m = [x - s * .14, y - s * 1.22]; o.forEach((p, i) => { const q = o[(i + 1) % 7]; pen(g, [p, q, m], lighter(c, clamp(((m[0] - (p[0] + q[0]) / 2) + (m[1] - (p[1] + q[1]) / 2) * 1.3) / s * .34, -.28, .26))); }); };
const rock = (g, x, y, s, c = "#8a9a9c") => { shade(g, x, y, s * .8); pen(g, [[x - s * .6, y], [x - s * .35, y - s * .6], [x + s * .1, y - s * .8], [x, y + s * .1]], lighter(c, .18)); pen(g, [[x + s * .1, y - s * .8], [x + s * .6, y - s * .3], [x + s * .7, y], [x, y + s * .1]], lighter(c, -.18)); };
const house = (g, x, y, s, wall, roof, lit = 0) => { shade(g, x, y, s); pen(g, [[x - s * .5, y], [x + s * .1, y + s * .12], [x + s * .1, y - s * .5], [x - s * .5, y - s * .6]], lighter(wall, .08)); pen(g, [[x + s * .1, y + s * .12], [x + s * .6, y - s * .05], [x + s * .6, y - s * .62], [x + s * .1, y - s * .5]], lighter(wall, -.22)); pen(g, [[x - s * .58, y - s * .58], [x + s * .1, y - s * .46], [x - s * .02, y - s * 1.0], [x - s * .5, y - s * 1.05]], lighter(roof, .12)); pen(g, [[x + s * .1, y - s * .46], [x + s * .66, y - s * .60], [x - s * .02, y - s * 1.0]], lighter(roof, -.2)); if (lit) { pen(g, [[x - s * .34, y - s * .12], [x - s * .14, y - s * .09], [x - s * .14, y - s * .32], [x - s * .34, y - s * .36]], "#ffd98a"); pen(g, [[x + s * .26, y - s * .10], [x + s * .42, y - s * .15], [x + s * .42, y - s * .36], [x + s * .26, y - s * .31]], "#ffc15a"); } };
const boat = (g, x, y, s, c, tilt = 0) => { const q = (a, b) => [x + (a * Math.cos(tilt) - b * Math.sin(tilt)) * s, y + (a * Math.sin(tilt) + b * Math.cos(tilt)) * s]; pen(g, [q(-1, -.25), q(0, -.05), q(1, -.25), q(.5, .2), q(-.5, .2)], lighter(c, -.2)); pen(g, [q(-1, -.25), q(0, -.42), q(1, -.25), q(0, -.05)], lighter(c, .12)); };
/** Things strewn over the land, the far ones first. put(x, y, r, d): d is how far from the course. */
function strew(k, y, n, seed, put, keep = 26) { const r = mulberry(seed), all = []; for (let i = 0; i < n; i++) { const t = r(), x = r() * W, d = Math.abs(x - course(k, t)); if (d > keep) all.push([x, y(t), r(), d, t]); } all.sort((a, b) => a[1] - b[1]); for (const q of all) put(...q); }

const land = (k, y0, x, y) => { const t = 1 - (y - y0) / TALL, d = Math.abs(x - course(k, t)); return { t, d, z: fbm(x * .016 + k * 9, y * .016) * 3.2 + smooth(20, 130, d) * 1.6 }; };
const PAINT = [
  function river(g, y0, y) {          // home: meadow, pines, red rock, blossom, autumn
    const G = [["#7fb45c", "#8cbf62"], ["#4f8f5c", "#5a9a5e"], ["#b86f4a", "#c4825a"], ["#93bd72", "#a3c67e"], ["#c39a45", "#d0a84e"]], zone = t => clamp(t * 5 - .001, 0, 4.99), ground = (x, t, z) => { const q = zone(t + (noise(x * .02, t * 9) - .5) * .06), i = Math.floor(q), f = smooth(.78, 1, q - i), c = i => mix(...G[i], clamp(z - 1.6)); return f ? mix(c(i), c(Math.min(4, i + 1)), f) : c(i); };
    field(g, y0, y0 + TALL + FOOT + 20, 11, (x, yy) => { const q = land(0, y0, x, yy), under = smooth(0, .115, -q.t); return { c: mix(q.d < 32 && q.t > 0 ? mix("#dcc48c", ground(x, q.t, q.z), smooth(23, 32, q.d)) : ground(x, q.t, q.z), "#0d2f3d", under), z: q.z * (1 - under * .7) }; }, 33);      // and on below the first landing stage, going under
    ribbon(g, 0, y, t => lerp(15, 23, t), ["#2b9aa8", "#339fae", "#2791a2", "#41adb5"]);
    strew(0, y, 230, 5, (x, yy, r, d, t) => { const i = Math.floor(zone(t)), s = 11 + r * 9; if (i === 1 || (i === 0 && r > .8)) pine(g, x, yy, s, "#2f7a5a"); else if (i === 2) { if (r > .45) rock(g, x, yy, s * 1.1, "#a5563a"); } else round(g, x, yy, s * .8, i === 3 ? (r > .3 ? "#f3a5c4" : "#8fc46c") : i === 4 ? (r > .5 ? "#e38a2e" : "#d9572e") : "#5fa04e"); }, 38);
    house(g, course(0, .02) - 52, y(.012), 25, "#f0dfc0", "#c5543a", 1);
    const x = course(0, 1), yy = y(.992); pen(g, [[x - 74, yy - 16], [x + 74, yy - 16], [x + 82, yy + 5], [x - 82, yy + 5]], "#a9b6b6"); for (let i = -2; i <= 2; i++) pen(g, [[x + i * 13 - 6, yy - 8], [x + i * 13 + 6, yy - 8], [x + i * 13 + 7, yy + 12], [x + i * 13 - 7, yy + 12]], i % 2 ? "#e6f7f6" : "#bfe6e8");
  },
  function stair(g, y0, y) {
    const step = t => Math.floor(t * 9) / 9, C = ["#d9b277", "#e6c48a", "#cfa267", "#dfba80"];
    field(g, y0, y0 + TALL, 21, (x, yy) => { const q = land(1, y0, x, yy), s = Math.floor(q.t * 9 + (noise(x * .03, 4) - .5) * .5); return { c: q.d > 90 && noise(x * .03, yy * .03) > .52 ? "#9db45e" : C[((s % 4) + 4) % 4], z: q.z * .6 + (q.t * 9 % 1) * -2 }; }, 31);
    ribbon(g, 1, y, t => 20 + 12 * Math.sin((t * 9 % 1) * Math.PI), ["#3fc0c4", "#52ccca", "#34b2bd", "#6ad8d2"]);
    for (let i = 1; i < 9; i++) { const t = i / 9, x = course(1, t), yy = y(t); pen(g, [[x - 66, yy - 7], [x + 66, yy - 9], [x + 74, yy + 12], [x - 72, yy + 14]], "#a87c48"); for (let j = -3; j <= 2; j++) pen(g, [[x + j * 8, yy - 10], [x + j * 8 + 8, yy - 10], [x + j * 8 + 9, yy + 19], [x + j * 8 - 1, yy + 19]], j % 2 ? "#ffffff" : "#cdf1f2"); pen(g, [[x - 30, yy + 16], [x + 28, yy + 15], [x + 36, yy + 25], [x - 36, yy + 26]], "#f4fffd", .85); }
    strew(1, y, 80, 7, (x, yy, r, d) => (r > .4 ? pine(g, x, yy, 13 + r * 9, "#5b8a3c") : rock(g, x, yy, 14 + r * 10, "#c99a5e")), 56);
  },
  function wood(g, y0, y) {
    field(g, y0, y0 + TALL, 31, (x, yy) => { const q = land(2, y0, x, yy); return { c: mix("#1d5a63", "#0f3340", clamp(q.d / 120 + noise(x * .03, yy * .03) * .4 - .2)), z: q.z * .35 }; }, 34);
    ribbon(g, 2, y, () => 20, ["#2f7f80", "#2a7478", "#368a86"], { alpha: .8 });
    strew(2, y, 120, 9, (x, yy, r) => { const s = 18 + r * 20; pen(g, [[x - 16 - r * 8, yy + 2], [x + 16 + r * 8, yy + 2], [x + 8, yy + 7], [x - 8, yy + 7]], "#0b2933", .7); pen(g, [[x - 4, yy + 3], [x + 5, yy + 3], [x + 3, yy - s], [x - 2, yy - s]], "#2a2f3a"); round(g, x, yy - s * .35, s * .8, r > .5 ? "#1f5f56" : "#27504f"); }, 34);
    const r = mulberry(4); for (let i = 0; i < 34; i++) { const t = r(), x = course(2, t) + (r() - .5) * 80, yy = y(t) + r() * 10; glow(g, x, yy, 13, "#ffe7a0", .55); pen(g, [[x, yy - 2.4], [x + 2, yy], [x, yy + 2.4], [x - 2, yy]], "#fff3c8"); }
  },
  function city(g, y0, y) {
    field(g, y0, y0 + TALL, 41, (x, yy) => { const q = land(3, y0, x, yy); return { c: mix("#2a2f5e", "#3a2f5a", noise(x * .02, yy * .02)), z: q.z * .4 }; }, 36);
    for (let j = 1; j < 7; j++) { const yy = y(j / 7); pen(g, [[0, yy - 6], [W, yy - 12], [W, yy + 2], [0, yy + 8]], "#23507c"); }
    ribbon(g, 3, y, () => 22, ["#2c6a94", "#2a5f8a", "#367aa0", "#7a6a7c"]);
    strew(3, y, 210, 3, (x, yy, r) => house(g, x, yy, 17 + r * 13, ["#d98a5c", "#b7597a", "#5b6fae", "#d9b070"][Math.floor(r * 4)], ["#6b2f4a", "#33406e", "#7a3a34"][Math.floor(r * 3)], 1), 40);
    const r = mulberry(8); for (let i = 0; i < 46; i++) { const t = i / 46, x = course(3, t) + (i % 2 ? 29 : -29), yy = y(t); glow(g, x, yy, 17, i % 3 ? "#ffb54a" : "#ff6f61", .6); pen(g, [[x - 2.6, yy - 3.4], [x + 2.6, yy - 3.4], [x + 3, yy + 2.6], [x - 3, yy + 2.6]], i % 3 ? "#ffd98a" : "#ff9a80"); }
    for (const [x, t, c] of [[80, .3, "#ff8fb0"], [320, .52, "#ffd45e"], [90, .8, "#8fe0ff"]]) for (let i = 0; i < 12; i++) { const a = i * .5236, q = 12 + r() * 6, l = 27 + r() * 9, yy = y(t); pen(g, [[x + Math.cos(a) * q, yy + Math.sin(a) * q], [x + Math.cos(a + .05) * l, yy + Math.sin(a + .05) * l], [x + Math.cos(a - .05) * l, yy + Math.sin(a - .05) * l]], c, .9); }
  },
  function deep(g, y0, y) {
    field(g, y0, y0 + TALL, 51, (x, yy) => { const q = land(4, y0, x, yy), m = 1 - Math.abs(q.t - .5) * 2; return { c: mix("#14527a", "#061a34", clamp(m * 1.25 + (noise(x * .02, yy * .02) - .5) * .3)), z: q.z * .5 }; }, 38);
    ribbon(g, 4, y, () => 17, ["#1a5a86", "#1d6490", "#174f78"], { alpha: .55 });
    strew(4, y, 90, 6, (x, yy, r) => { if (r > .45) for (let i = 0; i < 3; i++) { const a = x + (i - 1) * 6, s = 22 + r * 26; pen(g, [[a - 2, yy], [a + 3, yy], [a + 5 * Math.sin(i + r * 9), yy - s * .6], [a + 2, yy - s]], i % 2 ? "#1f7a70" : "#2a9180"); } else rock(g, x, yy, 18 + r * 22, "#2a4a68"); }, 40);
    for (let i = 0; i < 6; i++) { const t = .56 + i * .024, x = course(4, t), yy = y(t), w = 52 - Math.abs(i - 2) * 7; for (const s of [-1, 1]) pen(g, [[x, yy - 15], [x + s * w * .8, yy - 7], [x + s * w, yy + 17], [x + s * (w - 6), yy + 17], [x + s * w * .7, yy - 1], [x, yy - 9]], lighter("#dfe6dc", s > 0 ? -.18 : 0)); } glow(g, course(4, .62), y(.62), 74, "#ffe7a8", .5);
    const r = mulberry(2); for (let i = 0; i < 60; i++) { const t = r(); pen(g, Array.from({ length: 6 }, (_, k) => { const s = 1.4 + (i % 4); return [course(4, t) + (r() * 0 + h2(i, 1) - .5) * 160 + Math.cos(k * 1.047) * s, y(t) + Math.sin(k * 1.047) * s]; }), "#9fdcea", .45); }
  },
  function white(g, y0, y) {
    field(g, y0, y0 + TALL, 61, (x, yy) => { const q = land(5, y0, x, yy); return { c: mix("#eef7fb", "#b9d8ea", clamp(noise(x * .025, yy * .025) * 1.3 - .1)), z: q.z * .55 }; }, 40);
    ribbon(g, 5, y, () => 13, ["#a5cfe4", "#93c2dc", "#b4d9ea"]);
    g.strokeStyle = "#6fa3c4"; g.lineWidth = 1.3; const r = mulberry(6); for (let i = 0; i < 26; i++) { let x = r() * W, yy = y(r()); g.beginPath(); g.moveTo(x, yy); for (let k = 0; k < 5; k++) { x += (r() - .5) * 60; yy += (r() - .3) * 34; g.lineTo(x, yy); } g.stroke(); }
    strew(5, y, 44, 12, (x, yy, s) => (s > .45 ? (shade(g, x, yy, 12), boat(g, x, yy, 13 + s * 8, ["#b5573c", "#4a6a8a", "#c79a4a", "#6d7f66"][Math.floor(s * 40) % 4], (s - .7) * 1.6)) : rock(g, x, yy, 18 + s * 30, "#d3e8f2")), 34);
  },
  function storm(g, y0, y) {
    field(g, y0, y0 + TALL, 71, (x, yy) => { const q = land(6, y0, x, yy), n = noise(x * .014, yy * .014); return { c: mix("#4a4f78", n > .6 ? "#e0a066" : "#8d86ae", clamp(n * 1.4 - .3)), z: n * 5 }; }, 44);
    strew(6, y, 74, 4, (x, yy, r) => { const s = 24 + r * 30, c = r > .5 ? "#a9a3c8" : "#6d6b98"; pen(g, [[x - s, yy], [x - s * .6, yy - s * .5], [x, yy - s * .3], [x, yy + s * .12]], lighter(c, .14)); pen(g, [[x, yy - s * .3], [x - s * .6, yy - s * .5], [x - s * .1, yy - s * .75], [x + s * .5, yy - s * .55]], lighter(c, .26)); pen(g, [[x, yy - s * .3], [x + s * .5, yy - s * .55], [x + s, yy], [x, yy + s * .12]], lighter(c, -.16)); }, 34);
    ribbon(g, 6, y, () => 11, ["#fff0c8", "#ffe2a4", "#ffd98a"], { alpha: .75 });
    for (const [x, t] of [[70, .24], [322, .44], [100, .7], [300, .88]]) { const yy = y(t); glow(g, x, yy, 46, "#cfd8ff", .5); pen(g, [[x, yy - 34], [x - 12, yy + 2], [x - 1, yy + 1], [x - 9, yy + 32], [x + 12, yy - 8], [x + 2, yy - 7], [x + 9, yy - 34]], "#fffbe0"); }
  },
  function empty(g, y0, y, there) {
    field(g, y0, y0 + TALL, 81, (x, yy) => { const n = noise(x * .012 + 3, yy * .012); return { c: mix("#090d2a", n > .55 ? "#4a2f7a" : "#143a63", clamp(n * 1.5 - .55)), z: n * 1.5 }; }, 46);
    const r = mulberry(5); for (let i = 0; i < 190; i++) { const x = r() * W, yy = y(r()), s = .7 + r() ** 4 * 3.4; if (s > 2.6) glow(g, x, yy, 12, "#cfe0ff", .5); pen(g, [[x, yy - s * 1.5], [x + s, yy], [x, yy + s * 1.5], [x - s, yy]], i % 5 ? "#ffffff" : "#ffe3a8"); }
    ribbon(g, 7, y, () => 5, ["#ffe7b0", "#fff3d6"], { alpha: .5, to: .93 });
    const x = course(7, .965), yy = y(.955); glow(g, x, yy, 80, "#fff0c0", .5); pen(g, Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * .3927) * 24, yy + Math.sin(i * .3927) * 24]), "#fff3d0"); pen(g, Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * .3927) * 20, yy + Math.sin(i * .3927) * 20]), "#04061a"); if (there) pen(g, Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * .3927) * 20.6, yy + Math.sin(i * .3927) * 20.6]), "#fff6df");
  },
];
function light(g, x, y, lit, s = 1) {
  if (lit) glow(g, x, y - 17 * s, 30 * s, "#ffc545", .75); else shade(g, x, y, 8 * s);
  const c = lit ? "#f3e4c8" : "#4b6670"; pen(g, [[x - 4 * s, y], [x + .6 * s, y + 1.4 * s], [x + .4 * s, y - 13 * s], [x - 2.8 * s, y - 13 * s]], lighter(c, .06)); pen(g, [[x + .6 * s, y + 1.4 * s], [x + 4.4 * s, y - .6 * s], [x + 2.8 * s, y - 13 * s], [x + .4 * s, y - 13 * s]], lighter(c, -.24));
  pen(g, [[x - 4.4 * s, y - 13 * s], [x + 4.4 * s, y - 13 * s], [x + 3.4 * s, y - 20 * s], [x - 3.4 * s, y - 20 * s]], lit ? "#ffd45e" : "#25424d"); pen(g, [[x - 5 * s, y - 20 * s], [x + 5 * s, y - 20 * s], [x, y - 26 * s]], lit ? "#d8583c" : "#35545f");
}

/** What there still is to get in world k: its stars, and the things that drift there. */
const gained = (j, k) => ({ stars: Array.from({ length: 15 }, (_, i) => j.stars[`${k}:${i + 1}`] ?? 0).reduce((a, n) => a + n, 0), found: foundIn(j.found, WORLDS[k].id).length, of: FINDS[WORLDS[k].id].length });
/** arg: { world, metres } of a place that was touched, to begin a row there again. */
export default function map(game, arg, screens) {
  const { journey: j } = game, done = j.finished, top = done ? WORLDS.length - 1 : j.reached, open = WORLDS.slice(0, top + 1), here = whereabouts(j), hidden = WORLDS.length - 1 - top;
  const high = FOOT + open.length * TALL + (hidden ? MIST * hidden + 60 : SKY), floor = k => high - FOOT - k * TALL, Y = k => t => floor(k) - t * TALL;            // y of t in world k
  const canvas = h("canvas"), box = h("div.land", { style: `max-width:560px;margin-inline:auto;aspect-ratio:${W}/${high}` }, canvas), pos = (x, y) => `left:${x / W * 100}%;top:${y / high * 100}%`;
  const at = whereabouts(j), k0 = at.world, t0 = at.metres / WORLDS[k0].metres, mine = done || k0 < j.world ? 1 : 0;

  function draw() {
    const w = box.clientWidth, scale = w / W * Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(W * scale); canvas.height = Math.round(high * scale);
    const g = canvas.getContext("2d"); g.scale(scale, scale); g.fillStyle = "#0d2f3d"; g.fillRect(0, 0, W, high);
    if (!hidden) field(g, 0, SKY + 6, 92, (x, y) => ({ c: mix("#090d2a", "#17285c", noise(x * .012 + 3, y * .02)), z: noise(x * .02, y * .02) }), 46);
    open.forEach((world, k) => {
      const y0 = floor(k) - TALL; g.save(); g.beginPath(); g.rect(0, y0 - 1, W, TALL + 2 + (k ? 0 : FOOT)); g.clip(); PAINT[k](g, y0, Y(k), done || !!j.ending); g.restore();
      if (k) { const c = floor(k); field(g, c - 46, c + 46, 95 + k, (x, y) => ({ c: "#dfeaf0", z: noise(x * .03, y * .05) * 2, a: .62 * (1 - Math.abs(y - c) / 48) }), 30); }
      // the line already rowed
      const far = k < j.world || done ? 1 : k === j.world ? j.metres / world.metres : 0;
      for (let t = .012; t < far - .004; t += .0135) { const x = course(k, t), y = Y(k)(t); pen(g, [[x, y - 3], [x + 2.6, y], [x, y + 3], [x - 2.6, y]], "#fff3d6", .95); }
      for (let i = 15; i >= 1; i--) { const t = i * MARK_EVERY / world.metres, s = i % 2 ? 1 : -1; light(g, course(k, t) + s * 37, Y(k)(t) + 6, t <= far + 1e-6, 1.15); }
      // ahead of you the mist has not lifted yet
      if (k === j.world && !done) { const a = far + 1.3 * MARK_EVERY / world.metres; field(g, y0, floor(k) - a * TALL, 97, (x, y) => { const t = 1 - (y - y0) / TALL, d = (t - a) / .5; return { c: mix("#7fa3ad", "#47707f", noise(x * .02, y * .02)), z: noise(x * .02, y * .03) * 1.6, a: clamp(d * 1.1, 0, .93) }; }, 38); }
    });
    if (hidden) {
      const y1 = high - FOOT - open.length * TALL; field(g, 0, y1 + 10, 99, (x, y) => ({ c: mix("#0d2f3d", "#3a6472", clamp(y / y1) ** 1.3), z: noise(x * .012, y * .02) * 1.6 }), 42);
      // ridge behind ridge, that could be anything
      for (let i = hidden - 1; i >= 0; i--) {
        const base = y1 - i * MIST + 34, r = mulberry(i * 31 + 7), near = 1 - i / hidden, c = mix("#143e4d", "#2b5a68", near), tops = Array.from({ length: 8 }, (_, q) => [q * 62 - 20 + (r() - .5) * 30, base - 26 - r() * 74 - (q % 2) * 26]);
        for (let q = 0; q < 7; q++) { const [p, n] = [tops[q], tops[q + 1]], m = [(p[0] + n[0]) / 2 + (r() - .5) * 20, Math.max(p[1], n[1]) + 24 + r() * 20], low = base + (i ? MIST : 58); pen(g, [p, m, [p[0] - 6, low]], lighter(c, -.10)); pen(g, [p, n, m], lighter(c, p[1] < n[1] ? -.02 : .10)); pen(g, [n, [n[0] - 6, low], m], lighter(c, .07)); pen(g, [m, [p[0] - 6, low], [n[0] - 6, low]], c); }
        const mist = mix("#2a5463", "#7fa3ad", near), q = g.createLinearGradient(0, base - 70, 0, base + 60); q.addColorStop(0, `${mist}00`); q.addColorStop(1, mist); g.fillStyle = q; g.fillRect(0, base - 70, W, 130); if (i) { g.fillStyle = mist; g.fillRect(0, base + 59, W, MIST); }
      }
      const fall = g.createLinearGradient(0, y1 + 92, 0, y1 + 220); fall.addColorStop(0, "#7fa3ad"); fall.addColorStop(1, "#7fa3ad00"); g.fillStyle = fall; g.fillRect(0, y1 + 92, W, 130);
    }
  }
  const chosen = arg && (arg.world !== undefined), pickAt = (world, metres) => { screens.top.arg = { world, metres }; screens.again(screens.top.arg); };
  open.forEach((w, k) => {
    const all = done || k < j.reached, far = all ? w.metres : j.metres, label = (text, x, y, right, act, cls = "", stars = null) => {
      const room = right ? W - x : x, long = text.length * 8.4 + 14; if (room < Math.min(long, 78)) { right = !right; x += right ? 92 : -92; }      // no room at the edge: over the water
      box.append(h(act ? "button" : "div", { style: `position:absolute;${right ? `left:${x / W * 100}%` : `right:${(W - x) / W * 100}%`};top:${y / high * 100}%;translate:0 -50%;display:flex;align-items:center;font-size:15px;line-height:1.05;max-width:${Math.max(26, (right ? W - x : x) / W * 100)}%;text-align:${right ? "left" : "right"};padding:0 8px;min-height:44px;text-shadow:0 0 5px #0a2632,0 0 3px #0a2632,0 1px 2px #0a2632;${cls}`, onclick: act }, stars === null ? text : h("span", text, h("br"), h("span", { style: "color:#ffd45e;font-size:14px;letter-spacing:.06em", "aria-label": `${stars} of 3 stars` }, "★".repeat(stars) + "☆".repeat(3 - stars)))));
    };
    box.append(h("button", { "aria-label": w.name, style: `left:0;right:0;top:${(floor(k) + 8) / high * 100}%;translate:0 -100%;font-size:27px;line-height:1;min-height:54px;text-align:center;text-shadow:0 0 8px #0a2632,0 0 4px #0a2632,0 2px 3px #0a2632;${chosen && arg.world === k && !arg.metres ? "color:#ffd45e" : ""}`, onclick: () => pickAt(k, 0) }, k ? w.name : null));
    if (!k) box.append(h("div", { style: `position:absolute;left:0;right:0;top:${(floor(0) + 40) / high * 100}%;text-align:center;font-size:27px;text-shadow:0 0 8px #0a2632` }, w.name));
    for (let i = 1; i <= 15; i++) { const t = i * MARK_EVERY / w.metres, lit = i * MARK_EVERY <= far, next = !lit && (i - 1) * MARK_EVERY <= far && k === j.world && !done, side = i % 2 ? 1 : -1, x = course(k, t) + side * 46; if (lit || next) label(w.markName(i), x, Y(k)(t) - 3, side > 0, lit && i < 15 ? () => pickAt(k, i * MARK_EVERY) : null, chosen && arg.world === k && arg.metres === i * MARK_EVERY ? "color:#ffd45e" : next ? "color:#cfe6e2" : "", lit ? j.stars[`${k}:${i}`] ?? 0 : null); }
  });
  const y1 = high - FOOT - open.length * TALL; for (let i = 0; i < hidden; i++) box.append(h("div", { style: `position:absolute;left:0;right:0;top:${(y1 - i * MIST - 88) / high * 100}%;translate:0 -50%;text-align:center;font-size:46px;color:#d5ecee;text-shadow:0 0 10px #0d2f3d;opacity:${1 - i / (hidden + 1) * .6}` }, "?"));
  // you, and what you have on your rope
  const moon = h("canvas", { width: 58, height: 58, style: "width:58px;height:58px;position:absolute;left:-74px;top:-44px" }), mark = h("div.here", { style: `position:absolute;${pos(course(k0, t0), Y(k0)(t0))};width:0;height:0` }, h("i"), done || j.ending ? null : moon, pic(svg(poly([[0, 44], [50, 30], [100, 44], [76, 66], [24, 66]], "#e9d9bd") + poly([[0, 44], [50, 52], [100, 44], [50, 34]], "#cf8443") + cut([[42, 16], [58, 16], [62, 46], [38, 46]], "#f0503a") + cut([[43, 3], [57, 3], [58, 16], [42, 16]], "#fff8ef"), { cls: "you", label: "You are here" }))); mark.lastChild.style.cssText = "position:absolute;width:62px;height:62px;left:-31px;top:-41px;filter:drop-shadow(0 2px 3px #04161fd0)"; box.append(mark);

  const rowed = done ? TOTAL : along(j.world, j.metres), got = gained(j, chosen ? arg.world : here.world), w = chosen ? WORLDS[arg.world] : WORLDS[here.world], from = chosen && arg.metres ? `from ${w.markName(arg.metres / MARK_EVERY)}` : "from the beginning";
  const card = h("div.herecard", chosen ? [h("b", w.name), h("p", done ? `Row here again, ${from}, the way you remember it.` : `Row here again, ${from}. Your journey waits where it is.`), h("p", { style: "color:var(--gold)" }, `${got.stars} of 45 stars, ${got.found} of ${got.of} things found here`)] : [h("b", done ? "The whole way is rowed" : `${far(rowed)} rowed, ${far(TOTAL - rowed)} to go`), bar(rowed / TOTAL), h("p", done ? "Touch any place to row it the way you remember it, with her on the rope." : j.visit ? `You are visiting ${w.name}.` : j.metres > 0 || j.reached ? "Touch a lit place to row there again." : "Every light you reach stays lit."), h("p", { style: "color:var(--gold)" }, `${w.name}: ${got.stars} of 45 stars, ${got.found} of ${got.of} things found`)]);
  return {
    title: "Map", cls: "map", body: box, shelf: card, arg,
    main: chosen ? h("button.main", { onclick: () => game.visit(arg.world, arg.metres || 0) }, "Row here again") : done ? h("button.main", { onclick: () => screens.open("setout") }, "Set out again") : j.visit ? h("button.main", { onclick: () => game.leaveVisit() }, "Back to the journey") : null,
    shown(e, again) { draw(); drawMoon(moon, fullness(rowed / TOTAL)); if (!again) { const b = e.querySelector(".body"); b.scrollTop = Y(k0)(t0) / high * box.clientHeight - b.clientHeight * .56; } },
  };
}
export const setout = (game, _, screens) => ({ title: "Set out again?", cls: "ask", body: h("div.stack", sign("map"), h("p", { style: "font-size:20px" }, "The journey begins once more, at your own jetty."), h("p.soft", "Rows, crystals, medals and everything in the boathouse stay yours.")), main: h("button.main", { onclick: () => { anew(game.journey); game.save(); game.replace(game.journey); } }, "Set out") });
