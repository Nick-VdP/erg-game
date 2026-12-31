// The tale, chapter by chapter, in the order of the worlds. What is told, where, and how long it takes.
import river from "./river.js"; import stair from "./stair.js"; import wood from "./wood.js"; import city from "./city.js"; import deep from "./deep.js"; import white from "./white.js"; import storm from "./storm.js"; import empty from "./empty.js";
import ENDS from "./again.js";
export const CHAPTERS = [river, stair, wood, city, deep, white, storm, empty];
const STOP = 14870;                  // where the last world asks you to stop rowing
export const NUMBER = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
/** The passages of world k, and the text of one without the marks that are only for the screen. */
export const plain = p => p.text.replaceAll("|", "");
/** The last passage told on the way to a place, and the first one that is still to come. */
export function around(k, metres) { const all = CHAPTERS[k].passages, i = all.findLastIndex(p => p.at <= metres - 20); return { last: all[i] ?? null, next: all[i + 1] ?? CHAPTERS[k + 1]?.passages[0] ?? null, to: (all[i + 1]?.at ?? 15000) - metres }; }
/** The sentences of a text, each with the quotation it belongs to. */
export const sentences = text => text.match(/[^.!?]+[.!?]+[”"]?(?:\s|$)|[^.!?]+$/g).map(s => s.trim());
/** The end of a passage: what is told once more at the beginning of the next row, and stands on the page in the menu. */
export function again(p, long = 150) { if (ENDS[p.id]) return ENDS[p.id]; const all = sentences(plain(p)); let out = all.pop(); while (all.length && all.at(-1).length + out.length < long) out = `${all.pop()} ${out}`; return /moon|“/.test(out) ? out : out.replace(/(^|[.?!] )She /, "$1The moon "); }      // whoever begins to listen here has to know who she is
/** What is told on Home River when somebody rows there after the story, on the first evening (0), the second and so on. There are only so many: after them nothing is told there any more, and there is only the river. */
export const evening = n => empty.after[n] ?? null;
/** How many evenings have been told: the rows that began there and were long enough to hear one to its end. */
export const evenings = rows => rows.filter(r => r.home && !r.from?.[0] && r.seconds >= 40).length;
/** What was told there last, after n evenings. */
export const lately = n => empty.after[Math.min(n, empty.after.length) - 1] ?? null;
/** The page for those evenings: the end of what was told the last time. -1: still on the way home. */
export const atHome = n => (n > 0 ? again(lately(n)) : `The moon is back in the sky, and there is water in the river. ${n < 0 ? "It is not far to your jetty." : "You can row here for as long as you like."}`);
/** The last page has no story on it, only the player's own numbers. rows: all that were rowed. Null as long as nobody has stopped there. */
export function lastPage(rows) {
  const own = rows.filter(r => !r.visit && r.from && r.to), here = r => r.to[0] === 7 && r.to[1] >= STOP && !(r.from[0] === 7 && r.from[1] >= STOP), i = own.findLastIndex(here); if (i < 0) return null;
  const mine = own.slice(own.slice(0, i).findLastIndex(here) + 1, i + 1), sum = k => mine.reduce((a, r) => a + (r[k] || 0), 0), count = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ",");
  return `On ${new Date(own[i].at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} you stopped rowing here, after ${count(sum("metres"))} metres and ${count(sum("strokes"))} strokes.`;
}
/** The same as a passage of its own, for the storyteller. */
export const recall = p => ({ id: `${p.id}-again`, text: again(p) });
/** Everything that may be told in world k, in the order of the way: the passages, and what is told once more. */
export const toldIn = k => (CHAPTERS[k] ? [...CHAPTERS[k].passages.flatMap(p => (p.cue ? [p] : [p, recall(p)])), ...(CHAPTERS[k].home ?? []), ...(CHAPTERS[k].after ?? [])] : []);
/** Seconds that somebody needs to tell this well: slow, with a breath after every sentence. */
export const lasts = text => text.replaceAll("|", "").length * .077 + sentences(text).length * .5;
