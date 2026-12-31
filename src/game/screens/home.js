// The home screen: the river, the page of the book that is open, one big button, and a door to everything else.
import { chosen, title } from "../plans.js";
import { weeks } from "../records.js";
import { KINDS, state } from "../looks.js";
import { facts } from "../medals.js";
import { page } from "../paper.js";
import { crystals, h, pic, sign } from "./ui.js";
import { openPage } from "./tell.js";
import { wishStar } from "../draw.js";

const DOORS = [["book", "tale", "Book"], ["map", "map", "Map"], ["boathouse", "boat", "Boathouse"], ["journal", "book", "Journal"], ["settings", "gear", "Settings"]];
/** Something in the boathouse that has come within reach since it was last opened, or was earned. */
const wares = j => { const f = facts(j); return KINDS.some(k => k.items.some(x => (x.need && state(j, k.id, x, f) === "own" && !j.seen[`${k.id}:${x.id}`]) || (x.price && state(j, k.id, x, f) === "buy" && x.price <= j.crystals && !j.seen[`${k.id}:${x.id}`]))); };

export class Home {
  constructor(game, root, chips) { this.game = game; this.chips = chips; this.root = root; this.leaf = h("div.leaf"); root.replaceChildren(page(), this.leaf); this.show(); }
  show() {
    const { game, root, leaf } = this, { journey: j, rower } = game, first = !j.rows.length, stranger = j.total < 300, barred = rower.ready ? null : rower.barred, plan = chosen(j.plan), open = name => () => game.screens.open(name);
    // the very first time: what this is, and the three things to do. The story waits until the PM5 is there
    const hello = stranger && !rower.ready, touch = matchMedia("(pointer: coarse)").matches, y = leaf.scrollTop;
    root.classList.toggle("hello", hello); leaf.replaceChildren(...[
      hello ? h("section.stack", h("h1", "Let It Run"), h("p.told", "You row this boat, and somebody tells you a story: how the moon came home."),
        barred ? null : h("ol#steps", h("li", "Pull the handle once."), h("li", h("span", "On the rowing machine, press ", h("b", "Connect"), ".")), h("li", "Press the button below."))) : openPage(game, "h1"),
      h("p#message", { role: "status" }, game.note || barred?.says || rower.message || (!hello && rower.ready && stranger ? (touch ? "Connected. Press Start, then put the phone sideways in its mount." : "Connected. Press Start, and pull.") : "")),
      h("div.act",
        barred?.link ? h("a.button.paper.main", { href: barred.link }, "Open in Chrome") : null,
        h("button.paper.main#connect", { hidden: rower.ready || !!barred, disabled: rower.busy, onclick: () => { game.note = ""; rower.connect(); } }, rower.busy ? "Connecting…" : "Connect to the PM5"),
        h("button.paper.main#go", { hidden: !rower.ready, onclick: () => game.start() }, "Start"),
        h("button.paper#tonight", { hidden: hello, onclick: open("tonight"), "aria-label": `This row: ${title(plan)}` }, h("span", h("span.soft", "This row: "), title(plan)), h("span.fine", "Change")),
        h(barred && !barred.link ? "button.paper.main#simulate" : "button.quiet#simulate", { hidden: rower.ready || !(stranger || barred), disabled: rower.busy, onclick: () => { rower.simulate(); } }, "Watch without rowing")),
      h("nav#doors", DOORS.map(([to, picture, name]) => h(`button${this.fresh(to) ? ".new" : ""}`, { onclick: open(to), "aria-label": this.fresh(to) ? `${name}, something new` : null }, sign(picture), name))),
    ]);
    leaf.querySelector(".tale .told")?.addEventListener("click", open("book")); leaf.scrollTop = y; this.frame(); game.teller?.follow();
    const week = weeks(j.rows, Date.now(), 1)[0];
    this.chips.replaceChildren(...[
      j.visit && !j.visit.home ? h("button.paper.tag", { style: "margin-right:auto", onclick: () => game.leaveVisit(), "aria-label": j.finished ? "Back home" : "Back to the journey" }, sign("back"), j.finished ? "Home" : "Journey") : null,
      first ? null : h("button.paper.tag", { onclick: open("journal"), "aria-label": `${week.days} of ${j.weekly} rows this week` }, "Week", h("span.gems", Array.from({ length: j.weekly }, (_, k) => pic(wishStar(k < week.days))))),
      first ? null : h("button.paper.tag", { onclick: open("boathouse"), "aria-label": `${j.crystals} crystals` }, crystals(j.crystals)),
    ].filter(Boolean));
  }
  /** Moves the camera so that the boat is seen where the page leaves room: above it, beside it, or in the strip that a larger page leaves. */
  frame() {
    const { stage, screens } = this.game; if (!this.root.offsetHeight) return;
    if (innerWidth >= innerHeight) { stage.homeView = screens?.beside ? { yaw: .22, sway: 0, dist: 13, high: 3.2, off: 6.6 } : stage.home ? { yaw: .16, sway: .05, dist: 11, high: 2.9 } : null; return; }
    const up = Math.min(1, Math.max(0, (.58 - this.root.offsetTop / innerHeight) / .2));
    stage.homeView = stage.home ? (up ? { yaw: .10, sway: .05, dist: 12.4, high: 2.9, pitch: -.265 } : { yaw: .16, sway: .05, dist: 11, high: 2.9 }) : up ? { dist: 8.6 + 1.7 * up, pitch: -.36 - .075 * up, moon: [1.55 + .2 * up, 2.95 - .75 * up] } : null;
  }
  fresh(door) { const j = this.game.journey; return door === "journal" ? Object.keys(j.medals).some(id => !j.seen[`medal:${id}`]) : door === "boathouse" ? j.rows.length > 0 && wares(j) : false; }
}
