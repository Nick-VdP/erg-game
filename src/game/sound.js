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
import { EXTRA, NAMES, NEEDS, effect, oarsOf } from "./sound/effects.js";
import { Pulse } from "./sound/pulse.js";
import { SCORES, pool } from "./sound/scores.js";
import { MODES, Settings } from "./sound/settings.js";
import { Songs } from "./sound/songs.js";

export class Sound {
  /** context: only for tests, which render to a file instead of a loudspeaker. */
  constructor({ store, context, songs } = {}) {
    this.settings = new Settings(store); this.songs = new Songs(this.settings, songs); this.given = context ?? null; this.ctx = null; this.on = true; this.pulse = new Pulse(); this.id = "river"; this.progress = 0; this.oars = "water";
    this.beds = new Map(); this.tide = .55; this.last = {}; this.idle = 0; this.rowing = false; this.ducked = false; this.hushed = false; this.count = 0; this.woke = 0; this.kick = 0; this.streak = 0; this.checked = 0; this.stillUntil = 0; this.off = 0;
    this.songs.oncreate = e => this.#listen(e);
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
    if (id !== "silent" && this.rowing) this.start(); this.#session(); this.#levels(.25); this.#stock();
  }
  /** 0 to 1. Only the game: Spotify keeps its own. */
  get volume() { return this.settings.volume; }
  set volume(v) { if (!Number.isFinite(+v)) return; this.settings.volume = clamp(+v); this.settings.keep(); this.#levels(.05); }
  /** The switch for the spoken voice. Kept apart for each mode: on with the game's music, off at first over the player's own. Lines are always shown. */
  get speech() { return this.mode !== "silent" && this.settings.speech[this.mode]; }
  set speech(on) { if (this.mode === "silent") return; this.settings.speech[this.mode] = !!on; this.settings.keep(); }
  get speaks() { return this.on && this.speech && this.volume > 0; }
  /** For a plain link. app opens Spotify on Android (or its website if it is not there), web works everywhere. */
  get spotify() { const web = "https://open.spotify.com/", app = `intent://open.spotify.com/#Intent;scheme=https;package=com.spotify.music;S.browser_fallback_url=${encodeURIComponent(web)};end`; return { web, app, href: /Android/i.test(globalThis.navigator?.userAgent || "") ? app : web }; }
  /** On and off for now, without changing the settings. */
  toggle() { this.on = !this.on; this.#levels(.05); if (!this.on) this.songs.hold(true); else this.songs.hold(false); return this.on; }
  /** Songs from a file picker (a FileList). They play during the rows from now on, one after another; see sound.songs. Returns how many were songs. */
  addSongs(files) { const n = this.songs.add(files); if (n) { this.mode = "own"; if (this.rowing && !this.songs.playing) this.songs.play(); } return n; }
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
  /** Where the system knows sessions (not Chrome yet): say that this may be mixed with other sound. */
  #session() { const a = globalThis.navigator?.audioSession; if (a) try { a.type = this.mode === "own" && !this.songs.count ? "ambient" : "playback"; } catch { /* only a wish */ } }
  #build() {
    const c = this.ctx = this.given ?? new AudioContext({ latencyHint: "balanced" });
    const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // the end of the line: a gentle press, then a curve that cannot go above -1 dB, whatever comes
    const curve = new Float32Array(4097); for (let i = 0; i < curve.length; i++) { const x = (i / 2048 - 1) * 1.6, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .19 * Math.tanh((a - .7) / .19)); }
    const lid = c.createWaveShaper(); lid.curve = curve; lid.connect(c.destination); const after = gain(.4, lid), press = c.createDynamicsCompressor(); press.threshold.value = -12; press.knee.value = 10; press.ratio.value = 6; press.attack.value = .004; press.release.value = .22; press.connect(after);
    this.master = gain(0, press); this.music = gain(0, this.master); this.fx = gain(1, this.master);
    this.bedLid = c.createBiquadFilter(); this.bedLid.type = "lowpass"; this.bedLid.frequency.value = 700; this.bedLid.Q.value = .3; this.bedLid.connect(this.fx);
    const near = gain(.3), far = gain(.2); this.shelf = new Shelf(c);
    this.rooms = [near, far].map(from => { const r = c.createConvolver(); r.normalize = false; from.connect(r).connect(this.music); return r; });
    this.shelf.onroom = (at, b) => { this.rooms[at].buffer = b; };
    this.band = new Band(c, this.shelf, this.music, near, far); this.band.progress = this.progress; this.band.enter(this.id); const go = () => { this.#stock(); this.#ground(); }; if (this.given) go(); else setTimeout(go);        // after this tap, when the row has said which world it is
    if (!this.given && globalThis.document) document.addEventListener("visibilitychange", () => (document.hidden ? this.#hide() : this.#wake()));
  }
  /** Has ready what this world and mode need, and lets go of the rest. */
  #stock() {
    if (!this.shelf || this.mode === "silent") return;
    const s = SCORES[this.id], full = this.mode === "full", names = new Set([s.bed, ...oarsOf(this.oars), "tap", "puff", "surge", "dip", ...(full ? [s.near ?? s.bed, ...Band.kits(this.id), ...NEEDS.map(n => s.dress?.[n] ?? n)] : []), ...EXTRA[this.id]]);
    if (full && !this.roomed) { this.roomed = true; this.shelf.room(0, { length: 1.7, dark: 2400, key: 1 }); this.shelf.room(1, { length: 5.2, dark: 3000, early: .2, key: 2 }); }
    this.shelf.keep(names); this.shelf.want(names);
  }
  #levels(slow) {
    if (!this.ctx) return; const t = this.ctx.currentTime, to = (p, v, s = slow) => p.setTargetAtTime(v, t, s), low = this.ducked;
    to(this.master.gain, this.on && !this.hushed && this.mode !== "silent" ? this.volume ** 1.6 * 1.25 : 0); to(this.music.gain, this.mode === "full" ? (low ? .5 : 1) * SCORES[this.id].level : 0, low ? .12 : Math.max(slow, .4)); to(this.fx.gain, low ? .7 : 1); if (this.songGain) to(this.songGain.gain, low ? .5 : 1, low ? .12 : .4);
  }
  // Hidden: fade, then sleep. Seen again: wake where it was. The audio clock stands still meanwhile, so nothing piles up.
  #hide() { this.songs.hold(true); this.hushed = true; this.#levels(.03); clearTimeout(this.timer); this.timer = setTimeout(() => { if (document.hidden) this.ctx.suspend(); }, 200); }
  #wake() { clearTimeout(this.timer); this.hushed = false; if (this.idle < 6 || this.songs.playing) this.ctx.resume(); else this.hushed = true; this.#levels(.25); if (this.on) this.songs.hold(false); }
  /** The music lets go and only a little water stays: at the end of a row, or in a story that wants silence. It stays away for two seconds, so calling this at every stroke keeps it away. */
  quiet() { if (!this.ctx) return; this.stillUntil = this.ctx.currentTime + 2; this.band.quiet(this.ctx.currentTime); this.#flow(420, .55, 1.2); }
  get #plays() { return this.mode === "full" && this.ctx.currentTime >= this.stillUntil; }
  /** No pull for a while. The water settles; the music has its own patience, because in some worlds resting is the point. */
  rest() { if (this.ctx) this.#flow(420, .55, 1.2); }
  duck(on) { this.ducked = on; this.#levels(.3); }

  // ---- the world
  /** Which world this is, and how far into it (0 to 1). */
  world(id, progress = 0) {
    if (!SCORES[id]) return; const same = id === this.id; this.id = id; this.home = false; this.progress = clamp(progress); this.oars = SCORES[id].oars; this.hum(0); if (!this.ctx) return;
    this.band.progress = this.progress; if (!same) this.band.enter(id); this.#stock(); this.#ground(); this.#levels(1);
  }
  /** Something that goes on: one loop, only there while it can be heard. With seconds it passes, and what was there before comes back. */
  #bed(name, level, seconds = 0) {
    let b = this.beds.get(name); const t = this.ctx.currentTime; if (!b) { if (level <= 0) return; this.beds.set(name, b = { level: 0, stays: 0, until: Infinity, src: null, gain: null }); }
    if (seconds) { b.level = Math.max(level, b.stays); b.until = t + seconds; } else { b.stays = level; if (b.until === Infinity || level > b.level) { b.level = level; b.until = level > 0 ? Infinity : t; } }
    if (b.src) this.#set(name, b, .6); else this.#roll(name, b);
  }
  #set(name, b, slow) { b.gain.gain.setTargetAtTime(b.level * (name === SCORES[this.id].bed ? this.tide : 1), this.ctx.currentTime, slow); }
  #roll(name, b) { if (!this.shelf.find(name, 0)) return; const c = this.ctx, t = c.currentTime; b.src = c.createBufferSource(); b.src.buffer = this.shelf.buffer; b.src.loop = true; b.gain = c.createGain(); b.gain.gain.setValueAtTime(0, t); this.#set(name, b, .8); b.src.connect(b.gain).connect(name === SCORES[this.id].bed ? this.bedLid : this.fx); b.src.start(t, Math.random() * 5); }
  #ground() { const s = SCORES[this.id]; for (const [name, b] of this.beds) if (name !== s.bed && name !== s.near) { b.stays = 0; b.until = Math.min(b.until, this.ctx.currentTime); } this.#bed(s.bed, s.bedLevel); if (s.near) this.#bed(s.near, s.nearLevel); }
  #flow(hz, level, slow) { const t = this.ctx.currentTime; this.bedLid.frequency.setTargetAtTime(hz, t, slow); this.tide = level * (this.mode === "own" ? .7 : 1); const b = this.beds.get(SCORES[this.id].bed); if (b?.src) this.#set(SCORES[this.id].bed, b, slow); }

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
    const e = effect(name), k = clamp(+strength || 0); if (!e || !this.awake || !k) return; const t = this.ctx.currentTime, own = this.mode === "own";
    if (e.stays) { this.#bed(e.stays, (own ? e.own : e.level) * k, 3.5); return; }
    if (e.gap && t - (this.last[name] ?? -9) < e.gap) return; this.last[name] = t;
    (own && e.own || e.full)(this, k, n);
  }
  /** Something that goes on as long as you want: "waterfall", "crowd" or "wind", 0 to 1. Call it as often as you like. */
  near(name, strength) { const e = effect(name); if (!e?.stays || !this.able) return; const level = (this.mode === "own" ? e.own : e.level) * clamp(+strength || 0), b = this.beds.get(e.stays); if (b ? Math.abs(b.stays - level) < .008 && (level > 0 || !b.stays) : !level) return; this.#bed(e.stays, level); }
  tone(on, which, low, level, after = 0, seat = 1, wet = 1) {
    const s = SCORES[this.id]; on = s.dress?.[on] ?? on; if (!on) return; const notes = pool(s, this.band.steps, low, low + 40), n = which < 0 ? this.band.root(low) : notes[Math.min(which, notes.length - 1)]; if (n !== undefined) this.band.note(on, n, level * (s.soft ?? 1), this.ctx.currentTime + .005 + after, seat, wet);
  }
  hit(name, level, after = 0, wet = 0, speed = 1) {
    const kit = this.shelf.has(name) || this.shelf.kits.get(name), c = this.ctx; if (!kit) { this.shelf.want([name]); return; }
    this.shelf.find(name, this.count++ % 12); const src = c.createBufferSource(), g = c.createGain(); src.buffer = this.shelf.buffer; src.playbackRate.value = speed; g.gain.value = level; src.connect(g).connect(this.fx);
    if (this.mode === "full") { if (wet & 1) g.connect(this.band.near); if (wet & 2) g.connect(this.band.far); } src.strip = g; src.onended = this.band.ended; this.band.live += 2; src.start(c.currentTime + .003 + after);
  }
  /** Her hum: one pure tone, as strong as 0 to 1. It stays until you change it. */
  hum(x) {
    x = clamp(+x || 0); if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    if (!this.hummer) { if (!x) return; const o = c.createOscillator(), g = c.createGain(), slow = c.createOscillator(), bend = c.createGain(); o.frequency.value = 440; slow.frequency.value = .23; bend.gain.value = 1.4; slow.connect(bend).connect(o.frequency); g.gain.value = 0; o.connect(g).connect(this.music); g.connect(this.band.far); o.start(); slow.start(); this.hummer = { o, g, slow, was: 0 }; }
    if (Math.abs(x - this.hummer.was) > .015 || !x) { this.hummer.was = x; this.hummer.g.gain.setTargetAtTime(.045 * x ** 1.4, t, .35); if (!x) { this.hummer.o.stop(t + 3); this.hummer.slow.stop(t + 3); this.hummer = null; } }
  }
  /** The end of the story: her theme, whole for the first time. Only once, however often it is asked for. */
  finale(pace) { if (this.home || !this.able || this.mode !== "full") return; this.home = true; this.id = "river"; this.oars = "water"; this.band.finale(this.ctx.currentTime, pace); this.#ground(); }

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

  /** Once per frame, in the menu too. play: the rules while a row is on, null otherwise. progress: how far through the world, 0 to 1. */
  tick(dt, play = null, progress = this.progress) {
    this.idle = play ? 0 : this.idle + dt; this.progress = progress;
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
    const b = this.band; b.progress = progress; b.boost = !!play && play.boost > 0; if (play) b.streak = play.streak; if (this.mode === "full") b.tick(t, dt);
    if (t < this.checked) return; this.checked = t + .25;
    for (const [name, bed] of this.beds) {
      if (t >= bed.until) { if (bed.stays > 0) { bed.level = bed.stays; bed.until = Infinity; if (bed.src) this.#set(name, bed, 1.2); } else { if (bed.src) { bed.gain.gain.setTargetAtTime(0, t, .9); bed.src.stop(t + 6); } this.beds.delete(name); continue; } }
      if (!bed.src) this.#roll(name, bed);
    }
  }
}
