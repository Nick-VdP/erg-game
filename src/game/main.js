// Ties it together: what is kept on the phone, the rower, the row, the screens around it, and the picture.
import { enterRowingScreen, leaveRowingScreen, takeLock } from "../screen.js";
import { makeRenderer } from "./render.js";
import { Stage } from "./stage.js";
import { Voice } from "./voice.js";
import { evenings, toldIn } from "./tale/index.js";
import { Sound } from "./sound.js";
import { Hud } from "./hud.js";
import { Echo, echoOf } from "./echo.js";
import { Words } from "./words.js";
import { Row } from "./row.js";
import { Lessons } from "./lessons.js";
import { Rower } from "./rower.js";
import { Play } from "./play.js";
import { Sharpness, due as isDue } from "./sharp.js";
import { TOTAL, WORLDS, along } from "./worlds/index.js";
import HOME from "./worlds/home.js";
import { UNITS_PER_METRE } from "./course.js";
import { FRESH, KEY, COPY, Keeper, TELLING, end, settle, whereabouts } from "./journey.js";
import { chosen, expected, suits } from "./plans.js";
import { ahead, usual, wishesFor } from "./wishes.js";
import { award } from "./medals.js";
import { nightOf } from "./nights.js";
import { wear } from "./looks.js";
import { fullness } from "./draw.js";
import { Screens } from "./screens/ui.js";
import { Home } from "./screens/home.js";
import { Teller } from "./screens/tell.js";
import book from "./screens/book.js";
import tonight from "./screens/tonight.js";
import after, { kept } from "./screens/after.js";
import map, { setout } from "./screens/map.js";
import boathouse from "./screens/boathouse.js";
import journal, { found, medal } from "./screens/journal.js";
import settings, { over, restore, retold } from "./screens/settings.js";

const $ = id => document.getElementById(id), now = () => performance.now() / 1000, Q = new URLSearchParams(location.search), LONG_AWAY = 3 * 3600000, WAITING = 25;

// ---- what is kept, and the row that was going on when the page last closed
const BUSY = "erg-rowing", elsewhere = (await navigator.locks?.query().catch(() => null))?.held.some(l => l.name === BUSY);       // a row that is still going on in another tab is not lost
const lengths = WORLDS.map(w => w.metres), keeper = new Keeper(localStorage, lengths), journey = keeper.load(); let trying = Q.has("at"), lost = elsewhere || trying ? null : keeper.lostRow(journey.rows), saved = true;
if (!(lost?.strokes && lost.metres > 20)) lost = null;
if (lost) { settle(journey, lost, lengths); award(journey, journey.rows.at(-1), lost.at); saved = keeper.save(journey); } if (saved && !elsewhere && !trying) keeper.dropRow();
if (trying) { const [id, m] = Q.get("at").split(":"); Object.assign(journey, { world: Math.max(0, WORLDS.findIndex(w => w.id === id)), metres: +m || 0, visit: null, finished: false }); }      // for testing: ?at=river:1200 starts there and keeps nothing

const R = makeRenderer($("view")), stage = new Stage(R), hud = new Hud($("hud")), sound = new Sound(), voice = new Voice(sound), words = new Words(stage.sky), echo = new Echo(stage), sharp = new Sharpness();
voice.show = text => (game.rowing ? words.tell(text, voice.now?.all) : game.teller.show(text)); voice.free = p => p.cue || !game.rowing || (!stage.pulling && !words.named && !game.row?.play.challenge); stage.sound = sound; stage.voice = voice; stage.sky.taken = () => hud.taken;

