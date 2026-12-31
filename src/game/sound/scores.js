// What the music is made of, world by world, as plain data. band.js plays it, driven by the strokes.
//
// All keys are relatives of D major, so any world can follow any other: river D, stair G lydian, wood B minor,
// city A mixolydian, deep D, white E minor, storm D minor, empty D again. Home is where it began.
//
// Notes are written as steps of the world's scale: 0 is the root, 7 the root an octave up, -3 four steps below it.
export const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], dorian: [0, 2, 3, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10] };

/** Her theme. Four notes that ask, four that come home. The worlds only ever get part of it; it is whole at the very end. */
export const THEME = [-3, 2, 1, 4, 5, 2, 1, 0];

/**
 * root       the note the scale starts on (60 is middle C)
 * ways       chord progressions. hold: strokes per chord. under: the chords below her theme
 * pad        long notes under everything; shade: how dull it is on the recovery and how open on the pull, in Hz
 * bass       the weight of the pull
 * lead       plays one note of the line for every clean stroke, out of these steps, between low and high
 * layers     come in one by one with the streak. from: how much is needed (0 to 1). One letter is one step of time, a whole
 *            pattern is one stroke; a digit is a note of the chord, counted up from `low`; a dot is silence.
 *            root: count from the chord's own root instead of from its lowest note there is.
 *            ease: above 1 the notes come ever further apart, as a glide does. every: only one in so many strokes.
 *            after: only from this place on (0 to 1)
 * theme      how many notes of her theme are heard here, from which place on she sings them herself (0 to 1), and how high
 * other      [instrument, level] that takes the lead every second time round, so that forty minutes have two voices
 * run        what climbs through a boost
 * patience   seconds without a pull before the music lets go
 * rooms      how much sounds in the near room and in the far one
 * dress      what the effects are played on here instead ("" is nothing), and soft how loud
 * level      of all music, to keep the worlds equally loud
 * bed, hull  what goes on all the time: the air of the place, and water along the planks, which follows the speed
 * life       [effect, how strong, seconds between two of them]: what can be heard there now and then
 * opens      [from, to, how much]: the sound opens over this part of the world
 * sparse     only every other clean stroke gets its note
 * next       the score that comes after this world without a crossing, so that it is ready
 * then       { on, at, id }: another score takes over, with this effect or at this place
 */
