// Small charts: one line or a row of bars each, never two scales in one picture. Touch or point at them to read a value.
import { h, pic } from "./ui.js";
import { lighter } from "../draw.js";

const NS = "http://www.w3.org/2000/svg", GOLD = "#ffc545", GRID = "#1b4a59", W = 340;
const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.appendChild(e); return e; };
const n1 = v => Math.round(v * 10) / 10;

/** The land under a line: a few large facets with slanting edges, lit where it climbs. */
function land(s, pts, base, colour) {
  const step = Math.max(1, Math.ceil((pts.length - 1) / 8)), last = pts.length - 1, foot = k => (k === 0 || k === last ? pts[k][0] : n1(Math.min(pts[last][0], Math.max(pts[0][0], pts[k][0] + (k / step % 2 ? 15 : -15)))));
  for (let a = 0, i = 0; a < last; a += step, i++) { const b = Math.min(last, a + step), up = pts[b][1] < pts[a][1] - 1 ? .09 : pts[b][1] > pts[a][1] + 1 ? -.09 : 0, fill = lighter(colour, up + (i % 2 ? .035 : -.035)); el("polygon", { points: `${pts.slice(a, b + 1).join(" ")} ${foot(b)},${base} ${foot(a)},${base}`, fill, stroke: fill, "stroke-width": .6 }, s); }
}
/** Reads the mark nearest to the finger and says it in the line above the chart. */
function touch(s, xs, say, out, usual) {
  const line = el("line", { y1: 0, stroke: "#fff6e6", "stroke-width": 1.5, visibility: "hidden" }, s); line.setAttribute("y2", s.viewBox.baseVal.height - 20);
  const at = e => { const b = s.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W; let k = 0; xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(xs[k] - x)) k = i; }); line.setAttribute("x1", xs[k]); line.setAttribute("x2", xs[k]); line.setAttribute("visibility", "visible"); out.textContent = say(k); };
  const off = () => { line.setAttribute("visibility", "hidden"); out.textContent = usual; };
  s.addEventListener("pointerdown", at); s.addEventListener("pointermove", at); s.addEventListener("pointerleave", off); s.addEventListener("pointercancel", off);
}

/**
 * One line. values: numbers, null where there is nothing. low: smaller is better, so it is drawn upside down.
 * show(v) says a value, where(i) says a place on the way. left, right: words under the ends. spots: draw a mark for every value.
 */
