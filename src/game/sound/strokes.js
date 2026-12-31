// What oars, runners, wings and a boat sound like, and the small dull signals that stand in for notes over other music.
import { smooth } from "../maths.js";
import { struck } from "./things.js";
import { Filter, TAU, blip, grain, pink, shaped, wander } from "./tools.js";

/** The blades go in: something soft and heavy, a gulp of air, and a little spray. */
export const dip = (rate, v) => shaped(rate, .6, 500 + v, (d, R) => {
  const a = new Filter(rate), b = new Filter(rate), lid = new Filter(rate); let hz = 1100;
  for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1; if (i % 16 === 0) hz = 820 * Math.exp(-t / .07) + 230 + 12 * v; a.run(x, hz, 1); b.run(x, 1700 + v * 170, .8); d[i] = lid.run(a.band * 1.6 * Math.exp(-t / .065) + b.band * .26 * smooth(0, .03, t) * Math.exp(-t / .09), 3600, .6); }
  blip(d, rate, Math.floor(rate * .012), 205 + v * 13, 98, .12, .62); for (let i = 0; i < 6; i++) { const f = 380 + R() * 520; blip(d, rate, Math.floor(rate * (.05 + R() * .30)), f, f * 1.4, .032, .17 * R()); }
}, { rise: .005, fall: .18 });
/** The boat is pulled through the water: a rush that swells and lets go. */
export const rush = (rate, v) => shaped(rate, 1.45, 520 + v, (d, R) => {
  const noise = pink(R), a = new Filter(rate), b = new Filter(rate), lid = new Filter(rate), churn = wander(R, rate, 17), slow = wander(R, rate, 6); let hz = 330;
  for (let i = 0; i < d.length; i++) { const t = i / rate, e = smooth(0, .3, t) * (1 - smooth(.5, 1.4, t)), x = noise(); if (i % 16 === 0) hz = 300 + 560 * smooth(0, .8, t) + 40 * v; a.run(x, hz, .8); b.run(x, 1400, .8); d[i] = lid.run(e * (a.band * 1.4 * (.75 + .4 * slow()) + b.band * .30 * churn()) * (.7 + .5 * churn()), 3400, .6); }
  for (let i = 0; i < 9; i++) { const f = 300 + 520 * R(); blip(d, rate, Math.floor(rate * (.25 + .9 * R())), f, f * 1.35, .035, .09 * R()); }
}, { rise: .02, fall: .3 });
/** The blades come out: a light splash, then drops that run off them. */
export const lift = (rate, v) => shaped(rate, 1.1, 540 + v, (d, R) => {
  const a = new Filter(rate), b = new Filter(rate), lid = new Filter(rate); let hz = 1500;
  for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1; if (i % 16 === 0) hz = 1350 - 650 * smooth(0, .2, t); a.run(x, hz, .9); b.run(x, 2700, .7); d[i] = lid.run((a.band * .8 + b.band * .16) * smooth(0, .025, t) * Math.exp(-t / .08), 4200, .6); }
  for (let i = 0; i < 9; i++) { const at = .12 + R() ** 1.2 * .8, f = 680 + R() * 950; blip(d, rate, Math.floor(rate * at), f, f * (1.2 + R() * .4), .025 + R() * .025, .30 * R() * (1 - at * .6)); }
}, { rise: .008, fall: .25 });
/** On ice: a pole that bites, and the runners' long hiss. */
export const bite = (rate, v) => shaped(rate, .5, 560 + v, (d, R) => { grain(d, rate, R, 0, 1150 + 90 * v, 1.1, .030, 1, .003); grain(d, rate, R, 0, 250, 1.4, .030, 1.3, .003); for (let i = 0; i < 16; i++) grain(d, rate, R, Math.round(rate * (.01 + .16 * R() ** 1.5)), 1600 + 2200 * R(), 1.2, .003, .32 * R()); }, { rise: .003, fall: .12 });
export const runners = (rate, v) => shaped(rate, 2.6, 580 + v, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate), rough = wander(R, rate, 24), slow = wander(R, rate, 3); let hz = 1600; for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(), e = smooth(0, .3, t) * Math.exp(-t / .85); if (i % 32 === 0) hz = 1550 - 380 * t + 90 * v; a.run(x, hz, .8); b.run(x, 400, .9); d[i] = e * (a.band * .50 * (.6 + .5 * rough()) + b.band * .8 * (.7 + .5 * slow())); } }, { rise: .02, fall: .5 });
/** In the air: one long feathered beat. */
export const wing = (rate, v) => shaped(rate, 1.3, 600 + v, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate); let hz = 190; for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(), e = smooth(0, .26, t) * (1 - smooth(.36, 1.2, t)); if (i % 16 === 0) hz = 200 + (400 + 40 * v) * smooth(0, .3, t) * (1 - smooth(.3, 1.1, t)); a.run(x, hz, 1); b.run(x, 2100, .7); d[i] = (a.band + b.band * .13 * e) * e; } }, { rise: .02, fall: .3 });
/** Under water: only the push and the bubbles are left. */
export const under = (rate, v) => shaped(rate, 1.5, 620 + v, (d, R) => { const noise = pink(R), a = new Filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate; a.run(noise(), 230, .9); d[i] = a.low * 1.6 * smooth(0, .1, t) * Math.exp(-t / .32); } for (let i = 0; i < 15; i++) { const at = .1 + R() ** 1.5 * 1.1, f = 150 + R() * 330; blip(d, rate, Math.floor(rate * at), f, f * 1.5, .05, .24 * R()); } }, { rise: .02, fall: .3 });

