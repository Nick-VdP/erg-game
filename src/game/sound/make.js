// Every timbre in the game, worked out by arithmetic: nothing recorded, nothing downloaded.
// Pure functions of (rate, hz), so they run in a worker (maker.js) and can be tested without a browser.
// Each returns one or two Float32Arrays that start and end at zero, so a note can never click.
import { clamp, mulberry, smooth } from "../maths.js";

export const hertz = midi => 440 * 2 ** ((midi - 69) / 12);
const TAU = Math.PI * 2, seconds = (rate, s) => new Float32Array(Math.ceil(rate * s));

// ---- tools
/** Soft edges, no offset, and the same peak for everything. */
function finish(channels, rate, { rise = .002, fall = .05, peak = 1, level = true } = {}) {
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
function ring(out, rate, hz, level, fade, start = 0, phase = 0) {
  if (hz > rate * .45) return;
  const w = TAU * hz / rate, r = Math.exp(-6.908 / (fade * rate)), c = 2 * r * Math.cos(w), rr = r * r;
  let y1 = level * Math.sin(phase - w) / r, y2 = level * Math.sin(phase - 2 * w) / rr;
  const end = Math.min(out.length, start + Math.ceil(fade * 1.3 * rate));
  for (let i = start; i < end; i++) { const y = c * y1 - rr * y2; out[i] += y; y2 = y1; y1 = y; }
}
/** A moving two-pole filter: low, band and high at once. */
class Filter {
  constructor(rate) { this.rate = rate; this.a = this.b = 0; }
  run(x, hz, q = .7) {
    const g = Math.tan(Math.PI * Math.min(hz, this.rate * .45) / this.rate), k = 1 / q, h = 1 / (1 + g * (g + k));
    const band = h * (this.a + g * (x - this.b)), low = this.b + g * band;
    this.a = 2 * band - this.a; this.b = 2 * low - this.b; this.low = low; this.band = band * k; this.high = x - k * band - low;
    return low;
  }
}
const pink = R => { let a = 0, b = 0, c = 0; return () => { const w = R() * 2 - 1; a = .99765 * a + w * .0990460; b = .96300 * b + w * .2965164; c = .57 * c + w * 1.0526913; return (a + b + c + w * .1848) * .22; }; };
/** A value that wanders between 0 and 1, about `speed` times a second. */
const wander = (R, rate, speed) => { let from = R(), to = R(), t = 0; const step = speed / rate; return () => { if ((t += step) >= 1) { t -= 1; from = to; to = R(); } return from + (to - from) * t * t * (3 - 2 * t); }; };
/** Makes the end run into the beginning. fill(i, n) must have been asked for n + over samples. */
function loop(d, over) { const n = d.length - over; for (let i = 0; i < over; i++) { const k = i / over; d[i] = d[i] * Math.sqrt(k) + d[n + i] * Math.sqrt(1 - k); } return d.slice(0, n); }
/** A short falling or rising blip, as a drop or a bubble makes. */
function blip(out, rate, start, hz, to, length, level) {
  const n = Math.min(out.length - start, Math.round(length * rate)); let p = 0;
  for (let i = 0; i < n; i++) { const k = i / n; p += TAU * (hz + (to - hz) * k) / rate; out[start + i] += Math.sin(p) * level * Math.min(1, i / (rate * .003)) * (1 - k) ** 2.2; }
}

// ---- strings, bars, bells and glass
/** A plucked string: a burst of noise going round and round in a loop as long as the note, losing its brightness first. */
export function pluck(rate, hz, { bright = .5, fade = 3, pick = .18, length = 2.6, body = .5, key = 1 } = {}) {
  const R = mulberry(key * 977 + Math.round(hz)), out = seconds(rate, length), dull = clamp(.5 - .32 * bright, .05, .5), period = rate / hz - dull;
  const whole = Math.floor(period - .1), rest = period - whole, all = (1 - rest) / (1 + rest), keep = 10 ** (-3 / (hz * fade)), line = new Float64Array(whole);
  let low = 0; const soft = clamp(.12 + bright * .5 + hz / 2600, 0, .95), burst = new Float64Array(whole);
  for (let i = 0; i < whole; i++) { low += ((R() * 2 - 1) - low) * soft; burst[i] = low; }
  let mean = 0; for (const v of burst) mean += v; mean /= whole;
  const at = Math.round(whole * pick); for (let i = 0; i < whole; i++) line[i] = (burst[i] - mean) - (burst[(i + whole - at) % whole] - mean) * .9;
  let last = 0, x1 = 0, y1 = 0; const wood = new Filter(rate), deep = new Filter(rate), lid = new Filter(rate);
  for (let i = 0, p = 0; i < out.length; i++) {
    const x = line[p], bent = (1 - dull) * x + dull * last; last = x;
    const y = all * bent + x1 - all * y1; x1 = bent; y1 = y; line[p] = y * keep; if (++p === whole) p = 0;
    wood.run(x, 230, 2.2); deep.run(x, 112, 2.6); out[i] = lid.run(x + body * (wood.band * .9 + deep.band * .7), 1200 + 3800 * bright + hz * 2, .6);
  }
  return finish([out], rate, { rise: .0025, fall: length * .24 });
}
/** Bars, bells, glasses: a handful of tones, each with its own pitch, strength and fade. */
export function struck(rate, hz, parts, { length = 2, knock = 0, knockHz = 900, rise = .002, shake = 0, key = 1 } = {}) {
  const R = mulberry(key * 131 + Math.round(hz)), out = seconds(rate, length);
  for (const [ratio, level, fade] of parts) ring(out, rate, hz * ratio, level, Math.min(fade, length * 1.6), 0, R() * .6);
  if (knock) { const f = new Filter(rate), n = Math.round(rate * .05); for (let i = 0; i < n; i++) { f.run(R() * 2 - 1, knockHz, .9); out[i] += f.band * knock * Math.exp(-i / (rate * .007)); } }
  if (shake) for (let i = 0; i < out.length; i++) out[i] *= 1 - shake * (.5 - .5 * Math.cos(TAU * 4.6 * i / rate));
  return finish([out], rate, { rise, fall: Math.min(.6, length * .3) });
}
/** A breath through wood: a pure tone in a stream of air. */
export function breath(rate, hz, { length = 2.6, air = .5, rise = .11, hold = .45, over = [1, .22, .09, .03], shiver = 7, key = 1 } = {}) {
  const R = mulberry(key * 71 + Math.round(hz)), out = seconds(rate, length), near = new Filter(rate), high = new Filter(rate), slow = wander(R, rate, 5); let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, a = smooth(0, rise, t) * (t < hold ? 1 : Math.exp(-(t - hold) * 2.6 / (length - hold) * 1.6)), v = shiver * smooth(.35, 1.1, t) * Math.sin(TAU * (4.4 + .5 * slow()) * t), scoop = -28 * Math.exp(-t / .045);
    p += TAU * hz * 2 ** ((v + scoop) / 1200) / rate; let y = 0; for (let k = 0; k < over.length; k++) y += over[k] * (k ? a ** (k * .7) : 1) * Math.sin(p * (k + 1));
    const w = R() * 2 - 1; near.run(w, hz, 5); high.run(w, hz * 2.4, 1.1);
    out[i] = a * (y + air * (near.band * 1.5 + high.band * .20) * (.7 + .6 * Math.exp(-t / .08)));
  }
  return finish([out], rate, { rise: .004, fall: .35 });
}
/** Her: nearly a pure tone, with a little breath in it. The same in every world. */
export const herVoice = (rate, hz) => breath(rate, hz, { length: 3.4, air: .16, rise: .16, hold: .8, over: [1, .13, .03], shiver: 5, key: 3 });
/** The weight of the pull: a round low note that leans in instead of hitting. */
export function low(rate, hz, { length = 2.4, lean = .02, over = [[1, 1, 2.6], [2, .42, 1.3], [3, .16, .7], [4, .05, .4]], push = 1.2 } = {}) {
  const out = seconds(rate, length); for (const [n, level, fade] of over) ring(out, rate, hz * n, level, fade);
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * push);
  return finish([out], rate, { rise: lean, fall: .5 });
}
/** Skins: a tone that drops as it is struck, and a little of the hand or stick. */
export function skin(rate, { from = 120, to = 58, drop = .05, fade = .8, slap = .15, slapHz = 500, length = 1.2, rise = .003, key = 1 } = {}) {
  const R = mulberry(key * 53), out = seconds(rate, length), f = new Filter(rate); let p = 0;
  for (let i = 0; i < out.length; i++) { const t = i / rate; p += TAU * (to + (from - to) * Math.exp(-t / drop)) / rate; f.run(R() * 2 - 1, slapHz, .8); out[i] = Math.sin(p) * Math.exp(-6.9 * t / fade) + f.band * slap * Math.exp(-t / .018); }
  return finish([out], rate, { rise, fall: .2 });
}

