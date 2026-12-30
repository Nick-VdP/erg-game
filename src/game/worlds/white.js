// World 6. Stand-in until it is built.
import { mix3, noise, smooth } from "../maths.js";
import { defineWorld } from "../course.js";
const centre = s => 22 * Math.sin(s / 101 + 6) + 12 * Math.sin(s / 47 + 2);
const white = defineWorld({
  id: "white", name: "The White", metres: 15000, travel: "ice", surface: "ice", centre, halfWidth: () => 40,
  light: { every: 2000, order: ["dawn", "day"] },
  land: (x, s, d = white.bank(x, s)) => (d < 0 ? -1.2 * smooth(0, 2, -d) : .4 + smooth(1, 40, d) * noise(x * .04, s * .04) * 12), paint: ({ d }) => mix3([.30, .32, .30], [.16, .24, .18], smooth(0, 20, d)),
  beats: [], before: [[0, "The White"]], after: { crossing: "mist" },
});
export default white;
