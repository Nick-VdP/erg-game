// The voice that comes down the rope: old, dry, and never more than a line. Always shown, and spoken by the phone's own
// voice if the sound settings allow it. The text is what counts: a phone that cannot speak loses nothing of the story.
const OLD_MEN = /\b(male|man|daniel|george|arthur|oliver|brian|ryan|thomas|alfred|rishi|gordon|james)\b/i, WOMEN = /female|woman|kate|serena|martha|hazel|susan|libby|sonia|amy|emma|samantha|victoria|zira/i;
/** How well a voice suits an old rower. Below zero: not at all. */
export function suits(v) {
  const lang = (v.lang || "").replace("_", "-"), name = v.name || ""; if (!/^en\b/i.test(lang)) return -1;
  return ({ "en-gb": 60, "en-ie": 48, "en-au": 40, "en-nz": 38, "en-us": 24 }[lang.toLowerCase()] ?? 20) + (WOMEN.test(name) ? -18 : OLD_MEN.test(name) ? 26 : 0) + (/natural|neural|enhanced|premium/i.test(name) ? 8 : 0) + (v.localService === false ? -6 : 0) + (/compact|espeak|eloquence|novelty/i.test(name) ? -12 : 0);
}
export const best = voices => voices.reduce((a, v) => (suits(v) >= 0 && (!a || suits(v) > suits(a)) ? v : a), null);
/** Seconds a line needs to be said, and read, at an old man's pace. */
export const lasts = text => 2.4 + text.length * .075;
const KEEP = 3;

export class Voice {
  /** sound: knows whether lines may be spoken (sound.speaks), and makes room for them (sound.duck). */
  constructor(sound = null, speech = globalThis.speechSynthesis) { this.sound = sound; this.speech = speech; this.on = true; this.queue = []; this.until = 0; this.time = 0; this.talking = null; this.latest = 0; this.show = () => {}; this.voice = null; if (speech) { this.choose(); speech.addEventListener?.("voiceschanged", () => this.choose()); } }
  choose() { this.voice = best(this.speech.getVoices?.() || []); }
  get spoken() { return this.on && !!this.speech && !!globalThis.SpeechSynthesisUtterance && (this.sound ? this.sound.speaks : true); }
  #speak(text) {
    if (!this.spoken) return;
    if (!this.voice) this.choose();
    const u = new SpeechSynthesisUtterance(text), done = () => { if (this.talking === u) { this.talking = null; this.sound?.duck(false); } };
    if (this.voice) { u.voice = this.voice; u.lang = this.voice.lang.replace("_", "-"); } else u.lang = "en-GB";
    u.rate = .86; u.pitch = .62; u.volume = Math.min(1, .25 + .75 * (this.sound?.volume ?? 1)); u.onend = u.onerror = done;
    this.talking = u; this.latest = this.time + lasts(text) * 1.8 + 3; this.sound?.duck(true); if (this.speech.speaking) this.speech.cancel(); this.speech.speak(u);
  }
  /** Lines wait for each other, so they never talk over one another. now: this one cannot wait. */
  say(text, now) { if (!text) return; if (now) { this.#stop(); this.queue.length = 0; this.until = 0; } if (this.queue.length >= KEEP) this.queue.shift(); this.queue.push(text); }
  tick(time) {
    this.time = time; if (this.talking && (time > this.latest || !this.spoken)) this.#stop();      // some phones never say that they are done
    if (!this.queue.length || this.talking || time < this.until) return;
    const text = this.queue.shift(), seconds = lasts(text); this.until = time + seconds + .5; this.show(text, seconds); this.#speak(text);
  }
  #stop() { if (this.talking) { this.talking = null; this.sound?.duck(false); this.speech.cancel(); } }
  hush() { this.queue.length = 0; this.until = 0; this.#stop(); }
}
