// Thirty-five medals. A third of them are for calm, patient, regular rowing, which is what makes a rower fast in the end.
// won(j, r, f): j is the journey with the new row already in it, r that row, f what was worked out from all rows.
import { goodWeeks, median, real } from "./records.js";
import { unpack } from "./log.js";
import { FINDS, foundIn } from "./finds.js";

const DAY = 86400000, any = f => j => j.rows.some(f);
/** The longest time, in seconds, in which every slice of a row satisfies ok(rate, watts). */
function spell(row, ok) { const d = row && unpack(row); if (!d || d.step > 20) return 0; let run = 0, most = 0; for (let i = 0; i < d.metres.length; i++) { run = d.rate[i] > 0 && ok(d.rate[i], d.watts[i]) ? run + d.step : 0; most = Math.max(most, run); } return most; }
/** The longest time at one stroke rate, give or take one. */
const evenest = row => Math.max(...[16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28].map(n => spell(row, r => Math.abs(r - n) <= 1)));
const easy = (j, r) => { const before = j.rows.slice(0, -1).filter(q => real(q) && q.watts).slice(-3); return !!r && r.seconds >= 900 && r.watts > 0 && before.length === 3 && r.watts <= median(before.map(q => q.watts)) * .85; };
const rested = (j, r) => { const last = j.rows.at(-2); return !!r && real(r) && !!last && new Date(r.at).setHours(0, 0, 0, 0) - new Date(last.at).setHours(0, 0, 0, 0) > 2.5 * DAY; };

export const MEDALS = [
  // calm, patient, regular
  { id: "patience", kind: "calm", picture: "hourglass", name: "Patience", how: "Go slowly forward, 200 times in one row", won: any(r => r.slow >= 200) },
  { id: "still", kind: "calm", picture: "mirror", name: "Nearly all clean", how: "2 km or more with 90% clean strokes", won: any(r => r.metres >= 2000 && r.clean >= 90) },
  { id: "metronome", kind: "calm", picture: "metronome", name: "One rhythm", how: "Five minutes in the same rhythm", won: (j, r) => evenest(r) >= 300 },
  { id: "low", kind: "calm", picture: "low", name: "Slow and long", how: "Ten minutes at 20 strokes a minute or fewer", won: (j, r) => spell(r, n => n <= 20) >= 600 },
  { id: "fifty", kind: "calm", picture: "fifty", name: "Fifty clean", how: "50 clean strokes in a row", won: any(r => r.best >= 50) },
  { id: "hundred", kind: "calm", picture: "hundred", name: "A hundred clean", how: "100 clean strokes in a row", won: any(r => r.best >= 100) },
  { id: "easy", kind: "calm", picture: "feather", name: "An easy day", how: "15 minutes, much easier than your last three rows", won: easy },
  { id: "eased", kind: "calm", picture: "sunset", name: "A quiet end", how: "Row easily through the whole last part of a plan", won: any(r => r.eased >= 120) },
  { id: "rested", kind: "calm", picture: "rest", name: "Rested", how: "Row again after two days of rest or more", won: rested },
  { id: "week", kind: "calm", picture: "leaf", name: "A good week", how: "Reach your weekly goal", won: (j, r, f) => f.goodWeeks >= 1 },
  { id: "month", kind: "calm", picture: "flower", name: "Four good weeks", how: "Reach your weekly goal four times, in any weeks", won: (j, r, f) => f.goodWeeks >= 4 },
  { id: "season", kind: "calm", picture: "sun", name: "A good season", how: "Reach your weekly goal twelve times, in any weeks", won: (j, r, f) => f.goodWeeks >= 12 },
  // how far
  { id: "first", kind: "far", picture: "oar", name: "The first row", how: "Finish your first row", won: any(real) },
  { id: "five", kind: "far", picture: "five", name: "5 km", how: "5 km in one row", won: any(r => r.metres >= 5000) },
  { id: "ten", kind: "far", picture: "ten", name: "10 km", how: "10 km in one row", won: any(r => r.metres >= 10000) },
  { id: "half", kind: "far", picture: "half", name: "Half marathon", how: "21,097 m in one row", won: any(r => r.metres >= 21097) },
  { id: "clock", kind: "far", picture: "clock", name: "Half an hour", how: "Row for 30 minutes", won: any(r => r.seconds >= 1800) },
  { id: "marathon", kind: "far", picture: "road", name: "A marathon", how: "42,195 m in all your rows together", won: j => j.total >= 42195 },
  { id: "peak", kind: "far", picture: "peak", name: "100 km", how: "100 km in all your rows together", won: j => j.total >= 100000 },
  { id: "compass", kind: "far", picture: "compass", name: "500 km", how: "500 km in all your rows together", won: j => j.total >= 500000 },
  // the game
  { id: "three", kind: "play", picture: "wishes", name: "Three goals", how: "Reach all three goals in one row", won: any(r => r.granted >= 3) },
  { id: "wishes", kind: "play", picture: "jar", name: "Fifty goals", how: "Reach 50 goals in all your rows together", won: j => j.granted >= 50 },
  { id: "hoard", kind: "play", picture: "hoard", name: "10,000 crystals", how: "Gather them in all your rows together", won: j => j.earned >= 10000 },
  { id: "surf", kind: "play", picture: "surf", name: "Every wave", how: "Row Waves, and pull hard enough in every one", won: any(r => r.plan?.kind === "waves" && r.plan.done && r.plan.caught >= r.plan.of) },
  { id: "stars", kind: "play", picture: "rest", name: "A hundred stars", how: "Have 100 stars on the map", won: j => Object.values(j.stars ?? {}).reduce((a, n) => a + n, 0) >= 100 },
  { id: "shelf", kind: "play", picture: "jar", name: "Everything found", how: "Find all eight things in one world", won: j => Object.keys(FINDS).some(w => foundIn(j.found ?? {}, w).length === FINDS[w].length) },
  { id: "dressed", kind: "play", picture: "shirt", name: "New things", how: "Own five things from the boathouse", won: j => j.owned.length >= 5 },
  // one for every world rowed to its end
  ...["weir", "stairs", "grove", "lamps", "ribs", "frost", "thunder", "gap"].map((picture, i) => ({ id: "world" + i, kind: "place", world: i, picture, how: "Row it from beginning to end", won: j => j.reached > i || j.finished })),
];
export const PRIZE = 150;            // crystals for every medal
export const facts = j => ({ goodWeeks: goodWeeks(j.rows, j.weekly) });
/** Gives what has been won and not given yet. Returns the new ones. */
export function award(j, row = null, at = Date.now()) {
  const f = facts(j), now = MEDALS.filter(m => !(m.id in j.medals) && m.won(j, row, f));
  for (const m of now) { j.medals[m.id] = at; j.crystals += PRIZE; j.earned += PRIZE; }
  return now;
}
