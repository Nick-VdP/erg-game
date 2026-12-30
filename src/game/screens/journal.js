// The journal: this week, what you have rowed, your best times, whether you are getting better, every row, and the medals.
import { WORLDS } from "../worlds/index.js";
import { RECORDS, bests, clock, count, far, goodWeeks, pace, perStroke, real, totals, trend, weeks } from "../records.js";
import { unpack } from "../log.js";
import { MEDALS } from "../medals.js";
import { FINDS, foundIn, thing } from "../finds.js";
import { emblem, find, wishStar } from "../draw.js";
import { bars, line, spark } from "./charts.js";
import { day, h, pic, pick } from "./ui.js";

const short = at => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const NUMBER = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven"];

function progress(game) {
  const { journey: j } = game, { rows } = j, all = weeks(rows, Date.now(), 12), week = all.at(-1), t = totals(rows), best = bests(rows), good = goodWeeks(rows, j.weekly);
  const speed = trend(rows, pace), reach = trend(rows, perStroke), left = j.weekly - week.days;
  return h("div.stack.wide",
    h("section.stack.plate", { style: "padding:18px" }, h("h3", "This week"),
      h("div.weekgems", Array.from({ length: Math.max(j.weekly, Math.min(7, week.days)) }, (_, k) => pic(wishStar(k < week.days)))),
      h("p", left <= 0 ? "That is your week. Anything more is for pleasure." : week.days ? `${NUMBER[week.days]} ${week.days === 1 ? "day" : "days"} rowed. ${left === 1 ? "One more" : `${NUMBER[left]} more`} when you feel like it.` : "A fresh week. Rest days count as training too."),
      h("p.small", "Days a week"), pick([2, 3, 4, 5].map(n => [n, String(n)]), j.weekly, n => { j.weekly = n; game.save(); game.screens.again(); }, "Days a week"),
      good ? h("p.small", `${good} good ${good === 1 ? "week" : "weeks"} so far.`) : null),
    bars("Metres a week", all.map((w, i) => ({ v: w.metres, start: w.start, on: i === 11, label: i === 0 ? short(w.start) : i === 11 ? "now" : "" })), { show: it => `week of ${short(it.start)}: ${far(it.v)}`, note: `${far(week.metres)} this week` }),
    h("section.stack", h("h3", "In all"), h("div.facts", [[far(t.metres), "rowed"], [count(t.rows), t.rows === 1 ? "row" : "rows"], [`${Math.floor(t.seconds / 3600)} h ${Math.floor(t.seconds / 60) % 60} m`, "on the water"], [count(t.strokes), "strokes"], [count(j.earned), "crystals"], [count(j.granted), "wishes"]].map(([v, n]) => h("div", h("b", v), n)))),
    h("section", h("h3", { style: "margin-bottom:6px" }, "Your best"), h("div.bests", RECORDS.map(k => h("div", h("span", k.name), h("b", best[k.id] ? k.say(best[k.id].value) : "–"), best[k.id] ? h("small", day(best[k.id].at)) : null)))),
    speed.length > 1 ? h("section.stack", h("h3", "Getting better"),
      line("Pace", speed.map(x => x.v), { show: clock, where: i => short(speed[i].at), low: true, spots: speed.length <= 24, left: short(speed[0].at), right: short(speed.at(-1).at), note: "for 500 m, in every row", height: 112, floor: 8 }),
      line("Metres per stroke", reach.map(x => x.v), { show: v => `${v.toFixed(1)} m`, where: i => short(reach[i].at), spots: reach.length <= 24, left: short(reach[0].at), right: short(reach.at(-1).at), note: "further is calmer", height: 112, floor: 1.2, colour: "#6fd0c8" })) : h("p.soft", "After your second row, this is where you see yourself getting better."),
  );
}
function rowsOf(game) {
  const { rows } = game.journey; if (!rows.length) return h("p.soft", "Every row you finish is kept here.");
  const by = []; for (const r of [...rows].reverse()) { const m = new Date(r.at).toLocaleDateString("en-GB", { month: "long", year: "numeric" }); if (by.at(-1)?.m !== m) by.push({ m, rows: [] }); by.at(-1).rows.push(r); }
  return h("div.stack.wide", by.map(g => h("section.stack", h("h3", g.m), h("div.rows", g.rows.map(r => { const d = unpack(r); return h("button", { onclick: () => game.screens.open("row", r.at) }, h("span", `${count(r.metres)} m`), h("span.r", clock(r.seconds)), h("small", `${day(r.at)}, ${WORLDS[r.world].name}`), d ? spark(d.metres) : h("small", `${clock(pace(r))} / 500 m`)); })))));
}
function medals(game) {
  const { journey: j } = game, won = MEDALS.filter(m => m.id in j.medals).length, name = m => (m.kind === "place" ? (j.reached >= m.world || j.finished ? WORLDS[m.world].name : "?") : m.name);
  const groups = [["calm", "Calm and patient"], ["far", "Far"], ["play", "The game"], ["place", "Places"]];
  return h("div.stack.wide", h("p.soft", `${won} of ${MEDALS.length}. Touch one to see what it is for.`), groups.map(([kind, title]) => h("section.stack", h("h3", title), h("div.medals", MEDALS.filter(m => m.kind === kind).map(m => { const has = m.id in j.medals, known = m.kind !== "place" || name(m) !== "?"; return h("button", { onclick: () => game.screens.open("medal", m.id) }, pic(emblem(m.picture, m.kind, { won: has, known: known && (has || m.kind !== "place") })), h(`span${has ? "" : ".not"}`, name(m))); })))), shelf(j));
}
/** Everything that has drifted into the boat, world by world, with room for what has not. */
function shelf(j) {
  return WORLDS.map((w, k) => (k > j.reached && !j.finished ? null : h("section.stack", h("h3", `Found on ${w.name}`.replace("on The", "in The").replace("on Lantern", "in Lantern")), h("div.medals", FINDS[w.id].map((_, i) => { const id = `${w.id}:${i}`, t = id in j.found ? thing(id) : null; return h("div", { style: "display:grid;justify-items:center;align-content:start;gap:4px;font-size:15px;line-height:1.2;text-align:center" }, pic(find(t)), t ? h("span", t.name) : null); })))));
}
/** arg: "progress", "rows" or "medals". */
export default function journal(game, arg = "progress", screens) {
  const tab = (id, text) => h("button", { role: "tab", "aria-selected": String(id === arg), onclick: () => { screens.top.arg = id; screens.again(id); screens.top.element.querySelector(".body").scrollTop = 0; } }, text);
  if (arg === "medals") { for (const id in game.journey.medals) game.journey.seen[`medal:${id}`] = 1; game.save(); }
  return { title: "Journal", extra: null, body: h("div.stack.wide", h("div.pick", { role: "tablist" }, tab("progress", "Progress"), tab("rows", "Rows"), tab("medals", "Medals")), arg === "rows" ? rowsOf(game) : arg === "medals" ? medals(game) : progress(game)) };
}
export function medal(game, id) {
  const { journey: j } = game, m = MEDALS.find(q => q.id === id), has = id in j.medals, known = m.kind !== "place" || j.reached >= m.world || j.finished;
  return { title: known ? m.name ?? WORLDS[m.world].name : "?", body: h("div", { style: "display:grid;justify-items:center;text-align:center;gap:16px;padding-top:8vh" }, pic(emblem(m.picture, m.kind, { won: has, known: known && (has || m.kind !== "place") }).replace('class="emblem"', 'style="width:min(260px,46vh);height:min(260px,46vh)"')), h("p", { style: "font-size:21px;font-weight:700" }, known ? m.how : "A place you have not reached yet."), has ? h("p.gold", `Won on ${day(j.medals[id])}`) : null) };
}
