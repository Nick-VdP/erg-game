// Ties it together: what is kept on the phone, the rower, the row, the screens around it, and the picture.
import { enterRowingScreen, leaveRowingScreen } from "../screen.js";
import { makeRenderer } from "./render.js";
import { Stage } from "./stage.js";
import { Voice } from "./voice.js";
import { Sound } from "./sound.js";
import { Hud } from "./hud.js";
import { Echo, echoOf } from "./echo.js";
import { Words } from "./words.js";
import { Row } from "./row.js";
import { Rower } from "./rower.js";
import { Play } from "./play.js";
import { Sharpness } from "./sharp.js";
import { TOTAL, WORLDS, along } from "./worlds/index.js";
import { MARK_EVERY, UNITS_PER_METRE } from "./course.js";
import { FRESH, KEY, COPY, Keeper, settle, whereabouts } from "./journey.js";
import { chosen, expected, suits } from "./plans.js";
import { ahead, usual, wishesFor } from "./wishes.js";
import { award } from "./medals.js";
import { wear } from "./looks.js";
import { fullness } from "./draw.js";
import { Screens } from "./screens/ui.js";
import { Home } from "./screens/home.js";
import tonight from "./screens/tonight.js";
import after, { kept } from "./screens/after.js";
import map, { setout } from "./screens/map.js";
import boathouse from "./screens/boathouse.js";
import journal, { medal } from "./screens/journal.js";
import settings, { over, restore } from "./screens/settings.js";

const $ = id => document.getElementById(id), now = () => performance.now() / 1000, Q = new URLSearchParams(location.search);

// ---- what is kept, and the row that was going on when the page last closed
const lengths = WORLDS.map(w => w.metres), keeper = new Keeper(localStorage, lengths), journey = keeper.load(), lost = keeper.lostRow(); let trying = Q.has("at");
if (lost?.strokes && lost.metres > 20 && !trying) { settle(journey, lost, lengths); award(journey, journey.rows.at(-1), lost.at); keeper.save(journey); } keeper.dropRow();
if (trying) { const [id, m] = Q.get("at").split(":"); Object.assign(journey, { world: Math.max(0, WORLDS.findIndex(w => w.id === id)), metres: +m || 0, visit: null, finished: false }); }      // for testing: ?at=river:1200 starts there and keeps nothing

const R = makeRenderer($("view")), stage = new Stage(R), hud = new Hud($("hud")), sound = new Sound(), voice = new Voice(sound), words = new Words(), echo = new Echo(stage), sharp = new Sharpness();
voice.show = (text, seconds) => words.say(text, seconds); stage.sound = sound; stage.voice = voice;

/** What every part of the game around the row works with. */
const game = {
  journey, keeper, stage, hud, sound, voice, words, echo, row: null, rowing: false, recording: null, home: null,
  note: lost?.strokes && !trying ? "Your last row was cut short, and is kept." : keeper.note === "copy" ? "Your journey was damaged. This is the second copy." : "",
  save() { if (!trying) keeper.save(journey); },
  /** Settings that work at once. */
  apply() {
    const { size, sharp: s, still, words: shown } = journey.settings; hud.size = size; sharp.set(Q.get("q") ?? s); stage.calm = still; words.lines = shown;
    document.body.classList.toggle("still", still); document.documentElement.style.setProperty("--big", Math.sqrt(size));
  },
  /** The three wishes for the next row. They fit the plan, and how this player rows. */
  wishes() { const at = whereabouts(journey), w = WORLDS[at.world], want = expected(chosen(journey.plan)), u = usual(journey.rows), reach = want?.metres ?? (want?.seconds ? want.seconds * u.metres / Math.max(1, u.seconds) : u.metres); return wishesFor(journey.rows, ahead(w, at.metres, reach, UNITS_PER_METRE, type => suits(journey.plan.kind, type)), want); },
  /** Medals that something other than a row has earned. */
  check() { award(journey); },
  settleIn() { const at = whereabouts(journey); stage.enter(at.world, at.metres); sound.world(WORLDS[at.world].id, at.metres / WORLDS[at.world].metres); if (journey.finished && !journey.visit) { stage.moon.present = stage.moon.shown = 0; stage.moon.ropeOn = false; } },
  visit(world, metres) { journey.visit = { world, metres }; this.save(); this.settleIn(); screens.home(); },
  leaveVisit() { journey.visit = null; this.save(); this.settleIn(); if (screens.top) screens.home(); else this.home.show(); },
  /** Another journey takes this one's place: from a backup, begun again, or (null) erased. */
  replace(j) { if (!j) { localStorage.removeItem(KEY); localStorage.removeItem(COPY); } trying = false; keeper.text = null; keeper.save(j ?? FRESH()); keeper.dropRow(); history.go(-screens.stack.length); setTimeout(() => location.replace(location.pathname), 120); },
  saveFile(text, name, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); },
  saveBackup() { this.saveFile(keeper.backup(journey), `let-it-run-${new Date().toISOString().slice(0, 10)}.json`, "application/json"); },
  saveRecording() { this.saveFile(this.recording.join("\n"), "rower-recording.txt", "text/plain"); },

  start() {
    if (!this.rower.ready || this.rowing) return;
    const at = whereabouts(journey); if (at.visit && !journey.visit) journey.visit = { world: at.world, metres: at.metres };
    if (stage.index !== at.world || Math.abs(stage.metres - at.metres) > 30) this.settleIn(); stage.moon.present = 1; stage.moon.ropeOn = true;
    navigator.storage?.persist?.().catch(() => {}); this.note = "";
    screens.begin(); sound.start(); globalThis.speechSynthesis?.getVoices();
    this.row = new Row(this, {
      at, visit: at.visit, plan: journey.plan, wishes: this.wishes(),
      arrived(world) { journey.world = world; journey.metres = 0; journey.reached = Math.max(journey.reached, world); game.save(); }, finished() { journey.finished = true; game.save(); },
    });
    echo.start(echoOf(journey.rows, journey.echo)); this.rowing = true; document.body.classList.add("rowing"); document.body.classList.remove("tools");
    this.rower.start(); enterRowingScreen(); words.call("Pull when you're ready", "", 6, 0);
  },
  end() {
    if (!this.rowing) return;
    const { row } = this, from = along(...row.from), r = row.record(), earlier = journey.rows.slice();
    this.rowing = false; this.rower.stop(); sound.quiet(); echo.stop(); stage.rest(); voice.hush(); words.clear(); document.body.classList.remove("rowing", "tools"); leaveRowingScreen(); keeper.dropRow();
    if (!r) { screens.leaveRow(); this.home.show(); return; }
    voice.say("Let it run."); this.recording = row.lines; settle(journey, r, lengths); const last = journey.rows.at(-1), medals = award(journey, last); this.save(); this.home.show();
    screens.open("after", { row: { ...last, over: r.over }, earlier, medals, before: r.visit || row.over ? along(journey.world, journey.metres) : from, after: along(journey.world, journey.metres) }, true);
  },
};
game.rower = new Rower({ packet, changed: () => { game.home?.show(); if (!game.rowing && ["tonight", "settings"].includes(screens.top?.name)) screens.again(); }, dropped: s => { if (game.rowing) words.call(s === "lost" ? "Rower lost" : "Reconnecting", "", 6, 3); }, play: () => game.row?.play });
const screens = game.screens = new Screens(game, { tonight, after, row: kept, map, setout, boathouse, journal, medal, settings, restore, over });
game.apply(); stage.dress(wear(journey)); game.settleIn(); game.home = new Home(game, $("menu"), $("chips"));
if (!trying) game.rower.look();

