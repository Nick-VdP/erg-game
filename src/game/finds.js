// Things that drift to her and end up in your boat: one after every real row, from the world you were in. They do
// nothing. There are eight in every world, more than a first journey brings, so every world is worth going back to.
// Each says what it is, in one plain sentence. Each is [shape, colour, name, what about it]; the shapes are in draw.js.
export const FIND_AFTER = 1000;      // rowed metres that make a row long enough
export const FINDS = {
  river: [
    ["disc", "#e8b84a", "An old coin", "People paid for the ferry with coins like this."], ["cloth", "#7a5238", "A boot", "It lay in the dry river for twenty years."],
    ["shard", "#c9d2d6", "A whistle", "The man at the gates used it when a boat was coming."], ["feather", "#fff0c0", "A moth's wing", "It still gives a little light."],
    ["jar", "#8a7350", "A jar of mud", "From the time when the river was dry."], ["key", "#a9b6b6", "A key", "It is the key to the old gates."],
    ["paper", "#e8d5b4", "A wet postcard", "It shows this river, with water in it."], ["seed", "#fff0d9", "A small candle", "From one of the lamps by the water."],
  ],
  stair: [
    ["disc", "#ff9a3a", "An orange", "It fell from a tree beside the falls."], ["jar", "#c9a24a", "A goat's bell", "A goat lost it on the rocks."],
    ["shard", "#f28b8b", "A salmon scale", "It is as big as a coin."], ["seed", "#b98a52", "A nut", "A bird dropped it into the boat."],
    ["feather", "#4a5568", "A black feather", "From one of the birds that fly through the falls."], ["shard", "#2f9fb8", "A blue tile", "From an empty garden beside the falls."],
    ["seed", "#e58fb4", "A water lily seed", "It opens when it lies in water."], ["disc", "#c99a5e", "A cork", "It came down all the falls and is not broken."],
  ],
  wood: [
    ["key", "#8d9aa0", "A door key", "The door is four metres under the water."], ["seed", "#6fd0c8", "A mushroom", "It gives light in the dark. Do not eat it."],
    ["feather", "#b59a78", "An owl's feather", "It makes no sound when it falls."], ["key", "#cf8443", "A wooden spoon", "From a kitchen under the water."],
    ["seed", "#e9e2c8", "An empty cocoon", "A moth has come out of it."], ["paper", "#d9cda8", "A song book", "From the church under the water."],
    ["feather", "#4f8f55", "A long green hair", "From the great animal."], ["jar", "#fff0d9", "The end of a candle", "The people of the village left it behind."],
  ],
  city: [
    ["disc", "#ffe9b8", "A paper moon", "A child made it, for the nights without the real one."], ["paper", "#f28bb0", "An opera ticket", "For a seat in row nine."],
    ["seed", "#d8432f", "A used firework", "It was a green one."], ["feather", "#ffc545", "A piece of the paper dragon", "It is made of paper and wire."],
    ["jar", "#ffd873", "A cat's bell", "A cat wore it round its neck."], ["disc", "#8d79d6", "A glass ball", "There is a small canal in it."],
    ["cloth", "#e8d5b4", "A paper bag", "It still smells of fresh bread."], ["cloth", "#26806f", "A rower's scarf", "Somebody threw it to you after the race."],
  ],
  deep: [
    ["disc", "#3a3f5c", "A black pearl", "From a shell at the bottom of the sea."], ["jar", "#e8c4b0", "A shell", "When you hold it to your ear, it hums the note of the moon."],
    ["shard", "#fff8ef", "A fish's tooth", "It belongs to the fish with the lamp."], ["disc", "#7f8f96", "A stone with a hole", "Somebody tied a rope to it, very long ago."],
    ["disc", "#5fa98a", "A very old coin", "There is a rowing boat on the back."], ["shard", "#6fd09a", "A piece of green glass", "The sea has made it round."],
    ["feather", "#2f4a66", "A sea plant", "It gives a little light."], ["cloth", "#d9b988", "The torn end of the rope", "You kept it."],
  ],
  white: [
    ["cloth", "#c94f4a", "A mitten", "Somebody lost it in the snow."], ["disc", "#cfe9f2", "A bubble in the ice", "There is air in it from a summer long ago."],
    ["feather", "#8fae5a", "A blade of grass", "From the boat that is made of grass."], ["jar", "#a9b6b6", "A tin cup", "The tea in it is still warm."],
    ["key", "#e0d2b8", "A reindeer's horn", "Reindeer lose them every year, and grow new ones."], ["key", "#cf8443", "A wooden needle", "For mending sails."],
    ["shard", "#eef7fb", "A snowflake", "It does not melt."], ["paper", "#f1ede4", "A page from a ship's book", "It says: good ice, good ice, good ice."],
  ],
  storm: [
    ["feather", "#ff7a5c", "A kite's tail", "The wind tore it off."], ["disc", "#dfeaf0", "A ball of ice", "It fell out of a cloud, and it does not melt."],
    ["key", "#c9a24a", "A golden arrow", "It stood on a roof and showed where the wind came from."], ["paper", "#fff0d9", "A lost letter", "The wind took it away from somebody."],
    ["jar", "#8fc7d8", "A bottle of rain", "It filled itself in the storm."], ["seed", "#4a3a34", "A burnt branch", "The lightning hit it."],
    ["cloth", "#a9a3c8", "A small grey cloud", "It follows the boat."], ["cloth", "#26406b", "An umbrella", "The wind has turned it inside out."],
  ],
  empty: [
    ["shard", "#ffe08a", "A fallen star", "It is cold now."], ["feather", "#cfe4ff", "A comet's hair", "A comet flew past and lost it."],
    ["paper", "#5b6fae", "A map of the stars", "Somebody has drawn a circle on it."], ["jar", "#8d79d6", "Some star dust", "It is older than the river."],
    ["jar", "#a9b6b6", "A quiet bell", "It rings, but up here nobody can hear it."], ["seed", "#35b7b0", "A drop of water", "It came with you from your river."],
    ["disc", "#26305c", "A dark glass ball", "There is one small light in it."], ["shard", "#4a4f78", "A piece of shadow", "It has the shape of your oar."],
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