export function line(title, values, { show, where, left = "", right = "", low = false, height = 92, spots = false, note = "", floor = 4, colour = GOLD }) {
  const ok = values.filter(v => v !== null && Number.isFinite(v)); if (ok.length < 2 || (!spots && ok.length < 4)) return null;
  const sorted = [...ok].sort((a, b) => a - b), q = p => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  // one stop to drink should not flatten the rest
  let lo = spots ? sorted[0] : q(.03), hi = spots ? sorted.at(-1) : q(.95); const mid = (lo + hi) / 2, half = Math.max((hi - lo) / 2 * 1.18, floor / 2); lo = mid - half; hi = mid + half;
  const H = height, base = H - 22, X = i => n1(6 + i / (values.length - 1) * (W - 12)), Y = v => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return n1(4 + (low ? t : 1 - t) * (base - 10)); };
  const s = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${title}: ${note}` });
  for (const y of [4, (base - 2) / 2 + 1, base - 2]) el("line", { x1: 0, x2: W, y1: y, y2: y, stroke: GRID, "stroke-width": 1.5 }, s);
  let run = []; const runs = [run]; values.forEach((v, i) => { if (v === null || !Number.isFinite(v)) { run = []; runs.push(run); } else run.push([X(i), Y(v)]); });
  for (const r of runs) if (r.length > 1) {
    // the land under the line, in facets
    land(s, r, base, "#1d5664");
    el("polyline", { points: r.join(" "), fill: "none", stroke: colour, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }, s);
  }
  if (spots) for (const [x, y] of runs.flat()) el("polygon", { points: `${x},${y - 5} ${x + 4.5},${y} ${x},${y + 5} ${x - 4.5},${y}`, fill: colour, stroke: "#0d2f3d", "stroke-width": 1.5 }, s);
  el("text", { x: 0, y: H - 3 }, s).textContent = left; el("text", { x: W, y: H - 3, "text-anchor": "end" }, s).textContent = right;
  const out = h("span", note); touch(s, values.map((_, i) => X(i)), i => (values[i] === null ? "resting" : `${show(values[i])}${where ? `, ${where(i)}` : ""}`), out, note);
  return h("div.chart", h("div", h("b", title), out), s);
}

/** Bars from a common floor. items: [{ v, label, on }]; on: drawn in gold. goal: nothing is ever short of anything, so there is no line for it. */
export function bars(title, items, { show, note = "", height = 112 }) {
  const H = height, base = H - 22, top = Math.max(...items.map(i => i.v), 1), step = W / items.length, w = Math.min(24, step - 4), s = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${title}: ${note}` });
  el("line", { x1: 0, x2: W, y1: base, y2: base, stroke: GRID, "stroke-width": 1.5 }, s);
  items.forEach((it, i) => {
    const x = i * step + (step - w) / 2, hh = it.v ? Math.max(5, it.v / top * (base - 8)) : 0, y = base - hh, c = it.on ? GOLD : "#3f97a0", k = Math.min(5, hh / 2);
    if (hh) { el("polygon", { points: `${n1(x)},${base} ${n1(x)},${n1(y + k)} ${n1(x + w * .4)},${n1(y)} ${n1(x + w * .55)},${base}`, fill: lighter(c, .14) }, s); el("polygon", { points: `${n1(x + w * .4)},${n1(y)} ${n1(x + w)},${n1(y + k * .7)} ${n1(x + w)},${base} ${n1(x + w * .55)},${base}`, fill: lighter(c, -.14) }, s); }
    if (it.label) el("text", { x: n1(Math.min(W - 1, Math.max(1, x + w / 2))), y: H - 3, "text-anchor": i === 0 ? "start" : i === items.length - 1 ? "end" : "middle" }, s).textContent = it.label;
  });
  const out = h("span", note); touch(s, items.map((_, i) => (i + .5) * step), i => show(items[i]), out, note);
  return h("div.chart", h("div", h("b", title), out), s);
}
/** The shape of a pull: force from the catch to the finish. */
export function curve({ points, top }) {
  const H = 130, base = H - 22, X = i => n1(i / (points.length - 1) * W), Y = v => n1(base - v * (base - 10)), s = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Force through the pull" }), peak = points.indexOf(1);
  land(s, points.map((v, i) => [X(i), Y(v)]), base, "#2a7480");
  el("polyline", { points: points.map((v, i) => `${X(i)},${Y(v)}`).join(" "), fill: "none", stroke: GOLD, "stroke-width": 2.5, "stroke-linejoin": "round" }, s); el("line", { x1: 0, x2: W, y1: base, y2: base, stroke: GRID, "stroke-width": 1.5 }, s);
  const text = (x, a, t) => { el("text", { x, y: H - 3, "text-anchor": a }, s).textContent = t; }; text(0, "start", "catch"); text(W, "end", "finish");
  const share = Math.round(peak / (points.length - 1) * 100);
  return h("div.chart", h("div", h("b", "Your average pull"), h("span", `strongest at ${share}%, ${Math.round(top * 4.448)} N`)), s);
}
/** A tiny line for a list. */
export function spark(values) {
  if (values.length < 3) return null; const s = [...values].sort((a, b) => a - b), lo = s[Math.floor(s.length * .05)], hi = s[Math.floor(s.length * .95)] || lo + 1;
  return pic(`<svg class="spark" viewBox="0 0 84 26" aria-hidden="true"><polyline fill="none" stroke="#6fc3bd" stroke-width="2" stroke-linejoin="round" points="${values.map((v, i) => `${n1(1 + i / (values.length - 1) * 82)},${n1(23 - Math.min(1, Math.max(0, (v - lo) / Math.max(hi - lo, .01))) * 20)}`).join(" ")}"/></svg>`);
}