// ---- pads: many players on one note, in a loop with no seam
function spin(re, im) {        // the fast Fourier transform, in place
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, wr = Math.cos(TAU / size), wi = Math.sin(TAU / size);
    for (let s = 0; s < n; s += size) { let cr = 1, ci = 0; for (let k = 0; k < half; k++) { const a = s + k, b = a + half, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}
/** over(n, hz) is how strong overtone n is; width (in cents) is how far the players are apart. */
export function pad(rate, hz, { over = n => n ** -2, width = 30, air = 0, most = 40, size = 2 ** 18, key = 1 } = {}) {
  const R = mulberry(key * 311 + Math.round(hz)), re = new Float64Array(size), im = new Float64Array(size), L = new Float64Array(size / 2), bin = rate / size;
  for (let n = 1; n <= most && n * hz < rate * .4; n++) {
    const level = over(n, n * hz); if (level < 1e-5) continue;
    const mid = n * hz / bin, wide = Math.max(.6, (2 ** (width / 1200) - 1) * mid);
    for (let k = Math.max(1, Math.floor(mid - wide * 4)); k <= mid + wide * 4; k++) L[k] += level * Math.exp(-(((k - mid) / wide) ** 2)) / Math.sqrt(wide);
  }
  if (air) for (let k = Math.floor(180 / bin); k < 5000 / bin; k++) L[k] += air * .012 / (1 + k * bin / 700);
  for (let k = 1; k < size / 2; k++) {
    if (!L[k]) continue;
    // left and right get their own chance, except far down, where both ears should hear the same
    const a = R() * TAU, far = smooth(90, 260, k * bin), b = a + (R() - .5) * TAU * far, lr = L[k] * Math.cos(a), li = L[k] * Math.sin(a), rr = L[k] * Math.cos(b), ri = L[k] * Math.sin(b);
    re[k] = lr - ri; im[k] = li + rr; re[size - k] = lr + ri; im[size - k] = rr - li;
  }
  spin(re, im);
  const l = new Float32Array(size), r = new Float32Array(size); let sum = 0; for (let i = 0; i < size; i++) sum += re[i] ** 2 + im[i] ** 2;
  const gain = .22 / Math.sqrt(sum / size / 2); for (let i = 0; i < size; i++) { l[i] = re[i] * gain; r[i] = im[i] * gain; }
  return [l, r];
}

// ---- water, air, people
/** Running water: a far rush, ripples nearby, and bubbles. */
export function water(rate, { length = 9, rush = 420, ripple = 900, bubbles = 16, key = 1 } = {}) {
  const over = Math.round(rate * 1.2), n = Math.round(rate * length) + over;
  return finish([1, 2].map(ch => {
    const R = mulberry(key * 100 + ch), noise = pink(R), d = new Float32Array(n), a = new Filter(rate), b = new Filter(rate), c = new Filter(rate), tide = wander(R, rate, .6), lap = wander(R, rate, 5), lap2 = wander(R, rate, 9);
    for (let i = 0; i < n; i++) { const x = noise(), l = lap(), m = lap2(); a.run(x, rush, .5); b.run(x, ripple * (.7 + .6 * l), 1.4); c.run(x, ripple * 1.9 * (.8 + .5 * m), 1.8); d[i] = a.low * (.75 + .5 * tide()) * 1.6 + b.band * l * l * .9 + c.band * m * m * .35; }
    for (let i = 0; i < bubbles * length; i++) { const hz = 320 * 2 ** (R() * 2.1); blip(d, rate, Math.floor(R() * (n - rate * .1)), hz, hz * (1.1 + R() * .5), .02 + R() * .05, .05 + .16 * R() ** 3); }
    return loop(d, over);
  }), rate, { rise: 0, fall: 0, peak: .8 });
}
/** Moving air: low, soft, with a note in it that wanders and never settles. */
export function air(rate, { length = 12, low = 260, high = 620, whistle = .5, key = 1 } = {}) {
  const over = Math.round(rate * 2), n = Math.round(rate * length) + over;
  return finish([1, 2].map(ch => {
    const R = mulberry(key * 200 + ch), noise = pink(R), d = new Float32Array(n), a = new Filter(rate), b = new Filter(rate), gust = wander(R, rate, .35), turn = wander(R, rate, .5), fine = wander(R, rate, 2.5);
    for (let i = 0; i < n; i++) { const x = noise(), g = gust(); a.run(x, low * (.7 + .8 * g), .6); b.run(x, low + (high - low) * turn(), 3); d[i] = a.low * (.6 + .7 * g) * 1.7 + b.band * whistle * g * (.6 + .4 * fine()); }
    return loop(d, over);
  }), rate, { rise: 0, fall: 0, peak: .8 });
}
export function falls(rate) {
  const length = 8, over = Math.round(rate * 1.5), n = Math.round(rate * length) + over;
  return finish([1, 2].map(ch => {
    const R = mulberry(300 + ch), noise = pink(R), d = new Float32Array(n), a = new Filter(rate), b = new Filter(rate), swell = wander(R, rate, .8), grain = wander(R, rate, 14);
    for (let i = 0; i < n; i++) { const x = noise(); a.run(x, 170, .7); b.run(x, 1500, .5); d[i] = a.low * 2.2 * (.8 + .4 * swell()) + b.low * .8 * (.75 + .5 * grain()); }
    return loop(d, over);
  }), rate, { rise: 0, fall: 0, peak: .8 });
}
const VOWELS = [[620, 1150], [460, 1500], [400, 850], [560, 960], [380, 1700]];
/** Many people, far enough away that no word is left. cheer: all of them on one rising "oh". */
export function crowd(rate, { length = 10, people = 15, cheer = false, key = 1 } = {}) {
  const over = cheer ? 0 : Math.round(rate * 1.5), n = Math.round(rate * length) + over, out = [new Float32Array(n), new Float32Array(n)];
  for (let who = 0; who < people; who++) {
    const R = mulberry(key * 400 + who), base = 95 + 150 * R(), pan = .15 + .7 * R(), f1 = new Filter(rate), f2 = new Filter(rate), hush = new Filter(rate), start = cheer ? R() * .45 : 0, level = .4 + .6 * R();
    let p = R(), a = 0, want = 0, v = VOWELS[0], h1 = 500, h2 = 1200, left = 0, pitch = base;
    for (let i = 0; i < n; i++) {
      if (--left <= 0) { left = rate * (.09 + R() * .2); want = cheer ? 1 : R() < .62 ? .3 + .7 * R() : 0; v = VOWELS[Math.floor(R() * VOWELS.length)]; pitch = base * (cheer ? 1.4 : .9 + .3 * R()); }
      const t = i / rate, shape = cheer ? smooth(start, start + .3, t) * smooth(length - .1, .9 + start, t) : 1; a += (want - a) * 18 / rate; h1 += ((cheer ? 560 : v[0]) - h1) * 14 / rate; h2 += ((cheer ? 980 : v[1]) - h2) * 14 / rate;
      p += pitch * (cheer ? 1 + .35 * smooth(0, .5, t - start) - .25 * smooth(.6, length, t) : 1) / rate; if (p > 1) p -= 1;
      const x = (p * 2 - 1) * .5 + (R() - .5) * .25; f1.run(x, h1, 6); f2.run(x, h2, 7); const y = hush.run(f1.band + f2.band * .5, 1500, .6) * a * shape * level;
      out[0][i] += y * Math.cos(pan * Math.PI / 2); out[1][i] += y * Math.sin(pan * Math.PI / 2);
    }
  }
  return finish(cheer ? out : out.map(d => loop(d, over)), rate, cheer ? { rise: .05, fall: .4 } : { rise: 0, fall: 0, peak: .8 });
}

// ---- one-off sounds. Each has a few versions, so the same splash never comes twice in a row.
const shaped = (rate, length, key, fill, edges) => { const R = mulberry(key), d = seconds(rate, length); fill(d, R); return finish([d], rate, edges); };
/** The blades go in: something soft and heavy, and a little spray. */
const dip = (rate, v) => shaped(rate, .5, 500 + v, (d, R) => {
  const a = new Filter(rate), b = new Filter(rate);
  for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1; a.run(x, 900 * Math.exp(-t / .07) + 240, 1); b.run(x, 1900 + v * 200, .8); d[i] = a.band * 1.5 * Math.exp(-t / .06) + b.band * .32 * smooth(0, .03, t) * Math.exp(-t / .09); }
  blip(d, rate, Math.floor(rate * .012), 210 + v * 14, 105, .11, .55); for (let i = 0; i < 5; i++) { const hz = 420 + R() * 500; blip(d, rate, Math.floor(rate * (.05 + R() * .25)), hz, hz * 1.4, .03, .16 * R()); }
}, { rise: .006, fall: .15 });
/** The boat is pulled through the water: a rush that swells and lets go. */
const rush = (rate, v) => shaped(rate, 1.5, 520 + v, (d, R) => {
  const noise = pink(R), a = new Filter(rate), b = new Filter(rate), churn = wander(R, rate, 17);
  for (let i = 0; i < d.length; i++) { const t = i / rate, k = t / 1.5, e = smooth(0, .3, t) * (1 - smooth(.55, 1.45, t)), x = noise(); a.run(x, 330 + 620 * smooth(0, .8, t), .8); b.run(x, 1500, .8); d[i] = e * (a.band * 1.4 + b.band * .35 * churn()) * (.7 + .5 * churn()) * (1 - .2 * k); }
}, { rise: .02, fall: .3 });
/** The blades come out: a light splash, then drops. */
const lift = (rate, v) => shaped(rate, 1.1, 540 + v, (d, R) => {
  const a = new Filter(rate), b = new Filter(rate);
  for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1; a.run(x, 1500 - 700 * smooth(0, .2, t), .9); b.run(x, 3200, .7); d[i] = (a.band * .8 + b.band * .22) * smooth(0, .02, t) * Math.exp(-t / .075); }
  for (let i = 0; i < 7; i++) { const at = .12 + R() * .75, hz = 700 + R() * 900; blip(d, rate, Math.floor(rate * at), hz, hz * (1.2 + R() * .4), .025 + R() * .02, .28 * R() * (1 - at * .6)); }
}, { rise: .008, fall: .2 });
/** On ice: a pole that bites, and the runners' long hiss. */
const bite = (rate, v) => shaped(rate, .45, 560 + v, (d, R) => { const a = new Filter(rate), b = new Filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1, grit = R() < .02 ? 3 : .4; a.run(x * grit, 1250, 1.2); b.run(x, 260, 1.5); d[i] = a.band * Math.exp(-t / .05) + b.band * 1.4 * Math.exp(-t / .035); } }, { rise: .004, fall: .1 });
const runners = (rate, v) => shaped(rate, 2.2, 580 + v, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate), rough = wander(R, rate, 24); for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(), e = smooth(0, .25, t) * Math.exp(-t / .75); a.run(x, 1700 - 500 * t, .8); b.run(x, 420, .9); d[i] = e * (a.band * .55 * (.6 + .5 * rough()) + b.band * .8); } }, { rise: .02, fall: .4 });
/** In the air: a wing-beat. */
const wing = (rate, v) => shaped(rate, 1.2, 600 + v, (d, R) => { const noise = pink(R), a = new Filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate; a.run(noise(), 190 + 420 * smooth(0, .3, t) * (1 - smooth(.3, 1.1, t)), 1.1); d[i] = a.band * smooth(0, .28, t) * (1 - smooth(.35, 1.15, t)); } }, { rise: .02, fall: .3 });
/** Under water: only the thump and the bubbles are left. */
const under = (rate, v) => shaped(rate, 1.3, 620 + v, (d, R) => { const noise = pink(R), a = new Filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate; a.run(noise(), 240, .9); d[i] = a.low * 1.6 * smooth(0, .1, t) * Math.exp(-t / .3); } for (let i = 0; i < 12; i++) { const at = .1 + R() ** 1.5 * .9, hz = 160 + R() * 320; blip(d, rate, Math.floor(rate * at), hz, hz * 1.5, .05, .22 * R()); } }, { rise: .02, fall: .3 });
/** Dull wood: short enough to have no note. Safe over anyone's music. */
const tap = (rate, v) => shaped(rate, .12, 640 + v, (d, R) => { const a = new Filter(rate), hz = 520 + v * 170; for (let i = 0; i < d.length; i++) { const t = i / rate; a.run(R() * 2 - 1, hz, 1.6); d[i] = a.band * Math.exp(-t / .014); } }, { rise: .002, fall: .04 });
/** A puff of fine spray. */
const puff = (rate, v) => shaped(rate, .5, 660 + v, (d, R) => { const a = new Filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate; a.run(R() * 2 - 1, 2300 + v * 700 - 900 * t, .8); d[i] = a.band * smooth(0, .035, t) * Math.exp(-t / .09); } }, { rise: .008, fall: .15 });
/** A long breath of air that opens up, for the boost. */
const surge = (rate, v) => shaped(rate, 2.6, 680 + v, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(), up = smooth(0, .55, t), e = smooth(0, .5, t) * Math.exp(-Math.max(0, t - .5) / .6); a.run(x, 220 + 1500 * up * Math.exp(-Math.max(0, t - .55) / .8), .9); b.run(x, 120, .8); d[i] = e * (a.band + b.low * 1.4); } }, { rise: .02, fall: .6 });
const wood = (rate, v) => struck(rate, [392, 330, 440][v % 3], [[1, 1, .13], [2.7, .35, .06], [5.1, .1, .03]], { length: .35, knock: .5, knockHz: 700, key: v });
const shake = (rate, v) => shaped(rate, .16, 700 + v, (d, R) => { const a = new Filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate; a.run(R() * 2 - 1, 4300 + 500 * v, 1.1); d[i] = a.band * smooth(0, .022, t) * Math.exp(-t / .028); } }, { rise: .006, fall: .05 });
const moths = (rate, v) => shaped(rate, 1.7, 720 + v, (d, R) => { const wings = Array.from({ length: 5 }, () => ({ at: R() * .7, hz: 17 + R() * 15, f: new Filter(rate), tone: 700 + R() * 1500, p: R() })); for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1; let y = 0; for (const w of wings) { w.p += w.hz / rate; w.f.run(x, w.tone, 1.3); y += w.f.band * Math.max(0, Math.sin(w.p * TAU)) ** 3 * smooth(w.at, w.at + .15, t) * (1 - smooth(w.at + .5, w.at + .95, t)); } d[i] = y; } }, { rise: .01, fall: .2 });
const thunder = (rate, v) => shaped(rate, 7, 740 + v, (d, R) => {
  const noise = pink(R), a = new Filter(rate), b = new Filter(rate), rolls = Array.from({ length: 7 }, (_, i) => [i ? .25 + R() * 3.4 : .05, i ? .25 + .75 * R() : 1, .25 + R() * .6]), grain = wander(R, rate, 11);
  for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(); let e = 0; for (const [at, k, fade] of rolls) if (t > at) e += k * smooth(at, at + .07, t) * Math.exp(-(t - at) / fade); a.run(x, 60 + 330 * Math.exp(-t / 1.1), .7); b.run(a.low, 700, .5); d[i] = b.low * e * (.55 + .8 * grain()); }
}, { rise: .03, fall: 1.5 });
/** Lake ice: the high part of the crack travels faster, so it arrives first and falls. Then the whole sheet booms. */
const crack = (rate, v) => shaped(rate, 2.6, 760 + v, (d, R) => {
  const noise = pink(R), a = new Filter(rate); let p = 0;
  for (let i = 0; i < d.length; i++) { const t = i / rate, hz = 150 + 1500 / (1 + t * (26 + v * 9)); p += TAU * hz / rate; a.run(noise(), 130, .8); d[i] = Math.sin(p + 2.2 * Math.sin(p * 1.51)) * .5 * Math.exp(-t / .13) * smooth(0, .004, t) + a.low * 1.3 * smooth(.02, .09, t) * Math.exp(-t / .5); }
  for (let i = 0; i < 9; i++) { const at = Math.floor(rate * (R() ** 2 * .5)), k = .5 * R(), f = new Filter(rate); for (let j = 0; j < rate * .02 && at + j < d.length; j++) { f.run(R() * 2 - 1, 1700, 1.2); d[at + j] += f.band * k * Math.exp(-j / (rate * .003)); } }
}, { rise: .003, fall: .6 });
/** A long call that bends, heard through a lot of water. */
const whale = (rate, v) => shaped(rate, 5.5, 780 + v, (d, R) => {
  const path = [[0, 146], [1.1, 220], [2.4, 196], [3.6, 294], [5.5, 262]], other = [[0, 220], [.9, 196], [2.2, 247], [3.8, 147], [5.5, 131]], third = [[0, 98], [2, 110], [3.4, 165], [4.4, 147], [5.5, 147]], line = [path, other, third][v % 3], a = new Filter(rate); let p = 0;
  for (let i = 0; i < d.length; i++) { const t = i / rate; let k = 1; while (k < line.length - 1 && t > line[k][0]) k++; const [t0, h0] = line[k - 1], [t1, h1] = line[k], hz = (h0 + (h1 - h0) * smooth(t0, t1, t)) * (1 + .006 * Math.sin(TAU * 5.2 * t) * smooth(.6, 2, t)); p += TAU * hz / rate; const y = Math.sin(p) + .32 * Math.sin(2 * p) + .14 * Math.sin(3 * p) + .05 * Math.sin(5 * p); d[i] = a.run(y, 420 + 260 * Math.sin(t * 1.3) ** 2, 1.2) * smooth(0, .9, t) * (1 - smooth(3.6, 5.4, t)); }
}, { rise: .02, fall: .5 });
const groan = (rate, v) => shaped(rate, 4, 800 + v, (d, R) => { const slow = wander(R, rate, 2.2), a = new Filter(rate); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; p += TAU * (52 + v * 9 + 16 * slow()) / rate; a.run(Math.sin(p) + .6 * Math.sin(p * 2.02) + .35 * Math.sin(p * 3.05) + (R() - .5) * .2, 260, 1); d[i] = a.low * smooth(0, 1.1, t) * (1 - smooth(1.8, 3.9, t)) * (.6 + .6 * slow()); } }, { rise: .02, fall: .5 });
const snap = rate => shaped(rate, 1.6, 820, (d, R) => { const a = new Filter(rate), b = new Filter(rate); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1; a.run(x, 1500, .9); p += TAU * (62 + 150 * Math.exp(-t / .05)) / rate; b.run(x, 500 * Math.exp(-t / .4) + 90, .8); d[i] = a.band * Math.exp(-t / .012) + Math.sin(p) * .9 * Math.exp(-t / .25) + b.band * .35 * Math.exp(-t / .4); } }, { rise: .003, fall: .5 });
const firework = (rate, v) => shaped(rate, 2.8, 840 + v, (d, R) => { const a = new Filter(rate), noise = pink(R); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; p += TAU * (48 + 70 * Math.exp(-t / .06)) / rate; a.run(noise(), 300 * Math.exp(-t / .2) + 90, .7); d[i] = (Math.sin(p) * .8 + a.low * 1.4) * Math.exp(-t / .28) * smooth(0, .012, t); } for (let i = 0; i < 60; i++) { const at = .35 + R() * 1.9, f = new Filter(rate), start = Math.floor(at * rate), k = .16 * R() * (1 - at / 2.6); for (let j = 0; j < rate * .012; j++) { f.run(R() * 2 - 1, 1500 + 900 * R(), 1); d[start + j] += f.band * k * Math.exp(-j / (rate * .002)); } } }, { rise: .006, fall: .4 });

