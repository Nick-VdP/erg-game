// World 1. Home River: your own water, run dry further down.
import { R, clamp, fbm, h2, lerp, mix3, noise, pick, rr, smooth } from "../maths.js";
import { CHUNK, MARK_EVERY, UNITS_PER_METRE, defineWorld, spread } from "../course.js";
import { plant, shore, trees } from "../flora.js";
import * as M from "../models.js";
import * as L from "./river-models.js";
const { PAL } = M;

// ---- places, in rowed metres
export const HOME = 14, CABLE = 90, WEIR = 15000 * UNITS_PER_METRE;    // your jetty, the cable of your ferry, and the end (world units)
const locks = spread([2400], 6450, 3300, 300, 31), barges = spread([1260, 3300], 5350, 2300, 400, 32), moths = spread([520, 1780, 2880], 4150, 1240, 360, 33), rings = spread([3020, 9040]);
const dries = spread([1175, 2350, 3280], 5300, 1950, 300, 34), DRY_HALF = 340;

// ---- the course: always forward, never round
const centre = s => 26 * Math.sin(s / 97 + 1.3) + 17 * Math.sin(s / 53 + .4) + 7 * Math.sin(s / 31 + 2.1);
// The land changes character every few minutes of rowing.
const ORDER = ["meadow", "pine", "gorge", "blossom", "autumn", "meadow", "gorge", "pine", "autumn", "blossom"], REGION = 720, BLEND = 150;
export function look(s) {
  const i = Math.floor(s / REGION), t = smooth(REGION - BLEND, REGION, s - i * REGION), l = { meadow: 0, pine: 0, blossom: 0, gorge: 0, autumn: 0 };
  l[ORDER[((i % 10) + 10) % 10]] += 1 - t; l[ORDER[(((i + 1) % 10) + 10) % 10]] += t;
  return l;
}
const halfWidth = s => lerp(8.6 + 3 * noise(s / 70, 3) + 5 * smooth(.55, .85, noise(s / 140 + 50, 8)), 7.4 + 1.4 * noise(s / 40, 5), look(s).gorge);
const dry = s => { let v = 0; for (const d of dries(s - DRY_HALF - 90, s + DRY_HALF + 90)) v = Math.max(v, smooth(DRY_HALF + 80, DRY_HALF, Math.abs(s - d.s))); return v; };
const kept = s => s < CABLE + 60 || s > WEIR - 160 || locks(s - 70, s + 70).length > 0 || barges(s - 44, s + 44).length > 0;

const STEP = 86;
function obstacles(s0, s1) {
  const out = [];
  for (let i = Math.ceil((s0 - 30) / STEP); i * STEP < s1 + 30; i++) {
    if (i < 1 || h2(i, 3) < .22) continue;
    const s = i * STEP + (h2(i, 4) - .5) * 40, side = h2(i, 5) < .5 ? -1 : 1;
    if (s < s0 || s >= s1 || kept(s)) continue;
    out.push({ s, x: centre(s) + side * halfWidth(s) * (.42 + .16 * h2(i, 6)), side, kind: h2(i, 7) < .5 ? "log" : "rocks", id: i });
  }
  return out;
}

function land(x, s, d = river.bank(x, s)) {
  if (d < 0) {        // the bed
    let y = -.8 * smooth(0, 1.6, -d) - .22 * smooth(2, 6, -d) + .3 * (noise(x * .4, s * .4) - .5) * smooth(1, 3, -d);
    if (d < -2) for (const o of obstacles(s - 5, s + 5)) y += .55 * Math.exp(-((x - o.x) ** 2 + (s - o.s) ** 2) / 7);
    return y;
  }
  const l = look(s), rise = smooth(1.5, 22, d);
  let h = .42 * (1 - Math.exp(-d / .35)) + .03 * Math.min(d, 30);
  h += rise * (noise(x * .09 + 4, s * .09) * 1.4 + noise(x * .03, s * .03 + 7) * 2.4);
  h += smooth(8, 70, d) * fbm(x * .013 + 40, s * .013) ** 1.6 * (l.meadow * 26 + l.pine * 44 + l.blossom * 24 + l.gorge * 40 + l.autumn * 34);
  // the gorge: walls that step up close to the water, broken by gaps
  const wall = l.gorge * smooth(.18, .5, noise(s * .021 + (x < centre(s) ? 20 : 60), 4));
  if (wall > 0) h += wall * (smooth(1.2, 3.4, d) * (4.5 + 4 * noise(s * .09, x * .05)) + smooth(6, 9, d) * (4 + 5 * noise(s * .06 + 9, 2)));
  return h;
}
function paint({ x, s, d, steep }) {
  const l = look(s), n1 = noise(x * .16 + 3, s * .16);
  if (d < -.5) return R() < .12 ? pick(PAL.rock) : mix3(mix3(PAL.sand, PAL.earth, .35 + .4 * n1), PAL.rock[2], clamp(-d * .12) * .6);
  let col = mix3(PAL.grass[Math.floor(clamp(n1 * 1.5 - .2, 0, .99) * 4)], pick(PAL.grass), .35);
  if (l.autumn > 0) col = mix3(col, mix3(PAL.gold[3], PAL.rust[0], .25 * R()), .5 * l.autumn);
  if (l.gorge > 0) col = mix3(col, mix3(PAL.red[2], PAL.grass[3], .55), .45 * l.gorge);
  if (l.pine > 0) col = mix3(col, PAL.leaf[2], .35 * l.pine);
  if (d < .6) col = mix3(PAL.sand, PAL.earth, clamp(steep * 2.2 + rr(-.1, .1))); else if (d < 1.3 && R() < .4) col = mix3(col, PAL.sand, .55);
  if (steep > (l.gorge > .5 ? .2 : .36) && d > .6) col = mix3(pick(l.gorge > .5 ? PAL.red : PAL.rock), col, .15);
  return col;
}