/** What every part of the game around the row works with. */
const game = {
  journey, keeper, stage, hud, sound, voice, words, echo, row: null, rowing: false, recording: null, home: null,
  note: lost ? "Your last row was cut short, and is kept." : keeper.note === "copy" ? "Your journey was damaged. This is the second copy." : "",
  save() { return trying || keeper.save(journey); },
  /** Takes over what another tab has written since. Before anything is added to the journey, or it would be written over. */
  catchUp() { const j = trying ? null : keeper.newer(); if (!j) return false; for (const k in journey) delete journey[k]; Object.assign(journey, j); return true; },
  /** Settings that work at once. */
  apply() {
    const { size, sharp: s, still, words: shown } = journey.settings; hud.size = size; sharp.set(Q.get("q") ?? s); stage.calm = still; words.lines = shown;
    document.body.classList.toggle("still", still); document.documentElement.style.setProperty("--big", Math.sqrt(size));
  },
  /** The three wishes for the next row. They fit the plan, and how this player rows. */
  wishes() { const at = whereabouts(journey), w = at.home ? HOME : WORLDS[at.world], want = expected(chosen(journey.plan)), u = usual(journey.rows), reach = want?.metres ?? (want?.seconds ? want.seconds * u.metres / Math.max(1, u.seconds) : u.metres); return wishesFor(journey.rows, ahead(w, at.metres, reach, UNITS_PER_METRE, type => suits(journey.plan.kind, type)), want); },
  /** Medals that something other than a row has earned. */
  check() { award(journey); },
  settleIn() { const at = whereabouts(journey); stage.home = !!at.home; stage.ending = at.ending ?? null; stage.enter(at.world, at.metres); sound.world(WORLDS[at.world].id, at.metres / WORLDS[at.world].metres); this.stock(); },
  /** What is told in this world and the next is brought to the phone while there is time. */
  stock() { const at = whereabouts(journey); voice.stock([...toldIn(at.home ? WORLDS.length - 1 : at.world), ...toldIn(at.world + 1)]); },
  visit(world, metres) { journey.visit = { world, metres }; this.save(); this.settleIn(); screens.home(); },
  leaveVisit() { journey.visit = null; this.save(); this.settleIn(); if (screens.top) screens.home(); else this.home.show(); },
  /** Another journey takes this one's place: from a backup, begun again, or (null) erased. */
  replace(j) { if (!j) { localStorage.removeItem(KEY); localStorage.removeItem(COPY); } trying = false; keeper.text = null; keeper.save(j ?? FRESH(), true); keeper.dropRow(); history.go(-screens.stack.length); setTimeout(() => location.replace(location.pathname), 120); },
  saveFile(text, name, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); },
  saveBackup() { this.saveFile(keeper.backup(journey), `let-it-run-${new Date().toISOString().slice(0, 10)}.json`, "application/json"); },
  saveRecording() { this.saveFile(this.recording.join("\n"), "rower-recording.txt", "text/plain"); },

  start() {
    if (!this.rower.ready || this.rowing) return;
    this.catchUp(); const at = whereabouts(journey), pretend = !!this.rower.pretend && !trying; if (at.visit && !journey.visit && !pretend) journey.visit = { world: at.world, metres: at.metres, ...(at.home ? { home: true } : {}) };
    if (stage.index !== at.world || !!stage.home !== !!at.home || Math.abs(stage.metres - at.metres) > 30) this.settleIn();
    navigator.storage?.persist?.().catch(() => {}); this.note = "";
    this.teller.stop(); screens.begin(); sound.start(); this.since = now(); const own = { ...journey.seen };
    this.lessons = trying && !Q.has("learn") ? null : new Lessons(pretend || trying ? () => own : () => journey.seen);      // whoever only watches has learnt nothing yet
    this.row = new Row(this, {
      at, visit: at.visit, until: at.home || journey.finished || journey.ending ? null : [journey.world, journey.metres], plan: journey.plan, wishes: this.wishes(), night: nightOf(Date.now()), stars: journey.stars, stretch: journey.stretch, evening: evenings(journey.rows),
      arrived(world) { if (pretend) return; game.catchUp(); journey.world = world; journey.metres = 0; journey.reached = Math.max(journey.reached, world); game.save(); }, ending(part) { if (pretend) return; game.catchUp(); journey.ending = part; game.save(); }, finished() { if (pretend) return; game.catchUp(); end(journey); game.save(); },
      joined(metres) { if (pretend) return; game.catchUp(); journey.visit = null; journey.metres = Math.floor(metres); game.save(); },
    });
    this.row.pretend = pretend; if (!pretend && !trying) navigator.locks?.request(BUSY, { ifAvailable: true }, held => held && this.rowing && new Promise(done => { this.unlock = done; })).catch(() => {});
    echo.start(echoOf(journey.rows, journey.echo)); this.rowing = true; document.body.classList.add("rowing"); document.body.classList.remove("tools");
    this.rower.start(); enterRowingScreen(); this.invite();
  },
  /** Until the first pull: what to do now. It stays, for the phone may still have to go into its mount and the feet into the straps. */
  invite() { this.late = !!this.rower.link && now() - this.since > WAITING; words.call("Pull when you're ready", "ready", 3600, 0, innerHeight > innerWidth ? "Turn the phone sideways" : this.late ? "Does nothing move? Choose Just Row on the PM5" : this.lessons?.fresh("start", 2) && matchMedia("(pointer: coarse)").matches ? "First put the phone in its mount" : ""); const title = this.row.title; if (title && !stage.sky.busy) stage.sky.write(title[1], { over: title[0], seconds: 3600, mark: 0 }); },
  end() {
    if (!this.rowing) return;
    const { row } = this, from = along(...row.from); if (row.home && !row.visit) row.over = true; const r = row.record();       // on the way home the end of the row is the end of the story
    this.rowing = false; this.rower.stop(); row.leave(); sound.quiet(); echo.stop(); stage.rest(); voice.hush(); words.tell(null); words.clear(); document.body.classList.remove("rowing", "tools", "paused"); leaveRowingScreen();
    if (row.pretend) { this.note = r ? "That was only to look at. Nothing of it is kept." : ""; screens.leaveRow(); this.rower.disconnect(); this.settleIn(); this.rower.look(); return; }      // and the real rower can be connected
    if (!r) { keeper.dropRow(); this.unlock?.(); screens.leaveRow(); this.home.show(); return; }
    this.catchUp(); const earlier = journey.rows.slice(); settle(journey, r, lengths); const last = journey.rows.at(-1), medals = award(journey, last);
    if (this.save()) keeper.dropRow(); else keeper.keepRow(r);         // refused: it stays the row in progress, for the next time the game opens
    this.unlock?.(); this.recording = row.lines; this.home.show();
    const next = whereabouts(journey); if (!!next.home !== !!stage.home || (next.home && Math.abs(next.metres - stage.metres) > 30) || (!next.world && !next.metres && !next.visit)) this.settleIn(); else this.stock();      // also for somebody who has not met her yet: the story begins at the beginning again
    screens.open("after", { row: { ...last, over: r.over }, earlier, medals, before: r.visit || row.over ? along(journey.world, journey.metres) : from, after: along(journey.world, journey.metres) }, true);
  },
};
game.rower = new Rower({ packet, changed: () => { game.home?.show(); if (!game.rowing && ["tonight", "settings"].includes(screens.top?.name)) screens.again(); }, dropped: s => { if (game.rowing) words.call(s === "lost" ? "No connection" : "Reconnecting", "", 6, 3, s === "lost" ? "" : "Row on. Your metres count"); }, play: () => game.row?.play });
const screens = game.screens = new Screens(game, { tonight, after, row: kept, book, map, setout, boathouse, journal, medal, thing: found, settings, restore, retold, over }); game.teller = new Teller(game);
game.apply(); stage.dress(wear(journey)); game.settleIn(); game.home = new Home(game, $("menu"), $("chips"));
if (!trying) game.rower.look();

