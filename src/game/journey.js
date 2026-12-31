// The journey that is kept on this phone: where you are, every row, what you own. Losing it would be the worst
// thing this game could do, so there is always a second copy, and nothing that cannot be read is thrown away.
import { thin } from "./log.js";
import { met } from "./draw.js";
import { find } from "./finds.js";
import { START } from "./worlds/home.js";

export const KEY = "erg-journey", COPY = "erg-journey-copy", BROKEN = "erg-journey-broken", NOW = "erg-row";
export const VERSION = 3;
export const TELLING = 1;             // which telling of the story this journey has been offered from its beginning: whoever set out with an older one is asked once, see screens/settings.js
const ROOM = 1_600_000;             // characters for one copy. A browser gives about 5 million in all, and there are two copies
const FINE = 40, FAIR = 240;        // the newest rows keep every slice, the next ones fewer, the oldest just their shape

export const FRESH = () => ({
  version: VERSION, world: 0, metres: 0, reached: 0, finished: false, laps: 0, visit: null, telling: TELLING,
  total: 0, crystals: 0, earned: 0, score: 0, rows: [], medals: {}, granted: 0, stars: {}, stretch: null, found: {},
  owned: [], look: {}, plan: { kind: "free", size: 1 }, echo: "off", weekly: 3, seen: {},
  settings: { words: true, size: 1, sharp: "auto", full: false, still: false },
});

const num = (v, d = 0, lo = 0, hi = Infinity) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const object = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});

/** Makes a journey of whatever was kept, by any version of the game. worlds: the length of each world, in metres. Null if it is not one. */
export function migrate(raw, worlds) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !("metres" in raw || "rows" in raw || "total" in raw)) return null;
  const j = { ...FRESH(), ...raw }, last = worlds.length - 1;
  j.rows = (Array.isArray(raw.rows) ? raw.rows : []).filter(r => r && typeof r === "object" && num(r.metres, -1) >= 0 && num(r.at, -1) >= 0).map(r => ({ ...r, seconds: num(r.seconds), strokes: num(r.strokes), clean: num(r.clean, 0, 0, 100), score: num(r.score), crystals: num(r.crystals), best: num(r.best), world: Math.floor(num(r.world, 0, 0, last)) }));
  j.world = Math.floor(num(raw.world, 0, 0, last)); j.metres = num(raw.metres);
  // the first version had one river without an end
  while (j.metres > worlds[j.world] && j.world < last && !raw.version) { j.metres -= worlds[j.world]; j.world++; }
  j.metres = Math.min(j.metres, worlds[j.world]);
  const rowed = j.rows.reduce((a, r) => a + r.metres, 0);
  j.total = Math.max(num(raw.total), raw.total ? 0 : Math.max(rowed, j.metres));
  j.crystals = Math.floor(num(raw.crystals)); j.score = num(raw.score); j.earned = Math.max(num(raw.earned), j.crystals);
  j.reached = Math.floor(Math.max(num(raw.reached, 0, 0, last), j.world)); j.finished = !!raw.finished; j.laps = Math.max(Math.floor(num(raw.laps)), j.finished ? 1 : 0);
  j.visit = raw.visit && typeof raw.visit === "object" && num(raw.visit.world, -1) >= 0 && raw.visit.world <= j.reached ? { world: Math.floor(raw.visit.world), metres: num(raw.visit.metres, 0, 0, worlds[Math.floor(raw.visit.world)]), ...(raw.visit.home ? { home: true } : {}) } : null;
  j.stretch = raw.stretch && typeof raw.stretch === "object" ? raw.stretch : null;
  for (const k of ["medals", "look", "seen", "plan", "stars", "found"]) j[k] = { ...FRESH()[k], ...object(raw[k]) };
  j.settings = { ...FRESH().settings, ...object(raw.settings) };
  j.owned = Array.isArray(raw.owned) ? raw.owned.filter(x => typeof x === "string") : []; j.granted = num(raw.granted); j.weekly = Math.round(num(raw.weekly, 3, 1, 7));
  if (!["off", "last", "best"].includes(j.echo)) j.echo = "off";
  j.telling = j.world || j.metres || j.finished ? num(raw.telling) : TELLING;
  j.version = Math.max(VERSION, num(raw.version));      // a newer game may have written it: leave its number, and everything it added
  return j;
}

/** Old rows keep their numbers for ever, and lose detail step by step. */
export function slim(rows, tight = 1) {
  const n = rows.length;
  return rows.map((r, i) => (r.t ? thin(r, Math.max(12, Math.round((n - i <= FINE ? 720 : n - i <= FAIR ? 90 : 30) / tight))) : r)).map((r, i) => (n - i > FAIR && r.wishes ? (({ wishes, ...rest }) => rest)(r) : r));
}