export const SCORES = {
  river: {      // evening: soft plucked strings over a low pad
    root: 50, scale: "major", hold: 2, pad: "strings", padLevel: .105, shade: [620, 1500], bass: "round", bassLevel: .131, lead: "harp", leadLevel: .30, steps: [0, 1, 2, 4, 5], low: 66, high: 83,
    ways: [[[0, 4, 8, 9], [-2, 2, 4, 7], [-4, 0, 2, 4], [-3, 0, 1, 4]], [[-4, 0, 2, 5], [-5, 0, 4, 7], [1, 3, 5, 7], [-3, 0, 1, 4]], [[-2, 2, 4, 8], [-4, 0, 2, 4], [0, 4, 7, 9], [-3, 1, 4, 6]], [[0, 4, 7, 9], [-5, -1, 1, 4], [-2, 2, 4, 7], [-4, 0, 2, 5]]],
    under: [[0, 4, 7, 9], [-3, 1, 4, 6], [-2, 2, 4, 7], [-4, 0, 2, 4]],
    layers: [
      { on: "harp", from: .1, low: 57, level: .15, seat: 0, patterns: ["0.2.4.3.", "0..3.2.1", "0.1.3.2.", "0.2..3.1", "0...2.3."] },
      { on: "lute", from: .4, low: 45, level: .16, seat: 2, patterns: ["..1...2.", "...2..1.", "..2.1...", "1..2...1"] },
      { on: "harp", from: .72, low: 74, level: .075, seat: 2, patterns: [".0..1.0.", "...1.2.0", ".1...0.2"] },
    ],
    bed: "water", bedLevel: .050, hull: .055, life: [["fish", .7, 26], ["creak", .22, 45]], oars: "water", other: ["flute", .062], run: "harp", theme: 4, herFrom: .7, herRoot: 74, patience: 5, rooms: [.34, .20], level: 1,
  },
  stair: {      // sun on falling water: bright bars, wide open fifths, and steps that run down
    root: 55, scale: "lydian", hold: 2, pad: "open", padLevel: .085, shade: [760, 1900], bass: "round", bassLevel: .123, lead: "vibes", leadLevel: .175, steps: [0, 1, 2, 4, 5], low: 67, high: 88,
    ways: [[[-7, -3, 1, 4], [-6, -2, 2, 5], [-9, -5, -1, 2], [-10, -6, -2, 1]], [[-9, -5, -1, 2], [-10, -6, -2, 1], [-7, -3, 1, 4], [-6, -2, 2, 5]], [[-7, -3, 1, 4], [-5, -1, 3, 6], [-9, -5, -1, 2], [-6, -2, 2, 5]], [[-10, -6, -2, 1], [-6, -2, 2, 5], [-7, -3, 1, 4], [-7, -3, 1, 4]]],
    under: [[-7, -3, 1, 4], [-10, -6, -2, 1], [-9, -5, -1, 2], [-7, -3, 1, 4]],
    layers: [
      { on: "marimba", from: .1, low: 62, level: .16, seat: 0, patterns: ["3..2..0.", "0..1..3.", "4..2.1..", "2..3..1.", "0..2.3.."] },
      { on: "marimba", from: .42, low: 48, root: true, level: .15, seat: 2, patterns: ["0..0..1.", "1..0....", "0.....1."] },
      { on: "vibes", from: .66, low: 74, level: .055, seat: 2, patterns: [".3.2.1.0", "..3.2.1.", ".2..1..0"] },
      { on: "marimba", from: .84, low: 74, level: .06, seat: 0, patterns: ["6.5.4.3.", "..5.4.3.", "7.6...4."] },
    ],
    bed: "brook", bedLevel: .050, hull: .050, life: [["birds", .3, 50], ["drip", .5, 24]], oars: "water", other: ["flute", .062], run: "marimba", theme: 5, herFrom: 0, herRoot: 67, patience: 5, rooms: [.30, .24], dress: { harp: "vibes" }, level: 1,
  },
  wood: {       // a drowned forest at night: knocks in the dark, and a breath that answers them
    root: 47, scale: "minor", hold: 4, pad: "dark", padLevel: .14, shade: [330, 760], bass: "sink", bassLevel: .098, lead: "flute", leadLevel: .115, steps: [0, 2, 3, 4, 6], low: 59, high: 76,
    ways: [[[0, 4, 9], [-2, 2, 4]], [[0, 4, 9], [-4, 0, 5], [0, 4, 7], [-3, 1, 3]], [[-2, 2, 4], [-1, 3, 6], [0, 4, 9], [0, 4, 7]]],
    under: [[0, 4, 9], [-3, 1, 4], [-2, 2, 5], [0, 4, 7]],
    layers: [
      { on: "wood", from: .06, level: .16, seat: 2, free: true, patterns: ["....0...", "....1..1", ".....2..", "....0.2."] },
      { on: "flute", from: .34, low: 59, level: .05, seat: 0, every: 2, patterns: ["......1.", ".....2..", "......0."] },
      { on: "marimba", from: .6, low: 47, level: .12, seat: 1, patterns: ["0.....1.", "..0...1.", "0...1..."] },
      { on: "lute", from: .82, low: 59, level: .11, seat: 2, every: 2, patterns: ["..0.1.2.", "...2.1.0"] },
    ],
    bed: "forest", bedLevel: .065, hull: .040, life: [["owl", 1, 62], ["toad", .9, 13], ["drip", .7, 15], ["creak", .3, 70]], oars: "water", other: ["lute", .20], run: "marimba", theme: 3, herFrom: 0, herRoot: 71, patience: 6, rooms: [.30, .34], dress: { harp: "lute", bells: "marimba" }, level: 1,
  },
  city: {       // a street that dances: bells, a lively bass, small drums, and everybody humming along
    root: 57, scale: "mixolydian", hold: 1, pad: "reeds", padLevel: .10, shade: [700, 1700], bass: "round", bassLevel: .066, lead: "bells", leadLevel: .145, steps: [0, 1, 2, 4, 5], low: 69, high: 88,
    ways: [[[0, 4, 9], [-1, 3, 8], [-4, 0, 5], [0, 4, 9]], [[0, 4, 9], [-3, 1, 6], [-4, 0, 5], [-1, 3, 8]], [[-2, 2, 7], [-4, 0, 5], [0, 4, 9], [-1, 3, 8]], [[-4, 0, 5], [0, 4, 9], [1, 5, 7], [-3, 1, 6]]],
    under: [[0, 4, 9], [-1, 3, 8], [-2, 2, 7], [-4, 0, 5]],
    layers: [
      { on: "stringBass", from: .04, low: 31, root: true, level: .23, seat: 1, patterns: ["0..1.20..2.1", "0..2.10.1..2", "0.10..2..1.0", "0..0.12..1.."] },
      { on: "bells", from: .2, low: 69, level: .062, seat: 2, patterns: ["0..1.3..1.2.", "3..2.1..0.1.", "0..3..2..1.2", "..1.2.3..2.1"] },
      { on: "hand", from: .3, level: .16, seat: 0, free: true, patterns: ["0..2.10..2.1", "0.1..20.12..", "0..1.10..1.2"] },
      { on: "shake", from: .46, level: .035, seat: 2, free: true, patterns: ["..0..1..0..2", ".01.02.01.02", "..0..0..0.10"] },
      { on: "marimba", from: .62, low: 57, level: .095, seat: 0, patterns: ["..1..2..1..0", ".0.1.2.1.0.1", "2..1..0..1.."] },
      { on: "bells", from: .85, low: 81, level: .032, seat: 0, patterns: ["2.10..2.10..", "..2..1..2..0"] },
    ],
    bed: "canal", bedLevel: .036, hull: .040, near: "crowd", nearLevel: .030, life: [["splash", .25, 40]], oars: "water", other: ["vibes", .125], run: "marimba", theme: 6, herFrom: 0, herRoot: 69, patience: 4.5, rooms: [.30, .10], level: .95,
  },
  deep: {       // almost nothing
    root: 38, scale: "dorian", hold: 24, pad: "wide", padLevel: .062, shade: [210, 420], bass: "sink", bassLevel: .041, lead: "glass", leadLevel: .042, steps: [0, 1, 4], low: 69, high: 86, wet: 3,
    ways: [[[0, 4, 7], [-3, 1, 4], [0, 4, 8], [3, 7, 11]]], under: [[0, 4, 7]], layers: [],
    then: { on: "found", at: .5, id: "risen" }, bed: "below", bedLevel: .085, life: [["clicks", 1, 85], ["creak", .25, 90], ["ping", .5, 80]], oars: "under", run: "vibes", theme: 0, herFrom: 0, herRoot: 62, patience: 30, whales: 44, rooms: [.10, .60], dress: { harp: "glass", marimba: "glass", bells: "glass", lute: "glass", stringBass: "sink", round: "sink", her: "" }, soft: .35, level: 1,
  },
  risen: {      // the same water, after she has been found: it fills with sound again, kilometre by kilometre, up to the ice
    root: 50, scale: "dorian", hold: 2, pad: "wide", padLevel: .115, shade: [300, 760], opens: [.5, .97, 2.3], bass: "sink", bassLevel: .098, lead: "glass", leadLevel: .115, steps: [0, 2, 3, 4, 6], low: 69, high: 86, wet: 3,
    ways: [[[-7, -3, 0, 2], [-4, 0, 5, 8]], [[-7, -3, 0, 2], [-8, -1, 3, 8], [-4, 0, 5, 8], [-7, -3, 0, 4]], [[-3, 1, 4, 6], [-4, 0, 5, 8], [-7, -3, 0, 2], [-8, -1, 3, 8]]],
    under: [[-7, -3, 0, 2], [-4, 0, 5, 8], [-8, -1, 3, 8], [-7, -3, 0, 4]],
    layers: [
      { on: "vibes", from: .1, low: 62, level: .085, seat: 0, wet: 3, patterns: ["0..2..1.", "..1..3..", "0...2.1."] },
      { on: "harp", from: .35, after: .60, low: 50, level: .115, seat: 2, patterns: ["0.2.3.1.", "..1.2.3.", "0..2..4."] },
      { on: "stringBass", from: .5, after: .74, low: 38, root: true, level: .13, seat: 1, patterns: ["0...1...", "0..1..0."] },
      { on: "harp", from: .7, after: .86, low: 69, level: .06, seat: 0, patterns: [".3.2.4.3", "..4.3.5."] },
    ],
    bed: "below", bedLevel: .065, life: [["clicks", .7, 75]], oars: "under", other: ["flute", .058], run: "harp", theme: 5, herFrom: 0, herRoot: 74, patience: 12, whales: 52, rooms: [.18, .48], dress: { marimba: "vibes", bells: "glass", round: "sink" }, soft: .85, level: 1,
  },
  white: {      // glass and cold, with a long time between things
    root: 52, scale: "minor", hold: 2, pad: "ice", padLevel: .075, shade: [900, 2000], bass: "sink", bassLevel: .098, lead: "glass", leadLevel: .15, steps: [0, 2, 3, 4, 6], low: 71, high: 88, wet: 3,
    ways: [[[0, 4, 8, 11], [-2, 2, 4, 8]], [[0, 4, 8, 11], [-5, -1, 4, 8], [-2, 2, 4, 8], [-1, 3, 6, 8]], [[-4, 0, 4, 9], [-2, 2, 4, 8], [0, 4, 8, 11], [0, 4, 7, 11]]],
    under: [[0, 4, 7, 9], [-3, 1, 4, 6], [-2, 2, 4, 9], [0, 4, 7, 11]],
    layers: [
      { on: "glass", from: .08, low: 71, level: .075, seat: 0, ease: 1.35, wet: 3, patterns: [".3.2.0", ".2.1..", ".1.3.2", ".0.2.."] },
      { on: "vibes", from: .5, low: 64, level: .07, seat: 2, ease: 1.35, wet: 2, patterns: ["..1..0", "...2..", "..0..1"] },
      { on: "glass", from: .8, low: 83, level: .035, seat: 2, ease: 1.35, wet: 3, patterns: ["...2.1", "..1..3"] },
    ],
    bed: "snow", bedLevel: .060, life: [["ping", .8, 24], ["howl", .45, 80]], oars: "ice", other: ["vibes", .12], run: "vibes", theme: 7, herFrom: 0, herRoot: 64, patience: 9, groans: 40, rooms: [.14, .52], dress: { harp: "glass", marimba: "vibes", bells: "glass", round: "sink" }, soft: .8, level: 1.12,
  },
  storm: {      // drums a long way off, air all round, and tones that climb while she lifts you
    root: 50, scale: "minor", hold: 2, pad: "wide", padLevel: .11, shade: [420, 1100], bass: "sink", bassLevel: .098, lead: "flute", leadLevel: .10, steps: [0, 2, 3, 4, 6], low: 62, high: 79, wet: 2,
    ways: [[[-7, -3, 0, 2], [-2, 2, 4, 7], [-5, -1, 2, 4], [-1, 1, 3, 6]], [[-7, -3, 0, 2], [-4, 0, 2, 5], [-2, 2, 4, 7], [-1, 1, 3, 6]], [[-2, 2, 4, 7], [-1, 1, 3, 6], [0, 2, 4, 7], [-7, -3, 0, 4]]],
    under: [[-7, -3, 0, 2], [-3, 1, 4, 6], [-2, 2, 5, 7], [-7, -3, 0, 4]],
    layers: [
      { on: "drum", from: .04, level: .24, seat: 1, free: true, wet: 2, patterns: ["0.....1..2..", "0..1.....2.1", "0.....12....", "0...1...2..1"] },
      { on: "stringBass", from: .36, low: 38, root: true, level: .15, seat: 0, patterns: ["0.0.1.0.", "0..0..1.", "0.1.0.1."] },
      { on: "drum", from: .7, level: .11, seat: 2, free: true, wet: 2, patterns: ["..2.12..1.21", ".2..1.12..2.", "...21....212"] },
    ],
    bed: "gale", bedLevel: .085, life: [["howl", 1, 30], ["creak", .4, 26]], oars: "air", other: ["vibes", .12], run: "harp", theme: 6, herFrom: 0, herRoot: 74, patience: 12, rise: true, rooms: [.20, .40], dress: { marimba: "vibes", round: "sink" }, level: .82,
  },
  empty: {      // it thins out with the distance, until one note is left. The first note of each chord is the one that stays
    root: 50, scale: "major", hold: 2, pad: "wide", padLevel: .10, shade: [700, 1500], bass: "sink", bassLevel: .082, lead: "glass", leadLevel: .11, steps: [0, 1, 2, 4, 5], low: 69, high: 86, wet: 3, thin: true,
    ways: [[[7, 4, 9, 0, 8], [7, 2, 4, -2, 9], [7, 2, 0, -4, 5], [7, 4, 1, -3, 8]], [[7, 5, 2, -4, 9], [7, 4, 0, -5, 9], [7, 2, 4, -2, 8], [7, 4, 1, -3, 8]]],
    under: [[7, 4, 0, 9], [7, 4, 1, -3], [7, 2, 4, -2], [7, 2, 0, -4]],
    layers: [{ on: "her", from: .3, low: 74, level: .035, seat: 1, every: 3, wet: 3, patterns: ["....1...", ".....0..", "...2...."] }],
    bed: "nothing", bedLevel: .022, next: "home", oars: "stars", run: "harp", theme: 7, herFrom: 0, herRoot: 62, patience: 26, rooms: [.12, .62], dress: { harp: "glass", marimba: "glass", bells: "glass", round: "sink" }, soft: .6, level: 1,
  },
  home: {       // the way home, on the night of the story: your own river again, and hardly any music. Everything has been said
    root: 50, scale: "major", hold: 4, pad: "strings", padLevel: .042, shade: [360, 820], bass: "round", bassLevel: .055, lead: "harp", leadLevel: .20, steps: [0, 1, 2, 4, 5], low: 62, high: 79, wet: 3, sparse: true,
    ways: [[[0, 4, 7, 9], [-4, 0, 2, 5], [0, 4, 7, 9], [-3, 0, 1, 4]]], under: [[0, 4, 7, 9], [-3, 1, 4, 6], [-2, 2, 4, 7], [-4, 0, 2, 4]], layers: [],
    bed: "water", bedLevel: .095, hull: .090, life: [["fish", .5, 24]], oars: "water", run: "harp", theme: 0, herFrom: 0, herRoot: 74, patience: 7, rooms: [.26, .34], level: .9,
  },
};
export const WORLD_IDS = Object.keys(SCORES);

