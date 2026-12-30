// The rules. Listens to strokes and says what they earn. Knows nothing about pictures or sound, so it can be tested alone.
//
// A clean stroke has a pull about as strong as your last ones, after a recovery at least one and a half times
// as long as the pull. Clean, not hard: going easy scores as well as going flat out. How strong "about as strong" is
// follows the player: forgiving for uneven pulls, and closer the more even they become.
//
// Challenges are the moments a world asks for something: { type, n, ... }. Each type rewards another skill:
//   strong  pulls clearly stronger than usual          even  strokes at an even rhythm
//   soft    a recovery at least twice the pull         hold  pulls of nearly the same strength
//   rest    seconds without pulling
// Nothing is ever lost by missing one.
import { clamp } from "./maths.js";
import { HARD } from "./plans.js";

export const FULL = 9;                 // clean strokes that fill the boost
export const BOOST_SECONDS = 30, POWER_SECONDS = 40, BIG = 1.15, BIG_PULLS = 3;
export const POWERS = [{ id: "tailwind", name: "Tailwind", says: "Double score" }, { id: "magnet", name: "Magnet", says: "Every crystal comes to you" }, { id: "calm", name: "Still water", says: "Your streak is safe" }];
export const STRONG = 1.12;             // how much stronger than usual a pull has to be in a challenge
export const LONG = 1.95;               // a long, slow recovery: about twice as long as the pull
export const CATCH_STREAK = 3;         // clean strokes in a row needed to catch a big crystal

export class Play extends EventTarget {
  constructor() {
    super();
    Object.assign(this, { score: 0, crystals: 0, streak: 0, best: 0, charge: 0, boost: 0, power: null, powerLeft: 0, average: 0, spread: .085, strokes: 0, clean: 0, big: 0, recoveryAt: null, driveAt: null, lastRecovery: null, lastDrive: .9, beat: null, gaps: [], challenge: null, lift: 0, won: 0, boosts: true, resting: 0, slow: 0, caught: 0, let: 0, hard: false, gentle: false });      // hard, gentle: what the plan of this row asks for now (plans.js)
  }
  #emit(type, detail = {}) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  get multiplier() { return (1 + Math.min(4, Math.floor(this.streak / 10))) * (this.power === "tailwind" ? 2 : 1) * (this.boost > 0 ? 2 : 1); }
  /** How far to the side crystals are gathered from, in world units. A long clean streak reaches further. */
  get reach() { return this.boost > 0 || this.power === "magnet" ? 6 : 1 + .28 * Math.min(10, this.streak); }
  /** How far a pull may be from the average and still be clean. spread is how far this player's pulls usually are. */
  get even() { return clamp(this.spread * 2.1, .13, .24); }
  get ready() { return this.charge >= FULL && this.boost <= 0; }

  drive(t) {
    this.beat = this.driveAt === null ? null : t - this.driveAt;
    if (this.beat !== null && this.beat < 8) { this.gaps.push(this.beat); if (this.gaps.length > 5) this.gaps.shift(); }
    this.resting = 0; this.lastRecovery = this.recoveryAt === null ? null : t - this.recoveryAt; this.driveAt = t;
  }
  recovery(t) { if (this.driveAt !== null) this.lastDrive = t - this.driveAt; this.recoveryAt = t; }

