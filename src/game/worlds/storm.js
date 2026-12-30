// World 7. Stand-in until it is built.
import { defineWorld } from "../course.js";
const centre = s => 22 * Math.sin(s / 101 + 7) + 12 * Math.sin(s / 47 + 2);
const storm = defineWorld({
  id: "storm", name: "The Storm", metres: 15000, travel: "air", surface: "none", centre, halfWidth: () => 40,
  light: { every: 2000, order: ["rose", "night"] },
  beats: [], before: [[0, "The Storm"]], after: { crossing: "dark" },
});
export default storm;
