// The book: everything that the storyteller has told so far, to be read and to be heard again, chapter by chapter, with the pictures
// that the map remembers. Nothing in it says how much is still to come.
import { CHAPTERS, NUMBER, evening, evenings, lastPage } from "../tale/index.js";
import { WORLDS } from "../worlds/index.js";
import { pictures } from "../map/plan.js";
import { cutting, horizon } from "../map/paint.js";
import { met } from "../draw.js";
import { goesOn, hear, said } from "./tell.js";
import { h, tabs } from "./ui.js";

/** The furthest place that was ever rowed to, for it is there that the story has stopped: { k, metres }. over: the story has been told to its end. What was rowed while it was still told in another way does not count (j.book). */
export function furthest(j) {
  const { from = 0, laps = 0 } = j.book ?? {}; let at = { k: j.world, metres: j.metres }; if (!from && j.reached > at.k) at = { k: j.reached, metres: 0 };
  for (const r of j.rows) if (Array.isArray(r.to) && !(r.at < from) && !r.visit && !r.home && (r.to[0] > at.k || (r.to[0] === at.k && r.to[1] > at.metres))) at = { k: r.to[0], metres: r.to[1] };
  return { ...at, over: j.finished || j.laps > laps };
}
/** What was told in chapter k. A passage is told as soon as one has rowed past the place where it begins (the same measure as on the page: tale/index.js). */
export const toldOf = (k, at) => CHAPTERS[k].passages.filter(p => at.over || k < at.k || (k === at.k && p.at <= at.metres - 20 && (k > 0 || met(at.metres))));
const seenOf = (k, at) => pictures[k].filter(q => at.over || k < at.k || (k === at.k && q.at <= at.metres));

/** A picture out of the map, painted when it comes near. */
function plate(j, at, q) { const c = h("canvas", { width: 640, height: 500 }), front = at.over ? null : { k: at.k, metres: at.metres }; c.paint = () => cutting(c, q, { h: horizon(front), rowed: front, stars: j.stars, over: false }); return h("figure.paper.plate", c, h("figcaption", q.name)); }
/** The passages of a chapter and the pictures in the order of the way. A picture that belongs to a passage stands beside it. */
function printed(game, k, at) {
  const { journey: j } = game, quiet = CHAPTERS[k].silent?.[1] ?? 0, told = toldOf(k, at), seen = seenOf(k, at), out = [];
  const own = p => seen.find(q => q.tale === p.id), loose = seen.filter(q => !told.some(p => p.id === q.tale)), before = m => { while (loose.length && loose[0].at < m) { const q = loose.shift(); out.push(h("div.passage.wordless", plate(j, at, q))); } };
  if (quiet) { before(quiet); out.push(h("p.empty.soft", "Nobody tells this part.")); }
  for (const p of told) { before(p.at); const q = own(p); out.push(h(`div.passage${q ? ".pictured" : ""}`, { "data-at": p.id }, q ? plate(j, at, q) : null, h("div.print", said(p), hear(game, p.id, [p], "Hear this")))); }
  before(Infinity); return out;
}

/** arg: the number of a chapter, or "home" for what was told after the last one. Nothing: the page where the story stopped. */
export default function book(game, arg, screens) {
  const { journey: j } = game, at = furthest(j), n = evenings(j.rows), home = at.over, k = arg ?? (home && n ? "home" : at.k), go = id => { screens.top.arg = id; screens.again(id); screens.top.element.querySelector(".body").scrollTop = 0; };
  const names = [...CHAPTERS.slice(0, at.over ? 8 : at.k + 1).map((c, i) => [i, String(i + 1), `Chapter ${NUMBER[i]}, ${WORLDS[i].name}`]), ...(home ? [["home", "Home", "After the story"]] : [])];
  const all = k === "home" ? [...CHAPTERS[7].home, ...Array.from({ length: Math.min(n, CHAPTERS[7].after.length) }, (_, i) => evening(i))] : toldOf(k, at), last = k === 7 && at.over ? lastPage(j.rows) : null;
  const head = k === "home" ? ["After the story", WORLDS[0].name] : [`Chapter ${NUMBER[k]}`, WORLDS[k].name], printedOut = k === "home" ? all.map(p => h("div.passage", { "data-at": p.id }, h("div.print", said(p), hear(game, p.id, [p], "Hear this")))) : printed(game, k, at);
  return {
    title: "The book", cls: "read", arg,
    body: h("div.stack.wide", names.length > 1 ? tabs(names, k, go, "Chapters", ".chapters") : null,
      h("article.book", h("header", h("p", head[0]), h("h3", head[1]), all.length > 1 ? hear(game, `chapter ${k}`, all, "Hear all of it") : null), printedOut,
        last ? h("div.last", h("p.told", last)) : k === at.k && !at.over ? h("p.more", all.length || k ? (j.world === k && j.metres >= at.metres - 1 ? goesOn(k, j.metres) : "") : "The story begins with your first pull.") : null)),
    shown(e, again) {
      const box = e.querySelector(".body"), eye = this.eye = new IntersectionObserver(list => { for (const x of list) if (x.isIntersecting) { eye.unobserve(x.target); x.target.paint(); } }, { root: box, rootMargin: "120%" }); for (const c of e.querySelectorAll(".plate canvas")) eye.observe(c);
      if (!again && arg === undefined && all.length > 1) { const p = e.querySelector(`[data-at="${all.at(-1).id}"]`); box.scrollTop = p.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight * .18; }
    },
    leave() { this.eye?.disconnect(); },
  };
}
