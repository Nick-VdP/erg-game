// World 8. Stand-in until it is built.
import { defineWorld } from "../course.js";
const centre = s => 22 * Math.sin(s / 101 + 8) + 12 * Math.sin(s / 47 + 2);
const empty = defineWorld({
  id: "empty", name: "The Empty Place", metres: 15000, travel: "air", surface: "none", centre, halfWidth: () => 40,
  light: { every: 2000, order: ["night"] },
  beats: [], before: [[0, "The Empty Place"]], after: { crossing: "white" },
});
export default empty;
