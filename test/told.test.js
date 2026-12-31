// What moves in a world follows the storyteller's very words (actors/told.js). A word that is changed in the tale, or that no longer
// stands in one piece, would never be heard, and what hangs on it would never happen: nobody would see why.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { CHAPTERS } from "../src/game/tale/index.js";
import { pieces } from "../src/game/voice.js";
import { telling } from "../src/game/actors/told.js";

const DIR = new URL("../src/game/actors/", import.meta.url), sources = Object.fromEntries(readdirSync(DIR).map(f => [f, readFileSync(new URL(f, DIR), "utf8")])), passages = Object.fromEntries(CHAPTERS.flatMap(c => [...c.passages, ...(c.home ?? []), ...(c.after ?? [])]).map(p => [p.id, p]));
/** All of the words that something waits for: [file, passage, words]. */
const waits = Object.entries(sources).flatMap(([f, s]) => [...s.matchAll(/since\("([\w-]+)", "([^"]+)"\)/g)].map(m => [f, m[1], m[2]]));
waits.push(...[...sources["storm.js"].match(/const NEAR = \[(.*?)\];/)[1].matchAll(/\["([^"]+)"/g)].map(m => ["storm.js", "storm-08", m[1]]), ...[...sources["river.js"].matchAll(/\bat\("([^"]+)"\)/g)].map(m => ["river.js", sources["river.js"].match(/TOLD = "([\w-]+)"/)[1], m[1]]));

test("the words that something in a world waits for are said, once, and in one piece", () => {
  assert.ok(waits.length >= 11, `${waits.length}`); for (const [f, id, words] of waits) assert.equal(pieces(passages[id]?.text ?? "").filter(t => t.includes(words)).length, 1, `${f}: "${words}" in ${id}`);
});
test("every passage that something in a world waits for is in the tale", () => { for (const [f, s] of Object.entries(sources)) for (const m of s.matchAll(/(?:told\(|passage\.id === |startsWith\()"([\w-]+)"/g)) assert.ok(passages[m[1]], `${f}: ${m[1]}`); });
test("how long ago words were said: below zero while they are still to come, and never when something else is told", () => {
  const all = pieces(passages["river-02"].text).map((text, i) => ({ text, from: i * 3 })), stage = { voice: { now: { passage: passages["river-02"], t: 9.5, all } } }, { told, since } = telling(stage);
  assert.ok(told("river-02") && !told("river-01")); assert.equal(since("river-01", "ferry"), -99); assert.ok(since("river-02", "It was the moon") < 0 && since("river-02", "the rope broke") > 8); stage.voice.now = null; assert.equal(since("river-02", "It was the moon"), -99); assert.ok(!telling({}).told("river-02"));
});