function packet(id, bytes, t) { if (game.rowing) game.row.feed(id, bytes, t); }

// in the middle of rowing it takes a second tap: the first may have been a drop of sweat, or a hand on its way to the mount
let sure = 0; const calm = () => { sure = 0; $("end").textContent = "End row"; };
$("end").onclick = () => { if (now() < sure || document.body.classList.contains("paused")) { calm(); game.end(); return; } sure = now() + 5; $("end").textContent = "Tap again to end"; game.tools(); };
$("mute").onclick = () => { $("mute").textContent = sound.toggle() ? "Sound off" : "Sound on"; };
// a tap while rowing shows the buttons for a moment, and asks for full screen again if it was left
let toolTimer;
game.tools = () => { document.body.classList.add("tools"); clearTimeout(toolTimer); toolTimer = setTimeout(() => { document.body.classList.remove("tools"); calm(); }, 5000); };
document.addEventListener("click", e => { if (!game.rowing || e.target.closest("button")) return; if (!document.fullscreenElement) enterRowingScreen(); game.tools(); });
// a mouse, on a computer or a TV: moving it shows them too, and otherwise it is out of the picture
document.addEventListener("pointermove", e => { if (game.rowing && e.pointerType === "mouse" && Math.abs(e.movementX) + Math.abs(e.movementY) > 2) game.tools(); });
// the row so far is kept every few seconds, in case the page closes
const keepRow = () => { if (game.rowing && !stage.crossing && !trying && !game.row.pretend) { const r = game.row.record(); if (r) keeper.keepRow(r); } };
setInterval(() => { if (!game.rowing) return; keepRow(); takeLock(); if (game.rower.away) words.call("Reconnecting", "", 5.5, 0, "Row on. Your metres count"); else if (game.row.first === null && (!words.shown || (!game.late && now() - game.since > WAITING))) game.invite(); }, 5000);
addEventListener("pagehide", keepRow); addEventListener("beforeunload", e => { if (game.rowing && !trying) { keepRow(); e.preventDefault(); } });          // pulled down by accident, or back twice: the browser asks first
document.addEventListener("fullscreenchange", () => { if (game.rowing && !document.fullscreenElement) words.call("Tap for full screen", "", 5, 1); });
let left = Date.now();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { left = Date.now(); keepRow(); if (!game.rowing) { game.teller.stop(); sound.stop(); } return; }
  if (screens.top) screens.top.since = performance.now();      // the browser may have thrown the still picture away
  if (trying || game.rowing) return;
  if (Date.now() - left > LONG_AWAY && !game.rower.link && !screens.top) return location.reload();      // left open since another day: begin afresh, with the newest game
  game.rower.look();
});
// another tab has written the journey
addEventListener("storage", e => { if (e.key !== KEY || game.rowing || !game.catchUp()) return; game.apply(); stage.dress(wear(journey)); game.settleIn(); if (screens.top) screens.again(); game.home.show(); });
addEventListener("resize", () => { if (!game.rowing) game.home.frame(); else if (game.row.first === null) game.invite(); });
// Chrome says when the game can be put on the home screen; the settings offer it
addEventListener("beforeinstallprompt", e => { e.preventDefault(); game.install = e; }); addEventListener("appinstalled", () => { game.install = null; });

