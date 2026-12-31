// Things that are struck, broken, lit, torn, dropped or shaken. Each has several versions, so nothing comes twice in a row.
import { clamp, lerp, mulberry, smooth } from "../maths.js";
import { Filter, TAU, blip, finish, grain, pink, ring, seconds, shaped, wander } from "./tools.js";

// ---- metal, glass and ice that ring
/** Bars, bells, glasses: a handful of tones, each with its own pitch, strength and fade. */
export function struck(rate, hz, parts, { length = 2, knock = 0, knockHz = 900, rise = .002, shake = 0, key = 1 } = {}) {
  const R = mulberry(key * 131 + Math.round(hz)), out = seconds(rate, length);
  for (const [ratio, level, fade] of parts) ring(out, rate, hz * ratio, level, Math.min(fade, length * 1.6), 0, R() * .6);
  if (knock) { const f = new Filter(rate), n = Math.round(rate * .05); for (let i = 0; i < n; i++) { f.run(R() * 2 - 1, knockHz, .9); out[i] += f.band * knock * Math.exp(-i / (rate * .007)); } }
  if (shake) for (let i = 0; i < out.length; i++) out[i] *= 1 - shake * (.5 - .5 * Math.cos(TAU * 4.6 * i / rate));
  return finish([out], rate, { rise, fall: Math.min(.6, length * .3) });
}
/** A bronze bell, by the tones that every church bell has: hum, prime, a minor third, a fifth, and the octave that you take for its note. Each is a pair, a little apart, so it breathes. thick: 0 rings bright, 1 is under water or snow. */
export function bell(rate, hz, { length = 5.5, thick = 0, key = 1 } = {}) {
  const R = mulberry(key * 611 + Math.round(hz)), out = seconds(rate, length);
  for (const [ratio, level, fade] of [[.5, .42, 15], [1, 1, 9], [1.189, .55, 7.5], [1.498, .22, 4.5], [2, .72, 5], [2.52, .20, 2.4], [2.67, .16, 2.2], [3.01, .24, 2.6], [4.18, .20, 1.5], [5.45, .12, .9], [6.82, .08, .6], [8.3, .05, .4]]) {
    const f = hz * ratio, dull = 1 / (1 + (f / lerp(9000, 1100, thick)) ** 2), long = fade * lerp(1, .8, thick) * Math.min(1.25, (440 / hz) ** .35), beat = .25 + .5 * R(); ring(out, rate, f, level * dull * .62, long, 0, R()); ring(out, rate, f + beat, level * dull * .38, long * .9, 0, R());
  }
  const n = Math.round(rate * .04), f = new Filter(rate); if (!thick) for (let i = 0; i < n; i++) { f.run(R() * 2 - 1, 3400, 1); out[i] += f.band * .35 * Math.exp(-i / (rate * .004)); }
  if (thick) for (let j = 0; j < 14; j++) { const b = 260 + 420 * R(); blip(out, rate, Math.floor(rate * (.05 + 1.3 * R() ** 1.4)), b, b * 1.5, .05, .06 * R()); }
  return finish([out], rate, { rise: thick ? .014 : .0015, fall: length * .35 });
}
/** A needle of ice, struck: a bar that hangs free, by the tones such a bar has. */
export function needle(rate, hz, { length = 1.9, short = 1 } = {}) {
  const R = mulberry(Math.round(hz)), out = seconds(rate, length); for (const [ratio, level, fade] of [[1, 1, 2.6], [1.004, .35, 2.2], [2.757, .42, 1.2], [5.404, .20, .55], [8.93, .09, .25]]) ring(out, rate, hz * ratio, level, fade * short, 0, R());
  grain(out, rate, R, 0, 6200, .8, .0016, .35); return finish([out], rate, { rise: .001, fall: length * .3 });
}
/** Warmth: a tone that opens like a lamp turned up, and goes down again. */
export function glow(rate, hz, { length = 3.2 } = {}) {
  const R = mulberry(Math.round(hz) + 9), out = seconds(rate, length), over = [1, .42, .20, .10, .04], slow = wander(R, rate, 2); let p = 0, q = 0;
  for (let i = 0; i < out.length; i++) { const t = i / rate, a = smooth(0, .34, t) * Math.exp(-Math.max(0, t - .4) * 1.5); p += TAU * hz / rate; q += TAU * hz * 1.0032 / rate; let y = 0; for (let k = 0; k < over.length; k++) y += over[k] * a ** (k * .55) * (Math.sin(p * (k + 1)) + .7 * Math.sin(q * (k + 1))); out[i] = y * a * (.92 + .16 * slow()); }
  return finish([out], rate, { rise: .02, fall: .7 });
}
/** A wet finger on the rim of a glass: it takes a moment until the glass believes it. */
export function rim(rate, hz, { length = 3.6 } = {}) {
  const R = mulberry(Math.round(hz) + 21), out = seconds(rate, length), skin = new Filter(rate), slow = wander(R, rate, 2.5); let p = 0; for (let i = 0; i < out.length; i++) { const t = i / rate, e = smooth(0, .55, t) * Math.exp(-Math.max(0, t - .9) * 1.15), round = .82 + .18 * Math.sin(TAU * 4.1 * t + 1.5 * slow()); p += TAU * hz * (1 - .004 * Math.exp(-t / .2)) / rate; skin.run(R() * 2 - 1, hz * 2.4, 2); out[i] = e * round * (Math.sin(p) + .10 * Math.sin(2 * p) + .05 * Math.sin(3.02 * p) + .03 * Math.sin(5.4 * p)) + skin.band * .035 * smooth(0, .15, t) * Math.exp(-t / .5); }
  return finish([out], rate, { rise: .01, fall: .8 });
}
/** The piano that got lost: three strings for every note, and none of them agrees with the others any more. */
export function piano(rate, hz, { length = 2.8 } = {}) {
  const R = mulberry(Math.round(hz) + 3), out = seconds(rate, length), stiff = .00035 * (hz / 220) ** 1.3; for (const off of [-7, 1.5, 9]) for (let n = 1; n < 22; n++) { const f = n * hz * Math.sqrt(1 + stiff * n * n) * 2 ** (off / 1200); if (f > 7500) break; const level = Math.abs(Math.sin(Math.PI * n * .13)) / n ** 1.15 / (1 + (f / 2600) ** 2), long = 5.2 * (220 / hz) ** .45 / (1 + .16 * n); ring(out, rate, f, level * .7, long * .32, 0, R() * TAU); ring(out, rate, f, level * .4, long, 0, R() * TAU); }
  grain(out, rate, R, 0, 320, 1, .012, .8, .001); grain(out, rate, R, 0, 2600, .8, .004, .12); return finish([out], rate, { rise: .0015, fall: .6 });
}

