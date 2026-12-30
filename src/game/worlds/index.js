// The journey, in order.
import river from "./river.js";
import stair from "./stair.js";
import wood from "./wood.js";
import city from "./city.js";
import deep from "./deep.js";
import white from "./white.js";
import storm from "./storm.js";
import empty from "./empty.js";
export const WORLDS = [river, stair, wood, city, deep, white, storm, empty];
export const TOTAL = WORLDS.reduce((a, w) => a + w.metres, 0);
/** How far along the whole journey, in metres, a place in a world is. */
export const along = (world, metres) => WORLDS.slice(0, world).reduce((a, w) => a + w.metres, 0) + metres;
