// Paints the map in strips, as they are needed, and remembers them. A strip is a piece of one page, TALL units high.
import { MARK_EVERY } from "../course.js";
import { WORLDS } from "../worlds/index.js";
import { clamp, h2, noise, smooth } from "../maths.js";
import { STEP, at, fade, field, glow, lighter, mix, paintOn, pen, star, veiled } from "./brush.js";
import { FLOOR, HEAD, END, WAY } from "./ways.js";
import { FOLD, KM, PIECES, SEABED, SPREAD, TALL, WIDE, TURN, marks, metresAt, pictures, pieceAt, place } from "./plan.js";
import { LANDS } from "./lands.js";
import { MARKS } from "./marks.js";

export const STRIP = 460, STRIPS = Math.ceil(TALL / STRIP);
const artOf = p => (p.head ? HEAD : p.end ? END : WAY[p.k]);
const shareOf = (p, y) => clamp(p.down ? (y - p.y0) / (p.y1 - p.y0) : (p.y1 - y) / (p.y1 - p.y0));
/** The things on a piece, sorted from back to front. Thought up once. */
const thingsOf = p => p.all ??= (LANDS[p.k].things(p) ?? []).sort((a, b) => a.y - b.y);

/**
 * How far the map may show: null for everything, or up to a place in the world the journey is in: { k, metres }. Beyond it lies
 * mist, and beyond the mist nothing at all. Gives { k, metres, page, x, y, dir: which way it goes on, last: where this world ends }.
 */
export function horizon(front) {
  if (!front) return null; const q = place(front.k, front.metres), w = PIECES[q.page].find(p => p.k === front.k && p.m1 !== undefined && !p.floor);
  return { ...front, ...q, dir: q.page ? -1 : 1, last: q.page ? w.y0 : front.k === 4 ? Infinity : w.y1 };
}
/** How deep in the mist height y of a page is: 0 is clear, 1 is all mist. Of the passage at the end of this world nothing is shown. */
function mist(h, page, y) {
  if (!h || page < h.page) return 0; if (page > h.page) return 1;
  const d = (y - h.y) * h.dir; return d > 0 ? Math.max(smooth(26, 150, d), smooth(-70, -6, (y - h.last) * h.dir)) : 0;
}
/** Units of mist: from where the boat is to where there is nothing any more. */
export const REACH = 330;

/** The torn edge of the paper. */
function outline(g, page, y0, y1) {
  const e = (j, s) => 1 + 4.5 * h2(j, s + page * 7), pts = [], step = 23, a = Math.floor(y0 / step) - 1, b = Math.ceil(y1 / step) + 1;
  for (let j = a; j <= b; j++) pts.push([!page || j * step < SEABED ? e(j, 1) : -FOLD, clamp(j * step, 3, TALL - 3)]); for (let j = b; j >= a; j--) pts.push([page || j * step < SEABED ? WIDE - e(j, 2) : WIDE + FOLD + 3, clamp(j * step, 3, TALL - 3)]);
  g.beginPath(); pts.forEach((p, i) => g[i ? "lineTo" : "moveTo"](...p)); g.closePath();
}

