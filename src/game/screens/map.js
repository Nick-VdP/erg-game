// The whole way as an open book: down the left page, along the bottom of the sea, and up the right one. Everything on it is
// painted by the files in map/; this is the screen around it. What has not been reached is not there at all, not even for
// somebody who has it read aloud.
import { WORLDS, TOTAL, along } from "../worlds/index.js";
import { MARK_EVERY } from "../course.js";
import { cut, drawMoon, fullness, lighter, poly, ring, svg } from "../draw.js";
import { clock, far } from "../records.js";
import { unpack } from "../log.js";
import { FINDS, foundIn } from "../finds.js";
import { anew, whereabouts } from "../journey.js";
import { FOUND, WAYS } from "../map/moments.js";
import { FOLD, HALF, PIECES, SEABED, TALL, WIDE, marks, nameOf, pictures, place } from "../map/plan.js";
import { REACH, STRIP, STRIPS, horizon, paint } from "../map/paint.js";
import { bar, day, h, pic, sign } from "./ui.js";

const kept = new Map();              // strips that are painted, for as long as the game is open: "page:number" => { canvas, says }

// ---- the stars of a landmark: gold for those you have, a dark hollow for those still to get
const STARS = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400">${[0, 1, 2, 3].map(n => [0, 1, 2].map(k => {
  const x = 50 + k * 100, y = 52 + n * 100, out = ring(5, 46, x, y), mid = ring(5, 21, x, y, -54), edge = out.flatMap((p, i) => [p, mid[i]]), on = k < n;
  return poly(ring(5, 49, x, y).flatMap((p, i) => [p, ring(5, 25, x, y, -54)[i]]), on ? "#7a4300" : "#d3e4e4") + (on ? edge.map((p, i) => poly([p, edge[(i + 1) % 10], [x, y]], lighter("#ffc531", [.42, -.10, -.02, -.2, -.12, -.22, .02, .2, .34, .5][i]))).join("") : poly(edge, "#16404e"));
}).join("")).join("")}</svg>`)}")`;
const stars = n => h("span.stars", { role: "img", "aria-label": `${n} of 3 stars`, style: `--n:${n}` });
const starsAt = (j, k, i) => j.stars[`${k}:${i}`] ?? 0, starsIn = (j, k) => marks[k].reduce((a, q) => a + starsAt(j, k, q.i), 0);
// what is still to get; the save knows how many there are, not which
const MORE = ["", "Two more to get: four clean strokes in five, and one task done on the way.", "One more to get: four clean strokes in five, or one task done on the way.", "All three. Nothing left to prove here."];

// ---- what the rows know about a place
const span = r => (r.from && r.to ? [along(...r.from), along(...r.to)] : null);
/** When a place was first rowed past, or null. */
function firstAt(rows, k, metres) { const x = along(k, metres); for (const r of rows) { const s = span(r); if (s && !r.home && s[0] < x && s[1] >= x - 1) return r.at; } return null; }
/** The shortest time for the kilometre that ends at landmark i, in seconds, or null. */
function fastestTo(rows, k, i) {
  let best = Infinity; const b = i * MARK_EVERY, a = b - MARK_EVERY;
  for (const r of rows) {
    if (!r.t || r.home || !r.from || !r.to || (r.from[0] === k ? r.from[1] > a : r.from[0] > k) || (r.to[0] === k ? r.to[1] < b : r.to[0] < k) || (r.from[0] !== k && r.to[0] !== k)) continue; const d = unpack(r); if (!d) continue;
    const zero = r.from[0] === k ? r.from[1] : r.to[1] - r.metres, when = m => { let sum = zero; for (let n = 0; n < d.metres.length; n++) { if (sum + d.metres[n] >= m) return (n + (m - sum) / d.metres[n]) * d.step; sum += d.metres[n]; } return null; }, t0 = when(a), t1 = when(b); if (t0 !== null && t1 !== null) best = Math.min(best, t1 - t0);
  }
  return best < Infinity ? best : null;
}

