// Every timbre in the game, worked out by arithmetic: nothing recorded, nothing downloaded. The instruments are made here;
// what is struck or broken comes from things.js, voices from throats.js, water and wind from beds.js, oars from strokes.js.
// Pure functions of (rate, hz), so they run in a worker (maker.js) and can be tested without a browser.
// Each returns one or two Float32Arrays that start and end at zero, so a note can never click.
import { clamp, mulberry, smooth } from "../maths.js";
import * as B from "./beds.js";
import * as O from "./strokes.js";
import * as T from "./things.js";
import * as V from "./throats.js";
import { struck } from "./things.js";
import { Filter, TAU, finish, hertz, ring, seconds, wander } from "./tools.js";
export { hertz };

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
/** Her: nearly a pure tone, with a little breath in it. The same in every world. */
export function herVoice(rate, hz) {
  const length = 3.4, R = mulberry(213 + Math.round(hz)), out = seconds(rate, length), near = new Filter(rate), high = new Filter(rate), slow = wander(R, rate, 5), over = [1, .13, .03]; let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, a = smooth(0, .16, t) * (t < .8 ? 1 : Math.exp(-(t - .8) * 1.6)), v = 5 * smooth(.35, 1.1, t) * Math.sin(TAU * (4.4 + .5 * slow()) * t), scoop = -28 * Math.exp(-t / .045);
    p += TAU * hz * 2 ** ((v + scoop) / 1200) / rate; let y = 0; for (let k = 0; k < over.length; k++) y += over[k] * (k ? a ** (k * .7) : 1) * Math.sin(p * (k + 1));
    const w = R() * 2 - 1; near.run(w, hz, 5); high.run(w, hz * 2.4, 1.1); out[i] = a * (y + .16 * (near.band * 1.5 + high.band * .20) * (.7 + .6 * Math.exp(-t / .08)));
  }
  return finish([out], rate, { rise: .004, fall: .35 });
}
/**
 * A wooden flute. First there is only breath; then the tone finds itself, from a little below. Low notes lean on their
 * octave, as they do on a real one. It holds still for half a second before it begins to sway, and the swaying is in the
 * breath, so it is heard as light and shade more than as pitch.
 */
export function flute(rate, hz, { length = 2.9 } = {}) {
  const R = mulberry(71 + Math.round(hz)), out = seconds(rate, length), low = smooth(620, 230, hz), over = [1, .20 + .55 * low, .10 + .26 * low, .05 + .09 * low, .02 + .05 * low, .012], own = new Filter(rate), lip = new Filter(rate), room = new Filter(rate), drift = wander(R, rate, 3), pace = wander(R, rate, 1.2), gust = wander(R, rate, 9); let p = 0, q = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, a = smooth(.012, .17, t) * (.86 + .14 * smooth(.1, .5, t)) * (t < .95 ? 1 : Math.exp(-(t - .95) * 1.75)), wind = smooth(0, .035, t) * Math.exp(-Math.max(0, t - .9) * 1.3); q += TAU * (4.7 + .7 * pace()) / rate; const sway = Math.sin(q) * smooth(.5, 1.35, t);
    p += TAU * hz * 2 ** ((6 * sway + 7 * (drift() - .5) - 38 * Math.exp(-t / .045)) / 1200) / rate; let y = 0; for (let k = 0; k < over.length && (k + 1) * hz < rate * .42; k++) y += over[k] * a ** (1 + .45 * k) * (1 + sway * (.07 + .10 * k)) * Math.sin(p * (k + 1));
    const w = R() * 2 - 1; own.run(w, hz, 7); lip.run(w, hz * 2.02 + 300, 1.3); room.run(w, 3300, .7); const puff = 1 + 2.4 * Math.exp(-t / .055);
    out[i] = y + wind * (1 + .22 * sway) * (.75 + .5 * gust()) * (own.band * .30 + lip.band * .075 * puff + room.band * .028 * puff);
  }
  return finish([out], rate, { rise: .003, fall: .45 });
}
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