/** Where light number i stands. */
export const lightAt = i => { const s = i * MARK_EVERY * UNITS_PER_METRE + 46, side = i % 2 ? 1 : -1; return { s, side, x: centre(s) + side * (halfWidth(s) + 32) }; };

/** Sheep on the meadows, in twos to sixes: [{ s, x, side, i, sheep: [{ x, s, turn, size }] }]. */
export function pastures(s0, s1) {
  const out = [], step = 176;
  for (let i = Math.max(0, Math.floor(s0 / step) - 1); i * step < s1 + step; i++) {
    const s = i * step + 70 + 60 * h2(i, 41), side = i === 0 ? 1 : h2(i, 42) < .5 ? -1 : 1, l = look(s); if (s < s0 || s >= s1 || l.meadow + .8 * l.autumn < .7 || kept(s) && i || h2(i, 43) < .18) continue;
    const x = centre(s) + side * (halfWidth(s) + 11 + 5 * h2(i, 44)), n = 2 + Math.floor(h2(i, 45) * 5);
    out.push({ s, x, side, i, sheep: Array.from({ length: n }, (_, k) => { const a = k * 2.4 + 6 * h2(i, 46), r = 1.4 + 1.5 * Math.sqrt(k); return { x: x + Math.cos(a) * r, s: s + Math.sin(a) * r * 1.5, turn: 6.283 * h2(i * 7 + k, 47), size: k > 3 ? .95 : 1.4 + .25 * h2(k, i) }; }) });
  }
  return out;
}
/** From five kilometres on people leave a lamp by the water for you; the further, the more of them. */
export function lamps(s0, s1) {
  const out = [], step = 58;
  for (let i = Math.max(1, Math.ceil(s0 / step)); i * step < s1; i++) { const s = i * step, side = h2(i, 51) < .5 ? -1 : 1; if (s < 5000 * UNITS_PER_METRE || h2(i, 52) > lerp(.34, .95, (s - 10000) / 18000) || kept(s) || look(s).gorge > .3) continue; out.push({ s, side, i, x: centre(s) + side * (halfWidth(s) + 1.3) }); }
  return out;
}