/** Lake ice: the high part of the crack travels faster, so it arrives first and falls. Then the whole sheet booms. */
export const crack = (rate, v) => shaped(rate, 2.8, 760 + v, (d, R) => {
  const noise = pink(R), a = new Filter(rate), fast = 24 + 8 * (v % 4); let p = 0;
  for (let i = 0; i < d.length; i++) { const t = i / rate, hz = 140 + 2600 / (1 + t * fast * 2.2); p += TAU * hz / rate; a.run(noise(), 130, .8); d[i] = Math.sin(p + 2.2 * Math.sin(p * 1.51)) * .5 * Math.exp(-t / .12) * smooth(0, .004, t) + a.low * 1.3 * smooth(.02, .09, t) * Math.exp(-t / .5); }
  for (let i = 0; i < 11; i++) grain(d, rate, R, Math.floor(rate * R() ** 2 * .6), 1500 + 1200 * R(), 1.2, .003, .5 * R());
}, { rise: .002, fall: .6 });
/** A big pane breaks: a blow, a burst, and then the pieces come down one after another, each with a small voice of its own. */
export const shatter = (rate, v) => shaped(rate, 3.4, 860 + v, (d, R) => {
  let p = 0; const n = Math.round(rate * .6), a = new Filter(rate); for (let i = 0; i < n; i++) { const t = i / rate; p += TAU * (52 + 90 * Math.exp(-t / .03)) / rate; a.run(R() * 2 - 1, 2600 * Math.exp(-t / .16) + 700, .6); d[i] = Math.sin(p) * .38 * Math.exp(-t / .10) + a.band * 1.3 * smooth(0, .003, t) * Math.exp(-t / .10); }
  for (let i = 0; i < 95; i++) { const t = .01 + 2.4 * R() ** 2.1, hz = 1900 * 2 ** (R() * 2.1), k = (.14 + .42 * R() ** 2) * Math.exp(-t / 1.6), at = Math.round(t * rate); ring(d, rate, hz, k, .05 + .22 * R(), at, 0); ring(d, rate, hz * 2.71, k * .4, .04 + .06 * R(), at, 0); grain(d, rate, R, at, 5200, .8, .0015, k * .8); }
}, { rise: .001, fall: .5 });
/** Ice lets go: it ticks, gives way, and falls into water that has begun to run again. */
export const icefall = (rate, v) => shaped(rate, 4, 870 + v, (d, R) => {
  for (let i = 0; i < 9; i++) grain(d, rate, R, Math.floor(rate * (.02 + .55 * (1 - R() ** 2))), 2200 + 2600 * R(), 1.6, .003, .28 + .3 * R()); const noise = pink(R), a = new Filter(rate), b = new Filter(rate), boil = wander(R, rate, 13);
  for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(); a.run(x, 190, .7); b.run(x, 1200 + 700 * smooth(.8, 1.6, t), .6); d[i] += (a.low * 1.0 * smooth(.62, .85, t) * Math.exp(-Math.max(0, t - .9) / .7) + b.band * 1.7 * (.6 + .6 * boil()) * smooth(.7, 1.1, t) * Math.exp(-Math.max(0, t - 1.4) / 1.1)); }
  for (let i = 0; i < 42; i++) { const t = .6 + 1.5 * R() ** 1.3, k = .32 * R(); ring(d, rate, 1500 * 2 ** (R() * 1.7), k, .04 + .1 * R(), Math.round(t * rate)); grain(d, rate, R, Math.round(t * rate), 1400, .8, .008, k * 1.3); }
  for (const t of [.80, .98, 1.27]) { blip(d, rate, Math.round(t * rate), 180 - 30 * R(), 90, .14, .42); grain(d, rate, R, Math.round(t * rate), 900, .7, .06, 1.1, .006); }
}, { rise: .002, fall: .8 });
/** One stroke of a knife on ice. The blade sticks and slips, so there is a fine chatter in it. */
export const scratch = (rate, v) => shaped(rate, .55, 880 + v, (d, R) => { const long = .30 + .05 * (v % 3), a = new Filter(rate), b = new Filter(rate); let p = 0, hz = 2600; for (let i = 0; i < d.length; i++) { const t = i / rate, u = t / long; if (i % 16 === 0) hz = 2300 + 1500 * smooth(0, 1, u) + 260 * v; p += (95 + 60 * u + 25 * R()) / rate; const x = R() * 2 - 1, slip = .35 + .65 * (1 - p % 1) ** 2; a.run(x, hz, 1.6); b.run(x, 5600, 1); d[i] = (a.band + b.band * .35) * slip * smooth(0, .05, u) * smooth(1.05, .8, u) * (.6 + .5 * u); } }, { rise: .004, fall: .1 });