  /** A finished pull. Judged at once, while the player slides forward. */
  stroke({ power, driveTime }) {
    this.strokes++;
    const drive = driveTime || this.lastDrive, settled = this.strokes > 3 && this.average > 0 && power !== null;
    const c = this.challenge, asked = this.ready || this.boost > 0 || c?.type === "strong", strong = settled && power >= this.average * (c?.type === "strong" ? STRONG : BIG);
    const pushed = this.hard && settled && power >= this.average * HARD, away = settled ? Math.abs(power / this.average - 1) : 0, even = away <= this.even || (asked && strong) || pushed;
    const patient = this.lastRecovery === null || this.lastRecovery >= drive * 1.5, slow = this.lastRecovery !== null && this.lastRecovery >= drive * LONG;
    if (slow) this.slow++;
    const clean = even && patient;
    if (clean) { this.streak++; this.clean++; this.best = Math.max(this.best, this.streak); }
    else if (this.power !== "calm" && this.boost <= 0) this.streak = Math.max(0, Math.min(this.streak - 3, 12));     // a slip costs a little, never everything
    // a boost, once full, is let go by three strong pulls close together, or in an easy part of a plan by three long recoveries
    if (this.ready) {
      const lets = this.gentle ? slow : strong;
      this.big = lets ? this.big + 1 : Math.max(0, this.big - .34);
      if (this.big >= BIG_PULLS) { this.charge = 0; this.big = 0; this.let++; this.boost = BOOST_SECONDS; this.#emit("boost"); } else if (lets) this.#emit("big", { n: Math.round(this.big) });
    } else if (clean && this.boost <= 0 && this.boosts) { this.charge++; if (this.ready) { this.big = 0; this.#emit("ready"); } }
    // the average follows slowly, and strong pulls asked for by the game do not raise it
    if (power) { if (this.strokes <= 3) this.average = this.average ? (this.average + power) / 2 : power; else if (!(asked && strong) && !pushed) this.average += (clamp(power, this.average * .7, this.average * 1.3) - this.average) * .14; }
    if (settled && !(asked && strong) && !pushed) this.spread += (Math.min(.35, away) - this.spread) * .1;
    if (c) this.#answer(c, { strong, power, settled });
    // where the boat can rise and sink: a pull above your average lifts it, one below lets it down
    this.lift = settled ? clamp((power / this.average - 1) / .16, -1, 1) : 0;
    const points = clean ? 10 * this.multiplier : 0;
    this.score += points;
    this.#emit("graded", { clean, even, patient, points, streak: this.streak });
    return clean;
  }

  /** A world asks for something. seconds: after which it is over anyway. */
  ask(c) { const was = this.challenge; if (was) { this.challenge = null; this.#emit("challengeOver", was); } this.challenge = { got: 0, strokes: 0, left: c.seconds ?? 75, ...c }; this.#emit("challenge", this.challenge); }
  #answer(c, { strong, power, settled }) {
    c.strokes++;
    const g = this.gaps, usual = g.length > 1 ? g.slice(0, -1).reduce((a, b) => a + b, 0) / (g.length - 1) : null;
    const ok = c.type === "strong" ? strong : c.type === "even" ? usual !== null && Math.abs(this.beat / usual - 1) <= .07 : c.type === "soft" ? this.lastRecovery !== null && this.lastRecovery >= this.lastDrive * LONG : c.type === "hold" ? settled && Math.abs(power / this.average - 1) <= clamp(this.spread, .07, .11) : false;
    if (ok) this.#step(c);
  }
  #step(c) {
    c.got++; this.#emit("challengeStep", c);
    if (c.got >= c.n) { this.challenge = null; this.won++; this.score += (c.points ?? 150) * (this.power === "tailwind" ? 2 : 1); this.#emit("challengeDone", c); }
  }
  /** The world ends: a challenge that is well on its way counts, any other is over. */
  finish() { const c = this.challenge; if (!c) return; if (c.got >= c.n / 2) { c.got = c.n - 1; this.#step(c); } else { this.challenge = null; this.#emit("challengeOver", c); } }
  tick(dt) {
    const c = this.challenge; this.resting += dt;
    if (c) { if (c.type === "rest" && this.resting > c.got + 1.2) this.#step(c); if (this.challenge === c && (c.left -= dt) <= 0) { this.challenge = null; this.#emit("challengeOver", c); } }
    if (this.boost > 0 && (this.boost -= dt) <= 0) { this.boost = 0; this.#emit("boostEnd"); }
    if (this.power && (this.powerLeft -= dt) <= 0) { this.power = null; this.powerLeft = 0; this.#emit("powerEnd"); }
  }
  /** The boat passes something that floats. True if it is caught. */
  pass(item) {
    if (item.big) {
      if (this.streak < CATCH_STREAK && this.boost <= 0) { this.#emit("missed"); return false; }
      this.caught++; this.power = POWERS[item.kind].id; this.powerLeft = POWER_SECONDS; this.score += 100; this.#emit("power", POWERS[item.kind]);
      return true;
    }
    if (Math.abs(item.off) > this.reach) return false;
    this.crystals++; this.score += 5 * this.multiplier; this.#emit("crystal");
    return true;
  }
  pause() { this.recoveryAt = null; this.big = 0; }
}
