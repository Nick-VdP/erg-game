// What every world shares: how a course is measured, and what a world has to say about itself.
// Nothing in here or in worlds/ touches the page or three.js, because the background worker loads it too.
import { h2, smooth } from "./maths.js";

export const CHUNK = 48;             // length of the stretch that is built at once, in world units
export const UNITS_PER_METRE = 2;    // a rowed metre is this long in the world, so an easy pace still feels like travelling
export const MARK_EVERY = 1000;      // a landmark every so many rowed metres

/** Places by rule: the first ones set by hand (in rowed metres), then one every so often. Returns (s0, s1) => [{ s, i }], in world units. */
export const spread = (first, from = Infinity, every = 1000, jitter = 0, key = 1) => (s0, s1) => {
  const out = first.map((m, i) => [m, i]);
  if (Number.isFinite(from)) for (let i = Math.max(0, Math.floor((s0 / UNITS_PER_METRE - from) / every) - 1); from + i * every < s1 / UNITS_PER_METRE + every; i++) out.push([from + i * every + (h2(i, key) - .5) * jitter, first.length + i]);
  return out.map(([m, i]) => ({ s: m * UNITS_PER_METRE, i })).filter(o => o.s >= s0 && o.s < s1);
};

/**
 * Fills in what a world does not say for itself. See docs/worlds.md for every field.
 * s is the distance along the world's course and x the place across it, in world units; both start again in every world.
 */
export function defineWorld(o) {
  const w = {
    metres: 15000, travel: "water", surface: "water", rise: .085, reachOut: 170,
    centre: () => 0, halfWidth: () => 10, waterY: () => 0, dry: () => 0, kept: () => false, obstacles: () => [], land: null, paint: null, scenery: () => [],
    avoid: 3.1, treasureEvery: 64, challenges: () => [], beats: [], marks: [], markWord: "Light", boost: { name: "Swell", call: "3 big pulls!" }, boosts: true,
    ...o,
  };
  const left = s => w.centre(s) - w.halfWidth(s), right = s => w.centre(s) + w.halfWidth(s), slope = (f, s) => f(s + .5) - f(s - .5);
  /** Distance from the nearest bank: above zero on land, below zero on the water. */
  w.bank ??= (x, s) => { const a = slope(left, s), b = slope(right, s); return Math.max((left(s) - x) / Math.sqrt(1 + a * a), (x - right(s)) / Math.sqrt(1 + b * b)); };
  /** The line the boat takes: down the middle, and round whatever lies in the way. */
  w.path ??= s => { let x = w.centre(s); for (const q of w.obstacles(s - 48, s + 48)) x -= q.side * w.avoid * Math.exp(-(((s - q.s) / 17) ** 2)); return x; };
  w.heading ??= s => -Math.atan((w.path(s + 2.5) - w.path(s - 2.5)) / 5);
  /** What floats above the course to be collected. off: to the side of the boat's line. up: above or below its level, only in worlds where the boat rises and sinks. */
  w.treasure ??= (s0, s1) => {
    const out = [], every = w.treasureEvery, tall = w.travel === "air" || w.travel === "dive";
    for (let i = Math.max(1, Math.floor((s0 - 40) / every)); i * every < s1; i++) {
      const at = i * every + 20, big = i % 8 === 6 && !w.kept(at), shape = Math.floor(h2(i, 11) * 4), n = big ? 1 : 6;
      for (let k = 0; k < n; k++) {
        const s = at + k * 4.4;
        if (s < s0 || s >= s1) continue;
        const off = big ? 0 : [0, Math.sin(k / 5 * Math.PI * 2) * 2.6, 2.9 * (h2(i, 12) < .5 ? -1 : 1), (k % 2 ? 1 : -1) * 2.4][shape];
        const up = tall ? [0, Math.sin(k / 5 * Math.PI) * 3, h2(i, 13) < .5 ? -2.6 : 2.6, (k - 2.5) * 1.1][Math.floor(h2(i, 14) * 4)] : 0;
        out.push({ id: i * 10 + k, s, off: tall ? off * .4 : off, up, big, kind: big ? Math.floor(i / 8) % 3 : 0 });
      }
    }
    return out;
  };
  /** Height of the surface at s while the boat is at boat. Water goes where she goes. */
  w.level = (s, boat) => w.waterY(s) - DROP * w.dry(s) * smooth(8, 50, s - boat);
  w.length = w.metres * UNITS_PER_METRE;
  w.markName = i => w.marks[(i - 1) % w.marks.length] ? `${w.marks[(i - 1) % w.marks.length]} ${w.markWord}`.trim() : `${w.markWord} ${i}`;
  return w;
}
export const DROP = 1.3;             // how far the water has fallen where the river has run dry
