// The player's own songs, from files on the phone. They are kept there for the next time (kept.js), and never sent anywhere.
//
// This is the one place with a media element. Chrome on Android asks for the sound of the whole phone when one plays, so
// Spotify stops: right here, where the player has just chosen other music, and the reason why nothing else in the game has one.
import { clamp } from "../maths.js";

const AUDIO = /\.(mp3|m4a|aac|ogg|oga|opus|flac|wav|weba|webm)$/i;

/** In which order: as chosen, or shuffled so that every song comes once before any comes again. */
export class Order {
  constructor(random = Math.random) { this.random = random; this.list = []; this.at = -1; this.count = 0; this.shuffled = false; }
  deal(count, shuffled, keep = -1) {
    this.count = count; this.shuffled = shuffled; this.list = Array.from({ length: count }, (_, i) => i);
    if (shuffled) for (let i = count - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [this.list[i], this.list[j]] = [this.list[j], this.list[i]]; }
    if (keep >= 0 && shuffled) { this.list.splice(this.list.indexOf(keep), 1); this.list.unshift(keep); }
    this.at = keep >= 0 ? this.list.indexOf(keep) : -1;
  }
  get song() { return this.list[this.at] ?? -1; }
  step(by) {
    if (!this.count) return -1;
    this.at += by; if (this.at < 0) this.at = this.count - 1;
    if (this.at >= this.count) { const last = this.list[this.count - 1]; this.at = 0; if (this.shuffled) { this.deal(this.count, true); if (this.count > 1 && this.list[0] === last) this.list.push(this.list.shift()); this.at = 0; } }
    return this.song;
  }
}

