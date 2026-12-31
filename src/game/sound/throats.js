// Everybody who has a voice, except her: the people of the city, a singer, and what lives in the wood and in the sea.
// A voice is a buzz from the throat, or only breath, through hollows (formants) that take the shape of a vowel.
import { clamp, lerp, mulberry, smooth } from "../maths.js";
import { Filter, TAU, finish, grain, hall, halved, hertz, loop, pink, placed, seconds, shaped, wander } from "./tools.js";

const VOWELS = { a: [760, 1180, 2500, 3400], o: [540, 880, 2400, 3300], e: [520, 1800, 2500, 3500], i: [310, 2200, 2950, 3600], u: [330, 900, 2250, 3200], y: [500, 1450, 2450, 3400] }, NAMES = Object.keys(VOWELS), WIDE = [85, 110, 170, 260], LOUD = [1, .62, .30, .14], STEP = 32;
/** One person. tall: 1 for a man, about 1.17 for a woman, 1.35 for a child. */
class Throat {
  constructor(rate, R, tall) { this.rate = rate; this.R = R; this.tall = tall; this.at = [...VOWELS.y]; this.to = VOWELS.y; this.f = LOUD.map(() => new Filter(rate)); this.p = R(); this.was = 0; this.low = 0; this.n = 0; }
  vowel(name) { this.to = VOWELS[name]; }
  /** One sample: hz, how much of it is breath, and how hard the voice is pushed (0 talks, 1 shouts: brighter, not only louder). */
  sing(hz, breath, push = 0) {
    if (this.n++ % STEP === 0) for (let k = 0; k < 4; k++) this.at[k] += (this.to[k] - this.at[k]) * clamp(STEP / this.rate * 22);
    this.p += hz / this.rate; if (this.p >= 1) this.p -= 1; const s = 2 * this.p - 1, y = s * s, buzz = (y - this.was) * this.rate / (4 * hz); this.was = y;       // a saw without its false notes
    this.low += (buzz - this.low) * Math.min(.9, (2.6 * hz + 300 + push * 2600) * TAU / this.rate); const x = this.low * (1 - breath) + (this.R() * 2 - 1) * breath * .55; let out = 0;
    for (let k = 0; k < 4; k++) { const f = this.f[k], F = this.at[k] * this.tall; f.run(x, F, F / (WIDE[k] + breath * 120)); out += f.band * LOUD[k] * (1 + push * k * .55); }
    return out;
  }
}
const person = R => { const u = R(); return u < .5 ? { tall: 1 + .06 * R(), hz: 98 + 45 * R() } : u < .93 ? { tall: 1.14 + .08 * R(), hz: 175 + 60 * R() } : { tall: 1.32 + .1 * R(), hz: 260 + 60 * R() }; };

/** A street full of talk, too far away for words: people begin, go on for a while, stop, and somebody else goes on. */
export const crowd = (rate, { length = 13, people = 24, key = 1 } = {}) => halved(rate, rate => {
  const over = Math.round(rate * 1.6), n = Math.round(rate * length) + over, out = [new Float32Array(n), new Float32Array(n)], one = new Float32Array(n);
  for (let who = 0; who < people; who++) {
    const R = mulberry(key * 400 + who), { tall, hz } = person(R), t = new Throat(rate, R, tall), far = R(), lid = new Filter(rate), hiss = new Filter(rate); let i = 0, talking = R() < .6, gate = 0;
    while (i < n) {
      if (!talking) { const rest = Math.round(rate * (.5 + 2.6 * R())); for (const end = Math.min(n, i + rest); i < end; i++) { gate *= .9994; one[i] = lid.run(t.sing(hz * .9, .3) * gate, 1500, .6); } talking = true; continue; }
      const words = 5 + Math.floor(R() * 14); let fall = 1.12 + .1 * R();
      for (let w = 0; w < words && i < n; w++) {
        const long = Math.round(rate * (.11 + .13 * R() + (w === words - 1 ? .12 : 0))), pitch = hz * fall * (.92 + .2 * R()), loud = .45 + .55 * R(), s = R() < .22 ? .05 + .05 * R() : 0; fall *= .985; t.vowel(NAMES[Math.floor(R() * 6)]);
        for (let j = 0; j < long && i < n; j++, i++) { const u = j / long, want = loud * Math.sin(Math.PI * Math.min(1, u * 1.08)) ** .7; gate += (want - gate) * .012; const c = s && u < .4 ? hiss.run(R() * 2 - 1, 3600, .8) && hiss.band * s * Math.sin(Math.PI * u / .4) : 0; one[i] = lid.run(t.sing(pitch * (1 + .05 * Math.sin(u * 3)), .10, .25) * gate + c, lerp(3800, 1700, far), .6); }
      }
      talking = false;
    }
    placed(out, one, 0, .08 + .84 * R(), lerp(1, .5, far));
  }
  hall(out, rate, { fade: 1.1, dark: 2200, wet: .55, size: 1.5, dry: .75 });
  return finish(out.map(d => loop(d, over)), rate, { rise: 0, fall: 0, peak: .8 });
});

