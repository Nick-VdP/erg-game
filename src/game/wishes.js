// Three small wishes for every row, chosen to fit how this player has been rowing. Never more than an ordinary row
// of theirs would nearly give by itself, and never a question of strength.
import { mulberry } from "./maths.js";
import { MARK_EVERY } from "./course.js";
import { median, real } from "./records.js";

/** What an ordinary row of this player looks like, from their own last five. */
export function usual(rows) {
  const last = rows.filter(real).slice(-5), m = (f, d) => (last.length ? median(last.map(f)) : d);
  return { rows: last.length, metres: m(r => r.metres, 1800), seconds: m(r => r.seconds, 600), strokes: m(r => r.strokes, 190), clean: m(r => r.clean / 100, .4), best: m(r => r.best, 8), crystals: m(r => r.crystals, 90), big: m(r => r.big ?? 2, 1), won: m(r => r.won ?? 1, 1), calm: m(r => (r.calm ?? r.strokes * .3) / Math.max(1, r.strokes), .3) };
}
const round = (v, to) => Math.max(to, Math.round(v / to) * to);

// Each kind of wish: what it counts, how much of it is a fair wish, and how it is said. k: how long this row will be compared with an ordinary one.
const KINDS = {
  // well rowed
  clean: { group: 0, n: (u, k) => round(u.strokes * k * u.clean * .85, 5), text: n => `${n} clean strokes`, pay: 60 },
  streak: { group: 0, n: u => Math.min(60, round(u.best * .9, 5)), text: n => `${n} clean strokes in a row`, pay: 80, when: u => u.best >= 8 },
  calm: { group: 0, n: (u, k) => round(Math.max(.18, u.calm) * u.strokes * k * .85, 5), text: n => `${n} long, slow recoveries`, pay: 70 },
  // gathered on the way
  crystals: { group: 1, n: (u, k) => round(u.crystals * k * .9, 10), text: n => `Gather ${n} crystals`, pay: 50 },
  big: { group: 1, n: (u, k) => Math.max(1, Math.min(5, Math.round(u.big * k))), text: n => (n === 1 ? "Catch a big crystal" : `Catch ${n} big crystals`), pay: 70 },
  won: { group: 1, n: (u, k, a) => Math.max(1, Math.min(a.challenges, Math.round(u.won * k))), text: n => (n === 1 ? "Finish a challenge" : `Finish ${n} challenges`), pay: 80, when: (u, k, a) => a.challenges > 0 },
  // how far
  mark: { group: 2, n: () => 1, text: (n, a) => `Reach ${a.mark}`, pay: 70, when: (u, k, a) => a.markLeft > 250 && a.markLeft <= u.metres * k * .95 },
  metres: { group: 2, n: (u, k) => round(u.metres * k * .9, 500), text: n => (n >= 1000 ? `Row ${(n / 1000).toFixed(n % 1000 ? 1 : 0)} km` : `Row ${n} m`), pay: 60 },
  minutes: { group: 2, n: (u, k) => round(u.seconds * k / 60 * .9, 5), text: n => `Row for ${n} minutes`, pay: 60 },
};

/**
 * Three wishes, one of each group. The same ones come back until a row has been rowed, because only the number of rows decides.
 * at: { mark, markLeft, challenges } from where the boat is. expect: { metres } or { seconds } if a goal or plan is chosen, else null.
 */
export function wishesFor(rows, at, expect = null) {
  const u = usual(rows), r = mulberry(rows.length * 7919 + 13);
  const k = Math.min(1.6, Math.max(.35, expect?.metres ? expect.metres / u.metres : expect?.seconds ? expect.seconds / u.seconds : 1));
  return [0, 1, 2].map(g => {
    const can = Object.entries(KINDS).filter(([, w]) => w.group === g && (!w.when || w.when(u, k, at)));
    // a landmark within reach is the best wish there is
    const [id, w] = can.find(([id]) => id === "mark") && r() < .7 ? can.find(([id]) => id === "mark") : can[Math.floor(r() * can.length)], n = w.n(u, k, at);
    return { id, n, text: w.text(n, at), pay: w.pay, got: 0, done: false };
  });
}
export const ALL_THREE = 100;       // extra for all three in one row

/** Watches the row. count = { clean, streak, calm, crystals, big, won, mark, metres, minutes }. Returns the wishes that were granted just now. */
export function grant(wishes, count) {
  const now = [];
  for (const w of wishes) { w.got = Math.min(w.n, Math.floor(count[w.id] ?? 0)); if (!w.done && w.got >= w.n) { w.done = true; now.push(w); } }
  return now;
}
/** The next landmark and how many challenges lie within reach, for wishesFor(). suits(type): does tonight's plan leave room for one of this type? */
export function ahead(w, metres, reach, units, suits = () => true) {
  const i = Math.floor(metres / MARK_EVERY) + 1;
  return { mark: w.markName(i), markLeft: Math.min(i * MARK_EVERY, w.metres) - metres, challenges: w.challenges(metres * units, Math.min(w.metres, metres + reach) * units).filter(c => suits(c.type)).length };
}