// ---- everything there is, by name. at: the notes (or versions) that are made; notes in between are bent from the nearest.
const notes = (from, to, step = 5) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step), tuned = (at, make) => ({ at, make: (rate, n) => make(rate, hertz(n)) }), kinds = (count, make) => ({ at: Array.from({ length: count }, (_, i) => i), make, free: true });
const PAD = [38, 50, 62, 74];
export const KIT = {
  harp: tuned(notes(38, 88), (r, hz) => pluck(r, hz, { bright: .42, fade: 2.6, length: 1.75, body: .55 })),
  lute: tuned(notes(38, 78), (r, hz) => pluck(r, hz, { bright: .2, fade: 1.8, length: 1.5, body: .8, pick: .3, key: 2 })),
  stringBass: tuned(notes(28, 52), (r, hz) => pluck(r, hz, { bright: .12, fade: 1.3, length: 1.05, body: .3, pick: .4, key: 3 })),
  marimba: tuned(notes(43, 93), (r, hz) => struck(r, hz, [[1, 1, 1.3], [3.93, .20, .32], [9.4, .05, .09]], { length: 1.15, knock: .22, knockHz: 650 })),
  vibes: tuned(notes(55, 95), (r, hz) => struck(r, hz, [[1, 1, 3.4], [4.0, .13, 1.2], [10.1, .03, .2]], { length: 2, knock: .07, shake: .22, rise: .004 })),
  bells: tuned(notes(60, 96), (r, hz) => struck(r, hz, [[1, 1, 2.4], [2.0, .3, 1.5], [3.01, .16, .8], [4.17, .09, .5], [5.43, .05, .3]], { length: 1.35, knock: .05, knockHz: 2000, rise: .003 })),
  glass: tuned(notes(60, 96, 6), (r, hz) => struck(r, hz, [[1, .8, 6.5], [1.0035, .5, 6], [2.0, .13, 4], [2.76, .12, 2.6], [5.4, .035, 1]], { length: 4.4, rise: .006 })),
  flute: tuned(notes(52, 82), (r, hz) => breath(r, hz, { air: .55 })),
  her: tuned(notes(55, 90), herVoice),
  round: tuned(notes(26, 56), (r, hz) => low(r, hz)),
  sink: tuned(notes(26, 50), (r, hz) => low(r, hz, { length: 4, lean: .22, over: [[1, 1, 5], [2, .3, 2.6], [3, .07, 1.2]], push: .8 })),
  strings: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => k ** -1.55 / (1 + (hz / 1500) ** 2), width: 26 }) },
  open: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => (k % 2 ? 1 : .55) * k ** -1.7 / (1 + (hz / 2100) ** 2), width: 17, key: 2 }) },
  dark: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => k ** -2.4 / (1 + (hz / 800) ** 2), width: 38, air: .5, key: 3 }) },
  reeds: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => (k % 2 ? 1 : .7) * k ** -1.05 / (1 + (hz / 1300) ** 2.4), width: 13, most: 24, key: 4 }) },
  ice: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => ([0, 1, .32, .05, .12, 0, .04][k] ?? 0) / (1 + (hz / 2600) ** 2), width: 9, air: .25, key: 5 }) },
  wide: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => k ** -1.9 / (1 + (hz / 1100) ** 2), width: 46, air: .7, key: 6 }) },
  drum: kinds(3, (r, v) => skin(r, { from: 118 - v * 8, to: 63 - v * 4, fade: .85, slap: .10, slapHz: 260, length: 1, rise: .006, key: v + 1 })),
  hand: kinds(3, (r, v) => skin(r, { from: 210 + v * 25, to: 128 + v * 16, drop: .03, fade: .34, slap: .2, slapHz: 700, length: .5, key: v + 7 })),
  dip: kinds(4, dip), rush: kinds(3, rush), lift: kinds(4, lift), bite: kinds(3, bite), runners: kinds(2, runners), wing: kinds(3, wing), under: kinds(3, under),
  tap: kinds(4, tap), puff: kinds(3, puff), surge: kinds(1, surge), wood: kinds(3, wood), shake: kinds(3, shake), moths: kinds(2, moths), thunder: kinds(3, thunder), crack: kinds(3, crack), whale: kinds(3, whale), groan: kinds(2, groan), snap: kinds(1, snap), firework: kinds(2, firework),
  cheer: kinds(2, (r, v) => crowd(r, { length: 2.8, people: 18, cheer: true, key: 5 + v })),
  water: kinds(1, r => water(r)), brook: kinds(1, r => water(r, { rush: 560, ripple: 1300, bubbles: 26, key: 2 })), canal: kinds(1, r => water(r, { rush: 300, ripple: 620, bubbles: 9, key: 3 })),
  below: kinds(1, r => water(r, { rush: 120, ripple: 210, bubbles: 3, key: 4 })), air: kinds(1, r => air(r)), gale: kinds(1, r => air(r, { low: 330, high: 900, whistle: .8, key: 2 })), falls: kinds(1, falls), crowd: kinds(1, r => crowd(r)),
};
/** The two rooms everything sounds in: noise that fades, its brightness first. */
export function room(rate, { length = 2.4, dark = 2600, early = .4, key = 1 } = {}) {
  const n = Math.round(rate * length);
  return [1, 2].map(ch => {
    const R = mulberry(key * 900 + ch), d = new Float32Array(n), f = new Filter(rate), g = new Filter(rate); let sum = 0;
    for (let i = 0; i < n; i++) { const t = i / n, x = f.run((R() * 2 - 1) * (i < rate * .012 ? i / (rate * .012) * early : 1), dark * Math.exp(-2.6 * t) + 260, .6); g.run(x, 95, .6); d[i] = g.high * Math.exp(-6.2 * t) * smooth(1, .85, t); sum += d[i] ** 2; }
    for (let i = 0; i < n; i++) d[i] /= Math.sqrt(sum); return d;
  });
}