/** Hands. Everybody claps at a pace of their own, cupped or flat, and the walls answer. */
function hands(out, rate, R, { people = 40, from = .1, until = 2.6, level = .5 }) {
  const n = out[0].length, one = new Float32Array(Math.round(rate * .05));
  for (let who = 0; who < people; who++) {
    const cup = R(), hz = 650 + 1700 * cup, q = 1.1 + R(), pace = .20 + .12 * R(), pan = R(), far = .35 + .65 * R() ** 1.5, end = until * (.55 + .45 * R());
    for (let t = from + R() * .7; t < end; t += pace * (.9 + .2 * R())) { const at = Math.round(t * rate); if (at > n - one.length) break; one.fill(0); const k = 1 - smooth(end - 1, end, t) * .7; grain(one, rate, R, 0, hz * (.92 + .16 * R()), q, .0035 + .003 * (1 - cup), k); grain(one, rate, R, Math.round(rate * .0012), 2600, .7, .0012, .35 * k); placed(out, one, at, pan, far * level); }
  }
}
/** A street that is glad. shouts: how many call out, claps: how many hands, whistles: through the fingers. */
export const cheer = (rate, { length = 4.2, shouts = 30, claps = 50, whistles = 1, roar = .5, hard = 4, key = 1 } = {}) => halved(rate, rate => {
  const n = Math.round(rate * length), out = [new Float32Array(n), new Float32Array(n)], one = new Float32Array(n), S = mulberry(key * 977);
  for (let who = 0; who < shouts; who++) {
    const R = mulberry(key * 700 + who), { tall, hz } = person(R), t = new Throat(rate, R, tall), kind = R(), at = .01 + .42 * R() ** 1.8, long = .55 + 1.4 * R(), far = R(), high = kind < .38 ? 2.5 + 1.1 * R() : 1.55 + .6 * R(), lid = new Filter(rate), husky = .16 + .22 * R(), shake = 5 + 3 * R(); one.fill(0);
    t.vowel(kind < .38 ? "u" : kind < .62 ? "e" : kind < .84 ? "o" : "a"); const turn = kind < .38 ? null : kind < .62 ? "y" : "a"; let turned = false; const i0 = Math.round(at * rate), i1 = Math.min(n, i0 + Math.round(long * rate));
    for (let i = i0; i < i1; i++) { const u = (i - i0) / (i1 - i0), arch = kind < .38 ? .62 + .5 * Math.sin(Math.PI * Math.min(1, u * 1.15)) : .82 + .26 * smooth(0, .22, u) - .22 * smooth(.45, 1, u); if (turn && !turned && u > .3) { turned = true; t.vowel(turn); } one[i] = lid.run(t.sing(hz * high * arch * (1 + .012 * Math.sin(i / rate * TAU * shake)), husky, 1) * smooth(0, .09, u) * smooth(1, .5, u), lerp(5200, 2000, far), .6); }
    placed(out, one, 0, .06 + .88 * R(), lerp(1, .42, far));
  }
  // so many more, further off, that no voice is left in it: only breath and an open "ah"
  for (let ch = 0; ch < 2; ch++) { const R = mulberry(key * 90 + ch), f = [new Filter(rate), new Filter(rate), new Filter(rate)], w = wander(R, rate, 7); for (let i = 0; i < n; i++) { const t = i / rate, x = R() * 2 - 1, e = smooth(.02, .38, t) * Math.exp(-Math.max(0, t - .7) / .85) * (.7 + .5 * w()) * roar; f[0].run(x, 640, 1.5); f[1].run(x, 1250, 1.6); f[2].run(x, 2700, 1.1); out[ch][i] += (f[0].band * .8 + f[1].band + f[2].band * .45) * e; } }
  for (let k = 0; k < whistles; k++) { const at = .25 + S() * 1.1, hz = 1750 + 700 * S(), long = .35 + .3 * S(); one.fill(0); let p = 0; const i0 = Math.round(at * rate), m = Math.round(long * rate); for (let i = 0; i < m && i0 + i < n; i++) { const u = i / m; p += TAU * hz * (u < .45 ? .82 + .5 * u : 1.12 - .5 * (u - .45)) / rate; one[i0 + i] = (Math.sin(p) + (S() - .5) * .25) * Math.sin(Math.PI * u) ** .6; } placed(out, one, 0, S(), .10); }
  if (claps) hands(out, rate, S, { people: claps, until: length - .8, level: hard });
  hall(out, rate, { fade: 1.25, dark: 2600, wet: .5, size: 1.6, dry: .72 });
  return finish(out, rate, { rise: .01, fall: .7 });
});

