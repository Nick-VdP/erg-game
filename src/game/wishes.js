// Three small goals for every row (called wishes in here), chosen to fit how this player has been rowing. One is less than an ordinary row of
// theirs gives, one is about that, and one is a little more: so one or two come true nearly always, and all three are
// something to be pleased about. Never a question of strength: distances are rounded down.
import { mulberry } from "./maths.js";
import { MARK_EVERY } from "./course.js";
import { median, real } from "./records.js";

/** What an ordinary row of this player looks like, from their own last five. */
export function usual(rows) {
  const last = rows.filter(real).slice(-5), m = (f, d) => (last.length ? median(last.map(f)) : d);
  return { rows: last.length, metres: m(r => r.metres, 1800), seconds: m(r => r.seconds, 600), strokes: m(r => r.strokes, 220), clean: m(r => r.clean / 100, .65), best: m(r => r.best, 14), crystals: m(r => r.crystals, 230), big: m(r => r.big ?? 2, 2), won: m(r => r.won ?? 1, 2), calm: m(r => (r.slow ?? r.strokes * .25) / Math.max(1, r.strokes), .25) };
}
const round = (v, to) => Math.max(to, Math.round(v / to) * to), below = (v, to) => Math.max(to, Math.floor(v / to) * to);

// Each kind of wish: what it counts, how much of it is a fair wish, and how it is said. k: how long this row will be compared with an ordinary one, times how easy or hard this wish is to be (f).
const KINDS = {
  // well rowed
  clean: { group: 0, n: (u, k) => round(u.strokes * k * u.clean, 5), text: n => `${n} clean strokes`, pay: 60 },
  streak: { group: 0, n: (u, k, a, f) => Math.min(100, round(u.best * f, 5)), text: n => `${n} clean strokes in a row`, pay: 80, when: u => u.best >= 8 },
  calm: { group: 0, n: (u, k) => round(Math.max(.15, u.calm) * u.strokes * k, 5), text: n => `Slowly forward, ${n} times`, pay: 70 },
  // gathered on the way
  crystals: { group: 1, n: (u, k) => round(u.crystals * k, 10), text: n => `Gather ${n} crystals`, pay: 50 },
  big: { group: 1, n: (u, k) => Math.max(1, Math.min(20, Math.round(u.big * k))), text: n => (n === 1 ? "Catch a big crystal" : `Catch ${n} big crystals`), pay: 70 },
  won: { group: 1, n: (u, k, a) => Math.max(1, Math.min(a.challenges, Math.round(u.won * k))), text: n => (n === 1 ? "Finish a task" : `Finish ${n} tasks`), pay: 80, when: (u, k, a) => a.challenges > 0 },
  // how far
  mark: { group: 2, n: (u, k, a) => Math.max(1, Math.min(a.more ?? 1, 1 + Math.floor((u.metres * k - a.markLeft) / MARK_EVERY))), text: (n, a) => ((a.name?.(n) ?? a.mark) ? `Reach ${a.name?.(n) ?? a.mark}` : "Reach the next landmark"), pay: 70, when: (u, k, a) => a.markLeft > 250 && a.markLeft <= u.metres * k },
  metres: { group: 2, n: (u, k) => below(u.metres * k, 500), text: n => (n >= 1000 ? `Row ${(n / 1000).toFixed(n % 1000 ? 1 : 0)} km` : `Row ${n} m`), pay: 60 },
  minutes: { group: 2, n: (u, k) => below(u.seconds * k / 60 + .4, 5), text: n => `Row for ${n} minutes`, pay: 60 },
};

const LIKE = [{ f: .7, pay: .7 }, { f: .96, pay: 1 }, { f: 1.1, pay: 1.5 }], EASE = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];      // easy, fair, and a stretch, in every order
/**
 * Three wishes, one of each group. The same ones come back until a row has been rowed, because only the number of rows decides.
 * at: { mark, markLeft, challenges } from where the boat is. expect: { metres } or { seconds } if a goal or plan is chosen, else null.
 */
export function wishesFor(rows, at, expect = null) {
  const u = usual(rows), r = mulberry(rows.length * 7919 + 13);
  const k = Math.min(1.6, Math.max(.35, expect?.metres ? expect.metres / u.metres : expect?.seconds ? expect.seconds / u.seconds : 1));
  const hard = EASE[Math.floor(r() * EASE.length)];
  return [0, 1, 2].map(g => {
    const f = LIKE[hard[g]].f, can = Object.entries(KINDS).filter(([, w]) => w.group === g && (!w.when || w.when(u, k * f, at)));
    // a landmark within reach is the best wish there is
    const [id, w] = can.find(([id]) => id === "mark") && r() < .7 ? can.find(([id]) => id === "mark") : can[Math.floor(r() * can.length)], n = w.n(u, k * f, at, f);
    return { id, n, text: w.text(n, at), pay: Math.round(w.pay * LIKE[hard[g]].pay / 5) * 5, got: 0, done: false };
  });
}
export const ALL_THREE = 100;       // extra for all three in one row

/** Watches the row. count = { clean, streak, calm, crystals, big, won, mark, metres, minutes }. Returns the wishes that were granted just now. */
export function grant(wishes, count) {
  const now = [];
  for (const w of wishes) { w.got = Math.min(w.n, Math.floor(count[w.id] ?? 0)); if (!w.done && w.got >= w.n) { w.done = true; now.push(w); } }
  return now;
}
/** The next landmark, how many are still to come in this world and their names, and how many challenges lie within reach, for wishesFor(). suits(type): does tonight's plan leave room for one of this type? */
export function ahead(w, metres, reach, units, suits = () => true) {
  const i = Math.floor(metres / MARK_EVERY) + 1;
  return { mark: w.markName(i), more: Math.max(1, Math.floor(w.metres / MARK_EVERY) - i + 1), name: n => w.markName(i + n - 1), markLeft: Math.min(i * MARK_EVERY, w.metres) - metres, challenges: w.challenges(metres * units, Math.min(w.metres, metres + reach) * units).filter(c => suits(c.type)).length };
}
