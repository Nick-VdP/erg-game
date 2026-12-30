// The rower the player sits on: found again by itself where the browser allows it, chosen from the browser's list otherwise,
// or simulated for a look without one.
import { awaken, connect, known, supported } from "../bluetooth.js";
import { SimErg } from "../sim.js";

const SAYS = { connecting: "Connecting…", reconnecting: "Connection lost. Reconnecting…", lost: "The rower is out of reach. Connect again." };

export class Rower {
  /** packet(id, bytes, seconds) gets everything the rower sends. changed() is called when state, name or message change. dropped(state) while rowing. */
  constructor({ packet, changed, dropped = () => {}, play = () => null }) { Object.assign(this, { packet, changed, dropped, play, name: null, message: "", busy: false, rowing: false, link: null, sim: null, waiting: null, seen: [] }); }
  get ready() { return !!this.name; }
  #set(name, message) { this.name = name; this.message = message; this.busy = false; this.changed(); }
  #say(message, busy = false) { this.message = message; this.busy = busy; this.changed(); }

  /** Looks for a rower that was used before. When it wakes up it is connected without a tap. Does nothing where the browser can't. */
  async look() {
    if (this.ready || this.busy || this.waiting) return;
    this.seen = await known(); if (!this.seen.length || this.ready) return;
    if (this.seen.some(d => d.watchAdvertisements)) this.#say("Pull once, and your rower connects by itself.");
    const stop = this.waiting = new AbortController(), found = await awaken(this.seen, stop.signal);
    if (this.waiting === stop) { this.waiting = null; if (!found && !this.ready && !this.busy) this.#say(""); }
    if (found && !this.ready && !this.busy) await this.#open(found, true);
  }
  /** From a tap. */
  async connect() {
    if (this.busy) return;
    if (!supported()) return this.#say("This browser can't use Bluetooth. Open this page in Chrome on Android.");
    this.waiting?.abort(); this.waiting = null; await this.#open();
  }
  async #open(device, quiet = false) {
    this.#say(quiet ? "There is your rower…" : "", true);
    try {
      const link = await connect({ device, onPacket: this.packet, hopeful: () => this.rowing, onState: s => {
        if (s !== "live" && s !== "connecting") this.dropped(s);
        if (s === "live" && this.ready) this.#say(""); else if (s === "lost") { this.link = null; this.#set(null, SAYS.lost); this.look(); } else if (SAYS[s]) this.#say(SAYS[s], s === "connecting");
      } });
      this.link = link; this.#set(link.name, "");
    } catch (e) { this.#set(null, quiet || e.name === "NotFoundError" ? "" : e.name === "SecurityError" ? "The site showing this page blocks Bluetooth." : `Could not connect. ${e.message}`); }
  }
  /** Is a row waiting for the connection to come back? */
  get away() { return !!this.link && !this.link.live; }
  /** Watch it row by itself. Not while a real rower is being connected: both would row at once. */
  simulate() { if (this.busy) return; this.waiting?.abort(); this.waiting = null; this.pretend = true; this.#set("Simulated rower", "Simulated rower ready"); }
  /** How hard the simulated rower pulls: it does what the game asks for. */
  effort() { const p = this.play(); return !p ? 150 : p.challenge?.type === "rest" ? (p.challenge.each && p.challenge.held ? 150 : 0) : (p.ready && !p.glides) || p.challenge?.type === "strong" ? 205 : p.hard ? 172 : p.easing ? 105 : 150; }
  start() {
    this.rowing = true; if (!this.pretend) return;
    this.sim = new SimErg({ onPacket: this.packet, watts: 150, rate: 22, wobble: .05 }); this.sim.start(); this.timer = setInterval(() => { this.sim.watts = this.effort(); }, 200);
  }
  stop() { this.rowing = false; this.sim?.stop(); clearInterval(this.timer); }
  disconnect() { this.stop(); this.link?.close(); this.link = null; this.pretend = false; this.#set(null, "Disconnected"); }
}
