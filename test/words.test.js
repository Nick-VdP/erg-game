// Every word that can be seen outside the tale: everyday words, one name for one thing, never loud, and nothing left of the
// narrator this game had before. What the storyteller tells has its own tests: tale.test.js and telling.test.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ASKS } from "../src/game/lessons.js";
import { FINDS } from "../src/game/finds.js";
import { MOMENTS, WAYS, FOUND } from "../src/game/map/moments.js";
import { MEDALS } from "../src/game/medals.js";
import { NIGHTS } from "../src/game/nights.js";
import { PLANS, Plan } from "../src/game/plans.js";
import { POWERS } from "../src/game/play.js";
import { KINDS } from "../src/game/looks.js";
import { RECORDS } from "../src/game/records.js";
import { wishesFor } from "../src/game/wishes.js";
import { CHAPTERS, atHome, evening, evenings, lastPage } from "../src/game/tale/index.js";
import { WORLDS } from "../src/game/worlds/index.js";
import HOME from "../src/game/worlds/home.js";

const count = s => s.trim().split(/\s+/).length, src = new URL("../src/game/", import.meta.url), read = f => readFileSync(new URL(f, src), "utf8");
const files = (dir = "") => readdirSync(new URL(dir || ".", src), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(`${dir}${e.name}/`) : e.name.endsWith(".js") ? [dir + e.name] : []));
/** What stands in a file in quotes and has at least two words: near enough to what somebody may see. */
const quoted = f => [...read(f).replace(/^\s*(\/\/|\*|\/\*).*$/gm, "").replace(/\s\/\/ .*$/gm, "").matchAll(/"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\\n]|\\.)*)`/g)].map(m => m[1] ?? m[2]).filter(s => /[a-z]{2,} [a-z]{2,}/.test(s) && !/^(note |M|#|\.|uniform|precision|in |out |vec|from|\/)/.test(s) && !/[{};]/.test(s));
const goals = Array.from({ length: 40 }, (_, i) => wishesFor(Array.from({ length: i }, () => ({ metres: 3000 + 100 * i, seconds: 900, strokes: 300, clean: 70, best: 20, crystals: 300, big: 2, won: 2, slow: 40 })), { mark: "Low Light", name: n => WORLDS[0].markName(n), more: 5, markLeft: 400, challenges: 3 })).flat().map(w => w.text);
const TEXTS = [...Object.values(FINDS).flat().flatMap(f => [f[2], f[3]]), ...[...MOMENTS.flat(), ...WAYS, FOUND].flatMap(q => [q.name, q.say]), ...MEDALS.flatMap(m => [m.name ?? "", m.how]), ...NIGHTS.map(n => n.says), ...PLANS.flatMap(p => [p.name, p.says]), ...POWERS.map(p => p.says), ...KINDS.flatMap(k => [k.name, ...k.items.flatMap(x => [x.name, x.about ?? "", x.need ?? ""])]), ...RECORDS.map(r => r.name), ...Object.values(ASKS).flatMap(a => [a.text, a.how]), ...goals, ...WORLDS.flatMap(w => [w.name, ...Array.from({ length: 15 }, (_, i) => w.markName(i + 1))])].filter(Boolean);

test("one name for one thing: the old names for tasks, goals and strokes are gone everywhere", () => {
  const OLD = /\bglid(e|es|ing)\b|equal pulls?|even strokes|strong pulls|big pulls|\bchallenges?\b|\bwish(es|ed)?\b|Swell|Encore|Updraft|\bnarrator\b|comes down the rope|triple score/i;
  for (const t of TEXTS) assert.ok(!OLD.test(t), t);
  for (const f of files()) if (!/^(tale|sound|worlds|actors)\//.test(f)) for (const t of quoted(f)) assert.ok(!OLD.test(t), `${f}: ${t}`);
});
test("a task is a sign and at most four plain words, the same for the same thing, and never loud", () => {
  assert.deepEqual(Object.values(ASKS).map(a => a.text), ["Pull hard", "Slowly forward", "Same rhythm", "Same strength", "Stop and rest", "3 clean strokes"]); const own = [];
  for (const w of WORLDS) for (const c of w.challenges(0, w.length)) { if (c.text) own.push(c.text); for (const t of [c.text, c.how]) if (t) assert.ok(count(t) <= 4 && !/[!×]/.test(t), t); if (c.how) assert.ok(/^[a-z]/.test(c.how), `${c.how}: small, below the words`); }
  assert.deepEqual(own, ["Pull once, then rest", "Stop rowing"], "only these two are none of the five"); for (const a of Object.values(ASKS)) assert.ok(count(a.how || "x") <= 7 && !/[!.]/.test(a.how), a.how);
});
test("whoever rests is told where to look, except where resting is all there is to it", () => {
  for (const w of WORLDS) for (const c of w.challenges(0, w.length)) if (c.type === "rest" && !["found", "stars", "gap"].includes(c.kind)) assert.ok(c.how, `${w.id} ${c.kind}`);
});
test("everything says what it is, in everyday words", () => {
  const HARD = /\b(moult|hymn|stub|wick|rowlock|pennant|chevron|harlequin|marigold|adrift|swallowtail|spoonbill|notwithstanding|cocoons?|vane|widow)\b/i;
  for (const t of TEXTS) { assert.ok(!/!|\.\.\.|…/.test(t), t); if (t !== "An empty cocoon") assert.ok(!HARD.test(t), t); }
  for (const [name, about] of Object.values(FINDS).flat().map(f => [f[2], f[3]])) assert.ok(/^(An?|The|Some) /.test(name) && /[.]$/.test(about) && count(about) <= 14, `${name}: ${about}`);
  for (const k of KINDS) for (const x of k.items) if (x.about) assert.ok(/[.]$/.test(x.about) && count(x.about) <= 10, x.about);
  for (const p of PLANS) assert.ok(count(p.says) <= 8, p.says); for (const n of NIGHTS) assert.ok(/[.]$/.test(n.says) && count(n.says) <= 9, n.says);
});
test("the map says what was told there: a sentence or two, and by a passage that is really told near that place", () => {
  MOMENTS.forEach((all, k) => { for (const q of all) { assert.ok(/[.]$/.test(q.say) && count(q.say) <= 16, q.say); if (!q.tale) continue; const p = CHAPTERS[k].passages.find(p => p.id === q.tale); assert.ok(p, q.tale); assert.ok(p.at < q.at + 450 && p.at > q.at - 2300, `${q.name}: told at ${p.at}, painted at ${q.at}`); } });
  assert.ok(CHAPTERS[4].passages.some(p => p.id === FOUND.tale));
});
test("a landmark has a name of one to three words, none twice in a world", () => { for (const w of [...WORLDS, HOME]) { const all = Array.from({ length: 15 }, (_, i) => w.markName(i + 1)).filter(Boolean); assert.equal(new Set(all).size, all.length, w.id); for (const n of all) assert.ok(count(n) <= 3, n); } });
test("a plan speaks in the same words as the tasks", () => { const p = new Plan({ kind: "waves", size: 0 }), said = []; for (const e of ["soon", "goal"]) p.addEventListener(e, x => said.push(x.detail.call)); for (let i = 0; i < 1200; i++) p.tick(1, { metres: i * 3, rowing: true, busy: false, clear: true }); assert.ok(said.length >= 4); for (const s of said) assert.ok(count(s) <= 5 && !/!/.test(s), s); });
test("no old line is left in the worlds and among the actors, and nobody but the storyteller speaks", () => {
  for (const f of files().filter(f => /^(worlds|actors)\//.test(f))) { const s = read(f); assert.ok(!/voice\??\.say|voice\.away|\bsay: "|foundSay|\bbefore: \[/.test(s), f); }
  assert.ok(!/static before|LEAD/.test(read("story.js"))); assert.ok(!/OLD_MEN|speechSynthesis/.test(read("voice.js")));
});
test("the evenings after the story follow each other, and the page says how the last one ended", () => {
  const n = CHAPTERS[7].after.length; assert.ok(n >= 4); assert.equal(new Set(Array.from({ length: n }, (_, i) => evening(i).id)).size, n); assert.equal(evening(n), null, "after the last one there is only the river"); assert.equal(atHome(n + 20), atHome(n)); assert.ok(atHome(0).length > 40); for (let i = 1; i <= n; i++) assert.ok(evening(i - 1).text.includes(atHome(i).slice(-20)));
});
test("an evening counts once it was long enough for what is told on it", () => assert.equal(evenings([{ home: 1, seconds: 12 }, { home: 1, seconds: 300 }, { seconds: 900 }, { home: 1, seconds: 900, from: [7, 14000] }, { home: 1, seconds: 45, from: [0, 640] }]), 2));
test("the last page has nobody's words, only the player's numbers, and only once there are some", () => {
  const at = new Date(2026, 7, 3, 20).getTime(), r = (from, to, metres, more) => ({ at, from, to, metres, strokes: metres / 10, ...more }), way = [r([0, 0], [4, 0], 60000), r([1, 0], [1, 900], 900, { visit: 1 }), r([4, 0], [7, 14000], 59000)];
  assert.equal(lastPage([]), null); assert.equal(lastPage(way), null); const over = [...way, r([7, 14000], [7, 15000], 1200)], said = "On 3 August 2026 you stopped rowing here, after 120,200 metres and 12,020 strokes."; assert.equal(lastPage(over), said);
  assert.equal(lastPage([...over, r([7, 15000], [7, 15000], 800, { home: 1, visit: 1 })]), said, "rows at home change nothing"); assert.equal(lastPage([...over, r([0, 0], [7, 14900], 119000)]), "On 3 August 2026 you stopped rowing here, after 119,000 metres and 11,900 strokes.", "the second time, only what belongs to it");
});
