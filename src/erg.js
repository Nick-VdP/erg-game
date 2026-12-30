// Turns PM5 packets into what a game wants: the state of the rower now, and events as things happen.
//
// Events (each a CustomEvent, data in .detail):
//   drive      the pull has started: the earliest sign of a stroke, so use it for anything that must feel instant
//   recovery   the pull has ended
//   stroke     the finished pull: power, timing, length, force
//   strokeEnd  the recovery has ended too, so its time is known: use it for rhythm
//   curve      the force through the pull, where the firmware sends it
//   resume     first pull after standing still
//   pause      no pull for a while
//   update     any change of state
import { CHAR, ForceCurve, decode } from "./protocol.js";

const PAUSE_AFTER = 6;       // seconds without a pull; at 14 strokes a minute they are 4.3 s apart
const FASTEST = 8;           // metres per second; anything above is the PM5 starting a new count, not rowing
const AWAY = 2;              // seconds without a word from the PM5; after that nobody knows what was rowed in between

export class Erg extends EventTarget {
  constructor() {
    super();
    this.curve = new ForceCurve();
    this.state = { phase: "stopped", rowing: false, elapsed: 0, speed: 0, pace: 0, strokeRate: 0, power: 0,
      heartRate: null, drag: 0, strokes: 0, metres: 0 };   // metres and strokes never go back, unlike the PM5's own
    this.last = null;        // the PM5's previous time and distance
    this.current = null;     // the stroke being put together
    this.lastDrive = -Infinity;
    this.heard = null;       // when the PM5 last said how things stand
  }

  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  /** One packet: characteristic id, its bytes, and the time it came in seconds. */
  feed(id, bytes, t) {
    if (id === CHAR.forceCurve) {
      const points = this.curve.add(bytes);
      if (points) this.#emit("curve", { points });
      return;
    }
    const d = decode(id, bytes);
    if (!d) return;
    if (d.kind === "status") this.#status(d, t);
    else if (d.kind === "status2") {
      const { speed, pace, strokeRate, heartRate } = d;
      Object.assign(this.state, { speed, pace, strokeRate, heartRate });
    } else this.#stroke(d);
    this.#emit("update", this.state);
  }

  #status(d, t) {
    const s = this.state;
    if (this.last) {
      // The PM5's distance starts again with each workout or interval, and can hold an old value for
      // a moment. After a lost connection it jumps ahead by what was rowed meanwhile, which counts.
      const metres = d.distance - this.last.distance, seconds = d.elapsed - this.last.elapsed;
      if (metres > 0 && seconds > 0 && metres / seconds <= FASTEST) s.metres += metres;
    }
    this.last = { distance: d.distance, elapsed: d.elapsed };
    s.elapsed = d.elapsed;
    s.drag = d.drag;

    // back after a lost connection: a pull seen now is another one, and having missed some is not a pause
    const away = this.heard !== null && t - this.heard > AWAY, before = s.phase;
    this.heard = t;
    if (away) this.lastDrive = t;
    s.phase = d.phase === "drive_end" ? "recovery" : d.phase;
    if (s.phase === "drive" && (before !== "drive" || away)) {
      this.lastDrive = t;
      if (!s.rowing) { s.rowing = true; this.#emit("resume", {}); }
      this.#emit("drive", { t });
    } else if (before === "drive" && s.phase !== "drive") {
      this.#emit("recovery", { t });
    }
    if (s.rowing && t - this.lastDrive > PAUSE_AFTER) this.rest();
  }

  /** No pull for a while. Also for whoever notices that nothing comes from the PM5 any more. */
  rest() {
    if (!this.state.rowing) return;
    this.state.rowing = false;
    this.state.power = 0;
    this.#emit("pause", {});
  }

  // A stroke comes in two halves, its movement and its power, tied together by the stroke count.
  #stroke(d) {
    if (d.count === 0) return;
    let c = this.current;
    // the clock went back, or the count did by more than a late copy can explain
    const newPiece = c && (d.elapsed < c.elapsed - 0.5 || d.count < c.count - 1);
    if (c && !newPiece && d.count < c.count) return;        // a late copy of an older stroke
    if (!c || newPiece || d.count !== c.count) {
      this.#finish();
      c = this.current = { count: d.count, elapsed: d.elapsed };
    }
    if (d.kind === "stroke" && c.stroke) {                  // the second copy, sent after the recovery
      this.#finish();
      if (!c.ended) { c.ended = true; this.#emit("strokeEnd", { driveTime: d.driveTime, recoveryTime: d.recoveryTime }); }
      return;
    }
    c[d.kind] = d;
    if (c.stroke && c.strokePower) this.#finish();
  }

  #finish() {
    const c = this.current;
    if (!c || c.sent || !c.stroke) return;
    c.sent = true;
    let { driveLength, driveTime, strokeDistance, peakForce, averageForce } = c.stroke;
    // The first stroke after standing still comes without its timing and force (seen on a real PM5).
    if (!driveTime) driveTime = peakForce = averageForce = driveLength = null;
    const power = c.strokePower?.power ?? null;
    if (power !== null) this.state.power = power;
    this.state.strokes++;
    this.#emit("stroke", { number: this.state.strokes, power, driveLength, driveTime, strokeDistance, peakForce, averageForce });
  }
}
