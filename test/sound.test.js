import { test } from "node:test";
import assert from "node:assert/strict";
import { Sound } from "../src/game/sound.js";
import { Voice, best, lasts, suits } from "../src/game/voice.js";
import { KIT, hertz } from "../src/game/sound/make.js";
import { EFFECTS, EXTRA, NAMES, NEEDS, effect, oarsOf } from "../src/game/sound/effects.js";
import { LINES, SCALES, SCORES, THEME, allowed, lineNote, pitch, pool } from "../src/game/sound/scores.js";
import { MODES, Settings } from "../src/game/sound/settings.js";
import { Order, Songs } from "../src/game/sound/songs.js";
import { Pulse } from "../src/game/sound/pulse.js";
import { WORLDS } from "../src/game/worlds/index.js";

const store = (kept = {}) => ({ getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; }, kept });

// ---- settings
test("sound: three modes the menu can show, kept on the phone, and nonsense is ignored", () => {
  const phone = store(), s = new Sound({ store: phone });
  assert.deepEqual(s.modes.map(m => m.id), ["full", "own", "silent"]); assert.ok(s.modes.every(m => m.name && m.about));
  assert.equal(s.mode, "full"); s.mode = "own"; s.mode = "loudest"; assert.equal(s.mode, "own"); s.volume = .35; s.volume = "x"; assert.equal(s.volume, .35); s.volume = 7; assert.equal(s.volume, 1);
  const later = new Sound({ store: phone }); assert.equal(later.mode, "own"); assert.equal(later.volume, 1);
});
test("sound: the spoken voice has its own switch in each mode, and never speaks in silent", () => {
  const phone = store(), s = new Sound({ store: phone });
  assert.equal(s.speech, true); s.mode = "own"; assert.equal(s.speech, false); s.speech = true; s.mode = "silent"; assert.equal(s.speech, false); s.speech = true; assert.equal(s.speaks, false);
  s.mode = "full"; s.speech = false; const later = new Sound({ store: phone }); assert.equal(later.speech, false); later.mode = "own"; assert.equal(later.speech, true);
});
test("sound: broken or missing storage does no harm", () => {
  for (const bad of [store({ "erg-sound": "{" }), store({ "erg-sound": "null" }), store({ "erg-sound": '{"mode":7,"volume":"loud","speech":3}' }), { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } }, null]) { const s = new Settings(bad); s.keep(); assert.equal(s.mode, "full"); assert.equal(s.volume, .8); assert.deepEqual(s.speech, { full: true, own: false }); }
});
test("sound: before the first tap everything can be called, and nothing is made", () => {
  const s = new Sound({ store: store() }); s.world("city", .5); s.drive(.7); s.recovery(); s.graded({ clean: true, streak: 3 }); s.graded({ clean: false, streak: 0 }); for (const n of s.names) s.play(n); s.near("crowd", 1); s.hum(1); s.quiet(); s.rest(); s.duck(true); s.finale(); s.stop();
  s.crystal(3); s.ready(); s.big(2); s.boost(); s.power(); s.missed(); s.step(1, 4); s.arrive(); s.toggle(); for (let i = 0; i < 90; i++) s.tick(1 / 60, null, .5);
  assert.equal(s.ctx, null); assert.equal(s.songs.element, null);
});
test("sound: silent stays without an audio context even after a tap", () => { const s = new Sound({ store: store({ "erg-sound": '{"mode":"silent"}' }) }); s.start(); assert.equal(s.ctx, null); });
test("sound: energy and beat follow the strokes, also when no music can be heard", () => {
  const s = new Sound({ store: store({ "erg-sound": '{"mode":"own"}' }) }), play = { streak: 0, boost: 0, resting: 0 }; let high = 0;
  for (let i = 0; i < 1200; i++) { if (i % 160 === 0) { s.drive(.8); s.graded({ clean: true, streak: ++play.streak }); } s.tick(1 / 60, play, .1); high = Math.max(high, s.beat); assert.ok(s.beat >= 0 && s.beat <= 1 && s.energy >= 0 && s.energy <= 1); }
  assert.ok(high > .8); assert.ok(s.beat < .2); const busy = s.energy; assert.ok(busy > .3); for (let i = 0; i < 300; i++) s.tick(1 / 60, null, .1); assert.ok(s.energy < .05);
});
test("sound: the link to Spotify is a link, on a phone and elsewhere", () => { const l = new Sound({ store: store() }).spotify; assert.match(l.web, /^https:\/\/open\.spotify\.com/); assert.match(l.app, /^intent:.*com\.spotify\.music.*;end$/); assert.ok([l.web, l.app].includes(l.href)); });

