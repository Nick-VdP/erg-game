// Things that drift to her and end up in your boat: one after every real row, from the world you were in. They do
// nothing. There are eight in every world, more than a first journey brings, so every world is worth going back to.
// Written like the boathouse, not like the voice: it is silent in places. Each is [shape, colour, name, what about it];
// the shapes are in draw.js.
export const FIND_AFTER = 1000;      // rowed metres that make a row long enough
export const FINDS = {
  river: [
    ["disc", "#e8b84a", "A brass button", "Off a ferryman's coat. Yours was never that good."], ["cloth", "#7a5238", "One left boot", "Dry inside, which is the strange part."],
    ["shard", "#c9d2d6", "A lock keeper's whistle", "It still works. Nobody came."], ["feather", "#fff0c0", "Half a moth wing", "Bright enough to read by, if you read small things."],
    ["jar", "#8a7350", "A jar of river mud", "Somebody labelled it. The label says mud."], ["key", "#a9b6b6", "A spare rowlock", "You have needed one of these for years."],
    ["paper", "#e8d5b4", "A wet postcard", "Of a river. This one, further down."], ["seed", "#fff0d9", "A lamp wick, unused", "For a lamp nobody thought they would light again."],
  ],
  stair: [
    ["disc", "#ff9a3a", "An orange, still warm", "It fell into the boat by itself. You had nothing to do with it."], ["jar", "#c9a24a", "A goat's bell", "The goat was not attached."],
    ["shard", "#f28b8b", "A salmon scale", "As big as a coin. It was going the other way."], ["seed", "#b98a52", "A piece of rope post", "Worn smooth on one side."],
    ["feather", "#4a5568", "A swift's feather", "They sleep in the air, people say. This one was in a hurry."], ["shard", "#2f9fb8", "A blue tile", "From a floor somewhere under all that water."],
    ["seed", "#e58fb4", "A lotus seed", "It will open when it likes."], ["disc", "#c99a5e", "A cork", "Down all those falls before you, and not a scratch."],
  ],
  wood: [
    ["key", "#8d9aa0", "A door key", "For a door that is under four metres of water."], ["seed", "#6fd0c8", "A glowing mushroom", "Don't eat it. You were thinking about it."],
    ["feather", "#b59a78", "An owl's feather", "It makes no sound when you drop it."], ["key", "#cf8443", "A wooden spoon", "Somebody still had soup that day."],
    ["seed", "#e9e2c8", "A moth's cocoon", "Empty. It has gone wherever they all go."], ["paper", "#d9cda8", "A hymn book", "All the pages are wet but one."],
    ["feather", "#4f8f55", "A long green hair", "From something tall. It won't be missed."], ["jar", "#fff0d9", "A candle stub", "Burnt at both ends, as they say you shouldn't."],
  ],
  city: [
    ["disc", "#ffe9b8", "A paper moon", "Everybody has one. This one has a crease."], ["paper", "#f28bb0", "An opera ticket", "Row nine. You were outside, which was cheaper."],
    ["seed", "#d8432f", "A burnt-out rocket", "It was green. You remember that one."], ["feather", "#ffc545", "A dragon's eyebrow", "Paper and wire. The dragon will cope."],
    ["jar", "#ffd873", "A cat's bell", "The cat had had enough of it."], ["disc", "#8d79d6", "A glass marble", "With a very small canal in it."],
    ["cloth", "#e8d5b4", "A baker's bag", "Two crumbs left. You ate the rest without noticing."], ["cloth", "#26806f", "A racer's headband", "Thrown, not lost."],
  ],
  deep: [
    ["disc", "#3a3f5c", "A black pearl", "It doesn't shine. It waits."], ["jar", "#e8c4b0", "A shell that hums", "One note. You know the tune."],
    ["shard", "#fff8ef", "A tooth", "Smaller than it looked in the dark."], ["disc", "#7f8f96", "A stone with a hole in it", "Someone tied something to it, very long ago."],
    ["disc", "#5fa98a", "A coin from an old city", "There is a boat on the back."], ["shard", "#6fd09a", "A piece of green glass", "The sea has been polishing it for a hundred years."],
    ["feather", "#2f4a66", "A whale's eyelash", "Longer than your oar. You had to bend it."], ["cloth", "#d9b988", "A frayed end of rope", "You kept it. Nobody asked why."],
  ],
  white: [
    ["cloth", "#c94f4a", "A mitten", "The other one is still on a table somewhere."], ["disc", "#cfe9f2", "A frozen bubble", "With a little summer in it."],
    ["feather", "#8fae5a", "A blade of woven grass", "Cut green, and still green."], ["jar", "#a9b6b6", "A tin cup", "There is tea in it. Still warm, of course."],
    ["key", "#e0d2b8", "A shed antler", "The deer had another."], ["key", "#cf8443", "A wooden needle", "Good enough for sails, and for boots."],
    ["shard", "#eef7fb", "A snowflake that stays", "You have tried breathing on it."], ["paper", "#f1ede4", "A page of a logbook", "Good ice. Good ice. Good ice. Soup."],
  ],
  storm: [
    ["feather", "#ff7a5c", "A kite's tail", "The kite had other plans."], ["disc", "#dfeaf0", "A hailstone", "The size of a plum. It has not melted yet."],
    ["key", "#c9a24a", "A weather vane", "It points at you, whichever way you turn it."], ["paper", "#fff0d9", "A pigeon's letter", "Delivered to the wrong address, a long way up."],
    ["jar", "#8fc7d8", "Rain in a bottle", "You caught it on its way down."], ["seed", "#4a3a34", "A burnt twig", "Still smells of the flash."],
    ["cloth", "#a9a3c8", "A small grey cloud", "It follows the boat. Let it."], ["cloth", "#26406b", "An umbrella", "Inside out. It did its best."],
  ],
  empty: [
    ["shard", "#ffe08a", "A fallen star", "Gone cold. It makes a good paperweight."], ["feather", "#cfe4ff", "A comet's hair", "They moult, apparently."],
    ["paper", "#5b6fae", "A chart of the stars", "Somebody has drawn a circle on it."], ["jar", "#8d79d6", "A pinch of dust", "Older than the river."],
    ["jar", "#a9b6b6", "A silent bell", "It rings. There is nothing here to hear it in."], ["seed", "#35b7b0", "A drop of river", "It was under your seat all this time."],
    ["disc", "#26305c", "A dark marble", "With one light in it, very far away."], ["shard", "#4a4f78", "A piece of shadow", "The shape of an oar. Yours, by the look of it."],
  ],
};
/** One thing by its name in the save, "river:3": { shape, colour, name, about }, or null. */
export function thing(id) { const [world, i] = String(id).split(":"), t = FINDS[world]?.[i]; return t ? { id, shape: t[0], colour: t[1], name: t[2], about: t[3] } : null; }
/** What has been found in a world so far. */
export const foundIn = (found, world) => (FINDS[world] ?? []).map((_, i) => `${world}:${i}`).filter(id => id in found);
/** Puts into j.found what this row brought, and returns it as a list. */
export function find(j, r, many = 1) {
  if (!(r.metres >= FIND_AFTER) || !r.to) return [];
  // the world the row ended in, unless it had only just begun
  const at = r.from && r.from[0] !== r.to[0] && r.to[1] < 300 ? r.to[0] - 1 : r.to[0], id = Object.keys(FINDS)[at], left = (FINDS[id] ?? []).map((_, i) => `${id}:${i}`).filter(k => !(k in j.found)).slice(0, many);
  for (const k of left) j.found[k] = r.at;
  return left;
}
