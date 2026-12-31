// What goes on all the time: water, wind, insects, rain. Loops of ten seconds and more in stereo, without a seam. They play
// over the player's own music too, so none of them may hold a note: the filters in here are wide.
import { mulberry, smooth } from "../maths.js";
import { Filter, TAU, blip, grain, looped, pink, wander } from "./tools.js";

/** Running water: a far rush, ripples nearby, and bubbles. */
export const water = (rate, { length = 11, rush = 420, ripple = 900, bubbles = 16, key = 1 } = {}) => looped(rate, length, 1.2, key, (d, R) => {
  const n = d.length, noise = pink(R), a = new Filter(rate), b = new Filter(rate), c = new Filter(rate), tide = wander(R, rate, .6), lap = wander(R, rate, 5), lap2 = wander(R, rate, 9); let hz1 = ripple, hz2 = ripple * 2;
  for (let i = 0; i < n; i++) { const x = noise(), l = lap(), m = lap2(); if (i % 16 === 0) { hz1 = ripple * (.7 + .6 * l); hz2 = ripple * 1.9 * (.8 + .5 * m); } a.run(x, rush, .5); b.run(x, hz1, 1.2); c.run(x, hz2, 1.4); d[i] = a.low * (.75 + .5 * tide()) * 1.6 + b.band * l * l * .9 + c.band * m * m * .35; }
  for (let i = 0; i < bubbles * length; i++) { const hz = 320 * 2 ** (R() * 2.1); blip(d, rate, Math.floor(R() * (n - rate * .1)), hz, hz * (1.1 + R() * .5), .02 + R() * .05, .05 + .16 * R() ** 3); }
});
/** Small waves against the planks: a soft slap, the hollow boat behind it, and water that runs back. */
export const hull = rate => looped(rate, 11, 1, 31, (d, R) => {
  const noise = pink(R), a = new Filter(rate), swell = wander(R, rate, 1.3); for (let i = 0; i < d.length; i++) { a.run(noise(), 340, .6); d[i] = a.low * .22 * swell(); }
  for (let t = .1; t < d.length / rate - .5; t += .22 + .55 * R() ** 1.5) {
    const at = Math.round(t * rate), k = .35 + .65 * R(), hz = 150 + 90 * R(); blip(d, rate, at, hz * 1.35, hz, .10 + .05 * R(), .5 * k); grain(d, rate, R, at, 520 + 380 * R(), .8, .018, .55 * k, .004);
    for (let j = 0, m = 1 + Math.floor(R() * 4); j < m; j++) { const f = 430 * 2 ** (R() * 1.5); blip(d, rate, at + Math.round(rate * (.05 + .30 * R())), f, f * (1.15 + .5 * R()), .022 + .03 * R(), .20 * k * R()); }
  }
});
/** Moving air. gusts: how much it comes and goes; hiss: how much fine snow or spray it carries. */
export const air = (rate, { length = 14, low = 260, high = 620, moan = .35, hiss = 0, gusts = .5, speed = .35, key = 1 } = {}) => looped(rate, length, 2, key + 1, (d, R, ch) => {
  const S = mulberry(key * 50), noise = pink(R), a = new Filter(rate), b = new Filter(rate), c = new Filter(rate), gust = wander(S, rate, speed), turn = wander(S, rate, speed * 1.5), fine = wander(R, rate, 2.5), flurry = wander(R, rate, 6); let g = .5, hz = low;
  for (let i = 0; i < d.length; i++) { const x = noise(), u = gust(), v = turn(); if (i % 32 === 0) { g = u; hz = low + (high - low) * v; } const k = 1 - gusts + 2 * gusts * u * u; a.run(x, low * (.7 + .8 * g), .55); b.run(x, hz, 1.1); d[i] = (a.low * 1.7 + b.band * moan * (.5 + .5 * fine())) * k; if (hiss) { c.run(x, 5200, .8); d[i] += c.band * hiss * k * u * (.3 + .7 * flurry()); } }
});
export const falls = rate => looped(rate, 9, 1.5, 3, (d, R) => {
  const noise = pink(R), a = new Filter(rate), b = new Filter(rate), c = new Filter(rate), swell = wander(R, rate, .8), rough = wander(R, rate, 14), boil = wander(R, rate, 3);
  for (let i = 0; i < d.length; i++) { const x = noise(); a.run(x, 150, .7); b.run(x, 1500, .5); c.run(x, 480, .8); d[i] = a.low * 1.6 * (.8 + .4 * swell()) + b.low * 1.1 * (.75 + .5 * rough()) + c.band * .7 * boil(); }
});
/** A great weir, heard a long time before it is seen: only the low part of it comes this far. */
export const weir = rate => looped(rate, 11, 2, 39, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate), swell = wander(R, rate, .5), boil = wander(R, rate, 2.2); for (let i = 0; i < d.length; i++) { const x = noise(); a.run(x, 105, .7); b.run(x, 330, .55); d[i] = a.low * 1.5 * (.75 + .5 * swell()) + b.low * .95 * (.6 + .6 * boil()); } });
/** Rain on water: every drop its own small tick, some with the bubble that sings after it, and the far hush of all the others. */
export const rain = rate => looped(rate, 9, 1, 34, (d, R) => {
  const noise = pink(R), a = new Filter(rate), b = new Filter(rate), swell = wander(R, rate, .7); for (let i = 0; i < d.length; i++) { const x = noise(); a.run(x, 2600, .5); b.run(x, 420, .6); d[i] = (a.band * .55 + b.low * .30) * (.7 + .5 * swell()); }
  for (let i = 0; i < 95 * d.length / rate; i++) { const at = Math.floor(R() * (d.length - rate * .1)), k = R() ** 2.5; grain(d, rate, R, at, 2400 + 3600 * R(), .9, .0016, .55 * k); if (R() < .22) { const f = 1100 + 1700 * R(); blip(d, rate, at + Math.round(rate * .008), f, f * 1.12, .02, .22 * k); } }
});
/**
 * The wood at night: black water, leaves, and insects. Crickets with a note would argue with the music, so these are the
 * ones that rasp: short trains of ticks, high and wide, each from its own tree, that stop and go on.
 */
