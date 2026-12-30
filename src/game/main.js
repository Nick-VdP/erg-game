// Ties it together: the portrait menu, the landscape row, the rower's strokes, and the journey that is kept.
import { Erg } from "../erg.js";
import { connect, supported } from "../bluetooth.js";
import { SimErg } from "../sim.js";
import { enterRowingScreen, leaveRowingScreen } from "../screen.js";
import { makeRenderer } from "./render.js";
import { World } from "./world.js";
import { CATCH_STREAK, FULL, Play } from "./play.js";
import { Hud } from "./hud.js";
import { Sound } from "./sound.js";
import { LANDMARK_EVERY, nextLandmark } from "./river.js";
import { clamp } from "./maths.js";

const $ = id => document.getElementById(id), now = () => performance.now() / 1000;
const Q = new URLSearchParams(location.search);

// ---- the journey: where you are on the river, kept on this phone
const KEY = "erg-journey";
const journey = (() => { try { return { metres: 0, crystals: 0, score: 0, rows: [], ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { metres: 0, crystals: 0, score: 0, rows: [] }; } })();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(journey)); } catch { /* private window: this row still works */ } };

const R = makeRenderer($("view")), world = new World(R), hud = new Hud($("hud")), sound = new Sound();
let rower = null, rowing = false, erg = null, play = new Play(), startMetres = journey.metres, recording = [], first = null, last = null, lastPacket = 0, passed = 0;
world.jump(journey.metres);

const clock = s => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
const far = m => (m >= 1000 ? `${(m / 1000).toFixed(m >= 9950 ? 0 : 1)} km` : `${Math.round(m)} m`);
const say = text => { $("message").textContent = text; };

// ---- words during the row: few, large, and never in a hurry
let callTimer;
function call(text, kind = "", seconds = 2.6) { const c = $("call"); c.textContent = text; c.className = kind; void c.offsetWidth; c.classList.add("on"); clearTimeout(callTimer); callTimer = setTimeout(() => c.classList.remove("on"), seconds * 1000); }