// ---- snow
/** One step in snow: the crust breaks, and what is under it packs together. */
export const hoof = (rate, v) => shaped(rate, .42, 890 + v, (d, R) => { blip(d, rate, 0, 118 - 6 * v, 60, .10, .32); grain(d, rate, R, 0, 620 + 50 * v, .8, .026, 1.5, .004); for (let i = 0; i < 34; i++) grain(d, rate, R, Math.floor(rate * (.008 + .17 * R() ** 1.3)), 900 + 2300 * R(), 1.2, .0035, 1.1 * R()); }, { rise: .002, fall: .1 });
/** Two dozen animals that begin to run in the same moment. */
export const herd = rate => shaped(rate, 4.6, 899, (d, R) => { for (let who = 0; who < 16; who++) { const wait = .8 * R(), k = .25 + .75 * R(); let t = wait, pace = .42 - .06 * R(); while (t < 4) { for (const f of [0, .07, pace * .5, pace * .5 + .07]) { const at = Math.round((t + f) * rate), g = k * smooth(0, .8, t - wait + .3) * smooth(4.4, 2.6, t); blip(d, rate, at, 115, 60, .10, .28 * g); grain(d, rate, R, at, 560 + 500 * R(), .8, .024, 1.2 * g, .004); grain(d, rate, R, at, 2300, .8, .010, .55 * g, .002); } pace = Math.max(.29, pace * .93); t += pace * (.96 + .08 * R()); } } const a = new Filter(rate), noise = pink(R); for (let i = 0; i < d.length; i++) { const t = i / rate; a.run(noise(), 1500, .6); d[i] += a.band * .5 * smooth(0, .15, t) * Math.exp(-t / .6); } }, { rise: .002, fall: 1.2 });
/** A mountain of snow comes down: at first only the ground, then the air in front of it, and a long time until it lies still. */
export const avalanche = rate => shaped(rate, 11, 910, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate), c = new Filter(rate), roll = wander(R, rate, 5), slow = wander(R, rate, 1.1); for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(), e = smooth(0, 1.5, t) * Math.exp(-Math.max(0, t - 3.2) / 2.3); a.run(x, 70 + 40 * e, .9); b.run(x, 230 + 420 * e, .6); c.run(x, 2300, .5); d[i] = e * (a.low * 2.4 * (.6 + .7 * roll()) + b.low * 1.5 * (.55 + .7 * slow()) + c.band * .42 * smooth(.8, 3, t)); } for (let i = 0; i < 46; i++) { const t = .3 + 5.5 * R(); blip(d, rate, Math.round(t * rate), 74 + 30 * R(), 38, .22, .42 * R() * smooth(7, 3, t)); } }, { rise: .02, fall: 3 });
/** Thunder: many places along one path, so it rolls. */
export const thunder = (rate, v) => shaped(rate, 7.5, 740 + v, (d, R) => {
  const noise = pink(R), a = new Filter(rate), b = new Filter(rate), rolls = Array.from({ length: 8 }, (_, i) => [i ? .2 + R() * 3.8 : .05, i ? .25 + .75 * R() : 1, .22 + R() * .7]), rough = wander(R, rate, 11); let hz = 300;
  for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(); let e = 0; for (const [at, k, fade] of rolls) if (t > at) e += k * smooth(at, at + .06, t) * Math.exp(-(t - at) / fade); if (i % 16 === 0) hz = 95 + 620 * Math.exp(-t / .8); a.run(x, hz, .7); b.run(a.low, 1300, .5); d[i] = b.low * e * (.55 + .8 * rough()); }
  if (v % 2) for (let i = 0; i < 24; i++) grain(d, rate, R, Math.round(rate * .3 * R() ** 1.4), 900 + 1400 * R(), .8, .007, .35 * R());
}, { rise: .02, fall: 1.8 });

