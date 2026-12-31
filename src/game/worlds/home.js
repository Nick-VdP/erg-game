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

// What the old rower says now and then, once everything is over: twice on the way down the river at most, another line every day.
// later: not on the night of the story, whose last words stay the last.
const SOMETIMES = [
  "Go on. I will keep the lamp lit.", "High water tonight. That is her doing.", "There is soup. It can wait.", "The moths have gone back to ordinary lamps.",
  "My hands have opened again. They took their time.", "Look up, if you like. She won't run into anything.", "I slept all night. That is new.", "You keep coming back. I was right about you.",
  "No hurry. There is nothing to carry.", "Some nights I think I hear her. It may be the kettle.", "There is no boat of yours on the ice. Good.", "There is a child upstream who rows every evening. I said nothing.",
], PLACES = [24, 7400], today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
/** The lines of a day, by its number. */
export const linesOf = day => PLACES.map((at, i) => ({ at, say: SOMETIMES[(day + i * 7) % SOMETIMES.length], later: true }));

const home = { ...river, name: "Home River", full: true, dry: () => 0, level: river.waterY, light, metres: 14700, length: 14700 * 2, challenges: () => [],
  // on the night of the story
  beats: [{ at: START + 14, say: "I'll sit. You know the way." }, { at: JETTY / 2 - 17, say: "Let it run.", do: "home" }, ...linesOf(today)],
  before: [[-1e9, "Your own water, at night. It isn't far now."], [0, "She is up there, and the tide keeps time again. The river is yours for as long as you like."],
    [2500, "There is still a piece of the old rope under your seat. Some nights it says something."], [6000, "The lamps along the water are still lit. People have got used to it."], [10500, "The weir is quiet tonight. You know what is behind it."]],
  after: { crossing: "mist" },
};
home.markName = i => (i <= 0 ? "Home" : river.markName(i));
export default home;
