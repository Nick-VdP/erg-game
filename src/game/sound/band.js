// The band: plays a world's score (scores.js), one bar for every stroke. The pull is the first beat; what follows is laid
// out over the time your last strokes took, so it always keeps your tempo, and when you stop, nothing new is started.
import { clamp, smooth } from "../maths.js";
import { LINES, SCORES, THEME, lineNote, pitch, pool } from "./scores.js";
import { KIT } from "./make.js";

const LOOK = .13;            // notes are handed to the audio clock this long before they sound
const MOST = 48, BUSY = 22;  // sound nodes for notes: never more than this, and when it is busy the faintest notes stay out
const SLOTS = 72;

/**
 * Forty minutes need light and shade, however well someone rows. So the music goes through these shapes, a minute or so
 * each, in an order that is dealt again every time round. layers: who may play, and how loud (the streak decides whether they do).
 */
const SHAPES = [
  { name: "open", pad: 1, bass: .9, lead: 1, layers: [1, 0, .7, 0, 0, 1] }, { name: "flow", pad: .75, bass: 1, lead: 1, layers: [1.1, 1.1, 0, 1, 0, 0] }, { name: "still", pad: 1, bass: .5, lead: .85, layers: [0, 0, 0, .6, 0, .8] },
  { name: "full", pad: .95, bass: 1.2, lead: 1.1, layers: [1.25, 1.25, 1.1, 1.1, 1.2, 1.1] }, { name: "bare", pad: .16, bass: .7, lead: 1, layers: [.9, .8, 0, .7, 1, 0] }, { name: "low", pad: .9, bass: .9, lead: .85, deep: true, layers: [0, 1, .8, 0, 1, 0] },
];
/** What runs through a boost: up, in thirds, over the top, and a call with its answer. */
const RUNS = [[0, 1, 2, 3, 4, 5, 6, 7], [0, 2, 1, 3, 2, 4, 3, 5], [2, 3, 4, 5, 6, 5, 4, 3], [0, 1, 2, 4, -1, 2, 4, 5]];

