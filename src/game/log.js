// How a row went, kept small: metres, stroke rate and watts for every slice of time, in five characters a slice.
// Knows nothing of the page, so it can be tested alone.
export const SLICE = 10;                                   // seconds in one slice, before old rows are thinned out
export const DISTANCES = [500, 1000, 2000, 5000], HALF_HOUR = 1800;

const ABC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_", AT = new Map([...ABC].map((c, i) => [c, i]));
const two = v => { v = Math.max(0, Math.min(4095, Math.round(v || 0))); return ABC[v >> 6] + ABC[v & 63]; }, one = v => ABC[Math.max(0, Math.min(63, Math.round(v || 0)))];
const read2 = (s, i) => AT.get(s[i]) * 64 + AT.get(s[i + 1]);

/** slices: { step, metres[], rate[], watts[], heart[] or null }, each list with one value per slice. */
export const pack = d => ({ step: d.step, t: d.metres.map((m, i) => two(m * 10 * (SLICE / d.step)) + one(d.rate[i]) + two(d.watts[i])).join(""), ...(d.heart ? { h: d.heart.map(v => two(v)).join("") } : {}) });
/** Reads what pack() wrote. Null for a row that has none, or that cannot be read. */
export function unpack(row) {
  if (!row?.t || row.t.length % 5 || /[^\w-]/.test(row.t)) return null;
  const n = row.t.length / 5, step = row.step || SLICE, list = f => Array.from({ length: n }, (_, i) => f(i * 5));
  return { step, metres: list(i => read2(row.t, i) / 10 * (step / SLICE)), rate: list(i => AT.get(row.t[i + 2])), watts: list(i => read2(row.t, i + 3)), heart: row.h?.length === n * 2 ? Array.from({ length: n }, (_, i) => read2(row.h, i * 2)) : null };
}
/** Joins slices in pairs until there are at most `most`. The distance rowed stays the same. */
export function thin(row, most) {
  let d = unpack(row);
  if (!d || d.metres.length <= most) return row;
  while (d.metres.length > most) {
    const n = Math.ceil(d.metres.length / 2), pair = (a, sum) => Array.from({ length: n }, (_, i) => { const x = a[2 * i], y = a[2 * i + 1]; return sum ? x + (y ?? 0) : y === undefined ? x : (x + y) / 2; });
    d = { step: d.step * 2, metres: pair(d.metres, true), rate: pair(d.rate), watts: pair(d.watts), heart: d.heart && pair(d.heart) };
  }
  return { ...row, ...pack(d) };
}

/** Listens along while rowing: t is in seconds since the first pull. */
export class Log {
  constructor() { this.at = [0]; this.rate = [0]; this.watts = [0]; this.heart = [0]; this.beats = false; }
  add(t, { metres, rate = 0, watts = 0, heart = null }) {
    const s = Math.floor(t), from = this.at.length - 1;
    if (!(s > from) || !Number.isFinite(metres)) return;
    const m0 = this.at[from];
    // after a gap in the connection the metres in between are spread evenly
    for (let i = from + 1; i <= s; i++) { this.at.push(m0 + (metres - m0) * (i - from) / (s - from)); this.rate.push(rate); this.watts.push(watts); this.heart.push(heart || 0); }
    if (heart) this.beats = true;
  }
  /** The row as slices, ready to be packed. */
  slices(step = SLICE) {
    const n = Math.floor((this.at.length - 1) / step), mean = (a, i) => { const q = a.slice(i * step + 1, (i + 1) * step + 1).filter(v => v > 0); return q.length ? q.reduce((x, y) => x + y, 0) / q.length : 0; }, list = f => Array.from({ length: n }, (_, i) => f(i));
    return { step, metres: list(i => this.at[(i + 1) * step] - this.at[i * step]), rate: list(i => mean(this.rate, i)), watts: list(i => mean(this.watts, i)), heart: this.beats ? list(i => mean(this.heart, i)) : null };
  }
  /** The fastest 500 m, 1000 m and so on anywhere inside this row, in seconds, and the most metres in half an hour. */
  bests() {
    const out = {};
    for (const d of DISTANCES) { const s = fastest(this.at, d); if (s) out[d] = Math.round(s * 10) / 10; }
    const a = this.at; let far = 0;
    for (let i = 0; i + HALF_HOUR < a.length; i++) far = Math.max(far, a[i + HALF_HOUR] - a[i]);
    if (far) out.half = Math.round(far);
    return out;
  }
}
/** at: metres reached after every whole second. The shortest time for d metres, or null if there are not that many. */
export function fastest(at, d) {
  let best = Infinity;
  for (let i = 0, j = 0; i < at.length; i++) {
    while (j < at.length && at[j] - at[i] < d) j++;
    if (j >= at.length) break;
    const over = at[j] - at[i] - d, step = at[j] - at[j - 1];
    best = Math.min(best, j - i - (step > 0 ? over / step : 0));
  }
  return best < Infinity ? best : null;
}
/** Metres a kept row had reached t seconds after its first pull. Null once that row is over. */
export function metresAt(d, t) {
  if (t < 0) return 0;
  const i = Math.floor(t / d.step);
  if (i >= d.metres.length) return null;
  d.sum ??= d.metres.reduce((a, m) => (a.push(a.at(-1) + m), a), [0]);
  return d.sum[i] + d.metres[i] * (t / d.step - i);
}

/** The mean of many force curves of different lengths, as 24 points from 0 to 1 and the highest force in pounds. */
export class Curves {
  constructor() { this.sum = Array(24).fill(0); this.n = 0; }
  add(points) {
    if (!(points?.length > 5) || !(Math.max(...points) > 5)) return;
    this.n++;
    for (let i = 0; i < 24; i++) { const x = i / 23 * (points.length - 1), k = Math.min(points.length - 2, Math.floor(x)); this.sum[i] += points[k] + (points[k + 1] - points[k]) * (x - k); }
  }
  pack() { if (this.n < 3) return null; const m = this.sum.map(v => v / this.n), top = Math.max(...m); return m.map(v => one(v / top * 63)).join("") + two(top); }
}
export const unpackCurve = s => (typeof s === "string" && s.length === 26 && !/[^\w-]/.test(s) ? { points: [...s.slice(0, 24)].map(c => AT.get(c) / 63), top: read2(s, 24) } : null);
