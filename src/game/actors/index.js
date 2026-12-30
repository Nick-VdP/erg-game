// The moving things of each world: a function that gets the stage and returns { tick(dt, o), event(name, data), dispose() }.
import river from "./river.js";
import deep from "./deep.js";
import wood from "./wood.js";
import city from "./city.js";
import stair from "./stair.js";
import white from "./white.js";
import storm from "./storm.js";
import empty from "./empty.js";
import home from "./home.js";
export const ACTORS = { river, stair, deep, wood, city, white, storm, empty, home };