// ---- water
/** The boat comes down on the water with everything it weighs: a hollow boom, a wall of spray, and rain from below. */
export const plunge = (rate, v) => shaped(rate, 3, 545 + v, (d, R) => {
  const a = new Filter(rate), b = new Filter(rate), c = new Filter(rate), boil = wander(R, rate, 15); let p = 0, hz = 2400;
  for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1; p += TAU * (46 + (70 + 8 * v) * Math.exp(-t / .07)) / rate; if (i % 16 === 0) hz = 620 + 2300 * Math.exp(-t / .22); a.run(x, hz, .55); b.run(x, 260, .7); c.run(x, 4200, .6); d[i] = Math.sin(p) * .55 * smooth(0, .012, t) * Math.exp(-t / .16) + a.band * 2.1 * smooth(0, .03, t) * Math.exp(-t / .30) * (.6 + .5 * boil()) + b.low * .9 * smooth(.04, .2, t) * Math.exp(-t / .4) + c.band * .42 * smooth(.05, .3, t) * Math.exp(-t / .8) * boil(); }
  for (let i = 0; i < 60; i++) { const t = .25 + 1.9 * R() ** 1.2, k = .30 * R() ** 1.5 * Math.exp(-t / 1.3), f = 600 + 1700 * R(); blip(d, rate, Math.round(t * rate), f, f * 1.25, .025, k); grain(d, rate, R, Math.round(t * rate), 2600, .8, .003, k); }
}, { rise: .002, fall: .7 });
/** A single drop: the small tick of it, and the bubble that sings. */
export const drip = (rate, v) => shaped(rate, .5, 555 + v, (d, R) => { const f = [980, 1320, 760, 1560][v % 4]; grain(d, rate, R, 0, 3600, .8, .0012, .25); blip(d, rate, Math.round(.012 * rate), f, f * 1.16, .085, 1); blip(d, rate, Math.round(.115 * rate), f * 1.5, f * 1.8, .04, .22); }, { rise: .001, fall: .1 });