function packet(id, bytes, t) { if (game.rowing) game.row.feed(id, bytes, t); }

$("end").onclick = () => game.end();
$("mute").onclick = () => { $("mute").textContent = sound.toggle() ? "Sound off" : "Sound on"; };
// a tap while rowing shows the buttons for a moment, and asks for full screen again if it was left
let toolTimer;
game.tools = () => { document.body.classList.add("tools"); clearTimeout(toolTimer); toolTimer = setTimeout(() => document.body.classList.remove("tools"), 5000); };
document.addEventListener("click", e => { if (!game.rowing || e.target.closest("button")) return; if (!document.fullscreenElement) enterRowingScreen(); game.tools(); });
// the row so far is kept every few seconds, in case the page closes
setInterval(() => { if (game.rowing && !stage.crossing && !trying) { const r = game.row.record(); if (r) keeper.keepRow(r); } }, 5000);
document.addEventListener("visibilitychange", () => { if (document.hidden && !game.rowing) sound.stop(); if (!document.hidden && !trying && !game.rowing) game.rower.look(); });

// ---- sixty times a second
let fast = false, before = now(), ready = false, frames = 0, fpsAt = before;
function frame() {
  requestAnimationFrame(frame);
  if (fast) return;
  const t = now(), dt = Math.min(.1, t - before), covered = ready && screens.covers; if (!covered) sharp.took((t - before) * 1000); before = t;
  R.resize(...sharp.fit(innerWidth, innerHeight)); const box = $("hud"); hud.layout(box.clientHeight ? box.clientWidth / box.clientHeight : innerWidth / innerHeight); step(t, dt);
  if (!covered) stage.render();          // behind a closed screen there is nothing to see, and the phone stays cool
  if (!ready) { const l = stage.loaded; $("built").textContent = stage.failed || `${Math.round(l * 100)}%`; if (l >= 1) { ready = true; document.body.classList.add("ready"); } }
  if (Q.has("fps")) { frames++; if (t - fpsAt > 1) { $("fps").hidden = false; $("fps").textContent = `${Math.round(frames / (t - fpsAt))} fps, ${R.size().join("×")}, ${(R.gl.info.render.triangles / 1e6).toFixed(2)}M triangles`; frames = 0; fpsAt = t; } }
}
/** Everything that happens in a slice of time. */
function step(t, dt) {
  const { rowing, row } = game, play = rowing ? row.play : null, at = rowing ? null : whereabouts(journey);
  voice.tick(t); if (rowing) row.tick(t, dt);
  const world = rowing ? row.world : at.world, metres = rowing ? row.place : at.metres;
  sound.tick?.(dt, play, metres / WORLDS[world].metres);
  stage.tick(dt, { metres, speed: rowing && !row.silent ? row.erg.state.speed : 0, menu: !rowing, reach: play?.reach ?? 1, boost: rowing && play.boost > 0, power: play?.power ?? null, calm: play?.power === "calm", streak: play ? play.streak : 5, lift: play?.lift ?? 0, pass: item => row.play.pass(item) });
  const [w, m] = rowing && !row.visit ? [world, metres] : [journey.world, journey.metres]; stage.moon.full = fullness(along(w, m) / TOTAL);
  if (rowing && !stage.crossing && row.world === stage.index) { row.show(t); echo.tick(dt, row.time, row.erg.state.metres, row.base - row.offset); }
}

// kept for when there is no network, from the very first visit on: what this page loaded, and what its background workers did
const helped = !!navigator.serviceWorker?.controller;
if ("serviceWorker" in navigator && self === top) navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(r => { if (!helped) r.active.postMessage({ keep: [location.pathname, ...performance.getEntriesByType("resource").map(e => e.name), ...["chunk.js", "flora.js", "models.js"].map(f => new URL(f, import.meta.url).href), new URL("../../lib/delaunator.min.js", import.meta.url).href] }); }).catch(() => {});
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
