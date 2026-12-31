// The story in the menus: the words that were told last, and the storyteller, who tells anything of it once more when he is asked.
import { CHAPTERS, NUMBER, around, atHome, evenings, lastPage, lately, plain, recall } from "../tale/index.js";
import { whereabouts } from "../journey.js";
import { WORLDS } from "../worlds/index.js";
import { pieces } from "../voice.js";
import { met } from "../draw.js";
import { h, sign } from "./ui.js";

/** A passage as it is printed: a paragraph for each part, in the same pieces in which it is said. */
export const said = p => p.text.split("|").map(t => h("p", pieces(t.trim()).flatMap((s, i) => [i ? " " : null, h("span", { "data-said": p.id }, s)])));

/** Tells passages while nobody rows, one after the other, and shows on the page what is being said. */
export class Teller {
  constructor({ voice, sound, journey }) { Object.assign(this, { voice, sound, journey, of: null, list: [], text: null }); voice.ended = () => this.#next(); }
  /** Has it been spoken, and is the storyteller switched on? */
  can(p) { return this.sound.speaks && !!this.voice.lines[p.id]; }
  /** Starts with these passages, or stops if it is they that are being told. name: the button that asked for them. */
  press(name, passages) { const same = this.of === name; this.stop(); if (same) return; this.sound.start(); this.of = name; this.list = passages.slice(1); this.voice.tell(passages[0], true); this.follow(); }
  stop() { if (!this.of) return; this.of = null; this.list = []; this.voice.hush(); this.show(null); }
  #next() { if (!this.of) return; const p = this.list.shift(); if (p) this.voice.tell(p); else { this.of = null; this.follow(); } }
  /** The piece that is being said now, or null. */
  show(text) { this.text = text; this.follow(true); }
  /** Marks it wherever it stands, and turns the button that began it into one that stops it. moves: the page goes along, if the reader has not gone elsewhere. */
  follow(moves = false) {
    const id = this.voice.now?.passage.id; let now = null;
    for (const e of document.querySelectorAll("[data-said]")) { const on = !!this.text && e.dataset.said === id && e.textContent === this.text; e.classList.toggle("now", on); if (on) now = e; }
    for (const b of document.querySelectorAll("[data-hear]")) { const on = b.dataset.hear === this.of; if (on === (b.ariaPressed === "true")) continue; b.ariaPressed = String(on); b.replaceChildren(sign(on ? "stop" : "say"), h("span", on ? "Stop" : b.dataset.label)); }
    const box = moves && now?.closest(".body"); if (!box) return; const a = now.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (a.bottom > b.bottom - b.height * .12 && a.top < b.bottom + b.height * .5) box.scrollBy({ top: a.top - b.top - b.height * .3, behavior: this.journey.settings.still ? "auto" : "smooth" });
  }
}
/** A button that has these passages told, or nothing where nothing can be heard. */
export function hear(game, name, passages, label = "Hear it again") {
  const all = passages.filter(p => p && game.teller?.can(p)); if (!all.length) return null;
  return h("button.quiet.hear", { "data-hear": name, "data-label": label, "aria-pressed": "false", onclick: () => game.teller.press(name, all) }, sign("say"), h("span", label));
}

const rounded = m => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} metres`);
/** Is this the part of the way of which nobody tells anything? */
const silent = (k, metres) => !!CHAPTERS[k].silent && metres < CHAPTERS[k].silent[1];
/** The last passage told on the way to a place. Whoever has not met her yet hears it all again. */
const lastOf = (k, metres) => (k || met(metres) ? around(k, metres).last : null);
/** What the page says below the last words: how far it is until the story goes on. */
export function goesOn(k, metres) { const { next, to } = around(k, metres); return silent(k, metres) ? "Nobody tells this part." : !lastOf(k, metres) && k === 0 ? "It begins with your first pull." : next ? `The story goes on in ${rounded(to)}.` : ""; }
/** The end of a passage, as it stands on the page, and the button beside it. The same words are heard, or all of the passage where they were not recorded by themselves. */
function ending(game, p) { const r = recall(p), id = game.teller?.can(r) ? r.id : p.id; return [h("div.told", said({ id, text: r.text })), hear(game, "page", [id === r.id ? r : p])]; }
/** The open page: the chapter, the last words that were told on the way to this place, and when it goes on. note: what stands there instead of that. */
function tale(game, k, metres, { title, note }) {
  const last = lastOf(k, metres), told = last && !silent(k, metres) ? ending(game, last) : !k ? h("p.told", `${plain(CHAPTERS[0].passages[0]).split(". ")[0]}.`) : null;
  return h("section.tale", h("p.chapter", `Chapter ${NUMBER[k]}`), h(title, WORLDS[k].name), told, h("p.more", note ?? goesOn(k, metres)));
}
/** The last page has no story on it, only your own numbers. */
export const last = ({ journey: j }, title = "h3") => h("section.tale", h("p.chapter", "The last page"), h(title, WORLDS.at(-1).name), h("p.told", lastPage(j.rows) ?? ""));
/** The page that is open now: where the story stopped, or what was told on the last evening after it. */
export function openPage(game, title = "h3") {
  const { journey: j } = game, at = whereabouts(j), told = lately(evenings(j.rows));
  if (at.home) return h("section.tale", h(title, WORLDS[0].name), told ? ending(game, told) : h("p.told", atHome(at.visit ? 0 : -1)));
  return at.ending ? last(game, title) : tale(game, at.world, at.metres, { title, note: j.finished || at.visit ? "You are visiting. The story waits where you left it." : undefined });
}
