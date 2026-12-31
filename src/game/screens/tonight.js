// This row: what it is for, the three goals, and who rows beside you. All of it optional, and remembered.
import { PLANS, chosen, parts } from "../plans.js";
import { ALL_THREE } from "../wishes.js";
import { echoOf } from "../echo.js";
import { clock, count } from "../records.js";
import { crystals, h, pic, pick } from "./ui.js";
import { wishStar } from "../draw.js";
import { nightOf } from "../nights.js";

const WORD = { min: n => `${n} min`, km: n => `${n} km`, waves: n => String(n) }, TALL = { goal: 20, warm: 12, easy: 15, recover: 12, steady: 23, hard: 34, cool: 9 };

export default function tonight(game, _, screens) {
  const { journey: j, rower } = game, now = chosen(j.plan), set = plan => { j.plan = { ...j.plan, ...plan }; game.save(); screens.again(); }, all = parts(now), beside = echoOf(j.rows, j.echo);
  return {
    title: "This row", cls: "tonight",
    body: h("div.halves",
      h("div.stack",
        h("div.plans", { role: "group", "aria-label": "What this row is for" }, PLANS.map(p => h("button.paper", { "aria-pressed": String(p.kind === now.kind), onclick: () => set({ kind: p.kind, size: p.kind === now.kind ? now.size : Math.min(1, p.sizes.length - 1) }) }, p.name))),
        h("div.paper.chosen", h("p", now.says),
          all.length > 1 ? h("div.shape", { "aria-hidden": "true" }, all.map(q => h(`i.${q.part}`, { style: `flex:${q.seconds};height:${TALL[q.part] / 16}rem` }))) : null,
          now.sizes.length ? pick(now.sizes.map((n, i) => [i, WORD[now.unit](n)]), now.size, size => set({ size }), now.unit === "waves" ? "How many waves" : "How long") : null)),
      h("div.stack.wide",
        h("section.stack", h("h3", "Three goals"), h("ul.wishes", game.wishes().map(w => h("li", pic(wishStar(false)), w.text, crystals(w.pay)))), h("p.fine", `All three: ${count(ALL_THREE)} more.`)),
        h("section.stack", h("h3", "Only tonight"), h("p", nightOf(Date.now()).says)),
        echoOf(j.rows, "last") ? h("section.stack", h("h3", "A second boat"), h("p", "It rows one of your own rows again, beside you."), pick([["off", "Nobody"], ["last", "Last row"], ["best", "Best row"]], j.echo, v => { j.echo = v; game.save(); screens.again(); }, "A second boat"),
          beside ? h("p.fine", `${count(beside.metres)} m in ${clock(beside.seconds)}`) : null) : null)),
    main: rower.ready ? h("button.paper.main", { onclick: () => game.start() }, "Start") : h("button.paper.main", { onclick: () => { game.note = ""; screens.back(); rower.connect(); } }, "Connect"),
  };
}
