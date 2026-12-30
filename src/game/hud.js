// What is drawn over the world while rowing: numerals folded from a faceted ribbon, on cut plates. Few things, and large.
import { mulberry } from "./maths.js";
const NS = "http://www.w3.org/2000/svg";
const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
const mix = (a, b, t) => { const f = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = f(a), y = f(b); return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * Math.min(1, Math.max(0, t))).toString(16).padStart(2, "0")).join(""); };
const poly = (pts, fill, p, o = {}) => el("polygon", { points: pts.map(q => q.map(v => v.toFixed(2)).join()).join(" "), fill, stroke: fill, "stroke-width": .35, "stroke-linejoin": "round", ...o }, p);
const GLYPHS = {
  0: [1, [[[.26, 0], [.74, 0], [1, .27], [1, 1.43], [.74, 1.7], [.26, 1.7], [0, 1.43], [0, .27]], 1]], 1: [.62, [[[.0, .36], [.42, 0], [.42, 1.7]], 0]], 2: [1, [[[0, .42], [.02, .26], [.27, 0], [.73, 0], [1, .27], [1, .62], [.06, 1.7], [1.02, 1.7]], 0]],
  3: [1, [[[.02, .24], [.27, 0], [.73, 0], [.98, .25], [.98, .58], [.74, .81], [.36, .81]], 0], [[[.74, .81], [1, 1.06], [1, 1.44], [.73, 1.7], [.27, 1.7], [0, 1.46]], 0]], 4: [1.08, [[[.74, -.02], [.0, 1.17], [1.12, 1.17]], 0], [[[.76, .62], [.76, 1.72]], 0]],
  5: [1, [[[.96, 0], [.1, 0], [.05, .72], [.3, .63], [.72, .63], [1, .91], [1, 1.42], [.72, 1.7], [.26, 1.7], [0, 1.46]], 0]], 6: [1, [[[.96, .22], [.73, 0], [.27, 0], [0, .27], [0, 1.43], [.27, 1.7], [.73, 1.7], [1, 1.43], [1, .98], [.73, .72], [.28, .72], [.0, .98]], 0]],
  7: [.96, [[[0, 0], [.98, 0], [.34, 1.72]], 0]], 8: [1, [[[.28, 0], [.72, 0], [.96, .24], [.96, .58], [.74, .80], [.26, .80], [.04, .58], [.04, .24]], 1], [[[.26, .80], [.74, .80], [1, 1.06], [1, 1.44], [.73, 1.7], [.27, 1.7], [0, 1.44], [0, 1.06]], 1]],
  9: [1, [[[.04, 1.48], [.27, 1.7], [.73, 1.7], [1, 1.43], [1, .27], [.73, 0], [.27, 0], [0, .27], [0, .72], [.27, .98], [.72, .98], [1, .72]], 0]], ":": [.28], "-": [.7, [[[0, .85], [.7, .85]], 0]],
};
function strip(pl, closed, t) {
  const n = pl.length, D = i => { const a = pl[i % n], b = pl[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, J = [];
  for (let i = 0; i < n; i++) { const d0 = i > 0 || closed ? D((i - 1 + n) % n) : D(0), d1 = i < n - 1 || closed ? D(i) : D(n - 2), nx = -(d0[1] + d1[1]), ny = d0[0] + d1[0], l = Math.hypot(nx, ny) || 1, m = [nx / l, ny / l], k = t / 2 / Math.max(.45, m[0] * -d1[1] + m[1] * d1[0]), p = pl[i]; J.push([[p[0] + m[0] * k, p[1] + m[1] * k], [p[0] - m[0] * k, p[1] - m[1] * k]]); }
  return Array.from({ length: closed ? n : n - 1 }, (_, i) => { const a = J[i], b = J[(i + 1) % n]; return [a[0], a[1], b[1], b[0], D(i)]; });
}
const wide = (str, h) => [...str].reduce((a, ch) => a + GLYPHS[ch][0] + .49, -.13) * h / 1.7;
/** Folded numerals. Returns where they end. */
function numerals(g, str, x, y, h, lite = "#ffffff", shade = "#ffd9a6", deep = "#0d2f3d") {
  g.replaceChildren();
  const r = mulberry(11 + str.length), k = h / 1.7, t = .36, back = el("g", {}, g), front = el("g", {}, g);
  let cx = x + t * k / 2;
  for (const ch of str) {
    const [w, ...S] = GLYPHS[ch], P = p => [cx + p[0] * k, y + p[1] * k], quads = S.flatMap(([pl, c]) => strip(pl, c, t));
    if (ch === ":") for (const yy of [.5, 1.25]) quads.push([[.14, yy - .22], [.36, yy], [.14, yy + .22], [-.08, yy], [1, 0]]);
    for (const q of quads) {
      const p = q.slice(0, 4).map(P), e = h * .075;
      for (const s of [6, 3, 1]) poly(p.map(v => [v[0] + e * s / 6 * .55, v[1] + e * s / 6]), deep, back, { "stroke-width": h * .05, stroke: deep });
      const up = .12 + .46 * Math.abs(q[4][1]) + (r() - .5) * .22; poly([p[0], p[1], p[2]], mix(lite, shade, up), front); poly([p[0], p[2], p[3]], mix(lite, shade, up + (r() < .5 ? -.26 : .26)), front);
    }
    cx += (w + t + .13) * k;
  }
  return cx - .13 * k - t * k / 2;
}
const DK = ["#164453", "#1b5160", "#123b4a", "#205b68", "#17495a", "#1a4d5a"];
function plate(g, pts, seed) { const r = mulberry(seed), c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]), m = [c[0] + (r() - .5) * 40, c[1] + (r() - .5) * 14], q = el("g", { opacity: .84 }, g); pts.forEach((p, i) => poly([m, p, pts[(i + 1) % pts.length]], DK[i % 6], q)); }
const label = (g, s, x, y, size, anchor = "start", fill = "#d9f3ee") => { const e = el("text", { x, y, "font-family": "Chakra Petch", "font-weight": 700, "font-size": size, "text-anchor": anchor, fill, "letter-spacing": .3 }, g); e.textContent = s; return e; };
const HOT = ["#fff0b8", "#ffd45e", "#ffb32c", "#ff8a1c", "#ffc545"], COLD = ["#2c6a77", "#255f6c", "#1f5461", "#184653", "#27626f"];

