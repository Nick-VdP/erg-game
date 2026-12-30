// Where everything lies on the map. It is an open book of two pages: down the left one from your jetty to the bottom of
// the sea, and up the right one from there. What is not reached yet has no place in here that anybody is told about.
import { WORLDS } from "../worlds/index.js";
import { clamp, h2, lerp, smooth } from "../maths.js";
import { MOMENTS } from "./moments.js";

export const WIDE = 400, FOLD = 14;                       // the map's own measure: a page, and the gap between the two
export const KM = [92, 92, 92, 92, 92, 104, 122, 134];           // how tall a rowed kilometre is in every world: the higher up, the more air
export const TURN = [7000, 8000];                         // the stretch of the fifth world that lies along the bottom of both pages
const FLOOR = 420, WAY = [250, 330, 250, 360, 310, 350, 370], HEAD = 190;      // the sea floor, the passages, and the sky over your own jetty

/** The pieces of each page, from the top down: { page, k, way, y0, y1, m0, m1, down }. A way is the passage from world k to the next. */
export const PIECES = [[], []];
{
  let y = HEAD; const put = (page, o, tall) => { const p = { page, ...o }; if (page) { p.y1 = y; p.y0 = y -= tall; PIECES[1].unshift(p); } else { p.y0 = y; p.y1 = y += tall; PIECES[0].push(p); } p.down = !page; };
  for (let k = 0; k < 4; k++) { put(0, { k, m0: 0, m1: WORLDS[k].metres }, KM[k] * WORLDS[k].metres / 1000); put(0, { k, way: true }, WAY[k]); }
  put(0, { k: 4, m0: 0, m1: TURN[0] }, KM[4] * TURN[0] / 1000); put(0, { k: 4, floor: true, m0: TURN[0], m1: TURN[1] }, FLOOR);
  PIECES[1].push({ ...PIECES[0].at(-1), page: 1 }); y -= FLOOR;
  put(1, { k: 4, m0: TURN[1], m1: WORLDS[4].metres }, KM[4] * (WORLDS[4].metres - TURN[1]) / 1000);
  for (let k = 5; k < 8; k++) { put(1, { k: k - 1, way: true }, WAY[k - 1]); put(1, { k, m0: 0, m1: WORLDS[k].metres }, KM[k] * WORLDS[k].metres / 1000); }
  put(1, { k: 7, end: true }, y);
}
PIECES[0].unshift({ page: 0, k: 0, head: true, down: true, y0: 0, y1: HEAD });
export const TALL = PIECES[0].at(-1).y1, SEABED = PIECES[0].at(-1).y0, SPREAD = WIDE * 2 + FOLD;
export const pieceAt = (page, y) => { const all = PIECES[page]; for (const p of all) if (y < p.y1) return p; return all.at(-1); };
/** The piece world k lies in at m metres. */
const pieceOf = (k, m) => { for (const all of PIECES) for (const p of all) if (p.k === k && p.m1 !== undefined && m >= p.m0 && m <= p.m1) return p; };
/** Metres into its world at height y of a piece. */
export const metresAt = (p, y) => (p.way || p.end ? (p.down ? p.m1 ?? 15000 : 15000) : lerp(p.m0, p.m1, clamp(p.down ? (y - p.y0) / (p.y1 - p.y0) : (p.y1 - y) / (p.y1 - p.y0))));

// ---- the way itself. It bends round the big pictures, so that there is room for them
/** How far the way keeps from the middle of the page beside a picture. */
const PUSH = [62, 47, 56, 60, 60, 54, 54, 50];
const knots = WORLDS.map((w, k) => { const all = MOMENTS[k].filter(q => q.side).map(q => [q.at + (q.lead ?? 0), WIDE / 2 - q.side * (q.push ?? PUSH[k])]); for (const m of k === 4 ? [0, TURN[0], TURN[1], w.metres] : [0, w.metres]) all.push([m, WIDE / 2]); return all.sort((a, b) => a[0] - b[0]); });
export function courseX(k, m) {
  const q = knots[k]; let i = 0; while (i < q.length - 2 && q[i + 1][0] <= m) i++;
  const [a, x0] = q[i], [b, x1] = q[i + 1], t = clamp((m - a) / (b - a || 1)), edge = clamp(Math.min(t, 1 - t) * 4);
  return lerp(x0, x1, smooth(0, 1, t)) + edge * 9 * Math.sin(m / 190 + k * 2);
}
/** Along the bottom: into the picture from above, through the middle, and out again on the other page. x counts on over the fold. */
function floorAt(t) { const u = t * 2 - 1, x = SPREAD / 2 + Math.sign(u) * (SPREAD / 2 - WIDE / 2) * Math.abs(u) ** .8 * (1 + .12 * Math.sin(Math.PI * Math.abs(u))); return [x, SEABED + FLOOR * .62 * (1 - Math.abs(u) ** 2.6)]; }
/** Where m metres into world k is: { page, x, y }. x is measured from the left edge of its page. */
export function place(k, m) {
  m = clamp(m, 0, WORLDS[k].metres); const p = pieceOf(k, m); if (p.floor) { const [x, y] = floorAt((m - p.m0) / (p.m1 - p.m0)), page = x > SPREAD / 2 ? 1 : 0; return { page, x: x - page * (WIDE + FOLD), y }; }
  const t = (m - p.m0) / (p.m1 - p.m0); return { page: p.page, x: courseX(k, m), y: p.down ? lerp(p.y0, p.y1, t) : lerp(p.y1, p.y0, t) };
}

