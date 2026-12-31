// The few things every screen is made of, and how one screen opens over another. The phone's own back gesture closes them.
import { icon, svg, gem, starline, wishStar } from "../draw.js";
import { page } from "../paper.js";
import { count } from "../records.js";

/** h("button.main#go", { onclick }, "Start"): an element with its content. Content may be text, elements, or lists of them; null is left out. */
export function h(what, props = {}, ...kids) {
  const tag = /^\w+/.exec(what)[0], id = /#([\w-]+)/.exec(what)?.[1], cls = [...what.matchAll(/\.([\w-]+)/g)].map(m => m[1]), e = document.createElement(tag);
  if (props instanceof Node || typeof props !== "object" || Array.isArray(props) || props === null) { kids.unshift(props); props = {}; }
  if (id) e.id = id; if (cls.length) e.className = cls.join(" ");
  if (tag === "button") e.type = "button";
  for (const [k, v] of Object.entries(props)) if (k.startsWith("on")) e[k] = v; else if (k === "style") e.style.cssText = v; else if (v === true) e.setAttribute(k, ""); else if (v !== false && v != null) e.setAttribute(k, v);
  e.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false));
  return e;
}
/** An element from a piece of SVG text. */
export const pic = text => { const t = document.createElement("template"); t.innerHTML = text; return t.content.firstChild; };
export const sign = name => pic(icon(name));
export const crystal = () => pic(svg(gem(50, 50, 34, 48), { cls: "gem", box: "14 0 72 100" }));
export const crystals = n => h("span.gems", crystal(), count(n));
export const bar = share => h("div.bar", h("i", { style: `width:${Math.round(100 * Math.min(1, Math.max(0, share)))}%` }));
/** The stars of a landmark, and those for the goals of a row. */
export const stars = n => h("span", { role: "img", "aria-label": `${n} of 3 stars` }, pic(starline(n)));
export const reached = (n, of = 3) => h("span.gems", { role: "img", "aria-label": `${n} of ${of} goals reached` }, Array.from({ length: of }, (_, k) => pic(wishStar(k < n))));
/** A row of choices of which one is taken. all: [[value, text], ...] */
export function pick(all, now, chosen, label) {
  const box = h("div.pick", { role: "group", "aria-label": label });
  box.append(...all.map(([v, text]) => h("button.paper", { "aria-pressed": String(v === now), onclick() { for (const b of box.children) b.setAttribute("aria-pressed", String(b === this)); chosen(v); } }, text)));
  return box;
}
/** The parts of a screen. all: [[id, text], ...] */
export const tabs = (all, now, go, label, cls = "") => h(`div.tabs${cls}`, { role: "tablist", "aria-label": label }, all.map(([id, text, name]) => h("button.paper", { role: "tab", "aria-selected": String(id === now), "aria-label": name ?? null, onclick: () => go(id) }, text)));
export function toggle(on, changed, label) { return h("button.switch", { role: "switch", "aria-checked": String(on), "aria-label": label, onclick() { on = !on; this.setAttribute("aria-checked", String(on)); changed(on); } }); }
export const day = at => new Date(at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", ...(Date.now() - at > 300 * 86400000 ? { year: "numeric" } : {}) });

/**
 * Screens that lie over the home screen. Each is a function (game, arg, screens) that gives { title, extra, body, shelf, main, cls, leave }.
 * open() puts one on top, back() takes it away again, home() takes all of them away.
 */
export class Screens {
  constructor(game, all) {
    this.game = game; this.all = all; this.stack = [];
    history.replaceState({ depth: 0 }, ""); this.own = 0;            // own: steps back that this file asked for itself
    addEventListener("keydown", e => { if (e.key === "Escape" && !game.rowing) this.back(); });
    addEventListener("popstate", e => {
      if (this.own) { this.own--; return; }
      if (game.rowing) { history.pushState({ depth: 1 }, ""); game.tools(); return; }      // back while rowing shows the buttons, and never throws a row away
      const depth = e.state?.depth ?? 0; while (this.stack.length > depth) this.#drop();
    });
  }
  get top() { return this.stack.at(-1); }
  /** Is there a screen that hides the world, all but the edge of it, and has everything come to rest? Then the picture may stand still. */
  get covers() { const s = this.top; return !!s && !s.cls?.includes("clear") && performance.now() - s.since > 1600; }
  /** Does the world only look out beside the page? */
  get beside() { return !!this.top && !this.top.cls?.includes("clear"); }
  /** instead: takes the place of the row that has just ended, so that back leads home. */
  open(name, arg, instead = false) {
    this.game.teller?.stop(); const made = this.#make(name, arg); this.stack.push(made); history[instead ? "replaceState" : "pushState"]({ depth: this.stack.length }, "");
    document.body.append(made.element); document.body.classList.add("busy"); this.game.home?.frame(); made.shown?.(made.element); made.element.querySelector("h2")?.focus({ preventScroll: true });
  }
  #go(n) { if (n) { this.own++; history.go(n); } }
  /** A row begins: all screens close, and one step of history stands for the row. */
  begin() { const n = this.stack.length; while (this.stack.length) this.#drop(true); if (n) { this.#go(1 - n); if (n === 1) history.replaceState({ depth: 1 }, ""); } else history.pushState({ depth: 1 }, ""); }
  leaveRow() { this.#go(-1); }
  /** Draws the top screen again, for instance after something was bought, and leaves it scrolled where it was. */
  again(arg) {
    const old = this.top; if (!old) return;
    const moved = ".body, .goods", at = [...old.element.querySelectorAll(moved)].map(e => [e.scrollTop, e.scrollLeft]), made = this.#make(old.name, arg ?? old.arg);
    made.since = old.since; made.element.style.animation = "none"; old.element.replaceWith(made.element); this.stack[this.stack.length - 1] = made;
    [...made.element.querySelectorAll(moved)].forEach((e, i) => { if (at[i]) { e.scrollTop = at[i][0]; e.scrollLeft = at[i][1]; } }); made.shown?.(made.element, true); this.game.teller?.follow();
  }
  back() { if (this.stack.length) history.back(); }
  home() { const n = this.stack.length; while (this.stack.length) this.#drop(true); this.#go(-n); this.game.home?.show(); }
  #drop(many) { this.game.teller?.stop(); const s = this.stack.pop(); s.leave?.(); s.element.remove(); if (!this.stack.length) { document.body.classList.remove("busy"); this.game.home?.show(); } else if (!many) this.again(); }
  #make(name, arg) {
    const s = this.all[name](this.game, arg, this), back = s.noBack ? null : h("button.paper.back", { onclick: () => this.back() }, sign("back"), "Back");
    const element = h(`section.sheet${s.cls ? "." + s.cls.replaceAll(" ", ".") : ""}`, { role: "dialog", "aria-label": s.title }, h("header", h("h2.paper", { tabindex: "-1" }, s.title), s.extra), page(name.length * 7 + 3), h("div.body", s.body), s.shelf, h("footer", back, s.main));
    return { ...s, name, arg, element, since: performance.now() };
  }
}
