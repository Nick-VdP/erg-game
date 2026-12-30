// All sound is made here, live: water, oars, crystals, and music that follows the strokes. Every clean stroke
// plays the next note of a rising line, so a good streak turns into a tune.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], CHORDS = [[0, 7, 16], [-3, 4, 12], [-7, 0, 9], [-5, 2, 11]];
const hz = n => 220 * 2 ** (n / 12);

export class Sound {
  constructor() { this.ctx = null; this.on = true; this.chord = 0; this.count = 0; }
  /** Call from a tap: browsers keep sound off until then. */
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = this.ctx = new AudioContext({ latencyHint: "interactive" });
    this.out = c.createGain(); this.out.gain.value = this.on ? .9 : 0;
    const press = c.createDynamicsCompressor(); press.threshold.value = -16; press.ratio.value = 5; this.out.connect(press).connect(c.destination);
    // a wide, soft room
    const n = c.sampleRate * 2.6, room = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = room.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.6; }
    this.room = c.createConvolver(); this.room.buffer = room; const wet = c.createGain(); wet.gain.value = .32; this.room.connect(wet).connect(this.out);
    const noise = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // the river
    const src = c.createBufferSource(); src.buffer = noise; src.loop = true; const lp = this.flow = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420; const g = this.flowGain = c.createGain(); g.gain.value = .035; src.connect(lp).connect(g).connect(this.out); src.start();
    this.pad = c.createGain(); this.pad.gain.value = .0; const soft = c.createBiquadFilter(); soft.type = "lowpass"; soft.frequency.value = 900; this.pad.connect(soft); soft.connect(this.out); soft.connect(this.room);
    this.voices = CHORDS[0].map(note => { const a = c.createOscillator(), b = c.createOscillator(); a.type = "triangle"; b.type = "sawtooth"; a.frequency.value = hz(note - 12); b.frequency.value = hz(note - 12) * 1.004; const q = c.createGain(); q.gain.value = .16; a.connect(q); const r = c.createGain(); r.gain.value = .045; b.connect(r).connect(this.pad); q.connect(this.pad); a.start(); b.start(); return [a, b]; });
  }
  toggle() { this.on = !this.on; if (this.ctx) this.out.gain.setTargetAtTime(this.on ? .9 : 0, this.ctx.currentTime, .05); return this.on; }
  quiet() { if (this.ctx) { this.pad.gain.setTargetAtTime(0, this.ctx.currentTime, .8); this.flowGain.gain.setTargetAtTime(.02, this.ctx.currentTime, .8); } }
  stop() { this.ctx?.suspend(); }

  #burst(freq, q, level, attack, fall, type = "bandpass", to = freq) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + attack + fall);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + fall);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 1.5); s.stop(t + attack + fall + .05);
  }
  #note(n, level, length, type = "sine", delay = 0, wet = .8) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(), w = c.createGain();
    o.type = type; o.frequency.value = hz(n); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(level, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + length); w.gain.value = wet;
    o.connect(g); g.connect(this.out); g.connect(w).connect(this.room); o.start(t); o.stop(t + length + .05);
  }
  drive(strength) {
    if (!this.ctx) return;
    this.#burst(520, .7, .10 + .16 * strength, .05, .5, "bandpass", 1500); this.#burst(1900, .8, .05 + .05 * strength, .01, .16);
    const t = this.ctx.currentTime; this.flow.frequency.setTargetAtTime(520 + 500 * strength, t, .25); this.flowGain.gain.setTargetAtTime(.05 + .05 * strength, t, .25); this.pad.gain.setTargetAtTime(.30, t, .5);
    if (this.count++ % 4 === 0) { const chord = CHORDS[this.chord++ % 4]; this.voices.forEach(([a, b], i) => { a.frequency.setTargetAtTime(hz(chord[i] - 12), t, .12); b.frequency.setTargetAtTime(hz(chord[i] - 12) * 1.004, t, .12); }); this.#note(chord[0] - 24, .20, 2.2, "triangle", 0, .2); }
  }
  recovery() { if (!this.ctx) return; const t = this.ctx.currentTime; this.#burst(2600, .6, .05, .01, .22, "highpass", 3800); this.flow.frequency.setTargetAtTime(420, t + .2, .7); this.flowGain.gain.setTargetAtTime(.045, t + .2, .7); this.pad.gain.setTargetAtTime(.20, t, .8); }
  clean(streak) { if (!this.ctx) return; const n = SCALE[(streak - 1) % SCALE.length] + 12; this.#note(n, .13, 1.5, "sine"); this.#note(n + 12, .035, .9, "triangle"); }
  crystal(i) { if (this.ctx) { this.#note(SCALE[i % 6 + 3] + 24, .07, .5, "sine"); this.#note(SCALE[i % 6 + 3] + 36, .02, .25, "triangle"); } }
  ready() { if (this.ctx) [0, 7, 12].forEach((n, i) => this.#note(n + 12, .12, 1.4, "triangle", i * .12)); }
  big(n) { if (this.ctx) { this.#note(n * 4 - 12, .28, .8, "triangle"); this.#burst(160, .8, .4, .01, .4); } }
  boost() { if (!this.ctx) return; [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.#note(n + 12, .11, 1.8, "triangle", i * .06)); this.#burst(300, .6, .35, .4, 1.6, "bandpass", 3200); }
  power() { if (this.ctx) [12, 16, 19, 28].forEach((n, i) => this.#note(n + 12, .10, 1.6, "sine", i * .09)); }
  missed() { if (this.ctx) this.#note(-5, .08, .7, "sine"); }
  arrive() { if (this.ctx) [0, 7, 12, 16, 19, 24].forEach((n, i) => this.#note(n, .16, 3.2, "triangle", i * .22)); }
}