/** Dull wood: short enough to have no note. Safe over anyone's music. */
export const tap = (rate, v) => shaped(rate, .12, 640 + v, (d, R) => { grain(d, rate, R, 0, 520 + v * 170, 1.6, .014, 1, .001); }, { rise: .002, fall: .04 });
/** A puff of fine spray. */
export const puff = (rate, v) => shaped(rate, .5, 660 + v, (d, R) => { const a = new Filter(rate); let hz = 2300; for (let i = 0; i < d.length; i++) { const t = i / rate; if (i % 16 === 0) hz = 1900 + v * 550 - 900 * t; a.run(R() * 2 - 1, hz, .8); d[i] = a.band * smooth(0, .035, t) * Math.exp(-t / .09); } }, { rise: .008, fall: .15 });
/** A long breath of air that opens up. */
export const surge = (rate, v) => shaped(rate, 2.8, 680 + v, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate), slow = wander(R, rate, 4); let hz = 220; for (let i = 0; i < d.length; i++) { const t = i / rate, x = noise(), up = smooth(0, .5 + .1 * v, t), e = up * Math.exp(-Math.max(0, t - .5) / .6); if (i % 16 === 0) hz = 220 + (1250 + 200 * v) * up * Math.exp(-Math.max(0, t - .55) / .8); a.run(x, hz, .9); b.run(x, 120, .8); d[i] = e * (a.band * (.75 + .5 * slow()) + b.low * 1.4); } }, { rise: .02, fall: .7 });

export const wood = (rate, v) => struck(rate, [392, 330, 440][v % 3], [[1, 1, .13], [2.7, .35, .06], [5.1, .1, .03]], { length: .35, knock: .5, knockHz: 700, key: v });
export const shake = (rate, v) => shaped(rate, .16, 700 + v, (d, R) => { const a = new Filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate; a.run(R() * 2 - 1, 4300 + 500 * v, 1.1); d[i] = a.band * smooth(0, .022, t) * Math.exp(-t / .028); } }, { rise: .006, fall: .05 });
/** Moths: many small dry wings, each with its own beat. */
export const moths = (rate, v) => shaped(rate, 2, 720 + v, (d, R) => { const all = Array.from({ length: 7 }, () => ({ at: R() * .9, hz: 17 + R() * 15, f: new Filter(rate), tone: 600 + R() * 1400, p: R(), k: .4 + .6 * R() })); for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1; let y = 0; for (const w of all) { w.p += w.hz / rate; w.f.run(x, w.tone, 1.3); y += w.k * w.f.band * Math.max(0, Math.sin(w.p * TAU)) ** 3 * smooth(w.at, w.at + .15, t) * (1 - smooth(w.at + .5, w.at + 1.05, t)); } d[i] = y; } }, { rise: .01, fall: .25 });
/** The whole sheet of ice shifts, a long way off. */
export const groan = (rate, v) => shaped(rate, 4.6, 800 + v, (d, R) => { const slow = wander(R, rate, 2.2), a = new Filter(rate); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / rate, s = slow(); p += TAU * (50 + v * 8 + 18 * s - 3 * t) / rate; a.run(Math.sin(p) + .6 * Math.sin(p * 2.02) + .35 * Math.sin(p * 3.05) + (R() - .5) * .3, 260, 1); d[i] = a.low * smooth(0, 1.1, t) * (1 - smooth(2, 4.4, t)) * (.5 + .7 * s); } }, { rise: .02, fall: .5 });
