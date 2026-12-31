// What lies over the world while rowing: a few pieces of cut paper. The pace and the rhythm on two small tags, the next kilometre on a strip,
// the boost as a paper sun, and one yellow note, always in the same place, for the one thing that is asked for now. Whatever the storyteller
// says has its own strip: see words.js. How it all looks is in rowing.css, which counts in --u: the 390th part of the height of the screen.
import { ASKS } from "./lessons.js";
import { lighter } from "./draw.js";
import { cutOut } from "./paper.js";

const NS = "http://www.w3.org/2000/svg", AHEAD = 1000;        // metres of the way that are shown
export const el = (what, ...kids) => { const [tag, ...cls] = what.split("."), e = document.createElement(tag); e.className = cls.join(" "); e.append(...kids); return e; };
export const svg = (n, a = {}, p = null) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.appendChild(e); return e; };
/** A piece of paper with a cut of its own. */
export const piece = (cls, seed, o, ...kids) => { const e = el(`div.paper.${cls}`, ...kids); e.style.setProperty("--cut", cutOut(seed, o)); return e; };
const path = (d, cls, p) => svg("path", { d, class: cls }, p), box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;

/**
 * A sign for each thing that is asked for: three strokes, seen as a line. A block is a pull, as high as it is strong; the way between two blocks
 * is the way forward. What matters is red.
 */
const SIGNS = {
  strong: g => { path(box(0, 35, 74, 5), "way", g); path("M4 35v-13l6 -3l6 3v13zM58 35v-13l6 -3l6 3v13z", "", g); path("M30 35v-28l7 -4l7 4v28z", "hot", g); },
  soft: g => { path("M0 40v-26l6 -3l6 3v26zM62 40v-26l6 -3l6 3v26z", "", g); path("M17 24h28v-9l14 13l-14 13v-9h-28z", "hot", g); },
  even: g => { path(box(0, 35, 74, 5), "way", g); for (const x of [3, 22, 41, 60]) { path(`M${x} 35v-15l5 -3l5 3v15z`, "", g); path(`M${x + 5} 1l5 5.500l-5 5.500l-5 -5.500z`, "hot", g); } },
  hold: g => { path(box(0, 35, 74, 5), "way", g); for (const x of [3, 31, 59]) path(`M${x} 35v-18l6 -3l6 3v18z`, "", g); path(box(0, 4, 74, 5), "hot", g); },
  rest: g => { path("M22 2l11 -1v38l-11 1zM42 1l11 1v38l-11 -1z", "hot", g); },
  clean: g => { path("M37 0l13 15l-9 25h-8l-9 -25z", "crystal", g); path("M37 0l-4 40l-9 -25z", "light", g); },
};
export function sign(type) { const s = svg("svg", { viewBox: "0 0 74 40", class: "sign", "aria-hidden": "true" }); SIGNS[type](s); return s; }
const time = s => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;
const far = m => (m >= 1000 ? `${(Math.ceil(m / 10) / 100).toFixed(2)} km` : `${Math.ceil(m)} m`);
const FRESH = 4;                     // seconds for which a new part of the plan stands out
const SOON = { hard: "then hard", recover: "then easy", cool: "then easy to the end", easy: "then easy", steady: "then steady" };

/** How large everything is that lies on the picture: one unit in pixels. size: what the player has chosen. */
export const unit = (w, h, size = 1) => { const tall = h > w; return Math.min(size * (tall ? Math.min(w / 400, h / 760) : Math.min(h / 390, w / 640)), w / (tall ? 372 : 620)); };
// the tags in the corners, in units, as they are with the longest numbers: [from the left, or from the right if it is minus, from the top, how wide, how high]
const PACE = [12, 7, 116, 66], RATE = [-14, 6, 80, 66], HEART = [-9, 70, 92, 42], PLAN = [12, 82, 197, 75];
/** The room they take in the picture, 0 to 1 across and down: names in the sky stay clear of it. before: the first pull has not been made. edge: what the phone itself keeps free, in pixels. */
export function tags(w, h, size, { plan = false, before = false, edge = {} } = {}) {
  const u = unit(w, h, size), { left = 0, right = 0, top = 0 } = edge; return [...(before ? [[-9, 10, 92, 42]] : [PACE, RATE, HEART]), ...(plan ? [PLAN] : [])].map(([x, y, a, b]) => { const x0 = x < 0 ? w - right + (x - a) * u : left + x * u, y0 = top + y * u; return { x0: x0 / w, x1: (x0 + a * u) / w, y0: y0 / h, y1: (y0 + b * u) / h }; });
}

