// The voice that comes down the rope: old, dry, and never more than a line. Always shown, and spoken by the phone's own
// voice if the sound settings allow it. The text is what counts: a phone that cannot speak loses nothing of the story.
const LANDS = { "en-gb": 60, "en-ie": 50, "en-au": 42, "en-nz": 40, "en-us": 38, "en-ca": 36, "en-za": 32, "en-in": 22 }, OLD_MEN = /\b(male|man|daniel|george|arthur|oliver|brian|thomas|alfred|gordon|james)\b/i, WOMEN = /female|woman/i;
/** How well a voice suits an old rower. Below zero: not at all. What lives on the phone comes first, because there may be no network where the rower stands. */
export function suits(v) {
  const lang = (v.lang || "").replace("_", "-"), name = v.name || ""; if (!/^en\b/i.test(lang)) return -1;
  return 30 + (LANDS[lang.toLowerCase()] ?? 15) + (v.localService === false ? -40 : 0) + (/natural|neural|enhanced|premium|wavenet/i.test(name) ? 12 : 0) + (OLD_MEN.test(name) && !WOMEN.test(name) ? 6 : 0) + (v.default ? 2 : 0) + (/compact|espeak|eloquence|novelty/i.test(name) ? -25 : 0);
}
export const best = voices => voices.reduce((a, v) => (suits(v) >= 0 && (!a || suits(v) > suits(a)) ? v : a), null);
/** Seconds a line needs to be said, and read, at an old man's pace. */
export const lasts = text => 2.4 + text.length * .075;
const KEEP = 3, FIRST = 9, LATE = 3.5, REST = 90;       // lines that wait; seconds a voice may take to begin, the first time and later; and how long one that fails is left alone

export class Voice {
  /** sound: knows whether lines may be spoken (sound.speaks), and makes room for them (sound.duck). */
  constructor(sound = null, speech = globalThis.speechSynthesis) {
    this.sound = sound; this.speech = speech; this.on = true; this.away = false; this.queue = []; this.until = 0; this.time = 0; this.talking = null; this.latest = 0; this.show = () => {}; this.voice = null; this.heard = false; this.failed = 0; this.mute = 0;
    if (speech) { this.choose(); speech.addEventListener?.("voiceschanged", () => this.choose()); }
  }
  /** On Android the list is empty at first, and has one voice for each country: the one that is set in the phone. */
  choose() { const all = this.speech.getVoices?.() || []; this.voice = best(all); this.none = all.length > 0 && !this.voice; }
  /** Can and may it speak now? If the phone has voices, but none that knows English, nobody wants to hear it try. */
  get spoken() { return this.on && !this.none && this.time >= this.mute && !!this.speech && !!globalThis.SpeechSynthesisUtterance && (this.sound ? this.sound.speaks : true); }
  /** From the tap that begins a row: the phone starts its voice now, without a sound, so that the first line is not late. */
  wake() { if (!this.speech || !globalThis.SpeechSynthesisUtterance || (this.sound && !this.sound.speaks)) return; this.choose(); if (this.heard || this.speech.speaking) return; const u = this.#words("."); u.volume = 0; u.onstart = u.onend = () => { this.heard = true; }; this.speech.speak(u); }
  #words(text) { const u = new SpeechSynthesisUtterance(text); if (this.voice) { u.voice = this.voice; u.lang = this.voice.lang.replace("_", "-"); } else u.lang = "en-GB"; u.rate = .9; u.pitch = .8; return u; }
  #speak(text, tries = 0) {
    if (!this.spoken) return;
    if (!this.voice) this.choose(); if (this.none) return;
    const u = this.#words(text), mine = f => e => { if (this.talking?.u === u) f(e); }; u.volume = Math.min(1, .3 + .7 * (this.sound?.volume ?? 1));
    u.onstart = mine(() => { const { talking } = this; if (talking.began) return; talking.began = true; this.heard = true; this.failed = 0; this.latest = this.time + lasts(text) * 1.8 + 3; if (this.time - talking.at > 1) { this.show(text, lasts(text)); this.until = this.time + lasts(text) + .5; } });        // it was slow to begin: the words stay on the screen until they have been said
    u.onend = mine(() => { this.heard = true; this.#done(); }); u.onerror = mine(e => { if (/interrupted|canceled/.test(e?.error)) this.#done(); else this.#again(); });
    if (this.speech.speaking || this.speech.pending) this.speech.cancel(); this.speech.resume?.();
    this.talking = { u, text, tries, at: this.time, began: false }; this.latest = this.time + (this.heard ? LATE : FIRST); this.sound?.duck(true); this.speech.speak(u);
  }
  #done() { this.talking = null; this.sound?.duck(false); }
  /** It did not begin, or broke off: a headset that was just connecting, a voice that was being fetched. Once more, and if that fails too, only the text for a while. */
  #again() { const { text, tries, began } = this.talking; this.#stop(); if (began) return; if (tries < 1) this.#speak(text, tries + 1); else if (++this.failed >= 2) { this.failed = 0; this.mute = this.time + REST; } }
  /** Lines wait for each other, so they never talk over one another. now: this one cannot wait. Where he is not in the story (away), nothing is said. */
  say(text, now) { if (!text || this.away) return; if (now) { this.#stop(); this.queue.length = 0; this.until = 0; } if (this.queue.length >= KEEP) this.queue.shift(); this.queue.push(text); }
  tick(time) {
    this.time = time; if (this.talking) { if (!this.spoken || (!this.talking.began && this.queue.length && time >= this.until)) this.#stop(); else if (time > this.latest) { if (this.talking.began) this.#stop(); else this.#again(); } }      // some phones never say that they are done
    if (!this.queue.length || this.talking || time < this.until) return;
    const text = this.queue.shift(), seconds = lasts(text); this.until = time + seconds + .5; this.show(text, seconds); this.#speak(text);
  }
  #stop() { if (this.talking) { this.#done(); this.speech.cancel(); } }
  hush() { this.queue.length = 0; this.until = 0; this.#stop(); }
}