/** arg: { kind, world, i, metres }: what was touched, and where a row there begins. */
export default function map(game, arg, screens) {
  const { journey: j } = game, over = j.finished || !!j.ending, all = over || j.laps > 0, here = whereabouts(j), front = all ? null : { k: j.world, metres: j.metres }, end = horizon(front), rowed = over ? null : { k: j.world, metres: j.metres };
  const two = !end || end.page === 1, W = two ? WIDE * 2 + FOLD : WIDE, H = two ? TALL : Math.min(TALL, end.y + REACH), pos = (page, x, y) => `left:${(page * (WIDE + FOLD) + x) / W * 100}%;top:${y / H * 100}%`, size = (w, t) => `;width:${w / W * 100}%;height:${t / H * 100}%`;
  const passed = (k, m) => all || k < front.k || (k === front.k && m <= front.metres + .5), box = h(`div.land${two ? ".two" : ""}`, { style: `aspect-ratio:${W}/${H};--stars:${STARS}` }, two ? [h("i.page"), h("i.page")] : null);
  const chosen = arg?.kind ? arg : null, is = (kind, world, i) => chosen?.kind === kind && chosen.world === world && chosen.i === i, touch = (kind, world, i, metres) => () => { screens.top.arg = { kind, world, i, metres }; screens.again(screens.top.arg); };

  // ---- what can be touched, and the names, in the order of the journey
  const picture = (kind, k, i, name, from, style) => h(`button.moment${is(kind, k, i) ? ".on" : ""}`, { "aria-label": name, style, onclick: touch(kind, k, i, from) });
  /** The name and the stars beside a landmark. All of it can be touched, the landmark too. The way to it begins at the landmark before. */
  function label(k, q, lit) {
    const w = WORLDS[k], right = q.side > 0, x = q.page * (WIDE + FOLD) + q.x - (q.under ? 0 : q.side * q.half), n = starsAt(j, k, q.i), y = `top:${(q.y - (q.under ? 36 : 10)) / H * 100}%`;
    return h(`${lit ? "button" : "div"}.mark${q.under ? ".under" : right ? "" : ".left"}${lit ? "" : ".next"}${is("mark", k, q.i) ? ".on" : ""}`, { "aria-label": lit ? `${w.markName(q.i)}, ${n} of 3 stars` : null, style: `${q.under || right ? `left:${x / W * 100}%` : `right:${(W - x) / W * 100}%`};${y};max-width:${(q.under ? q.words + 8 : q.half * 2 + 3 + q.words) / W * 100}%;--half:${q.half * 2 + 3}`, onclick: lit ? touch("mark", k, q.i, (q.i - 1) * MARK_EVERY) : null }, h("span", nameOf(w, q.i)), lit ? h("span.stars", { style: `--n:${n}` }) : null);
  }
  WORLDS.forEach((w, k) => {
    if (!passed(k, 0)) return; const p = place(k, 0), n = starsIn(j, k);
    box.append(h(`button.name${is("world", k, 0) ? ".on" : ""}`, { "aria-label": `${w.name}, ${n} of 45 stars`, style: pos(p.page, WIDE / 2, p.y + (p.page ? -24 : 24)), onclick: touch("world", k, 0, 0) }, w.name, n ? h("small", h("span.stars", { style: "--n:3;width:24px" }), `${n} of 45`) : null));
    const spots = pictures[k].filter(q => passed(k, q.at)).map(q => [q.at, () => picture("moment", k, q.i, q.name, q.from ?? Math.max(0, q.at - 180), pos(q.page, q.x - HALF, q.y - q.tall + 8) + size(HALF * 2, q.tall - 8))]);
    for (const q of marks[k]) { const m = q.i * MARK_EVERY, lit = passed(k, m); if (w.markName(q.i) && (lit || (k === front.k && m - MARK_EVERY <= front.metres + .5))) spots.push([m, () => label(k, q, lit)]); }
    if (k === 4 && passed(4, FOUND.at)) spots.push([FOUND.at, () => picture("found", 4, 0, FOUND.name, FOUND.from, pos(0, WIDE + FOLD / 2 - 90, SEABED + 200) + size(180, 120))]);
    for (const [, make] of spots.sort((a, b) => a[0] - b[0])) box.append(make());
    if (k < 7 ? passed(k + 1, 0) : all) { const way = PIECES.flat().find(p => (p.way || p.end) && p.k === k); box.append(picture("way", k, 0, WAYS[k].name, WAYS[k].from, pos(way.page, WIDE / 2 - 80, (way.y0 + way.y1) / 2 - 70) + size(160, 140))); }
  });
  // you, and what you have on your rope
  const at = place(here.world, here.metres), moon = h("canvas", { width: 58, height: 58 }); box.append(h("div.here", { style: pos(at.page, at.x, at.y) }, h("i"), over ? null : moon, pic(svg(poly([[0, 44], [50, 30], [100, 44], [76, 66], [24, 66]], "#e9d9bd") + poly([[0, 44], [50, 52], [100, 44], [50, 34]], "#cf8443") + cut([[42, 16], [58, 16], [62, 46], [38, 46]], "#f0503a") + cut([[43, 3], [57, 3], [58, 16], [42, 16]], "#fff8ef"), { cls: "you", label: "You are here" }))));

  // ---- the strips, painted when they come near
  let stop = false, turned = null, left = [], body, unit = 1;
  /** Does a strip lie before (-1) or after (1) a place on the way, or does it hold it (0)? */
  const when = (page, n, p, after = 60) => { if (!p) return -1; if (page !== p.page) return page < p.page ? -1 : 1; const d = page ? [p.y - (n + 1) * STRIP, p.y - n * STRIP] : [n * STRIP - p.y, (n + 1) * STRIP - p.y]; return d[1] < -60 ? -1 : d[0] > after ? 1 : 0; };
  function lay() {
    const dots = Math.min(2, devicePixelRatio || 1), line = rowed && place(rowed.k, rowed.metres), px = v => Math.round(v * unit * dots) / dots; body = box.parentElement; unit = box.clientWidth / W; left = [];
    for (const page of two ? [0, 1] : [0]) for (let n = 0; n < STRIPS && n * STRIP < H; n++) {
      const f = when(page, n, end, REACH); if (f > 0) continue; const y0 = n * STRIP, y1 = Math.min(TALL, y0 + STRIP), r = when(page, n, line), full = marks.flat().filter(q => q.page === page && q.y > y0 - 60 && q.y < y1 + 90).map(q => +(starsAt(j, q.k, q.i) > 2)).join("");
      const id = `${page}:${n}`, says = [unit.toFixed(4), dots, full, f || `${end.k}/${end.metres}`, r || `${rowed.k}/${rowed.metres}`, page || n ? "" : over].join(" "), was = kept.get(id), top = px(y0), tall = px(y1) - top, wide = px(WIDE + (page ? 0 : FOLD)), canvas = was?.canvas ?? h("canvas");
      canvas.style.cssText = `left:${px(page * (WIDE + FOLD))}px;top:${top}px;width:${wide}px;height:${tall}px`; box.prepend(canvas); if (was?.says === says) continue;
      if (was) was.says = ""; canvas.width = Math.round(wide * dots); canvas.height = Math.round(tall * dots); left.push({ page, y0, y1, paint() { paint(canvas, page, n, unit * dots, top * dots, { h: end, rowed, stars: j.stars, over }); kept.set(id, { canvas, says }); } });
    }
  }
  const off = s => { const t = body.scrollTop / unit, b = t + body.clientHeight / unit, l = body.scrollLeft / unit, x = s.page * (WIDE + FOLD); return Math.max(s.y0 - b, t - s.y1, 0) + .8 * Math.max(x + 40 - l - body.clientWidth / unit, l + 40 - x - WIDE, 0); };      // a sliver of the other page can wait
  /** Paints what can be seen, at once; and then what lies nearest to it, one strip at a time, whenever there is nothing else to do. */
  const needed = () => { for (const s of left.filter(s => off(s) < 1)) { left.splice(left.indexOf(s), 1); s.paint(); } };
  function rest() { if (stop || !left.length || !box.isConnected) return; const s = left.reduce((a, b) => (off(b) < off(a) ? b : a)); left.splice(left.indexOf(s), 1); s.paint(); idle(rest); }
  const idle = f => (globalThis.requestIdleCallback ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(f, 30));

  // ---- the words under it
  const date = (k, m) => { const t = firstAt(j.rows, k, m); return t ? day(t) : null; };
  function story() {
    const { kind, world: k, i } = chosen, w = WORLDS[k];
    if (kind === "mark") { const n = starsAt(j, k, i), d = date(k, i * MARK_EVERY), s = fastestTo(j.rows, k, i); return [h("div.title", h("b", w.markName(i)), stars(n)), h("p", MORE[n] || "The stars for the way there are still to be had."), d || s ? h("small", [d, s && `fastest kilometre ${clock(s)}`].filter(Boolean).join(", ")) : null]; }
    if (kind === "world") { const things = FINDS[w.id], d = date(k, 60); return [h("div.title", h("b", w.name), d ? h("small", `since ${d}`) : null), h("p", `${starsIn(j, k)} of 45 stars, and ${foundIn(j.found, w.id).length} of ${things.length} things found here.`)]; }
    const q = kind === "way" ? WAYS[k] : kind === "found" ? FOUND : pictures[k][i], d = date(k, kind === "way" ? w.metres - 5 : q.at); return [h("div.title", h("b", q.name), d ? h("small", d) : null), h("p", q.say)];
  }
  const total = along(j.world, j.metres), w = WORLDS[here.world], card = h("div.herecard", { style: `--stars:${STARS}` }, chosen ? story() : over ? [h("b", "The whole way is rowed"), h("p", "Touch any place or picture to row it the way you remember it.")]
    : [h("div.title", h("b", w.name), total < 1 ? null : h("small", `${far(along(here.world, here.metres))} from home`)), bar(here.metres / w.metres), h("p", j.visit ? "Only a visit. Your journey waits where it is." : total >= 1000 ? "Touch a lit place or a picture to row there again." : "Every light you reach stays lit.")]);
  return {
    title: "Map", cls: "map", body: box, shelf: card, arg,
    main: chosen ? h("button.main", { onclick: () => game.visit(chosen.world, chosen.metres) }, "Row here again") : j.finished ? h("button.main", { onclick: () => screens.open("setout") }, "Set out again") : j.visit ? h("button.main", { onclick: () => game.leaveVisit() }, "Back to the journey") : null,
    leave() { stop = true; removeEventListener("resize", turned); const all = [...kept].map(([id, q]) => { const [page, n] = id.split(":").map(Number); return [off({ page, y0: n * STRIP, y1: n * STRIP + STRIP }), id, q]; }).sort((a, b) => a[0] - b[0]); for (const [, id, q] of all.slice(14)) { q.canvas.width = 0; kept.delete(id); } },      // what lies around you stays painted; the rest gives its room back to the game
    shown(e, again) {
      lay(); drawMoon(moon, fullness(total / TOTAL)); if (!again) { body.scrollTop = at.y * unit - body.clientHeight * .5; body.scrollLeft = at.page ? 1e5 : 0; } needed(); setTimeout(() => idle(rest), again ? 0 : 320);      // not while the screen slides in
      body.addEventListener("scroll", needed, { passive: true });
      // the other page may still be empty at this height: then go to where it ends
      body.addEventListener("scrollend", () => { if (end?.page && body.scrollWidth > body.clientWidth + 9 && body.scrollLeft > (body.scrollWidth - body.clientWidth) / 2 && body.scrollTop + body.clientHeight * .7 < (end.y - REACH * .5) * unit) body.scrollTo({ top: end.y * unit - body.clientHeight * .5, behavior: j.settings.still ? "auto" : "smooth" }); });
      let wide = innerWidth; turned = () => { if (stop || !box.isConnected) removeEventListener("resize", turned); else if (innerWidth !== wide) { wide = innerWidth; const y = body.scrollTop / unit; lay(); body.scrollTop = y * unit; needed(); idle(rest); } }; addEventListener("resize", turned);
    },
  };
}
export const setout = (game, _, screens) => ({ title: "Set out again?", cls: "ask", body: h("div.stack", sign("map"), h("p", { style: "font-size:20px" }, "The journey begins once more, at your own jetty."), h("p.soft", "Rows, crystals, medals and everything in the boathouse stay yours.")), main: h("button.main", { onclick: () => { anew(game.journey); game.save(); game.replace(game.journey); } }, "Set out") });
