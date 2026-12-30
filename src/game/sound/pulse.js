// Lets the picture feel the music: energy (how full it sounds) and beat (jumps to 1 on a beat, then falls), both 0 to 1.
import { clamp } from "../maths.js";

export class Pulse {
  constructor() { this.energy = 0; this.beat = 0; this.low = 0; this.usual = 0; this.top = .15; this.since = 9; }
  /** From the spectrum of a song: bytes, one for every hz of width. */
  hear(bins, width, dt) {
    let low = 0, all = 0, weight = 0; const a = Math.max(1, Math.round(45 / width)), b = Math.max(a + 1, Math.round(150 / width)), end = Math.min(bins.length, Math.round(9000 / width));
    for (let i = a; i < b; i++) low += bins[i]; low /= (b - a) * 255;
    for (let i = 1; i < end; i++) { const w = 1 / Math.sqrt(i); all += bins[i] * w; weight += w * 255; } all /= weight;
    // a beat is the low end rising faster than it usually does
    const rise = Math.max(0, low - this.low); this.low += (low - this.low) * (low > this.low ? 1 : Math.min(1, dt * 14)); this.since += dt;
    if (rise > this.usual * 2.2 + .03 && this.since > .24) { this.beat = 1; this.since = 0; } else this.beat *= Math.exp(-dt / .17);
    this.usual += (rise - this.usual) * Math.min(1, dt * 1.6);
    // loud and quiet recordings should both use the whole range
    this.top = Math.max(all, this.top - dt * .006, .15); this.#ease(clamp(all / this.top) ** 1.5, dt);
  }
  /** Without a song to listen to: from the strokes, or from the game's own music. */
  feel(energy, beat, dt) { this.beat = Math.max(clamp(beat), this.beat * Math.exp(-dt / .25)); this.#ease(clamp(energy), dt); }
  #ease(to, dt) { this.energy += (to - this.energy) * Math.min(1, dt / (to > this.energy ? .15 : .55)); }
}
