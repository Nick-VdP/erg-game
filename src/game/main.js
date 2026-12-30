// Ties it together: the portrait menu, the landscape row, the rower's strokes, and the journey that is kept.
import { Erg } from "../erg.js";
import { connect, supported } from "../bluetooth.js";
import { SimErg } from "../sim.js";
import { enterRowingScreen, leaveRowingScreen } from "../screen.js";
import { makeRenderer } from "./render.js";
import { Stage } from "./stage.js";
import { Story } from "./story.js";
import { Voice } from "./voice.js";
import { TOTAL, WORLDS, along } from "./worlds/index.js";
import { CATCH_STREAK, FULL, POWERS, Play } from "./play.js";
import { Hud } from "./hud.js";
import { Sound } from "./sound.js";
import { MARK_EVERY } from "./course.js";
import { clamp } from "./maths.js";

const $ = id => document.getElementById(id), now = () => performance.now() / 1000;
const Q = new URLSearchParams(location.search);

// ---- the journey: which world, how far into it, and every row, kept on this phone
const KEY = "erg-journey", FRESH = { version: 2, world: 0, metres: 0, total: 0, crystals: 0, score: 0, rows: [], finished: false };
const journey = (() => { try { const j = { ...FRESH, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; if (!j.total) j.total = j.metres; j.version = 2; return j; } catch { return { ...FRESH, rows: [] }; } })();
if (Q.has("at")) { const [id, m] = Q.get("at").split(":"); Object.assign(journey, { world: Math.max(0, WORLDS.findIndex(w => w.id === id)), metres: +m || 0 }); }      // for testing: ?at=river:1200
const keep = () => { if (Q.has("at")) return; try { localStorage.setItem(KEY, JSON.stringify(journey)); } catch { /* private window: this row still works */ } };
const here = () => WORLDS[journey.world];

const R = makeRenderer($("view")), stage = new Stage(R), hud = new Hud($("hud")), sound = new Sound(), voice = new Voice();
let rower = null, rowing = false, erg = null, play = new Play(), story = null, recording = [], first = null, last = null, lastPacket = 0, passed = 0;
let base = journey.metres, offset = 0;      // the boat is at base + (rowed since Start - offset) in this world
const place = () => base + (erg ? erg.state.metres - offset : 0);
stage.enter(journey.world, journey.metres);

const clock = s => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
const far = m => (m >= 1000 ? `${(m / 1000).toFixed(m >= 9950 ? 0 : 1)} km` : `${Math.round(m)} m`);
const say = text => { $("message").textContent = text; };

// ---- words during the row: few, large, and never in a hurry
let callTimer;
function call(text, kind = "", seconds = 2.6) { const c = $("call"); c.textContent = text; c.className = kind; void c.offsetWidth; c.classList.add("on"); clearTimeout(callTimer); callTimer = setTimeout(() => c.classList.remove("on"), seconds * 1000); }

function tell() {        // the story of the world we are in, from here on
  const w = here(); story = new Story(w, base); play.boosts = w.boosts !== false; passed = Math.floor(base / MARK_EVERY); stage.play = play;
  story.addEventListener("beat", e => { voice.say(e.detail.say); if (e.detail.do) stage.event("beat", e.detail); });
  story.addEventListener("ask", e => { const c = e.detail; voice.say(c.say); play.ask(c); });
  story.addEventListener("end", e => { const next = journey.world + 1; voice.say(e.detail.say); stage.event("end"); if (next < WORLDS.length) stage.cross(next, e.detail.crossing, () => { offset = erg.state.metres; base = 0; journey.world = next; journey.metres = 0; keep(); tell(); call(here().name, "gold", 5); sound.arrive(); }); else { journey.finished = true; keep(); } });
  stage.event("enter", { metres: base });
}
function newRow() {
  erg = new Erg(); play = new Play(); recording = []; first = last = null; base = journey.metres; offset = 0;
  tell();
  let drive = .9, rest = 1.9, began = null, ended = null;
  erg.addEventListener("drive", e => {
    const t = e.detail.t;
    if (first === null) { first = t; $("call").classList.remove("on"); } if (ended !== null && t - ended < 5) rest = rest * .4 + (t - ended) * .6;
    began = t; play.drive(t); stage.drive(drive); sound.drive(clamp((erg.state.power || 90) / Math.max(120, play.average * 1.4)));
  });
  erg.addEventListener("recovery", e => { ended = last = e.detail.t; if (began !== null) drive = clamp(drive * .3 + (ended - began) * .7, .45, 1.6); play.recovery(ended); stage.recovery(rest); sound.recovery(); });
  erg.addEventListener("stroke", e => play.stroke(e.detail));
  erg.addEventListener("pause", () => { play.pause(); stage.rest(); sound.quiet(); });
  play.addEventListener("graded", e => { stage.graded(e.detail); if (e.detail.clean) sound.clean(e.detail.streak); if (e.detail.streak && e.detail.streak % 10 === 0 && e.detail.clean) call(`${e.detail.streak} clean`, "gold", 2); });
  play.addEventListener("ready", () => { if (!play.challenge) call(here().boost.call, "gold", 5); sound.ready(); });
  play.addEventListener("big", e => { call(["", "One!", "Two!", "Three!"][e.detail.n] || "Again!", "gold", 1.6); sound.big(e.detail.n); });
  play.addEventListener("boost", () => { call(`${here().boost.name}!`, "gold", 2.6); sound.boost(); stage.burst(stage.pos, [1, .7, .25], 90, 5); stage.event("boost"); });
  play.addEventListener("boostEnd", () => stage.event("boostEnd"));
  play.addEventListener("power", e => { call(e.detail.name, "gold", 3); sound.power(); stage.event("power", e.detail); });
  play.addEventListener("crystal", () => { sound.crystal(play.crystals); });
  play.addEventListener("missed", () => { sound.missed(); });
  play.addEventListener("challenge", e => { call(e.detail.call, "gold", 5); sound.ready(); stage.event("challenge", e.detail); });
  play.addEventListener("challengeStep", e => { if (e.detail.got < e.detail.n) sound.step?.(e.detail.got, e.detail.n); stage.event("challengeStep", e.detail); });
  play.addEventListener("challengeDone", e => { call(e.detail.done || "Done!", "gold", 3); sound.power(); stage.event("challengeDone", e.detail); });
  play.addEventListener("challengeOver", e => stage.event("challengeOver", e.detail));
}

function onPacket(id, bytes, t) {
  if (!rowing) return;
  lastPacket = now();
  recording.push(`${t.toFixed(3)} ${id.toString(16)} ${Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("")}`);
  erg.feed(id, bytes, t);
}

// ---- the menu
function setRower(next, text) {
  rower = next;
  for (const id of ["go", "disconnect"]) $(id).hidden = !rower;
  for (const id of ["connect", "simulate"]) $(id).hidden = !!rower;
  say(text);
}
function showJourney() {
  const w = here(), i = Math.floor(journey.metres / MARK_EVERY) + 1, left = Math.min(i * MARK_EVERY, w.metres) - journey.metres, r = journey.rows.at(-1);
  $("where").textContent = w.name; $("title").textContent = Story.before(w, journey.metres);
  $("next").textContent = `${w.markName(i)}: ${far(left)} ahead`;
  $("last").hidden = !r;
  if (r) $("facts").replaceChildren(...[[far(r.metres), "last row"], [clock(r.seconds), "time"], [`${r.clean}%`, "clean"], [r.score.toLocaleString("en"), "score"]].map(([v, l]) => { const d = document.createElement("div"), b = document.createElement("b"); b.textContent = v; d.append(b, l); return d; }));
  $("save").hidden = !recording.length || self !== top;
}
voice.show = (text, seconds) => { const c = $("line"); c.textContent = text; c.classList.add("on"); clearTimeout(voice.timer); voice.timer = setTimeout(() => c.classList.remove("on"), seconds * 1000); };
const LINK = { connecting: "Connecting…", reconnecting: "Connection lost. Reconnecting…", lost: "The rower is out of reach. Connect again." };
$("connect").onclick = async () => {
  if (!supported()) return say("This browser can't use Bluetooth. Open this page in Chrome on Android.");
  say("");
  try {
    const link = await connect({ onPacket, onState: s => { if (rowing && s !== "live") call(s === "lost" ? "Rower lost" : "Reconnecting", "", 6); if (s === "live" && rower) say(`Connected to ${rower.name}`); else if (s === "lost") setRower(null, LINK.lost); else if (LINK[s]) say(LINK[s]); } });
    setRower({ name: link.name, start() {}, stop() {}, close: () => link.close() }, `Connected to ${link.name}`);
  } catch (e) { say(e.name === "NotFoundError" ? "No rower chosen." : e.name === "SecurityError" ? "The site showing this page blocks Bluetooth." : `Could not connect. ${e.message}`); }
};
$("simulate").onclick = () => {
  let sim, timer;
  setRower({ name: "Simulated rower", sim: () => sim, start() {
    sim = new SimErg({ onPacket, watts: 150, rate: 22, wobble: .05 }); sim.start();
    timer = setInterval(() => { sim.watts = play.challenge?.type === "rest" ? 0 : play.ready || play.challenge?.type === "strong" ? 205 : 150; }, 200);       // it answers the call for big pulls
  }, stop() { sim?.stop(); clearInterval(timer); }, close() {} }, "Simulated rower ready");
};
$("disconnect").onclick = () => { rower.close(); setRower(null, "Disconnected"); };
$("go").onclick = () => {
  sound.start(); newRow(); rowing = true; document.body.classList.add("rowing"); document.body.classList.remove("tools");
  rower.start(); enterRowingScreen(); call("Pull when you're ready", "", 6); voice.on && globalThis.speechSynthesis?.getVoices();
};
function endRow() {
  if (!rowing) return;
  rowing = false; rower?.stop(); sound.quiet(); stage.rest(); voice.hush(); document.body.classList.remove("rowing", "tools"); leaveRowingScreen(); $("call").classList.remove("on");
  const m = erg.state.metres, at = Math.min(place(), here().metres);
  if (play.strokes) {
    journey.metres = at; journey.total += m; voice.say("Let it run."); journey.crystals += play.crystals; journey.score += play.score;
    journey.rows.push({ at: Date.now(), world: journey.world, metres: Math.round(m), seconds: Math.round(last - first), strokes: play.strokes, clean: Math.round(100 * play.clean / play.strokes), score: play.score, crystals: play.crystals, best: play.best });
    journey.rows = journey.rows.slice(-400); keep();
  }
  showJourney();
}
$("end").onclick = endRow;
$("mute").onclick = () => { $("mute").textContent = sound.toggle() ? "Sound off" : "Sound on"; };
$("save").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([recording.join("\n")], { type: "text/plain" })); a.download = "rower-recording.txt"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); };
// a tap while rowing shows the buttons for a moment, and asks for full screen again if it was left
let toolTimer;
document.addEventListener("click", e => {
  if (!rowing || e.target.closest("button")) return;
  if (!document.fullscreenElement) enterRowingScreen();
  document.body.classList.add("tools"); clearTimeout(toolTimer); toolTimer = setTimeout(() => document.body.classList.remove("tools"), 5000);
});
// the row so far is kept every few seconds, in case the page closes
setInterval(() => { if (rowing && play.strokes && !stage.crossing) { journey.metres = Math.min(place(), here().metres); keep(); } }, 5000);
document.addEventListener("visibilitychange", () => { if (document.hidden && !rowing) sound.stop(); });