export class Keeper {
  constructor(storage, worlds) { this.storage = storage; this.worlds = worlds; this.text = null; this.note = null; }
  #read(key) { try { return this.storage.getItem(key); } catch { return null; } }
  #parse(text) { try { return text ? migrate(JSON.parse(text), this.worlds) : null; } catch { return null; } }
  load() {
    const text = this.#read(KEY), copy = this.#read(COPY), a = this.#parse(text), b = this.#parse(copy);
    if (a) { this.text = text; return a; }
    if (text) { try { this.storage.setItem(BROKEN, text); } catch { /* no room: the copy matters more */ } }
    if (b) { this.note = "copy"; this.text = copy; return b; }
    if (text) this.note = "broken";
    return FRESH();
  }
  /** Another tab may have written since. Whatever this one has not changed itself is taken from there, above all a row. */
  #join(j) { const own = this.text, other = this.newer(); if (!other) return; const was = this.#parse(own) ?? FRESH(); for (const k in other) if (JSON.stringify(j[k]) === JSON.stringify(was[k])) j[k] = other[k]; }
  /** Writes the journey, after moving the last good one to the second place. alone: it takes the place of whatever is there. Returns false if the phone refused. */
  save(j, alone = false) {
    if (!alone) this.#join(j);
    for (const tight of [1, 2, 6, 40]) {
      if (tight > 1 || j.rows.length > FINE) j.rows = slim(j.rows, tight);
      const text = JSON.stringify(j);
      if (text.length > ROOM && tight < 40) continue;
      try {
        if (this.text && this.text !== text) this.storage.setItem(COPY, this.text);
        this.storage.setItem(KEY, text); this.text = text; return true;
      } catch { try { this.storage.removeItem(COPY); this.storage.setItem(KEY, text); this.text = text; return true; } catch { /* still no room: thin out further */ } }
    }
    return false;
  }
  /** The journey as another tab has left it since this one last read or wrote it. Null if there is nothing newer. */
  newer() { const text = this.#read(KEY), j = text && text !== this.text ? this.#parse(text) : null; if (j) this.text = text; return j; }
  /** Everything as one text, to be kept somewhere else. */
  backup(j) { return JSON.stringify({ game: "Let It Run", saved: new Date().toISOString(), journey: j }); }
  /** Reads such a text. Throws a sentence for the player if it is not one. */
  restore(text) {
    let raw; try { raw = JSON.parse(text); } catch { throw new Error("This file can't be read."); }
    const j = migrate(raw?.journey ?? raw, this.worlds);
    if (!j) throw new Error("This file holds no journey.");
    return j;
  }
  // the row that is going on, written every few seconds in case the page closes
  keepRow(r) { try { this.storage.setItem(NOW, JSON.stringify(r)); } catch { /* the row itself goes on */ } }
  dropRow() { try { this.storage.removeItem(NOW); } catch { /* nothing kept */ } }
  /** The row that was cut short. Null if there is none, if it can't be counted, or if it was already: rows are those that were. */
  lostRow(rows = []) {
    let r; try { r = JSON.parse(this.#read(NOW)); } catch { return null; }
    const whole = r && Array.isArray(r.to) && this.worlds[r.to[0]] > 0 && [r.at, r.metres, r.seconds, r.strokes, r.clean, r.best, r.score, r.crystals, r.to[1]].every(Number.isFinite), last = rows.at(-1);
    return whole && !(last && r.at <= last.at && r.at > last.at - last.seconds * 1000 - 60000) ? r : null;
  }
}

/** The story has come to its end. It counts once, at the moment it is told or else with the row it was rowed in, whichever is kept first. */
export function end(j) { if (!j.finished) j.laps++; j.finished = true; j.ending = null; }
/** Adds a finished row to the journey, and moves the journey on unless it was only a visit to a place rowed before. worlds: the length of each, in metres. */
export function settle(j, r, worlds = []) {
  let { over, to, stretch, finds, ...kept } = r; const gained = r.crystals + (r.bonus || 0), found = find(j, r, finds || 1);
  for (const [k, i, n] of r.stars ?? []) j.stars[`${k}:${i}`] = Math.max(n, j.stars[`${k}:${i}`] ?? 0);
  j.stretch = stretch ?? null; j.rows.push({ ...kept, to, ...(found.length ? { found } : {}) }); j.total += r.metres; j.crystals += gained; j.earned += gained; j.score += r.score; j.granted += r.granted || 0;
  // stopped just as the next world was coming into view: that is where the next row begins
  if (to[1] >= worlds[to[0]]) to = r.visit ? [to[0], 0] : to[0] < worlds.length - 1 ? [to[0] + 1, 0] : to;
  if (r.visit) j.visit = { world: to[0], metres: Math.floor(to[1]), ...(r.home ? { home: true } : {}) };
  else { [j.world, j.metres] = to; j.visit = null; j.reached = Math.max(j.reached, j.world); if (over) end(j); }
  return j;
}
/**
 * Where the next row begins: a place being visited, or where the journey is. home: on your own river after the story, with her in the sky
 * (worlds/home.js); once the story is finished that is where every row is, unless a place on the map was chosen. j.ending tells how far a row
 * came that was ended in the middle of the ending: "tide", she is in her place; "home", you are on your way home.
 */
export const whereabouts = j => (j.visit ? { ...j.visit, visit: true } : j.finished ? { world: 0, metres: 0, visit: true, home: true } : j.ending === "home" ? { world: 0, metres: START, visit: false, home: true } : { world: j.world, metres: j.world || met(j.metres) ? j.metres : 0, visit: false, ...(j.ending ? { ending: j.ending } : {}) });
/** The journey from its beginning again. Everything that was earned stays. unheard: the story as it is told now has never been told to this player, so the book begins at its first page as well (screens/book.js). */
export function anew(j, unheard = false) { j.world = 0; j.metres = 0; j.finished = false; j.visit = null; j.ending = null; if (unheard) j.book = { from: Date.now(), laps: j.laps }; return j; }