/** Paints strip n of a page on a canvas. scale: pixels for one unit; top: how many pixels down the page the canvas begins. rowed: { k, metres } up to where the line of the journey is drawn, or null for all of it. */
export function paint(canvas, page, n, scale, top, o) { const y0 = n * STRIP, g = canvas.getContext("2d"); g.setTransform(scale, 0, 0, scale, 0, -top); between(g, page, y0, Math.min(TALL, y0 + STRIP), o); }
/** Paints a piece of a page on a canvas of its own, as if it had been cut out: around the place { page, x, y } on which a picture stands. */
export function cutting(canvas, { page, x, y, tall = 104 }, o) {
  const w = 176, tip = y - Math.min(tall, 112) - 12, left = clamp(x - w / 2, 7, WIDE - 7 - w), scale = canvas.width / w, g = canvas.getContext("2d");
  g.setTransform(scale, 0, 0, scale, -left * scale, -tip * scale); between(g, page, tip, tip + canvas.height / scale, o);
}
function between(g, page, y0, y1, { h, rowed, stars, over }) {
  paintOn(g);
  const hidden = y => mist(h, page, y), gone = y => h && page >= h.page && (page > h.page || (y - h.y) * h.dir > REACH), seen = PIECES[page].filter(p => p.y0 < y1 + 20 && p.y1 > y0 - 20 && !(gone(p.y0) && gone(p.y1)));
  if (!seen.length || (gone(y0) && gone(y1))) return;
  g.save(); outline(g, page, y0 - 30, y1 + 30); g.clip();
  // the ground, all of it in one go
  const fog = h ? LANDS[h.k].fog : null;
  field(y0, Math.min(y1, SEABED), WIDE, (x, y) => { const p = pieceAt(page, y); if (hidden(y) >= 1) return { c: fog, z: noise(x * .02, y * .03) }; if (p.floor) return LANDS[4].ground(x, y, page ? 8000 : 7000, p); return p.m1 !== undefined ? LANDS[p.k].ground(x, y, metresAt(p, y), p) : artOf(p).ground(x, y, shareOf(p, y)); });
  for (const p of seen) if (!p.floor && hidden(p.down ? p.y0 + 1 : p.y1 - 1) < 1) {
    if (p.m1 !== undefined) LANDS[p.k].way(p, y0 - 20, y1 + 20); else artOf(p).water(p, y0 - 20, y1 + 20);
  }
  if (y1 > SEABED) { g.save(); g.beginPath(); g.rect(-FOLD, SEABED, WIDE + 3 * FOLD, TALL); g.clip(); if (page) g.translate(-(WIDE + FOLD), 0); field(SEABED, TALL, SPREAD, (x, y) => FLOOR.ground(x, y, SEABED), STEP, 5); const all = !h || h.k > 4 || h.metres > 7500; if (all) at(0, SEABED, 1, () => FLOOR.draw()); g.restore(); }
  if (y1 > SEABED - 20 && y0 < SEABED + 20 && hidden(SEABED) < 1) at(page ? -(WIDE + FOLD) : 0, SEABED, 1, () => FLOOR.rim());
  dots(page, y0, y1, rowed);
  // everything that stands, from the back to the front: what is strewn about, the landmarks and the big pictures together
  const list = [];
  for (const p of seen) {
    if (p.m1 === undefined) { const t = p.down ? p.y0 : p.y1; if (hidden(t) < 1 && (p.head || !(h && h.k === p.k))) list.push({ y: p.y0 + 1, draw: () => at(0, p.y0, 1, () => artOf(p).draw(p, over)) }); }
    else if (!p.floor) for (const o of thingsOf(p)) if (o.y + o.down > y0 && o.y - o.up < y1 && hidden(o.y) < .9) list.push(o);
  }
  const passed = (k, m) => !h || k < h.k || (k === h.k && m <= h.metres + .5);
  for (let k = 0; k < WORLDS.length; k++) {
    if (h && k > h.k) break;
    for (const q of pictures[k]) if (q.page === page && q.y + 20 > y0 && q.y - q.tall - 30 < y1 && passed(k, q.at)) list.push({ y: q.y - 6, draw: () => at(q.x, q.y, .98, q.draw) });
    for (const q of marks[k]) if (q.page === page && q.y + 24 > y0 && q.y - 70 < y1 && passed(k, q.i * MARK_EVERY)) list.push({ y: q.y + 6, draw: () => { const whole = stars[`${k}:${q.i}`] > 2; if (whole) glow(q.x, q.y - 22, 62, "#ffdf80", .6); at(q.x, q.y + 6, 1.12, () => MARKS[k](q.i, true)); if (whole) for (const [a, b, r] of [[-19, -30, 4], [17, -40, 5.4], [21, -14, 3.4], [-15, -9, 3]]) star(q.x + a, q.y + b, r, "#ffe9a0", .5); } });
  }
  for (const o of list.sort((a, b) => a.y - b.y)) o.draw();
  if (h && page === h.page) veil(h, y0, y1, fog);
  g.restore(); if (h && page === h.page) fade(h.y + h.dir * REACH * .55, h.y + h.dir * REACH, WIDE + FOLD);
}
/** The way the journey went: a line of small lights. */
function dots(page, y0, y1, rowed) {
  for (let k = 0; k < WORLDS.length; k++) { if (rowed && k > rowed.k) break; const end = !rowed || k < rowed.k ? WORLDS[k].metres : rowed.metres; for (let m = 90; m < end - 40; m += k === 4 && m > TURN[0] && m < TURN[1] ? 22 : 1000 / 7.3) { const p = place(k, m); if (p.page !== page || p.y < y0 - 5 || p.y > y1 + 5) continue; pen([[p.x, p.y - 2.8], [p.x + 2.4, p.y], [p.x, p.y + 2.8], [p.x - 2.4, p.y]], "#fff3d6", .95); } }
}
/** Mist over what comes next, with the next landmarks as shapes in it. */
function veil(h, y0, y1, fog) {
  field(y0, y1, WIDE + FOLD, (x, y) => { const a = mist(h, h.page, y + (noise(x * .025, y * .02) - .5) * 40); return a > .01 ? { c: lighter(fog, .16 * (noise(x * .02, y * .03) - .3)), z: noise(x * .02, y * .03) * 1.4, a: a > .985 ? 1 : a } : null; }, 40, 23);
  for (const q of marks[h.k].filter(q => q.i * MARK_EVERY > h.metres + .5).slice(0, 2)) { if (q.page !== h.page) continue; const t = ((q.y - h.y) * h.dir) / KM[h.k]; const c = mix(fog, lighter(fog, .55), clamp(1.25 - t * .42)); veiled(c, () => at(q.x, q.y + 6, 1.12, () => MARKS[h.k](q.i, false))); }
}
