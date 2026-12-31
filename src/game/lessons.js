// What a new player is shown: each thing once or twice, at the moment it first matters, in a few words or, better, by a
// movement. Nothing stops for it, nobody has to read it to go on, and after the first rows it is never seen again.
// No page and no sound: it only says what to show (hud.js and words.js do), so it can be tested alone.

const CLEAN = 5, STROKES = 24, ROWS = 3;     // clean strokes that show it was understood; strokes after which it is left alone in this row; rows in which it is tried
const LATER = 1.06, OVER = 1.22;             // the mark lies a little later than the rule asks for, and the line goes on a little beyond it
const REST = 7;                              // seconds between two things that are explained
const NAME = id => `learnt:${id}`;
/** What the row asks for: always the same few words beside the same sign. how: said below them the first two times. */
export const ASKS = {
  strong: { text: "Pull hard", how: "a little harder than before" }, soft: { text: "Slowly forward", how: "take your time before the next pull" }, even: { text: "Same rhythm", how: "every stroke takes the same time" },
  hold: { text: "Same strength", how: "pull as hard as the last time" }, rest: { text: "Stop and rest", how: "" }, clean: { text: "3 clean strokes", how: "" },
};

export class Lessons {
  /** seen(): the object in which is kept what was shown (journey.seen). */
  constructor(seen) { const own = {}; this.seen = seen ?? (() => own); this.got = 0; this.strokes = 0; this.hint = ""; this.rest = 0; this.tip = null; this.beat = this.fresh("clean") && this.fresh("tried", ROWS); }
  times(id) { return this.seen()[NAME(id)] ?? 0; }
  /** Has it been shown fewer than n times? */
  fresh(id, n = 1) { return this.times(id) < n; }
  did(id) { this.seen()[NAME(id)] = this.times(id) + 1; this.rest = REST; }
  /** Is there room for something new now? One thing at a time. */
  get free() { return !this.beat && this.rest <= 0; }

  /** A stroke has been judged (Play's "graded"). Says "done" when the first lesson, what a clean stroke is, has come to its end. */
  graded({ clean, patient }) {
    if (!this.beat) return null;
    this.strokes++; if (clean) this.got++; this.hint = clean ? "" : patient ? "Same strength" : "Slower forward";
    if (this.got >= CLEAN) { this.beat = false; this.did("clean"); return "done"; }
    if (this.strokes >= STROKES) { this.beat = false; this.did("tried"); return "left"; }
    return null;
  }
  /**
   * One stroke as a line that fills while it happens: the pull, then the way forward, up to a mark from which on the next
   * pull is a good one. o: { pulling, since: seconds since that began, drive: how long a pull takes, long: how many times as
   * long the way forward has to be if long glides are wanted now, else 0 }. Null when there is nothing to learn from it.
   */
  line({ pulling, since, drive, long }) {
    if (!this.beat && !(long && this.fresh("glide", 3))) return null;
    const reach = (this.beat ? 1.5 : long) * LATER, pull = 1 / (1 + reach * OVER), mark = pull * (1 + reach), share = pulling ? pull * Math.min(1, since / drive) : Math.min(1, pull * (1 + since / drive)), now = !pulling && share >= mark;
    return { word: pulling || now ? "Pull" : "Slowly forward", part: pulling ? "pull" : now ? "now" : "slide", share, pull, mark, ...(this.beat ? { n: CLEAN, got: this.got, text: this.hint || "Learn one clean stroke", hint: !!this.hint } : { n: 0 }) };
  }
  /** A few words beside something on the display, which glows meanwhile. */
  point(at, text, seconds = 6) { this.tip = { at, text, left: seconds }; this.rest = REST; }
  tick(dt) { this.rest -= dt; if (this.tip && (this.tip.left -= dt) <= 0) this.tip = null; }
}
