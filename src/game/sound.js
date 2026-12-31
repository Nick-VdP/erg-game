// All sound of the game. It is made here, live: music that follows the strokes (sound/scores.js says what, sound/band.js
// plays it), effects by name (sound/effects.js), water and air, and room for the player's own music.
//
// Modes: "full" is everything. "own" leaves the music to the player: Spotify in its own app, or songs from the phone
// (sound/songs.js); the game adds only water, oars and short dull signals without a note in them. "silent" is nothing.
//
// Why Spotify can play on underneath: Chrome on Android only asks for the phone's sound for <audio> and <video>. The Web
// Audio used here counts as ambient and never asks, so nothing is paused. For that reason: no media elements in here.
import { clamp } from "./maths.js";
import { Band, Shelf } from "./sound/band.js";
import { HEARD, NAMES, NEEDS, ROWS, effect, kitsOf, oarsOf } from "./sound/effects.js";
import { Pulse } from "./sound/pulse.js";
import { SCORES, THEME, allowed, pitch, pool } from "./sound/scores.js";
import { MODES, Settings } from "./sound/settings.js";
import { Kept } from "./sound/kept.js";
import { Songs } from "./sound/songs.js";

const LIDDED = new Set(["water", "brook", "canal", "hull"]);       // water opens with every pull, and closes again
const OARED = new Set(["drive", "recovery"]);      // all that is left of the row's own sounds when it is bare
const VOICE = .8, ALONE = 1.25, ROOM = .5, WET = .3;        // how loud a spoken line is; a little louder over a player's own music, which cannot step back; what is left of the game's music under it; and how much of the room it has
const LOUDEST = .12;          // a waterfall, a crowd or a storm may be this loud while somebody tells something
const HOLD = .02;             // seconds the row's own signals wait, to see whether the world answers by itself

export class Sound {
  /** context: only for tests, which render to a file instead of a loudspeaker. */
  constructor({ store, context, songs } = {}) {
    this.settings = new Settings(store); this.songs = new Songs(this.settings, { kept: globalThis.indexedDB ? new Kept() : null, ...songs }); this.given = context ?? null; this.ctx = null; this.on = true; this.pulse = new Pulse(); this.id = this.place = "river"; this.progress = 0; this.oars = "water";
    this.beds = new Map(); this.wants = new Map(); this.tide = .55; this.last = {}; this.idle = 0; this.rowing = false; this.ducked = false; this.hushed = false; this.kinds = {}; this.woke = 0; this.kick = 0; this.streak = 0; this.checked = 0; this.stillUntil = 0; this.off = 0; this.speed = 0; this.leans = null; this.waits = []; this.answered = -9; this.life = []; this.bare = false; this.nothing = 0;
    this.songs.oncreate = e => this.#listen(e);
    globalThis.document?.addEventListener?.("pointerdown", () => this.prepare(), { once: true, passive: true });
  }

