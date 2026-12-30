// The river: where it runs, how wide it is, what the land beside it is like. Everything is a function of
// s, the distance along it, so any stretch can be built at any time and always comes out the same.
// It only ever goes forward: no loops, no laps.
import { clamp, fbm, h2, lerp, noise, smooth } from "./maths.js";

export const CHUNK = 48;             // length of the stretch that is built at once, in world units
export const UNITS_PER_METRE = 2;    // a rowed metre is this long in the world, so an easy pace still feels like travelling
export const LANDMARK_EVERY = 1000;  // rowed metres

export const centre = s => 26 * Math.sin(s / 97 + 1.3) + 17 * Math.sin(s / 53 + .4) + 7 * Math.sin(s / 31 + 2.1);
const slope = (f, s) => f(s + .5) - f(s - .5);

// The land changes character every few minutes of rowing.
export const LANDS = ["meadow", "pine", "blossom", "gorge", "autumn"];
const ORDER = [0, 1, 3, 2, 4, 0, 3, 1, 4, 2], REGION = 720, BLEND = 150;
export function lands(s) {
  const i = Math.floor(s / REGION), t = smooth(REGION - BLEND, REGION, s - i * REGION), w = [0, 0, 0, 0, 0];
  w[ORDER[((i % 10) + 10) % 10]] += 1 - t;
  w[ORDER[(((i + 1) % 10) + 10) % 10]] += t;
  return w;
}

export const halfWidth = s => { const w = lands(s); return lerp(8.6 + 3 * noise(s / 70, 3) + 5 * smooth(.55, .85, noise(s / 140 + 50, 8)), 7.4 + 1.4 * noise(s / 40, 5), w[3]); };
const left = s => centre(s) - halfWidth(s), right = s => centre(s) + halfWidth(s);
/** Distance from the nearest bank: above zero on land, below zero on the water. */
export const bank = (x, s) => { const a = slope(left, s), b = slope(right, s); return Math.max((left(s) - x) / Math.sqrt(1 + a * a), (x - right(s)) / Math.sqrt(1 + b * b)); };

/** Height of the land. The water lies at zero. */
export function land(x, s, d = bank(x, s)) {
  if (d < 0) return -.8 * smooth(0, 1.6, -d);
  const w = lands(s), rise = smooth(1.5, 22, d);
  let h = .42 * (1 - Math.exp(-d / .35)) + .03 * Math.min(d, 30);
  h += rise * (noise(x * .09 + 4, s * .09) * 1.4 + noise(x * .03, s * .03 + 7) * 2.4);
  h += smooth(8, 70, d) * fbm(x * .013 + 40, s * .013) ** 1.6 * (w[0] * 26 + w[1] * 44 + w[2] * 24 + w[3] * 40 + w[4] * 34);
  // the gorge: walls that step up close to the water, broken by gaps
  const wall = w[3] * smooth(.18, .5, noise(s * .021 + (x < centre(s) ? 20 : 60), 4));
  if (wall > 0) h += wall * (smooth(1.2, 3.4, d) * (4.5 + 4 * noise(s * .09, x * .05)) + smooth(6, 9, d) * (4 + 5 * noise(s * .06 + 9, 2)));
  return h;
}

// Rocks and logs in the water, now on one side and now on the other. The boat finds its own way past.
const STEP = 86;
export function obstacles(s0, s1) {
  const out = [];
  for (let i = Math.ceil((s0 - 30) / STEP); i * STEP < s1 + 30; i++) {
    if (i < 1 || h2(i, 3) < .22) continue;
    const s = i * STEP + (h2(i, 4) - .5) * 40, side = h2(i, 5) < .5 ? -1 : 1;
    if (s < s0 || s >= s1) continue;
    out.push({ s, x: centre(s) + side * halfWidth(s) * (.42 + .16 * h2(i, 6)), side, kind: h2(i, 7) < .5 ? "log" : "rocks", id: i });
  }
  return out;
}
/** The line the boat takes. */
export function path(s) {
  let x = centre(s);
  for (const o of obstacles(s - 48, s + 48)) x -= o.side * 3.1 * Math.exp(-(((s - o.s) / 17) ** 2));
  return x;
}
export const heading = s => -Math.atan((path(s + 2.5) - path(s - 2.5)) / 5);

/** What floats above the water to be collected: lines of crystals, and now and then a big one. */
export function treasure(s0, s1) {
  const out = [], EVERY = 64;
  for (let i = Math.max(1, Math.floor((s0 - 40) / EVERY)); i * EVERY < s1; i++) {
    const at = i * EVERY + 20, big = i % 8 === 6, shape = Math.floor(h2(i, 11) * 4), n = big ? 1 : 6;
    for (let k = 0; k < n; k++) {
      const s = at + k * 4.4;
      if (s < s0 || s >= s1) continue;
      // straight, swinging, on one side, or a gate of two lines: the last three need a longer reach
      const off = big ? 0 : [0, Math.sin(k / 5 * Math.PI * 2) * 2.6, 2.9 * (h2(i, 12) < .5 ? -1 : 1), (k % 2 ? 1 : -1) * 2.4][shape];
      out.push({ id: i * 10 + k, s, off, big, kind: big ? Math.floor(i / 8) % 3 : 0 });
    }
  }
  return out;
}

export const landmark = i => { const s = i * LANDMARK_EVERY * UNITS_PER_METRE, side = i % 2 ? 1 : -1; return { s: s + 46, side, x: centre(s + 46) + side * (halfWidth(s + 46) + 34) }; };
export const nextLandmark = metres => Math.max(1, Math.floor(metres / LANDMARK_EVERY) + 1);
export { clamp };