// ---- how sharp to draw. Starts high, goes down only if the phone cannot keep up, and up if it easily can.
const HEIGHTS = [540, 720, 900, 1080, 1260, 1440], tune = { i: +(Q.get("q") ?? 3), times: [], worst: 6, settled: 0 };
function sharpness(ms) {
  if (Q.has("q") || document.hidden) return;
  tune.times.push(ms); if (tune.times.length < 90) return;
  const t = tune.times.sort((a, b) => a - b), mid = t[45], slow = t[80]; tune.times = [];
  if (mid > 18.5 || slow > 26) { if (tune.i > 0) { tune.worst = tune.i; tune.i--; tune.settled = 0; } } else if (++tune.settled > 3 && tune.i + 1 < Math.min(tune.worst, HEIGHTS.length)) { tune.i++; tune.settled = 0; }
}
function fit() {
  const w = innerWidth, h = innerHeight, full = Math.min(w, h) * devicePixelRatio, side = Math.min(full, HEIGHTS[tune.i]), k = side / Math.min(w, h);
  R.resize(Math.round(w * k), Math.round(h * k)); hud.layout(w / h);
}

let fast = false, before = now(), ready = false, frames = 0, fpsAt = before;
function frame() {
  requestAnimationFrame(frame);
  const t = now(), dt = Math.min(.1, t - before); sharpness((t - before) * 1000); before = t;
  fit(); if (!fast) step(t, dt);
  stage.render();
  if (!ready) { const l = stage.loaded; $("loading").textContent = stage.failed || `Building the world… ${Math.round(l * 100)}%`; if (l >= 1) { ready = true; document.body.classList.add("ready"); } }
  if (Q.has("fps")) { frames++; if (t - fpsAt > 1) { $("fps").hidden = false; $("fps").textContent = `${Math.round(frames / (t - fpsAt))} fps, ${R.size().join("×")}, ${(R.gl.info.render.triangles / 1e6).toFixed(2)}M triangles`; frames = 0; fpsAt = t; } }
}
/** Everything that happens in a slice of time. */
function step(t, dt) {
  const world = journey.world, metres = rowing ? place() : journey.metres, silent = rowing && now() - lastPacket > 1.6;
  play.tick(rowing ? dt : 0); voice.tick(t);
  if (rowing && !stage.crossing) story.at(metres, !!play.challenge);
  stage.tick(dt, { metres, speed: rowing && !silent ? erg.state.speed : 0, menu: !rowing, reach: play.reach, boost: rowing && play.boost > 0, power: rowing ? play.power : null, calm: rowing && play.power === "calm", streak: rowing ? play.streak : 5, lift: rowing ? play.lift : 0, pass: item => play.pass(item) });
  stage.moon.full = .08 + .92 * Math.pow(clamp(along(journey.world, metres) / TOTAL), .7);
  if (rowing && journey.world === world) {
    const s = erg.state, w = here(), i = Math.floor(metres / MARK_EVERY) + 1, left = Math.max(0, i * MARK_EVERY - metres), reached = i - 1, c = play.challenge;
    if (reached > passed) { passed = reached; call(`${w.markName(reached)}!`, "gold", 4); sound.arrive(); stage.burst(stage.pos, [1, .8, .4], 80, 6); play.score += 500; stage.event("mark", reached); }
    if (stage.nextBig < 42 && stage.nextBig > 30 && play.streak < CATCH_STREAK && play.boost <= 0 && !c) hint();
    hud.update({ pace: s.rowing && s.pace > 0 && s.pace < 600 ? clock(s.pace) : "-:--", watts: s.power || 0, rate: s.rowing ? s.strokeRate : 0, charge: play.boost > 0 ? Math.ceil(play.boost / 30 * FULL) : Math.min(FULL, play.charge), ready: play.ready, boosting: play.boost > 0, score: play.score, multiplier: play.multiplier, goal: `${w.markName(i)}  ${far(left)}`, progress: 1 - left / MARK_EVERY, power: play.power ? `${POWERS.find(p => p.id === play.power).name} ${Math.ceil(play.powerLeft)}` : "", got: c?.got ?? 0, n: c?.n ?? 0 });
  }
}
let hinted = 0;
function hint() { if (now() - hinted > 20) { hinted = now(); call(`${CATCH_STREAK} clean to catch it`, "", 3); } }

