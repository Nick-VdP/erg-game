// After the row: what it brought. Everything that matters is on the first screenful; the rest is below for those who like numbers.
import { WORLDS, TOTAL } from "../worlds/index.js";
import { MARK_EVERY } from "../course.js";
import { chosen, title } from "../plans.js";
import { broken, clock, count, pace, remark } from "../records.js";
import { unpack, unpackCurve } from "../log.js";
import { PRIZE } from "../medals.js";
import { ALL_THREE } from "../wishes.js";
import { drawMoon, emblem, find, fullness, met, wishStar } from "../draw.js";
import { thing } from "../finds.js";
import { nightOf } from "../nights.js";
import { curve, line } from "./charts.js";
import { crystal, crystals, day, h, pic, reached, stars } from "./ui.js";
import { last, openPage } from "./tell.js";

/** The landmarks and places a row went past: { name, stars }. */
export function passed(r) {
  if (!r.from || !r.to) return []; const out = [], last = r.to[0], got = new Map((r.stars ?? []).map(([k, i, n]) => [`${k}:${i}`, n]));
  for (let k = r.from[0]; k <= last && WORLDS[k]; k++) {
    const w = WORLDS[k], a = k === r.from[0] ? r.from[1] : 0, b = k === last && (k > r.from[0] || r.to[1] >= a) ? r.to[1] : w.metres; if (k > r.from[0]) out.push({ name: w.name });
    for (let i = Math.floor(a / MARK_EVERY) + 1; i * MARK_EVERY <= b; i++) if (w.markName(i)) out.push({ name: w.markName(i), stars: got.get(`${k}:${i}`) });
  }
  return out;
}
const fact = (value, name, best) => h(`div${best ? ".best" : ""}`, h("b", value), name);
/** Everything known about one row, for right after it and for the journal. */
export function details(r, earlier) {
  const d = unpack(r), c = unpackCurve(r.curve), records = broken(r, earlier), has = id => records.some(x => x.id === id), way = passed(r), at = i => clock((i + .5) * d.step);
  const slow = d && d.metres.map(m => (m > d.step * .8 ? d.step * 500 / m : null)), rates = d && d.rate.map(v => v || null);
  return {
    records, facts: h("div.facts",
      fact(clock(pace(r)), "time for 500\u00a0m"), r.watts ? fact(`${r.watts} W`, "average") : null, r.rate ? fact(r.rate.toFixed(0), "strokes a minute") : null,
      fact(`${r.clean}%`, "clean strokes"), fact(r.best, "clean in a row", has("streak")), fact(count(r.score), "points", has("score")),
      r.heart ? fact(r.heart, "heartbeats a minute") : null, r.strokes ? fact(`${(r.metres / r.strokes).toFixed(1)} m`, "a stroke") : null, r.slow ? fact(r.slow, "times slowly forward") : null),
    way: way.length ? h("section.stack", h("h3", "On the way"), h("ul.passed", way.map(({ name, stars: n }) => h("li", crystal(), name, n ? stars(n) : null)))) : null,
    charts: d ? h("section.charts", line("Pace", slow, { show: v => clock(v), where: at, note: `time for 500 m: ${clock(pace(r))}`, low: true, left: "start", right: clock(r.seconds), floor: 10 }), line("Stroke rate", rates, { show: v => `${Math.round(v)} a minute`, where: at, note: r.rate ? `${r.rate.toFixed(0)} on average` : "", left: "start", right: clock(r.seconds), floor: 6, colour: "#1f5f66" }), c ? curve(c) : null) : null,
  };
}
const record = (x, i = 0) => h("div.paper.record.pop", { style: `animation-delay:${.5 + i * .12}s` }, h("span", x.name), h("b", x.value), h("p.fine", x.first ? "First time" : "New best"));
const records = all => (all.length ? h("div.records", all.slice(0, 4).map(record)) : null);
const goals = r => (r.wishes?.some(w => w[1]) ? h("section.stack", h("h3", "Three goals"), h("ul.wishes", r.wishes.map(([text, done]) => h(`li${done ? "" : ".not"}`, pic(wishStar(!!done)), text))), r.granted === 3 ? h("p.good", `All three: ${ALL_THREE} more.`) : null) : null);
const found = r => (r.found ?? []).map(id => thing(id)).filter(Boolean).map(t => h("div.won.pop", pic(find(t)), h("b", t.name), h("span", t.about)));
const things = (r, title = "Found on the way") => { const all = found(r); return all.length ? h("section.stack", h("h3", title), all) : null; };
const planned = r => { if (!r.plan) return null; const p = chosen(r.plan); return `${title(p)}${r.plan.of ? `, ${r.plan.caught} caught` : r.plan.done ? ", done" : ""}`; };

