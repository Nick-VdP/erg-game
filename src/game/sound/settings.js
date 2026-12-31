// What the player chose for the sound, kept on the phone.
import { clamp } from "../maths.js";

/** For the menu: what there is to choose from, in words. */
export const MODES = [
  { id: "full", name: "Game music", about: "Music that follows your strokes" },
  { id: "own", name: "My own music", about: "Spotify, or songs from this phone. The game adds only water and oars" },
  { id: "silent", name: "Silent", about: "No sound at all" },
];
const KEY = "erg-sound", FRESH = { mode: "full", volume: .8, speech: { full: true, own: false }, shuffle: false, songs: true };

export class Settings {
  constructor(store = (() => { try { return globalThis.localStorage; } catch { return null; } })()) {
    this.store = store; let kept = {}; try { kept = JSON.parse(store?.getItem(KEY) || "{}") || {}; } catch { /* unreadable: start again */ }
    this.mode = MODES.some(m => m.id === kept.mode) ? kept.mode : FRESH.mode; this.volume = Number.isFinite(kept.volume) ? clamp(kept.volume) : FRESH.volume;
    this.speech = { full: typeof kept.speech?.full === "boolean" ? kept.speech.full : FRESH.speech.full, own: typeof kept.speech?.own === "boolean" ? kept.speech.own : FRESH.speech.own }; this.shuffle = kept.shuffle === true; this.songs = kept.songs !== false;
  }
  keep() { try { this.store?.setItem(KEY, JSON.stringify({ mode: this.mode, volume: this.volume, speech: this.speech, shuffle: this.shuffle, songs: this.songs })); } catch { /* private window: this visit still works */ } }
}