// ---- fire, cloth, wood, wings
/** A small flame catches: a hiss, a soft breath, and it stands. */
export const flame = (rate, v) => shaped(rate, 1.3, 915 + v, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate), c = new Filter(rate), lick = wander(R, rate, 14 + 2 * v), at = .07 + .02 * v; for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(); a.run(x, 3400, .8); b.run(x, 330 + 40 * v, .9); c.run(x, 130, .8); d[i] = a.band * .5 * smooth(0, .04, t) * Math.exp(-t / .07) + (b.band * 1.7 + c.low * .8) * smooth(at, at + .05, t) * Math.exp(-Math.max(0, t - at) / .17) + b.band * .20 * smooth(.2, .4, t) * smooth(1.25, .6, t) * lick(); } for (let i = 0; i < 3; i++) grain(d, rate, R, Math.round(rate * (.25 + .6 * R())), 1700 + 900 * R(), 1, .003, .10); }, { rise: .004, fall: .3 });
/** A gas burner under a great balloon: it is there at once, roars evenly, and stops as suddenly. */
export const burner = (rate, v) => shaped(rate, 2.5, 920 + v, (d, R) => { const long = 1.5 + .25 * v, noise = pink(R), a = new Filter(rate), b = new Filter(rate), c = new Filter(rate), flutter = wander(R, rate, 24), slow = wander(R, rate, 3); for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(), e = smooth(.02, .11, t) * (t < long ? 1 : Math.exp(-(t - long) / .13)); a.run(x, 210, .8); b.run(x, 620 + 60 * v, .7); c.run(x, 3000, .6); d[i] = e * (a.low * 1.1 + b.band * 1.25 + c.band * .30) * (.72 + .3 * flutter() + .15 * slow()) * (1 + .5 * Math.exp(-t / .12)); } grain(d, rate, R, 0, 1900, 1, .004, .3); }, { rise: .003, fall: .3 });
/** Fire out of a furnace door. */
export const roar = (rate, v) => shaped(rate, 2.2, 925 + v, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate), lick = wander(R, rate, 17); for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(), e = smooth(0, .09, t) * Math.exp(-Math.max(0, t - .12) / .42); a.run(x, 120, .8); b.run(x, 500 + 700 * e, .7); d[i] = e * (a.low * 2 + b.band * .9 * (.5 + .7 * lick())); } for (let i = 0; i < 34; i++) grain(d, rate, R, Math.round(rate * (.1 + 1.6 * R() ** 1.3)), 1500 + 2500 * R(), 1, .0025, .28 * R()); }, { rise: .006, fall: .5 });
/** Cloth that was frozen stiff, or fills with wind: it cracks, and then it flies. */
export const cloth = (rate, v) => shaped(rate, 1.3, 930 + v, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate), beats = []; for (let t = .01, gap = .075 + .02 * R(); t < .95; t += gap, gap *= 1.18 + .1 * R()) beats.push([t, .45 + .55 * R()]); for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(); let e = 0; for (const [at, k] of beats) if (t > at) e += k * Math.min(1, (t - at) / .004) * Math.exp(-(t - at) / .030); a.run(x, 850, .7); b.run(x, 190, .8); d[i] = (a.band * 1.8 + b.low * .7) * e * Math.exp(-t / .55); } for (let i = 0; i < 6; i++) grain(d, rate, R, Math.round(rate * .16 * R()), 2600 + 1500 * R(), 1.3, .0025, .30 * R()); }, { rise: .001, fall: .3 });
/** Old wood under load. It sticks and lets go, some tens of times a second, and the beam rings with each. */
export const creak = (rate, v) => shaped(rate, 1.9, 935 + v, (d, R) => { const body = [[260, 1], [470, .8], [830, .5], [1480, .28]].map(([f, k]) => [f * (.86 + .1 * v), k]), out = body.map(() => new Filter(rate)); let next = .03, k = 0, push = 0, push2 = 0; const from = 17 + 5 * v, to = 34 + 9 * v; for (let i = 0; i < d.length; i++) { const t = i / rate, u = t / 1.7; let x = 0; if (t >= next && u < 1) { const pace = lerp(from, to, Math.sin(Math.PI * u * (.7 + .1 * v)) ** 2); next = t + (1 + .5 * (R() - .5)) / pace; k = (.4 + .6 * R()) * Math.sin(Math.PI * u) ** .7; x = k * 150; } push += (x - push) * .13; push2 += (push - push2) * .13; x = push2 + (R() * 2 - 1) * .02 * Math.sin(Math.PI * clamp(u)); for (let j = 0; j < out.length; j++) { out[j].run(x, body[j][0], 14); d[i] += out[j].band * body[j][1]; } } }, { rise: .004, fall: .3 });
/** A bolt, a shutter, a lamp switched on in a warm room. */
export const latch = (rate, v) => shaped(rate, .22, 945 + v, (d, R) => { const gap = .012 + .008 * v; grain(d, rate, R, 0, 1500 + 200 * v, 1.4, .003, .7); grain(d, rate, R, 0, 420, 1.6, .010, .7); grain(d, rate, R, Math.round(gap * rate), 950 + 120 * v, 1.6, .006, .9); grain(d, rate, R, Math.round(gap * rate), 250, 1.2, .012, .6); }, { rise: .0008, fall: .06 });
/** Wings. n birds of one size start up together: every beat a clap of air, quick at first, then slower and further off. */
export const wings = (rate, v) => shaped(rate, 2.8, 950 + v, (d, R) => {
  const many = [9, 4, 13, 1][v % 4], noise = Array.from({ length: d.length }, () => R() * 2 - 1);
  for (let who = 0; who < many; who++) { const start = who ? .55 * R() ** 1.5 : .02, beat = 9.5 + 2.5 * R(), hz = 700 + 700 * R(), k = (.45 + .55 * R()) / Math.sqrt(many), a = new Filter(rate), b = new Filter(rate), shift = Math.floor(R() * 4000); let p = R() * .3, f = hz;
    for (let i = Math.round(start * rate); i < d.length; i++) { const t = i / rate - start; p += (beat - 3 * smooth(.4, 1.8, t)) / rate; const u = p % 1, clap = u < .32 ? Math.sin(Math.PI * u / .32) ** 1.6 : u < .6 ? .22 * Math.sin(Math.PI * (u - .32) / .28) : 0, x = noise[(i + shift) % d.length]; if (i % 16 === 0) f = hz * (1 - .45 * smooth(.3, 2.2, t)) * (.8 + .5 * clap); a.run(x, f, 1.1); b.run(x, 210, .9); d[i] += (a.band + b.band * .9) * clap * k * smooth(0, .03, t) * Math.exp(-t / .75); } }
}, { rise: .003, fall: .5 });
/** Leaves and petals, sand and stars: fine things that fall together. */
export const sift = (rate, v) => shaped(rate, 1.6, 955 + v, (d, R) => { for (let i = 0; i < 230; i++) { const t = 1.25 * R() ** 1.25, e = Math.sin(Math.PI * Math.min(1, t * 1.6 + .12)); grain(d, rate, R, Math.round(t * rate), 3300 * 2 ** (R() * 1.3), 1.4, .0022 + .003 * R(), .16 * R() ** 2 * e); } const a = new Filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate; a.run(R() * 2 - 1, 4200, .7); d[i] += a.band * .018 * smooth(0, .25, t) * Math.exp(-t / .5); } }, { rise: .004, fall: .4 });
/** A rubber balloon that bumps into another. */
export const pop = (rate, v) => shaped(rate, .32, 957 + v, (d, R) => { const f = 165 + 38 * v; blip(d, rate, 0, f, f * 1.7, .075, .9); blip(d, rate, Math.round(.004 * rate), f * 2.6, f * 3.2, .035, .22); grain(d, rate, R, 0, 1500, 1, .004, .30); }, { rise: .001, fall: .08 });
/** A tin bell round the neck of an animal. Too short and too crooked to have a note. */
export const clonk = (rate, v) => shaped(rate, .5, 958 + v, (d, R) => { const hz = [1130, 1410, 960][v % 3]; for (const [r, k, f] of [[1, 1, .28], [1.43, .7, .22], [2.17, .5, .14], [2.91, .35, .1], [4.4, .2, .06]]) ring(d, rate, hz * r, k * .4, f, 0, R()); grain(d, rate, R, 0, 2600, .8, .003, .5); }, { rise: .001, fall: .12 });

