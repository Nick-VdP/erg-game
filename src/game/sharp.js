// How sharp to draw. Starts high, goes down only if the phone cannot keep up, and up again if it easily can.
const HEIGHTS = [540, 720, 900, 1080, 1260, 1440];

export class Sharpness {
  constructor() { this.i = 3; this.times = []; this.worst = 6; this.settled = 0; this.fixed = false; }
  /** "auto", or a number from 0 to 5. */
  set(choice) { this.fixed = choice !== "auto"; if (this.fixed) this.i = Math.min(HEIGHTS.length - 1, Math.max(0, +choice || 0)); }
  /** One picture took ms milliseconds. */
  took(ms) {
    if (this.fixed || document.hidden) return;
    this.times.push(ms); if (this.times.length < 90) return;
    const t = this.times.sort((a, b) => a - b), mid = t[45], slow = t[80]; this.times = [];
    if (mid > 18.5 || slow > 26) { if (this.i > 0) { this.worst = this.i; this.i--; this.settled = 0; } } else if (++this.settled > 3 && this.i + 1 < Math.min(this.worst, HEIGHTS.length)) { this.i++; this.settled = 0; }
  }
  /** Width and height to draw for a page of w by h. */
  fit(w, h) { const short = Math.min(w, h), k = Math.min(short * devicePixelRatio, HEIGHTS[this.i]) / short; return [Math.round(w * k), Math.round(h * k)]; }
}
