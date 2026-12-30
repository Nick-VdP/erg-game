// Tells the story of the world you are in: lines at fixed places, and the moments when the world asks for something.
// Position decides everything, so whatever has been passed has been told, and nothing is told twice.
import { UNITS_PER_METRE } from "./course.js";

const ENDING = 330;                  // a challenge this close to the end of a world, in world units, carries the story on

export class Story extends EventTarget {
  constructor(w, metres) { super(); this.w = w; this.m = metres; this.done = false; }
  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  /** The boat is now at metres. busy: a challenge is running, so no new one starts. Or a function that says so for each challenge, and whether it is the one that ends the world. */
  at(metres, busy) {
    const { w } = this, from = this.m, U = UNITS_PER_METRE;
    if (metres <= from) return;
    this.m = metres;
    for (const b of w.beats) if (b.at > from && b.at <= metres) this.#emit("beat", b);
    const no = typeof busy === "function" ? busy : () => busy;
    for (const c of w.challenges(from * U, metres * U)) if (c.s >= from * U && c.s < metres * U && !no(c, c.s > w.length - ENDING)) { this.#emit("ask", c); break; }
    if (!this.done && metres >= w.metres) { this.done = true; this.#emit("end", w.after); }
  }
  /** What the menu says before a row. */
  static before(w, metres) { let text = ""; for (const [at, line] of w.before) if (metres >= at) text = line; return text; }
}
