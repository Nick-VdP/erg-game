// Where in a world something happens: a passage of the tale, a moment for the actors, or something the world asks for.
// Position decides everything, so whatever has been passed has been told, and nothing is told twice.
import { UNITS_PER_METRE } from "./course.js";

const AGAIN = 20;                    // rowed metres: a passage that had only just begun when the last row ended is told from the beginning. The same as in around(), tale/index.js
const ENDING = 330;                  // a challenge this close to the end of a world, in world units, carries the story on

export class Story extends EventTarget {
  constructor(w, metres, passages = []) { super(); this.passages = passages; this.w = w; this.m = metres; this.heard = metres - AGAIN; this.done = false; }
  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  /** The boat is now at metres. busy: a challenge is running, so no new one starts. Or a function that says so for each challenge, and whether it is the one that ends the world. */
  at(metres, busy) {
    const { w } = this, from = this.m, U = UNITS_PER_METRE;
    if (metres <= from) return;
    this.m = metres;
    for (const p of this.passages) if (p.at > this.heard && p.at <= metres) this.#emit("passage", p);
    this.heard = metres;
    for (const b of w.beats) if (b.at > from && b.at <= metres) this.#emit("beat", b);
    const no = typeof busy === "function" ? busy : () => busy;
    for (const c of w.challenges(from * U, metres * U)) if (c.s >= from * U && c.s < metres * U && !no(c, c.s > w.length - ENDING)) { this.#emit("ask", c); break; }
    if (!this.done && metres >= w.metres) { this.done = true; this.#emit("end", w.after); }
  }
  /** The next passages from here on, nearest first, so that they are ready in time. */
  soon(n = 2) { return this.passages.filter(p => p.at > this.heard).slice(0, n); }
}