/** A singer in the opera house, a street away. Up here the voice opens its mouth until the first hollow meets the note. */
export function soprano(rate, hz, { length = 3 } = {}) {
  const R = mulberry(Math.round(hz) + 5), out = seconds(rate, length), slow = wander(R, rate, 4), air = new Filter(rate), F = [Math.max(820, hz * 1.04), Math.max(1280, hz * 1.9), 2850, 3300, 4100], B = [110, 150, 210, 230, 320], G = [1, .5, .62, .5, .16], over = [];
  for (let k = 1; k * hz < Math.min(6000, rate * .42); k++) { let g = 0; F.forEach((f, j) => { g += G[j] / Math.sqrt(1 + ((k * hz - f) / B[j]) ** 2); }); over.push(g * k ** -1.05); }
  let p = 0; for (let i = 0; i < out.length; i++) {
    const t = i / rate, e = smooth(0, .16, t) * (1 - smooth(length * .52, length * .97, t)), sway = smooth(.28, .9, t) * Math.sin(TAU * (5.5 + .5 * slow()) * t), cents = 52 * sway - 70 * Math.exp(-t / .05); p += TAU * hz * 2 ** (cents / 1200) / rate; let y = 0;
    for (let k = 0; k < over.length; k++) y += over[k] * (1 + sway * .12 * (k ? 1 : .4)) * Math.sin(p * (k + 1)); air.run(R() * 2 - 1, 2900, .9); out[i] = e * (.8 + .2 * smooth(0, 1, t)) * (y + air.band * .018);
  }
  return finish([out], rate, { rise: .01, fall: .4 });
}

