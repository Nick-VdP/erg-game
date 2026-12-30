// Every sound that answers the game, by name. Each has two forms: with the game's own music, where it may be a note of
// the chord that is sounding, and over someone else's music, where it has no pitch at all, so it can never be out of tune.
//
// s.tone(instrument, which, low, level, after, seat, wet): the which-th note of the chord above `low` (-1: its root)
// s.hit(sound, level, after, wet, speed): something without a pitch. k: how strong, 0 to 1
const OARS = {
  water: { in: ["dip", .34], through: ["rush", .12], out: ["lift", .17] }, ice: { in: ["bite", .34], through: ["runners", .13], out: ["bite", .07] },
  air: { in: ["wing", .16], through: ["wing", .08], out: ["wing", .05] }, under: { in: ["under", .15], through: ["under", .07], out: ["under", .05] },
};
const run = (s, on, notes, low, level, gap, wet = 1) => notes.forEach((n, i) => s.tone(on, n, low, level * (1 - i * .03), i * gap, i % 3, wet));
const taps = (s, n, level, gap = .11) => { for (let i = 0; i < n; i++) s.hit("tap", level * (.75 + .25 * (i + 1) / n), i * gap, 0, 1 + i * .12); };

export const EFFECTS = {
  drive: { full: (s, k) => { const o = OARS[s.oars]; s.hit(o.in[0], o.in[1] * (.55 + .55 * k), 0, 0, 1.06 - .14 * k); s.hit(o.through[0], o.through[1] * (.5 + .7 * k), .07, 0, .94 + .16 * k); } },
  recovery: { full: s => { const o = OARS[s.oars]; s.hit(o.out[0], o.out[1], 0, 0, .95 + Math.random() * .1); } },
  crystal: { gap: .05, full: (s, k, n = 0) => s.tone("bells", n % 6, 81, .075, 0, n % 3), own: (s, k, n = 0) => s.hit("puff", .09, 0, 0, 1.5 + (n % 6) * .06) },
  big: { full: s => { run(s, "bells", [0, 1, 2, 4, 6], 72, .093, .085); s.tone("her", 3, 69, .085, .34, 1, 3); s.hit("surge", .085, 0, 0, 1.4); }, own: s => { s.hit("surge", .224, 0, 0, 1.4); taps(s, 3, .224, .09); } },
  missed: { full: s => { s.tone("lute", 1, 55, .10, 0, 0); s.tone("lute", 0, 50, .09, .2, 0); }, own: s => s.hit("tap", .112, 0, 0, .7) },
  ready: { full: s => { run(s, "marimba", [0, 2, 3], 60, .124, .14); run(s, "bells", [0, 2, 3], 72, .037, .14); s.hit("drum", .099, .28, 1); }, own: s => { taps(s, 3, .36, .13); } },
  pull: { full: (s, k, n = 1) => { s.hit("drum", .272 + n * .05, 0, 1); s.tone("round", -1, 33, .128, 0, 1, 0); s.tone("marimba", n, 60, .128, .01, 0); s.tone("marimba", n + 2, 60, .104, .01, 2); }, own: (s, k, n = 1) => { s.hit("tap", .36, 0, 0, .8 + n * .12); s.hit("dip", .3, 0, 0, .8); } },
  boost: { full: s => { s.hit("surge", .37, 0, 1); s.hit("drum", .37, 0, 1); s.tone("round", -1, 33, .176, 0, 1, 0); run(s, "harp", [0, 1, 2, 3, 4, 5, 6, 7], 57, .123, .06, 3); run(s, "bells", [0, 1, 3], 76, .062, .19, 3); }, own: s => { s.hit("surge", .34); s.hit("dip", .22, 0, 0, .75); } },
  boostEnd: { full: s => { s.hit("surge", .10, 0, 0, .75); s.tone("harp", 2, 57, .08, 0, 0); s.tone("harp", 0, 57, .08, .16, 2); }, own: s => s.hit("surge", .08, 0, 0, .75) },
  challenge: { full: s => { s.tone("her", 1, 64, .043, 0, 1, 3); s.tone("her", 3, 64, .049, .24, 1, 3); s.tone("marimba", 1, 57, .06, 0, 0); s.tone("marimba", 3, 57, .068, .24, 2); }, own: s => { taps(s, 2, .418, .19); } },
  step: { full: (s, k, n = 1) => { s.tone("marimba", n - 1, 62, .19, 0, 0); s.tone("bells", n - 1, 74, .055, 0, 2); }, own: (s, k, n = 1) => s.hit("tap", .4, 0, 0, .9 + Math.min(8, n) * .07) },
  done: { full: s => { run(s, "marimba", [0, 1, 2, 3], 60, .11, .10); run(s, "bells", [2, 3, 5], 72, .046, .13, 3); s.tone("her", 3, 72, .058, .38, 1, 3); s.tone("round", -1, 33, .093, 0, 1, 0); }, own: s => { taps(s, 4, .32, .09); s.hit("puff", .192, .36); } },
  mark: { full: s => { run(s, "harp", [0, 1, 2, 3, 4, 6], 55, .135, .15, 3); s.tone("her", 4, 69, .075, .62, 1, 3); s.tone("round", -1, 33, .15, 0, 1, 0); s.hit("drum", .165, 0, 2); }, own: s => { s.hit("surge", .256, 0, 0, 1.1); taps(s, 2, .272, .2); } },
  world: { full: s => { s.tone("round", -1, 33, .171, 0, 1, 3); run(s, "harp", [0, 2, 3, 4, 5, 6, 7], 50, .144, .24, 3); s.tone("her", 3, 69, .099, 1.7, 1, 3); s.hit("surge", .126, 0, 2, .8); }, own: s => s.hit("surge", .22, 0, 0, .8) },
  uneven: { full: () => {} },                                    // no buzzer: the music simply does not take its next step

  rope: { gap: .2, full: (s, k) => { s.tone("stringBass", -1, 38, .13 * k, 0, 1); s.tone("lute", 1, 45, .078 * k, .05, 1); }, own: (s, k) => s.hit("tap", .192 * k, 0, 0, .55) },
  snap: { gap: 1, full: (s, k) => s.hit("snap", .55 * k, 0, 2) },
  moths: { gap: .5, full: (s, k) => s.hit("moths", .12 * k, 0, 1) },
  thunder: { gap: .6, full: (s, k) => s.hit("thunder", .62 * k * (.5 + .5 * k), .02, 2, .75 + .35 * k), own: (s, k) => s.hit("thunder", .42 * k, 0, 0, .75 + .35 * k) },
  crack: { gap: .12, full: (s, k) => s.hit("crack", .34 * k, 0, 2, .8 + .3 * Math.random()), own: (s, k) => s.hit("tap", .432 * k, 0, 0, .5) },
  whale: { gap: 2, full: (s, k) => s.hit("whale", .13 * k, 0, 2), own: () => {} },
  groan: { gap: 2, full: (s, k) => s.hit("groan", .12 * k, 0, 2), own: () => {} },
  firework: { gap: .1, full: (s, k) => s.hit("firework", .30 * k, 0, 2, .85 + .3 * Math.random()), own: (s, k) => s.hit("firework", .16 * k) },
  cheer: { gap: .8, full: (s, k) => s.hit("cheer", .136 * k, 0, 1, .95 + .1 * Math.random()), own: (s, k) => s.hit("cheer", .12 * k) },
  drum: { gap: .1, full: (s, k) => s.hit("drum", .32 * k, 0, 2), own: (s, k) => s.hit("tap", .2 * k, 0, 0, .5) },
  splash: { gap: .1, full: (s, k) => { s.hit("dip", .34 * k, 0, 0, .8); s.hit("lift", .26 * k, .05, 0, .85); } },
  // these go on for as long as they are asked for, a few seconds at a time
  waterfall: { stays: "falls", level: .34, own: .20 }, crowd: { stays: "crowd", level: .26, own: .10 }, wind: { stays: "gale", level: .32, own: .16 },
};
/** Other names for the same things, so a guess finds them. */
const ALSO = { power: "big", bigCrystal: "big", landmark: "mark", arrive: "mark", enter: "world", challengeStep: "step", challengeDone: "done", ice: "crack", iceCrack: "crack", moth: "moths", falls: "waterfall", fireworks: "firework", rushed: "uneven", ropeBreak: "snap" };
export const NAMES = Object.keys(EFFECTS);
export const effect = name => EFFECTS[Object.hasOwn(EFFECTS, name) ? name : Object.hasOwn(ALSO, name) ? ALSO[name] : ""] ?? null;
/** The sounds an effect may need, so a world can have them ready. */
export const NEEDS = ["bells", "her", "marimba", "harp", "lute", "round", "stringBass", "drum", "surge", "tap", "puff"];
export const oarsOf = kind => { const o = OARS[kind]; return [...new Set([o.in[0], o.through[0], o.out[0]])]; };
export const EXTRA = { river: ["moths", "falls"], stair: ["falls"], wood: ["moths"], city: ["cheer", "crowd", "firework", "snap"], deep: ["whale"], white: ["crack", "groan"], storm: ["thunder"], empty: [] };
