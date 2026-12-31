// Home River after the story: the same water, at night, with her in the sky. Not a world of its own but the first one seen
// again, so it is built out of river.js. It starts a little above your own jetty, where the boat comes home.
import river, { HOME as JETTY } from "./river.js";
import { mix3, noise, smooth } from "../maths.js";

/** Metres above your own jetty where the sky lets you down. */
export const START = -235;
const still = (sky, sunCol) => ({ sky, sun: [.12, .30, -1], sunCol, glow: [.16, .17, .20], amb: .84, haze: .85, lamp: 0, stars: 1.7 });
// No night before had her in it: now she lights the land, which turns silver on her side and falls into shade on the other. Two kinds of
// night take turns, slowly: a blue one and a greener one
const NIGHTS = [still([[.200, .250, .400], [.105, .150, .310], [.036, .062, .180], [.010, .018, .085]], [.86, 1.10, 1.62]), still([[.190, .285, .370], [.095, .175, .280], [.030, .074, .165], [.008, .022, .078]], [.86, 1.18, 1.50])];
const light = s => { const k = smooth(.35, .65, noise(s / 900 + 40, 3)), [a, b] = NIGHTS; return { ...a, sky: a.sky.map((c, i) => mix3(c, b.sky[i], k)), sunCol: mix3(a.sunCol, b.sunCol, k) }; };

const home = { ...river, name: "Home River", full: true, dry: () => 0, level: river.waterY, light, metres: 14700, length: 14700 * 2, challenges: () => [],
  beats: [{ at: JETTY / 2 - 17, do: "home" }],      // the last words of the story
  after: { crossing: "mist" },
};
home.markName = i => (i <= 0 ? "Home" : river.markName(i));
export default home;
