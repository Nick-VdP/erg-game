// The voice that comes down the rope: old, dry, and never more than a line. Spoken by the phone's own voice, and always shown as well.
export class Voice {
  constructor() { this.on = true; this.queue = []; this.until = 0; this.show = () => {}; }
  #speak(text) {
    const t = globalThis.speechSynthesis; if (!this.on || !t) return;
    const all = t.getVoices().filter(v => v.lang.startsWith("en")), v = all.find(x => /en[-_]GB/i.test(x.lang) && /male|daniel|george|arthur/i.test(x.name) && !/female/i.test(x.name)) || all.find(x => /en[-_]GB/i.test(x.lang)) || all[0], u = new SpeechSynthesisUtterance(text);
    if (v) { u.voice = v; u.lang = v.lang; } u.rate = .86; u.pitch = .62; u.volume = .9; t.cancel(); t.speak(u);
  }
  /** Lines wait for each other, so they never talk over one another. */
  say(text, now) { if (!text) return; if (this.queue.length > 2) this.queue.shift(); this.queue.push(text); if (now) this.until = 0; }
  tick(time) { if (!this.queue.length || time < this.until) return; const text = this.queue.shift(), seconds = 2.4 + text.length * .075; this.until = time + seconds + .5; this.show(text, seconds); this.#speak(text); }
  hush() { this.queue.length = 0; this.until = 0; globalThis.speechSynthesis?.cancel(); }
}
