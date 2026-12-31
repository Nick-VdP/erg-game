// The band: plays a world's score (scores.js), one bar for every stroke. The pull is the first beat; what follows is laid
// out over the time your last strokes took, so it always keeps your tempo, and when you stop, nothing new is started.
import { clamp, lerp, smooth } from "../maths.js";
import { LINES, SCORES, THEME, lineNote, pitch, pool } from "./scores.js";
import { KIT } from "./make.js";

const LOOK = .13;            // notes are handed to the audio clock this long before they sound
const MOST = 44, BUSY = 20;  // sound nodes for notes: never more than this, and when it is busy the faintest notes stay out
const SLOTS = 72;

/**
 * Forty minutes need light and shade, however well someone rows. So the music goes through passages of half a minute to a
 * minute: two that carry you, and then a calm one that is nearly nothing, so that the next has somewhere to come from.
 * gain: all of it; pad, bass, lead: parts of it; layers: who may play, and how loud (the streak decides whether they do).
 */
const SHAPES = {
  open: { gain: .95, pad: 1, bass: .9, lead: 1, layers: [1, 0, .7, 0, 0, 1] }, flow: { gain: 1.1, pad: .7, bass: 1, lead: 1, layers: [1.1, 1.1, 0, 1, 0, 0] }, low: { gain: .82, pad: .9, bass: .9, lead: .85, deep: true, layers: [0, 1, .8, 0, 1, 0] },
  bare: { gain: .95, pad: 0, bass: .8, lead: 1, layers: [.9, .8, 0, .7, 1, 0] }, full: { gain: 1.34, pad: 1, bass: 1.2, lead: 1.1, layers: [1.2, 1.2, 1.1, 1.1, 1.2, 1.1] },
  still: { gain: .46, pad: .85, bass: .34, lead: .85, calm: true, layers: [0, 0, 0, 0, 0, 0] },        // long notes, and a word now and then
  alone: { gain: .60, pad: 0, bass: .42, lead: .85, calm: true, layers: [0, 0, 0, 0, 0, 0] },          // one note for a clean stroke, and the water
};
const ARCS = [["open", "flow", "alone"], ["low", "full", "still"], ["bare", "open", "alone"], ["flow", "full", "still"], ["open", "bare", "alone"], ["low", "flow", "still"]];
const CALM = [23, 31], CARRY = [40, 56];       // seconds
const UNDER = .35;             // what is left of everything that runs and beats while somebody tells something (band.under): then long notes carry the music
/** What runs through a boost: up, in thirds, over the top, and a call with its answer. */
const RUNS = [[0, 1, 2, 3, 4, 5, 6, 7], [0, 2, 1, 3, 2, 4, 3, 5], [2, 3, 4, 5, 6, 5, 4, 3], [0, 1, 2, 4, -1, 2, 4, 5]];
const BOOSTS = ["run", "wide", "call", "hymn"];

