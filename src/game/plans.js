// What a row is for tonight: nothing in particular, a time, a distance, or a training plan with a warm-up and a
// cool-down. Counts only while there is rowing, so a pause costs nothing. No page and no sound: it says what
// happens, and others show it.
//
// Who goes first, when the world and the plan both want something:
//   1. The end of a world. The story does not wait: it always starts, and the plan stands still in its part.
//   2. The plan. A challenge that asks for the opposite of what the plan asks now is left out (allows()).
//   3. Any other challenge of the world. While one runs the plan changes nothing and calls nothing.
//   4. The plan's own small tasks, only where the world has nothing coming up. In a row without a training plan there
//      are some too (SPARE), after a long time in which nothing was asked. None of them wants strong pulls.
const MIN = 60;
export const PLANS = [
  { kind: "free", name: "Free row", says: "As far as you like, as easy as you like.", sizes: [] },
  { kind: "time", name: "Time", says: "A set number of minutes. Pauses don't count.", sizes: [10, 20, 30, 45], unit: "min" },
  { kind: "distance", name: "Distance", says: "A set distance, however long it takes.", sizes: [2, 5, 10], unit: "km" },
  { kind: "easy", name: "Easy", says: "Light pulls and long glides. You could hold a conversation.", sizes: [15, 25, 40], unit: "min" },
  { kind: "steady", name: "Steady", says: "One even pull after another, a little warmer than easy.", sizes: [15, 25, 40], unit: "min" },
  { kind: "waves", name: "Waves", says: "One minute strong, one minute easy.", sizes: [4, 6, 8], unit: "waves" },
];
export const HARD = 1.08;            // how much above the player's own usual pull a strong minute asks for. Strong, never all-out
export const EASED = .85;            // how far below it a cool-down stroke has to be to earn
const CLEAR = 20;                    // seconds before the end of a strong minute in which nothing else may start
const PAY = { wave: 40, eased: 4, easedMost: 120, minute: 5 };

/** A choice as it was kept, made whole again. */
export function chosen({ kind, size } = {}) { const p = PLANS.find(q => q.kind === kind) ?? PLANS[0]; return { ...p, size: Math.min(Math.max(0, p.sizes.length - 1), Math.max(0, Math.round(size) || 0)), value: p.sizes[Math.min(p.sizes.length - 1, Math.max(0, Math.round(size) || 0))] }; }
export const title = p => (!p.value ? p.name : p.kind === "time" ? `${p.value} minutes` : p.kind === "distance" ? `${p.value} km` : p.kind === "waves" ? `${p.value} waves` : `${p.name}, ${p.value} min`);

/** Can a plan of this kind take in a challenge of this type at all? For the wishes, which must be possible. */
export const suits = (kind, type) => kind !== "waves" && !(["easy", "steady"].includes(kind) && type === "strong");

/** The parts of a plan in order: { part, seconds } or { part, metres }. */
export function parts({ kind, value }) {
  if (kind === "time") return [{ part: "goal", seconds: value * MIN }];
  if (kind === "distance") return [{ part: "goal", metres: value * 1000 }];
  if (kind === "easy") return [{ part: "warm", seconds: 2 * MIN }, { part: "easy", seconds: (value - 4) * MIN }, { part: "cool", seconds: 2 * MIN }];
  if (kind === "steady") return [{ part: "warm", seconds: 3 * MIN }, { part: "steady", seconds: (value - 6) * MIN }, { part: "cool", seconds: 3 * MIN }];
  if (kind === "waves") return [{ part: "warm", seconds: 4 * MIN }, ...Array.from({ length: value }, (_, i) => [{ part: "hard", seconds: MIN, wave: i + 1 }, ...(i < value - 1 ? [{ part: "recover", seconds: MIN, wave: i + 1 }] : [])]).flat(), { part: "cool", seconds: 3 * MIN }];
  return [];
}
/** How long the whole plan takes: { seconds } or { metres }, or null for a free row. */
export function expected(p) { const all = parts(p); return !all.length ? null : all[0].metres ? { metres: all[0].metres } : { seconds: all.reduce((a, q) => a + q.seconds, 0) }; }

const WORDS = { warm: "Easy start", easy: "Long and slow", steady: "Steady", hard: "Strong", recover: "Easy", cool: "Ease off" };
const CALLS = { warm: "Easy to begin", easy: "Long, slow strokes", steady: "Steady now", hard: "Strong, one minute", recover: "Easy now", cool: "Ease off, it pays" };
const TASKS = { easy: { every: 240, type: "soft", n: 6, call: "6 long glides", done: "Lovely" }, steady: { every: 300, type: "hold", n: 8, call: "8 equal pulls", done: "Like a clock" } };
export const SPARE = { after: 120, tasks: [TASKS.easy, { type: "hold", n: 6, call: "6 equal pulls", done: "Like a clock" }, { type: "even", n: 8, call: "8 even strokes", done: "In time" }] };      // after so many seconds without a challenge