if ("serviceWorker" in navigator && self === top) navigator.serviceWorker.register("sw.js").catch(() => {});
showJourney();
requestAnimationFrame(frame);
/** For tests: row metres with the simulated rower, then let seconds pass, all at once and without drawing. */
async function runFast(metres, seconds = 0) {
  const sim = rower?.sim?.(); if (!sim) return; sim.stop(); fast = true; let t = now(); const goal = erg.state.metres + metres;
  for (let left = seconds; erg.state.metres < goal || left > 0;) {
    if (erg.state.metres >= goal) left -= .05;
    sim.watts = play.challenge?.type === "rest" ? 0 : play.ready || play.challenge?.type === "strong" ? 205 : 150;
    if ((simDue += .05) >= .1) { simDue -= .1; lastPacket = now(); sim.advance(.1); }
    step(t += .05, .05); if (stage.crossing || Math.random() < .05) await new Promise(r => setTimeout(r));
  }
  for (let i = 0; i < 400 && stage.loaded < 1; i++) await new Promise(r => setTimeout(r, 25));
  fast = false; before = now(); sim.start();
}
let simDue = 0;
window.game = { fast: runFast, step, stage, R, journey, voice, get play() { return play; }, get erg() { return erg; }, get ready() { return ready; }, get story() { return story; }, tune };