/** The same numerals as a picture for the menus, 100 high. */
export function big(text) { const s = el("svg", { role: "img", "aria-label": text, class: "big" }, document.createElement("div")), g = el("g", {}, s), parts = text.split(","); let x = 4; parts.forEach((t, i) => { const q = el("g", {}, g); x = numerals(q, t, x, 6, 84) + 16; if (i < parts.length - 1) { poly([[x - 6, 82], [x + 8, 78], [x + 2, 104], [x - 8, 104]], "#0d2f3d", g, { transform: "translate(3 4)" }); poly([[x - 6, 80], [x + 6, 78], [x, 100], [x - 9, 100]], "#ffd9a6", g); x += 14; } }); s.setAttribute("viewBox", `0 0 ${Math.round(x - 8)} 108`); return s.outerHTML; }

const OUTLINE = "paint-order:stroke;stroke:#0d2f3d;stroke-width:5px;stroke-linejoin:round";
const time = s => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;

/**
 * The display is drawn 390 high and as wide as the screen's shape asks for, so it fits any phone and a TV; size makes
 * everything on it larger. Corners only: the boat, the moon and the landmark ahead stay in view. Top middle is one place
 * shared by whatever asks for something now: a challenge first, the plan otherwise.
 */
export class Hud {
  constructor(root) { this.root = root; this.was = {}; this.shape = ""; this.size = 1; }
  layout(aspect) {
    // what is left of the middle on a narrow screen decides how large it can get
    const k = Math.min(this.size, Math.max(1, 390 * aspect / 600)), H = Math.max(390 / k, 600 / aspect), W = Math.max(600, Math.round(H * aspect)), shape = `${W} ${Math.round(H)}`;
    if (shape === this.shape) return;
    this.shape = shape; this.was = {};
    const s = this.svg = el("svg", { viewBox: `0 0 ${W} ${H.toFixed(1)}` }, this.root), D = H - 390; this.root.replaceChildren(s);
    plate(s, [[13, 18], [118, 10], [250, 14], [266, 54], [250, 85], [120, 92], [21, 87], [8, 50]], 5); this.paceG = el("g", {}, s); this.paceL = label(s, "/500m", 0, 76.5, 16);
    const R = this.R = W - 844; this.wattP = el("g", {}, s); this.wattG = el("g", {}, s); this.rateG = el("g", {}, s); this.heartG = el("g", {}, s); label(s, "W", 783 + R, 50, 20); label(s, "spm", 783 + R, 95, 17); this.#side(false);
    // the way to the next landmark, bottom left, so that the landmark itself stays in view
    const low = el("g", { transform: `translate(0 ${D.toFixed(1)})` }, s);
    plate(low, [[12, 341], [110, 336], [252, 340], [263, 359], [250, 380], [116, 384], [20, 381], [7, 361]], 14); this.goal = label(low, "", 24, 359, 16); this.goalBar = el("rect", { x: 24, y: 367, width: 0, height: 7, fill: "#ffc545" }, low); el("rect", { x: 24, y: 367, width: 216, height: 7, fill: "none", stroke: "#2c6a77", "stroke-width": 1.5 }, low);
    this.echo = el("g", {}, low); poly([[0, 361], [6, 370.5], [0, 380], [-6, 370.5]], "#bfe6f5", this.echo, { stroke: "#0d2f3d", "stroke-width": 1.5 });
    // boost, bottom right
    const X = this.X = 556 + R, Y = 338; plate(low, [[X - 46, Y - 5], [X + 40, Y - 13], [X + 170, Y - 9], [X + 244, Y - 11], [X + 251, Y + 15], [X + 239, Y + 38], [X + 110, Y + 41], [X - 34, Y + 37], [X - 53, Y + 16]], 21);
    const b = [[X - 22, Y - 3], [X - 38, Y + 17], [X - 28, Y + 17], [X - 33, Y + 32], [X - 14, Y + 11], [X - 24, Y + 11]]; poly([b[0], b[1], b[2], b[5]], "#ffe08a", low); poly([b[5], b[2], b[3], b[4]], "#ffab2e", low);
    this.cells = Array.from({ length: 9 }, () => el("g", {}, low));
    this.score = label(s, "", 24, 112, 21, "start", "#ffffff"); this.power = label(s, "", W - 20, 128, 17, "end", "#ffffff"); for (const t of [this.score, this.power]) t.setAttribute("style", OUTLINE);
    // top middle
    this.c = Math.round((266 + 688 + R) / 2); this.room = 688 + R - 266 - 24; this.mid = el("g", {}, s); this.pips = el("g", {}, s);
  }
  /** Watts and strokes a minute, and heartbeats below them while a strap sends them. */
  #side(heart) {
    const R = this.R, b = heart ? 45 : 0; this.wattP.replaceChildren(); this.heartG.replaceChildren(); plate(this.wattP, [[697 + R, 15], [770 + R, 10], [830 + R, 16], [836 + R, 56 + b / 2], [829 + R, 101 + b], [764 + R, 107 + b], [694 + R, 100 + b], [688 + R, 54 + b / 2]], 8);
    this.power?.setAttribute("y", 128 + b); this.heartN = heart ? el("g", {}, this.heartG) : null; if (!heart) return;
    const x = 787 + R, y = 114; poly([[x + 12, y + 24], [x, y + 9], [x + 3, y + 2], [x + 9, y + 1], [x + 12, y + 6]], "#ff7a68", this.heartG); poly([[x + 12, y + 24], [x + 24, y + 9], [x + 21, y + 2], [x + 15, y + 1], [x + 12, y + 6]], "#e0452f", this.heartG);
  }
  #cell(i, on) {
    const x = this.X + i * 25.5, y = 337, h = 30, c = on ? HOT : COLD, g = this.cells[i], p = [[x + 10.5, y], [x + 21, y + 8], [x + 21, y + 22], [x + 10.5, y + h], [x, y + 22], [x, y + 8]], m = [x + 9, y + 12];
    g.replaceChildren(); g.setAttribute("class", on ? "lit" : "");
    [[5, 0, 0], [0, 1, 1], [1, 2, 2], [2, 3, 3], [3, 4, 2], [4, 5, 4]].forEach(([a, b, k]) => poly([p[a], p[b], m], c[k], g));
  }
  /** A row of marks, some of them done, and below them what they are for: the call is gone after a few seconds, and nobody should have to remember it. */
  #marks(n, got, y, most, text = "") { const w = Math.min(most, (this.room - 10) / n), r = w * .38; this.pips.replaceChildren(); for (let i = 0; i < n; i++) { const x = this.c + (i - (n - 1) / 2) * w, on = i < got; poly([[x, y - r * 1.3], [x + r, y], [x, y + r * 1.3], [x - r, y]], on ? "#ffc545" : "#123b4a", this.pips, { stroke: on ? "#fff0b8" : "#cfe6e2", "stroke-width": 2 }); } if (text) label(this.pips, text, this.c, y + 35, text.length > 18 ? 16 : 18, "middle", "#ffffff").setAttribute("style", OUTLINE); }
  /** The plan: what it asks for now and how long, a bar that fills, and a mark for every wave. */
  #plan(p, text) {
    this.mid.replaceChildren(); this.was.planBar = null; if (!p) return;
    const w = Math.min(this.room, 210), c = this.c, hot = p.part === "hard"; plate(this.mid, [[c - w / 2 + 6, 14], [c, 10], [c + w / 2 - 6, 14], [c + w / 2, 38], [c + w / 2 - 8, 64], [c, 67], [c - w / 2 + 8, 64], [c - w / 2, 38]], 31);
    const t = label(this.mid, text, c, 43, p.word ? 25 : 29, "middle", hot ? "#ffd45e" : "#ffffff"); if (p.word) { t.textContent = ""; const a = el("tspan", {}, t), b = el("tspan", { dx: 9 }, t); a.textContent = p.word; b.textContent = text; }
    el("rect", { x: c - w / 2 + 18, y: 52, width: w - 36, height: 5, fill: "#0f3644" }, this.mid); this.planBar = el("rect", { x: c - w / 2 + 18, y: 52, width: 0, height: 5, fill: hot ? "#ffc545" : "#6fd0c8" }, this.mid); this.planWide = w - 36;
  }
  #if(key, value, draw) { if (this.was[key] !== value) { this.was[key] = value; draw(value); } }
  update(v) {
    if (!this.svg) return;
    this.#if("pace", v.pace, t => this.paceL.setAttribute("x", numerals(this.paceG, t, 26, 23, 54) + 8));
    this.#if("watts", String(v.watts), t => numerals(this.wattG, t, 775 + this.R - wide(t, 30), 21, 30));
    this.#if("rate", String(v.rate), t => numerals(this.rateG, t, 775 + this.R - wide(t, 30), 66, 30));
    this.#if("strap", !!v.heart, on => { this.#side(on); this.was.heart = null; });
    if (v.heart) this.#if("heart", String(v.heart), t => numerals(this.heartN, t, 775 + this.R - wide(t, 30), 111, 30));
    for (let i = 0; i < 9; i++) this.#if("cell" + i, i < v.charge, on => this.#cell(i, on));
    this.#if("boosting", v.boosting, on => this.svg.classList.toggle("boosting", on)); this.#if("ready", v.ready, on => this.svg.classList.toggle("ready", on));
    this.#if("score", v.score + (v.multiplier > 1 ? `  ×${v.multiplier}` : ""), t => { this.score.textContent = t; });
    this.#if("goal", v.goal, t => { this.goal.textContent = t; }); this.#if("bar", Math.round(v.progress * 216), w => this.goalBar.setAttribute("width", w));
    const e = v.echo == null || v.echo < -.02 || v.echo > 1.02 ? null : Math.round(24 + v.echo * 216); this.#if("echo", e, x => { this.echo.setAttribute("visibility", x === null ? "hidden" : "visible"); if (x !== null) this.echo.setAttribute("transform", `translate(${x} 0)`); });
    const p = v.n ? null : v.plan, left = p && (p.unit === "m" ? (p.left >= 1000 ? `${(Math.ceil(p.left / 10) / 100).toFixed(2)} km` : `${Math.ceil(p.left)} m`) : time(p.left));
    this.#if("plan", p ? `${p.word} ${left}` : "", () => this.#plan(p, left)); if (p) this.#if("planBar", (p.share * this.planWide).toFixed(1), w => this.planBar.setAttribute("width", w));
    this.#if("pips", v.n ? `${v.got}/${v.n} ${v.ask}` : p?.waves ? `w${p.wave}/${p.waves}` : "", () => (v.n ? this.#marks(v.n, v.got, 34, 34, v.ask) : p?.waves ? this.#marks(p.waves, p.wave, 80, 20) : this.pips.replaceChildren()));
    this.#if("power", v.power, t => { this.power.textContent = t; });
  }
}