// ---- scores
test("scores: every world has one, in notes that belong to its scale", () => {
  for (const w of WORLDS) assert.ok(SCORES[w.id], w.id);
  for (const [id, s] of Object.entries(SCORES)) {
    assert.ok(SCALES[s.scale], id); const ok = allowed(s);
    for (const way of [...s.ways, s.under]) for (const chord of way) for (const step of chord) { const n = pitch(s, step); assert.ok(ok.has(n % 12) && n >= 33 && n <= 80, `${id}: ${step} is ${n}`); }
    for (const n of pool(s, s.steps, s.low, s.high)) assert.ok(ok.has(n % 12)); assert.ok(pool(s, s.steps, s.low, s.high).length >= 2, id);
    for (const kit of [s.pad, s.bass, s.lead, s.run, s.bed, ...s.layers.map(l => l.on), ...Object.values(s.dress ?? {}).filter(Boolean), ...oarsOf(s.oars)]) assert.ok(KIT[kit], `${id}: no ${kit}`);
    for (const l of s.layers) for (const p of l.patterns) { assert.match(p, /^[0-9.]+$/); assert.ok([5, 6, 8, 12].includes(p.length), `${id}: ${p}`); }
    if (s.theme) assert.equal(s.under.length, 4);
  }
});
test("scores: no chord has two notes a semitone apart, low down where it would growl", () => {
  for (const [id, s] of Object.entries(SCORES)) for (const way of [...s.ways, s.under]) for (const chord of way) { const n = chord.map(x => pitch(s, x)).sort((a, b) => a - b); for (let i = 1; i < n.length; i++) assert.ok(n[i] - n[i - 1] > (n[i] < 52 ? 2 : 1), `${id}: ${n}`); }
});
test("scores: her theme has eight notes and no world plays all of it", () => {
  assert.equal(THEME.length, 8); assert.equal(THEME.at(-1), 0);
  for (const [id, s] of Object.entries(SCORES)) assert.ok(s.theme < THEME.length, `${id} gives it away`);
  for (const [id, s] of Object.entries(SCORES)) for (const step of THEME) assert.ok(allowed(s).has(pitch(s, step, s.herRoot) % 12), `${id}: her theme leaves the key`);
});
test("scores: the line never rubs against the chord, and moves in small steps", () => {
  for (const [id, s] of Object.entries(SCORES)) { const ladder = pool(s, s.steps, s.low, s.high); for (const chord of s.ways.flat()) { const notes = chord.map(x => pitch(s, x)); for (const line of LINES) for (let i = 0; i < 16; i++) for (const climb of [0, 1, 3]) { const n = lineNote(ladder, notes, line, i, climb); assert.ok(allowed(s).has(n % 12), `${id}: ${n}`); if (id !== "empty") for (const c of notes) assert.ok(![1, 11].includes(((n - c) % 12 + 12) % 12) || notes.some(x => (x - n) % 12 === 0), `${id}: ${n} over ${notes}`); } } }
  for (const line of LINES) for (let i = 1; i < line.length; i++) assert.ok(Math.abs(line[i] - line[i - 1]) <= 2);
});

// ---- effects
test("effects: every name the game asks for is there, other guesses find it, unknown names do nothing", () => {
  for (const n of ["drive", "recovery", "uneven", "crystal", "big", "ready", "pull", "boost", "challenge", "step", "done", "mark", "world", "rope", "moths", "waterfall", "crowd", "thunder", "crack", "whale"]) assert.ok(NAMES.includes(n), n);
  assert.equal(effect("landmark"), EFFECTS.mark); assert.equal(effect("trombone"), null); assert.equal(effect("__proto__"), null); assert.equal(effect("constructor"), null); assert.equal(effect(undefined), null);
  for (const list of [NEEDS, ...Object.values(EXTRA)]) for (const n of list) assert.ok(KIT[n], n);
});
test("effects: over the player's own music nothing has a pitch", () => {
  const pitched = new Set(["whale", "groan"]), asked = [], fake = { oars: "water", tone: (...a) => assert.fail(`a note: ${a}`), hit: n => { assert.ok(KIT[n]?.free, n); assert.ok(!pitched.has(n), n); asked.push(n); } };
  for (const oars of ["water", "ice", "air", "under"]) { fake.oars = oars; for (const [name, e] of Object.entries(EFFECTS)) { if (e.stays) { assert.ok(KIT[e.stays]?.free && e.own < e.level, name); continue; } (e.own || e.full)(fake, 1, 1); } }
  assert.ok(asked.length > 20);
});
test("effects: with the game's music every note asks for an instrument that exists", () => {
  const fake = { oars: "water", tone: (on, which, low, level) => { assert.ok(KIT[on] && !KIT[on].free, on); assert.ok(level > 0 && level < .4); }, hit: (n, level) => { assert.ok(KIT[n], n); assert.ok(level > 0 && level < 1); } };
  for (const e of Object.values(EFFECTS)) e.full?.(fake, 1, 2);
});