/** arg: { row, earlier, medals, before, after } where before and after are places on the whole way, in metres. */
export default function after(game, arg, screens) {
  const { row: r, earlier, medals } = arg, d = details(r, earlier), from = fullness(arg.before / TOTAL), to = fullness(arg.after / TOTAL), moon = met(arg.after) ? h("canvas.disc", { width: 140, height: 140 }) : null;
  const paid = r.crystals + r.bonus + medals.length * PRIZE, calm = document.body.classList.contains("still"), { says } = nightOf(Date.now(), 1);
  return {
    title: r.over ? "Home" : "You rowed", cls: "after",
    body: h("div.stack.wide",
      h("div.halves",
        h("div.stack",
          h("div.sum", moon, h("b.big", count(r.metres)), h("p", `metres in ${clock(r.seconds)}`)),
          h("div.paper.earned", h("b", crystals(paid)), r.granted ? reached(r.granted) : null, game.journey.rows.length < 4 ? h("p.fine", { style: "flex-basis:100%" }, "Crystals are for the boathouse.") : null),
          d.records.length ? record(d.records[0]) : null),
        h("div.stack.wide", r.over ? last(game) : openPage(game),
          medals.length ? h("section.stack", medals.map(m => h("div.won.pop", pic(emblem(m.picture, m.kind)), h("b", m.name ?? WORLDS[m.world].name), h("span", m.how)))) : null, things(r))),
      h("details", h("summary", "All numbers"), h("div.stack.wide", h("p.told", remark(r, earlier)), records(d.records.slice(1)), goals(r), d.facts, planned(r) ? h("p.soft", planned(r)) : null, d.way, h("p.soft", `Tomorrow: ${says[0].toLowerCase()}${says.slice(1)}`), d.charts,
        game.recording?.length && self === top ? h("button.quiet", { style: "justify-self:start", onclick: () => game.saveRecording() }, "Save the raw recording") : null))),
    noBack: true, main: h("button.paper.main", { onclick: () => screens.back() }, "Done"),
    // she has grown a little: that is what all the metres are for
    shown(_, again) {
      if (!moon) return;
      if (again || calm || arg.after <= arg.before) return drawMoon(moon, to);
      const t0 = performance.now(), step = () => { if (!moon.isConnected) return; const t = Math.min(1, (performance.now() - t0) / 1500), e = t * t * (3 - 2 * t); drawMoon(moon, from + (to - from) * e, .4 - .5 * (1 - e), .7 + .3 * e + .5 * Math.sin(Math.PI * t)); if (t < 1) requestAnimationFrame(step); }; step();
    },
  };
}
/** One row out of the journal. arg: its number. */
export function kept(game, at) {
  const { rows } = game.journey, i = rows.findIndex(r => r.at === at), r = rows[i], earlier = rows.slice(0, i), d = details(r, earlier), w = WORLDS[r.world];
  return {
    title: day(r.at), cls: "kept",
    body: h("div.halves",
      h("div.stack", h("div.sum", h("b.big", count(r.metres)), h("p", `metres in ${clock(r.seconds)}`), h("p.fine", `${w.name}${planned(r) ? `. ${planned(r)}` : ""}`)), h("p.told", remark(r, earlier)), records(d.records), d.facts),
      h("div.stack.wide", d.charts, things(r, "In the boat"), goals(r), d.way)),
  };
}
