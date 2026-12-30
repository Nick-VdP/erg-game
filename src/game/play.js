// The rules. Listens to strokes and says what they earn. Knows nothing about pictures or sound, so it can be tested alone.
//
// A clean stroke has a pull about as strong as your last ones, after a recovery at least one and a half times
// as long as the pull. Clean, not hard: going easy scores as well as going flat out.
import { clamp } from "./maths.js";

export const FULL = 9;                 // clean strokes that fill the boost
export const BOOST_SECONDS = 30, POWER_SECONDS = 40, BIG = 1.15, BIG_PULLS = 3;
export const POWERS = [{ id: "tailwind", name: "Tailwind", says: "Double score" }, { id: "magnet", name: "Magnet", says: "Every crystal comes to you" }, { id: "calm", name: "Still water", says: "Your streak is safe" }];
export const CATCH_STREAK = 3;         // clean strokes in a row needed to catch a big crystal

export class Play extends EventTarget {
  constructor() {
    super();
    Object.assign(this, { score: 0, crystals: 0, streak: 0, best: 0, charge: 0, boost: 0, power: null, powerLeft: 0, average: 0, strokes: 0, clean: 0, big: 0, recoveryAt: null, driveAt: null, lastRecovery: null, lastDrive: .9 });
  }
  #emit(type, detail = {}) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  get multiplier() { return (1 + Math.min(4, Math.floor(this.streak / 10))) * (this.power === "tailwind" ? 2 : 1) * (this.boost > 0 ? 2 : 1); }
  /** How far to the side crystals are gathered from, in world units. A long clean streak reaches further. */
  get reach() { return this.boost > 0 || this.power === "magnet" ? 6 : 1 + .28 * Math.min(10, this.streak); }
  get ready() { return this.charge >= FULL && this.boost <= 0; }

  drive(t) { this.lastRecovery = this.recoveryAt === null ? null : t - this.recoveryAt; this.driveAt = t; }
  recovery(t) { if (this.driveAt !== null) this.lastDrive = t - this.driveAt; this.recoveryAt = t; }

  /** A finished pull. Judged at once, while the player slides forward. */
  stroke({ power, driveTime }) {
    this.strokes++;
    const drive = driveTime || this.lastDrive, settled = this.strokes > 3 && this.average > 0 && power !== null;
    const strong = settled && power >= this.average * BIG;
    const even = !settled || Math.abs(power / this.average - 1) <= .13 || ((this.ready || this.boost > 0) && strong);
    const patient = this.lastRecovery === null || this.lastRecovery >= drive * 1.5;
    const clean = even && patient;
    if (clean) { this.streak++; this.clean++; this.best = Math.max(this.best, this.streak); }
    else if (this.power !== "calm" && this.boost <= 0) this.streak = Math.max(0, Math.min(this.streak - 3, 12));     // a slip costs a little, never everything
    // a boost, once full, is let go by three strong pulls close together
    if (this.ready) {
      this.big = strong ? this.big + 1 : Math.max(0, this.big - .34);
      if (this.big >= BIG_PULLS) { this.charge = 0; this.big = 0; this.boost = BOOST_SECONDS; this.#emit("boost"); } else if (strong) this.#emit("big", { n: Math.round(this.big) });
    } else if (clean && this.boost <= 0) { this.charge++; if (this.ready) { this.big = 0; this.#emit("ready"); } }
    // the average follows slowly, and strong pulls asked for by the game do not raise it
    if (power) { if (this.strokes <= 3) this.average = this.average ? (this.average + power) / 2 : power; else if (!((this.ready || this.boost > 0) && strong)) this.average += (clamp(power, this.average * .7, this.average * 1.3) - this.average) * .14; }
    const points = clean ? 10 * this.multiplier : 0;
    this.score += points;
    this.#emit("graded", { clean, even, patient, points, streak: this.streak });
    return clean;
  }

  tick(dt) {
    if (this.boost > 0 && (this.boost -= dt) <= 0) { this.boost = 0; this.#emit("boostEnd"); }
    if (this.power && (this.powerLeft -= dt) <= 0) { this.power = null; this.powerLeft = 0; this.#emit("powerEnd"); }
  }
  /** The boat passes something that floats. True if it is caught. */
  pass(item) {
    if (item.big) {
      if (this.streak < CATCH_STREAK && this.boost <= 0) { this.#emit("missed"); return false; }
      this.power = POWERS[item.kind].id; this.powerLeft = POWER_SECONDS; this.score += 100; this.#emit("power", POWERS[item.kind]);
      return true;
    }
    if (Math.abs(item.off) > this.reach) return false;
    this.crystals++; this.score += 5 * this.multiplier; this.#emit("crystal");
    return true;
  }
  pause() { this.recoveryAt = null; this.big = 0; }
}