export const forest = rate => looped(rate, 15, 1.6, 35, (d, R, ch) => {
  const noise = pink(R), a = new Filter(rate), b = new Filter(rate), breeze = wander(R, rate, .4), rustle = wander(R, rate, 4), n = d.length;
  for (let i = 0; i < n; i++) { const x = noise(); a.run(x, 240, .5); b.run(x, 2300, .5); d[i] = a.low * .9 + b.band * .10 * breeze() * (.3 + .7 * rustle()); }
  const S = mulberry(77); for (let who = 0; who < 7; who++) {
    const hz = 4300 + 3300 * S(), beat = 13 + 13 * S(), side = S(), near = (.35 + .65 * S() ** 2) * Math.cos((ch === 1 ? side : 1 - side) * Math.PI / 2), f = new Filter(rate), top = new Filter(rate); let t = -S() * 2; const spans = []; while (t < n / rate) { const on = .7 + 2.6 * S(); spans.push([t, t + on]); t += on + .5 + 2.4 * S(); }
    for (const [t0, t1] of spans) for (let i = Math.max(0, Math.round(t0 * rate)); i < Math.min(n, t1 * rate); i++) { const t = i / rate, tick = Math.max(0, Math.sin(TAU * beat * t)) ** 5; if (tick < .001) continue; f.run(R() * 2 - 1, hz, 1.5); d[i] += top.run(f.band, 9500, .6) * tick * near * .30 * smooth(t0, t0 + .3, t) * smooth(t1, t1 - .3, t); }
  }
  for (let i = 0; i < 9; i++) { const at = Math.floor(R() * (n - rate)), f = 620 + 900 * R(); blip(d, rate, at, f, f * 1.3, .05, .22 * R()); blip(d, rate, at + Math.round(rate * .21), f, f * 1.3, .05, .04); }
}, .8);
/** Far down: weight more than sound, and now and then something that shifts. */
export const below = rate => looped(rate, 14, 2, 36, (d, R) => {
  const noise = pink(R), a = new Filter(rate), b = new Filter(rate), c = new Filter(rate), press = wander(R, rate, .18), slow = wander(R, rate, .5); for (let i = 0; i < d.length; i++) { const x = noise(), p = press(); a.run(x, 58, .8); b.run(x, 170, .6); c.run(b.low, 330, .6); d[i] = a.low * 2.6 * (.55 + .7 * p) + c.low * .85 * (.4 + .6 * slow()); }
  for (let i = 0; i < 16; i++) { const at = Math.floor(R() * (d.length - rate * .5)), k = R(); for (let j = 0; j < 5; j++) { const f = 170 + 260 * R(); blip(d, rate, at + Math.round(rate * .09 * j * R()), f, f * 1.5, .05, .07 * k); } }
});
/** A herd that runs in snow: not hooves on stone, but many soft blows and the crust that breaks under them. */
export const hooves = rate => looped(rate, 7, 1, 37, (d, R, ch) => {
  const S = mulberry(41), noise = pink(R), a = new Filter(rate); for (let i = 0; i < d.length; i++) { a.run(noise(), 900, .6); d[i] = a.band * .05; }
  for (let who = 0; who < 9; who++) { const pace = .50 + .10 * S(), k = .3 + .7 * S() ** 1.4, side = S(), g = k * Math.cos((ch === 1 ? side : 1 - side) * Math.PI / 2); for (let t = -S() * .5; t < d.length / rate - .4; t += pace * (.97 + .06 * S())) for (const f of [0, .085, .24, .32]) { const at = Math.round((t + f + .012 * S()) * rate); if (at < 0) continue; blip(d, rate, at, 112, 60, .09, .32 * g); grain(d, rate, R, at, 620 + 350 * S(), .8, .024, 1.2 * g, .004); grain(d, rate, R, at + Math.round(.016 * rate), 2200, .8, .012, .6 * g, .003); } }
});
/** Between the stars: as good as nothing. It is only there so that the silence has a size. */
export const nothing = rate => looped(rate, 12, 2, 38, (d, R) => { const noise = pink(R), a = new Filter(rate), b = new Filter(rate), slow = wander(R, rate, .25); for (let i = 0; i < d.length; i++) { const x = noise(); a.run(x, 95, .6); b.run(x, 7200, .6); d[i] = a.low * 1.4 * (.5 + .6 * slow()) + b.band * .010; } });