// ---- the big pictures, and the landmarks with their names
export const HALF = 66;                                   // half the width of a picture
export const pictures = MOMENTS.map((all, k) => all.map((q, i) => { const p = place(k, q.at), side = q.side || 0; return { ...q, k, i, page: q.page ?? p.page, x: q.x ?? (side ? (side < 0 ? 4 + HALF : WIDE - 4 - HALF) : p.x), y: p.y + 34 + (q.dy ?? 0), tall: q.tall ?? 104 }; }));
export const UNDER = [false, false, false, false, false, true, true, true];
const inWay = (k, page, y, side) => pictures[k].find(q => q.page === page && q.side === side && y + (UNDER[k] ? 58 : 18) > q.y - q.tall + 4 && y - (UNDER[k] ? 38 : 28) < q.y + 4);
/**
 * The landmarks of each world: how far beside the way they stand, half of how wide they are, and whether their name is beside them or,
 * where there is more air, under them. In the harbours of the city the water is wide. words: how much room the name and the stars take.
 */
const OFF = [33, 42, 34, 34, 34, 68, 66, 76], BROAD = [10, 17, 18, 11, 12, 23, 15, 29], HARBOUR = [6, 11], STARS = 88, LETTER = 10.8;
export const nameOf = (w, i) => (w.marks[i - 1] || w.markName(i)).replace(/^(\w{3,}) Boat$/, (all, a) => (a === "Empty" ? all : a));
export const marks = WORLDS.map((w, k) => Array.from({ length: Math.floor(w.metres / 1000) }, (_, n) => {
  const i = n + 1, { page, x, y } = place(k, i * 1000), under = UNDER[k], off = k === 3 && HARBOUR.includes(i) ? 72 : OFF[k], half = BROAD[k], words = Math.max(STARS, LETTER * Math.max(...nameOf(w, i).split(" ").map(t => t.length)));
  const by = under ? [0, 25, 55].map(d => courseX(k, Math.max(0, i * 1000 - d / KM[k] * 1000))) : [x], edge = s => (s < 0 ? Math.min(...by) : Math.max(...by));      // a name under a landmark reaches down to where the way may have turned
  const room = s => { const q = inWay(k, page, y, s); return s < 0 ? edge(s) - (q ? q.x + HALF : 3) : (q ? q.x - HALF : WIDE - 3) - edge(s); }, need = off + (under ? words / 2 : half + 3 + words);
  let side = i % 2 ? 1 : -1; if (room(side) < need && room(-side) > room(side)) side = -side;
  return { k, i, page, y, under, half, words, x: edge(side) + side * Math.max(off - Math.max(0, need - room(side)), 26), side, fits: room(side) - need };
}));
/** What stands loose keeps away from the way, the pictures and the landmarks. r: half its width; up: its height. */
export function free(piece, x, y, r, up, near = 24) {
  if (x < r * .4 || x > WIDE - r * .4) return false;
  if (piece.m1 !== undefined && !piece.floor) for (const e of [0, -up * .55]) if (Math.abs(x - courseX(piece.k, metresAt(piece, y + e))) < near + r) return false;
  for (const q of pictures[piece.k]) if (q.page === piece.page && !q.loose && Math.abs(x - q.x) < HALF * .92 + r && y > q.y - q.tall && y - up < q.y + 5) return false;
  for (const q of marks[piece.k]) if (q.page === piece.page && y > q.y - 40 && y - up < q.y + 16) { if (Math.abs(x - q.x) < q.half + r) return false; if (!q.under && y > q.y - 25 && Math.abs(x - q.x - q.side * (q.half + q.words) / 2) < (q.half + q.words) / 2 + r * .8) return false; }
  for (const q of marks[piece.k]) if (q.under && q.page === piece.page && y > q.y + 4 && y - up < q.y + 58 && Math.abs(x - q.x) < q.words / 2 + r * .8) return false;
  return true;
}
export const jitter = (a, b) => h2(a, b) - .5;
