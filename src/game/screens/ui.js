// The few things every screen is made of, and how one screen opens over another. The phone's own back gesture closes them.
import { mulberry } from "../maths.js";
import { icon, lighter, svg, gem, wishStar } from "../draw.js";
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
export const wishes = list => list.map(w => pic(wishStar(w.done)));
export const bar = share => h("div.bar", h("i", { style: `width:${Math.round(100 * Math.min(1, Math.max(0, share)))}%` }));
/** A row of choices of which one is taken. all: [[value, text], ...] */
export function pick(all, now, chosen, label) {
  const box = h("div.pick", { role: "group", "aria-label": label });
  box.append(...all.map(([v, text]) => h("button", { "aria-pressed": String(v === now), onclick() { for (const b of box.children) b.setAttribute("aria-pressed", String(b === this)); chosen(v); } }, text)));
  return box;
}
export function toggle(on, changed, label) { return h("button.switch", { role: "switch", "aria-checked": String(on), "aria-label": label, onclick() { on = !on; this.setAttribute("aria-checked", String(on)); changed(on); } }); }
export const day = at => new Date(at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", ...(Date.now() - at > 300 * 86400000 ? { year: "numeric" } : {}) });

/** The wall behind the screens: the same cut facets, very quiet. */
export function wall(w = 430, h = 930) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), r = mulberry(23), n = 6, m = 12; c.width = w; c.height = h;
  const at = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => [(i + (i % n ? (r() - .5) * .8 : 0)) * w / n, (j + (j % m ? (r() - .5) * .8 : 0)) * h / m]));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) for (const t of r() < .5 ? [[0, 0, 1, 0, 1, 1], [0, 0, 1, 1, 0, 1]] : [[0, 0, 1, 0, 0, 1], [1, 0, 1, 1, 0, 1]]) {
    g.fillStyle = g.strokeStyle = lighter("#0e3240", (r() - .42) * .075 - j / m * .16); g.beginPath();
    for (let k = 0; k < 6; k += 2) { const p = at[j + t[k + 1]][i + t[k]]; g[k ? "lineTo" : "moveTo"](...p); } g.closePath(); g.fill(); g.stroke();
  }
  return `url(${c.toDataURL("image/png")})`;
}

/**
 * Screens that lie over the home screen. Each is a function (game, arg, screens) that gives { title, extra, body, main, cls, leave }.
 * open() puts one on top, back() takes it away again, home() takes all of them away.
 */
export class Screens {
  constructor(game, all) {
    this.game = game; this.all = all; this.stack = [];
    document.documentElement.style.setProperty("--wall", wall());
    history.replaceState({ depth: 0 }, ""); this.own = 0;            // own: steps back that this file asked for itself
    addEventListener("popstate", e => {
      if (this.own) { this.own--; return; }
      if (game.rowing) { history.pushState({ depth: 1 }, ""); game.tools(); return; }      // back while rowing shows the buttons, and never throws a row away
      const depth = e.state?.depth ?? 0; while (this.stack.length > depth) this.#drop();
    });
  }
  get top() { return this.stack.at(-1); }
  /** Is there a screen that hides the world completely, and has it finished sliding in? */
  get covers() { const s = this.top; return !!s && !s.cls?.includes("clear") && performance.now() - s.since > 400; }
  /** instead: takes the place of the row that has just ended, so that back leads home. */
  open(name, arg, instead = false) {
    const made = this.#make(name, arg); this.stack.push(made); history[instead ? "replaceState" : "pushState"]({ depth: this.stack.length }, "");
    document.body.append(made.element); document.body.classList.add("busy"); made.shown?.(made.element); made.element.querySelector("h2")?.focus({ preventScroll: true });
  }
  #go(n) { if (n) { this.own++; history.go(n); } }
  /** A row begins: all screens close, and one step of history stands for the row. */
  begin() { const n = this.stack.length; while (this.stack.length) this.#drop(true); if (n) { this.#go(1 - n); if (n === 1) history.replaceState({ depth: 1 }, ""); } else history.pushState({ depth: 1 }, ""); }
  leaveRow() { this.#go(-1); }
  /** Draws the top screen again, for instance after something was bought, and leaves it scrolled where it was. */
  again(arg) {
    const old = this.top; if (!old) return;
    const at = [...old.element.querySelectorAll(".body, .goods, .kinds")].map(e => [e.scrollTop, e.scrollLeft]), made = this.#make(old.name, arg ?? old.arg);
    made.element.style.animation = "none"; old.element.replaceWith(made.element); this.stack[this.stack.length - 1] = made;
    [...made.element.querySelectorAll(".body, .goods, .kinds")].forEach((e, i) => { if (at[i]) { e.scrollTop = at[i][0]; e.scrollLeft = at[i][1]; } }); made.shown?.(made.element, true);
  }
  back() { if (this.stack.length) history.back(); }
  home() { const n = this.stack.length; while (this.stack.length) this.#drop(true); this.#go(-n); this.game.home?.show(); }
  #drop(many) { const s = this.stack.pop(); s.leave?.(); s.element.remove(); if (!this.stack.length) { document.body.classList.remove("busy"); this.game.home?.show(); } else if (!many) this.again(); }
  #make(name, arg) {
    const s = this.all[name](this.game, arg, this), back = h("button.back", { "aria-label": s.main ? "Back" : null, onclick: () => (s.close ? s.close() : this.back()) }, sign("back"), s.main ? null : "Back");
    const element = h(`section.sheet${s.cls ? "." + s.cls.replaceAll(" ", ".") : ""}`, { role: "dialog", "aria-label": s.title }, h("header", h("h2", { tabindex: "-1" }, s.title), s.extra), h("div.body", s.body), s.shelf, h("footer", s.noBack ? null : back, s.main));
    if (!s.cls?.includes("clear")) element.style.backgroundImage = "var(--wall)";
    return { ...s, name, arg, element, since: performance.now() };
  }
}