export class Songs {
  /** onchange() is called when the list, the song or play and pause change. kept: where songs stay between visits (kept.js), or null. */
  constructor(settings, { make = () => new Audio(), address = f => URL.createObjectURL(f), forget = u => URL.revokeObjectURL(u), random, kept = null } = {}) {
    this.settings = settings; this.make = make; this.address = address; this.forget = forget; this.kept = kept; this.files = []; this.order = new Order(random); this.element = null; this.url = null; this.playing = false; this.failed = 0; this.turn = 0; this.lost = 0; this.onchange = () => {}; this.oncreate = () => {};
    this.found = kept ? kept.list().then(all => { this.files.unshift(...all.map(s => ({ name: s.name, type: s.type, size: s.size, id: s.id, file: null }))); this.order.deal(this.count, this.settings.shuffle, this.order.song < 0 ? -1 : this.order.song + all.length); if (all.length) this.onchange(); }).catch(() => {}) : Promise.resolve(); this.writing = this.found;
  }
  /** What the menu can show: the names, in the order they were chosen. */
  get list() { return this.files.map(f => f.name.replace(/\.[^.]+$/, "")); }
  get count() { return this.files.length; }
  get size() { return this.files.reduce((a, f) => a + (f.size || 0), 0); }
  get current() { const f = this.files[this.order.song]; return f ? f.name.replace(/\.[^.]+$/, "") : ""; }
  /** Something the player should know about the songs, or "". */
  get note() { return this.lost ? `${this.lost === 1 ? "One song" : `${this.lost} songs`} could not be kept: the phone has no room for more. ${this.lost === 1 ? "It plays" : "They play"} until you close the game.` : ""; }
  /** Do they play during the rows? If not, Spotify can. */
  get on() { return this.settings.songs; }
  set on(on) { this.settings.songs = !!on; this.settings.keep(); if (!on) this.pause(); else this.onchange(); }
  get shuffle() { return this.settings.shuffle; }
  set shuffle(on) { this.settings.shuffle = !!on; this.settings.keep(); this.order.deal(this.count, this.settings.shuffle, this.order.song); this.onchange(); }
  /** Add files from a file picker, and keep them. Returns how many of them were songs. One that is there already is not added twice. */
  add(files) {
    const good = Array.from(files || []).filter(f => /^audio\//.test(f.type || "") || AUDIO.test(f.name)); if (!good.length) return 0;
    const fresh = good.filter(f => !this.files.some(q => q.name === f.name && q.size && q.size === f.size)).map(f => ({ name: f.name, type: f.type || "", size: f.size || 0, id: null, file: f }));
    this.files.push(...fresh); this.order.deal(this.count, this.settings.shuffle, this.order.song); this.failed = 0; if (!this.on) this.on = true; if (this.kept) for (const s of fresh) this.writing = this.writing.then(() => this.#keep(s)); this.onchange(); return good.length;
  }
  /** One after another, and whatever happens the song can be played now. */
  async #keep(s) { if (s.gone) return; try { s.id = await this.kept.add(s.file); if (s.gone) await this.kept.remove(s.id); } catch { if (!s.gone) { this.lost++; s.lost = true; } } this.onchange(); }
  /** Takes song number i away, from here and from the phone. */
  remove(i) {
    const s = this.files[i]; if (!s) return; const now = this.order.song, was = this.playing; s.gone = true; if (s.lost) this.lost--; if (s.id !== null) this.kept?.remove(s.id).catch(() => {}); this.files.splice(i, 1);
    if (i === now) { this.pause(); this.#drop(); this.order.deal(this.count, this.settings.shuffle); if (was) this.play(); } else this.order.deal(this.count, this.settings.shuffle, now > i ? now - 1 : now); this.onchange();
  }
  /** Takes all of them away. */
  clear() { this.pause(); for (const s of this.files) s.gone = true; this.files = []; this.lost = 0; this.order.deal(0, false); this.#drop(); this.kept?.clear().catch(() => {}); this.onchange(); }
  #drop() { if (this.url) this.forget(this.url); this.url = null; if (this.element) this.element.removeAttribute?.("src"); }
  #load(i) {
    if (i < 0) return false;
    if (!this.element) { const e = this.element = this.make(); e.preload = "auto"; e.addEventListener("ended", () => this.next()); e.addEventListener("error", () => { if (this.url) this.#skip(); }); e.addEventListener("playing", () => { this.failed = 0; if (!this.held && !this.playing) { this.playing = true; this.onchange(); } }); e.addEventListener("pause", () => { if (this.playing && !e.ended && !this.held && !this.fetching) { this.playing = false; this.onchange(); } }); this.oncreate(e); }
    this.fetching = true; this.#drop(); const s = this.files[i], turn = ++this.turn; if (s.file) { this.#put(s.file); return true; }
    // from the phone. It is there a moment later, and only then the music goes on
    this.kept.song(s.id).then(file => { if (turn !== this.turn) return; if (!file) throw new Error("gone"); this.#put(file); if (this.playing && !this.held) this.element.play()?.catch?.(() => {}); }).catch(() => { if (turn === this.turn) { this.fetching = false; this.#skip(); } }); return true;
  }
  #put(file) { this.fetching = false; this.url = this.address(file); this.element.src = this.url; }
  /** This one cannot be played: the next, unless none can. */
  #skip() { if (this.playing && ++this.failed < this.count) this.next(); else { this.playing = false; this.onchange(); } }
  /** From a tap, or during a row that began with one. */
  play() { if (!this.count || !this.on) return; if (!this.url && !this.fetching && !this.#load(this.order.song >= 0 ? this.order.song : this.order.step(1))) return; this.playing = true; this.held = false; if (!this.fetching) this.element.play()?.catch?.(() => {}); this.#tell(); this.onchange(); }
  pause() { this.playing = false; this.element?.pause(); this.onchange(); }
  /** While the page is hidden: stops, and remembers to go on. */
  hold(on) { if (!this.playing || !this.element) return; this.held = on; if (on) this.element.pause(); else this.element.play()?.catch?.(() => {}); }
  next(by = 1) { if (!this.#load(this.order.step(by))) return; if (this.playing) this.play(); else this.onchange(); }
  previous() { if (this.element && this.element.currentTime > 4) this.element.currentTime = 0; else this.next(-1); }
  /** Play song number i of the list. */
  pick(i) { const at = this.order.list.indexOf(clamp(i, 0, this.count - 1)); if (at < 0) return; this.order.at = at; this.#load(this.order.song); this.play(); }
  /** The buttons on the headphones and the lock screen. */
  #tell() { const m = globalThis.navigator?.mediaSession; if (!m || !globalThis.MediaMetadata) return; m.metadata = new MediaMetadata({ title: this.current }); for (const [what, do_] of [["nexttrack", () => this.next()], ["previoustrack", () => this.previous()], ["play", () => this.play()], ["pause", () => this.pause()]]) try { m.setActionHandler(what, do_); } catch { /* not on this phone */ } }
}
