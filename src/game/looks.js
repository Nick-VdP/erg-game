// What can be bought in the boathouse. Looks only: nothing here makes the boat faster or the score higher.
// price: in crystals. need: earned by rowing instead, never for sale; hides: its name would tell of a place not reached yet.
// The first of each kind is the boat as it was built. Colours are names in boat.js.
import { bests } from "./records.js";

const metres = n => j => j.total >= n;
const streak = n => j => (bests(j.rows).streak?.value ?? 0) >= n;
const reach = n => j => j.reached >= n || j.finished;

export const KINDS = [
  { id: "hull", name: "Boat", items: [
    { id: "ferry", name: "The old ferry", about: "The boat you have always rowed.", wear: {} },
    { id: "kingfisher", name: "Kingfisher", about: "Blue and orange, like the bird.", price: 1200, wear: { hull: "#1f8f9c", stripe: "#ff8a3a", deck: "#e2b071", deckD: "#a8683a" } },
    { id: "heron", name: "Grey heron", about: "Grey and white, like the bird.", price: 2200, wear: { hull: "#8fa3b3", stripe: "#2c3c55", deck: "#d9cdb8", deckD: "#8d8272" } },
    { id: "blossom", name: "Blossom", about: "Pink, like the trees in spring.", price: 3200, wear: { hull: "#ffe9ee", stripe: "#ef6f9c", deck: "#e8a8a0", deckD: "#a8606a", bands: "#f7a9c4" } },
    { id: "autumn", name: "Red leaf", about: "Red, like the trees in autumn.", price: 4500, wear: { hull: "#a8322a", stripe: "#f4b13e", deck: "#8a4a2c", deckD: "#5b2d1c", bands: "#c9512e" } },
    { id: "night", name: "Night ferry", about: "Dark blue, with a golden line.", price: 6000, wear: { hull: "#1d2b52", stripe: "#ffc545", deck: "#3b4a78", deckD: "#1c2645", bands: "#26386a" } },
    { id: "weir", name: "Over the wall", about: "White and light green, like falling water.", need: "Row to the end of Home River", test: reach(1), hides: true, wear: { hull: "#e8f4f2", stripe: "#35b7b0", deck: "#7fb0b4", deckD: "#41777d", bands: "#a6dcd8" } },
    { id: "gold", name: "Gold leaf", about: "Painted with real gold.", need: "Row 100 km in all your rows together", test: metres(100000), wear: { hull: "#f3b93c", stripe: "#fff3d0", deck: "#b5702a", deckD: "#6f3f18", bands: "#ffd873", shine: .5 } },
  ] },
  { id: "oars", name: "Oars", items: [
    { id: "coral", name: "Red and white", about: "The oars that came with the boat.", wear: {} },
    { id: "navy", name: "Dark blue", about: "Dark blue, with golden tips.", price: 900, wear: { blade: "#26406b", tip: "#ffc545", collar: "#ffc545" } },
    { id: "mint", name: "Mint", about: "Light green.", price: 1600, wear: { blade: "#59c9a5", tip: "#f4fff8", shaft: "#f0e2c4", collar: "#2f8f76" } },
    { id: "spoonbill", name: "Flamingo", about: "Pink, like the bird.", price: 2600, wear: { blade: "#f28bb0", tip: "#8c3560", shaft: "#f3d9c8", collar: "#8c3560" } },
    { id: "carbon", name: "Black swan", about: "Black, with red tips.", price: 4000, wear: { blade: "#23252e", tip: "#ff5a3d", shaft: "#3a3d49", collar: "#ff5a3d", grip: "#15161c" } },
    { id: "dawn", name: "Sunrise", about: "Orange and yellow, like the first light.", need: "50 clean strokes in a row", test: streak(50), wear: { blade: "#ff9d3c", tip: "#ffe28a", shaft: "#c9527a", collar: "#ffe28a", grip: "#5b2b56" } },
  ] },
  { id: "outfit", name: "Clothes", items: [
    { id: "coral", name: "Ferry red", about: "People see you from far away.", wear: {} },
    { id: "sea", name: "Sailor", about: "Blue and white, like a sailor's shirt.", price: 700, wear: { shirt: "#2a7f9e", band: "#eaf6f2", cap: "#eaf6f2", brim: "#2a7f9e", shorts: "#1c3350", shoes: "#2a7f9e" } },
    { id: "meadow", name: "Meadow", about: "Green, like the grass by the river.", price: 1100, wear: { shirt: "#5da24a", band: "#ffe08a", cap: "#ffe08a", brim: "#3d7a34", shorts: "#3b4a35", shoes: "#ffe08a" } },
    { id: "plum", name: "Plum", about: "Dark purple.", price: 1800, wear: { shirt: "#7a3f8a", band: "#f2b8d8", cap: "#4a2560", brim: "#f2b8d8", shorts: "#2e1a40", shoes: "#f2b8d8" } },
    { id: "bee", name: "Bumblebee", about: "Yellow and black.", price: 2600, wear: { shirt: "#ffc02e", band: "#26222b", cap: "#26222b", brim: "#ffc02e", shorts: "#26222b", shoes: "#ffc02e" } },
    { id: "snow", name: "First frost", about: "Light blue, like ice.", price: 3600, wear: { shirt: "#eef4fb", band: "#8fbbe0", cap: "#cfe0f2", brim: "#5d8fc2", shorts: "#5d7fa8", shoes: "#eef4fb" } },
    { id: "ember", name: "Fire", about: "Dark, with bright orange.", price: 5000, wear: { shirt: "#2b2833", band: "#ff7a2a", cap: "#2b2833", brim: "#ff7a2a", shorts: "#3a2030", shoes: "#ff7a2a", socks: "#ff7a2a" } },
    { id: "moonlit", name: "Moonlight", about: "The colour of the moon's light.", need: "Row to the end of the story", test: j => j.finished || j.laps > 0, wear: { shirt: "#f5e3b4", band: "#fff9e8", cap: "#fff9e8", brim: "#d9b45c", shorts: "#36406e", shoes: "#f5e3b4", glow: .35 } },
  ] },
  { id: "bow", name: "Lamp", items: [
    { id: "none", name: "Nothing", about: "Nothing on the front of the boat.", wear: {} },
    { id: "lantern", name: "Storm lamp", about: "A lamp for wind and rain.", price: 800, wear: { bow: "lantern", bowCol: "#ffb545", bowMetal: "#5b4636" } },
    { id: "pennant", name: "Red flag", about: "A small red flag.", price: 1400, wear: { bow: "pennant", bowCol: "#f0503a", bowMetal: "#fff0d9" } },
    { id: "paper", name: "Paper lamp", about: "A lamp made of paper.", price: 2800, wear: { bow: "paper", bowCol: "#ff5f6d", bowMetal: "#3a2030" } },
    { id: "glass", name: "Green glass", about: "A lamp made of green glass.", price: 3900, wear: { bow: "lantern", bowCol: "#4fe0a0", bowMetal: "#c9a24a" } },
    { id: "swallow", name: "Golden flag", about: "A flag with two points.", need: "Row 10 km in one go", test: j => (bests(j.rows).far?.value ?? 0) >= 10000, wear: { bow: "swallow", bowCol: "#ffc545", bowMetal: "#26406b" } },
  ] },
  { id: "wake", name: "Trail", items: [
    { id: "foam", name: "White water", about: "White lines behind the boat.", wear: {} },
    { id: "mint", name: "Glow-worm", about: "Two green lines behind the boat.", price: 1000, wear: { wake: "#4dffb0" } },
    { id: "rose", name: "Rose", about: "Pink lines behind the boat.", price: 1600, wear: { wake: "#ff6fa5" } },
    { id: "amber", name: "Gold", about: "Golden lines behind the boat.", price: 2400, wear: { wake: "#ffb03a" } },
    { id: "violet", name: "Violet", about: "Purple lines behind the boat.", price: 3400, wear: { wake: "#9b7bff" } },
    { id: "silver", name: "Silver", about: "Silver lines behind the boat.", need: "Reach your weekly goal in ten weeks", test: (j, f) => (f?.goodWeeks ?? 0) >= 10, wear: { wake: "#cfe4ff" } },
  ] },
  { id: "skin", name: "Skin", free: true, items: ["#f6d3b8", "#e2a077", "#c98657", "#a5673f", "#7a472c", "#4f2d1e"].map((c, i) => ({ id: "s" + i, name: `Tone ${i + 1}`, wear: i === 1 ? {} : { skin: c }, colour: c })), first: "s1" },
  { id: "hair", name: "Hair", free: true, items: ["#4a2b22", "#1d1719", "#8a5a34", "#d9a955", "#b5482a", "#9aa0a8", "#f1ede4", "#2e6f86"].map((c, i) => ({ id: "h" + i, name: ["Brown", "Black", "Chestnut", "Blond", "Red", "Grey", "White", "Deep blue"][i], wear: i ? { hair: c } : {}, colour: c })) },
  { id: "style", name: "Hair length", free: true, items: [{ id: "short", name: "Short", wear: {} }, { id: "tied", name: "Tied back", wear: { style: "tied" } }, { id: "long", name: "Long", wear: { style: "long" } }] },
];
const kindOf = id => KINDS.find(k => k.id === id);
export const firstOf = k => k.first ?? k.items[0].id;
export const wearing = (j, kind) => { const k = kindOf(kind); return k.items.find(x => x.id === j.look[kind]) ?? k.items.find(x => x.id === firstOf(k)); };
/** "own", "earn" (rowing gives it), or "buy". facts: what needs more than the journey itself, such as { goodWeeks }. */
export function state(j, kind, item, facts) {
  if (kindOf(kind).free || (!item.price && !item.need)) return "own";
  if (item.need) return item.test(j, facts) || j.owned.includes(`${kind}:${item.id}`) ? "own" : "earn";
  return j.owned.includes(`${kind}:${item.id}`) ? "own" : "buy";
}
/** Buys something and puts it on. False if it can't be bought. */
export function buy(j, kind, item) {
  if (state(j, kind, item) !== "buy" || j.crystals < item.price) return false;
  j.crystals -= item.price; j.owned.push(`${kind}:${item.id}`); j.look[kind] = item.id; return true;
}
/** All the colours the boat and rower wear, for boat.js. trying: { kind: id } of things only being looked at. */
export const wear = (j, trying = {}) => Object.assign({}, ...KINDS.map(k => (k.items.find(x => x.id === trying[k.id]) ?? wearing(j, k.id)).wear));
/** Things that were earned by rowing and not seen yet: ["hull:gold", ...] */
export const earned = (j, facts) => KINDS.flatMap(k => k.items.filter(x => x.need && x.test(j, facts)).map(x => `${k.id}:${x.id}`));