/** Instruments, made by the worker when a world first needs them, and thrown away when no world near does. */
export class Shelf {
  constructor(ctx) {
    this.ctx = ctx; this.kits = new Map(); this.asked = new Set(); this.waiting = 0; this.idle = null; this.buffer = null; this.rate = 1; this.onroom = null; this.coming = [];
    this.worker = new Worker(new URL("./maker.js", import.meta.url), { type: "module" }); this.worker.onmessage = e => { this.coming.push({ ...e.data, at0: 0, ch: 0, b: null }); if (this.coming.length === 1) this.#take(); };
  }
  #ask(message) { this.waiting++; this.worker.postMessage({ rate: this.ctx.sampleRate, ...message }); }
  /** A long sound is taken over in slices, one per message, so that no picture has to wait for it. */
  #take() {
    const c = this.coming[0], long = c.channels[0].length, SLICE = 131072; c.b ??= this.ctx.createBuffer(c.channels.length, long, this.ctx.sampleRate); c.b.copyToChannel(c.channels[c.ch].subarray(c.at0, c.at0 + SLICE), c.ch, c.at0); if ((c.at0 += SLICE) >= long) { c.at0 = 0; c.ch++; }
    if (c.ch >= c.channels.length) { this.coming.shift(); this.#arrived(c); } if (this.coming.length) { if (this.tick) this.tick.port2.postMessage(0); else { this.tick = new MessageChannel(); this.tick.port1.onmessage = () => this.#take(); this.tick.port2.postMessage(0); } }
  }
  #arrived({ name, at, b }) {
    this.waiting--;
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
    this.ctx = ctx; this.shelf = shelf; this.band = band; this.voices = []; this.kind = ""; this.now = 0;
    this.lid = ctx.createBiquadFilter(); this.lid.type = "lowpass"; this.lid.frequency.value = 500; this.lid.Q.value = .4; this.level = ctx.createGain(); this.level.gain.value = 0; this.lid.connect(this.level).connect(out); for (const s of sends) this.level.connect(s);
  }
  chord(kind, notes, t, slow = .5) {
    if (kind !== this.kind) { this.drop(t, 1.2); this.kind = kind; }
    this.voices = this.voices.filter(v => notes.includes(v.n) || this.#leave(v, t, slow * 1.5));
    for (const n of notes) {
      if (this.voices.some(v => v.n === n) || !this.shelf.find(kind, n)) continue;
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = this.shelf.buffer; src.loop = true; src.playbackRate.value = this.shelf.rate;
      g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(n < 48 ? .8 : .62, t, slow); src.connect(g).connect(this.lid); src.start(t, Math.random() * src.buffer.duration); src.strip = g; src.onended = this.band.ended; this.band.live += 2;
      this.voices.push({ n, src, g });
    }
  }
  #leave(v, t, slow) { v.g.gain.setTargetAtTime(0, t, slow); v.src.stop(t + slow * 5.5); return false; }
  drop(t, slow) { for (const v of this.voices) this.#leave(v, t, slow); this.voices.length = 0; }
  swell(level, hz, t, slow) { this.now = level; this.level.gain.setTargetAtTime(level * this.band.bow, t, slow); this.lid.frequency.setTargetAtTime(hz, t, slow); }
}

export class Band {
  constructor(ctx, shelf, music, near, far) {
    this.ctx = ctx; this.shelf = shelf; this.near = near; this.far = far; this.live = 0;
    this.seats = [-.42, 0, .42].map(x => { if (!x) return music; const p = ctx.createStereoPanner(); p.pan.value = x; p.connect(music); return p; }); this.bow = 1;
    this.ended = e => { this.live -= 2; e.target.disconnect(); e.target.strip.disconnect(); };
    this.pad = new Pad(ctx, shelf, music, [near, far], this);
    this.when = new Float64Array(SLOTS); this.what = new Array(SLOTS).fill(null); this.key = new Int16Array(SLOTS); this.loud = new Float32Array(SLOTS); this.seat = new Uint8Array(SLOTS); this.wet = new Uint8Array(SLOTS); this.stays = new Uint8Array(SLOTS);
    this.beat = 2.7; this.at = -99; this.recoveryAt = -99; this.bar = 0; this.heat = 0; this.streak = 0; this.rushed = this.boost = this.carried = false; this.boostLeft = 0; this.progress = 0; this.pulse = 0; this.playing = false; this.pulling = false; this.ending = null; this.now = 0; this.lift = -1;
    this.enter("river");
  }

  // ---- which world
  enter(id) {
    const s = this.score = SCORES[id] || SCORES.river; this.id = SCORES[id] ? id : "river";
    this.clear(); this.way = -1; this.left = 0; this.hold = 0; this.place = 0; this.song = -1; this.due = 9; this.arcs = []; this.arc = []; this.passage = "open"; this.shape = SHAPES.open; this.boosted = 0; this.line = LINES[0]; this.lineAt = 0; this.rung = 0; this.nextRung = 0; this.nextCall = 9; this.sung = this.progress >= s.herFrom; this.second = false; this.heat = Math.min(this.heat, .25); this.carried = this.boost;        // a new world begins softly, even in the middle of a boost
    this.hers = .115 / (1 + 2 * s.rooms[1]);      // the far room makes long pure tones louder
    this.near.gain.setTargetAtTime(s.rooms[0], this.ctx.currentTime, .8); this.far.gain.setTargetAtTime(s.rooms[1], this.ctx.currentTime, .8);
    this.chord = s.ways[0][0].map(x => pitch(s, x)); this.steps = s.ways[0][0]; this.pools = s.layers.map(() => []); this.picked = s.layers.map(() => 0); this.ladder = pool(s, s.steps, s.low, s.high); this.#tune();
  }
  static kits(id) { const s = SCORES[id]; if (!s) return []; return [s.pad, s.bass, s.lead, ...(s.other ? [s.other[0]] : []), s.run, "her", "drum", ...s.layers.map(l => l.on), ...(s.whales ? ["whale"] : []), ...(s.groans ? ["groan"] : []), ...(id === "empty" ? ["harp", "strings", "round", "glow"] : [])]; }

  /** Leans back (below 1) or up again: the long notes at once, all others from the next one on. What rings goes on ringing. */
  lean(to, t, slow) { if (to === this.bow) return; this.bow = to; this.pad.level.gain.setTargetAtTime(this.pad.now * to, t, slow); }

  // ---- notes
  /** One note, now or at t. wet: 1 sounds in the near room, 2 in the far one, 3 in both. apart: it belongs to an effect, not to the music. */
  note(name, n, level, t, seat = 1, wet = 1, apart = false) {
    if (!apart) level *= this.bow;
    if (level < .002 || this.live > (!apart && level < .09 && name !== "her" && name !== this.score.lead ? BUSY : MOST) || !this.shelf.find(name, n)) return;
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
  /** What comes in the middle of a bar waits for the next small step of its beat: never more than a fifth of a second, and it sounds played, not triggered. */
  #step(t) { const s = this.score; if (s.layers.some(l => l.ease) || t - this.at > this.beat) return t; const g = this.beat / (s.layers[0]?.patterns[0].length === 12 ? 12 : 16), k = (t - this.at) / g; return this.at + Math.ceil(k - .12) * g; }

  // ---- harmony and form
  /** The chord as it stands: long notes, and the notes each layer may pick from. */
  #tune() { const s = this.score; s.layers.forEach((l, i) => { if (l.free) return; const low = l.root ? this.root(l.low) : l.low; this.pools[i] = pool(s, this.steps, low, low + 38); }); }
  /** The root of the chord that is sounding, at or just above low. */
  root(low) { const s = this.score; let n = pitch(s, s.thin ? Math.min(...this.steps) : this.steps[0]); while (n >= low + 12) n -= 12; while (n < low) n += 12; return n; }
  #turn(steps, t) {
    const s = this.score, many = s.thin ? Math.max(1, Math.round(steps.length * (1 - this.progress) ** .75)) : steps.length;
    this.steps = steps; this.chord = steps.map(x => pitch(s, x)); this.#tune(); if (this.padded) this.pad.chord(s.pad, this.chord.slice(0, many), t, clamp(s.hold * this.beat * .05, .13, .32)); else this.pad.drop(t, .5);
  }
  /** The next passage: another shape, another progression, other patterns. calm: it has to be a quiet one. */
  #deal(calm = false) {
    const s = this.score, other = (n, not) => (n < 2 ? 0 : (not + 1 + Math.floor(Math.random() * (n - 1))) % n), first = this.way < 0;
    if (first || !this.plain || s.ways.length > 1) { this.way = first ? 0 : other(s.ways.length, this.way); this.place = 0; this.hold = 0; } s.layers.forEach((l, i) => { this.picked[i] = other(l.patterns.length, this.picked[i]); });
    if (calm) this.arc = [this.shape === SHAPES.alone ? "still" : "alone"];
    if (!this.arc.length) { if (!this.arcs.length) { this.arcs = ARCS.slice(1).sort(() => Math.random() - .5); this.arcs.push(ARCS[0]); if (first) this.arcs.unshift(ARCS[0]); } this.arc = [...this.arcs.shift()]; this.second = !first && !this.second; }
    this.passage = this.arc.shift(); this.shape = SHAPES[this.passage]; const [a, b] = this.shape.calm ? CALM : CARRY, hold = Math.min(s.hold, 4); this.left = Math.max(1, Math.round((a + (b - a) * Math.random()) / this.beat / hold)) * hold;
    if (!first) this.line = LINES[Math.floor(Math.random() * LINES.length)];
  }
  /** Worlds that are nearly nothing as they are have no use for passages. */
  get plain() { return !this.score.layers.length; }
  get padded() { return this.boost || !!this.ending || this.plain || this.score.thin || this.shape.pad > 0; }
  get held() { const h = this.plain ? 1 : this.shape.pad * this.shape.gain; return this.score.thin ? .30 + .75 * h : h; }
  get gain() { return this.plain ? 1 : this.shape.gain; }
  /** Rising out of the deep the sound opens with every kilometre. */
  get bright() { const { opens } = this.score; return opens ? 1 + (opens[2] - 1) * smooth(opens[0], opens[1], this.progress) : 1; }

  // ---- the stroke
  /** The pull. k: how strong, 0 to 1. */
  drive(k, t) {
    const s = this.score, gap = t - this.at; if (gap > 1 && gap < 12) this.beat += (clamp(gap, 1.5, 6.5) - this.beat) * .4;
    this.at = t; this.bar++; this.pulling = true; this.rung = 0; this.foot = this.bar % 3; if (this.ending) return; this.clear(false); if (!this.rushed) this.carried = false; this.boost = this.rushed && !this.carried;
    this.playing = true;
    const want = this.boost ? 1 : (.16 + .8 * (1 - Math.exp(-this.streak / 9))); this.heat += clamp(want - this.heat, -.16, this.boost ? .4 : .12);
    if (!this.boost && this.boosted) { this.boosted = 0; if (this.song < 0) this.#deal(true); else this.left = 0; }       // after so much, very little
    if (this.song < 0) {
      if (s.theme && this.streak >= 5 && this.due <= 0 && (this.plain || this.shape.calm || this.due < -14) && !(s.thin && this.progress > .8)) { this.song = 0; this.sung = this.progress >= s.herFrom; } else { if (--this.left < 0) this.#deal(); if (--this.hold <= 0) { const way = s.ways[this.way]; this.#turn(way[this.place++ % way.length], t); this.hold = s.hold; } }
    }
    if (this.song >= 0) this.#turn(s.under[this.song >> 1], t);
    if (this.padded && !this.pad.voices.length) this.#turn(this.steps, t);
    const { shape } = this, gain = this.under ? Math.min(.8, this.gain) : this.gain;
    this.pad.swell(s.padLevel * (this.boost ? Math.max(1, this.held) : this.held) * (.9 + .3 * k) * (.7 + .3 * this.heat), s.shade[1] * this.bright * (.7 + .4 * k) * (1 + .25 * this.heat), t, .15);
    // the weight of the pull: the lowest note lands with it
    const weight = s.thin ? clamp(1 - this.progress * 1.6) : 1, full = (.7 + .3 * this.heat) * (this.boost ? Math.max(1, shape.bass) : this.plain ? .9 : shape.bass) * (shape.calm && !this.boost ? 1 : gain);
    this.note(s.bass, this.root(33), s.bassLevel * (.45 + .7 * k) * weight * full, t, 1, s.wet ?? 1);
    s.layers.forEach((l, i) => {
      const mask = this.boost && i < 2 ? Math.max(.8, shape.layers[i]) : shape.layers[i] ?? 0, here = smooth(l.from, l.from + .14, this.heat) * (l.after ? smooth(l.after, l.after + .07, this.progress) : 1) * (s.layers.length > 1 ? mask : 1) * (this.boost ? 1.3 : gain) * (this.song >= 0 && i ? .45 : 1) * (this.boost && i > 1 && !l.free ? 0 : 1) * (s.thin ? clamp(1.1 - this.progress * 1.5) : 1) * (this.under ? UNDER : 1); if (here < .05 || this.bar % (l.every ?? 1)) return;
      const p = l.patterns[this.picked[i]], notes = this.pools[i];
      for (let j = 0; j < p.length; j++) {
        if (p[j] === ".") continue;
        const at = (j / p.length) ** (l.ease ?? 1), n = l.free ? +p[j] : notes[Math.min(+p[j], notes.length - 1)]; if (n === undefined) continue;
        this.later(l.on, n, l.level * here * (j ? .74 + Math.random() * .26 : 1) * (at < .3 ? 1.08 : .92), t + at * this.beat + (j ? Math.random() * .012 : 0), l.seat, l.wet ?? 1);
      }
    });
    if (this.boost) this.#boost(t);
  }
  /** Half a minute that is more than the rest, and not the same twice. It arrives, grows, and lets go before it is over. */
  #boost(t) {
    const s = this.score, n = this.boosted++, { beat } = this, notes = pool(s, this.steps, 60, 100), at = j => notes[Math.min(notes.length - 1, j)], k = (this.boostLeft > 0 && this.boostLeft < beat * 2.2 ? .55 : lerp(.85, 1.1, clamp(n / 7))) * (this.under ? UNDER : 1); if (!n) { this.lift = (this.lift + 1 + Math.floor(Math.random() * 3)) % 4; if (BOOSTS[this.lift] === "hymn" && s.theme && this.song < 0) this.song = 0; }
    const kind = BOOSTS[this.lift], hit = (v, level, x) => this.later("drum", v, level * k, t + x * beat, 1, 1);
    if (kind === "run") { const run = RUNS[(n >> 1) % RUNS.length]; if (n < 3 || n % 2 === 0) for (let j = 0; j < 8; j++) if (run[j] >= 0) this.later(s.run, at(run[j]), .105 * k * (1 - j * .07), t + j / 16 * beat, j % 2 * 2, 1); hit(0, .25, 0); hit(1, .15, .5); }
    else if (kind === "wide") { for (let j = 0; j < 6; j++) this.later(s.run, at(j), .105 * k * (1 - j * .05), t + j * .038, j % 3, 3); if (n % 2) for (let j = 0; j < 4; j++) this.later(s.run, at(5 - j), .060 * k, t + (.5 + j * .06) * beat, 2 - j % 3, 3); hit(0, .30, 0); }
    else if (kind === "call") { const run = RUNS[(n >> 1) % 3]; for (let j = 0; j < 4; j++) { this.later(s.run, at(run[j]), .105 * k, t + j / 12 * beat, 0, 1); this.later(s.run, at(run[j + 4] + 1), .070 * k, t + (.5 + j / 12) * beat, 2, 3); } hit(0, .25, 0); hit(2, .13, .5); hit(1, .13, .75); }
    else { for (let j = 0; j < 3; j++) this.later("her", at(j + (n % 2)), .026 * k, t + .02 + j * .05, j, 3); if (n % 4 === 0) for (let j = 0; j < 8; j++) this.later(s.run, at(j), .070 * k, t + j / 12 * beat, j % 3, 3); hit(0, .27, 0); if (n % 2) hit(1, .12, .5); }
  }
  recovery(t) { const s = this.score; this.pulling = false; this.recoveryAt = t; this.nextRung = t + Math.max(1.25, this.beat * .74); if (!this.ending) this.pad.swell(s.padLevel * this.held * (this.plain ? .62 : s.thin ? .48 : .36), s.shade[0] * this.bright * (1 + .3 * this.heat), t + .1, this.plain ? .95 : .62); }
  /** A clean stroke is the next note of the line, or of her theme when it is time for that. */
  clean(streak, t) {
    const s = this.score; this.streak = streak; if (this.ending) return; this.due--; t = this.#step(t);
    if (this.song >= 0) {
      const root = s.herRoot;
      for (const [i, late] of [[this.song, 0], [this.song + 1, .37 * this.beat]]) if (i < s.theme) {
        const n = pitch(s, THEME[i], root);
        if (this.sung) { this.later("her", n, this.hers, t + late, 1, 3); this.later(s.lead, n >= 72 ? n - 12 : n, s.leadLevel * .6, t + late, 2, s.wet ?? 1); } else this.later(s.lead, n, s.leadLevel, t + late, 1, s.wet ?? 1);
      }
      this.song += 2; if (this.song >= s.theme) { this.song = -1; this.due = 26 + Math.floor(Math.random() * 12); this.hold = 0; this.lineAt = 0; }
      return;
    }
    if ((s.sparse || (s.thin && this.progress > .55 && this.progress < .97)) && streak % 2) return;
    const { shape } = this, [lead, level] = this.second && s.other ? s.other : [s.lead, s.leadLevel], climb = shape.deep && !s.thin ? 0 : Math.min(3, Math.floor(streak / 7)), n = s.thin && this.progress > .93 ? this.chord[0] + 12 : lineNote(this.ladder, this.chord, this.line, this.lineAt, climb), wet = shape.calm && !this.plain ? 3 : s.wet ?? 1;
    this.lineAt++; this.later(lead, n, level * (this.plain ? 1 : shape.lead * (shape.calm ? .68 : half(this.gain))) * (.7 + .22 * this.heat + Math.random() * .08), t, 1, wet);
    if (this.heat > .5 && this.lineAt % 3 === 2 && s.layers.length && !s.thin) this.later(lead, lineNote(this.ladder, this.chord, this.line, this.lineAt, climb), level * .5 * (shape.calm ? .5 : 1), t + .31 * this.beat, 2, wet);
  }
  /** Not clean: no blame. The line lets go and begins again lower down. */
  uneven(streak) { this.streak = streak; this.lineAt = 0; if (this.song >= 0 && streak < 2) { this.song = -1; this.due = 8; } }
  quiet(t) { this.clear(false); this.playing = false; this.heat = 0; this.boosted = 0; this.pad.drop(t, 1.3); this.pad.swell(0, this.score.shade[0], t, 1.6); }

  // ---- the end of the story: her whole theme, for the first and only time
  finale(t, pace = 1.18) { this.clear(); this.enter("river"); this.ending = { i: 0, pace, next: t + .6, chords: [[0, 4, 7, 9], [-3, 1, 4, 6], [-2, 2, 4, 7], [-4, 0, 2, 5]] }; this.playing = true; }
  #end(now) {
    const e = this.ending, s = this.score; if (now < e.next - LOOK) return;
    const t = e.next, i = e.i++, slow = e.pace;
    if (i < 8) {
      if (i % 2 === 0) { this.#turn(e.chords[i >> 1], t); this.pad.swell(s.padLevel * (.7 + i * .06), 900 + i * 130, t, .6); this.note("round", this.root(33), .07 + i * .008, t); }
      const n = pitch(s, THEME[i], 62); this.note("her", n + 12, .06 + i * .003, t, 1, 3); this.note("harp", n, .13 + i * .008, t, 0, 3); if (i > 3) this.note("harp", n - 12, .09, t + .02, 2, 3); if (i % 2 === 0) this.chord.forEach((c, j) => this.note("glow", c < 50 ? c + 12 : c, .022 + .004 * i, t + .06 + j * .05, j % 3, 3));
      e.next += slow * (i === 3 ? 2 : i === 6 ? 1.35 : i === 5 ? 1.12 : 1);
    } else if (i === 8) { this.#turn([0, 4, 7, 9, 11], t); this.note("round", 38, .14, t); [50, 57, 62, 66, 69, 74, 78, 81].forEach((n, j) => this.note("harp", n, .13 - j * .008, t + .5 + j * .14, j % 3, 3)); e.next = t + 5; } else if (i === 9) { this.pad.swell(s.padLevel * .5, 700, t, 3); this.note("her", 74, .055, t, 1, 3); e.next = t + 5; } else { this.ending = null; this.quiet(t); this.enter("home"); }
  }

  /** Once per frame. now is the audio clock. */
  tick(now, dt) {
    this.now = now; const s = this.score; this.#flush(now); this.pulse *= Math.exp(-dt / .28);
    if (this.ending) { this.#end(now); return; }
    if (!this.playing) return;
    if (now - this.at > Math.max(s.patience, this.beat * 1.7)) { this.quiet(now); return; }
    // she starts to sing by herself at a certain place in the story
    if (!this.sung && this.progress >= s.herFrom && !this.pulling) { this.sung = true; for (let i = 0; i < s.theme; i++) this.later("her", pitch(s, THEME[i], s.herRoot), .11, now + .4 + i * .62, 1, 3, 1); }
    // resting in the storm for longer than a stroke leaves: one tone above the other, for as long as she lifts you
    if (s.rise && !this.pulling && now > this.nextRung - LOOK && this.rung < 11) { this.note("her", pitch(s, [0, 2, 3, 4, 6][(this.rung + this.foot) % 5] + 7 * Math.floor((this.rung + this.foot) / 5), 62), .03 + .005 * Math.min(8, this.rung), this.nextRung, this.rung % 3, 3); this.nextRung += .62; this.rung++; this.pad.swell(s.padLevel * (.8 + .05 * this.rung), s.shade[0] * (1.2 + .16 * this.rung), now, .6); }
    if (s.whales || s.groans) { this.nextCall -= dt; if (this.nextCall < 0) { this.nextCall = (s.whales || s.groans) * (.7 + Math.random() * .7); this.note(s.whales ? "whale" : "groan", Math.floor(Math.random() * 4), s.whales ? .034 : .075, now + .05, Math.floor(Math.random() * 3), 2); } }
  }
}
/** The melody follows the size of a passage only half way: it is what you listen to. */
const half = g => .5 + .5 * g;
