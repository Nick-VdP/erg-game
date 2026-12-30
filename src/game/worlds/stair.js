// World 2. Stand-in until it is built.
import { mix3, noise, smooth } from "../maths.js";
import { defineWorld } from "../course.js";
const centre = s => 22 * Math.sin(s / 101 + 2) + 12 * Math.sin(s / 47 + 2);
const stair = defineWorld({
  id: "stair", name: "The Water Stair", metres: 15000, travel: "water", surface: "water", centre, halfWidth: () => 10,
  light: { every: 2000, order: ["day", "gold"] },
  land: (x, s, d = stair.bank(x, s)) => (d < 0 ? -1.2 * smooth(0, 2, -d) : .4 + smooth(1, 40, d) * noise(x * .04, s * .04) * 12), paint: ({ d }) => mix3([.30, .32, .30], [.16, .24, .18], smooth(0, 20, d)),
  beats: [], before: [[0, "The Water Stair"]], after: { crossing: "mist" },
});
export default stair;
