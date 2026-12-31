// What every timbre is built with: filters, noise, tones that die away, and soft edges. Pure arithmetic, no browser.
import { mulberry } from "../maths.js";

export const TAU = Math.PI * 2, seconds = (rate, s) => new Float32Array(Math.ceil(rate * s));
export const hertz = midi => 440 * 2 ** ((midi - 69) / 12);

/** Soft edges, no offset, and the same peak for everything. */
export function finish(channels, rate, { rise = .002, fall = .05, peak = 1, level = true } = {}) {
  let top = 1e-9;
  for (const d of channels) {
    if (level) { let mean = 0; for (const v of d) mean += v; mean /= d.length; for (let i = 0; i < d.length; i++) d[i] -= mean; }
    const a = Math.round(rise * rate), b = Math.round(fall * rate), n = d.length;
    for (let i = 0; i < a; i++) d[i] *= .5 - .5 * Math.cos(Math.PI * i / a);
    for (let i = 0; i < b; i++) d[n - 1 - i] *= .5 - .5 * Math.cos(Math.PI * i / b);
    for (const v of d) top = Math.max(top, Math.abs(v));
  }
  for (const d of channels) for (let i = 0; i < d.length; i++) d[i] *= peak / top;
  return channels;
}
/** A tone that dies away, added to out. fade: seconds until it is a thousand times weaker. */
export function ring(out, rate, hz, level, fade, start = 0, phase = 0) {
  if (hz > rate * .45) return;
  const w = TAU * hz / rate, r = Math.exp(-6.908 / (fade * rate)), c = 2 * r * Math.cos(w), rr = r * r;
  let y1 = level * Math.sin(phase - w) / r, y2 = level * Math.sin(phase - 2 * w) / rr;
  const end = Math.min(out.length, start + Math.ceil(fade * 1.3 * rate));
  for (let i = start; i < end; i++) { const y = c * y1 - rr * y2; out[i] += y; y2 = y1; y1 = y; }
}
/** A moving two-pole filter: low, band and high at once. */
export class Filter {
  constructor(rate) { this.rate = rate; this.a = this.b = 0; this.hz = this.q = -1; }
  run(x, hz, q = .7) {
    if (hz !== this.hz || q !== this.q) { this.hz = hz; this.q = q; this.g = Math.tan(Math.PI * Math.min(hz, this.rate * .45) / this.rate); this.k = 1 / q; this.h = 1 / (1 + this.g * (this.g + this.k)); }
    const { g, k, h } = this, band = h * (this.a + g * (x - this.b)), low = this.b + g * band;
    this.a = 2 * band - this.a; this.b = 2 * low - this.b; this.low = low; this.band = band * k; this.high = x - k * band - low;
    return low;
  }
}
/** Noise with as much in every octave, but nothing below 50 Hz: nobody would hear it, and it would take the room of everything else. */
export const pink = R => { let a = 0, b = 0, c = 0, deep = 0, deeper = 0; return () => { const w = R() * 2 - 1; a = .99765 * a + w * .0990460; b = .96300 * b + w * .2965164; c = .57 * c + w * 1.0526913; const v = (a + b + c + w * .1848) * .25; deep += (v - deep) * .007; const u = v - deep; deeper += (u - deeper) * .007; return u - deeper; }; };
/** A value that wanders between 0 and 1, about `speed` times a second. */
export const wander = (R, rate, speed) => { let from = R(), to = R(), t = 0; const step = speed / rate; return () => { if ((t += step) >= 1) { t -= 1; from = to; to = R(); } return from + (to - from) * t * t * (3 - 2 * t); }; };
/** Makes the end run into the beginning. It takes `over` samples more than are left in the end. */
export function loop(d, over) { const n = d.length - over; for (let i = 0; i < over; i++) { const k = i / over; d[i] = d[i] * Math.sqrt(k) + d[n + i] * Math.sqrt(1 - k); } return d.slice(0, n); }
/** A short falling or rising blip, as a drop or a bubble makes. */
export function blip(out, rate, start, hz, to, length, level) {
  const n = Math.min(out.length - start, Math.round(length * rate)); let p = 0;
  for (let i = 0; i < n; i++) { const k = i / n; p += TAU * (hz + (to - hz) * k) / rate; out[start + i] += Math.sin(p) * level * Math.min(1, i / (rate * .003)) * (1 - k) ** 2.2; }
}
/** A grain of noise in one band, that is gone after about five times `fade` seconds. */
export function grain(out, rate, R, start, hz, q, fade, level, rise = .0006) {
  const f = new Filter(rate), n = Math.min(out.length - start, Math.round(rate * fade * 5)), a = 1 - Math.exp(-1 / (rate * rise)), r = Math.exp(-1 / (rate * fade)); let e = level, up = 0;
  for (let i = 0; i < n; i++) { up += (1 - up) * a; f.run(R() * 2 - 1, hz, q); out[start + i] += f.band * e * up; e *= r; }
}
/** One sound without a loop: fill(d, R) writes it. */
export const shaped = (rate, length, key, fill, edges) => { const R = mulberry(key), d = seconds(rate, length); fill(d, R); return finish([d], rate, edges); };
/** A stereo loop without a seam: fill(d, R, ch) is asked for a little more than is kept. */
export const looped = (rate, length, over, key, fill, peak = .8) => { const o = Math.round(rate * over), n = Math.round(rate * length) + o; return finish([1, 2].map(ch => { const d = new Float32Array(n); fill(d, mulberry(key * 100 + ch), ch); return loop(d, o); }), rate, { rise: 0, fall: 0, peak }); };

