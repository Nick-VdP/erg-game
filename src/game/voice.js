// The storyteller. Tells the passages of the tale (tale/) one at a time, and shows every sentence while it is said. Each
// passage was spoken once, on the machine where the game is made (tools/voice/), and lies in voice/ as a small sound file. It
// is played through the same Web Audio as everything else, never through an <audio> element, so Spotify is left alone. The
// text is what counts: a passage that has no file, or whose file has not arrived, is only shown.
import { lasts, sentences } from "./tale/index.js";
import { LINES } from "./voice-lines.js";

const MOST = 66, LEAST = 30;         // letters that are shown at once: two lines, and never a single word
/** A text in the pieces that are shown one after the other. A piece ends where a sentence ends, or else at a comma. */
export function pieces(text) {
  if (text.includes("|")) return text.split("|").flatMap(t => pieces(t.trim()));      // a bar in the text: here something new begins on the screen
  const out = [];
  for (const s of sentences(text)) {
    if (s.length <= MOST) { const last = out.at(-1); if (last && (last.length < LEAST || s.length < LEAST) && last.length + s.length < MOST && !/^“/.test(s)) out[out.length - 1] = `${last} ${s}`; else out.push(s); continue; }
    let rest = s;
    while (rest.length > MOST) { // at a comma if there is one near the place, else before a small word that begins something, and never so that a word or two are left over
      const want = rest.length / Math.ceil(rest.length / (MOST - 6)); let best = null;
      for (const m of rest.matchAll(/ /g)) { const at = m.index, cost = Math.abs(at - want) + (/[,:]$/.test(rest.slice(0, at)) ? 0 : /^ (and|that|who|where|when|with|until|because|though|as|or|but|if|in|on|for|to|from|behind) /.test(rest.slice(at)) ? 9 : 24); if (at <= MOST && at > 14 && rest.length - at > 16 && (!best || cost < best.cost)) best = { at, cost }; }
      const i = best?.at ?? rest.lastIndexOf(" ", MOST); out.push(rest.slice(0, i).trim()); rest = rest.slice(i).trim();
    }
    out.push(rest);
  }
  return out;
}

const BREATH = .35, GRACE = 1.5, REST = 20, AFTER = 1.2;         // seconds the music has to step back before the first word; how long a late file is waited for; how long a phone without a connection is left alone; and the silence between two passages
const STUCK = 4, HOLD = 5;           // seconds after which a sound that does not move is given up; and for how long the music stays back for a passage that is waiting its turn
const ROOT = import.meta.url.replace(/src\/game\/[^/]*$/, "voice/");         // not written as a URL("..."): sw.js would take the folder for a file of the game, and no copy would ever be whole