// ---- instruments
const RATE = 16000;
test("instruments: every sound is finite, no louder than it should be, and starts and ends at nothing", () => {
  const loops = new Set(["strings", "open", "dark", "reeds", "ice", "wide", "water", "brook", "canal", "below", "air", "gale", "falls", "crowd"]);
  for (const [name, kit] of Object.entries(KIT)) for (const d of kit.make(RATE, kit.at[Math.floor(kit.at.length / 2)])) {
    let top = 0; for (const v of d) { if (!Number.isFinite(v)) assert.fail(`${name} is broken`); top = Math.max(top, Math.abs(v)); } assert.ok(top > .2 && top < 1.6, `${name}: ${top}`);
    if (loops.has(name)) { let usual = 0; for (let i = 1; i < d.length; i++) usual = Math.max(usual, Math.abs(d[i] - d[i - 1])); assert.ok(Math.abs(d[0] - d.at(-1)) <= usual, `${name} clicks where it begins again`); } else assert.ok(Math.abs(d[0]) < .01 && Math.abs(d.at(-1)) < .002, `${name}: ${d[0]} to ${d.at(-1)}`);
  }
});
test("instruments: plucked and struck notes are in tune", () => {
  const strength = (d, hz) => { let a = 0, b = 0; const n = 12000, w = 2 * Math.PI * hz / 48000; for (let i = 0; i < n; i++) { const x = d[i + 1200] * (.5 - .5 * Math.cos(2 * Math.PI * i / n)); a += x * Math.cos(w * i); b += x * Math.sin(w * i); } return Math.hypot(a, b); };
  for (const name of ["harp", "lute", "marimba", "vibes", "bells", "flute", "her"]) for (const n of [KIT[name].at[1], KIT[name].at.at(-2)]) { const d = KIT[name].make(48000, n)[0]; let best = 0, where = 0; for (let c = -60; c <= 60; c += 4) { const v = strength(d, hertz(n) * 2 ** (c / 1200)); if (v > best) { best = v; where = c; } } assert.ok(Math.abs(where) <= 12, `${name} at ${n} is ${where} cents off`); }
});

// ---- the player's own songs
function phone() { const made = [], forgotten = []; const songs = new Songs(new Settings(store()), { make: () => { const on = {}; return { on, src: "", currentTime: 0, ended: false, addEventListener: (n, f) => { on[n] = f; }, removeAttribute() {}, play() { this.running = true; return Promise.resolve(); }, pause() { this.running = false; on.pause?.(); } }; }, address: f => { made.push(f.name); return `song:${f.name}`; }, forget: u => forgotten.push(u), random: () => .5 }); return { songs, made, forgotten }; }
const files = (...names) => names.map(name => ({ name, type: name.endsWith(".txt") ? "text/plain" : "audio/mpeg" }));
test("songs: play one after another and begin again, and other files are left out", () => {
  const { songs, made, forgotten } = phone(); assert.equal(songs.add(files("notes.txt")), 0); songs.play(); assert.equal(songs.element, null, "no media element without a song");
  assert.equal(songs.add(files("One.mp3", "Two.mp3", "list.txt", "Three.mp3")), 3); assert.deepEqual(songs.list, ["One", "Two", "Three"]); assert.equal(songs.element, null);
  songs.play(); assert.equal(songs.current, "One"); assert.ok(songs.element.running); songs.element.on.ended(); assert.equal(songs.current, "Two"); songs.next(); songs.next(); assert.equal(songs.current, "One"); songs.previous(); assert.equal(songs.current, "Three"); songs.pick(1); assert.equal(songs.current, "Two");
  assert.equal(made.length, forgotten.length + 1, "only the song that plays is held open"); songs.clear(); assert.equal(songs.count, 0); assert.equal(songs.playing, false); assert.equal(made.length, forgotten.length);
});
test("songs: files that cannot be played are skipped, and if none can it stops", () => { const { songs } = phone(); songs.add(files("A.mp3", "B.mp3")); songs.play(); songs.element.on.error(); assert.equal(songs.current, "B"); assert.ok(songs.playing); songs.element.on.error(); assert.equal(songs.playing, false); });
test("songs: hidden and seen again goes on by itself, a pause by the player stays a pause", () => { const { songs } = phone(); songs.add(files("A.mp3")); songs.play(); songs.hold(true); assert.equal(songs.element.running, false); assert.ok(songs.playing); songs.hold(false); assert.ok(songs.element.running); songs.pause(); songs.hold(true); songs.hold(false); assert.equal(songs.element.running, false); });
test("songs: shuffled, every song comes once before any comes again, and never twice in a row", () => {
  let n = 0; const o = new Order(() => ((n = (n * 16807 + 11) % 2147483647) / 2147483647)); o.deal(7, true); let last = -1;
  for (let round = 0; round < 40; round++) { const seen = new Set(); for (let i = 0; i < 7; i++) { const s = o.step(1); assert.notEqual(s, last); last = s; seen.add(s); } assert.equal(seen.size, 7); }
  o.deal(7, true, 4); assert.equal(o.song, 4); o.deal(7, false, 4); assert.equal(o.song, 4); assert.equal(o.step(1), 5);
});
test("pulse: finds the beats of a song, and stays quiet in silence", () => {
  const p = new Pulse(), bins = new Uint8Array(512); let beats = 0, was = 0;
  for (let i = 0; i < 1800; i++) { const t = i / 60, k = t % .5; for (let j = 0; j < 512; j++) bins[j] = j < 4 ? 70 + 150 * Math.exp(-k * 9) : 90 * Math.exp(-j / 90); p.hear(bins, 46.9, 1 / 60); if (p.beat === 1 && was < 1) beats++; was = p.beat; assert.ok(p.beat >= 0 && p.beat <= 1 && p.energy >= 0 && p.energy <= 1); }
  assert.ok(Math.abs(beats - 60) <= 3, `${beats} beats in 30 seconds at 120 a minute`); assert.ok(p.energy > .4); bins.fill(0); for (let i = 0; i < 300; i++) p.hear(bins, 46.9, 1 / 60); assert.ok(p.energy < .1 && p.beat < .01);
});