// Now and then something people made: a bridge to row under, a cabin with a jetty, a windmill, old stones.
/** What stands by the water in the stretch number index: { what: 0 or 1 bridge, 2 cabin, 3 windmill, 4 stones; where }. */
function sightAt(index) {
  const s = index * CHUNK + CHUNK / 2; if (index < 3 || index % 4 !== 1 || kept(s) || Math.abs((s / (MARK_EVERY * UNITS_PER_METRE)) % 1) < .06) return null;
  const side = h2(index, 1) < .5 ? -1 : 1, what = look(s).gorge > .4 ? 0 : Math.floor(h2(index, 2) * 5), c = centre(s), w = halfWidth(s), x = c + side * (w + (what === 2 ? 6 : 13)); return { s, side, what, c, w, x, y: Math.max(.4, land(x, s)), index };
}
const sights = (s0, s1, what) => { const out = []; for (let i = Math.max(0, Math.floor(s0 / CHUNK)); i * CHUNK < s1; i++) { const q = sightAt(i); if (q?.what === what && q.s >= s0 && q.s < s1) out.push(q); } return out; };
/** Windmills, whose sails turn, and chimneys that smoke. */
export const mills = (s0, s1) => sights(s0, s1, 3).map(q => ({ ...q, turn: q.side > 0 ? -1 : 1 }));
export const chimneys = (s0, s1) => [...(HOME >= s0 && HOME < s1 ? [{ x: centre(HOME) - halfWidth(HOME) - 7, s: HOME + 3, y: Math.max(.4, land(centre(HOME) - halfWidth(HOME) - 7, HOME)), side: -1, index: 0 }] : []), ...sights(s0, s1, 2)].map(q => ({ index: q.index, s: q.s - 1.3 * q.side, x: q.x + .6 * q.side, y: q.y + 5 }));
function sight({ B, index, s0, s1 }) {
  if (index === 0) {
    const x = centre(HOME) - halfWidth(HOME), z = -HOME;
    M.cabin(B, [x - 7, Math.max(.4, land(x - 7, HOME)), z - 3], Math.PI / 2); M.jetty(B, x + 3.4, z, 1, 7.5);
    return { x: x - 6, s: HOME, r: 9 };
  }
  if (WEIR >= s0 && WEIR < s1) { M.weir(B, centre(WEIR), halfWidth(WEIR), -(WEIR - s0)); return { x: centre(WEIR), s: WEIR, r: halfWidth(WEIR) + 12 }; }
  for (const l of locks(s0, s1)) { M.lock(B, centre(l.s), halfWidth(l.s), -(l.s - s0)); return { x: centre(l.s), s: l.s, r: halfWidth(l.s) + 9 }; }
  const q = sightAt(index); if (!q) return null; const { s, side, what, c, w, x, y } = q, z = -CHUNK / 2;
  if (what <= 1) { const x0 = c - w - 3.5, x1 = c + w + 3.5; M.bridge(B, x0, x1, land(x0, s), land(x1, s), z); return { x: c, s, r: w + 8 }; }
  if (what === 2) { M.cabin(B, [x, y, z], side > 0 ? -Math.PI / 2 : Math.PI / 2); M.jetty(B, c + side * (w + 1.5), z + 2.4, side, 5); } else if (what === 3) M.windmill(B, [x, y, z], side > 0 ? -1 : 1); else M.stones(B, [x, y, z]);
  return { x, s, r: 7 };
}
function scenery(t) {
  const { B, s0, s1, put } = t, place = sight(t);
  for (const side of [-1, 1]) if (CABLE >= s0 && CABLE < s1) { const x = centre(CABLE) + side * (halfWidth(CABLE) + 1.2); M.post(B, put(x, CABLE, .3)); }
  shore(t, look);
  for (const o of obstacles(s0, s1)) o.kind === "log" ? M.log(B, o.x, -(o.s - s0), rr(-.5, .5)) : M.rocks(B, o.x, -(o.s - s0));
  for (const p of lamps(s0, s1)) L.lampPost(B, put(p.x, p.s, .15), p.side);
  const fields = pastures(s0 - 16, s1 + 16);
  for (const p of fields) { const at = (u, d) => { const s = p.s + u; return put(centre(s) + p.side * (halfWidth(s) + d), s, 0); };
    for (let u = -13; u < 13; u += 2.6) if (p.s + u >= s0 && p.s + u < s1 && h2(Math.round(u), p.i) > .12) L.fence(B, at(u, 5.6), at(u + 2.6, 5.6));
    for (let k = 0; k < 3; k++) { const u = -15 + 13 * k + 5 * h2(p.i, k + 61), d = 20 + 9 * h2(p.i, k + 64); if (p.s + u >= s0 && p.s + u < s1) L.bale(B, at(u, d), 6.28 * h2(p.i, k + 67)); } }
  const l = lightAt(Math.max(1, Math.round((s0 - 46) / (MARK_EVERY * UNITS_PER_METRE))));
  const standing = trees(river, look, s0 - 5, s1 + 5).filter(q => !(place && Math.hypot(q.x - place.x, q.s - place.s) < place.r) && Math.hypot(q.x - l.x, q.s - l.s) > 27 && !fields.some(p => Math.abs(q.s - p.s) < 15 && Math.abs(q.x - p.x) < 8));
  for (const q of standing) if (q.s >= s0 && q.s < s1) plant(B, look, q, put(q.x, q.s, .1));
  return standing.map(q => ({ x: q.x, s: q.s, r: q.h }));
}

