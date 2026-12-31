// The tale: long enough to tell something, short enough to listen to while rowing, never while the world asks for something, and nobody says who tells it too early.
import { test } from "node:test";
import assert from "node:assert/strict";
import ENDS from "../src/game/tale/again.js";
import { CHAPTERS, again, lasts, plain, sentences } from "../src/game/tale/index.js";
import { LINES } from "../src/game/voice-lines.js";
import { pieces } from "../src/game/voice.js";
import { WORLDS } from "../src/game/worlds/index.js";

const SPEED = 2.8, all = CHAPTERS.flatMap((c, k) => c.passages.map(p => ({ ...p, k }))), told = t => plain({ text: t }).replace(/“[^”]*”/g, "");
test("every passage takes at most 41 seconds, and is read in pieces of two lines", () => { for (const p of all) { assert.ok(lasts(p.text) <= 41.5, `${p.id} ${lasts(p.text)}`); for (const t of pieces(p.text)) assert.ok(t.length <= 66, `${p.id}: ${t}`); } });
test("the storyteller never says I before the last boat", () => { for (const p of all) if (p.k < 5 || (p.k === 5 && p.at < 10002)) for (const t of [p.text, again(p)]) assert.ok(!/\b(I|me|my|mine|myself)\b/.test(told(t)), p.id); });
test("nothing is told while the world asks for something, and never two passages at once", () => {
  CHAPTERS.forEach((c, k) => { let end = -1; for (const p of c.passages) { if (p.cue || p.id === "wood-01") continue; assert.ok(p.at > end, `${p.id} begins too early`); end = p.at + lasts(p.text) * SPEED; for (const q of WORLDS[k].challenges(p.at * 2 - 90, end * 2)) assert.ok(q.s / 2 + (q.type === "rest" ? 12 : 8 * q.n) < p.at || q.s / 2 > end, `${p.id} and ${q.type} at ${q.s / 2}`); } });
});
test("the task that ends a world does not wait: whoever rows 500 metres in two minutes has heard the last passage by then", () => {
  const V = 500 / 120, LATE = 1.75, NEXT = 1.2;      // seconds until the pull is over and he has taken a breath, and those between two passages
  CHAPTERS.forEach((c, k) => { const w = WORLDS[k], task = w.challenges((w.metres - 165) * 2, w.metres * 2 + 1)[0].s / 2; let end = 0, last; for (const p of c.passages) if (!p.cue && p.at < task) { end = Math.max(p.at, end + NEXT * V) + V * (LATE + (LINES[p.id]?.seconds ?? lasts(p.text))); last = p; } assert.ok(end < task, `${last.id} is over at ${end.toFixed(0)} m, and the task begins at ${task} m`); });
});
test("no sentence is longer than somebody can hold in their head", () => { for (const p of all) for (const s of sentences(plain(p))) assert.ok(s.split(/\s+/).length <= 36, s); });
test("what is told once more at the beginning of a row can be understood by itself, and is short", () => {
  for (const c of CHAPTERS) for (const p of [...c.passages, ...(c.after ?? [])]) { if (p.cue) continue; const t = again(p), one = sentences(t)[0]; assert.ok(lasts(t) >= 5 && lasts(t) <= 21.5, `${p.id}: ${lasts(t)}`); assert.ok(!/^(She|He|They|That|These|This one|And)\b/.test(one), `${p.id} begins with nobody: ${one}`); if (/\b(she|her)\b/i.test(t) && !/moon|[Ww]hale|woman/.test(t)) assert.fail(`${p.id}: who is she? ${t}`); }
});
test("nothing is told once more that has no text of its own in the tale any more", () => { const ids = new Set(CHAPTERS.flatMap(c => [...c.passages, ...(c.home ?? []), ...(c.after ?? [])]).map(p => p.id)); for (const id in ENDS) assert.ok(ids.has(id), id); });
test("no word that is heard as another one: the ear has nothing else", () => {
  const TWO = /\b(wound|bow|bows|bowing|bowed|weir|strands?|loaf|tear|tears|torn, and|lead|minute steps|sow|wind up)\b/i; for (const c of CHAPTERS) for (const p of [...c.passages, ...(c.home ?? []), ...(c.after ?? [])]) for (const t of [p.text, again(p)]) assert.ok(!TWO.test(t), `${p.id}: ${t.match(TWO)?.[0]}`);
  const first = plain(CHAPTERS[0].passages[0]); assert.ok(first.indexOf("boat") < first.indexOf("ferry") && /ferry boat/.test(first), "the first time it is a ferry boat, not a fairy");
});
