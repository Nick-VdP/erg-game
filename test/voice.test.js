// The storyteller: a passage is played from its file while the music makes room, and every piece of it is shown when it is said.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { Voice, pieces } from "../src/game/voice.js";
import { LINES } from "../src/game/voice-lines.js";
import { CHAPTERS, toldIn } from "../src/game/tale/index.js";

const A = { id: "a", text: "You were alone on the river that evening, as always. Then something pulled at the rope behind you." }, B = { id: "b", text: "It was the moon." }, SAID = { a: { file: "a.ogg", seconds: 6, parts: [0, 3] }, b: { file: "b.ogg", seconds: 2, parts: [0] } }, soon = () => new Promise(r => setTimeout(r, 5));
/** A sound that writes down what it is asked to play. */
function mouth(more = {}) { const m = { speech: true, speaks: true, ducks: [], said: [], from: [], stopped: 0, ctx: { decodeAudioData: async b => ({ name: b }) }, duck: on => m.ducks.push(on), speak(b, after, done, from) { m.said.push(b.name); m.from.push(from); return () => { m.stopped++; }; }, ...more }; return m; }
const told = (sound = mouth(), get = async url => url.split("/").at(-1), lines = SAID) => { const asked = [], v = new Voice(sound, { lines, get: url => { asked.push(url.split("/").at(-1)); return get(url); } }), shown = []; v.show = t => shown.push(t); return { v, shown, sound, asked }; }, run = (v, from, to) => { for (let t = from; t < to; t += .1) v.tick(t); };

