// The rules. Listens to strokes and says what they earn. Knows nothing about pictures or sound, so it can be tested alone.
//
// A clean stroke has a pull about as strong as your last ones, after a recovery at least one and a half times
// as long as the pull. Clean, not hard: going easy scores as well as going flat out. How strong "about as strong" is
// follows the player: forgiving for uneven pulls, and closer the more even they become. So does what counts as a long,
// slow recovery: at least twice the pull, and a little longer than this player's own usual one.
//
// The boost is a treat every three minutes or so, not a reason to sprint. It is let go by three strong pulls or by three
// long recoveries, turn and turn about, and only ever by long ones while the player is getting warm, soon after or
// before other strong pulls, and in the easy parts of a plan. Who does neither gets it a little later all the same.
//
// Challenges are the moments a world asks for something: { type, n, ... }. Each type rewards another skill:
//   strong  pulls clearly stronger than usual          even  strokes at an even rhythm
//   soft    long, slow recoveries                      hold  pulls of nearly the same strength
//   rest    seconds without pulling. With each: that many seconds after every pull, n times (held: this pull has had its rest)
// Nothing is ever lost by missing one.
import { clamp } from "./maths.js";
import { HARD } from "./plans.js";

export const FULL = 9;                 // cells of the boost
export const FILL = 45, FIRST = 4;     // clean strokes that fill all of them, and how many are full when a row begins
export const BOOST_SECONDS = 30, POWER_SECONDS = 40, BIG = 1.15, BIG_PULLS = 3;
export const WARM = 180, APART = 120;  // seconds until a player is warm, and between two moments that ask for strong pulls
export const WAIT = 16;                // clean strokes after which a full boost comes by itself
export const POWERS = [{ id: "tailwind", name: "Tailwind", says: "Points ×2" }, { id: "magnet", name: "Magnet", says: "Every crystal comes to you" }, { id: "calm", name: "Still water", says: "A bad stroke costs nothing" }];
export const DRINK = 6;                 // seconds without a pull after which boost and power-up stand still
export const STRONG = 1.12;             // how much stronger than usual a pull has to be in a challenge
export const LONG = 1.95, LONGEST = 2.6;       // a long, slow recovery is this many times as long as the pull, or more for who does that anyway
export const POINTS = 500;             // for a challenge, unless it names its own
export const CATCH_STREAK = 3;         // clean strokes in a row needed to catch a big crystal

export class Play extends EventTarget {
  constructor() {
    super();
    Object.assign(this, { score: 0, crystals: 0, streak: 0, best: 0, run: 0, charge: FIRST, boost: 0, power: null, powerLeft: 0, average: 0, spread: .085, usual: 1.85, time: 0, strongAt: -1e9, strongSoon: false, glides: true, wait: 0, night: {}, strokes: 0, clean: 0, big: 0, recoveryAt: null, driveAt: null, lastRecovery: null, lastDrive: .9, beat: null, gaps: [], challenge: null, lift: 0, won: 0, boosts: true, resting: 0, slow: 0, caught: 0, let: 0, hard: false, gentle: false });      // hard, gentle: what the plan of this row asks for now (plans.js)
  }
  #emit(type, detail = {}) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  get multiplier() { return (1 + Math.min(4, Math.floor(this.streak / 10))) * (this.power === "tailwind" ? 2 : 1) * (this.boost > 0 ? 2 : 1); }
  /** How far to the side crystals are gathered from, in world units. A long clean streak reaches further. */
  get reach() { return this.boost > 0 || this.power === "magnet" ? 6 : 1 + .28 * Math.min(10, this.streak); }
  /** How far a pull may be from the average and still be clean. spread is how far this player's pulls usually are. Half of it is theirs: who rows more evenly gets more clean strokes, not only stricter ones. */
  get even() { return clamp(.085 + this.spread * .65, .115, .19); }
  /** From how many times the pull on a recovery is a long one. usual is what this player does without being asked. */
  get long() { return clamp(this.usual * 1.07, LONG, LONGEST); }
  get ready() { return this.charge >= FULL - 1e-6 && this.boost <= 0; }
  /** Not the moment for strong pulls: a gentle part of the plan, still cold, or too close to other strong pulls. */
  get spare() { return !this.hard && (this.gentle || this.time < WARM || this.strongSoon || this.time - this.strongAt < APART); }
  /** How the full boost is let go now: glides, or strong pulls. */
  choose() { if (this.spare) this.glides = true; else if (!this.last) this.glides = false; else this.glides = this.last !== "glides"; }

