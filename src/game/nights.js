// What is special about tonight. Every night has something, small and always to the good, and tomorrow has something else.
// Nothing is ever missed for long: all seven come round again within two weeks. The date alone decides.
import { mulberry } from "./maths.js";

export const NIGHTS = [
  { id: "tide", says: "The boost fills twice as fast.", fill: 2 },
  { id: "glitter", says: "Every crystal counts twice.", worth: 2 },
  { id: "wind", says: "Big crystals work twice as long.", power: 2 },
  { id: "lucky", says: "You find two things instead of one.", finds: 2 },
  { id: "still", says: "Going slowly forward brings two crystals.", calm: 2 },
  { id: "kind", says: "Every task brings three times as many crystals.", asks: 3 },
  { id: "clear", says: "New stars bring three times as many crystals.", stars: 3 },
];
const day = at => { const d = new Date(at); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
function week(n) { const r = mulberry(n * 101 + 7), all = NIGHTS.map((_, i) => i); for (let i = all.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [all[i], all[k]] = [all[k], all[i]]; } return all; }
/** The night of a moment, by the player's own calendar. ahead: so many days later. */
export function nightOf(at, ahead = 0) {
  const d = day(at) + ahead, n = Math.floor(d / 7), i = d - n * 7, now = week(n);
  if (now[0] === week(n - 1).at(-1)) [now[0], now[1]] = [now[1], now[0]];        // never the same one twice running
  return NIGHTS[now[i]];
}