test("a passage is played while the music makes room, and each piece is shown when it is said", async () => {
  const { v, shown, sound } = told(); assert.equal(pieces(A.text).length, 2); v.ahead([A, B]); await soon(); v.tell(A); v.tell(B); assert.ok(v.telling); run(v, 0, 3); assert.deepEqual(sound.said, ["a.ogg"]); assert.deepEqual(sound.ducks, [true]); assert.deepEqual(shown, [pieces(A.text)[0]]); run(v, 3, 4); assert.deepEqual(shown, pieces(A.text));
  run(v, 4, 7); assert.equal(shown.at(-1), null); assert.deepEqual(sound.ducks, [true], "the next one follows: the music stays back"); run(v, 7, 12); assert.deepEqual(sound.said, ["a.ogg", "b.ogg"]); assert.equal(v.telling, false); assert.deepEqual(sound.ducks, [true, false]);
});
test("without a file, a connection or sound a passage is only shown, and nothing makes room for it", async () => {
  const none = told(); none.v.tell({ id: "c", text: "Nobody has said this yet." }); run(none.v, 0, 1); assert.deepEqual(none.shown, ["Nobody has said this yet."]); assert.equal(none.sound.said.length + none.sound.ducks.length, 0);
  const off = told(mouth(), () => Promise.reject(new Error("no"))); off.v.tell(B); await soon(); run(off.v, 0, 3); assert.deepEqual(off.shown.filter(Boolean), [B.text]); assert.equal(off.sound.said.length, 0);
  const slow = told(mouth(), () => new Promise(() => {})); slow.v.tell(B); run(slow.v, 0, 1); assert.deepEqual(slow.shown, [], "a moment's patience"); run(slow.v, 1, 2.5); assert.deepEqual(slow.shown, [B.text]);
  const still = told(mouth({ speaks: false, speech: false })); still.v.ahead([B]); still.v.stock([B]); still.v.tell(B); run(still.v, 0, 1); assert.deepEqual(still.shown, [B.text]); assert.equal(still.asked.length, 0, "and nothing is fetched for nobody");
});
test("switched off in the middle the sound stops at once, and the words go on", async () => { const { v, shown, sound } = told(); v.ahead([A]); await soon(); v.tell(A); run(v, 0, 1); sound.speaks = false; run(v, 1, 5); assert.equal(sound.stopped, 1); assert.equal(sound.ducks.at(-1), false); assert.deepEqual(shown, pieces(A.text)); });
test("a file that comes late, or a sound that is switched on again, is heard from the next piece on", async () => {
  let come; const { v, shown, sound } = told(mouth(), () => new Promise(r => { come = r; })); v.tell(A); run(v, 0, 2); v.ahead([]); assert.deepEqual(shown, [pieces(A.text)[0]]); assert.equal(sound.said.length, 0); come("a.ogg"); await soon(); run(v, 2, 6); assert.deepEqual(sound.said, ["a.ogg"]); assert.deepEqual(sound.from, [3]); assert.deepEqual(shown, pieces(A.text)); assert.deepEqual(sound.ducks, [true]);
});
test("he goes by the clock of the sound: it stands still while the phone sleeps, and what is heard later is shown later", async () => {
  const { v, shown, sound } = told(mouth({ clock: 100, late: .2 })), play = (from, to) => { for (let t = from; t < to; t += .1) { sound.clock += .1; v.tick(t); } }; v.ahead([A]); await soon(); v.tell(A); v.tick(0); play(.1, 1); assert.equal(shown.length, 1); run(v, 1, 3); v.tick(300); assert.ok(v.telling); assert.equal(shown.length, 1, "asleep"); play(300, 302.2); assert.equal(shown.length, 1); play(302.2, 303); assert.equal(shown.length, 2);
  run(v, 303, 308); assert.equal(sound.stopped, 1, "a sound that never moves again is given up"); run(v, 308, 312); assert.equal(v.telling, false);
  v.ahead([A]); await soon(); v.tell(A); run(v, 320, 331.5); assert.equal(sound.said.length, 2, "and not begun anew with every piece"); assert.equal(v.telling, false);
});
test("after some passages the silence is longer", async () => { const { v, sound } = told(); v.ahead([A, B]); await soon(); v.tell({ ...B, rest: 4 }); v.tell(A); run(v, 0, 6); assert.deepEqual(sound.said, ["b.ogg"]); run(v, 6, 8); assert.deepEqual(sound.said, ["b.ogg", "a.ogg"]); });
test("breaks off at once, and what cannot wait goes first", async () => { const { v, shown, sound } = told(); v.ahead([A, B]); await soon(); v.tell(A); run(v, 0, 1); v.tell(B, true); assert.equal(sound.stopped, 1); run(v, 1, 1.6); assert.equal(shown.at(-1), B.text); v.tell(A); v.hush(); run(v, 2, 9); assert.equal(v.telling, false); assert.equal(shown.at(-1), null); assert.equal(sound.said.length, 2); });
test("never begins in the middle of a pull, and never tells the same thing twice at once", () => { const { v, shown } = told(mouth({ speaks: false })); let pulling = true; v.free = () => !pulling; v.tell(B); v.tell(B); run(v, 0, 5); assert.deepEqual(shown, []); pulling = false; run(v, 5, 6); assert.deepEqual(shown, [B.text]); assert.equal(v.queue.length, 0); });
test("only what comes next is kept unpacked, and nothing is fetched twice", async () => { const { v, asked } = told(); v.ahead([A]); v.ahead([A, B]); await soon(); assert.deepEqual(asked, ["a.ogg", "b.ogg"]); v.ahead([B]); assert.deepEqual([...v.clips.keys()], ["b"]); const more = told(); await more.v.stock([A, B]); await more.v.stock([A, B]); assert.deepEqual(more.asked, ["a.ogg", "b.ogg"]); });
test("what has been told does not stay unpacked, however much somebody listens to", async () => { const { v, sound } = told(); for (const p of [A, B, A]) { v.tell(p); await soon(); run(v, v.time, v.time + 12); assert.equal(v.telling, false); assert.equal(v.clips.size, 0); } assert.deepEqual(sound.said, ["a.ogg", "b.ogg", "a.ogg"]); });
test("when somebody new keeps the recordings, they are brought once more, the one that was on its way as well", async () => { const come = [], { v, asked } = told(mouth(), () => new Promise(r => come.push(r))); v.stock([A, B]); await soon(); v.had.clear(); v.stock([A, B]); come[0]("a"); await soon(); assert.deepEqual([...v.had], []); come[1]("a"); await soon(); come[2]("b"); await soon(); assert.deepEqual(asked, ["a.ogg", "a.ogg", "b.ogg"]); assert.deepEqual([...v.had], ["a.ogg", "b.ogg"]); });
test("what is told once more can be the end of a longer file", async () => { const { v, sound } = told(mouth(), undefined, { "a-again": { file: "a.ogg", from: 3, seconds: 3, parts: [0] } }); const p = { id: "a-again", text: "Then something pulled at the rope." }; v.ahead([p]); await soon(); v.tell(p); v.tick(0); assert.deepEqual(sound.from, [3]); });
test("every file that is named is there, and none that nobody needs; every recording says what is written now", () => {
  const dir = new URL("../voice/", import.meta.url), there = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(".ogg")).sort() : [], all = new Map(CHAPTERS.flatMap((_, k) => toldIn(k)).map(p => [p.id, p]));
  assert.deepEqual([...new Set(Object.values(LINES).map(l => l.file))].sort(), there);
  for (const [id, l] of Object.entries(LINES)) { const p = all.get(id); assert.ok(p, `${id} is recorded, but nobody tells it`); assert.equal(l.says, createHash("sha1").update(p.text).digest("hex").slice(0, 10), `${id} has changed since it was recorded`); assert.equal(l.parts.length, pieces(p.text).length, id); assert.ok(l.parts.every((t, i) => t >= 0 && t < l.seconds && (!i || t > l.parts[i - 1])), id); }
});