  drive(t) {
    this.beat = this.driveAt === null ? null : t - this.driveAt;
    if (this.beat !== null && this.beat < 8) { this.gaps.push(this.beat); if (this.gaps.length > 5) this.gaps.shift(); }
    if (this.challenge) this.challenge.held = false; this.resting = 0; this.lastRecovery = this.recoveryAt === null ? null : t - this.recoveryAt; this.driveAt = t;
  }
  recovery(t) { if (this.driveAt !== null) this.lastDrive = t - this.driveAt; this.recoveryAt = t; }

  /** A finished pull. Judged at once, while the player slides forward. */
  stroke({ power, driveTime }) {
    this.strokes++;
    const drive = driveTime || this.lastDrive, settled = this.strokes > 3 && this.average > 0 && power !== null;
    const c = this.challenge, pulls = this.ready && !this.glides, asked = pulls || this.boost > 0 || c?.type === "strong", strong = settled && power >= this.average * (c?.type === "strong" ? STRONG : BIG);
    const pushed = this.hard && settled && power >= this.average * HARD, away = settled ? Math.abs(power / this.average - 1) : 0, even = away <= this.even || (asked && strong) || pushed;
    const patient = this.lastRecovery === null || this.lastRecovery >= drive * 1.5, slow = this.lastRecovery !== null && this.lastRecovery >= drive * this.long;
    if (slow) this.slow++;
    if (this.lastRecovery !== null && c?.type !== "soft" && !(this.ready && this.glides)) this.usual += (clamp(this.lastRecovery / drive, 1.2, 3) - this.usual) * Math.max(.06, 1 / this.strokes);
    const clean = even && patient;
    // streak is what the world and the points answer to: a slip costs a little, never everything. run is what is said out loud: clean ones without a slip between them
    if (clean) { this.streak++; this.run++; this.clean++; this.best = Math.max(this.best, this.run); }
    else if (this.power !== "calm" && this.boost <= 0) { this.streak = Math.max(0, Math.min(this.streak, 40) - 2); this.run = 0; }
    // a boost, once full, is let go by three strong pulls or three long recoveries close together
    if (this.ready) {
      const lets = this.glides ? slow : strong;
      this.big = lets ? this.big + 1 : Math.max(0, this.big - .34); if (clean && !c) this.wait++;
      if (this.big >= BIG_PULLS || this.wait >= WAIT) { if (this.big >= BIG_PULLS && !this.glides) this.strongAt = this.time; this.last = this.glides ? "glides" : "pulls"; this.charge = 0; this.big = 0; this.let++; this.boost = BOOST_SECONDS; this.#emit("boost"); } else if (lets) this.#emit("big", { n: Math.floor(this.big + .01) });
    } else if (clean && this.boost <= 0 && this.boosts) { this.charge += FULL / FILL * (this.night.fill ?? 1); if (this.ready) { this.big = this.wait = 0; this.choose(); this.#emit("ready"); } }
    // the average follows slowly, and strong pulls asked for by the game do not raise it
    if (power) { if (this.strokes <= 3) this.average = this.average ? (this.average + power) / 2 : power; else if (!(asked && strong) && !pushed) this.average += (clamp(power, this.average * .7, this.average * 1.3) - this.average) * .14; }
    if (settled && !(asked && strong) && !pushed) this.spread += (Math.min(.35, away) - this.spread) * .1;
    if (pushed) this.strongAt = this.time;
    if (c) this.#answer(c, { strong, power, settled, slow });
    // where the boat can rise and sink: a pull above your average lifts it, one below lets it down
    this.lift = settled ? clamp((power / this.average - 1) / .16, -1, 1) : 0;
    // by the time a stroke takes, so that rushing earns nothing: a minute of clean rowing is worth the same at every stroke rate
    const points = clean ? Math.round(10 * clamp((this.beat ?? 2.6) / 2.6, .7, 1.7)) * this.multiplier : 0;
    this.score += points;
    this.#emit("graded", { clean, even, patient, slow, points, streak: this.streak, run: this.run });
    return clean;
  }

  /** A world asks for something. seconds: after which it is over anyway. */
  ask(c) { const was = this.challenge; if (was) { this.challenge = null; this.#emit("challengeOver", was); } if (c.type === "strong") this.strongAt = this.time; this.challenge = { got: 0, strokes: 0, left: c.seconds ?? 24 + (5 + (c.each ?? 0)) * c.n, ...c }; this.#emit("challenge", this.challenge); }
  #answer(c, { strong, power, settled, slow }) {
    c.strokes++;
    const g = this.gaps, usual = g.length > 1 ? g.slice(0, -1).reduce((a, b) => a + b, 0) / (g.length - 1) : null;
    const ok = c.type === "strong" ? strong : c.type === "even" ? usual !== null && Math.abs(this.beat / usual - 1) <= .07 : c.type === "soft" ? slow : c.type === "hold" ? settled && Math.abs(power / this.average - 1) <= clamp(this.spread, .07, .11) : false;
    if (ok) { if (c.type === "strong") this.strongAt = this.time; this.#step(c); } else if (c.got) c.slips = (c.slips ?? 0) + 1;
  }
  #step(c) {
    c.got++; this.#emit("challengeStep", c);
    if (c.got >= c.n) { this.challenge = null; this.won++; this.score += (c.points ?? POINTS) * (this.power === "tailwind" ? 2 : 1); this.#emit("challengeDone", c); }
  }
  /** The world ends: a challenge that is well on its way counts, any other is over. */
  finish() { const c = this.challenge; if (!c) return; if (c.got >= c.n / 2) { c.got = c.n - 1; this.#step(c); } else { this.challenge = null; this.#emit("challengeOver", c); } }
  tick(dt) {
    const c = this.challenge; this.resting += dt; if (this.strokes) this.time += dt;
    if (c) { if (c.type === "rest" && (c.each ? !c.held && this.resting > c.each : this.resting > c.got + 1.2)) { c.held = true; this.#step(c); } if (this.challenge === c && (c.left -= dt) <= 0) { this.challenge = null; this.#emit("challengeOver", c); } }
    if (this.resting > DRINK) return;      // what has been won waits while the player drinks
    if (this.boost > 0 && (this.boost -= dt) <= 0) { this.boost = 0; this.#emit("boostEnd"); }
    if (this.power && (this.powerLeft -= dt) <= 0) { this.power = null; this.powerLeft = 0; this.#emit("powerEnd"); }
  }
  /** The boat passes something that floats. True if it is caught. */
  pass(item) {
    if (item.big) {
      if (this.run < CATCH_STREAK && this.boost <= 0) { this.#emit("missed"); return false; }
      this.caught++; this.power = POWERS[item.kind].id; this.powerLeft = POWER_SECONDS * (this.night.power ?? 1); this.score += 100; this.#emit("power", POWERS[item.kind]);
      return true;
    }
    if (Math.abs(item.off) > this.reach) return false;
    this.crystals++; this.score += 5 * this.multiplier; this.#emit("crystal");
    return true;
  }
  pause() { this.recoveryAt = null; this.big = 0; }
}
