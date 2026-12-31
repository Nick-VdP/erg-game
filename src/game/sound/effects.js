// Every sound that answers the game, by name. Each has two forms: with the game's own music, where it may be a note of
// the chord that is sounding, and over someone else's music, where it has no pitch at all, so it can never be out of tune.
//
// s.tone(instrument, which, low, level, after, seat, wet): the which-th note of the chord above `low` (-1: its root)
// s.toll(bell, which, low, level, after, seat, wet): the same for bells, on notes where the third that sounds in every bell fits the key
// s.tune(instrument, which, level, after, seat, wet): the which-th note of her theme, as far as this world knows it
// s.rung(instrument, step, root, level, after, seat, wet): one step of the scale, whatever chord there is
// s.hit(sound, level, after, wet, speed): something without a pitch. k: how strong, 0 to 1. n: which one of a row
// lean: [how far, seconds]: the music leans back that far for that long, because this matters more
const OARS = {
  water: { in: ["dip", .25], through: ["rush", .085], out: ["lift", .10] }, ice: { in: ["bite", .24], through: ["runners", .095], out: ["bite", .05] },
  air: { in: ["wing", .13], through: ["wing", .065], out: ["wing", .045] }, under: { in: ["under", .15], through: ["under", .07], out: ["under", .05] }, stars: { in: ["sift", .10], through: ["wing", .05], out: ["sift", .06] },
};
const run = (s, on, notes, low, level, gap, wet = 1) => notes.forEach((n, i) => s.tone(on, n, low, level * (1 - i * .03), i * gap, i % 3, wet));
const taps = (s, n, level, gap = .11) => { for (let i = 0; i < n; i++) s.hit("tap", level * (.75 + .25 * (i + 1) / n), i * gap, 0, 1 + i * .12); };
/** Things of the world: hits sound in both forms, notes only with the game's music. */
const thing = (hits, notes, more) => ({ full: (s, k, n = 0) => { hits(s, k, n); notes?.(s, k, n); }, own: hits, ...more });
/** What only has a voice or a note is left out over other music, or becomes something dull. */
const voiced = (full, own = () => {}, more) => ({ full, own, ...more });