function newRow() {
  erg = new Erg(); play = new Play(); recording = []; first = last = null; startMetres = journey.metres; passed = Math.floor(startMetres / LANDMARK_EVERY);
  world.jump(startMetres);
  let drive = .9, rest = 1.9, began = null, ended = null;
  erg.addEventListener("resume", () => { if (first === null) call("Here we go", "", 2); });
  erg.addEventListener("drive", e => {
    const t = e.detail.t;
    first ??= t; if (ended !== null && t - ended < 5) rest = rest * .4 + (t - ended) * .6;
    began = t; play.drive(t); world.drive(drive); sound.drive(clamp((erg.state.power || 90) / Math.max(120, play.average * 1.4)));
  });
  erg.addEventListener("recovery", e => { ended = last = e.detail.t; if (began !== null) drive = clamp(drive * .3 + (ended - began) * .7, .45, 1.6); play.recovery(ended); world.recovery(rest); sound.recovery(); });
  erg.addEventListener("stroke", e => play.stroke(e.detail));
  erg.addEventListener("pause", () => { play.pause(); world.rest(); sound.quiet(); });
  play.addEventListener("graded", e => { world.graded(e.detail.clean, e.detail.streak); if (e.detail.clean) sound.clean(e.detail.streak); if (e.detail.streak && e.detail.streak % 10 === 0 && e.detail.clean) call(`${e.detail.streak} clean`, "gold", 2); });
  play.addEventListener("ready", () => { call("3 big pulls!", "gold", 5); sound.ready(); });
  play.addEventListener("big", e => { call(["", "One!", "Two!", "Three!"][e.detail.n] || "Again!", "gold", 1.6); sound.big(e.detail.n); });
  play.addEventListener("boost", () => { call("Boost!", "gold", 2.6); sound.boost(); world.burst(world.pos, [1, .7, .25], 90, 5); });
  play.addEventListener("power", e => { call(e.detail.name, "gold", 3); sound.power(); });
  play.addEventListener("crystal", () => sound.crystal(play.crystals));
  play.addEventListener("missed", () => { sound.missed(); });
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
  const i = nextLandmark(journey.metres), left = i * LANDMARK_EVERY - journey.metres, r = journey.rows.at(-1);
  $("title").textContent = journey.metres < 1 ? "The river is waiting" : `${far(journey.metres)} down the river`;
  $("next").textContent = journey.metres < 1 ? "Row to the first tower, 1 km away." : `Tower ${i} is ${far(left)} ahead.`;
  $("last").hidden = !r;
  if (r) $("facts").replaceChildren(...[[far(r.metres), "last row"], [clock(r.seconds), "time"], [`${r.clean}%`, "clean strokes"], [r.score.toLocaleString("en"), "score"]].map(([v, l]) => { const d = document.createElement("div"), b = document.createElement("b"); b.textContent = v; d.append(b, l); return d; }));
  $("save").hidden = !recording.length || self !== top;
}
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
    timer = setInterval(() => { sim.watts = play.ready ? 205 : 150; }, 200);       // it answers the call for big pulls
  }, stop() { sim?.stop(); clearInterval(timer); }, close() {} }, "Simulated rower ready");
};
$("disconnect").onclick = () => { rower.close(); setRower(null, "Disconnected"); };
$("go").onclick = () => {
  sound.start(); newRow(); rowing = true; document.body.classList.add("rowing"); document.body.classList.remove("tools");
  rower.start(); enterRowingScreen(); call("Pull when you're ready", "", 6);
};
function endRow() {
  if (!rowing) return;
  rowing = false; rower?.stop(); sound.quiet(); world.rest(); document.body.classList.remove("rowing", "tools"); leaveRowingScreen(); $("call").classList.remove("on");
  const m = erg.state.metres;
  if (play.strokes) {
    journey.metres = startMetres + m; journey.crystals += play.crystals; journey.score += play.score;
    journey.rows.push({ at: Date.now(), metres: Math.round(m), seconds: Math.round(last - first), strokes: play.strokes, clean: Math.round(100 * play.clean / play.strokes), score: play.score, crystals: play.crystals, best: play.best });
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
setInterval(() => { if (rowing && play.strokes) { journey.metres = startMetres + erg.state.metres; keep(); } }, 5000);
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

let before = now(), ready = false, frames = 0, fpsAt = before;
function frame() {
  requestAnimationFrame(frame);
  const t = now(), dt = Math.min(.1, t - before); sharpness((t - before) * 1000); before = t;
  fit();
  const metres = startMetres + (rowing || erg ? erg?.state.metres ?? 0 : 0), silent = rowing && now() - lastPacket > 1.6;
  play.tick(rowing ? dt : 0);
  world.tick(dt, { metres: rowing ? metres : journey.metres, speed: rowing && !silent ? erg.state.speed : 0, menu: !rowing, reach: play.reach, boost: rowing && play.boost > 0, power: rowing ? play.power : null, calm: rowing && play.power === "calm", pass: item => play.pass(item) });
  world.render();
  if (!ready) { const l = world.loaded; $("loading").textContent = world.failed || `Building the river… ${Math.round(l * 100)}%`; if (l >= 1) { ready = true; document.body.classList.add("ready"); } }
  if (rowing) {
    const s = erg.state, i = nextLandmark(metres), left = i * LANDMARK_EVERY - metres, reached = Math.floor(metres / LANDMARK_EVERY);
    if (reached > passed) { passed = reached; call(`Tower ${reached}!`, "gold", 4); sound.arrive(); world.burst(world.pos, [1, .8, .4], 80, 6); play.score += 500; }
    if (world.nextBig < 42 && world.nextBig > 30 && play.streak < CATCH_STREAK && play.boost <= 0) hint();
    hud.update({ pace: s.rowing && s.pace > 0 && s.pace < 600 ? clock(s.pace) : "-:--", watts: s.power || 0, rate: s.rowing ? s.strokeRate : 0, charge: play.boost > 0 ? Math.ceil(play.boost / 30 * FULL) : Math.min(FULL, play.charge), ready: play.ready, boosting: play.boost > 0, score: play.score, multiplier: play.multiplier, goal: `Tower ${i}: ${far(left)}`, progress: 1 - left / LANDMARK_EVERY, power: play.power ? `${{ tailwind: "Tailwind", magnet: "Magnet", calm: "Still water" }[play.power]} ${Math.ceil(play.powerLeft)}` : "" });
  }
  if (Q.has("fps")) { frames++; if (t - fpsAt > 1) { $("fps").hidden = false; $("fps").textContent = `${Math.round(frames / (t - fpsAt))} fps, ${R.size().join("×")}, ${(R.gl.info.render.triangles / 1e6).toFixed(2)}M triangles`; frames = 0; fpsAt = t; } }
}
let hinted = 0;
function hint() { if (now() - hinted > 20) { hinted = now(); call(`${CATCH_STREAK} clean to catch it`, "", 3); } }

if ("serviceWorker" in navigator && self === top) navigator.serviceWorker.register("sw.js").catch(() => {});
showJourney();
requestAnimationFrame(frame);
window.game = { world, R, journey, get play() { return play; }, get erg() { return erg; }, get ready() { return ready; }, tune };