// ---- sixty times a second
let fast = false, wrong = "", before = now(), ready = false, frames = 0, fpsAt = before;
function frame() {
  requestAnimationFrame(frame);
  if (fast) return;
  const t = now(); if (!isDue(t - before, journey.settings.full)) return;
  const dt = Math.min(.1, t - before), covered = ready && screens.covers; if (ready && !covered && !stage.crossing) sharp.took((t - before) * 1000); before = t;
  const was = R.size().join(); R.resize(...sharp.fit(innerWidth, innerHeight)); const turned = was !== R.size().join(); hud.layout(innerWidth, innerHeight); try { step(t, dt); } catch (e) { if (e.message !== wrong) console.error(e); wrong = e.message; }       // whatever goes wrong, the row and the picture go on
  if (!covered || turned) stage.render();          // beside a page the picture stands still, and the phone stays cool
  if (!ready) { const l = stage.loaded; $("built").textContent = stage.failed || `${Math.round(l * 100)}%`; if (l >= 1) { ready = true; document.body.classList.add("ready"); if (!trying && journey.telling < TELLING && !screens.top) screens.open("retold"); } }
  if (Q.has("fps")) { frames++; if (t - fpsAt > 1) { $("fps").hidden = false; $("fps").textContent = `${Math.round(frames / (t - fpsAt))} fps, ${R.size().join("×")}, ${(R.gl.info.render.triangles / 1e6).toFixed(2)}M triangles`; frames = 0; fpsAt = t; } }
}
/** Everything that happens in a slice of time. */
function step(t, dt) {
  const { rowing, row } = game, play = rowing ? row.play : null, at = rowing ? null : whereabouts(journey);
  if (!rowing && voice.telling) sound.idle = 0; stage.safely(() => voice.tick(t)); if (rowing) stage.safely(() => row.tick(t, dt));
  const world = rowing ? row.world : at.world, metres = rowing ? row.place : at.metres;
  stage.safely(() => sound.tick(dt, play, metres / WORLDS[world].metres, rowing && !row.silent ? row.erg.state.speed : 0));
  stage.unrowed = rowing && row.first === null;
  stage.tick(dt, { metres, speed: rowing && !row.silent ? row.erg.state.speed : 0, menu: !rowing, reach: play?.reach ?? 1, boost: rowing && play.boost > 0, power: play?.power ?? null, calm: play?.power === "calm", streak: play ? play.streak : 5, lift: play?.lift ?? 0, pass: item => row.play.pass(item) });
  const [w, m] = rowing && !row.visit ? [world, metres] : [journey.world, journey.metres]; stage.moon.full = stage.home ? 1 : fullness(along(w, m) / TOTAL); const only = stage.bare === "note"; document.body.classList.toggle("bare", rowing && !!((stage.bare && !only) || stage.crossing || row.clock < row.named2)); document.body.classList.toggle("lone", rowing && only); document.body.classList.toggle("paused", rowing && row.paused); document.body.classList.toggle("arrived", rowing && row.over);
  if (rowing && !stage.crossing && row.world === stage.index) { row.show(t); echo.tick(dt, row.time, row.erg.state.metres, row.base - row.offset); }
}