export const EFFECTS = {
  // ---- what every row has
  drive: { full: (s, k) => { const o = OARS[s.oars]; s.hit(o.in[0], o.in[1] * (.55 + .55 * k), 0, 0, 1.06 - .14 * k); s.hit(o.through[0], o.through[1] * (.5 + .7 * k), .07, 0, .94 + .16 * k); } },
  recovery: { full: s => { const o = OARS[s.oars]; s.hit(o.out[0], o.out[1]); } },
  crystal: { gap: .05, full: (s, k, n = 0) => s.tone("bells", n % 6, 81, .062, 0, n % 3), own: (s, k, n = 0) => s.hit("puff", .09, 0, 0, 1.5 + (n % 6) * .06) },
  big: { full: s => { run(s, "bells", [0, 1, 2, 4, 6], 72, .085, .085); s.tone("her", 3, 69, .075, .34, 1, 3); s.hit("surge", .085, 0, 0, 1.4); }, own: s => { s.hit("surge", .224, 0, 0, 1.4); taps(s, 3, .224, .09); } },
  missed: { full: s => { s.tone("lute", 1, 55, .10, 0, 0); s.tone("lute", 0, 50, .09, .2, 0); }, own: s => s.hit("tap", .112, 0, 0, .7) },
  ready: { full: s => { run(s, "marimba", [0, 2, 3], 60, .124, .14); run(s, "bells", [0, 2, 3], 72, .037, .14); s.hit("drum", .099, .28, 1); }, own: s => { taps(s, 3, .36, .13); } },
  pull: { full: (s, k, n = 1) => { s.hit("drum", .272 + n * .05, 0, 1); s.tone("round", -1, 33, .128, 0, 1, 0); s.tone("marimba", n, 60, .128, .01, 0); s.tone("marimba", n + 2, 60, .104, .01, 2); }, own: (s, k, n = 1) => { s.hit("tap", .36, 0, 0, .8 + n * .12); s.hit("dip", .3, 0, 0, .8); } },
  boost: { full: s => { s.hit("surge", .37, 0, 1); s.hit("drum", .37, 0, 1); s.tone("round", -1, 33, .176, 0, 1, 0); run(s, "harp", [0, 1, 2, 3, 4, 5, 6, 7], 57, .123, .06, 3); run(s, "bells", [0, 1, 3], 76, .062, .19, 3); }, own: s => { s.hit("surge", .34); s.hit("dip", .22, 0, 0, .75); } },
  boostEnd: { full: s => { s.hit("surge", .10, 0, 0, .75); s.tone("harp", 2, 57, .08, 0, 0); s.tone("harp", 0, 57, .08, .16, 2); }, own: s => s.hit("surge", .08, 0, 0, .75) },
  challenge: { full: s => { s.tone("her", 1, 64, .036, 0, 1, 3); s.tone("her", 3, 64, .041, .24, 1, 3); s.tone("marimba", 1, 57, .06, 0, 0); s.tone("marimba", 3, 57, .068, .24, 2); }, own: s => { taps(s, 2, .418, .19); } },
  step: { full: (s, k, n = 1) => { s.tone("marimba", n - 1, 62, .14 * k, 0, 0); s.tone("bells", n - 1, 74, .042 * k, 0, 2); }, own: (s, k, n = 1) => s.hit("tap", .4 * k, 0, 0, .9 + Math.min(8, n) * .07) },
  done: { lean: [.6, 1.6], full: (s, k) => { run(s, "marimba", [0, 1, 2, 3], 60, .11 * k, .10); run(s, "bells", [2, 3, 5], 72, .046 * k, .13, 3); s.tone("her", 3, 72, .055, .38, 1, 3); s.tone("round", -1, 33, .093, 0, 1, 0); }, own: s => { taps(s, 4, .32, .09); s.hit("puff", .192, .36); } },
  mark: { lean: [.5, 3], full: s => { run(s, "harp", [0, 1, 2, 3, 4, 6], 55, .135, .15, 3); s.tone("her", 4, 69, .07, .62, 1, 3); s.tone("round", -1, 33, .15, 0, 1, 0); s.hit("drum", .165, 0, 2); }, own: s => { s.hit("surge", .256, 0, 0, 1.1); taps(s, 2, .272, .2); } },
  world: { lean: [.3, 5], full: s => { s.tone("round", -1, 33, .171, 0, 1, 3); run(s, "harp", [0, 2, 3, 4, 5, 6, 7], 50, .144, .24, 3); s.tone("her", 3, 69, .09, 1.7, 1, 3); s.hit("surge", .126, 0, 2, .8); }, own: s => s.hit("surge", .22, 0, 0, .8) },
  uneven: { full: () => {} },                                    // no buzzer: the music simply does not take its next step

  // ---- ropes, wood, cloth, small lights
  rope: thing((s, k) => { s.hit("creak", .10 * k, .02, 0, 1.25); s.hit("tap", .10 * k, 0, 0, .55); }, (s, k) => { s.tone("stringBass", -1, 38, .13 * k, 0, 1); s.tone("lute", 1, 45, .078 * k, .05, 1); }, { gap: .2 }),
  snap: thing((s, k) => s.hit("snap", .62 * k, 0, 2), (s, k) => { s.tone("stringBass", -1, 31, .16 * k, .01, 1); }, { gap: 1, lean: [.15, 3.5] }),
  creak: thing((s, k) => s.hit("creak", .30 * k, 0, 2), null, { gap: .5 }),
  gate: thing((s, k) => { s.hit("creak", .34 * k, 0, 2, .72); s.hit("rush", .16 * k, .25, 2, .7); s.hit("latch", .3 * k, 0, 2, .5); }, null, { gap: 1 }),       // a heavy gate in water
  lantern: thing((s, k) => s.hit("flame", .17 * k, 0, 1), (s, k, n) => s.tone("glow", n % 4, 57, .034 * k, .09, n % 3, 3), { gap: .12 }),
  window: thing((s, k) => s.hit("latch", .20 * k, 0, 1), (s, k, n) => s.tone("glow", 1 + n % 4, 60, .030 * k, .03, n % 3, 3), { gap: .7 }),
  flag: thing((s, k) => { s.hit("tap", .10 * k, 0, 0, 1.6); s.hit("cloth", .30 * k, .01, 1, 1.05); }, null, { gap: .2 }),
  sails: thing((s, k) => { s.hit("cloth", .34 * k, 0, 2, .52); s.hit("creak", .13 * k, .22, 2, .8); }, null, { gap: .3 }),
  scratch: thing((s, k, n) => s.hit("scratch", .15 * k * (n % 5 === 4 ? 1.25 : 1), 0, 3, n % 5 === 4 ? .8 : 1), null, { gap: .1 }),
  // ---- what lives there
  moths: thing((s, k) => s.hit("moths", .13 * k, 0, 1), null, { gap: .5 }),
  birds: thing((s, k) => s.hit("wings", .15 * k, 0, 1), null, { gap: .25 }),
  cranes: voiced((s, k, n = 0) => { s.hit("crane", .085 * k, 0, 2, 1 - .05 * (n % 3)); s.hit("crane", .055 * k, .55 + .3 * Math.random(), 2, .94); s.hit("wing", .10 * k, .1, 0, .8); }, (s, k) => s.hit("wing", .10 * k, 0, 0, .8), { gap: .8 }),
  owl: voiced((s, k) => s.hit("owl", .040 * k, 0, 2), undefined, { gap: 5 }),
  toad: voiced((s, k, n) => { s.tone("toad", n, 76, .016 * k, 0, n % 3, 2); if (Math.random() < .5) s.tone("toad", n + 1, 76, .010 * k, .62, (n + 1) % 3, 2); }),
  goats: voiced((s, k) => { for (let i = 0; i < 4; i++) s.hit("clonk", .13 * k * (1 - .15 * i), .05 + i * (.11 + .08 * Math.random()), 2, .92 + .16 * Math.random()); if (Math.random() < .45) s.hit("goat", .06 * k, .8, 2); }, (s, k) => s.hit("tap", .08 * k, .1), { gap: 1 }),
  whale: voiced((s, k) => s.hit("whale", .058 * k, 0, 2), undefined, { gap: 2, lean: [.45, 5] }),
  clicks: thing((s, k) => s.hit("clicks", .42 * k, 0, 2), null, { gap: 6 }),
  stag: thing((s, k, n) => { s.hit("dip", .22 * k, 0, 2, .5); s.hit("plunge", .06 * k, .03, 2, .8 + .1 * (n % 2)); }, null, { gap: .15 }),          // one step of something very large, in water up to its knees
  snort: thing((s, k) => s.hit("snort", .20 * k, 0, 2, .72), null, { gap: 2 }),
  shoal: thing((s, k) => { s.hit("moths", .16 * k, 0, 2, .55); s.hit("under", .10 * k, .05, 0, 1.4); }, null, { gap: .4 }),
  hoof: thing((s, k) => { s.hit("hoof", .24 * k, 0, 1); s.hit("hoof", .14 * k, .19 + .05 * Math.random(), 1, 1.1); }, null, { gap: .1 }),
  herd: thing((s, k) => { s.hit("herd", .42 * k, 0, 1); s.hit("snort", .12 * k, .1, 2, .95); }, (s, k) => { run(s, "glow", [0, 1, 2, 4], 52, .035 * k, .22, 3); }, { gap: 4, lean: [.5, 4] }),
  fish: thing((s, k) => { s.hit("drip", .10 * k, 0, 1, .45); s.hit("lift", .08 * k, .02, 0, 1.1); }, null, { gap: .12 }),
  dread: thing((s, k) => { s.hit("thunder", .16 * k, 0, 2, .5); }, (s, k) => { s.tone("sink", -1, 26, .13 * k, 0, 1, 2); s.hit("groan", .14 * k, .4, 2, .8); }, { gap: 3, lean: [.2, 6] }),       // a light that is not hers
  jaws: thing((s, k) => s.hit("jaws", .42 * k, 0, 2), null, { gap: 1 }),
  // ---- water, snow and ice
  splash: thing((s, k) => { if (k < .4) { s.hit("dip", .60 * k, 0, 0, .8); s.hit("lift", .46 * k, .05, 0, .85); } else { s.hit("plunge", .50 * k * k + .04, 0, 1, 1.12 - .24 * k); s.hit("dip", .26 * k, 0, 0, .62); } }, null, { gap: .1 }),
  leap: thing((s, k) => { s.hit("surge", .26 * k, 0, 1, 1.15); s.hit("lift", .16 * k, 0, 0, .8); }, (s, k) => run(s, "harp", [0, 1, 2, 3, 4], 62, .07 * k, .12, 3), { gap: .8, lean: [.45, 1.6] }),       // over the edge, and nothing under you
  drip: thing((s, k, n) => s.hit("drip", .075 * k, 0, 3, .85 + .07 * (n % 6)), null, { gap: 1.3 }),
  fountain: thing((s, k) => { s.hit("puff", .16 * k, 0, 1, .55); s.hit("surge", .10 * k, 0, 0, 1.7); }, null, { gap: .2 }),
  crack: thing((s, k) => s.hit("crack", .30 * k, 0, 2, .8 + .3 * Math.random()), null, { gap: .12 }),
  ping: thing((s, k) => s.hit("crack", .05 * k, 0, 2, 1.5 + .5 * Math.random()), null, { gap: 2 }),            // somewhere far off the ice settles
  groan: voiced((s, k) => s.hit("groan", .14 * k, 0, 2), (s, k) => s.hit("thunder", .10 * k, 0, 0, .6), { gap: 2 }),
  icefall: thing((s, k) => s.hit("icefall", .25 * k, 0, 2), null, { gap: .4, lean: [.6, 2] }),
  shatter: thing((s, k) => { s.hit("shatter", .62 * k, 0, 3); }, (s, k) => run(s, "needle", [5, 3, 4, 2, 1], 78, .03 * k, .17, 3), { gap: 1, lean: [.25, 3] }),
  avalanche: thing((s, k) => { s.hit("avalanche", .72 * k, 0, 2); s.hit("thunder", .16 * k, .4, 2, .55); }, null, { gap: 8, lean: [.12, 9] }),
  glide: voiced((s, k, n = 0) => s.tone("tick", Math.min(n, 7), 76, .034 * k * (1 - .07 * Math.min(n, 9)), 0, n % 3, 3), (s, k) => s.hit("puff", .012 * k, 0, 0, 1.9), { gap: .15 }),
  // ---- bells and glass
  bell: voiced((s, k, n = 0) => s.toll("bell", n, 71, .17 * k, 0, 1, 3), (s, k) => s.hit("tap", .30 * k, 0, 0, .8), { gap: .2, lean: [.6, 2.4] }),            // a ship's bell under snow
  gatebell: voiced((s, k, n = 0) => { s.toll("bell", n % 4, 52, .27 * k, 0, 1, 3); s.toll("bell", 1 + n % 4, 64, .05 * k, .02, 2, 2); }, (s, k) => { s.hit("tap", .5 * k, 0, 0, .45); s.hit("surge", .12 * k, 0, 0, .7); }, { gap: .5, lean: [.35, 4.5] }),       // as tall as a house, over a fall
  underbell: voiced((s, k, n = 0) => { s.toll("sunk", n % 3, 47, .22 * k, 0, 1, 3); s.toll("sunk", 1 + n % 3, 58, .05 * k, .5, 0, 2); }, (s, k) => s.hit("under", .24 * k, 0, 0, .6), { gap: .4, lean: [.45, 3.5] }),       // a church that went under with its bell
  toll: voiced((s, k, n = 0) => s.toll("sunk", n % 3, 38, .25 * k, 0, 1, 2), (s, k) => s.hit("under", .26 * k, 0, 0, .5), { gap: 2, lean: [.3, 6] }),              // the great ones on chains, in the deep
  handbell: voiced((s, k, n = 0) => s.toll("bell", n, 78, .14 * k, 0, n % 3, 3), (s, k) => s.hit("tap", .22 * k, 0, 0, 1.2), { gap: .2 }),
  chime: voiced((s, k, n = 0) => { s.tone("needle", n % 10, 76, .17 * k, 0, n % 3, 3); s.tone("needle", n % 10 + 2, 76, .055 * k, .06, 2, 2); }, (s, k) => s.hit("tap", .20 * k, 0, 0, 1.6), { gap: .06 }),
  glass: voiced((s, k, n = 0) => { s.tone("rim", n % 7, 67, .085 * k, 0, n % 3, 3); }, (s, k) => s.hit("tap", .14 * k, 0, 0, 1.5), { gap: .1 }),
  gift: voiced((s, k, n = 0) => { s.tone("glow", n % 5, 62, .06 * k, 0, n % 3, 3); s.tone("vibes", 1 + n % 5, 69, .065 * k, .10, (n + 1) % 3, 3); }, (s, k) => s.hit("puff", .10 * k, 0, 0, 1.2), { gap: .15 }),
  shimmer: thing((s, k) => s.hit("sift", .12 * k, 0, 1), (s, k, n = 0) => { for (let i = 0; i < 6; i++) s.tone("glass", (n + i) % 8, 72, .030 * k, i * .075, i % 3, 3); s.tone("glow", n % 4, 57, .035 * k, 0, 1, 3); }, { gap: .3 }),
  // ---- flowers, and light that spreads
  bloom: thing((s, k) => s.hit("sift", .14 * k, .05, 1), (s, k, n = 0) => { for (let i = 0; i < 4; i++) s.tone("glow", (n + i) % 6, 57, .030 * k, i * .16, i % 3, 3); s.tone("harp", 2 + n % 4, 66, .05 * k, .1, 2, 3); }, { gap: .3 }),
  spores: thing((s, k, n = 0) => { s.hit("puff", .26 * k, 0, 2, .42 + .03 * (n % 4)); s.hit("puff", .16 * k, .13, 2, .36); s.hit("sift", .16 * k, .15, 1, .8); }, (s, k, n = 0) => s.tone("glow", n % 5, 50, .040 * k, 0, n % 3, 3), { gap: .3 }),      // a great mushroom breathes out
  rustle: thing((s, k) => { s.hit("cloth", .12 * k, 0, 1, .62); s.hit("sift", .22 * k, 0, 1, .55); }, null, { gap: .3 }),
  warmth: voiced((s, k) => { s.tone("glow", -1, 45, .095 * k, 0, 1, 3); run(s, "glow", [1, 2, 3, 5], 57, .058 * k, .34, 3); }, (s, k) => s.hit("surge", .12 * k, 0, 0, .7), { gap: 1.5, lean: [.5, 3] }),
  found: thing((s, k) => { s.hit("surge", .16 * k, .5, 0, .6); }, s => { s.tone("glow", -1, 38, .11, .3, 1, 3); run(s, "glow", [1, 2, 3, 4], 50, .06, .7, 3); s.tune("her", 0, .075, 2.2); s.tune("her", 1, .085, 3.4); }, { gap: 9, lean: [.1, 7] }),
  lifted: thing((s, k) => { s.hit("creak", .34 * k, 0, 1, 1.15); s.hit("creak", .16 * k, .5, 1, 1.5); s.hit("surge", .26 * k, .7, 2, .62); }, (s, k) => { s.tone("stringBass", -1, 38, .15 * k, 0, 1); s.tone("sink", -1, 33, .14 * k, .8, 1, 3); run(s, "glow", [0, 1, 2, 3, 4, 6], 50, .055 * k, .42, 3); s.tone("her", 4, 69, .07 * k, 3, 1, 3); }, { gap: 6, lean: [.1, 7] }),
  lift: thing((s, k, n = 0) => s.hit("surge", .15 * k, 0, 0, .78 + .035 * (n % 10)), (s, k, n = 0) => { s.tone("glow", n % 7, 57, .045 * k, .1, 1, 3); s.tone("flute", n % 7, 64, .018 * k, .25, 2, 2); }, { gap: .4 }),
  // ---- the city
  cheer: thing((s, k) => { if (k < .5) s.hit("claps", .50 * k + .04, 0, 2, .94 + .1 * Math.random()); else s.hit("cheer", .30 * k, 0, 2, .93 + .1 * Math.random()); }, null, { gap: .8 }),
  farcheer: thing((s, k) => s.hit("cheer", .09 * k, 0, 2, .8), null, { gap: 2 }),
  drums: thing((s, k, n = 0) => { const at = [[0, .5, .75, 1.25], [0, .33, .66, 1], [0, .25, .75, 1, 1.25]][n % 3]; at.forEach((t, i) => s.hit("taiko", (i ? .17 : .34) * k, t * .42, 2, i ? 1.18 : .96)); s.hit("plates", .075 * k, 0, 2); s.hit("plates", .045 * k, at.at(-1) * .42, 2, 1.2); }, null, { gap: .4 }),
  drum: thing((s, k) => s.hit("taiko", .30 * k, 0, 2), null, { gap: .1 }),
  aria: voiced((s, k, n = 1) => { s.tone("soprano", Math.min(6, n), 66, .10 * k, 0, 2, 3); if (n > 2) s.tone("soprano", Math.min(6, n) - 2, 66, .04 * k, .05, 0, 2); }, (s, k) => s.hit("claps", .06 * k, .3), { gap: .8, lean: [.5, 2.6] }),
  forge: thing((s, k) => { s.hit("roar", .30 * k, 0, 1, .9 + .2 * Math.random()); s.hit("latch", .16 * k, .55, 2, 1.5); s.hit("latch", .11 * k, .85, 2, 1.6); }, null, { gap: .5 }),
  rocket: thing((s, k) => s.hit("launch", .15 * k, 0, 2, .9 + .2 * Math.random()), null, { gap: .15 }),
  firework: thing((s, k) => s.hit("firework", .30 * k, 0, 2, .85 + .3 * Math.random()), null, { gap: .1 }),
  dusk: thing((s, k, n = 0) => { s.hit("taiko", .15 * k, 0, 2, .84 - .02 * n); s.hit("surge", .12 * k, .1, 2, .84 - .035 * n); }, (s, k) => s.tone("sink", -1, 26, .11 * k, 0, 1, 2), { gap: .5 }),       // the night comes up from below
  dark: thing((s, k) => s.hit("sigh", .34 * k, 0, 2), null, { gap: 9 }),              // every lamp in the city goes out
  // ---- between the stars, and the end of the story
  figure: thing((s, k) => s.hit("sift", .10 * k, 0, 1), (s, k, n = 0) => { [0, 2, 3].forEach((up, i) => { s.tone("needle", (n + up) % 9, 74, .090 * k * (1 - .15 * i), i * .15, i, 3); }); s.tone("glow", n % 6, 57, .060 * k, .05, 1, 3); }, { gap: .5 }),
  comet: thing((s, k) => { s.hit("surge", .24 * k, 0, 2, 1.35); s.hit("sift", .16 * k, .35, 2, 1.25); }, (s, k, n = 0) => { for (let i = 0; i < 4; i++) s.tone("tick", 5 - i + n % 2, 81, .055 * k * (1 - .15 * i), .25 + i * .09, i % 3, 3); }, { gap: .5 }),
  skip: thing((s, k, n = 0) => s.hit("drip", .16 * k, 0, 1, .62 + .05 * (n % 6)), (s, k, n = 0) => { s.tone("tick", 1 + n % 6, 79, .09 * k, .05, 0, 3); s.tone("tick", 3 + n % 6, 79, .06 * k, .12, 2, 3); }, { gap: .12 }),
  caught: voiced((s, k) => { [0, 2, 1, 3, 2, 4, 6].forEach((n, i) => s.tone("vibes", n, 62, .13 * k * (.8 + .03 * i), i * .105, i % 3, 3)); s.tone("glow", -1, 45, .08 * k, .1, 1, 3); s.tone("glow", 3, 57, .05 * k, .7, 1, 3); }, (s, k) => s.hit("puff", .16 * k, 0, 0, 1.1), { gap: 2, lean: [.4, 3] }),
  stars: thing((s, k) => { s.hit("sift", .36 * k, 0, 1, .82); s.hit("sift", .26 * k, .7, 3, .70); s.hit("sift", .18 * k, 1.5, 2, .60); }, null, { gap: .5 }),
  whirl: thing((s, k) => s.hit("wing", .22 * k, 0, 2, .40), (s, k, n = 0) => { s.tone("sink", -1, 28, .15 * k, 0, 1, 2); for (let i = 0; i < 3; i++) s.tone("glow", i % 2, 40, .06 * k, .35 + i * .85, i % 3, 2); }, { gap: 1 }),
  slip: thing((s, k) => { s.hit("slip", .13 * k, 0, 1); s.hit("tap", .08 * k, 1.05, 1, .5); }, null, { gap: 3 }),
  /** She goes up, a tone at a time, and stops on one that wants to go home. The answer is "fit". */
  ascend: voiced((s, k) => [0, 2, 4, 5, 6, 8].forEach((step, i) => { s.rung("rim", step, 62, (.028 + .004 * i) * k, i * 1.38, i % 3, 3); if (i > 2) s.rung("glow", step - 7, 62, .014 * k, i * 1.38, 1, 2); }), undefined, { gap: 9 }),
  /** It closes, and that is all: no room answers it, and then there is nothing. */
  fit: { gap: 9, full: (s, k) => { s.tone("close", -1, 38, .30 * k, 0, 1, 0); s.tone("close", 1, 45, .07 * k, 0, 1, 0); s.still(3.75); }, own: (s, k) => { s.hit("dip", .10 * k, 0, 0, .5); s.still(3.75); } },
  tide: thing((s, k) => s.hit("tide", .27 * k, 0, 2), null, { gap: 9 }),
  lamp: thing((s, k) => s.hit("flame", .26 * k, 0, 1), (s, k) => { s.tone("glow", -1, 50, .075 * k, .16, 1, 3); s.tone("glow", 2, 57, .050 * k, .30, 1, 3); }, { gap: 2 }),
  // ---- fire and air
  thunder: thing((s, k) => s.hit("thunder", .62 * k * (.5 + .5 * k), .02, 2, .75 + .35 * k), null, { gap: .6, lean: [.5, 2.5] }),
  burner: thing((s, k) => s.hit("burner", .20 * k, 0, 1, .95 + .1 * Math.random()), (s, k) => s.tone("glow", 1, 50, .04 * k, .2, 1, 3), { gap: .6 }),
  balloon: thing((s, k) => { s.hit("burner", .26 * k, 0, 1, .94); s.hit("burner", .20 * k, 2.3, 1, 1.03); s.hit("cloth", .15 * k, .7, 1, .45); s.hit("cloth", .12 * k, 1.9, 1, .4); s.hit("creak", .10 * k, 3.6, 1, 1.1); }, (s, k) => run(s, "glow", [0, 1, 2, 4], 50, .045 * k, 1.1, 3), { gap: 5, lean: [.6, 4] }),
  howl: voiced((s, k) => s.hit("howl", .055 * k, 0, 2), undefined, { gap: 4 }),
  sprite: voiced((s, k) => { s.tone("sink", -1, 26, .055 * k, 0, 1, 2); s.tone("glow", 1, 45, .012 * k, .3, 1, 2); }, (s, k) => s.hit("thunder", .03 * k, 0, 0, .5), { gap: 3 }),
  piano: voiced((s, k, n = 1) => { s.tune("piano", n - 1, .17 * k, 0, 0, 3, 0); s.tune("piano", n - 1, .07 * k, .02, 0, 2, -12); }, (s, k) => s.hit("tap", .22 * k, 0, 0, .7), { gap: .3, lean: [.4, 3] }),
  toys: thing((s, k, n = 0) => { for (let i = 0; i < 4; i++) s.hit("pop", .16 * k * (1 - .15 * i), i * (.10 + .07 * Math.random()), 1, .85 + .12 * ((n + i) % 4)); s.hit("moths", .07 * k, .15, 0, 1.5); }, null, { gap: .3 }),
  // these go on for as long as they are asked for, a few seconds at a time
  waterfall: { stays: "falls", level: .48, own: .24 }, crowd: { stays: "crowd", level: .19, own: .08 }, wind: { stays: "gale", level: .34, own: .17 }, rain: { stays: "rain", level: .13, own: .08 }, hooves: { stays: "hooves", level: .32, own: .12 },
};
/** Other names for the same things, so a guess finds them. */
const ALSO = { power: "big", bigCrystal: "big", landmark: "mark", arrive: "mark", enter: "world", challengeStep: "step", challengeDone: "done", ice: "crack", iceCrack: "crack", moth: "moths", falls: "waterfall", fireworks: "firework", rushed: "uneven", ropeBreak: "snap" };
export const NAMES = Object.keys(EFFECTS);
export const effect = name => EFFECTS[Object.hasOwn(EFFECTS, name) ? name : Object.hasOwn(ALSO, name) ? ALSO[name] : ""] ?? null;
/** What the row itself plays. Everything else is a thing of the world, and when that answers, these step back. */
export const ROWS = new Set(["drive", "recovery", "crystal", "big", "missed", "ready", "pull", "boost", "boostEnd", "challenge", "step", "done", "mark", "world", "uneven"]);
/** The sounds an effect may need, so a world can have them ready. */
export const NEEDS = ["bells", "her", "marimba", "harp", "lute", "round", "stringBass", "drum", "surge", "tap", "puff"];
export const oarsOf = kind => { const o = OARS[kind]; return [...new Set([o.in[0], o.through[0], o.out[0]])]; };
/** What each world asks for, so that it is ready in time. test/sound.test.js compares this with the files of the actors. */
export const HEARD = {
  river: ["snap", "lantern", "moths", "gate", "creak", "birds", "splash", "fish", "waterfall", "rain", "warmth", "window"],
  stair: ["waterfall", "splash", "leap", "gatebell", "fountain", "goats", "birds", "bloom", "creak", "warmth", "dark", "dusk", "drip"],
  wood: ["moths", "underbell", "bloom", "stag", "snort", "creak", "drip", "owl", "toad", "lantern", "farcheer", "warmth", "shimmer", "spores", "rustle", "fish", "splash"],
  city: ["cheer", "crowd", "firework", "rocket", "snap", "drums", "aria", "forge", "shatter", "glass", "splash", "gift", "dark", "window"],
  deep: ["whale", "clicks", "toll", "found", "dread", "jaws", "rope", "crack", "groan", "shatter", "splash", "lantern", "shoal", "bloom", "shimmer", "creak", "glass", "warmth", "ping"],
  white: ["glide", "lantern", "window", "flag", "birds", "bell", "chime", "icefall", "shatter", "crack", "groan", "scratch", "hoof", "herd", "hooves", "avalanche", "drip", "balloon", "lifted", "thunder", "whale", "splash", "rope", "waterfall", "wind", "ping", "howl", "bloom", "warmth"],
  storm: ["lift", "cranes", "burner", "handbell", "sails", "shimmer", "piano", "toys", "sprite", "gift", "thunder", "moths", "whale", "wind", "rain", "howl", "creak"],
  empty: ["figure", "comet", "glass", "skip", "caught", "stars", "whirl", "slip", "ascend", "fit", "tide", "lamp", "crack", "whale", "cheer", "firework", "moths", "splash"],
  home: ["fish", "birds", "lantern", "window", "creak", "moths", "gate", "rain", "waterfall", "splash"],
};
/** Every kit that an effect can ask for. */
export function kitsOf(names, full = true) {
  const out = new Set(), s = { oars: "water", tone: on => out.add(on), toll: on => out.add(on), tune: on => out.add(on), hit: on => out.add(on), rung: on => out.add(on), still() {} };
  for (const n of names) { const e = effect(n); if (!e) continue; if (e.stays) out.add(e.stays); else for (let i = 0; i < 6; i++) for (const k of [.3, 1]) ((!full && e.own) || e.full)(s, k, i); }
  return out;
}
