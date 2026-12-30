// What the rows add up to: totals, weeks, personal bests, trends, and one useful sentence. Pure sums, no page.
import { unpack } from "./log.js";

export const clock = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`; };
export const fine = s => { const t = Math.round(s * 10); return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, "0")}.${t % 10}`; };
export const far = m => (m >= 9950 ? `${Math.round(m / 1000).toLocaleString("en")} km` : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);
export const count = n => Math.round(n).toLocaleString("en");
export const pace = r => (r.metres > 0 && r.seconds > 0 ? r.seconds / r.metres * 500 : 0);
export const perStroke = r => (r.strokes > 0 ? r.metres / r.strokes : 0);
export const wattsAt = p => (p > 0 ? 2.8 * (500 / p) ** 3 : 0);          // Concept2's own relation between pace and power
export const real = r => r.metres >= 200 && r.strokes >= 15;            // anything shorter was only trying out the oars
const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
export const median = a => { const b = [...a].sort((x, y) => x - y); return b.length ? (b[(b.length - 1) >> 1] + b[b.length >> 1]) / 2 : 0; };

export const totals = rows => ({ rows: rows.length, metres: rows.reduce((a, r) => a + r.metres, 0), seconds: rows.reduce((a, r) => a + r.seconds, 0), strokes: rows.reduce((a, r) => a + r.strokes, 0) });

/** Monday morning of the week a moment lies in. */
export const monday = at => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
const nextMonday = at => { const d = new Date(at); d.setDate(d.getDate() + 7); return d.getTime(); };
const day = at => new Date(at).setHours(0, 0, 0, 0);
/** The last n weeks, oldest first: { start, metres, rows, days }. days: on how many different days there was a row. */
export function weeks(rows, now, n = 12) {
  let start = monday(now); const out = [];
  for (let i = 0; i < n; i++) { out.unshift({ start, metres: 0, rows: 0, days: new Set() }); const d = new Date(start); d.setDate(d.getDate() - 7); start = d.getTime(); }
  for (const r of rows) { const w = out.find((q, i) => r.at >= q.start && r.at < (out[i + 1]?.start ?? nextMonday(q.start))); if (w) { w.metres += r.metres; w.rows++; w.days.add(day(r.at)); } }
  return out.map(w => ({ ...w, days: w.days.size }));
}
/** In how many weeks the weekly goal was reached. They need not follow each other: a break takes nothing away. */
export function goodWeeks(rows, goal) { const by = new Map(); for (const r of rows) if (real(r)) { const k = monday(r.at); (by.get(k) ?? by.set(k, new Set()).get(k)).add(day(r.at)); } return [...by.values()].filter(s => s.size >= goal).length; }

/** What there are records in. of(row) is the value, or undefined. low: less is better. */
export const RECORDS = [
  { id: "500", name: "500 m", low: true, of: r => r.bests?.[500], say: fine },
  { id: "1000", name: "1,000 m", low: true, of: r => r.bests?.[1000], say: fine },
  { id: "2000", name: "2,000 m", low: true, of: r => r.bests?.[2000], say: fine },
  { id: "5000", name: "5,000 m", low: true, of: r => r.bests?.[5000], say: fine },
  { id: "half", name: "30 minutes", of: r => r.bests?.half, say: m => `${count(m)} m` },
  { id: "far", name: "Longest row", of: r => r.metres, say: m => `${count(m)} m`, soft: true },
  { id: "streak", name: "Clean streak", of: r => r.best, say: n => `${n} strokes`, soft: true },
  { id: "score", name: "Points a minute", of: r => (r.seconds >= 300 ? r.score / r.seconds * 60 : undefined), say: count, soft: true },
];
/** The best of every kind: { id: { value, at } }. */
export function bests(rows) {
  const out = {};
  for (const r of rows) for (const k of RECORDS) { const v = k.of(r); if (v > 0 && (!out[k.id] || (k.low ? v < out[k.id].value : v > out[k.id].value))) out[k.id] = { value: v, at: r.at }; }
  return out;
}
const BY = { low: .995, high: 1.015 };       // a best counts as broken from half a percent on, or it would happen by accident in every other row
/** Records this row broke, best first. A first time over a distance counts; the first row of all breaks none. */
export function broken(row, earlier) {
  if (!earlier.some(real)) return [];
  const was = bests(earlier), now = bests([row]);
  return RECORDS.filter(k => now[k.id] && (was[k.id] ? (k.low ? now[k.id].value < was[k.id].value * BY.low : now[k.id].value > was[k.id].value * BY.high) : !k.soft && now[k.id].value > 0)).map(k => ({ id: k.id, name: k.name, value: k.say(now[k.id].value), first: !was[k.id], by: was[k.id] ? Math.abs(now[k.id].value - was[k.id].value) : 0 }));
}

const NUMBER = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], word = n => NUMBER[n] ?? String(n), Word = n => { const w = word(n); return w[0].toUpperCase() + w.slice(1); }, s = n => (n === 1 ? "" : "s");
/** One plain sentence about a row that helps with the next one. Never a reproach. */
export function remark(row, earlier) {
  const before = earlier.filter(real).slice(-5), last = before.at(-1);
  if (!real(row)) return "A short one. It still counts.";
  if (!last) return "Your first row. From here on you are only compared with yourself.";
  const p = pace(row), dp = Math.round(p - pace(last)), dr = Math.round((row.rate || 0) - (last.rate || 0)), rated = row.rate && last.rate, m = perStroke(row), ms = before.map(perStroke);
  const seconds = Math.abs(dp), strokes = Math.abs(dr);
  if (rated && seconds <= 1 && dr <= -1) return `Same pace as last time, with ${word(strokes)} stroke${s(strokes)} a minute fewer.`;
  if (rated && dp <= -2 && dr <= 0) return `${Word(seconds)} seconds faster per 500 m than last time, without rowing more strokes.`;
  if (m > Math.max(...ms) + .15 && m > 4) return `Every stroke carried you ${m.toFixed(1)} m, further than in any of your last rows.`;
  if (row.clean >= 80 && row.clean > Math.max(...before.map(r => r.clean))) return `${row.clean}% of your strokes were clean, the most in a while.`;
  const d = unpack(row);
  if (d && d.metres.length >= 12) {
    const h = d.metres.length >> 1, a = mean(d.metres.slice(0, h)), b = mean(d.metres.slice(-h)), gap = Math.round((d.step * 500) / b - (d.step * 500) / a);
    if (gap <= -3) return `You finished ${word(-gap)} seconds faster per 500 m than you began. That is good pacing.`;
    if (gap >= 7) return "You started faster than you finished. A softer first five minutes makes the rest easier.";
  }
  if (p > mean(before.map(pace)) + 6) return "An easy one. Rows like this are what make the hard ones possible.";
  if (rated && dr >= 2 && seconds <= 2) return `Same pace as last time with ${word(strokes)} more strokes a minute. A longer slide forward would save them.`;
  if (dp <= -2) return `${Word(seconds)} seconds faster per 500 m than last time.`;
  if (row.metres > last.metres * 1.15) return `${count(row.metres - last.metres)} m further than last time.`;
  return row.clean < 55 ? "Try one, two, three on the way forward. Clean strokes come from the pause." : "Steady work, much like last time. That is how it builds.";
}

/** One value for every row, for a trend: the last n rows long enough to say something. */
export const trend = (rows, of, n = 40) => rows.filter(r => real(r) && of(r) > 0).slice(-n).map(r => ({ at: r.at, v: of(r) }));