// a whole copy of the game is kept on the phone, from the very first visit on: see sw.js
if ("serviceWorker" in navigator && self === top) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => { voice.had.clear(); game.stock(); });      // on the first visit, and after an update, the first recordings came before there was somebody to keep them
}
requestAnimationFrame(frame);

/** For tests: row metres with the simulated rower, then let seconds pass, all at once and without drawing. */
async function runFast(metres, seconds = 0) {
  const { rower } = game, { sim } = rower; if (!sim) return; rower.stop(); fast = true; let t = now(); const { erg } = game.row, goal = erg.state.metres + metres;
  for (let left = seconds; erg.state.metres < goal || left > 0;) {
    if (erg.state.metres >= goal) left -= .05;
    sim.watts = rower.effort();
    if ((due += .05) >= .1) { due -= .1; game.row.packet = now(); sim.advance(.1); }
    step(t += .05, .05); if (stage.crossing || Math.random() < .05) await new Promise(r => setTimeout(r));
  }
  for (let i = 0; i < 400 && stage.loaded < 1; i++) await new Promise(r => setTimeout(r, 25));
  fast = false; before = now(); sim.start();
}
let due = 0;
const idle = new Play();
window.game = { fast: runFast, step, stage, R, journey, voice, sound, all: game, screens, get play() { return game.row?.play ?? idle; }, get erg() { return game.row?.erg; }, get ready() { return ready; }, get story() { return game.row?.story; }, tune: sharp };