/** A mono sound at a place between left (0) and right (1). */
export function placed(out, mono, start, pan, level) { const l = Math.cos(pan * Math.PI / 2) * level, r = Math.sin(pan * Math.PI / 2) * level, n = Math.min(mono.length, out[0].length - start); for (let i = 0; i < n; i++) { out[0][start + i] += mono[i] * l; out[1][start + i] += mono[i] * r; } }
/** Puts two channels in a room of their own: eight echoes that feed each other. fade: seconds until it is a thousand times weaker; dark: what the walls leave of the brightness, in Hz; wet: how much of it. */
export function hall(channels, rate, { fade = 1, dark = 3000, wet = .5, size = 1, dry = 1 } = {}) {
  const long = [.0297, .0371, .0411, .0437, .0533, .0617, .0683, .0797].map(s => Math.round(s * size * rate)), lines = long.map(n => new Float32Array(n)), at = long.map(() => 0), low = long.map(() => 0), keep = long.map(n => 10 ** (-3 * n / rate / fade)), k = 1 - Math.exp(-TAU * dark / rate), [L, D] = channels, v = new Float64Array(8);
  for (let i = 0; i < L.length; i++) {
    let sum = 0; for (let j = 0; j < 8; j++) { v[j] = lines[j][at[j]]; sum += v[j]; } sum *= .25; const l = L[i], r = D[i];
    for (let j = 0; j < 8; j++) { low[j] += (((v[j] - sum) * keep[j]) - low[j]) * k; lines[j][at[j]] = low[j] + (j & 1 ? r : l) * .35; if (++at[j] === long[j]) at[j] = 0; }
    L[i] = l * dry + (v[0] - v[2] + v[4] - v[6]) * wet; D[i] = r * dry + (v[1] - v[3] + v[5] - v[7]) * wet;
  }
  return channels;
}
/** Works something out at half the rate, where that is enough, and fills in between. */
export function halved(rate, make) { return make(rate / 2).map(d => { const out = new Float32Array(d.length * 2); for (let i = 0; i < d.length; i++) { const a = d[i], b = d[(i + 1) % d.length], c = d[(i + 2) % d.length], z = d[(i || d.length) - 1]; out[2 * i] = a; out[2 * i + 1] = (9 * (a + b) - z - c) / 16; } return out; }); }
