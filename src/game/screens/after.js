// After the row: what it brought. Everything that matters is on the first screenful; the rest is below for those who like numbers.
import { WORLDS, along, TOTAL } from "../worlds/index.js";
import { MARK_EVERY } from "../course.js";
import { chosen, title } from "../plans.js";
import { broken, clock, count, pace, remark } from "../records.js";
import { unpack, unpackCurve } from "../log.js";
import { MEDALS, PRIZE } from "../medals.js";
import { ALL_THREE } from "../wishes.js";
import { drawMoon, emblem, find, fullness, gem, svg, wishStar } from "../draw.js";
import { thing } from "../finds.js";
import { nightOf } from "../nights.js";
import { big } from "../hud.js";
import { curve, line } from "./charts.js";
import { crystals, day, h, pic } from "./ui.js";

/** The landmarks and places a row went past: { name, stars }. */
export function passed(r) {
  if (!r.from || !r.to) return []; const out = [], last = r.to[0], stars = new Map((r.stars ?? []).map(([k, i, n]) => [`${k}:${i}`, n]));
  for (let k = r.from[0]; k <= last && WORLDS[k]; k++) {
    const w = WORLDS[k], a = k === r.from[0] ? r.from[1] : 0, b = k === last && (k > r.from[0] || r.to[1] >= a) ? r.to[1] : w.metres; if (k > r.from[0]) out.push({ name: w.name });
    for (let i = Math.floor(a / MARK_EVERY) + 1; i * MARK_EVERY <= b; i++) if (w.markName(i)) out.push({ name: w.markName(i), stars: stars.get(`${k}:${i}`) });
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
      fact(clock(pace(r)), "per 500 m"), r.watts ? fact(`${r.watts} W`, "average") : null, r.rate ? fact(r.rate.toFixed(0), "strokes a minute") : null,
      fact(`${r.clean}%`, "clean strokes"), fact(r.best, "clean in a row", has("streak")), fact(count(r.score), "points", has("score")),
      r.heart ? fact(r.heart, "heartbeats a minute") : null, r.strokes ? fact(`${(r.metres / r.strokes).toFixed(1)} m`, "a stroke") : null, r.slow ? fact(r.slow, "long glides") : null),
    way: way.length ? h("section.stack", h("h3", "On the way"), h("ul.passed", way.map(({ name, stars }) => h("li", pic(svg(gem(50, 50, 34, 48), { cls: "gem", box: "14 0 72 100" })), name, stars ? h("span.gold", { "aria-label": `${stars} of 3 stars` }, "★".repeat(stars) + "☆".repeat(3 - stars)) : null)))) : null,
    charts: d ? h("section.stack", line("Pace", slow, { show: v => clock(v), where: at, note: `${clock(pace(r))} on average`, low: true, left: "start", right: clock(r.seconds), floor: 10 }), line("Stroke rate", rates, { show: v => `${Math.round(v)} a minute`, where: at, note: r.rate ? `${r.rate.toFixed(0)} on average` : "", left: "start", right: clock(r.seconds), floor: 6, colour: "#6fd0c8" }), c ? curve(c) : null) : null,
  };
}
const records = all => (all.length ? h("div.broken", { "data-n": Math.min(4, all.length) }, all.slice(0, 4).map((x, i) => h("div.pop", { style: `animation-delay:${.5 + i * .12}s` }, h("span", x.name), h("b", x.value), h("small", x.first ? "First time" : "New best")))) : null);
const granted = r => (r.wishes?.some(w => w[1]) ? h("section.stack", h("h3", "Wishes"), h("ul.wishes", r.wishes.map(([text, done]) => h(`li${done ? "" : ".not"}`, pic(wishStar(!!done)), text)))) : null);
const found = r => (r.found ?? []).map(id => thing(id)).filter(Boolean).map(t => h("div.won.pop", pic(find(t)), h("b", t.name), h("span", t.about)));
const planned = r => { if (!r.plan) return null; const p = chosen(r.plan); return `${title(p)}${r.plan.of ? `, ${r.plan.caught} caught` : r.plan.done ? ", done" : ""}`; };

/** arg: { row, earlier, medals, before, after } where before and after are places on the whole way, in metres. */
export default function after(game, arg, screens) {
  const { row: r, earlier, medals } = arg, d = details(r, earlier), from = fullness(arg.before / TOTAL), to = fullness(arg.after / TOTAL), moon = h("canvas", { width: 168, height: 168 }), number = pic(big(count(r.metres)));
  const paid = r.crystals + r.bonus + medals.length * PRIZE, calm = document.body.classList.contains("still"), next = nightOf(Date.now(), 1);
  return {
    title: r.over ? "Home" : "Let it run", cls: "after",
    body: h("div.stack.wide",
      h("div.grid", h("div.stack",
        h("div.top", moon, number, h("p", `metres in ${clock(r.seconds)}`)),
        h("div.earned.plate", h("div", h("b", crystals(paid)), h("p.small", game.journey.rows.length < 4 ? "crystals, to spend in the boathouse" : "crystals")), r.granted ? h("span.gems", { "aria-label": `${r.granted} of 3 wishes granted` }, r.wishes.map(([, done], i) => h("span.pop", { style: `animation-delay:${.3 + i * .15}s` }, pic(wishStar(!!done))))) : null),
        records(d.records)),
      h("div.stack", h("p.remark", remark(r, earlier)),
        medals.map(m => h("div.won.pop", pic(emblem(m.picture, m.kind)), h("b", m.name ?? WORLDS[m.world].name), h("span", m.how))), found(r).length ? h("section.stack", h("h3", "In the boat"), found(r)) : null, granted(r), r.granted === 3 ? h("p.gold", `All three: ${ALL_THREE} more.`) : null)),
      d.facts, planned(r) ? h("p.soft", planned(r)) : null, d.way, h("p.soft", `Tomorrow: ${next.name}. ${next.says}`), d.charts,
      game.recording?.length && self === top ? h("button.quiet", { onclick: () => game.saveRecording() }, "Save the raw recording") : null),
    noBack: true, main: h("button.main", { style: "grid-column:1/-1", onclick: () => screens.back() }, "Done"),
    // she has grown a little: that is what all the metres are for
    shown(_, again) {
      if (again || calm || arg.after <= arg.before) return drawMoon(moon, to);
      const t0 = performance.now(), step = () => { if (!moon.isConnected) return; const t = Math.min(1, (performance.now() - t0) / 1500), e = t * t * (3 - 2 * t); drawMoon(moon, from + (to - from) * e, .4 - .5 * (1 - e), .7 + .3 * e + .5 * Math.sin(Math.PI * t)); if (t < 1) requestAnimationFrame(step); }; step();
    },
  };
}
/** One row out of the journal. arg: its number. */
export function kept(game, at) {
  const { rows } = game.journey, i = rows.findIndex(r => r.at === at), r = rows[i], d = details(r, rows.slice(0, i)), w = WORLDS[r.world];
  return { title: day(r.at), body: h("div.stack.wide", h("div.top", { style: "display:grid;justify-items:start;gap:2px" }, pic(big(count(r.metres))), h("p.gold", h("b", `metres in ${clock(r.seconds)}`)), h("p.soft", `${w.name}${planned(r) ? `. ${planned(r)}` : ""}`)), records(d.records), h("p.remark", remark(r, rows.slice(0, i))), d.facts, found(r).length ? h("section.stack", h("h3", "In the boat"), found(r)) : null, granted(r), d.way, d.charts) };
}