/** Instruments, made by the worker when a world first needs them, and thrown away when no world near does. */
export class Shelf {
  constructor(ctx) {
    this.ctx = ctx; this.kits = new Map(); this.asked = new Set(); this.waiting = 0; this.idle = null; this.buffer = null; this.rate = 1; this.onroom = null;
    this.worker = new Worker(new URL("./maker.js", import.meta.url), { type: "module" }); this.worker.onmessage = e => this.#arrived(e.data);
  }
  #ask(message) { this.waiting++; this.worker.postMessage({ rate: this.ctx.sampleRate, ...message }); }
  #arrived({ name, at, channels }) {
    const b = this.ctx.createBuffer(channels.length, channels[0].length, this.ctx.sampleRate); channels.forEach((c, i) => b.copyToChannel(c, i)); this.waiting--;
    if (name === "room") this.onroom?.(at, b); else if (this.asked.has(name)) { if (!this.kits.has(name)) this.kits.set(name, []); this.kits.get(name).push([at, b]); }
    if (!this.waiting) { this.idle?.(); this.idle = null; }
  }
  room(at, options) { this.#ask({ name: "room", at, options }); }
  want(names) { for (const n of names) if (KIT[n] && !this.asked.has(n)) { this.asked.add(n); for (const at of KIT[n].at) this.#ask({ name: n, at }); } }
  keep(names) { for (const n of this.asked) if (!names.has(n)) { this.asked.delete(n); this.kits.delete(n); } }
  settled() { return this.waiting ? new Promise(r => { this.idle = r; }) : Promise.resolve(); }
  has(name) { return this.kits.get(name)?.length === KIT[name]?.at.length; }
  /** Finds the made note nearest to n. Leaves it in this.buffer, and how fast to play it in this.rate. */
  find(name, n) {
    const kit = this.kits.get(name); if (!kit) { this.want([name]); return false; }
    if (KIT[name].free) { this.buffer = kit[n % kit.length][1]; this.rate = 1; return true; }
    let near = 99; for (const [at, b] of kit) if (Math.abs(at - n) < Math.abs(near)) { near = n - at; this.buffer = b; }
    this.rate = 2 ** (near / 12); return Math.abs(near) < 13;
  }
}

/** Long notes that change one by one, and open and close with the stroke. */
class Pad {
  constructor(ctx, shelf, out, sends, band) {
    this.ctx = ctx; this.shelf = shelf; this.band = band; this.voices = []; this.kind = ""; this.on = false;
    this.lid = ctx.createBiquadFilter(); this.lid.type = "lowpass"; this.lid.frequency.value = 500; this.lid.Q.value = .4; this.level = ctx.createGain(); this.level.gain.value = 0; this.lid.connect(this.level).connect(out); for (const s of sends) this.level.connect(s);
  }
  chord(kind, notes, t, slow = .5) {
    if (kind !== this.kind) { this.drop(t, 1.2); this.kind = kind; }
    this.voices = this.voices.filter(v => notes.includes(v.n) || this.#leave(v, t, slow));
    for (const n of notes) {
      if (this.voices.some(v => v.n === n) || !this.shelf.find(kind, n)) continue;
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = this.shelf.buffer; src.loop = true; src.playbackRate.value = this.shelf.rate;
      g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(n < 48 ? .8 : .62, t, slow * 1.1); src.connect(g).connect(this.lid); src.start(t, Math.random() * src.buffer.duration); src.strip = g; src.onended = this.band.ended; this.band.live += 2;
      this.voices.push({ n, src, g });
    }
  }
  #leave(v, t, slow) { v.g.gain.setTargetAtTime(0, t, slow); v.src.stop(t + slow * 6.5); return false; }
  drop(t, slow) { for (const v of this.voices) this.#leave(v, t, slow); this.voices.length = 0; }
  swell(level, hz, t, slow) { this.level.gain.setTargetAtTime(level, t, slow); this.lid.frequency.setTargetAtTime(hz, t, slow); }
}

export class Band {
  constructor(ctx, shelf, music, near, far) {
    this.ctx = ctx; this.shelf = shelf; this.near = near; this.far = far; this.live = 0;
    this.seats = [-.42, 0, .42].map(x => { if (!x) return music; const p = ctx.createStereoPanner(); p.pan.value = x; p.connect(music); return p; });
    this.ended = e => { this.live -= 2; e.target.disconnect(); e.target.strip.disconnect(); };
    this.pad = new Pad(ctx, shelf, music, [near, far], this);
    this.when = new Float64Array(SLOTS); this.what = new Array(SLOTS).fill(null); this.key = new Int16Array(SLOTS); this.loud = new Float32Array(SLOTS); this.seat = new Uint8Array(SLOTS); this.wet = new Uint8Array(SLOTS); this.stays = new Uint8Array(SLOTS);
    this.beat = 2.7; this.at = -99; this.recoveryAt = -99; this.bar = 0; this.heat = 0; this.streak = 0; this.boost = false; this.progress = 0; this.pulse = 0; this.playing = false; this.pulling = false; this.ending = null; this.now = 0;
    this.enter("river");
  }

  // ---- which world
  enter(id) {
    const s = this.score = SCORES[id] || SCORES.river; this.id = SCORES[id] ? id : "river";
    this.clear(); this.way = -1; this.left = 0; this.hold = 0; this.place = 0; this.song = -1; this.due = 9; this.shapes = []; this.shape = SHAPES[0]; this.boosted = 0; this.line = LINES[0]; this.lineAt = 0; this.climbed = 0; this.rung = 0; this.nextRung = 0; this.nextCall = 9; this.sung = this.progress >= s.herFrom;
    this.hers = .115 / (1 + 2 * s.rooms[1]);      // the far room makes long pure tones louder
    this.near.gain.setTargetAtTime(s.rooms[0], this.ctx.currentTime, .8); this.far.gain.setTargetAtTime(s.rooms[1], this.ctx.currentTime, .8);
    this.chord = s.ways[0][0].map(x => pitch(s, x)); this.steps = s.ways[0][0]; this.pools = s.layers.map(() => []); this.picked = s.layers.map(() => 0); this.ladder = pool(s, s.steps, s.low, s.high); this.#tune();
  }
  static kits(id) { const s = SCORES[id]; if (!s) return []; return [s.pad, s.bass, s.lead, s.run, "her", ...s.layers.map(l => l.on), ...(s.whales ? ["whale"] : []), ...(s.groans ? ["groan"] : []), ...(id === "empty" ? ["harp", "strings", "round"] : [])]; }

  // ---- notes
  /** One note, now or at t. wet: 1 sounds in the near room, 2 in the far one, 3 in both. */
  note(name, n, level, t, seat = 1, wet = 1) {
    if (level < .002 || this.live > (level < .09 && name !== "her" && name !== this.score.lead ? BUSY : MOST) || !this.shelf.find(name, n)) return;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = this.shelf.buffer; src.playbackRate.value = this.shelf.rate; g.gain.value = level; src.connect(g).connect(this.seats[seat]);
    if (wet & 1) g.connect(this.near); if (wet & 2) g.connect(this.far);
    src.strip = g; src.onended = this.ended; this.live += 2; src.start(Math.max(t, this.ctx.currentTime));
  }
  /** Puts a note in the bar. It is forgotten if the next pull comes first, unless it stays. */
  later(name, n, level, t, seat, wet, stays = 0) {
    for (let i = 0; i < SLOTS; i++) if (this.what[i] === null) { this.what[i] = name; this.when[i] = t; this.key[i] = n; this.loud[i] = level; this.seat[i] = seat; this.wet[i] = wet; this.stays[i] = stays; return; }
  }
  clear(all = true) { for (let i = 0; i < SLOTS; i++) if (all || !this.stays[i]) this.what[i] = null; }
  #flush(now) {
    for (let i = 0; i < SLOTS; i++) {
      if (this.what[i] === null || this.when[i] > now + LOOK) continue;
      if (this.when[i] > now - .2) { this.note(this.what[i], this.key[i], this.loud[i], this.when[i], this.seat[i], this.wet[i]); this.pulse = Math.max(this.pulse, .35 + Math.min(.4, this.loud[i])); }
      this.what[i] = null;
    }
  }

  // ---- harmony and form
  /** The chord as it stands: long notes, and the notes each layer may pick from. */
  #tune() { const s = this.score; s.layers.forEach((l, i) => { if (l.free) return; const low = l.root ? this.root(l.low) : l.low; this.pools[i] = pool(s, this.steps, low, low + 38); }); }
  /** The root of the chord that is sounding, at or just above low. */
  root(low) { const s = this.score; let n = pitch(s, s.thin ? Math.min(...this.steps) : this.steps[0]); while (n >= low + 12) n -= 12; while (n < low) n += 12; return n; }
  #turn(steps, t) {
    const s = this.score, many = s.thin ? Math.max(1, Math.round(steps.length * (1 - this.progress) ** .75)) : steps.length;
    this.steps = steps; this.chord = steps.map(x => pitch(s, x)); this.#tune(); this.pad.chord(s.pad, this.chord.slice(0, many), t, clamp(s.hold * this.beat * .08, .2, .42));
  }
  /** Every so often everything is dealt again: another shape, another progression, other patterns. */
  #deal() {
    const s = this.score, other = (n, not) => (n < 2 ? 0 : (not + 1 + Math.floor(Math.random() * (n - 1))) % n);
    const first = this.way < 0; this.way = first ? 0 : other(s.ways.length, this.way); this.place = 0; this.hold = 0; this.left = s.ways[this.way].length * Math.min(s.hold, 4) * (s.hold > 1 ? 2 : 4);
    s.layers.forEach((l, i) => { this.picked[i] = other(l.patterns.length, this.picked[i]); });
    if (first) return;
    if (!this.shapes.length) { this.shapes = SHAPES.filter(x => x !== this.shape).sort(() => Math.random() - .5); this.shapes.push(this.shape); }
    this.shape = this.shapes.shift();
    this.line = LINES[Math.floor(Math.random() * LINES.length)];
  }

  /** How much of the long notes this shape leaves. Where they are nearly all there is, they stay. */
  get held() { const s = this.score; return s.thin || !s.layers.length ? 1 : this.shape.pad; }

  // ---- the stroke
  /** The pull. k: how strong, 0 to 1. */
  drive(k, t) {
    const s = this.score, gap = t - this.at; if (gap > 1 && gap < 12) this.beat += (clamp(gap, 1.5, 6.5) - this.beat) * .4;
    this.at = t; this.bar++; this.pulling = true; this.rung = 0; this.foot = this.bar % 3; if (this.ending) return; this.clear(false);
    this.playing = true;
    const want = this.boost ? 1 : (.16 + .8 * (1 - Math.exp(-this.streak / 9))); this.heat += clamp(want - this.heat, -.16, this.boost ? .4 : .12);
    if (this.song < 0) {
      if (s.theme && this.streak >= 5 && this.due <= 0 && !(s.thin && this.progress > .8)) { this.song = 0; this.sung = this.progress >= s.herFrom; } else { if (--this.left <= 0) this.#deal(); if (--this.hold <= 0) { const way = s.ways[this.way]; this.#turn(way[this.place++ % way.length], t); this.hold = s.hold; } }
    }
    if (this.song >= 0) this.#turn(s.under[this.song >> 1], t);
    if (!this.pad.voices.length) this.#turn(this.steps, t);
    const { shape } = this; if (!this.boost) this.boosted = 0;
    this.pad.swell(s.padLevel * this.held * (.86 + .3 * k) * (.7 + .3 * this.heat), s.shade[1] * (.7 + .4 * k) * (1 + .25 * this.heat), t, .32);
    // the weight of the pull: the lowest note leans in with it
    const weight = s.thin ? clamp(1 - this.progress * 1.6) : 1, full = (.7 + .3 * this.heat) * shape.bass;
    this.note(s.bass, this.root(33), s.bassLevel * (.45 + .7 * k) * weight * full, t, 1, s.wet ?? 1);
    s.layers.forEach((l, i) => {
      const mask = this.boost && i < 2 ? Math.max(.75, shape.layers[i]) : shape.layers[i] ?? 0, here = smooth(l.from, l.from + .14, this.heat) * (s.layers.length > 1 ? mask : 1) * (this.song >= 0 && i ? .45 : 1) * (this.boost && i > 1 && !l.free ? 0 : 1) * (s.thin ? clamp(1.1 - this.progress * 1.5) : 1); if (here < .05 || this.bar % (l.every ?? 1)) return;
      const p = l.patterns[this.picked[i]], notes = this.pools[i];
      for (let j = 0; j < p.length; j++) {
        if (p[j] === ".") continue;
        const at = (j / p.length) ** (l.ease ?? 1), n = l.free ? +p[j] : notes[Math.min(+p[j], notes.length - 1)]; if (n === undefined) continue;
        this.later(l.on, n, l.level * here * (j ? .74 + Math.random() * .26 : 1) * (at < .3 ? 1.08 : .94), t + at * this.beat + (j ? Math.random() * .012 : 0), l.seat, l.wet ?? 1);
      }
    });
    if (this.boost) {        // a run that climbs with the pull, and a soft drum. Boosts are half of a good row, so not more than that
      const notes = pool(s, this.steps, 60, 100);
      const n = this.boosted++, run = RUNS[(n >> 2) % RUNS.length];
      if (n < 3 || n % 2 === 0) for (let j = 0; j < 8; j++) if (run[j] >= 0) this.later(s.run, notes[Math.min(notes.length - 1, run[j])], .085 * (1 - j * .07), t + j / 16 * this.beat, j % 2 * 2, 1);
      this.later("drum", 0, .19, t, 1, 1); this.later("drum", 1, .12, t + this.beat * .5, 1, 1);
    }
  }
  recovery(t) { const s = this.score; this.pulling = false; this.recoveryAt = t; this.nextRung = t + 1.25; if (!this.ending) this.pad.swell(s.padLevel * this.held * .62, s.shade[0] * (1 + .3 * this.heat), t + .1, .95); }
  /** A clean stroke is the next note of the line, or of her theme when it is time for that. */
  clean(streak, t) {
    const s = this.score; this.streak = streak; if (this.ending) return; this.due--;
    if (this.song >= 0) {
      const root = s.herRoot;
      for (const [i, late] of [[this.song, 0], [this.song + 1, .37 * this.beat]]) if (i < s.theme) {
        const n = pitch(s, THEME[i], root);
        if (this.sung) { this.later("her", n, this.hers, t + late, 1, 3); this.later(s.lead, n >= 72 ? n - 12 : n, s.leadLevel * .6, t + late, 2, s.wet ?? 1); } else this.later(s.lead, n, s.leadLevel, t + late, 1, s.wet ?? 1);
      }
      this.song += 2; if (this.song >= s.theme) { this.song = -1; this.due = streak > 25 ? 16 + Math.floor(Math.random() * 6) : 22 + Math.floor(Math.random() * 9); this.hold = 0; this.lineAt = 0; }
      return;
    }
    if (s.thin && this.progress > .55 && streak % 2 && this.progress < .97) return;
    const climb = this.shape.deep && !s.thin ? 0 : Math.min(3, Math.floor(streak / 7)), n = s.thin && this.progress > .93 ? this.chord[0] + 12 : lineNote(this.ladder, this.chord, this.line, this.lineAt, climb);
    this.lineAt++; this.note(s.lead, n, s.leadLevel * this.shape.lead * (.7 + .22 * this.heat + Math.random() * .08), t, 1, s.wet ?? 1);
    if (this.heat > .5 && this.lineAt % 3 === 2 && s.layers.length && !s.thin) this.later(s.lead, lineNote(this.ladder, this.chord, this.line, this.lineAt, climb), s.leadLevel * .5, t + .31 * this.beat, 2, s.wet ?? 1);
  }
  /** Not clean: no blame. The line lets go and begins again lower down. */
  uneven(streak) { this.streak = streak; this.lineAt = 0; if (this.song >= 0 && streak < 2) { this.song = -1; this.due = 8; } }
  quiet(t) { this.clear(false); this.playing = false; this.heat = 0; this.pad.drop(t, 1.3); this.pad.swell(0, this.score.shade[0], t, 1.6); }

  // ---- the end of the story: her whole theme, for the first and only time
  finale(t, pace = 1.18) { this.clear(); this.enter("river"); this.ending = { i: 0, pace, next: t + .6, chords: [[0, 4, 7, 9], [-3, 1, 4, 6], [-2, 2, 4, 7], [-4, 0, 2, 5]] }; this.playing = true; }
  #end(now) {
    const e = this.ending, s = this.score; if (now < e.next - LOOK) return;
    const t = e.next, i = e.i++, slow = e.pace;
    if (i < 8) {
      if (i % 2 === 0) { this.#turn(e.chords[i >> 1], t); this.pad.swell(s.padLevel * (.7 + i * .06), 900 + i * 130, t, .6); this.note("round", this.root(33), .07 + i * .008, t); }
      const n = pitch(s, THEME[i], 62); this.note("her", n + 12, .06 + i * .003, t, 1, 3); this.note("harp", n, .13 + i * .008, t, 0, 3); if (i > 3) this.note("harp", n - 12, .09, t + .02, 2, 3);
      e.next += slow * (i === 3 ? 2 : i === 6 ? 1.35 : i === 5 ? 1.12 : 1);
    } else if (i === 8) { this.#turn([0, 4, 7, 9, 11], t); this.note("round", 38, .14, t); [50, 57, 62, 66, 69, 74, 78, 81].forEach((n, j) => this.note("harp", n, .13 - j * .008, t + .5 + j * .14, j % 3, 3)); e.next = t + 5; } else if (i === 9) { this.pad.swell(s.padLevel * .5, 700, t, 3); this.note("her", 74, .055, t, 1, 3); e.next = t + 5; } else { this.ending = null; this.quiet(t); }
  }

  /** Once per frame. now is the audio clock. */
  tick(now, dt) {
    this.now = now; const s = this.score; this.#flush(now); this.pulse *= Math.exp(-dt / .28);
    if (this.ending) { this.#end(now); return; }
    if (!this.playing) return;
    if (now - this.at > Math.max(s.patience, this.beat * 1.7)) { this.quiet(now); return; }
    // she starts to sing by herself at a certain place in the story
    if (!this.sung && this.progress >= s.herFrom && !this.pulling) { this.sung = true; for (let i = 0; i < s.theme; i++) this.later("her", pitch(s, THEME[i], s.herRoot), .11, now + .4 + i * .62, 1, 3, 1); }
    // resting in the storm: one tone above the other, for as long as she lifts you
    if (s.rise && !this.pulling && now > this.nextRung - LOOK && this.rung < 11) { this.note("her", pitch(s, [0, 2, 3, 4, 6][(this.rung + this.foot) % 5] + 7 * Math.floor((this.rung + this.foot) / 5), 62), .03 + .005 * Math.min(8, this.rung), this.nextRung, this.rung % 3, 3); this.nextRung += .62; this.rung++; this.pad.swell(s.padLevel * (.8 + .05 * this.rung), s.shade[0] * (1.2 + .16 * this.rung), now, .6); }
    if (s.whales || s.groans) { this.nextCall -= dt; if (this.nextCall < 0) { this.nextCall = (s.whales || s.groans) * (.7 + Math.random() * .7); this.note(s.whales ? "whale" : "groan", Math.floor(Math.random() * 3), s.whales ? .075 : .11, now + .05, Math.floor(Math.random() * 3), 2); } }
  }
}