/** The pitch of a step of a scale. */
export const pitch = (score, step, root = score.root) => { const scale = SCALES[score.scale], n = scale.length, turn = Math.floor(step / n); return root + turn * 12 + scale[step - turn * n]; };
/** Every pitch class a world may use. */
export const allowed = score => new Set(SCALES[score.scale].map(n => (score.root + n) % 12));
/** All notes between low and high that belong to a chord (or to any list of steps). */
export function pool(score, steps, low, high) { const classes = new Set(steps.map(s => (pitch(score, s) % 12 + 12) % 12)), out = []; for (let n = low; n <= high; n++) if (classes.has(n % 12)) out.push(n); return out; }

// How the line moves: places on a ladder of notes. Every clean stroke is one step further.
export const LINES = [[0, 1, 2, 3, 2, 1, 2, 4], [2, 1, 0, 1, 2, 3, 4, 3], [0, 1, 3, 2, 3, 4, 5, 4], [4, 3, 2, 3, 2, 1, 0, 1], [1, 2, 3, 5, 4, 3, 4, 2], [3, 4, 3, 2, 1, 2, 3, 2]];
/** Note i of a line, moved to the nearest note of the chord if it would rub against it. */
export function lineNote(ladder, chord, line, i, climb) {
  const n = ladder[Math.min(ladder.length - 1, line[i % line.length] + climb)]; let rubs = false;
  for (const c of chord) { const d = ((n - c) % 12 + 12) % 12; if (d === 0) return n; if (d === 1 || d === 11) rubs = true; }
  if (!rubs) return n;
  let best = n, near = 99; for (const c of chord) for (let o = -5; o <= 5; o++) { const m = c + o * 12, d = Math.abs(m - n); if (d < near) { near = d; best = m; } }
  return best;
}