// ---- everything there is, by name. at: the notes (or versions) that are made; notes in between are bent from the nearest.
const notes = (from, to, step = 5) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step), tuned = (at, make) => ({ at, make: (rate, n) => make(rate, hertz(n)) }), kinds = (count, make) => ({ at: Array.from({ length: count }, (_, i) => i), make, free: true });
const PAD = [38, 50, 62, 74], hung = (parts, o) => (r, hz) => struck(r, hz, parts, o);
export const KIT = {
  harp: tuned(notes(38, 88), (r, hz) => pluck(r, hz, { bright: .42, fade: 2.4, length: 1.45, body: .55 })),
  lute: tuned(notes(38, 78), (r, hz) => pluck(r, hz, { bright: .2, fade: 1.8, length: 1.5, body: .8, pick: .3, key: 2 })),
  stringBass: tuned(notes(28, 52), (r, hz) => pluck(r, hz, { bright: .12, fade: 1.3, length: .95, body: .3, pick: .4, key: 3 })),
  marimba: tuned(notes(43, 93), hung([[1, 1, 1.3], [3.93, .20, .32], [9.4, .05, .09]], { length: .95, knock: .22, knockHz: 650 })),
  vibes: tuned(notes(55, 95), hung([[1, 1, 3.4], [4.0, .13, 1.2], [10.1, .03, .2]], { length: 1.75, knock: .07, shake: .22, rise: .004 })),
  bells: tuned(notes(60, 96), hung([[1, 1, 2.4], [2.0, .3, 1.5], [3.01, .16, .8], [4.17, .09, .5], [5.43, .05, .3]], { length: 1.1, knock: .05, knockHz: 2000, rise: .003 })),
  glass: tuned(notes(60, 96, 6), hung([[1, .8, 6.5], [1.0035, .5, 6], [2.0, .13, 4], [2.76, .12, 2.6], [5.4, .035, 1]], { length: 3.4, rise: .006 })),
  tick: tuned(notes(80, 98, 6), (r, hz) => T.needle(r, hz, { length: .34, short: .16 })), needle: tuned(notes(70, 100, 6), T.needle),
  bell: tuned(notes(48, 84, 6), T.bell), sunk: tuned(notes(40, 70, 6), (r, hz) => T.bell(r, hz, { thick: 1, length: 6.5, key: 2 })), glow: tuned(notes(45, 87, 6), T.glow), piano: tuned(notes(52, 88, 6), T.piano), soprano: tuned(notes(66, 86, 4), V.soprano), toad: tuned([76, 82, 88], V.toad), rim: tuned(notes(66, 90, 6), T.rim), close: tuned([38, 45, 52], (r, hz) => low(r, hz, { length: 1.5, lean: .03, over: [[1, 1, 1.15], [2, .34, .7], [3, .06, .35]], push: .7 })),
  flute: tuned(notes(52, 82), flute), her: tuned(notes(55, 90), herVoice),
  round: tuned(notes(26, 56), (r, hz) => low(r, hz, { length: 2 })),
  sink: tuned(notes(26, 50), (r, hz) => low(r, hz, { length: 3.2, lean: .085, over: [[1, 1, 5], [2, .3, 2.6], [3, .07, 1.2]], push: .8 })),
  strings: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => k ** -1.55 / (1 + (hz / 1500) ** 2), width: 26 }) },
  open: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => (k % 2 ? 1 : .55) * k ** -1.7 / (1 + (hz / 2100) ** 2), width: 17, key: 2 }) },
  dark: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => k ** -2.4 / (1 + (hz / 800) ** 2), width: 38, air: .5, key: 3 }) },
  reeds: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => (k % 2 ? 1 : .7) * k ** -1.05 / (1 + (hz / 1300) ** 2.4), width: 13, most: 24, key: 4 }) },
  ice: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => ([0, 1, .32, .05, .12, 0, .04][k] ?? 0) / (1 + (hz / 2600) ** 2), width: 9, air: .25, key: 5 }) },
  wide: { at: PAD, make: (r, n) => pad(r, hertz(n), { over: (k, hz) => k ** -1.9 / (1 + (hz / 1100) ** 2), width: 46, air: .7, key: 6 }) },
  drum: kinds(3, (r, v) => skin(r, { from: 118 - v * 8, to: 63 - v * 4, fade: .85, slap: .10, slapHz: 260, length: 1, rise: .006, key: v + 1 })),
  hand: kinds(3, (r, v) => skin(r, { from: 210 + v * 25, to: 128 + v * 16, drop: .03, fade: .34, slap: .2, slapHz: 700, length: .5, key: v + 7 })),
  taiko: kinds(3, T.taiko), plates: kinds(3, T.plates), wood: kinds(3, O.wood), shake: kinds(3, O.shake),
  dip: kinds(5, O.dip), rush: kinds(4, O.rush), lift: kinds(5, O.lift), bite: kinds(4, O.bite), runners: kinds(3, O.runners), wing: kinds(4, O.wing), under: kinds(4, O.under), tap: kinds(4, O.tap), puff: kinds(3, O.puff), surge: kinds(3, O.surge),
  plunge: kinds(3, T.plunge), drip: kinds(4, T.drip), crack: kinds(4, T.crack), shatter: kinds(2, T.shatter), icefall: kinds(3, T.icefall), scratch: kinds(3, T.scratch), hoof: kinds(4, T.hoof), herd: kinds(1, T.herd), avalanche: kinds(1, T.avalanche), thunder: kinds(4, T.thunder), groan: kinds(3, O.groan),
  flame: kinds(3, T.flame), burner: kinds(3, T.burner), roar: kinds(3, T.roar), cloth: kinds(3, T.cloth), creak: kinds(4, T.creak), latch: kinds(3, T.latch), wings: kinds(4, T.wings), sift: kinds(3, T.sift), clonk: kinds(3, T.clonk), pop: kinds(4, T.pop), moths: kinds(3, O.moths),
  launch: kinds(3, T.launch), firework: kinds(4, T.firework), snap: kinds(1, T.snap), sigh: kinds(1, T.sigh), slip: kinds(3, T.slip), tide: kinds(1, T.tide), howl: kinds(3, T.howl), jaws: kinds(3, T.jaws),
  owl: kinds(3, V.owl), goat: kinds(3, V.goat), snort: kinds(3, V.snort), crane: kinds(3, V.crane), whale: kinds(4, V.whale), clicks: kinds(3, V.clicks),
  cheer: kinds(3, (r, v) => V.cheer(r, { key: 5 + v, whistles: v })), claps: kinds(3, (r, v) => V.cheer(r, { length: 3.2, shouts: 4, claps: 34, whistles: 0, roar: .05, hard: 6, key: 9 + v })),
  water: kinds(1, r => B.water(r)), brook: kinds(1, r => B.water(r, { rush: 560, ripple: 1300, bubbles: 26, key: 2 })), canal: kinds(1, r => B.water(r, { rush: 300, ripple: 620, bubbles: 9, key: 3 })), hull: kinds(1, B.hull),
  forest: kinds(1, B.forest), below: kinds(1, B.below), falls: kinds(1, B.falls), weir: kinds(1, B.weir), rain: kinds(1, B.rain), hooves: kinds(1, B.hooves), nothing: kinds(1, B.nothing), crowd: kinds(1, r => V.crowd(r)),
  snow: kinds(1, r => B.air(r, { low: 210, high: 480, moan: .22, hiss: .30, gusts: .6, speed: .3 })), gale: kinds(1, r => B.air(r, { low: 300, high: 1000, moan: .75, hiss: .12, gusts: .55, speed: .42, key: 2 })),
};
/** Loops: they begin again where they end. */
export const LOOPS = new Set(["strings", "open", "dark", "reeds", "ice", "wide", "water", "brook", "canal", "hull", "forest", "below", "falls", "weir", "rain", "hooves", "nothing", "crowd", "snow", "gale"]);
/** Voices and winds that slide between notes: never over somebody else's music. */
export const VOICED = new Set(["owl", "goat", "whale", "groan", "howl", "crane", "clonk"]);
/** The two rooms everything sounds in: noise that fades, its brightness first. */
export function room(rate, { length = 2.4, dark = 2600, early = .4, key = 1 } = {}) {
  const n = Math.round(rate * length);
  return [1, 2].map(ch => {
    const R = mulberry(key * 900 + ch), d = new Float32Array(n), f = new Filter(rate), g = new Filter(rate); let sum = 0;
    for (let i = 0; i < n; i++) { const t = i / n, x = f.run((R() * 2 - 1) * (i < rate * .012 ? i / (rate * .012) * early : 1), dark * Math.exp(-2.6 * t) + 260, .6); g.run(x, 95, .6); d[i] = g.high * Math.exp(-6.2 * t) * smooth(1, .85, t); sum += d[i] ** 2; }
    for (let i = 0; i < n; i++) d[i] /= Math.sqrt(sum); return d;
  });
}
