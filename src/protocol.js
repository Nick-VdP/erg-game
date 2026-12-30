// What a Concept2 PM5 sends over Bluetooth, and how to read it.
//
// Layouts are little-endian. They were taken from two independent open-source readers that
// agree with each other (ergarcade/pm5-base and jonstraveladventures/pm5-force-logger, both MIT),
// which cite Concept2's own interface definition. test/ checks them against frames recorded
// from a real PM5.

export const uuid = id => `ce06${id.toString(16).padStart(4, "0")}-43e5-11e4-916c-0800200c9a66`;

export const SERVICE = { discovery: 0x0000, info: 0x0010, rowing: 0x0030 };

export const CHAR = {
  status: 0x0031,       // time, distance, stroke phase
  status2: 0x0032,      // speed, pace, stroke rate, heart rate
  rate: 0x0034,         // write: how often the two above arrive
  stroke: 0x0035,       // drive and recovery of a stroke; sent after the drive, again after the recovery
  strokePower: 0x0036,  // power of a stroke; sent after the drive
  forceCurve: 0x003d,   // force through the drive, in several packets; not on all firmware
  multiplexed: 0x0080,  // all of the above except the curve on one channel, for phones that limit channels
};

export const RATE_100MS = 3;   // 0 = 1 s, 1 = 500 ms (the PM5's default), 2 = 250 ms, 3 = 100 ms

export const STROKE_PHASE = ["stopped", "ready", "drive", "drive_end", "recovery"];

const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u24 = (b, i) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
const heart = v => (v === 0 || v === 255 ? null : v);

/** Read one packet. Returns null for anything this game has no use for, or that is too short. */
export function decode(id, b, multiplexed = false) {
  if (id === CHAR.multiplexed) return b.length ? decode(b[0], b.subarray(1), true) : null;

  if (id === CHAR.status && b.length >= 19) {
    return { kind: "status", elapsed: u24(b, 0) / 100, distance: u24(b, 3) / 10, workoutState: b[8],
      active: b[9] === 1, phase: STROKE_PHASE[b[10]] ?? "stopped", drag: b[18] };
  }
  if (id === CHAR.status2 && b.length >= 16) {
    return { kind: "status2", elapsed: u24(b, 0) / 100, speed: u16(b, 3) / 1000, strokeRate: b[5],
      heartRate: heart(b[6]), pace: u16(b, 7) / 100, averagePace: u16(b, 9) / 100 };
  }
  if (id === CHAR.stroke && b.length >= (multiplexed ? 18 : 20)) {
    // The multiplexed form leaves out the work done, so the stroke count moves up two bytes.
    return { kind: "stroke", elapsed: u24(b, 0) / 100, distance: u24(b, 3) / 10, driveLength: b[6] / 100,
      driveTime: b[7] / 100, recoveryTime: u16(b, 8) / 100, strokeDistance: u16(b, 10) / 100,
      peakForce: u16(b, 12) / 10, averageForce: u16(b, 14) / 10, count: u16(b, multiplexed ? 16 : 18) };
  }
  if (id === CHAR.strokePower && b.length >= 9) {
    return { kind: "strokePower", elapsed: u24(b, 0) / 100, power: u16(b, 3), count: u16(b, 7) };
  }
  return null;
}

/** Joins the packets of a force curve. add() returns the whole curve with its last packet. */
export class ForceCurve {
  #points = null;
  #left = 0;
  #next = 0;
  add(b) {
    if (b.length < 2) return null;
    if (b[1] === 0) { this.#points = []; this.#left = b[0] >> 4; this.#next = 0; }
    if (!this.#points || b[1] !== this.#next) { this.#points = null; return null; }   // one went missing
    for (let k = 0; k < (b[0] & 15) && 3 + 2 * k < b.length; k++) this.#points.push(u16(b, 2 + 2 * k));
    this.#next++;
    if (--this.#left > 0) return null;
    const curve = this.#points;
    this.#points = null;
    return curve;
  }
}

// Concept2's relation between speed and power: watts = 2.80 x (metres per second) cubed.
export const wattsFromSpeed = v => 2.8 * v ** 3;
export const speedFromWatts = w => Math.cbrt(Math.max(0, w) / 2.8);
export const paceFromSpeed = v => (v > 0 ? 500 / v : 0);
