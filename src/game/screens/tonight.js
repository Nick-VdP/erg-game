// Tonight's row: what it is for, the three wishes, and who rows beside you. All of it optional, and remembered.
import { PLANS, chosen, parts } from "../plans.js";
import { ALL_THREE } from "../wishes.js";
import { echoOf } from "../echo.js";
import { clock, count } from "../records.js";
import { crystals, h, pic, pick, sign } from "./ui.js";
import { wishStar } from "../draw.js";
import { nightOf } from "../nights.js";

const WORD = { min: n => `${n} min`, km: n => `${n} km`, waves: n => `${n} waves` };
const TALL = { goal: 20, warm: 12, easy: 15, recover: 12, steady: 23, hard: 34, cool: 9 };

export default function tonight(game, _, screens) {
  const { journey: j, rower } = game, now = chosen(j.plan), set = plan => { j.plan = { ...j.plan, ...plan }; game.save(); screens.again(); };
  const card = p => {
    const on = p.kind === now.kind, c = on ? now : null, all = on ? parts(c) : [];
    return h(`div${on ? ".on" : ""}`, h("button", { "aria-pressed": String(on), onclick: () => set({ kind: p.kind, size: on ? now.size : Math.min(1, p.sizes.length - 1) }) }, p.name, on ? sign("check") : null, h("small", p.says)),
      on && all.length > 1 ? h("div.shape", { "aria-hidden": "true" }, all.map(q => h(`i.${q.part}`, { style: `flex:${q.seconds};height:${TALL[q.part]}px` }))) : null,
      on && p.sizes.length ? pick(p.sizes.map((n, i) => [i, WORD[p.unit](n)]), now.size, size => set({ size }), "How long") : null);
  };
  const last = echoOf(j.rows, "last"), beside = echoOf(j.rows, j.echo), night = nightOf(Date.now());
  return {
    title: "Tonight's row",
    body: h("div.stack.wide",
      h("div.plans", PLANS.map(card)),
      h("section.stack", h("h3", night.name), h("p.soft", `${night.says} Only tonight; tomorrow has something else.`)),
      h("section.stack", h("h3", "Three wishes"), h("ul.wishes", game.wishes().map(w => h("li", pic(wishStar(false)), w.text, crystals(w.pay)))), h("p.small", `All three in one row: ${count(ALL_THREE)} more.`)),
      last ? h("section.stack", h("h3", "Echo"), h("p.soft", "A pale boat that rows one of your own rows again beside you."), pick([["off", "Nobody"], ["last", "Last row"], ["best", "Best row"]], j.echo, v => { j.echo = v; game.save(); screens.again(); }, "Echo"),
        beside ? h("p.small", `${count(beside.metres)} m in ${clock(beside.seconds)}`) : null) : null,
    ),
    main: rower.ready ? h("button.main", { onclick: () => game.start() }, "Start") : h("button.main", { onclick: () => { game.note = ""; screens.back(); rower.connect(); } }, "Connect"),
  };
}
