// The player's own songs, from files on the phone. They are only read, never sent anywhere.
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
  /** onchange() is called when the list, the song or play and pause change. */
  constructor(settings, { make = () => new Audio(), address = f => URL.createObjectURL(f), forget = u => URL.revokeObjectURL(u), random } = {}) { this.settings = settings; this.make = make; this.address = address; this.forget = forget; this.files = []; this.order = new Order(random); this.element = null; this.url = null; this.playing = false; this.failed = 0; this.onchange = () => {}; this.oncreate = () => {}; }
  /** What the menu can show: the names, in the order they were chosen. */
  get list() { return this.files.map(f => f.name.replace(/\.[^.]+$/, "")); }
  get count() { return this.files.length; }
  get current() { const f = this.files[this.order.song]; return f ? f.name.replace(/\.[^.]+$/, "") : ""; }
  get shuffle() { return this.settings.shuffle; }
  set shuffle(on) { this.settings.shuffle = !!on; this.settings.keep(); this.order.deal(this.count, this.settings.shuffle, this.order.song); this.onchange(); }
  /** Add files from a file picker. Returns how many of them were songs. */
  add(files) {
    const good = Array.from(files || []).filter(f => /^audio\//.test(f.type || "") || AUDIO.test(f.name)); if (!good.length) return 0;
    this.files.push(...good); this.order.deal(this.count, this.settings.shuffle, this.order.song); this.failed = 0; this.onchange(); return good.length;
  }
  clear() { this.pause(); this.files = []; this.order.deal(0, false); this.#drop(); this.onchange(); }
  #drop() { if (this.url) this.forget(this.url); this.url = null; if (this.element) this.element.removeAttribute?.("src"); }
  #load(i) {
    if (i < 0) return false;
    if (!this.element) { const e = this.element = this.make(); e.preload = "auto"; e.addEventListener("ended", () => this.next()); e.addEventListener("error", () => { if (this.url && this.playing && ++this.failed < this.count) this.next(); else if (this.url) { this.playing = false; this.onchange(); } }); e.addEventListener("playing", () => { this.failed = 0; if (!this.held && !this.playing) { this.playing = true; this.onchange(); } }); e.addEventListener("pause", () => { if (this.playing && !e.ended && !this.held) { this.playing = false; this.onchange(); } }); this.oncreate(e); }
    this.#drop(); this.url = this.address(this.files[i]); this.element.src = this.url; return true;
  }
  /** From a tap, or during a row that began with one. */
  play() { if (!this.count) return; if (!this.url && !this.#load(this.order.song >= 0 ? this.order.song : this.order.step(1))) return; this.playing = true; this.held = false; this.element.play()?.catch?.(() => {}); this.#tell(); this.onchange(); }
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
