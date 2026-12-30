// A simulated rower, for building and testing the game without rowing. It sends the same bytes a
// PM5 sends, so everything after the Bluetooth link is exercised exactly as with the real machine.
import { CHAR, speedFromWatts } from "./protocol.js";

const STEP = 0.1;   // seconds between status packets, as the real link asks the PM5 for

const le = (v, n) => Array.from({ length: n }, (_, i) => (Math.max(0, Math.round(v)) >> (8 * i)) & 255);

export const encode = {
  status: s => [...le(s.elapsed * 100, 3), ...le(s.distance * 10, 3), 0, 255, s.workoutState ?? 1, s.active ? 1 : 0,
    s.phase, ...le(s.distance, 3), 0, 0, 0, 0, s.drag],
  status2: s => [...le(s.elapsed * 100, 3), ...le(s.speed * 1000, 2), s.strokeRate, s.heartRate ?? 255,
    ...le(s.pace * 100, 2), ...le(s.pace * 100, 2), 0, 0, 0, 0, 0, 0],
  stroke: s => [...le(s.elapsed * 100, 3), ...le(s.distance * 10, 3), ...le(s.driveLength * 100, 1), ...le(s.driveTime * 100, 1),
    ...le(s.recoveryTime * 100, 2), ...le(s.strokeDistance * 100, 2), ...le(s.peakForce * 10, 2), ...le(s.averageForce * 10, 2),
    ...le(s.work * 10, 2), ...le(s.count, 2)],
  strokePower: s => [...le(s.elapsed * 100, 3), ...le(s.power, 2), 0, 0, ...le(s.count, 2), 0, 0, 0, 0, 0, 0],
  forceCurve: points => {
    const packets = [];
    for (let i = 0; i < points.length; i += 9) packets.push(points.slice(i, i + 9));
    return packets.map((p, i) => [(packets.length << 4) | p.length, i, ...p.flatMap(v => le(v, 2))]);
  },
};

function random(seed) {   // mulberry32: the same seed gives the same row
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class SimErg {
  /** Set watts and rate at any time, as a player would change effort. watts 0 stops rowing.
   *  wobble is how uneven the strokes are: 0.03 is a steady rower, 0.15 a ragged one. */
  constructor({ onPacket, watts = 150, rate = 22, wobble = 0.03, seed = 1 }) {
    Object.assign(this, { onPacket, watts, rate, wobble, t: 0, elapsed: 0, distance: 0, speed: 0, heartRate: 90,
      count: 0, phase: 1, phaseEnds: 0, stroke: null, timer: null });
    this.random = random(seed);
  }

  /** Let the given number of seconds pass. Tests call this directly to run faster than real time. */
  advance(seconds) {
    for (let n = Math.round(seconds / STEP); n > 0; n--) this.#step();
  }

  start(speedUp = 1) { this.stop(); this.timer = setInterval(() => this.#step(), (STEP * 1000) / speedUp); }
  stop() { clearInterval(this.timer); this.timer = null; }

  #send(id, bytes) { this.onPacket(id, Uint8Array.from(bytes), this.t); }
  #vary(v) { return v * (1 + (this.random() * 2 - 1) * this.wobble); }

  #step() {
    this.t += STEP;
    const pulling = this.watts > 0;
    this.speed += (speedFromWatts(this.watts) - this.speed) * STEP * (pulling ? 0.8 : 0.35);
    if (this.speed < 0.3 && !pulling) this.speed = 0;
    if (this.speed > 0) { this.elapsed += STEP; this.distance += this.speed * STEP; }
    this.heartRate += ((pulling ? 85 + this.watts * 0.42 : 85) - this.heartRate) * STEP / 35;

    if (this.t >= this.phaseEnds - 1e-9) this.#nextPhase(pulling);
    const active = this.phase >= 2, strokeRate = active ? Math.round(this.stroke.rate) : 0;
    this.#send(CHAR.status, encode.status({ ...this, active, drag: 120 }));
    this.#send(CHAR.status2, encode.status2({ elapsed: this.elapsed, speed: this.speed, strokeRate,
      heartRate: Math.round(this.heartRate), pace: this.speed > 0.8 ? 500 / this.speed : 0 }));
  }

  #nextPhase(pulling) {
    if (this.phase === 2) {                                     // the pull ends: its numbers go out
      this.phase = 4;
      this.phaseEnds = this.t + this.stroke.recoveryTime;
      this.#sendStroke();
      return;
    }
    if (this.phase === 4) this.#sendStroke(false);              // the recovery ends: sent again, now with its time
    if (!pulling) { this.phase = this.speed > 1 ? 1 : 0; this.phaseEnds = this.t; return; }
    const rate = this.#vary(this.rate), power = Math.round(this.#vary(this.watts));
    const period = 60 / rate, driveTime = Math.min(0.95, Math.max(0.55, period * 0.32));
    const work = power * period, driveLength = 1.4, averageForce = work / driveLength / 4.448;   // pounds, as the PM5 sends
    this.stroke = { rate, power, driveTime, recoveryTime: period - driveTime, work, driveLength, averageForce,
      peakForce: averageForce * 1.6, strokeDistance: this.speed * period };
    this.count++;
    this.phase = 2;
    this.phaseEnds = this.t + driveTime;
  }

  #sendStroke(first = true) {
    const s = { ...this.stroke, elapsed: this.elapsed, distance: this.distance, count: this.count };
    this.#send(CHAR.stroke, encode.stroke(s));
    if (!first) return;
    this.#send(CHAR.strokePower, encode.strokePower(s));
    const curve = Array.from({ length: 32 }, (_, i) => Math.round(s.peakForce * Math.sin(Math.PI * ((i + 0.5) / 32) ** 0.8)));
    for (const p of encode.forceCurve(curve)) this.#send(CHAR.forceCurve, p);
  }
}