  // ---- for the menu
  /** [{ id, name, about }]: what sound.mode can be. */
  get modes() { return MODES; }
  /** Every name that sound.play() knows. */
  get names() { return NAMES; }
  get mode() { return this.settings.mode; }
  set mode(id) {
    if (!MODES.some(m => m.id === id) || id === this.settings.mode) return;
    this.settings.mode = id; this.settings.keep(); if (id !== "full") this.band?.quiet(this.ctx.currentTime);
    if (id !== "own") this.songs.pause(); else if (this.rowing) this.songs.play();
    if (id !== "silent" && this.rowing) this.start(); this.#session(); this.#levels(.25); this.#stock(); if (this.ctx) { this.#ground(); this.hum(this.asked ?? 0); }
  }
  /** 0 to 1. Only the game: Spotify keeps its own. */
  get volume() { return this.settings.volume; }
  set volume(v) { if (!Number.isFinite(+v)) return; this.settings.volume = clamp(+v); this.settings.keep(); this.#levels(.05); }
  /** The switch for the storyteller. Kept apart for each mode, and on at first in both. What is told is always shown. */
  get speech() { return this.mode !== "silent" && this.settings.speech[this.mode]; }
  set speech(on) { if (this.mode === "silent") return; this.settings.speech[this.mode] = !!on; this.settings.keep(); }
  get speaks() { return this.on && this.speech && this.volume > 0; }
  /** For a plain link. app opens Spotify on Android (or its website if it is not there), web works everywhere. */
  get spotify() { const web = "https://open.spotify.com/", app = `intent://open.spotify.com/#Intent;scheme=https;package=com.spotify.music;S.browser_fallback_url=${encodeURIComponent(web)};end`; return { web, app, href: /Android/i.test(globalThis.navigator?.userAgent || "") ? app : web }; }
  /** On and off for now, without changing the settings. */
  toggle() { this.on = !this.on; this.#levels(.05); if (!this.on) this.songs.hold(true); else this.songs.hold(false); return this.on; }
  /** Songs from a file picker (a FileList). They play during the rows from now on, one after another; see sound.songs. Returns how many were songs. */
  addSongs(files) { const n = this.songs.add(files); if (n) { globalThis.navigator?.storage?.persist?.().catch(() => {}); this.mode = "own"; if (this.rowing && !this.songs.playing) this.songs.play(); } return n; }
  /** A short taste of the chosen mode and volume. Call it from a tap. */
  sample() { this.idle = 0; this.start(); if (!this.ctx) return; if (this.mode === "full") this.shelf.settled().then(() => { this.idle = 0; this.play("world"); }); else this.shelf.settled().then(() => { this.idle = 0; this.play("drive", .7); this.play("step"); }); }

  // ---- for the picture
  /** How full the music is, and its beat: 0 to 1, new every frame. From the player's songs, from the game's music, or (with Spotify, which no page can hear) from the strokes. */
  get energy() { return this.pulse.energy; }
  get beat() { return this.pulse.beat; }

  // ---- starting and stopping
  /** Call from a tap: browsers keep sound off until then. */
  start() {
    this.idle = 0; this.#session(); if (this.mode === "silent") return;
    if (!this.ctx) this.#build(); else if (this.ctx.state !== "running" && !this.given) this.ctx.resume();
    this.hushed = false; this.stillUntil = 0; this.#levels(.3);
  }
  stop() { if (this.ctx && !this.given) this.ctx.suspend(); }
  /** With the very first tap in the menu: the rooms and the instruments are made long before the first pull, so no picture of the row has to wait for them. Nothing sounds yet. */
  prepare() { if (this.ctx || this.mode === "silent") return; this.#session(); this.#build(); this.stop(); }
  /** Where the system knows sessions (not Chrome yet): say that this may be mixed with other sound. */
  #session() { const a = globalThis.navigator?.audioSession; if (a) try { a.type = this.mode === "own" && !(this.songs.on && this.songs.count) ? "ambient" : "playback"; } catch { /* only a wish */ } }
  #build() {
    const c = this.ctx = this.given ?? new AudioContext({ latencyHint: "balanced" });
    const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // the end of the line: a gentle press, then a curve that cannot go above -1 dB, whatever comes
    const curve = new Float32Array(4097); for (let i = 0; i < curve.length; i++) { const x = (i / 2048 - 1) * 1.6, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .19 * Math.tanh((a - .7) / .19)); }
    const lid = c.createWaveShaper(); lid.curve = curve; lid.connect(c.destination); const after = gain(.4, lid), press = c.createDynamicsCompressor(); press.threshold.value = -12; press.knee.value = 10; press.ratio.value = 6; press.attack.value = .004; press.release.value = .22; press.connect(after);
    this.mouth = gain(0, lid);       // the voice goes past the press, so that a loud moment never pushes it down
    this.master = gain(0, press); this.music = gain(0, this.master); this.fx = gain(1, this.master); this.halls = gain(1, this.music);        // everything with a note; everything without; and what the rooms give back
    this.bedLid = c.createBiquadFilter(); this.bedLid.type = "lowpass"; this.bedLid.frequency.value = 700; this.bedLid.Q.value = .3; this.bedLid.connect(this.fx);
    const near = gain(.3), far = gain(.2); this.shelf = new Shelf(c);
    this.rooms = [near, far].map(from => { const r = c.createConvolver(); r.normalize = false; from.connect(r).connect(this.halls); return r; });
    this.shelf.onroom = (at, b) => { this.rooms[at].buffer = b; };
    this.band = new Band(c, this.shelf, this.music, near, far); this.band.progress = this.progress; this.band.enter(this.id); const go = () => { this.#stock(); this.#ground(); }; if (this.given) go(); else setTimeout(go);        // after this tap, when the row has said which world it is
    if (!this.given && globalThis.document) document.addEventListener("visibilitychange", () => (document.hidden ? this.#hide() : this.#wake()));
  }
  /** Has ready what this world and mode need, and lets go of the rest. */
  #stock() {
    if (!this.shelf || this.mode === "silent") return;
    const s = SCORES[this.id], also = s.then?.id ?? s.next, full = this.mode === "full", want = id => { const q = SCORES[id]; return [...Band.kits(id), ...NEEDS.map(n => q.dress?.[n] ?? n)]; };
    const names = new Set([s.bed, s.near, s.hull && "hull", ...oarsOf(this.oars), "tap", "puff", "surge", "dip", ...(full ? want(this.id) : []), ...(also ? [SCORES[also].bed, SCORES[also].hull && "hull", ...oarsOf(SCORES[also].oars)] : []), ...(full && also ? want(also) : []), ...this.#wants(s, full)].filter(Boolean));
    if (full && !this.roomed) { this.roomed = true; this.shelf.room(0, { length: 1.7, dark: 2400, key: 1 }); this.shelf.room(1, { length: 5.2, dark: 3000, early: .2, key: 2 }); }
    this.shelf.keep(names); this.shelf.want(names);
  }
  #wants(s, full) { const key = `${this.place} ${full}`; return this.wants.get(key) ?? this.wants.set(key, kitsOf([...HEARD[this.place] ?? [], ...(s.life ?? []).map(l => l[0])], full)).get(key); }
  #levels(slow) {
    if (!this.ctx) return; const t = this.ctx.currentTime, to = (p, v, s = slow) => p.setTargetAtTime(v, t, s), low = this.ducked, full = this.mode === "full";
    to(this.master.gain, this.on && !this.hushed && this.mode !== "silent" ? this.volume ** 1.6 * 1.25 : 0); to(this.mouth.gain, this.on && !this.hushed && this.speech ? this.volume ** 1.6 * VOICE * (full ? 1 : ALONE) : 0, Math.min(slow, .1)); to(this.music.gain, full ? (low ? ROOM : 1) * SCORES[this.id].level : 0, low ? .13 : Math.max(slow, .7)); to(this.fx.gain, low ? .5 : 1, low ? .13 : Math.max(slow, .5)); if (this.songGain) to(this.songGain.gain, low ? .5 : 1, low ? .12 : .4);
  }
  // Hidden: fade, then sleep. Seen again: wake where it was. The audio clock stands still meanwhile, so nothing piles up.
  #hide() { this.songs.hold(true); this.hushed = true; this.#levels(.03); clearTimeout(this.timer); this.timer = setTimeout(() => { if (document.hidden) this.ctx.suspend(); }, 200); }
  #wake() { clearTimeout(this.timer); this.hushed = false; if (this.idle < 6 || this.songs.playing) this.ctx.resume(); else this.hushed = true; this.#levels(.25); if (this.on) this.songs.hold(false); }
  /** The music lets go and only a little water stays: at the end of a row, or in a story that wants silence. It stays away for two seconds, so calling this at every stroke keeps it away. */
  quiet() { if (!this.ctx || this.stillUntil > this.ctx.currentTime + 1.6) return; this.stillUntil = this.ctx.currentTime + 2; this.band.quiet(this.ctx.currentTime); this.#flow(420, .55, 1.2); }
  /** Not a sound for so many seconds: no music, no air, no oars, no echo of what was, whatever anybody asks for. Only for the one moment in the story that needs it. */
  still(seconds) { if (!this.ctx) return; const t = this.ctx.currentTime; this.nothing = t + seconds; this.stillUntil = Math.max(this.stillUntil, this.nothing); this.waits.length = 0; this.band.quiet(t); this.hum(0, .06); for (const [name, b] of this.beds) if (b.src) this.#set(name, b, .22); this.halls.gain.setTargetAtTime(0, t, .22); }
  #stir() { if (!this.nothing) return; const t = this.ctx.currentTime; this.nothing = 0; for (const [name, b] of this.beds) if (b.src) this.#set(name, b, 1.2); this.halls.gain.setTargetAtTime(1, t, .1); }
  get #plays() { return this.mode === "full" && this.ctx.currentTime >= this.stillUntil; }
  /** No pull for a while. The water settles; the music has its own patience, because in some worlds resting is the point. */
  rest() { if (this.ctx) this.#flow(420, .55, 1.2); }
  duck(on) { this.ducked = on; if (this.band) this.band.under = on; this.#levels(.3); for (const [name, b] of this.beds) if (b.src) this.#set(name, b, on ? .2 : 1); }
  /** The clock of the sound, in seconds; and how much later than that something is heard: a headset without a wire can take a fifth of a second. */
  get clock() { return this.ctx?.currentTime; }
  get late() { const l = this.given ? 0 : this.ctx?.outputLatency; return l > 0 ? Math.min(.4, l) : 0; }
  /** Something spoken (a decoded buffer), after so many seconds, from so many seconds into it. In the game's own music it stands in the same room as the instruments. Returns what stops it. done: called when it has been said, or stopped. */
  speak(buffer, after = 0, done = () => {}, from = 0) {
    const c = this.ctx; if (!c || !this.speaks) return null; const src = c.createBufferSource(), g = c.createGain(), t = c.currentTime; src.buffer = buffer; src.connect(g).connect(this.mouth);
    if (this.mode === "full" && this.band) { const wet = c.createGain(); wet.gain.value = WET; g.connect(wet).connect(this.band.near); }
    src.onended = done; src.start(t + after, from); return () => { const n = c.currentTime; g.gain.setTargetAtTime(0, n, .012); src.stop(n + .15); };        // never cut off in the middle of a wave
  }
  /** The music leans back for a moment, because something else matters more. */
  #lean([to, seconds]) { const until = this.ctx.currentTime + seconds; if (this.band.ending || this.leans && this.leans.to < to && this.leans.until > until - 1) return; this.leans = { to, until }; this.band.lean(to, this.ctx.currentTime, .14); }

  // ---- the world
  /** Which world this is, and how far into it (0 to 1). */
  world(id, progress = 0) {
    if (!SCORES[id]) return; if (id === "river" && progress < 0) id = "home"; const same = id === this.place, { then } = SCORES[id]; this.bare = false; if (this.ctx) { this.#stir(); this.leans = null; this.band.lean(1, this.ctx.currentTime, .3); } this.place = id; this.home = false; this.progress = clamp(progress); this.hum(0); const was = this.id; this.id = then && progress > then.at ? then.id : id; this.oars = SCORES[this.id].oars; this.waits.length = 0; this.life = []; if (!this.ctx) return;
    this.band.progress = this.progress; if (!same || was !== this.id) this.band.enter(this.id); this.#stock(); this.#ground(); this.#levels(1);
  }
  /** Some worlds have a second score: another music from a certain moment on. */
  #then() { const { then } = SCORES[this.id]; this.id = then.id; this.oars = SCORES[this.id].oars; this.life = []; this.band.enter(this.id); this.#ground(); this.#levels(1); }
  /** Something that goes on: one loop, only there while it can be heard. With seconds it passes, and what was there before comes back. */
  #bed(name, level, seconds = 0) {
    let b = this.beds.get(name); const t = this.ctx.currentTime; if (!b) { if (level <= 0) return; this.beds.set(name, b = { level: 0, stays: 0, until: Infinity, src: null, gain: null }); }
    if (seconds) { b.level = Math.max(level, b.stays); b.until = t + seconds; } else { b.stays = level; if (b.until === Infinity || level > b.level) { b.level = level; b.until = level > 0 ? Infinity : t; } }
    if (b.src) this.#set(name, b, .6); else this.#roll(name, b);
  }
  #set(name, b, slow) { b.gain.gain.setTargetAtTime((this.nothing ? 0 : this.ducked ? Math.min(b.level, Math.max(LOUDEST, SCORES[this.id].bedLevel)) : b.level) * (LIDDED.has(name) ? this.tide : 1) * (name === "hull" ? .30 + .85 * clamp(this.speed / 4.2) : 1), this.ctx.currentTime, slow); if (name === "hull") b.src.playbackRate.setTargetAtTime(.82 + .07 * Math.min(5, this.speed), this.ctx.currentTime, slow); }
  #roll(name, b) { if (this.mode === "silent" || !this.shelf.find(name, 0)) return; const c = this.ctx, t = c.currentTime; b.src = c.createBufferSource(); b.src.buffer = this.shelf.buffer; b.src.loop = true; b.gain = c.createGain(); b.gain.gain.setValueAtTime(0, t); this.#set(name, b, .8); b.src.connect(b.gain).connect(LIDDED.has(name) ? this.bedLid : this.fx); b.src.start(t, Math.random() * 5); }
  #ground() { const s = SCORES[this.id], own = this.mode === "own" ? .75 : 1; for (const [name, b] of this.beds) if (name !== s.bed && name !== s.near && !(name === "hull" && s.hull)) { b.stays = 0; b.until = Math.min(b.until, this.ctx.currentTime); } this.#bed(s.bed, s.bedLevel * own); if (s.near) this.#bed(s.near, s.nearLevel * own); if (s.hull) this.#bed("hull", s.hull * own); }
  #flow(hz, level, slow) { const t = this.ctx.currentTime; this.bedLid.frequency.setTargetAtTime(hz, t, slow); this.tide = level; for (const [name, b] of this.beds) if (b.src && LIDDED.has(name)) this.#set(name, b, slow); }

  // ---- the stroke
  /** The pull. strength: 0 to 1. */
  drive(strength = .6) {
    this.kick = .5 + .5 * strength; if (!this.awake) return;
    this.play("drive", strength); this.#flow(900 + 900 * strength, .9 + .7 * strength, .28); if (this.#plays) this.band.drive(clamp(strength), this.ctx.currentTime + .01);
  }
  recovery() { if (!this.awake) return; this.play("recovery"); this.#flow(620, .8, .8); if (this.#plays) this.band.recovery(this.ctx.currentTime); }
  /** The stroke has been judged: { clean, streak }. */
  graded({ clean, streak }) { this.streak = streak; if (clean) this.clean(streak); else { this.play("uneven"); this.band?.uneven(streak); } }
  clean(streak) { this.streak = streak; if (this.awake && this.#plays) this.band.clean(streak, this.ctx.currentTime + .02); }

  // ---- effects
  get able() { return !!this.ctx && this.mode !== "silent" && this.on; }
  /** Asleep, as behind another app, the audio clock stands still: whatever is started then would all sound at once on waking. */
  get awake() { return this.able && !this.hushed; }
  /** Any effect by name (sound.names), as strong as 0 to 1. n: which one of a row, where that matters. A name nobody knows does nothing. */
  play(name, strength = 1, n = 0) {
    if (name === "clean") return this.clean(this.streak); if (name === "hum") return this.hum(strength);
    const e = effect(name), k = clamp(+strength || 0); if (!e || !this.awake || !k) return; const t = this.ctx.currentTime; if (t < this.nothing || (this.bare && ROWS.has(name) && !OARED.has(name))) return; const own = this.mode === "own";
    if (e.stays) { this.#bed(e.stays, (own ? e.own : e.level) * k, 3.5); return; }
    if (name === "step" || name === "done") { this.waits.push([name, k, n, t + HOLD]); return; } if (!ROWS.has(name)) this.answered = t;
    if (e.gap && t - (this.last[name] ?? -9) < e.gap) return; this.last[name] = t; if (SCORES[this.id].then?.on === name) this.#then();
    this.#sound(e, k, n);
  }
  #sound(e, k, n) { if (e.lean && this.mode === "full") this.#lean(e.lean); (this.mode === "own" && e.own || e.full)(this, k, n); }
  /** The row's own answer to a step. When the world has one too, a bell or a cheer, this one steps back. */
  #answer(t) { while (this.waits.length && t >= this.waits[0][3]) { const [name, k, n, at] = this.waits.shift(); if (this.awake && t - at < .5) this.#sound(effect(name), Math.abs(at - HOLD - this.answered) < .05 ? k * (name === "step" ? .35 : .55) : k, n); } }
  /** Something that goes on as long as you want: "waterfall", "crowd", "wind", "rain" or "hooves", 0 to 1. Call it as often as you like. */
  near(name, strength) { const e = effect(name); if (!e?.stays || !this.able) return; const level = (this.mode === "own" ? e.own : e.level) * clamp(+strength || 0), b = this.beds.get(e.stays); if (b ? Math.abs(b.stays - level) < .008 && (level > 0 || !b.stays) : !level) return; this.#bed(e.stays, level); }
  tone(on, which, low, level, after = 0, seat = 1, wet = 1) {
    const s = SCORES[this.id]; on = s.dress?.[on] ?? on; if (!on) return; const notes = pool(s, this.band.steps, low, low + 40), n = which < 0 ? this.band.root(low) : notes[Math.min(which, notes.length - 1)]; if (n !== undefined) this.band.note(on, n, level * (s.soft ?? 1), this.ctx.currentTime + .005 + after, seat, wet, true);
  }
  /** Bells have a minor third in them. So they ring where that is in the key: on a note of the chord if there is one. */
  toll(on, which, low, level, after = 0, seat = 1, wet = 3) {
    const s = SCORES[this.id], ok = allowed(s), fits = n => ok.has((n + 3) % 12) && ok.has((n + 7) % 12); let notes = pool(s, this.band.steps, low, low + 30).filter(fits); if (notes.length < 3) notes = pool(s, [0, 1, 2, 3, 4, 5, 6], low, low + 24).filter(fits); this.band.note(on, notes[Math.max(0, which) % notes.length], level, this.ctx.currentTime + .005 + after, seat, wet, true);
  }
  tune(on, which, level, after = 0, seat = 1, wet = 3, up = 0) { const s = SCORES[this.id], most = s.theme || 2; this.band.note(on, pitch(s, THEME[Math.max(0, which) % most], s.herRoot) + up, level, this.ctx.currentTime + .005 + after, seat, wet, true); }
  rung(on, step, root, level, after = 0, seat = 1, wet = 3) { this.band.note(on, pitch(SCORES[this.id], step, root), level, this.ctx.currentTime + .005 + after, seat, wet, true); }
  hit(name, level, after = 0, wet = 0, speed = 1) {
    const kit = this.shelf.kits.get(name), c = this.ctx; if (!kit) { this.shelf.want([name]); return; } if (this.band.live > 60 && level < .1) return;
    let v = Math.floor(Math.random() * kit.length); if (kit.length > 1 && v === this.kinds[name]) v = (v + 1) % kit.length; this.kinds[name] = v; this.shelf.find(name, v);        // never the same one twice in a row, and never at quite the same speed
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = this.shelf.buffer; src.playbackRate.value = speed * (.965 + .07 * Math.random()); g.gain.value = level; src.connect(g).connect(this.fx);
    if (this.mode === "full") { if (wet & 1) g.connect(this.band.near); if (wet & 2) g.connect(this.band.far); } src.strip = g; src.onended = this.band.ended; this.band.live += 2; src.start(c.currentTime + .003 + after);
  }
  /** Her hum: one pure tone, as strong as 0 to 1. It stays until you change it. */
  hum(x, slow = .35) {
    x = this.asked = clamp(+x || 0); if (this.mode !== "full") x = 0; if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    if (!this.hummer) { if (!x) return; const o = c.createOscillator(), g = c.createGain(), slow = c.createOscillator(), bend = c.createGain(), breath = c.createGain(); o.setPeriodicWave(c.createPeriodicWave(new Float32Array(5), Float32Array.of(0, 1, .07, .022, .008), { disableNormalization: true })); o.frequency.value = 440; slow.frequency.value = .19; bend.gain.value = 1.4; breath.gain.value = .003; slow.connect(bend).connect(o.frequency); slow.connect(breath).connect(g.gain); g.gain.value = 0; o.connect(g).connect(this.music); g.connect(this.band.far); o.start(); slow.start(); this.hummer = { o, g, slow, breath, was: 0 }; }
    if (Math.abs(x - this.hummer.was) > .015 || !x) { this.hummer.was = x; this.hummer.g.gain.setTargetAtTime(.045 * x ** 1.4, t, slow); this.hummer.breath.gain.setTargetAtTime(.010 * x ** 1.4, t, slow); if (!x) { this.hummer.o.stop(t + 3); this.hummer.slow.stop(t + 3); this.hummer = null; } }
  }
  /** The end of the story: her theme, whole for the first time. Only once, however often it is asked for. */
  finale(pace) { if (this.home || !this.able) return; this.home = true; this.#stir(); this.id = this.place = "home"; this.oars = "water"; this.life = []; this.#ground(); if (this.mode === "full") { this.leans = null; this.band.lean(1, this.ctx.currentTime, .1); this.band.finale(this.ctx.currentTime, pace); } }

  // the names the game itself calls them by
  crystal(n = 0) { this.play("crystal", 1, n); }
  ready() { this.play("ready"); }
  power() { this.play("big"); }
  missed() { this.play("missed"); }
  big(n = 1) { this.play("pull", 1, n); }
  boost() { this.play("boost"); }
  step(got, n) { this.play("step", 1, got); }
  arrive() { this.play("mark"); }

  // ---- the player's own songs
  #listen(element) { if (!this.ctx) this.#build(); const c = this.ctx, from = c.createMediaElementSource(element); this.songGain = c.createGain(); this.ear = c.createAnalyser(); this.ear.fftSize = 1024; this.ear.smoothingTimeConstant = .35; this.bins = new Uint8Array(this.ear.frequencyBinCount); from.connect(this.songGain).connect(c.destination); from.connect(this.ear); }

  /** What can be heard here now and then: an owl, a fish, ice that settles. */
  #live(t) {
    const all = SCORES[this.id].life ?? []; if (this.life.length !== all.length) { this.life = all.map(l => t + l[2] * (.3 + .7 * Math.random())); return; }
    for (let i = 0; i < all.length; i++) { const [name, k, gap] = all[i]; if (t < this.life[i]) continue; this.life[i] = t + gap * (.5 + Math.random()); const was = this.answered; if (!this.leans && !this.ducked && t > this.stillUntil) this.play(name, k * (.6 + .4 * Math.random()), Math.floor(Math.random() * 6)); this.answered = was; }
  }

  /** Once per frame, in the menu too. play: the rules while a row is on, null otherwise. progress: how far through the world, 0 to 1. speed: metres a second. */
  tick(dt, play = null, progress = this.progress, speed = play ? 3.5 : 0) {
    this.idle = play || this.ducked ? 0 : this.idle + dt; this.progress = progress;
    if (!!play !== this.rowing) { this.rowing = !!play; if (play && this.mode === "own") this.songs.play(); else if (!play) this.songs.pause(); }
    const own = this.mode === "own", c = this.ctx;
    if (own && this.songs.playing && this.ear) { this.ear.getByteFrequencyData(this.bins); this.pulse.hear(this.bins, c.sampleRate / 1024, dt); } else { const b = this.band, music = b && this.mode === "full"; this.pulse.feel(play ? (music ? .15 + .85 * b.heat : .2 + .8 * Math.min(1, this.streak / 20)) * (play.resting > 6 ? .2 : 1) : 0, Math.max(this.kick, music ? b.pulse * .8 : 0), dt); this.kick = 0; }
    if (!c) return; const t = c.currentTime;
    if (!this.given) {
      const off = (this.idle > 6 || this.mode === "silent") && !this.songs.playing; this.off = off ? this.off + dt : 0;
      if (off && !this.hushed) { this.hushed = true; this.#levels(.3); }
      if (this.off > 2 && c.state === "running") c.suspend();        // between rows, and when silent, the phone's sound is free
      else if (this.idle === 0 && c.state !== "running" && this.mode !== "silent" && !globalThis.document?.hidden && (this.woke += dt) > 1) { this.woke = 0; c.resume()?.catch?.(() => {}); }       // a call or an alarm may have stopped it
    }
    const b = this.band; b.progress = progress; b.rushed = !!play && play.boost > 0; b.boostLeft = play?.boost ?? 0; this.speed += (speed - this.speed) * Math.min(1, dt * 1.5); if (this.waits.length) this.#answer(t); if (play) b.streak = play.streak; if (this.mode === "full") b.tick(t, dt);
    if (t < this.checked) return; this.checked = t + .25;
    if (this.nothing && t >= this.nothing) this.#stir();
    if (this.leans && t > this.leans.until) { this.leans = null; this.band.lean(1, t, .9); }
    if (SCORES[this.id].then && progress > SCORES[this.id].then.at + .004) this.#then(); if (play && this.awake) this.#live(t);
    const h = this.beds.get("hull"); if (h?.src) this.#set("hull", h, .5);
    for (const [name, bed] of this.beds) {
      if (t >= bed.until) { if (bed.stays > 0) { bed.level = bed.stays; bed.until = Infinity; if (bed.src) this.#set(name, bed, 1.2); } else { if (bed.src) { bed.gain.gain.setTargetAtTime(0, t, .9); bed.src.stop(t + 6); } this.beds.delete(name); continue; } }
      if (!bed.src) this.#roll(name, bed);
    }
  }
}
