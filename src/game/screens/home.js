// The home screen: where you are, one big button, and a door to everything else.
import { WORLDS } from "../worlds/index.js";
import HOME from "../worlds/home.js";
import { MARK_EVERY } from "../course.js";
import { Story } from "../story.js";
import { chosen, title } from "../plans.js";
import { nightOf } from "../nights.js";
import { weeks, far } from "../records.js";
import { whereabouts } from "../journey.js";
import { KINDS, state } from "../looks.js";
import { facts } from "../medals.js";
import { bar, crystals, h, pic, sign, wishes } from "./ui.js";
import { wishStar } from "../draw.js";

const DOORS = [["map", "map", "Map"], ["boathouse", "boat", "Boathouse"], ["journal", "book", "Journal"], ["settings", "gear", "Settings"]];
/** Something in the boathouse that has come within reach since it was last opened, or was earned. */
const wares = j => { const f = facts(j); return KINDS.some(k => k.items.some(x => (x.need && state(j, k.id, x, f) === "own" && !j.seen[`${k.id}:${x.id}`]) || (x.price && state(j, k.id, x, f) === "buy" && x.price <= j.crystals && !j.seen[`${k.id}:${x.id}`]))); };

export class Home {
  constructor(game, root, chips) { this.game = game; this.root = root; this.chips = chips; this.show(); }
  /** What this place says. */
  words(at) {
    const { journey: j } = this.game, w = at.home ? HOME : WORLDS[at.world];
    if (at.home) return Story.before(HOME, at.metres);
    if (at.ending) return "She is where she belongs. Now there is only the way home.";
    if (j.finished) return `Back on ${w.name}, the way you remember it. She is still on your rope there.`;
    if (at.visit) return `Back on ${w.name}, for the pleasure of it. Your journey waits where you left it.`;
    return Story.before(w, at.metres);
  }
  show() {
    const { game, root } = this, { journey: j, rower } = game, at = whereabouts(j), w = at.home ? HOME : WORLDS[at.world], i = Math.floor(at.metres / MARK_EVERY) + 1, end = Math.min(i * MARK_EVERY, w.metres), first = !j.rows.length, plan = chosen(j.plan), night = nightOf(Date.now());
    const open = name => () => game.screens.open(name);
    root.replaceChildren(
      h("p#where", w.name), h("h1#title", this.words(at)),
      h("div#next", h("span", h("b", at.ending ? "The way home" : w.markName(i)), h("span", at.ending ? "" : `${far(end - at.metres)} ahead`)), bar(at.ending ? 1 : 1 - (end - at.metres) / MARK_EVERY)),
      h("p#message", { role: "status" }, game.note || rower.message || (first ? (rower.ready ? "" : "Pull the handle once to wake the rower.") : `${night.name}. ${night.says}`)),
      h("button.main#connect", { hidden: rower.ready, disabled: rower.busy, onclick: () => { game.note = ""; rower.connect(); } }, rower.busy ? "Connecting…" : first ? "Connect to the rower" : "Connect"),
      h("button.main#go", { hidden: !rower.ready, onclick: () => game.start() }, "Start"),
      h("button#tonight", { hidden: first && !rower.ready, onclick: open("tonight"), "aria-label": `Tonight's row: ${title(plan)}` }, h("span", title(plan)), h("span.gems", wishes(game.wishes()))),
      h("button.quiet#simulate", { hidden: rower.ready || !first, disabled: rower.busy, onclick: () => { rower.simulate(); } }, "Watch it row by itself"),
      h("nav#doors", DOORS.map(([to, picture, name]) => h(`button${this.fresh(to) ? ".new" : ""}`, { onclick: open(to), "aria-label": this.fresh(to) ? `${name}, something new` : null }, sign(picture), name))),
    );
    this.frame();
    const week = weeks(j.rows, Date.now(), 1)[0];
    this.chips.replaceChildren(
      j.visit && !j.visit.home ? h("button", { onclick: () => game.leaveVisit(), "aria-label": j.finished ? "Back home" : "Back to the journey" }, sign("back"), j.finished ? "Home" : "Journey") : null, h("span", { style: "flex:1" }),
      first ? null : h("button", { onclick: open("journal"), "aria-label": `${week.days} of ${j.weekly} rows this week` }, Array.from({ length: j.weekly }, (_, k) => pic(wishStar(k < week.days)))),
      first ? null : h("button", { onclick: open("boathouse"), "aria-label": `${j.crystals} crystals` }, crystals(j.crystals)),
    );
    for (const c of [...this.chips.childNodes]) if (c.nodeName === "#text") c.remove();
  }
  /** Moves the camera so that the boat is seen above the words, however many there are. */
  frame() { const free = this.root.offsetTop / innerHeight; if (!this.root.offsetHeight) return; const up = innerWidth < innerHeight ? Math.min(1, Math.max(0, (.58 - free) / .2)) : 0; const { stage } = this.game; stage.homeView = stage.home ? (up ? { yaw: .10, sway: .05, dist: 12.4, high: 2.9, pitch: -.265 } : { yaw: .16, sway: .05, dist: 11, high: 2.9 }) : up ? { dist: 8.6 + 1.7 * up, pitch: -.36 - .075 * up, moon: [1.55 + .2 * up, 2.95 - .75 * up] } : null; }
  fresh(door) { const j = this.game.journey; return door === "journal" ? Object.keys(j.medals).some(id => !j.seen[`medal:${id}`]) : door === "boathouse" ? j.rows.length > 0 && wares(j) : false; }
}