/**
 * Events, data in detail:
 *   part   a new part begins { part, call }        soon   a strong minute comes in ten seconds
 *   wave   a strong minute is over { wave, of, caught, pay }     eased  a cool-down stroke earned something { pay }
 *   ask    a small task of the plan's own, a challenge for Play.ask()       goal   the whole of it is done { call, pay }
 */
export class Plan extends EventTarget {
  constructor(choice) { super(); this.choice = chosen(choice); this.parts = parts(this.choice); this.i = 0; this.t = 0; this.from = 0; this.done = !this.parts.length; this.began = false; this.strong = this.pulls = 0; this.watts = []; this.eased = 0; this.task = 0; this.caught = 0; }
  #emit(type, detail = {}) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  get now() { return this.done ? null : this.parts[this.i]; }
  get part() { return this.now?.part ?? "free"; }
  /** Is this a part in which the player should not be asked to pull harder? So is whatever is rowed on after a cool-down. */
  get gentle() { return (this.done && this.parts.length > 1) || ["warm", "easy", "steady", "recover", "cool"].includes(this.part); }
  get left() { const p = this.now; return !p ? 0 : p.metres ? Math.max(0, p.metres - this.metres) : Math.max(0, p.seconds - this.t); }

  /** May the world start this challenge now? ending: it is the one that carries the story into the next world. */
  allows(c, ending = false) {
    if (ending || this.part === "goal" || (this.done && !this.gentle)) return true;
    if (this.told) return false;                     // the strong minute has been announced
    if (this.part === "hard") return !["soft", "rest"].includes(c.type) && this.left > CLEAR;       // even or equal pulls can be strong ones too
    return !(this.gentle && c.type === "strong");
  }

  /** A slice of time. metres: rowed since Start. busy: a challenge is running. clear: the world has none coming up soon. */
  tick(dt, { metres, rowing, busy, clear }) {
    this.metres = metres;
    if (this.done || !rowing) return;
    if (!this.began) { this.began = true; if (this.part !== "goal") this.#emit("part", { part: this.part, call: CALLS[this.part] }); }
    this.t += dt; this.task += dt;
    const p = this.now, next = this.parts[this.i + 1];
    if (next?.part === "hard" && !this.told && this.left <= 10 && !busy) { this.told = true; this.#emit("soon", { call: "Strong in ten" }); }
    const task = TASKS[p.part];
    if (task && this.task >= task.every && !busy && clear && this.left > 60) { this.task = 0; this.#emit("ask", { kind: "plan", ...task }); }
    if (this.left > 0 || busy) return;          // a running challenge is finished first
    if (p.part === "hard") { const caught = this.pulls > 0 && this.strong / this.pulls >= .6; if (caught) this.caught++; this.#emit("wave", { wave: p.wave, of: this.choice.value, caught, pay: caught ? PAY.wave : 0 }); }
    this.i++; this.t = 0; this.task = 0; this.told = false; this.strong = this.pulls = 0;
    if (this.i < this.parts.length) return this.#emit("part", { part: this.part, call: CALLS[this.part] });
    this.done = true;
    const c = this.choice; this.#emit("goal", { call: c.kind === "time" ? `${c.value} minutes!` : c.kind === "distance" ? `${c.value} km!` : "All of it done!", pay: Math.round(this.parts.reduce((a, q) => a + (q.metres ? q.metres / 250 * MIN : q.seconds), 0) / MIN * PAY.minute) });
  }
  /** A finished pull: watts, and the player's own usual pull. */
  stroke(watts, usual) {
    if (this.done || !watts) return;
    if (this.part === "hard") { this.pulls++; if (watts >= usual * HARD) this.strong++; }
    if (this.part !== "cool") { this.watts.push(watts); return; }
    const main = this.watts.slice(3), mean = main.reduce((a, b) => a + b, 0) / (main.length || 1);
    if (main.length && watts <= mean * EASED && this.eased < PAY.easedMost) { this.eased += PAY.eased; this.#emit("eased", { pay: PAY.eased }); }
  }
  /** What the display shows, or null: { word, left, unit, share, waves, wave }. */
  view() {
    const p = this.now;
    if (!p) return null;
    return { word: WORDS[p.part] ?? "", part: p.part, left: this.left, unit: p.metres ? "m" : "s", share: p.metres ? Math.min(1, (this.metres ?? 0) / p.metres) : Math.min(1, this.t / p.seconds), waves: this.choice.kind === "waves" ? this.choice.value : 0, wave: this.parts.slice(0, this.i).filter(q => q.part === "hard").length };
  }
}