// Between moths and locks the river asks for what it is about: long glides past the barges, equal pulls on the straights.
const CALM = [
  [3260, "barge", "soft", 5, "5 long glides", "Afloat", "That one wants to float. Give her time."], [4690, "straight", "hold", 6, "6 equal pulls", "That's the way", "A long straight. Make every pull like the last."],
  [7575, "barge", "soft", 5, "5 long glides", "Afloat"], [8440, "straight", "hold", 6, "6 equal pulls", "Just like that"], [9890, "barge", "soft", 6, "6 long glides", "Afloat"],
  [10920, "straight", "hold", 7, "7 equal pulls", "Like a ferry"], [12175, "barge", "soft", 6, "6 long glides", "Afloat"], [13500, "straight", "hold", 7, "7 equal pulls", "Steady hands"],
].map(([m, kind, type, n, call, done, say]) => ({ s: m * UNITS_PER_METRE, kind, type, n, call, done, say }));

const river = defineWorld({
  id: "river", name: "Home River", metres: 15000,
  centre, halfWidth, dry, kept, obstacles, land, paint, scenery,
  // evening when you set out, then night, and on through three days. The second has weather: mist, rain, and a clear sky after it
  light: { every: 1500, order: ["rose", "night", "dawn", "gold", "day", "gold", "rose", "night", "mist", "rain", "clear", "gold", "rose", "night", "dawn", "clear", "mist", "gold", "rose", "night", "dawn"] },
  marks: ["Low", "Heron", "Mill", "Pine", "Red Rock", "Blossom", "Fiddler's", "Otter", "Kettle", "Long", "Crooked", "Orchard", "Stone", "Willow", "Weir"], markWord: "Light",
  places: { locks, barges, moths, rings },
  challenges: (s0, s1) => [
    ...moths(s0, s1).map(o => ({ s: o.s, kind: "moths", type: "strong", n: 5, call: "Moths! 5 strong pulls", done: "Easy now", say: ["Moths. They eat light. Five strong pulls.", "Moths again. Five strong ones."][o.i ? 1 : 0] })),
    ...locks(s0 + 130, s1 + 130).map(o => ({ s: o.s - 130, kind: "lock", type: "even", n: 6, call: "6 even strokes", done: "Through you go", say: o.i ? "Another lock. Nice and even." : "That lock has been shut for years. Row evenly. Let the water do it." })),
    ...CALM.filter(c => c.s >= s0 && c.s < s1),
    ...(WEIR - 250 >= s0 && WEIR - 250 < s1 ? [{ s: WEIR - 250, kind: "weir", type: "even", n: 8, call: "8 even strokes", done: "Hold on!", say: "The great weir. Steady now. Let the water build behind you." }] : []),
  ],
  before: [        // what the menu says until you have rowed this far
    [0, "You have rowed this crossing every day of your life. Tonight something small and bright is tied to your boat."],
    [1000, "She slept on the water. The river ahead is dark, and further down it has run dry."],
    [2400, "Everywhere she goes, the water follows. Heron Lock has been shut for years."],
    [5000, "People along the river have started leaving their lamps on for you."],
    [9000, "She is heavier than she was. Or you are stronger. Hard to say."],
    [12500, "You can hear the great weir at night. Nobody has ever rowed over it."],
  ],
  beats: [
    { at: 2, say: "There she is." }, { at: 24, say: "This is where you turn round. Every day." }, { at: CABLE / 2, do: "snap" }, { at: 62, say: "Well. Not tonight." },
    { at: 190, say: "Go slowly on the way forward. She catches up." }, { at: 330, say: "Every pull runs down the rope to her." }, { at: 760, say: "Look at the sky. No moon. Now you know why." },
    { at: 1003, say: "Somebody should have lit that years ago. She just did." }, { at: 1020, say: "It's dry from here on. Keep going." }, { at: 1100, say: "Water goes where she goes." }, { at: 1275, say: "That barge has not moved in years." },
    { at: 2010, say: "She likes it when you are even." }, { at: 2440, say: "Well. Look at that." }, { at: 3035, say: "An old ring. Someone tied up here before you." }, { at: 3900, say: "Rest when you like. She comes alongside." },
    { at: 5030, say: "They are leaving their lamps on. For you two." }, { at: 6100, say: "You used to hate this river, didn't you." }, { at: 7480, say: "Halfway to the weir. Nobody goes further." },
    { at: 9055, say: "Another ring. Same rope." }, { at: 10550, say: "She has started to hum. Hear it?" }, { at: 12030, say: "She is getting heavy. Good." }, { at: 13500, say: "That sound is the weir." }, { at: 14650, say: "Don't stop now. The water is behind you." },
  ],
  after: { crossing: "mist", say: "Over. Nobody will believe you." },
});
export default river;
export { locks, barges, moths, rings };