export class Hud {
  constructor(root) {
    this.root = root; this.was = {}; this.shape = ""; this.size = 1; this.spots = new Map(); const q = this.at = {}, put = (name, e) => (q[name] = e);
    put("pace", piece("r-tag.r-pace", 4, {}, put("paceN", el("b")), el("small.r-legend", "time for 500 m"))); put("rate", piece("r-tag.r-rate", 9, {}, put("rateN", el("b")), el("small.r-legend", "strokes a minute")));
    const heart = svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }); path("M12 23L1 10l3 -7l6 -1l2 4l2 -4l6 1l3 7z", "", heart); put("heart", piece("r-tag.r-heart", 17, {}, heart, put("heartN", el("b"))));
    // the plan: what now and how long still, and the whole of it as a row of blocks, so that one sees what comes
    put("plan", piece("r-tag.r-plan", 23, {}, el("div", put("planWord", el("b")), put("planLeft", el("b.r-left"))), put("blocks", el("div.r-blocks")), put("then", el("small"))));
    put("task", piece("r-task", 21, { wild: 3 }, put("sign", el("span.r-for")), put("text", el("b")), put("how", el("small")), put("line", el("div.r-line", put("bar", el("i")), put("mark", el("u")))), put("marks", el("div.r-marks")))); q.line.hidden = true;
    put("sun", this.#sun()); put("power", svg("svg", { viewBox: "0 0 40 52", class: "r-power", "aria-hidden": "true" })); path("M20 1l15 17l-10 25h-10l-10 -25z", "", q.power); path("M20 1l-5 42l-10 -25z", "light", q.power); path(box(2, 47, 36, 4), "way", q.power); put("powerBar", path(box(0, 47, 36, 4), "", q.power));
    put("tip", piece("r-tip", 33, {}, put("tipText", el("b")))); put("road", this.#road()); root.append(q.pace, q.plan, q.rate, q.heart, q.task, q.sun, q.power, q.tip, q.road);
  }
  /** Everything grows with the screen. size: what the player has chosen. */
  layout(width, height) {
    const w = width || innerWidth, h = height || innerHeight, tall = h > w, shape = `${w} ${h} ${this.size}`; if (shape === this.shape) return; this.shape = shape;
    const u = unit(w, h, this.size), put = (e, v) => e?.style.setProperty("--u", `${v.toFixed(3)}px`);
    for (const id of ["hud", "call", "line", "tools"]) put(document.getElementById(id), u); put(this.at.task, tall ? u : Math.min(u, w * .385 / 308));      // the note stays clear of the boat, however large everything else is
  }
  /** What the names in the sky have to stay clear of, now. */
  get taken() { const c = getComputedStyle(this.root), px = v => parseFloat(v) || 0; return tags(innerWidth, innerHeight, this.size, { plan: !!this.was.onplan, before: !!this.was.before, edge: { left: px(c.left), right: px(c.right), top: px(c.top) } }); }
  #sun() {
    const s = svg("svg", { viewBox: "-100 -100 200 130", class: "r-sun", "aria-hidden": "true" }), at = (r, b) => `${(r * Math.sin(b)).toFixed(1)},${(-r * Math.cos(b)).toFixed(1)}`, turn = i => (-90 + i * 22.5) * Math.PI / 180, ray = i => `${at(49, turn(i) - .15)} ${at(i % 2 ? 84 : 93, turn(i))} ${at(49, turn(i) + .15)}`;
    const shade = svg("g", { class: "shade", transform: "translate(1.5 4)" }, s); for (let i = 0; i < 9; i++) svg("polygon", { points: ray(i) }, shade); svg("circle", { r: 43 }, shade); this.rays = Array.from({ length: 9 }, (_, i) => svg("polygon", { points: ray(i), class: "ray" }, s));
    for (let i = 0; i < 9; i++) { const p = k => `${(42 * Math.cos(k / 9 * 6.283 + .2)).toFixed(1)},${(42 * Math.sin(k / 9 * 6.283 + .2)).toFixed(1)}`; svg("polygon", { points: `-6,-8 ${p(i)} ${p(i + 1)}`, fill: lighter("#f6a723", [.10, 0, -.08, -.14, -.1, .02, .16, .26, .2][i]) }, s); }
    return s;
  }
  /** The next kilometre: the boat, a page where the story goes on, a lamp where the next landmark stands. */
  #road() {
    const s = svg("svg", { viewBox: "0 0 300 30", "aria-hidden": "true" }); path("M30 17H292", "dash", s); this.way = svg("g", {}, s); this.echo = svg("g", { class: "echo", visibility: "hidden" }, s); path("M-10 14h20l-4 7h-12z", "", this.echo);
    const b = svg("g", { class: "boat", transform: "translate(16 0)" }, s); path("M-13 15h26l-5 8h-16zM-1 13v-11l10 10h-8z", "", b); return piece("r-road", 13, {}, s);
  }
  #spot(kind) {
    const g = svg("g", { class: `r-${kind}` }, this.way); if (kind === "page") { path("M-7 4h10l5 5v16h-15z", "r-leaf", g); path("M3 4l5 5h-5z", "fold", g); path("M-4 13h9M-4 17h9M-4 21h6", "text", g); } else { path("M-7 11h14l-2 12h-10z", "glass", g); path("M-7 11l7 -7l7 7z", "roof", g); path("M-6 23h12v3h-12z", "roof", g); }
    return g;
  }
  #if(key, value, draw) { if (this.was[key] !== value) { this.was[key] = value; draw(value); } }
  #on(name, yes) { yes = !!yes; if (this.was["on" + name] !== yes) { this.was["on" + name] = yes; this.at[name].classList.toggle("on", yes); } return yes; }
  #marks(n, got) { this.#if("marks", n, () => { this.at.marks.replaceChildren(...Array.from({ length: n }, () => el("i"))); this.at.marks.style.setProperty("--n", n); this.was.got = -1; }); this.#if("got", got, () => [...this.at.marks.children].forEach((e, i) => e.classList.toggle("on", i < got))); }

  update(v) {
    const q = this.at, a = v.ask, l = a ? null : v.line ?? null, p = v.plan;
    this.#if("pace", v.pace, t => { q.paceN.textContent = t; }); this.#if("rate", v.rate || "–", t => { q.rateN.textContent = t; }); if (this.#on("heart", v.heart)) this.#if("heart", v.heart, t => { q.heartN.textContent = t; });
    this.#if("legend", !!v.legend, on => this.root.classList.toggle("legend", on)); this.#if("before", !!v.before, on => this.root.classList.toggle("before", on)); this.#if("telling", !!v.telling, on => this.root.classList.toggle("telling", on));      // while the story is told, everything steps back
    // the note: what is asked for, or how one good stroke goes
    if (this.#on("task", a || l)) {
      this.#if("low", !!a?.low, on => q.task.classList.toggle("low", on));      // at the end of the way the sky belongs to her: the note comes up below the boat
      this.#if("type", a ? (a.done ? "clean" : a.type) : "", t => { q.sign.replaceChildren(...(t ? [sign(t)] : [])); }); this.#if("lesson", !a, on => { q.line.hidden = !on; q.task.classList.toggle("lesson", on); }); this.#if("done", !!a?.done, on => q.task.classList.toggle("done", on));
      const text = a ? (a.done ? `+${a.pay}` : a.text ?? ASKS[a.type].text) : l.word, how = a ? (a.done ? "" : a.how ?? "") : l.text ?? ""; this.#if("text", text, t => { q.text.textContent = t; q.text.classList.toggle("long", t.length > 14); }); this.#if("how", how, t => { q.how.textContent = t; });
      this.#marks(a ? a.n : l.n, a ? a.got : l.got ?? 0); if (l) { this.#if("part", l.part, t => { q.task.dataset.part = t; }); this.#if("share", Math.round(l.share * 200), s => { q.bar.style.transform = `scaleX(${s / 200})`; }); this.#if("where", l.mark.toFixed(3), m => { q.mark.style.left = `${m * 100}%`; }); } else this.#if("part", "", () => { delete q.task.dataset.part; });
    }
    if (this.#on("plan", p)) {
      this.#if("planWord", p.word, t => { q.planWord.textContent = t; }); this.#if("planLeft", p.unit === "m" ? far(p.left) : time(p.left), t => { q.planLeft.textContent = t; }); this.#if("planPart", p.part, t => { q.plan.dataset.part = t; }); this.#if("new", p.i > 0 && p.since < FRESH, on => q.plan.classList.toggle("new", on));
      this.#if("then", p.next && p.left <= 20 ? SOON[p.next] ?? "" : "", t => { q.then.textContent = t; });
      this.#if("parts", p.all, all => { q.blocks.replaceChildren(...all.map(o => { const e = el(`i.${o.part}`); e.style.flexGrow = o.seconds ?? 1; e.append(el("u")); return e; })); this.was.planI = -1; }); this.#if("planI", p.i, i => [...q.blocks.children].forEach((e, k) => e.classList.toggle("over", k < i))); this.#if("planShare", `${p.i} ${Math.round(p.share * 120)}`, () => { const e = q.blocks.children[p.i]; if (e) e.firstChild.style.transform = `scaleX(${p.share.toFixed(3)})`; });
    }
    this.#on("sun", v.boosts !== false); this.#if("charge", Math.min(9, Math.ceil((v.charge ?? 0) - .001)), n => this.rays.forEach((r, i) => r.classList.toggle("on", i < n))); this.#if("full", !!v.ready && !v.boosting, on => q.sun.classList.toggle("full", on)); this.#if("up", !!v.boosting, on => q.sun.classList.toggle("up", on));
    if (this.#on("power", v.power)) { this.#if("kind", v.power, k => { q.power.dataset.kind = k; }); this.#if("powerLeft", Math.round(v.powerLeft * 60), n => q.powerBar.setAttribute("transform", `translate(2 0) scale(${(n / 60).toFixed(3)} 1)`)); }
    if (this.#on("tip", v.tip)) this.#if("tip", v.tip.text, t => { q.tipText.textContent = t; });
    if (v.ahead) this.#way(v.ahead); this.#if("echo", v.echo == null || v.echo <= 0 || v.echo > AHEAD ? "" : (30 + v.echo / AHEAD * 262).toFixed(1), x => { this.echo.setAttribute("visibility", x ? "visible" : "hidden"); if (x) this.echo.setAttribute("transform", `translate(${x} 0)`); });
  }
  /** What lies ahead: [{ id, kind: "page" or "light", in: metres }] */
  #way(all) {
    for (const g of this.spots.values()) g.seen = false;
    for (const { id, kind, in: d } of all) { if (d < -5 || d > AHEAD) continue; let g = this.spots.get(id); if (!g) { g = this.#spot(kind); this.spots.set(id, g); } g.seen = true; const x = Math.round(30 + Math.max(0, d) / AHEAD * 262); if (g.x !== x) { g.x = x; g.setAttribute("transform", `translate(${x} 0)`); g.setAttribute("opacity", Math.min(1, (AHEAD - d) / 40, (d + 5) / 15).toFixed(2)); } }
    for (const [id, g] of this.spots) if (!g.seen) { g.remove(); this.spots.delete(id); }
  }
}