// ---- the voice
class Said { constructor(text) { this.text = text; } }
function mouth() { const m = { spoken: [], speaking: false, cancelled: 0, voices: [{ name: "English United States", lang: "en_US" }, { name: "Google UK English Female", lang: "en-GB" }, { name: "Google UK English Male", lang: "en-GB" }, { name: "Deutsch", lang: "de-DE" }], getVoices() { return this.voices; }, speak(u) { this.speaking = true; this.spoken.push(u); }, cancel() { this.speaking = false; this.cancelled++; } }; globalThis.SpeechSynthesisUtterance = Said; return m; }
test("voice: picks an old British man if there is one, English in any case, and does without if there is none", () => {
  assert.equal(best(mouth().voices).name, "Google UK English Male"); assert.equal(best([{ name: "Deutsch", lang: "de-DE" }, { name: "English United States", lang: "en_US" }]).lang, "en_US"); assert.equal(best([{ name: "Deutsch", lang: "de-DE" }]), null); assert.equal(best([]), null); assert.ok(suits({ lang: "fr-FR" }) < 0); assert.ok(suits({ name: "x", lang: "en_GB" }) > suits({ name: "x", lang: "en_US" }));
});
test("voice: lines wait for each other, are always shown, and the music makes room while one is spoken", () => {
  const m = mouth(), ducks = [], sound = { speaks: true, volume: 1, duck: on => ducks.push(on) }, v = new Voice(sound, m), shown = []; v.show = t => shown.push(t);
  v.say("One."); v.say("Two."); v.tick(0); assert.deepEqual(shown, ["One."]); for (let t = 0; t < 7; t += .1) v.tick(t); assert.equal(m.spoken.length, 1, "still talking"); m.speaking = false; m.spoken[0].onend(); v.tick(7.1); assert.deepEqual(shown, ["One.", "Two."]); assert.deepEqual(ducks, [true, false, true]); assert.equal(m.spoken[1].voice.name, "Google UK English Male");
  for (let t = 7; t < 40; t += .1) v.tick(t); assert.equal(v.talking, null, "a phone that never says it is done does not block the rest"); assert.equal(ducks.at(-1), false);
});
test("voice: shown but not spoken when the sound says so, and it stops at once when that changes", () => {
  const m = mouth(), sound = { speaks: false, volume: 1, duck() {} }, v = new Voice(sound, m), shown = []; v.show = t => shown.push(t); v.say("Quiet."); v.tick(0); assert.deepEqual(shown, ["Quiet."]); assert.equal(m.spoken.length, 0);
  sound.speaks = true; v.say("Loud."); v.tick(9); assert.equal(m.spoken.length, 1); sound.speaks = false; v.tick(9.1); assert.equal(v.talking, null); assert.ok(m.cancelled >= 1);
});
test("voice: no more than three lines wait, an urgent one goes first, and hush empties it", () => {
  const v = new Voice(null, null), shown = []; v.show = t => shown.push(t); for (const t of "abcde") v.say(t); assert.deepEqual(v.queue, ["c", "d", "e"]); v.tick(0); v.say("now", true); v.tick(.1); assert.deepEqual(shown, ["c", "now"]); v.say("x"); v.hush(); v.tick(99); assert.deepEqual(shown, ["c", "now"]); v.say(""); assert.equal(v.queue.length, 0); assert.ok(lasts("Let it run.") > 2);
});
