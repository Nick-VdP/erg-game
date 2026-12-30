// The words over the world while rowing: few, large, and never in a hurry. A call asks for something or celebrates;
// the line is what the voice says.
const $ = id => document.getElementById(id);

export class Words {
  constructor() { this.until = 0; this.weight = 0; this.lines = true; }
  /** weight: 0 is only nice to know, 1 is a moment, 2 asks for something. A light one never takes the place of a heavy one that has just come. */
  call(text, kind = "", seconds = 2.6, weight = 1) {
    const t = performance.now() / 1000; if (!text || (weight < this.weight && t < this.until)) return false;
    const c = $("call"); c.textContent = text; c.className = `${kind}${text.length > 18 ? " small" : ""}`; void c.offsetWidth; c.classList.add("on");
    this.weight = weight; this.until = t + Math.min(seconds, 2.2); clearTimeout(this.timer); this.timer = setTimeout(() => { c.classList.remove("on"); this.weight = 0; }, seconds * 1000);
    return true;
  }
  /** Is something being said that a call of the same weight would cut off? */
  get busy() { return performance.now() / 1000 < this.until; }
  /** Seconds since the last call. */
  get idle() { return performance.now() / 1000 - this.until; }
  clear() { $("call").classList.remove("on"); $("line").classList.remove("on"); this.weight = 0; }
  say(text, seconds) { if (!this.lines) return; const c = $("line"); c.textContent = text; c.classList.add("on"); clearTimeout(this.wait); this.wait = setTimeout(() => c.classList.remove("on"), seconds * 1000); }
}