// ---- drums, powder, rope
/** The drums of the dragon: a skin as wide as a table. Its tones are those of a round skin, so it has no note, only a size. */
export const taiko = (rate, v) => shaped(rate, 1.8, 970 + v, (d, R) => { const hz = [58, 66, 82][v % 3]; let p = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; p += TAU * hz * (1 + .55 * Math.exp(-t / .025)) / rate; d[i] = Math.sin(p) * Math.exp(-t / .26); } for (const [r, k, f] of [[1.59, .5, .5], [2.14, .35, .34], [2.65, .25, .26], [3.5, .15, .18]]) ring(d, rate, hz * r, k, f, 0, R()); grain(d, rate, R, 0, 900, .7, .008, .9, .0008); grain(d, rate, R, 0, 2300, .8, .003, .22); }, { rise: .0015, fall: .4 });
/** Small brass plates, clashed: so many tones at once that it is only light. */
export const plates = (rate, v) => shaped(rate, 1.5, 975 + v, (d, R) => { for (let i = 0; i < 46; i++) { const f = 620 * 2 ** (R() * 3.7); ring(d, rate, f, .10 * (.4 + .6 * R()), .18 + .8 * R() * (1 - .1 * v), 0, R() * TAU); } const a = new Filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate; a.run(R() * 2 - 1, 6000, .6); d[i] = d[i] * (1 + .25 * Math.sin(TAU * (22 - 3 * v) * t) * Math.exp(-t / .3)) + a.band * .30 * Math.exp(-t / .16); } }, { rise: .001, fall: .4 });
/** A shell leaves its tube: a cough, and a thin tail of sparks going up. */
export const launch = (rate, v) => shaped(rate, 1.5, 980 + v, (d, R) => { const a = new Filter(rate), b = new Filter(rate); let p = 0, hz = 900; for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1; p += TAU * (70 + 60 * Math.exp(-t / .03)) / rate; if (i % 16 === 0) hz = 900 + (1500 + 300 * v) * smooth(.1, 1.1, t); a.run(x, 420, .8); b.run(x, hz, 3.5); d[i] = (Math.sin(p) * .8 + a.band * .7) * Math.exp(-t / .06) * smooth(0, .004, t) + b.band * .13 * smooth(.08, .4, t) * smooth(1.4, .8, t) * (.6 + .4 * R()); } }, { rise: .002, fall: .3 });
/** A firework, high up. 0: a peony that crackles; 1: a willow that hisses down for a long time; 2: two, one after the other; 3: far off. */
export const firework = (rate, v) => shaped(rate, 3.6, 840 + v, (d, R) => {
  const noise = pink(R), bangs = [[[0, 1]], [[0, .9]], [[0, .8], [.24, .9]], [[0, .7]]][v % 4]; for (const [at, k] of bangs) { const a = new Filter(rate), i0 = Math.round(at * rate); let p = 0, hz = 400; for (let i = i0; i < d.length; i++) { const t = (i - i0) / rate; p += TAU * (44 + 80 * Math.exp(-t / .05)) / rate; if (i % 16 === 0) hz = 1500 * Math.exp(-t / .12) + 130; a.run(noise(), hz, .7); d[i] += k * (Math.sin(p) * .6 + a.low * 1.9) * Math.exp(-t / (v === 3 ? .5 : .26)) * smooth(0, .006, t); } }
  const n = [130, 0, 90, 24][v % 4]; for (let i = 0; i < n; i++) { const t = .32 + 1.9 * R() ** 1.1; grain(d, rate, R, Math.round(t * rate), 1500 + 2600 * R(), 1, .0024, .75 * R() * (1 - t / 2.8)); }
  if (v % 4 === 1) { const b = new Filter(rate), w = wander(R, rate, 40); for (let i = 0; i < d.length; i++) { const t = i / rate; b.run(R() * 2 - 1, 3900 - 500 * t, 1); d[i] += b.band * .26 * w() * smooth(.15, .7, t) * smooth(3.4, 1.4, t); } }
}, { rise: .003, fall: .6 });
export const snap = rate => shaped(rate, 2.4, 820, (d, R) => { const a = new Filter(rate), b = new Filter(rate); let p = 0, hz = 500; for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1; a.run(x, 1700, .9); p += TAU * (58 + 170 * Math.exp(-t / .045)) / rate; if (i % 16 === 0) hz = 700 * Math.exp(-t / .3) + 90; b.run(x, hz, .8); d[i] = a.band * 1.1 * Math.exp(-t / .010) + Math.sin(p) * .9 * Math.exp(-t / .28) + b.band * .35 * Math.exp(-t / .4); } for (const [t, k] of [[.05, .5], [.11, .3], [.19, .2]]) grain(d, rate, R, Math.round(t * rate), 1100, .9, .006, k); for (let i = 0; i < 26; i++) grain(d, rate, R, Math.round(rate * (.3 + 1.4 * R())), 2600, .8, .003, .05 * R()); }, { rise: .001, fall: .7 });
/** A rope that slides off wood by its own weight: quick at first, and then the last of it. */
export const slip = (rate, v) => shaped(rate, 1.5, 983 + v, (d, R) => { const a = new Filter(rate), b = new Filter(rate); let p = 0, hz = 900; for (let i = 0; i < d.length; i++) { const t = i / rate, u = t / 1.15, pace = 34 * (1 - u * .75); p += Math.max(4, pace) / rate; const twist = .55 + .45 * Math.max(0, Math.sin(TAU * p)) ** 2, x = R() * 2 - 1; if (i % 32 === 0) hz = 620 + 700 * (1 - u); a.run(x, hz, .9); b.run(x, 210, 1); d[i] = (a.band + b.band * .5) * twist * smooth(0, .12, t) * smooth(1.2, .55, t); } }, { rise: .01, fall: .3 });
/** The tide comes back: first only a hush, far off; then it is there, runs up, and draws a long breath out again. */
export const tide = rate => shaped(rate, 9, 987, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate), c = new Filter(rate), foam = wander(R, rate, 13), slow = wander(R, rate, 2); let hz = 300; for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(), e = smooth(0, 4.4, t) ** 2.2 * (1 - .82 * smooth(4.8, 8.8, t)), near = smooth(2.6, 4.7, t) * smooth(8.2, 5.2, t); if (i % 32 === 0) hz = 240 + 900 * e; a.run(x, hz, .55); b.run(x, 2600, .6); c.run(x, 130, .8); d[i] = e * (a.low * 1.6 * (.75 + .4 * slow()) + c.low * .9) + b.band * .75 * near * (.45 + .75 * foam()); } for (let i = 0; i < 40; i++) { const t = 4 + 4 * R(), f = 420 + 900 * R(); blip(d, rate, Math.round(t * rate), f, f * 1.3, .03, .10 * R()); } }, { rise: .05, fall: 1.4 });
/** All the lamps of a town go out: one long breath. */
export const sigh = rate => shaped(rate, 6.5, 985, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate); let hz = 900; for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(), e = smooth(0, .8, t) * Math.exp(-Math.max(0, t - .9) / 1.5); if (i % 32 === 0) hz = 150 + 800 * Math.exp(-t / 1.5); a.run(x, hz, .9); b.run(x, 70, .8); d[i] = e * (a.band + b.low * 2.2); } }, { rise: .05, fall: 1.5 });
/** Wind in the ropes: a thin tone that slides and gives up. */
export const howl = (rate, v) => shaped(rate, 5, 990 + v, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate), turn = wander(R, rate, .7), fine = wander(R, rate, 6); let hz = 300; for (let i = 0; i < d.length; i++) { const t = i / rate, u = turn(); if (i % 16 === 0) hz = [294, 220, 349][v % 3] * (1 + .30 * u + .02 * fine()); const x = noise(); a.run(x, hz, 11); b.run(x, hz * 2.02, 9); d[i] = (a.band + b.band * .4) * smooth(0, 1.4, t) * smooth(4.9, 2.8, t); } }, { rise: .02, fall: .8 });
/** Teeth. */
export const jaws = (rate, v) => shaped(rate, .9, 996 + v, (d, R) => { blip(d, rate, 0, 96 - 8 * v, 40, .28, 1); for (let i = 0; i < 9; i++) grain(d, rate, R, Math.round(rate * .035 * R()), 700 + 900 * R(), 1.4, .007, .5 * R()); for (let i = 0; i < 12; i++) { const f = 180 + 240 * R(); blip(d, rate, Math.round(rate * (.12 + .5 * R())), f, f * 1.5, .05, .18 * R()); } }, { rise: .002, fall: .2 });
