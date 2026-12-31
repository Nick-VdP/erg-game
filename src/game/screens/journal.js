// The journal: this week, what you have rowed, your best times, whether you are getting better; every row; the medals; and what was found.
import { WORLDS } from "../worlds/index.js";
import { RECORDS, bests, clock, count, far, goodWeeks, pace, perStroke, totals, trend, weeks } from "../records.js";
import { unpack } from "../log.js";
import { MEDALS } from "../medals.js";
import { FINDS, thing } from "../finds.js";
import { emblem, find, wishStar } from "../draw.js";
import { bars, line, spark } from "./charts.js";
import { day, h, pic, pick, tabs } from "./ui.js";

const short = at => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const NUMBER = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven"];

function progress(game) {
  const { journey: j } = game, { rows } = j, all = weeks(rows, Date.now(), 12), week = all.at(-1), t = totals(rows), best = bests(rows), good = goodWeeks(rows, j.weekly);
  const speed = trend(rows, pace), reach = trend(rows, perStroke), left = j.weekly - week.days;
  return h("div.halves",
    h("div.stack.wide",
      h("section.stack.paper.slip", h("h3", "This week"),
        h("div.weekgems", Array.from({ length: Math.max(j.weekly, Math.min(7, week.days)) }, (_, k) => pic(wishStar(k < week.days)))),
        h("p", left <= 0 ? "That is your week. Anything more is for pleasure." : week.days ? `${NUMBER[week.days]} ${week.days === 1 ? "day" : "days"} rowed. ${left === 1 ? "One more" : `${NUMBER[left]} more`} when you feel like it.` : "A fresh week. Rest days count as training too."),
        h("p.fine", `Days a week${good ? `. ${good} good ${good === 1 ? "week" : "weeks"} so far` : ""}`), pick([2, 3, 4, 5].map(n => [n, String(n)]), j.weekly, n => { j.weekly = n; game.save(); game.screens.again(); }, "Days a week")),
      bars("Metres a week", all.map((w, i) => ({ v: w.metres, start: w.start, on: i === 11, label: i === 0 ? short(w.start) : i === 11 ? "now" : "" })), { show: it => `week of ${short(it.start)}: ${far(it.v)}`, note: `${far(week.metres)} this week` }),
      h("section.stack", h("h3", "In all"), h("div.facts", [[far(t.metres), "rowed"], [count(t.rows), t.rows === 1 ? "row" : "rows"], [`${Math.floor(t.seconds / 3600)} h ${Math.floor(t.seconds / 60) % 60} m`, "on the water"], [count(t.strokes), "strokes"], [count(j.earned), "crystals"], [count(j.granted), "goals"]].map(([v, n]) => h("div", h("b", v), n))))),
    h("div.stack.wide",
      h("section.stack", h("h3", "Your best"), h("div.bests", RECORDS.map(k => h("div", h("span", k.name), h("b", best[k.id] ? k.say(best[k.id].value) : "–"), best[k.id] ? h("small", day(best[k.id].at)) : null)))),
      speed.length > 1 ? h("section.stack", h("h3", "Getting better"), h("div.charts",
        line("Pace", speed.map(x => x.v), { show: clock, where: i => short(speed[i].at), low: true, spots: speed.length <= 24, left: short(speed[0].at), right: short(speed.at(-1).at), note: "time for 500 m, in every row", height: 112, floor: 8 }),
        line("Metres per stroke", reach.map(x => x.v), { show: v => `${v.toFixed(1)} m`, where: i => short(reach[i].at), spots: reach.length <= 24, left: short(reach[0].at), right: short(reach.at(-1).at), note: "further is calmer", height: 112, floor: 1.2, colour: "#1f5f66" }))) : h("p.soft", "After your second row, this is where you see yourself getting better.")));
}
function rowsOf(game) {
  const { rows } = game.journey; if (!rows.length) return h("p.empty.told", "Every row you finish is kept here.");
  const by = []; for (const r of [...rows].reverse()) { const m = new Date(r.at).toLocaleDateString("en-GB", { month: "long", year: "numeric" }); if (by.at(-1)?.m !== m) by.push({ m, rows: [] }); by.at(-1).rows.push(r); }
  return h("div.stack.wide", by.map(g => h("section.stack", h("h3", g.m), h("div.rows", g.rows.map(r => { const d = unpack(r); return h("button.paper", { onclick: () => game.screens.open("row", r.at) }, h("span", `${count(r.metres)} m`), h("span.r", clock(r.seconds)), h("small", `${day(r.at)}, ${WORLDS[r.world].name}`), d ? spark(d.metres) : h("small", `${clock(pace(r))} / 500 m`)); })))));
}
function medals(game) {
  const { journey: j } = game, won = MEDALS.filter(m => m.id in j.medals).length, name = m => (m.kind === "place" ? (j.reached >= m.world || j.finished ? WORLDS[m.world].name : "?") : m.name);
  const groups = [["calm", "Calm and patient"], ["far", "Far"], ["play", "The game"], ["place", "Places"]];
  return h("div.stack.wide", h("p.soft", `${won} of ${MEDALS.length}. Touch one to see what it is for.`), groups.map(([kind, title]) => h("section.stack", h("h3", title), h("div.album", MEDALS.filter(m => m.kind === kind).map(m => { const has = m.id in j.medals, known = m.kind !== "place" || name(m) !== "?"; return h(`button${has ? "" : ".not"}`, { onclick: () => game.screens.open("medal", m.id), "aria-label": known ? null : "Not known yet" }, pic(emblem(m.picture, m.kind, { won: has, known: known && (has || m.kind !== "place") })), known ? h("span", name(m)) : null); })))));
}
/** Everything that has drifted into the boat, world by world, with room for what has not. */
function finds(game) {
  const { journey: j } = game;
  return h("div.stack.wide", WORLDS.map((w, k) => (k > j.reached && !j.finished ? null : h("section.stack", h("h3", w.name), h("div.album", FINDS[w.id].map((_, i) => { const id = `${w.id}:${i}`, t = id in j.found ? thing(id) : null; return t ? h("button", { onclick: () => game.screens.open("thing", id) }, pic(find(t)), t.name) : h("div", { role: "img", "aria-label": "Not found yet" }, pic(find(null))); }))))).reverse());
}
/** arg: "progress", "rows", "medals" or "finds". */
export default function journal(game, arg = "progress", screens) {
  const go = id => { screens.top.arg = id; screens.again(id); screens.top.element.querySelector(".body").scrollTop = 0; };
  if (arg === "medals") { for (const id in game.journey.medals) game.journey.seen[`medal:${id}`] = 1; game.save(); }
  return { title: "Journal", body: h("div.stack.wide", tabs([["progress", "Progress"], ["rows", "Rows"], ["medals", "Medals"], ["finds", "Finds"]], arg, go, "Journal"), { rows: rowsOf, medals, finds, progress }[arg](game)) };
}
export function medal(game, id) {
  const { journey: j } = game, m = MEDALS.find(q => q.id === id), has = id in j.medals, known = m.kind !== "place" || j.reached >= m.world || j.finished;
  return { title: known ? m.name ?? WORLDS[m.world].name : "?", body: h("div.single", pic(emblem(m.picture, m.kind, { won: has, known: known && (has || m.kind !== "place") })), h("p.told", known ? m.how : "A place you have not reached yet."), has ? h("p.good", `Won on ${day(j.medals[id])}`) : null) };
}
/** One thing that was found. */
export function found(game, id) { const t = thing(id); return { title: t.name, body: h("div.single", pic(find(t)), h("p.told", t.about)) }; }