export class Voice {
  /** sound: plays it (sound.speak), knows whether anything may be spoken (sound.speaks), and makes room for it (sound.duck). lines: which file tells which passage. */
  constructor(sound = null, { lines = LINES, get } = {}) {
    Object.assign(this, { sound, lines, time: 0, queue: [], now: null, silent: 0, again: 0, clips: new Map(), had: new Set(), show: () => {}, begun: () => {}, ended: () => {} });
    this.get = get ?? (url => fetch(url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))));
    this.free = () => true;       // may this passage begin now? Not in the middle of a pull, and not while something is asked for
  }
  get spoken() { return !!this.sound?.speaks && !!this.sound.ctx; }
  /** Is somebody telling something now, or about to? */
  get telling() { return !!this.now || this.queue.length > 0; }
  /** A passage: { id, text }. at once: whatever is being told stops. */
  tell(passage, atOnce = false) { if (!passage) return; if (atOnce) { this.queue.length = 0; this.waits = undefined; this.#stop(); this.silent = 0; } if (this.now?.passage.id === passage.id || this.queue.some(p => p.id === passage.id)) return; this.queue.push(passage); if (this.spoken) this.#clip(passage.id); }
  /** The passages that come next: fetched and unpacked now, while there is time. What nobody waits for any more is let go. */
  ahead(passages) { if (!this.spoken) return; const want = new Set(passages.map(p => p.id)); for (const id of want) this.#clip(id); for (const id of this.clips.keys()) if (!want.has(id) && this.now?.passage.id !== id && !this.queue.some(p => p.id === id)) this.clips.delete(id); }
  /** { buffer } as soon as it is there. A passage without a file has none; one that failed is tried again the next time it is asked for. */
  #clip(id) {
    const l = this.lines[id], had = this.clips.get(id); if (!l || had) return had ?? null; if (this.time < this.again) return null; const clip = { buffer: null }; this.clips.set(id, clip);
    this.get(ROOT + l.file).then(b => this.sound.ctx.decodeAudioData(b)).then(b => { clip.buffer = b; }).catch(() => { if (this.clips.get(id) === clip) this.clips.delete(id); this.again = this.time + REST; }); return clip;
  }
  /** Brings the files of these passages to the phone, one after another, while there is a connection: sw.js keeps them. Not over a connection that is paid for by the megabyte. */
  async stock(passages) {
    if (!this.sound?.speech || globalThis.navigator?.connection?.saveData) return; const mine = this.stocking = {};
    for (const p of passages) { const f = this.lines[p.id]?.file; if (!f || this.had.has(f)) continue; try { await this.get(ROOT + f); if (this.stocking !== mine) return; this.had.add(f); } catch { return; } }
  }
  tick(time) {
    const dt = Math.min(.25, Math.max(0, time - this.time)), { now } = this; this.time = time;
    if (!now) { if (this.low && (!this.queue.length || time > this.lowTill)) this.#room(false); return this.#next(time); }
    if (now.stop && !this.spoken) this.#mute(now);       // switched off in the middle: the rest is only shown
    // while he speaks, the clock of the sound says where he is. It stands still when the phone puts the game to sleep, and then he goes on where he was
    const clock = now.stop ? this.sound.clock : undefined; if (clock === undefined) now.t += dt; else if (clock - now.zero > now.t) { now.t = clock - now.zero; now.stuck = 0; } else if ((now.stuck += dt) > STUCK) { now.dead = clock; this.#mute(now); }
    const t = now.t - (now.stop ? this.sound.late ?? 0 : 0), i = now.all.findLastIndex(p => t >= p.from); if (i > now.i && now.t < now.end) { now.i = i; if (!now.stop && now.l && this.spoken) this.#join(now, i); this.show(now.all[i].text); }
    if (now.t >= now.end) this.#stop();
  }
  /** The music steps back once for several passages in a row, not up and down between them. */
  #room(on) { if (on === !!this.low) return; this.low = on; this.sound.duck(on); }
  #mute(now) { now.stop(); now.stop = null; this.#room(false); }
  /** The file has come after all, or the sound is on again: from this piece on he is heard. Not while its clock still stands where it stood when it was given up. */
  #join(now, i) { if (now.dead !== undefined && now.dead === this.sound.clock) return; const { buffer } = this.#clip(now.passage.id) ?? {}, at = now.l.parts[i]; if (!buffer) return; now.stop = this.sound.speak(buffer, 0, undefined, (now.l.from ?? 0) + at); if (!now.stop) return; now.stuck = 0; now.zero = (this.sound.clock ?? 0) - now.t; this.#room(true); }
  #next(time) {
    if (!this.queue.length || time < this.silent || !this.free(this.queue[0])) return; const passage = this.queue[0], all = pieces(passage.text), known = this.lines[passage.id], l = known?.parts.length === all.length ? known : null, clip = l && this.spoken ? this.#clip(passage.id) : null;
    if (clip && !clip.buffer && time < (this.waits ??= time + GRACE)) return;          // on its way: a moment more
    this.waits = undefined; this.queue.shift(); const stop = clip?.buffer ? this.sound.speak(clip.buffer, BREATH, undefined, l.from) : null, total = l ? l.seconds : lasts(passage.text), sum = all.reduce((a, p) => a + p.length + 7, 0); let at = BREATH;
    this.now = { passage, l, i: -1, t: 0, zero: this.sound?.clock ?? 0, stuck: 0, stop, end: BREATH + total + (l ? .4 : 0), all: all.map((text, i) => { const from = l ? BREATH + l.parts[i] : at; at += (text.length + 7) / sum * total; return { text, from }; }) };
    if (stop) this.#room(true); this.begun(passage);
  }
  /** What has been told is let go: half a minute of it, unpacked, is seven megabytes, and in the book somebody may listen to a whole chapter. */
  #stop() { const { now } = this; if (!now) return; this.now = null; this.clips.delete(now.passage.id); this.silent = this.time + (now.passage.rest ?? AFTER); now.stop?.(); this.show(null); this.ended(now.passage); if (this.queue.length) this.lowTill = this.time + HOLD; else if (this.low) this.#room(false); }
  /** Breaks off, in the middle of a word if need be. */
  hush() { this.queue.length = 0; this.waits = undefined; this.#stop(); }
}
