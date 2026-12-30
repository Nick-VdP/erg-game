// Home River after the story: the same water, at night, with her in the sky. Not a world of its own but the first one seen
// again, so it is built out of river.js. It starts a little above your own jetty, where the boat comes home.
import river, { HOME as JETTY } from "./river.js";
import { mix3, noise, smooth } from "../maths.js";

/** Metres above your own jetty where the sky lets you down. */
export const START = -235;
const still = (sky, sunCol) => ({ sky, sun: [.12, .30, -1], sunCol, glow: [.07, .08, .11], amb: 1.35, haze: .95, lamp: 0, stars: 1 });
// two kinds of night that take turns, slowly: a blue one and a greener one
const NIGHTS = [still([[.115, .185, .315], [.075, .130, .260], [.032, .064, .165], [.010, .022, .085]], [.62, .74, 1.02]), still([[.120, .215, .290], [.070, .150, .235], [.028, .072, .150], [.008, .024, .078]], [.66, .78, .96])];
const light = s => { const k = smooth(.35, .65, noise(s / 900 + 40, 3)), [a, b] = NIGHTS; return { ...a, sky: a.sky.map((c, i) => mix3(c, b.sky[i], k)), sunCol: mix3(a.sunCol, b.sunCol, k) }; };

const home = { ...river, name: "Home River", full: true, dry: () => 0, level: river.waterY, light, metres: 14700, length: 14700 * 2, challenges: () => [],
  // on the night of the story
  beats: [{ at: START + 14, say: "I'll sit. You know the way." }, { at: JETTY / 2 - 17, say: "Let it run.", do: "home" }],
  before: [[-1e9, "Your own water, at night. It isn't far now."], [0, "She is up there, and the tide keeps time again. The river is yours for as long as you like."]],
  after: { crossing: "mist" },
};
home.markName = i => (i <= 0 ? "Home" : river.markName(i));
export default home;
