// What is seen while rowing: every name can be written in the sky, has its place there, and every sentence fits on its strip.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LETTERS, lines, fit } from "../src/game/sky.js";
import { tags } from "../src/game/hud.js";
import { standing, said } from "../src/game/sky-places.js";
import { two } from "../src/game/words.js";
import { pieces } from "../src/game/voice.js";
import { CHAPTERS, plain } from "../src/game/tale/index.js";
import { ASKS } from "../src/game/lessons.js";
import { WORLDS } from "../src/game/worlds/index.js";

const marks = w => Array.from({ length: Math.round(w.metres / 1000) }, (_, i) => w.markName(i + 1)).filter(Boolean);
test("every name can be folded out of paper, in two lines at most, and none is too long to be read while it stands there", () => {
  for (const w of WORLDS) for (const name of [w.name, ...marks(w)]) { const all = lines(name.toUpperCase()); assert.ok(all.length <= 2 && all.every(l => l.length <= 13), name); for (const c of name.toUpperCase()) assert.ok(c === " " || LETTERS[c], `${name}: ${c}`); }
});
test("every name has a place in the picture, and a paper that can be seen there", () => {
  for (const w of WORLDS) for (let i = 0; i <= 15; i++) { const p = standing(w.id, i); assert.ok(p.x > .2 && p.x < .8 && p.y > .1 && p.y < .4 && p.far >= 10 && p.far <= 60 && p.from >= 40 && p.from <= 110 && ["pale", "lit", "red"].includes(p.tone), `${w.id} ${i}`); }
});
test("no name lies on a tag, on the plan or on her where she flies, at any size of the display, and its letters stay large enough", () => {
  const views = [[844, 390], [915, 412], [2000, 1052], [1280, 800], [2560, 1080], [412, 915], [390, 844]], over = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  for (const w of WORLDS) for (const [i, name] of [w.name, ...marks(w)].entries()) for (const [W, H] of views) for (const size of [1, 1.15, 1.3]) for (const plan of [false, true]) for (const before of i ? [false] : [false, true]) for (const edge of [{}, { left: 32 }, { right: 32 }]) {
    const taken = tags(W, H, size, { plan, before, edge }), { hers } = standing(w.id, i); if (w.travel === "air") assert.ok(hers); if (hers && W > H) taken.push(hers);
    const { all, size: high, box } = fit(name.toUpperCase(), i ? "" : "CHAPTER SEVEN", standing(w.id, i), W / H, taken), at = `${name} ${W}x${H} ${size}${plan ? " plan" : ""}${before ? " before" : ""} ${JSON.stringify(edge)}`;
    assert.ok(box && !taken.some(t => over(t, box)) && box.x0 >= 0 && box.x1 <= 1 && box.y0 > .02 && box.y1 < (i ? .5 : .6), at); assert.ok(all.length <= 2 && high * H >= 16, `${at}: ${high * H}`);
  }
});
test("a name has five seconds for itself before anything is asked for", () => {
  for (const w of WORLDS) for (let i = 1; i * 1000 < w.metres; i++) { const from = said(w, i), at = i * 1000 - from; assert.ok(from >= 40 && from <= 120, `${w.id} ${i}: ${from}`); assert.deepEqual(w.challenges(at * 2, (at + 18) * 2), [], `${w.id} ${i}`); }
});
test("a piece of the story is one line or two, both short enough for the strip, and no word is left alone", () => {
  for (const c of CHAPTERS) for (const p of [...c.passages, ...(c.home ?? []), ...(c.after ?? [])]) for (const t of pieces(p.text)) { const all = two(t); assert.equal(all.join(" "), t); assert.ok(all.length <= 2 && all.every(l => l.length <= 44), `${p.id}: ${all.join(" / ")}`); }
});
test("what is asked for is a sign and a few plain words", () => { for (const { text, how } of Object.values(ASKS)) assert.ok(text.split(" ").length <= 3 && how.split(" ").length <= 7 && !/[!.]/.test(text + how), text); });
