// The rower the player sits on: found again by itself where the browser allows it, chosen from the browser's list otherwise,
// or simulated for a look without one.
import { awaken, connect, known, supported } from "../bluetooth.js";
import { SimErg } from "../sim.js";

const SAYS = { connecting: "Connecting…", reconnecting: "Connection lost. Reconnecting…", lost: "The PM5 is out of reach or asleep. Pull the handle once, then connect again." };
/** What went wrong, told as what to do now. The browser's own sentences (Chromium: bluetooth_error.cc) are for whoever built it, and it calls nearly everything "not found". */
export function advice({ name = "", message = "" }, tries = 1) {
  if (/adapter|not available/i.test(message)) return "Turn on Bluetooth on this device, then connect again.";
  if (/denied|permission to scan/i.test(message)) return "Chrome may not look for the PM5 yet. Allow it Nearby devices, in the phone's settings under Apps, Chrome, Permissions.";
  if (/policy|disabled|blocked|not supported on/i.test(message) || name === "SecurityError") return "Bluetooth is blocked here. Open this page by itself, in Chrome.";
  if (/No (Services|Characteristics)/i.test(message)) return "That was not a PM5. Connect again, and pick the name that begins with PM5.";
  if (name === "NotFoundError" && !/doesn't exist/i.test(message)) return "No PM5 in the list? On the PM5 choose Connect, then tap here again.";
  return tries > 1 ? "Still no answer. Close other rowing apps, on every phone near the PM5, and connect again." : "The PM5 did not answer. Pull the handle once, choose Connect on the PM5, and try again.";
}
/** Where there is no Bluetooth for a page: what to do, and on Android a link that opens this page in Chrome. */
export function elsewhere(agent = navigator.userAgent, touch = navigator.maxTouchPoints, at = location) {
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touch > 1)) return { says: "An iPhone or iPad can't reach the PM5. Open this page in Chrome on an Android phone, or on a computer.", link: null };
  if (/Android/.test(agent)) return { says: "This browser can't reach the PM5. Open the page in Chrome.", link: `intent://${at.host}${at.pathname}#Intent;scheme=https;package=com.android.chrome;end` };
  return { says: "This browser can't reach the PM5. Open the page in Chrome or Edge.", link: null };
}

export class Rower {
  /** packet(id, bytes, seconds) gets everything the rower sends. changed() is called when state, name or message change. dropped(state) while rowing. */
  constructor({ packet, changed, dropped = () => {}, play = () => null }) { Object.assign(this, { packet, changed, dropped, play, name: null, message: "", busy: false, rowing: false, link: null, sim: null, waiting: null, seen: [], tries: 0 }); }
  /** Null, or why this browser can't connect at all, and what to do. */
  get barred() { return supported() ? null : elsewhere(); }
  get ready() { return !!this.name; }
  #set(name, message) { this.name = name; this.message = message; this.busy = false; this.changed(); }
  #say(message, busy = false) { this.message = message; this.busy = busy; this.changed(); }

  /** Looks for a rower that was used before. When it wakes up it is connected without a tap. Does nothing where the browser can't. */
  async look() {
    if (this.ready || this.busy || this.waiting) return;
    this.seen = await known(); if (!this.seen.length || this.ready) return;
    if (this.seen.some(d => d.watchAdvertisements)) this.#say("Pull the handle once, and the PM5 connects by itself.");
    const stop = this.waiting = new AbortController(), found = await awaken(this.seen, stop.signal);
    if (this.waiting === stop) { this.waiting = null; if (!found && !this.ready && !this.busy) this.#say(""); }
    if (found && !this.ready && !this.busy) await this.#open(found, true);
  }
  /** From a tap. */
  async connect() {
    if (this.busy) return;
    if (this.barred) return this.#say(this.barred.says);
    this.waiting?.abort(); this.waiting = null; await this.#open();
  }
  async #open(device, quiet = false) {
    this.#say(quiet ? "There is your PM5…" : "Choose the PM5 in the list.", true);
    try {
      const link = await connect({ device, onPacket: this.packet, hopeful: () => this.rowing, onState: s => {
        if (s !== "live" && s !== "connecting") this.dropped(s);
        if (s === "live" && this.ready) this.#say(""); else if (s === "lost") { this.link = null; this.#set(null, SAYS.lost); this.look(); } else if (SAYS[s]) this.#say(SAYS[s], s === "connecting");
      } });
      this.link = link; this.tries = 0; this.#set(link.name, "");
    } catch (e) { if (!["NotFoundError", "SecurityError"].includes(e.name)) this.tries++; this.#set(null, quiet ? "" : advice(e, this.tries)); }
  }
  /** Is a row waiting for the connection to come back? */
  get away() { return !!this.link && !this.link.live; }
  /** Watch without rowing. Not while a real rower is being connected: both would row at once. */
  simulate() { if (this.busy) return; this.waiting?.abort(); this.waiting = null; this.pretend = true; this.#set("Simulated rower", "Only to watch: nothing of it is kept."); }
  /** How hard the simulated rower pulls: it does what the game asks for. */
  effort() { const p = this.play(); return !p ? 150 : p.challenge?.type === "rest" ? (p.challenge.each && p.challenge.held ? 150 : 0) : (p.ready && !p.glides) || p.challenge?.type === "strong" ? 205 : p.hard ? 172 : p.easing ? 105 : 150; }
  start() {
    this.rowing = true; if (!this.pretend) return;
    this.sim = new SimErg({ onPacket: this.packet, watts: 150, rate: 22, wobble: .05 }); this.sim.start(); this.timer = setInterval(() => { this.sim.watts = this.effort(); }, 200);
  }
  stop() { this.rowing = false; this.sim?.stop(); clearInterval(this.timer); }
  disconnect() { this.stop(); this.link?.close(); this.link = null; this.pretend = false; this.#set(null, ""); }
}
