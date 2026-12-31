import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { Sound } from "../src/game/sound.js";
import { Voice, best, lasts, suits } from "../src/game/voice.js";
import { KIT, LOOPS, VOICED, hertz } from "../src/game/sound/make.js";
import { EFFECTS, HEARD, NAMES, NEEDS, effect, kitsOf, oarsOf } from "../src/game/sound/effects.js";
import { LINES, SCALES, SCORES, THEME, allowed, lineNote, pitch, pool } from "../src/game/sound/scores.js";
import { MODES, Settings } from "../src/game/sound/settings.js";
import { Kept } from "../src/game/sound/kept.js";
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
  for (const n of [...NEEDS, ...kitsOf(NAMES), ...kitsOf(NAMES, false)]) assert.ok(KIT[n], n);
});
/** The names a file of actors gives to the sound: sound("name"), near("name"), play("name"), of two after a "?", and in tables like { bell: ["name", .5] }. */
function asked(text) {
  const names = new Set(), add = part => { for (const [, n] of part.matchAll(/"([a-z]+)"/gi)) names.add(n); };
  for (const line of text.split("\n")) {
    for (const [, first] of line.matchAll(/(?:\b(?:sound|near)|\.play|\.near)(?:\?\.)?\(([^,()]*)/g)) if (/^\s*"/.test(first)) add(first); else if (first.includes("?")) add(first.slice(first.indexOf("?")));
    if (/(?:sound|play)(?:\?\.)?\(\.\.\.\(/.test(line)) for (const [, n] of line.matchAll(/\["([a-z]+)", [\d.]/g)) names.add(n);
    if (/wakes = \[/.test(line)) for (const [, n] of line.matchAll(/, "([a-z]+)", [\d.]+\]/g)) names.add(n);
  }
  return names;
}
test("effects: every sound that the actors of a world call for exists, and the world has it ready", () => {
  const root = new URL("../src/game/actors/", import.meta.url), files = readdirSync(root); let all = 0;
  for (const w of [...WORLDS, { id: "home" }]) for (const file of files.filter(f => f === `${w.id}.js` || f.startsWith(`${w.id}-`))) for (const n of asked(readFileSync(new URL(file, root), "utf8"))) { all++; assert.ok(effect(n), `${file} asks for "${n}"`); assert.ok(HEARD[w.id].includes(n) || n === "crystal", `"${n}" is not in HEARD.${w.id}`); }
  assert.ok(all > 60, `${all}`);
});
test("effects: over the player's own music nothing has a pitch", () => {
  const pitched = VOICED, asked = [], fake = { oars: "water", still() {}, tone: (...a) => assert.fail(`a note: ${a}`), rung: (...a) => assert.fail(`a note: ${a}`), toll: (...a) => assert.fail(`a bell: ${a}`), tune: (...a) => assert.fail(`a tune: ${a}`), hit: n => { assert.ok(KIT[n]?.free, n); assert.ok(!pitched.has(n), n); asked.push(n); } };
  for (const oars of ["water", "ice", "air", "under"]) { fake.oars = oars; for (const [name, e] of Object.entries(EFFECTS)) { if (e.stays) { assert.ok(KIT[e.stays]?.free && e.own < e.level, name); continue; } for (let i = 0; i < 5; i++) (e.own || e.full)(fake, i % 2 ? .3 : 1, i); } }
  assert.ok(asked.length > 20);
});
test("effects: with the game's music every note asks for an instrument that exists", () => {
  const fake = { oars: "water", still() {}, tone: (on, which, low, level) => { assert.ok(KIT[on] && !KIT[on].free, on); assert.ok(level > 0 && level < .4); }, toll: (on, which, low, level) => { assert.ok(KIT[on] && !KIT[on].free, on); assert.ok(level > 0 && level < .4); }, tune: on => assert.ok(KIT[on] && !KIT[on].free, on), rung: on => assert.ok(KIT[on] && !KIT[on].free, on), hit: (n, level) => { assert.ok(KIT[n]?.free, n); assert.ok(level > 0 && level < 1, n); } };
  for (const e of Object.values(EFFECTS)) for (let i = 0; i < 9; i++) e.full?.(fake, i % 2 ? .3 : 1, i);
});

// ---- the whole of it, on a loudspeaker that only counts
/** An AudioContext without sound: it remembers what was started, and ends it when its time is over. */
function speaker() {
  const param = v => ({ value: v, setTargetAtTime(x) { this.value = x; }, setValueAtTime(x) { this.value = x; } }), node = more => ({ connect: to => to, disconnect() {}, gain: param(1), frequency: param(0), Q: param(0), pan: param(0), playbackRate: param(1), threshold: param(0), knee: param(0), ratio: param(0), attack: param(0), release: param(0), ...more });
  const c = { currentTime: 0, sampleRate: 8000, state: "running", destination: {}, started: [], playing: new Set(), oscillators: 0, resume: async () => {}, suspend: async () => {}, createBuffer: (n, length, rate) => ({ length, duration: length / rate, numberOfChannels: n, copyToChannel() {} }), createPeriodicWave: () => ({}), createOscillator() { c.oscillators++; return node({ start() {}, stop() {}, setPeriodicWave() {} }); },
    createBufferSource() { const n = node({ loop: false, start(t = 0) { n.at = t; n.end = n.loop ? Infinity : t + n.buffer.duration / n.playbackRate.value; c.started.push(n); c.playing.add(n); }, stop(t = 0) { n.end = Math.min(n.end, t); } }); return n; },
    /** Lets time pass. */
    go(dt) { c.currentTime += dt; for (const n of c.playing) if (n.end <= c.currentTime) { c.playing.delete(n); n.onended?.({ target: n }); } } };
  for (const k of ["Gain", "BiquadFilter", "Convolver", "WaveShaper", "DynamicsCompressor", "StereoPanner", "Analyser"]) c[`create${k}`] = () => node(); return c;
}
const LONG = {}; const lasting = name => LONG[name] ??= KIT[name].make(8000, KIT[name].at[0])[0].length;
globalThis.Worker = class { postMessage({ name, at }) { queueMicrotask(() => this.onmessage({ data: { name, at, channels: [new Float32Array(name === "room" ? 100 : LOOPS.has(name) ? 40000 : lasting(name))] } })); } };
const ready = async (mode, world = "river", progress = .3) => { const ctx = speaker(), s = new Sound({ context: ctx, store: store({ "erg-sound": JSON.stringify({ mode, volume: 1 }) }) }); s.world(world, progress); s.start(); await s.shelf?.settled(); const kit = n => { for (const [name, all] of s.shelf.kits) if (all.some(([, b]) => b === n.buffer)) return name; return "?"; }; return { s, ctx, kit }; };
const PLAY = () => ({ streak: 0, boost: 0, resting: 0 });
/** Rows for so many seconds; every(t) is called on the way. */
function rowing({ s, ctx }, seconds, { play = PLAY(), every = () => {}, beat = 2.7, dt = 1 / 20, progress = () => .3, speed = 4 } = {}) { let next = 0, back = 1e9; for (let t = 0; t < seconds; t += dt) { ctx.go(dt); if (t >= next) { next += beat; back = t + beat * .33; s.drive(.6); } if (t >= back) { back = 1e9; s.recovery(); s.graded({ clean: true, streak: ++play.streak }); } every(t, play); s.tick(dt, play, progress(t), speed); } return play; }

test("own music: whatever happens in any world, nothing with a note sounds, no tone is made, and there is no media element", async () => {
  for (const world of WORLDS.map(w => w.id)) {
    const r = await ready("own", world, .49), { s, ctx, kit } = r; let i = 0; const names = [...NAMES, "hum", "clean"]; rowing(r, names.length * 1.5, { every: t => { if (t > i * 1.5 && i < names.length) { const n = names[i++]; if (effect(n)?.stays) s.near(n, 1); else s.play(n, 1, i); s.hum(1); } } }); s.finale(1); rowing(r, 20);
    assert.ok(ctx.started.length > 100); for (const n of ctx.started) { const name = kit(n); if (name !== "?") assert.ok(KIT[name].free && !VOICED.has(name), `${name} in ${world}`); }
    assert.equal(ctx.oscillators, 0, "her hum is a note too"); assert.equal(s.music.gain.value, 0, "and even if one were played, it could not be heard"); assert.equal(s.songs.element, null);
  }
});
test("silent: nothing is ever started, and choosing it in the middle of a row stops everything", async () => {
  const quiet = await ready("silent"); assert.equal(quiet.ctx.started.length, 0); rowing(quiet, 20, { every: () => { quiet.s.play("thunder"); quiet.s.near("wind", 1); quiet.s.hum(1); } }); assert.equal(quiet.ctx.started.length, 0); assert.equal(quiet.s.ctx, null);
  const r = await ready("full"); rowing(r, 20); assert.ok(r.ctx.started.length > 30); r.s.mode = "silent"; assert.equal(r.s.master.gain.value, 0); const n = r.ctx.started.length; rowing(r, 20, { every: () => { r.s.play("thunder"); } }); assert.equal(r.ctx.started.length, n);
});
test("the stillness at the end of the story: once she fits nothing at all is heard, whoever asks, until the finale", async () => {
  const r = await ready("full", "empty", .99), { s, ctx } = r; rowing(r, 15); s.quiet(); s.play("ascend", 1); rowing(r, 6, { every: () => s.quiet() }); s.play("fit", 1); const n = ctx.started.length, beds = [...s.beds.values()].filter(b => b.src); assert.ok(beds.length); s.hum(0);
  rowing(r, 3.6, { every: (t, play) => { s.quiet(); s.crystal(1); s.ready(); s.boost(); s.power(); s.step(1, 3); s.arrive(); s.play("done"); s.play("birds"); s.near("waterfall", 0); play.boost = 9; } });
  assert.equal(ctx.started.length, n, "something fell into the stillness"); for (const b of beds) assert.equal(b.gain.gain.value, 0); assert.equal(s.halls.gain.value, 0); assert.equal(s.band.heat, 0);
  s.finale(2.2); assert.equal(s.halls.gain.value, 1); for (let t = 0; t < 40; t += .05) { ctx.go(.05); s.tick(.05, null, .99); s.idle = 0; } assert.ok(ctx.started.length > n + 25); assert.equal(s.band.id, "home", "and after it the way home, with hardly any music");
});
test("bare: only the oars are left of the row's own sounds, until the next world", async () => { const r = await ready("full", "empty", .95), { s, ctx } = r; rowing(r, 3); s.bare = true; s.quiet(); const n = ctx.started.length; for (const f of [() => s.crystal(1), () => s.step(1, 3), () => s.arrive(), () => s.power(), () => s.ready(), () => s.play("challenge")]) f(); ctx.go(.1); s.tick(.1, PLAY(), .95); assert.equal(ctx.started.length, n); s.play("recovery"); assert.equal(ctx.started.length, n + 1); s.world("river", -.02); s.arrive(); assert.ok(ctx.started.length > n + 3); });
test("the band: a calm passage follows every boost, no calm one follows a calm one otherwise, and there are not two full ones in a row", async () => {
  const r = await ready("full", "stair"), seen = []; let was = false, after = 0; rowing(r, 2400, { dt: 1 / 10, every: (t, play) => { play.boost = t % 180 > 150 ? 180 - t % 180 : 0; const { band } = r.s; if (seen.at(-1)?.p !== band.passage) seen.push({ p: band.passage, t }); if (was && !band.boost) after++; if (was && !band.boost) assert.ok(["alone", "still"].includes(band.passage), band.passage); was = band.boost; } });
  assert.ok(after > 10); const calm = seen.filter(q => ["alone", "still"].includes(q.p)).length; assert.ok(calm / seen.length > .25 && calm / seen.length < .7, `${calm} of ${seen.length}`); assert.ok(seen.length > 45, `${seen.length}`); for (let i = 1; i < seen.length; i++) assert.ok(!(seen[i].p === "full" && seen[i - 1].p === "full"));
});
test("an hour of rowing: about forty sound nodes on average, and no more at the end than at the beginning", async () => {
  const r = await ready("full", "city"), count = []; rowing(r, 3600, { dt: 1 / 10, beat: 2.5, every: (t, play) => { play.boost = t % 190 > 160 ? 190 - t % 190 : 0; if (t % 40 < .1) r.s.play("cheer", .8); if (t % 5 < .1) for (let i = 0; i < 3; i++) r.s.crystal(i); if (t % 10 < .1) count.push(r.s.band.live + r.s.beds.size * 2 + 16); } });
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length, first = mean(count.slice(10, 100)), last = mean(count.slice(-90)); assert.ok(mean(count) < 50, `${mean(count)}`); assert.ok(Math.abs(first - last) < 6, `${first} to ${last}`); assert.ok(r.s.beds.size < 6 && r.ctx.playing.size < 60 && r.s.waits.length < 3);
});

// ---- instruments
const RATE = 16000;
test("instruments: every sound is finite, no louder than it should be, and starts and ends at nothing", () => {
    for (const [name, kit] of Object.entries(KIT)) for (const d of kit.make(RATE, kit.at[Math.floor(kit.at.length / 2)])) {
    let top = 0; for (const v of d) { if (!Number.isFinite(v)) assert.fail(`${name} is broken`); top = Math.max(top, Math.abs(v)); } assert.ok(top > .2 && top < 1.6, `${name}: ${top}`);
    if (LOOPS.has(name)) { let usual = 0; for (let i = 1; i < d.length; i++) usual = Math.max(usual, Math.abs(d[i] - d[i - 1])); assert.ok(Math.abs(d[0] - d.at(-1)) <= usual, `${name} clicks where it begins again`); } else assert.ok(Math.abs(d[0]) < .01 && Math.abs(d.at(-1)) < .002, `${name}: ${d[0]} to ${d.at(-1)}`);
  }
});
test("instruments: plucked and struck notes are in tune", () => {
  const strength = (d, hz) => { let a = 0, b = 0; const n = 12000, w = 2 * Math.PI * hz / 48000; for (let i = 0; i < n; i++) { const x = d[i + 1200] * (.5 - .5 * Math.cos(2 * Math.PI * i / n)); a += x * Math.cos(w * i); b += x * Math.sin(w * i); } return Math.hypot(a, b); };
  for (const name of ["harp", "lute", "marimba", "vibes", "bells", "flute", "her"]) for (const n of [KIT[name].at[1], KIT[name].at.at(-2)]) { const d = KIT[name].make(48000, n)[0]; let best = 0, where = 0; for (let c = -60; c <= 60; c += 4) { const v = strength(d, hertz(n) * 2 ** (c / 1200)); if (v > best) { best = v; where = c; } } assert.ok(Math.abs(where) <= 12, `${name} at ${n} is ${where} cents off`); }
});

// ---- the player's own songs
function phone(more = {}) { const made = [], forgotten = []; const songs = new Songs(new Settings(store()), { ...more, make: () => { const on = {}; return { on, src: "", currentTime: 0, ended: false, addEventListener: (n, f) => { on[n] = f; }, removeAttribute() {}, play() { this.running = true; return Promise.resolve(); }, pause() { this.running = false; on.pause?.(); } }; }, address: f => { made.push(f.name); return `song:${f.name}`; }, forget: u => forgotten.push(u), random: () => .5 }); return { songs, made, forgotten }; }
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
/** A phone that remembers. full: how many songs it has room for. */
function memory(full = Infinity) { let next = 1; const names = [], songs = new Map(), later = f => new Promise((ok, no) => setTimeout(() => { try { ok(f()); } catch (e) { no(e); } })); return { names, songs, list: () => later(() => [...names]), add: f => later(() => { if (names.length >= full) throw new Error("QuotaExceededError"); const id = next++; names.push({ id, name: f.name, type: f.type, size: f.size }); songs.set(id, f); return id; }), song: id => later(() => songs.get(id)), remove: id => later(() => { songs.delete(id); names.splice(names.findIndex(s => s.id === id), 1); }), clear: () => later(() => { names.length = 0; songs.clear(); }) }; }
const settle = () => new Promise(r => setTimeout(r, 60)), sized = (...names) => files(...names).map((f, i) => ({ ...f, size: 1000 + i }));
test("songs: they are there again the next time, play from the phone, and can be taken away one by one or all at once", async () => {
  const kept = memory(), first = phone({ kept }).songs; first.add(sized("One.mp3", "Two.mp3", "Three.mp3")); await first.writing; assert.equal(kept.names.length, 3); assert.equal(first.note, "");
  const { songs, made } = phone({ kept }); assert.equal(songs.count, 0); await songs.found; assert.deepEqual(songs.list, ["One", "Two", "Three"]); assert.equal(songs.element, null, "remembering songs makes no media element"); assert.equal(songs.size, 3003);
  songs.play(); assert.ok(songs.playing); await settle(); assert.deepEqual(made, ["One.mp3"]); assert.ok(songs.element.running); songs.next(); songs.next(); await settle(); assert.deepEqual(made, ["One.mp3", "Three.mp3"], "only the last one asked for is opened");
  assert.equal(songs.add(sized("One.mp3")), 1); assert.equal(songs.count, 3, "the same song is not there twice"); songs.remove(0); await settle(); assert.deepEqual(songs.list, ["Two", "Three"]); assert.equal(songs.current, "Three"); assert.equal(kept.names.length, 2); songs.remove(1); await settle(); assert.equal(songs.current, "Two"); songs.clear(); await settle(); assert.equal(kept.songs.size, 0); assert.equal(songs.playing, false);
});
test("songs: a phone without room, or without a memory, only forgets: they play all the same, and it says so", async () => {
  const { songs } = phone({ kept: memory(1) }); songs.add(sized("A.mp3", "B.mp3", "C.mp3")); songs.play(); await songs.writing; assert.equal(songs.count, 3); assert.ok(songs.playing); assert.match(songs.note, /^2 songs could not be kept/); songs.next(); assert.equal(songs.current, "B"); assert.ok(songs.element.running); songs.remove(2); assert.match(songs.note, /^One song/);
  const broken = { list: () => Promise.reject(new Error("no")), add: () => Promise.reject(new Error("no")), clear: () => Promise.reject(new Error("no")) }, other = phone({ kept: broken }).songs; await other.found; other.add(sized("A.mp3")); other.play(); await settle(); assert.ok(other.element.running); other.clear(); await settle();
  const none = new Kept(null); await assert.rejects(none.list());
});
test("songs: a song that has vanished from the phone is skipped", async () => { const kept = memory(), before = phone({ kept }).songs; before.add(sized("A.mp3", "B.mp3")); await before.writing; kept.songs.delete(1); const { songs } = phone({ kept }); await songs.found; songs.play(); await settle(); await settle(); assert.equal(songs.current, "B"); assert.ok(songs.element.running); });
test("songs: switched off they stay on the phone and leave the sound to Spotify", async () => {
  const kept = memory(), { songs } = phone({ kept }); songs.add(sized("A.mp3")); songs.on = false; songs.play(); await settle(); assert.equal(songs.element, null, "no media element, so nothing stops Spotify"); assert.equal(songs.count, 1); songs.on = true; songs.play(); assert.ok(songs.element.running); songs.on = false; assert.equal(songs.element.running, false);
});
test("pulse: finds the beats of a song, and stays quiet in silence", () => {
  const p = new Pulse(), bins = new Uint8Array(512); let beats = 0, was = 0;
  for (let i = 0; i < 1800; i++) { const t = i / 60, k = t % .5; for (let j = 0; j < 512; j++) bins[j] = j < 4 ? 70 + 150 * Math.exp(-k * 9) : 90 * Math.exp(-j / 90); p.hear(bins, 46.9, 1 / 60); if (p.beat === 1 && was < 1) beats++; was = p.beat; assert.ok(p.beat >= 0 && p.beat <= 1 && p.energy >= 0 && p.energy <= 1); }
  assert.ok(Math.abs(beats - 60) <= 3, `${beats} beats in 30 seconds at 120 a minute`); assert.ok(p.energy > .4); bins.fill(0); for (let i = 0; i < 300; i++) p.hear(bins, 46.9, 1 / 60); assert.ok(p.energy < .1 && p.beat < .01);
});

// ---- the voice
class Said { constructor(text) { this.text = text; } }
function mouth(voices) { const m = { spoken: [], speaking: false, cancelled: 0, voices: voices ?? [{ name: "English United States", lang: "en_US" }, { name: "English United Kingdom", lang: "en_GB" }, { name: "Google UK English Male", lang: "en-GB", localService: false }, { name: "Deutsch", lang: "de-DE" }], getVoices() { return this.voices; }, speak(u) { this.speaking = true; this.spoken.push(u); }, cancel() { this.speaking = false; this.cancelled++; }, end() { this.speaking = false; this.spoken.at(-1).onend(); } }; globalThis.SpeechSynthesisUtterance = Said; return m; }
const told = (m, sound = { speaks: true, volume: 1, duck() {} }) => { const v = new Voice(sound, m), shown = []; v.show = t => shown.push(t); return { v, shown }; }, run = (v, from, to) => { for (let t = from; t < to; t += .1) v.tick(t); };
test("voice: picks what lives on the phone, British before American, English in any case, and does without if there is none", () => {
  assert.equal(best(mouth().voices).name, "English United Kingdom"); assert.equal(best([{ name: "Deutsch", lang: "de-DE" }, { name: "English United States", lang: "en_US" }]).lang, "en_US"); assert.equal(best([{ name: "Deutsch", lang: "de-DE" }]), null); assert.equal(best([]), null); assert.ok(suits({ lang: "fr-FR" }) < 0); assert.ok(suits({ name: "x", lang: "en_GB" }) > suits({ name: "x", lang: "en_US" }));
  assert.ok(suits({ name: "Microsoft Ryan (Natural)", lang: "en-GB" }) > suits({ name: "Microsoft Hazel", lang: "en-GB" })); assert.ok(suits({ name: "Google UK English Male", lang: "en-GB", localService: false }) > 0, "better than nothing");
});
test("voice: old and calm: a little slower and lower than the phone would say it", () => { const m = mouth(), { v } = told(m); v.say("One."); v.tick(0); assert.equal(m.spoken[0].rate, .9); assert.equal(m.spoken[0].pitch, .8); assert.equal(m.spoken[0].lang, "en-GB"); });
test("voice: lines wait for each other, are always shown, and the music makes room while one is spoken", () => {
  const m = mouth(), ducks = [], { v, shown } = told(m, { speaks: true, volume: 1, duck: on => ducks.push(on) });
  v.say("One."); v.say("Two."); v.tick(0); assert.deepEqual(shown, ["One."]); m.spoken[0].onstart(); run(v, 0, 5); assert.equal(m.spoken.length, 1, "still talking"); m.end(); v.tick(7.1); assert.deepEqual(shown, ["One.", "Two."]); assert.deepEqual(ducks, [true, false, true]);
  m.spoken[1].onstart(); run(v, 7.1, 40); assert.equal(v.talking, null, "a phone that never says it is done does not block the rest"); assert.equal(ducks.at(-1), false);
});
test("voice: a slow first start loses nothing: the words stay until they have been said", () => {
  const m = mouth([]), { v, shown } = told(m); v.say("There she is."); v.tick(0); run(v, 0, 6); assert.equal(m.spoken.length, 1); m.spoken[0].onstart(); assert.deepEqual(shown, ["There she is.", "There she is."]); v.say("Next."); run(v, 6, 8); assert.equal(shown.length, 2); m.end(); run(v, 8, 11); assert.equal(shown.at(-1), "Next.");
});
test("voice: one that does not begin, or breaks off, is asked once more; if it fails again only the text goes on, for a while", () => {
  const m = mouth(), { v, shown } = told(m); v.heard = true; v.say("One."); v.tick(0); m.speaking = false; m.spoken[0].onerror({ error: "audio-busy" }); assert.equal(m.spoken.length, 2, "asked again"); m.spoken[1].onstart(); m.end(); assert.equal(v.talking, null);
  v.say("Two."); run(v, 5, 14); assert.equal(m.spoken.length, 4); v.say("Three."); run(v, 14, 26); assert.equal(m.spoken.length, 6); v.say("Four."); v.say("Five."); run(v, 26, 40); assert.equal(m.spoken.length, 6, "left alone now"); assert.deepEqual(shown, ["One.", "Two.", "Three.", "Four.", "Five."]); v.say("Six."); v.tick(150); assert.equal(m.spoken.length, 7);
});
test("voice: no line waits for a voice that does not come", () => { const m = mouth(), { v, shown } = told(m); v.say("One."); v.say("Two."); run(v, 0, 5); assert.deepEqual(shown, ["One.", "Two."]); });
test("voice: a phone with voices but no English shows the lines and keeps quiet", () => { const m = mouth([{ name: "Deutsch", lang: "de-DE" }]), { v, shown } = told(m); v.say("One."); v.tick(0); assert.deepEqual(shown, ["One."]); assert.equal(m.spoken.length, 0); });
test("voice: woken by the tap without a sound, and only if it may speak", () => { const m = mouth(), { v } = told(m); v.wake(); assert.equal(m.spoken[0].volume, 0); m.end(); v.wake(); assert.equal(m.spoken.length, 1); const n = mouth(); told(n, { speaks: false, duck() {} }).v.wake(); assert.equal(n.spoken.length, 0); new Voice(null, null).wake(); });
test("voice: shown but not spoken when the sound says so, and it stops at once when that changes", () => {
  const m = mouth(), sound = { speaks: false, volume: 1, duck() {} }, { v, shown } = told(m, sound); v.say("Quiet."); v.tick(0); assert.deepEqual(shown, ["Quiet."]); assert.equal(m.spoken.length, 0);
  sound.speaks = true; v.say("Loud."); v.tick(9); assert.equal(m.spoken.length, 1); sound.speaks = false; v.tick(9.1); assert.equal(v.talking, null); assert.ok(m.cancelled >= 1);
});
test("voice: no more than three lines wait, an urgent one goes first, and hush empties it", () => {
  const v = new Voice(null, null), shown = []; v.show = t => shown.push(t); for (const t of "abcde") v.say(t); assert.deepEqual(v.queue, ["c", "d", "e"]); v.tick(0); v.say("now", true); v.tick(.1); assert.deepEqual(shown, ["c", "now"]); v.say("x"); v.hush(); v.tick(99); assert.deepEqual(shown, ["c", "now"]); v.say(""); assert.equal(v.queue.length, 0); assert.ok(lasts("Let it run.") > 2);
});
test("voice: while he is not in the story nothing is said or shown, and nobody speaks in the deep before she is found", () => {
  const { v, shown } = told(mouth()); v.away = true; v.say("Psst."); v.say("Now.", true); v.tick(0); assert.deepEqual(shown, []); v.away = false; v.say("Hello again, you."); v.tick(1); assert.equal(shown.length, 1);
  const deep = WORLDS.find(w => w.id === "deep"); assert.ok(![...deep.beats, ...deep.challenges(0, 15000).map(c => ({ at: c.s / 2, say: c.say }))].some(b => b.say && b.at < 7500));
});