// ---- animals
/** An owl that nobody sees. 0: the eagle owl's one deep call; 1: the tawny owl's long one, a hush, and then the shaking answer; 2: deep again, twice. */
export const owl = (rate, v) => shaped(rate, [2, 4.6, 3][v % 3], 900 + v, (d, R) => {
  const soft = new Filter(rate), hoot = (at, long, hz, to, level, shake = 0) => { let p = 0; const n = Math.round(long * rate), i0 = Math.round(at * rate); for (let i = 0; i < n && i0 + i < d.length; i++) { const u = i / n, t = i / rate, f = hz + (to - hz) * smooth(.3, 1, u) - hz * .10 * Math.exp(-t / .03), e = Math.sin(Math.PI * Math.min(1, u * 1.04)) ** .8 * (shake ? .25 + .75 * Math.max(0, Math.sin(TAU * shake * t)) ** 1.4 * lerp(.5, 1, u) : 1); p += TAU * f / rate; soft.run(R() * 2 - 1, f, 6); d[i0 + i] += level * e * (Math.sin(p) + .14 * Math.sin(2 * p) + .04 * Math.sin(3 * p) + soft.band * .10); } };
  const low = hertz(66), high = hertz(78); if (v % 3 === 1) { hoot(.05, .85, high, high * .94, 1); hoot(2.35, .16, high * .92, high * .92, .4); hoot(2.7, 1.55, high * .98, high * .88, .85, 7.5); } else { hoot(.05, .46, low, low * .89, 1); hoot(.72, .24, low * .84, low * .80, .5); if (v % 3 === 2) hoot(1.9, .46, low, low * .89, .7); }
}, { rise: .01, fall: .2 });
/** A small toad that sounds like a glass bell, one soft "poo". */
export const toad = (rate, hz) => { const d = seconds(rate, .3); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / rate, e = smooth(0, .03, t) * (1 - smooth(.09, .28, t)); p += TAU * hz * (1 - .012 * t) / rate; d[i] = e * (Math.sin(p) + .05 * Math.sin(2 * p)); } return finish([d], rate, { rise: .004, fall: .08 }); };
/** Goats have an opinion about everything. */
export const goat = (rate, v) => shaped(rate, .95, 940 + v, (d, R) => { const t0 = new Throat(rate, R, 1.12 + .1 * v), hz = [310, 260, 390][v % 3]; t0.vowel("e"); for (let i = 0; i < d.length; i++) { const t = i / rate, shake = Math.sin(TAU * (11 + v) * t), u = t / .9; if (i === Math.round(.25 * rate)) t0.vowel("a"); d[i] = t0.sing(hz * (1.05 - .18 * u + .035 * shake), .16) * smooth(0, .05, t) * smooth(.93, .5, t) * (.68 + .32 * shake); } }, { rise: .01, fall: .15 });
/** Cranes, a long way up: a trumpet that rolls, because their windpipe is as long as they are. */
export const crane = (rate, v) => shaped(rate, 1.15, 950 + v, (d, R) => { const hz = [620, 700, 560][v % 3], lid = new Filter(rate), a = new Filter(rate); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / rate, long = .62 + .12 * v, u = t / long, f = hz * (.80 + .24 * smooth(0, .16, u) - .13 * smooth(.6, 1, u)); p += TAU * f / rate; let y = 0; for (let k = 1; k < 7; k++) y += Math.sin(p * k + k) * [0, .7, 1, .7, .4, .2, .1][k]; const roll = .45 + .55 * Math.sin(TAU * (27 - 3 * v) * t) ** 2; a.run(y, 1500, 1); d[i] = lid.run(a.band + y * .3, 3000, .6) * roll * smooth(0, .06, u) * smooth(1.02, .7, u); } }, { rise: .01, fall: .4 });
/** The great stag lets go of its breath. */
export const snort = (rate, v) => shaped(rate, 1.5, 960 + v, (d, R) => { const a = new Filter(rate), b = new Filter(rate), flutter = wander(R, rate, 28); for (let i = 0; i < d.length; i++) { const t = i / rate, x = R() * 2 - 1, e = smooth(0, .07, t) * Math.exp(-Math.max(0, t - .12) / (.26 + .06 * v)); a.run(x, 330 - 90 * t, 1.6); b.run(x, 980 - 260 * t, 1.4); d[i] = e * (a.band * 1.2 + b.band * .5) * (.55 + .65 * flutter()); } }, { rise: .01, fall: .3 });
/** A long call that bends, heard through a lot of water: rich near its middle, pure at its ends. */
export const whale = (rate, v) => shaped(rate, 6.2, 780 + v, (d, R) => {
  const lines = [[[0, 146], [.5, 150], [1.5, 220], [2.6, 196], [3.9, 294], [6, 262]], [[0, 220], [1, 196], [2.2, 247], [4, 147], [6, 131]], [[0, 98], [2.2, 110], [3.6, 165], [4.7, 147], [6, 147]], [[0, 294], [.8, 330], [1.9, 247], [3.4, 262], [4.4, 196], [6, 220]]], line = lines[v % 4], a = new Filter(rate), b = new Filter(rate), rough = wander(R, rate, 9), noise = pink(R); let p = 0;
  for (let i = 0; i < d.length; i++) { const t = i / rate; let k = 1; while (k < line.length - 1 && t > line[k][0]) k++; const [t0, h0] = line[k - 1], [t1, h1] = line[k], u = smooth(t0, t1, t), mid = Math.sin(Math.PI * clamp(t / 5.8)), hz = h0 * (h1 / h0) ** u * (1 + .007 * Math.sin(TAU * 4.6 * t) * smooth(.6, 2, t)); p += TAU * hz / rate; const y = Math.sin(p) + mid * (.42 * Math.sin(2 * p) + .24 * Math.sin(3 * p) + .12 * Math.sin(4 * p) + .07 * Math.sin(6 * p)) + noise() * .05 * mid; b.run(y, 700 + 500 * rough(), 2); d[i] = (a.run(y, 420 + 420 * mid, .9) + b.band * .25 * mid) * smooth(0, .9, t) * (1 - smooth(4, 6.1, t)); }
}, { rise: .02, fall: .6 });
/** The great one below counts slowly: clicks that you feel, each with its own small echo. */
export const clicks = (rate, v) => shaped(rate, 7, 990 + v, (d, R) => { const gap = [.92, 1.25, .7][v % 3]; for (let k = 0; k * gap < 5.4; k++) { const at = Math.round((.05 + k * gap * (1 + .015 * R())) * rate), level = .5 + .5 * Math.sin(Math.PI * (k + 1) / (5.4 / gap + 1)); grain(d, rate, R, at, 2300, 2.2, .0035, level); grain(d, rate, R, at, 640, 1.4, .008, .8 * level); grain(d, rate, R, at + Math.round(.0062 * rate), 2100, 2.2, .003, .4 * level); for (const [e, g] of [[.19, .16], [.43, .08]]) grain(d, rate, R, at + Math.round(e * rate), 900, .9, .05, g * level, .01); } }, { rise: .002, fall: .4 });
