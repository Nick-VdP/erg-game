// Where the player's own songs are kept between visits: in the phone's own database for this page. They never leave the
// phone. Whatever goes wrong here (no room, a private window, a database that will not open) costs nothing but the keeping.
const NAME = "erg-songs", NAMES = "names", SONGS = "songs";
const done = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });

export class Kept {
  constructor(base = (() => { try { return globalThis.indexedDB; } catch { return null; } })()) { this.base = base ?? null; this.open_ = null; }
  #open() {
    if (!this.base) return Promise.reject(new Error("no database"));
    return this.open_ ??= new Promise((ok, no) => {
      const q = this.base.open(NAME, 1); q.onupgradeneeded = () => { q.result.createObjectStore(NAMES, { keyPath: "id", autoIncrement: true }); q.result.createObjectStore(SONGS); };
      q.onsuccess = () => { const db = q.result; db.onversionchange = db.onclose = () => { db.close?.(); this.open_ = null; }; ok(db); }; q.onerror = () => { this.open_ = null; no(q.error); }; q.onblocked = () => no(new Error("blocked"));
    });
  }
  /** Runs work(names, songs) and is done when all of it is written, or none. */
  async #all(mode, work) { const db = await this.#open(); return new Promise((ok, no) => { const t = db.transaction([NAMES, SONGS], mode); let out; t.oncomplete = () => ok(out); t.onabort = t.onerror = () => no(t.error ?? new Error("not kept")); Promise.resolve(work(t.objectStore(NAMES), t.objectStore(SONGS))).then(v => { out = v; }, e => { try { t.abort(); } catch { /* over already */ } no(e); }); }); }
  /** [{ id, name, type, size }], in the order they were added. */
  list() { return this.#all("readonly", names => done(names.getAll())); }
  /** Keeps one file, and gives it a number. The song and its name are written together, so there is never one without the other. */
  add(file) { return this.#all("readwrite", async (names, songs) => { const id = await done(names.add({ name: file.name, type: file.type || "", size: file.size || 0 })); await done(songs.put(file, id)); return id; }); }
  song(id) { return this.#all("readonly", (names, songs) => done(songs.get(id))); }
  remove(id) { return this.#all("readwrite", (names, songs) => Promise.all([done(names.delete(id)), done(songs.delete(id))])); }
  clear() { return this.#all("readwrite", (names, songs) => Promise.all([done(names.clear()), done(songs.clear())])); }
}
