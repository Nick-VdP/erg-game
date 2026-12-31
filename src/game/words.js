// The words over the world while rowing. Kinds that never look alike, and never come at the same time:
//   the story      a strip of torn paper at the bottom, in the letters of a book, a sentence at a time while it is told (tell)
//   a card         what to do before a row, or when something is wrong; and, smaller, good news (call)
//   a stamp        something was reached (call, "wish")
//   a name         of a chapter or a landmark: it stands in the world itself (call, "chapter" and "place"; see sky.js)
// What a task asks for is on the display: see hud.js
import { PICTURES, svg as picture, wishStar } from "./draw.js";
import { el, piece, svg } from "./hud.js";

const $ = id => document.getElementById(id);
const LOOSE = / (a|an|the|of|in|on|at|to|for|and|but|or|with|from|her|your|my|his|their|our|very|not|no|so)$/i;      // words that belong to the next one
/** A text in two lines of about the same length: at a comma if there is one near the middle, and never with a word left over. */
export function two(text) { const words = text.split(" "); let best = null; for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(" "), b = words.slice(i).join(" "), cost = Math.max(a.length, b.length) + (/[,.;:?!”]$/.test(a) ? -4 : 0) + (LOOSE.test(a) ? 5 : 0) + (b.length < 9 ? 6 : 0); if (!best || cost < best.cost) best = { cost, all: [a, b] }; } return best?.all ?? [text]; }

export class Words {
  /** sky: where names stand (SkyWords). */
  constructor(sky = null) { this.sky = sky; this.until = 0; this.weight = 0; this.lines = true; this.all = null; globalThis.document?.fonts?.load("700 20px Averia"); }
  /**
   * kind: "ready" says what to do before a row, "" that something is wrong, "note" is good news, "note wish" and "note goal" that something was reached, "place" the name of a landmark, "chapter" that of a world. sub: a smaller line, below, or above the name of a chapter.
   * weight: 0 is only nice to know, 1 is a moment, 2 asks for something. A light one never takes the place of a heavy one that has just come.
   */
  call(text, kind = "", seconds = 2.6, weight = 1, sub = "") {
    const t = performance.now() / 1000; if (!text || (weight < this.weight && t < this.until)) return false;
    const c = $("call"), name = /chapter|place/.test(kind), stamp = /wish|goal/.test(kind); this.kind = kind; c.className = name ? "name" : stamp ? "stamp" : kind;
    if (name) { c.textContent = sub ? `${sub}: ${text}` : text; this.sky?.write(text, { over: sub, seconds: seconds - 1, mark: sub ? 0 : undefined }); } else if (stamp) c.replaceChildren(this.#stamp(text, kind)); else { const p = piece("card", 8, {}, el("b", text)); if (sub) p.append(el("small", sub)); c.replaceChildren(p); }
    void c.offsetWidth; c.classList.add("on"); this.weight = weight; this.until = t + Math.min(seconds, 2.2); clearTimeout(this.timer); this.timer = setTimeout(() => { c.classList.remove("on"); this.weight = 0; }, seconds * 1000);
    return true;
  }
  #stamp(text, kind) {
    const art = el("div.art"); art.innerHTML = /wish/.test(kind) ? wishStar(true) : picture(PICTURES.sun()); const post = svg("svg", { viewBox: "0 0 120 60", class: "post", "aria-hidden": "true" }); for (let i = 0; i < 4; i++) svg("path", { d: `M0 ${10 + i * 12}q10 -9 20 0t20 0t20 0t20 0t20 0t20 0` }, post);
    return el("div.postage", el("div.face", art, el("b", text)), post);
  }
  /** Is a call on the screen now? */
  get shown() { return $("call").classList.contains("on"); }
  /** Is a name on the screen, of a chapter or a landmark? The story waits for that. */
  get named() { return !!this.sky?.busy || (this.shown && /chapter|place/.test(this.kind)); }
  /** Is something being said that a call of the same weight would cut off? */
  get busy() { return performance.now() / 1000 < this.until; }
  clear() { $("call").classList.remove("on"); this.weight = 0; this.sky?.clear(); }
  /** The piece of the story that is being told now, or null when it is over. all: every piece of the passage [{ text }]: the strip is cut once, for the longest of them, and lies still while they come and go. */
  tell(text, all = null) {
    const c = $("line"), on = !!text && this.lines, was = c.classList.contains("on"); c.classList.toggle("on", on); if (!on) return; if (!was) this.strip?.replaceChildren();      // the last sentence goes away with its strip, which is empty only when it is needed again
    if (!this.strip) { this.strip = piece("strip", 5, { torn: 7 }); c.replaceChildren(this.strip); }
    if (all !== this.all || !all) { this.all = all; this.wide = Math.max(...(all ?? [{ text }]).flatMap(p => (p.text.length < 24 ? [p.text] : two(p.text)).map(l => this.#wide(l)))); this.strip.style.setProperty("--wide", this.wide.toFixed(2)); }
    const p = el("p", this.#wide(text) <= this.wide ? text : two(text).join("\n")), old = [...this.strip.children]; for (const o of old) { o.classList.add("gone"); setTimeout(() => o.remove(), 500); } this.strip.append(p);
  }
  /** How wide a line is, counted in the size of its letters. */
  #wide(line) { const g = this.pen ??= document.createElement("canvas").getContext("2d"); g.font = "700 100px Averia, Georgia, serif"; return g.measureText(line).width / 100; }
}
