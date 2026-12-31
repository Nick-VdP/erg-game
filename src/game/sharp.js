// How sharp to draw. Starts high, goes down only if the phone cannot keep up, and up again once it can.
const HEIGHTS = [540, 720, 900, 1080, 1260, 1440];
const LOOK = 90;                         // pictures that are judged together
const NEW = 4, AGAIN = 40, NEVER = 2560; // good looks in a row before a step up: to a height not tried yet, and to one that was too much. Each time it is again, four times as many

/** Whether the next picture is due, so many seconds after the last one. A screen of 120 a second gets every other one: smooth, and the phone stays cool for an hour. */
export const due = (since, full = false) => full || since >= .0095;

export class Sharpness {
  constructor() { this.i = 3; this.times = []; this.good = 0; this.slips = 0; this.wait = HEIGHTS.map(() => NEW); this.from = null; this.rest = 0; this.pause = AGAIN; this.fixed = false; }
  /** "auto", or a number from 0 to 5. */
  set(choice) { this.fixed = choice !== "auto"; if (this.fixed) this.i = Math.min(HEIGHTS.length - 1, Math.max(0, +choice || 0)); }
  /** One picture took ms milliseconds. */
  took(ms) {
    if (this.fixed || document.hidden) return;
    this.times.push(ms); if (this.times.length < LOOK) return;
    const t = this.times.sort((a, b) => a - b), mid = t[45], slow = t[80]; this.times = [];
    if (this.rest > 0) { this.rest--; return; }
    const late = mid > 18.5;
    if (!late && slow <= 26) { this.slips = 0; this.from = null; if (++this.good >= this.wait[this.i + 1]) { this.i++; this.good = 0; } return; }
    this.good = 0; if (!late && ++this.slips < 2) return;            // one stumble, as when a new place comes into view, says nothing
    this.slips = 0; this.from ??= { i: this.i, mid };
    if (this.i > 0) { this.wait[this.i] = Math.min(NEVER, Math.max(AGAIN, this.wait[this.i] * 4)); this.i--; }
    // as slow as ever at the lowest height: something else holds the phone back, such as saving its battery, and a blurred picture does not help
    else if (this.from.i > 0 && mid > this.from.mid * .9) { this.i = this.from.i; this.from = null; this.rest = this.pause; this.pause = Math.min(NEVER, this.pause * 4); }
  }
  /** Width and height to draw for a page of w by h. */
  fit(w, h) { const short = Math.min(w, h), k = Math.min(short * devicePixelRatio, HEIGHTS[this.i]) / short; return [Math.round(w * k), Math.round(h * k)]; }
}
