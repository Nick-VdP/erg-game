// One row, from Start to End. Ties the rower's strokes to the rules (play.js), the story of the world you are in
// (story.js), what the row is for tonight (plans.js), the wishes, and everything you see and hear.
import { Erg } from "../erg.js";
import { WORLDS } from "./worlds/index.js";
import { CATCH_STREAK, FULL, POWERS, Play } from "./play.js";
import { MARK_EVERY, UNITS_PER_METRE } from "./course.js";
import { Story } from "./story.js";
import { Plan } from "./plans.js";
import { ALL_THREE, grant } from "./wishes.js";
import { Curves, Log, pack } from "./log.js";
import { clock, far } from "./records.js";
import { clamp } from "./maths.js";

const now = () => performance.now() / 1000, CLEAR = 250 * UNITS_PER_METRE;       // the plan's own tasks keep this far from the world's

export class Row {
  /**
   * game: { stage, sound, voice, words, hud, echo }. at: { world, metres } where the boat is; visit: a place rowed before, so the journey stays where it is.
   * arrived(world): the story has moved on. finished(): it is over.
   */
  constructor(game, { at, visit = false, plan, wishes = [], arrived = () => {}, finished = () => {} }) {
    Object.assign(this, { game, visit, wishes, arrived, finished, world: at.world, base: at.metres, from: [at.world, at.metres], offset: 0, first: null, last: null, time: 0, packet: now(), hinted: 0, bonus: 0, rates: [], hearts: [], passed: 0, over: false });
    this.erg = new Erg(); this.play = new Play(); this.plan = new Plan(plan); this.log = new Log(); this.curves = new Curves(); this.lines = []; this.watts = [];
    this.#rower(); this.#rules(); this.#goals(); this.#tell();
  }
  get w() { return WORLDS[this.world]; }
  /** Metres into the world the boat is in. */
  get place() { return this.base + this.erg.state.metres - this.offset; }
  get silent() { return now() - this.packet > 1.6; }

  /** One packet from the rower. */
  feed(id, bytes, t) {
    this.packet = now(); this.erg.feed(id, bytes, t);
    this.lines.push(`${t.toFixed(3)} ${id.toString(16)} ${Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("")}`);
    if (this.first === null) return;
    const s = this.erg.state; this.time = t - this.first;
    this.log.add(this.time, { metres: s.metres - this.began, rate: s.rowing ? s.strokeRate : 0, watts: s.rowing ? s.power : 0, heart: s.heartRate });
  }

  // ---- the strokes
  #rower() {
    const { erg, play, plan } = this, { stage, sound, words } = this.game; let drive = .9, rest = 1.9, began = null, ended = null;
    erg.addEventListener("drive", e => {
      const t = e.detail.t;
      if (this.first === null) { this.first = t; this.began = erg.state.metres; words.clear(); }
      if (ended !== null && t - ended < 5) rest = rest * .4 + (t - ended) * .6;
      began = t; play.drive(t); stage.drive(drive); sound.drive(clamp((erg.state.power || 90) / Math.max(120, play.average * 1.4)));
    });
    erg.addEventListener("recovery", e => { ended = this.last = e.detail.t; if (began !== null) drive = clamp(drive * .3 + (ended - began) * .7, .45, 1.6); play.recovery(ended); stage.recovery(rest); sound.recovery(); });
    erg.addEventListener("stroke", e => { const { power } = e.detail; if (power) this.watts.push(power); plan.stroke(power, play.average); play.stroke(e.detail); });
    erg.addEventListener("curve", e => this.curves.add(e.detail.points));
    erg.addEventListener("pause", () => { play.pause(); stage.rest(); (sound.rest ?? sound.quiet).call(sound); });
  }
  #rules() {
    const { play } = this, { stage, sound, words } = this.game, on = (type, f) => play.addEventListener(type, e => f(e.detail));
    on("graded", d => { stage.graded(d); if (sound.graded) sound.graded(d); else if (d.clean) sound.clean(d.streak); if (d.clean && d.streak && d.streak % 10 === 0 && !stage.quiet) words.call(`${d.streak} clean`, "gold", 2, 0); });
    on("ready", () => { if (!play.challenge) { this.#boostCall(); sound.ready(); } });
    on("big", ({ n }) => { words.call(["", "One!", "Two!", "Three!"][n] || "Again!", "gold", 1.6, 2); sound.big(n); });
    on("boost", () => { words.call(`${this.w.boost.name}!`, "gold", 2.6, 2); sound.boost(); stage.burst(stage.pos, [1, .7, .25], 90, 5); stage.event("boost"); });
    on("boostEnd", () => { sound.play("boostEnd"); stage.event("boostEnd"); });
    on("power", d => { words.call(d.name, "gold", 3); sound.power(); stage.event("power", d); });
    on("crystal", () => sound.crystal(play.crystals));
    on("missed", () => sound.missed());
    on("challenge", c => { words.call(c.call, "gold", 5, 3); sound.play("challenge"); stage.event("challenge", c); });
    on("challengeStep", c => { if (c.got < c.n) sound.step?.(c.got, c.n); stage.event("challengeStep", c); });
    on("challengeDone", c => { words.call(c.done || "Done!", "gold", 3, 3); sound.play("done"); stage.event("challengeDone", c); });
    on("challengeOver", c => stage.event("challengeOver", c));
  }
  #boostCall() { this.game.words.call(this.play.gentle ? "3 long glides!" : this.w.boost.call, "gold", 5, 2); }

  // ---- what the row is for, and the wishes
  #goals() {
    const { plan, play } = this, { words, sound, stage } = this.game, on = (type, f) => plan.addEventListener(type, e => f(e.detail)), shine = n => stage.burst(stage.pos, [1, .8, .4], n, 5);
    const mode = () => { play.hard = plan.part === "hard"; const was = play.gentle; play.gentle = plan.gentle; return was !== play.gentle; };
    mode();
    on("part", d => { const turned = mode(); words.call(`${this.wave ? "Caught! " : ""}${d.call}`, d.part === "hard" || this.wave ? "gold" : "", 3.4, 2); this.wave = false; (d.part === "hard" ? sound.ready : sound.step ?? sound.ready).call(sound, 1, 1); if (turned && play.ready) this.askLater = 5; });
    on("soon", d => { words.call(d.call, "", 2.4, 2); sound.step?.(1, 3); });
    on("wave", d => { if (d.caught) { this.pay(d.pay); this.wave = true; shine(50); } });
    on("eased", d => { this.pay(d.pay); sound.crystal(play.crystals); });
    on("ask", c => play.ask(c));
    on("goal", d => { mode(); this.pay(d.pay); words.call(d.call, "gold", 5, 3); sound.arrive(); shine(120); });
  }
  /** Crystals that were not picked up but given. */
  pay(n) { this.bonus += n; }
  #wish(t) {
    if (t < (this.wishAt ?? 0)) return; this.wishAt = t + .5;
    const { play } = this, got = grant(this.wishes, { clean: play.clean, streak: play.best, calm: play.slow, crystals: play.crystals, big: play.caught, won: play.won, mark: this.passed, metres: this.erg.state.metres, minutes: this.time / 60 });
    for (const w of got) { this.pay(w.pay); const all = this.wishes.every(q => q.done); if (all) this.pay(ALL_THREE); if (!this.game.stage.quiet) this.game.words.call(all ? "All three wishes!" : "Wish granted", "gold", all ? 4 : 3, 1); this.game.sound.power(); }
  }

  // ---- the story of the world we are in, from here on
  #tell() {
    const { w } = this, { stage, voice, words, sound } = this.game, story = this.story = new Story(w, this.base); this.play.boosts = w.boosts !== false; this.reached = Math.floor(this.base / MARK_EVERY); stage.play = this.play; stage.sound = sound; stage.voice = voice; stage.words = words; sound.world?.(w.id, this.base / w.metres);
    story.addEventListener("beat", e => { voice.say(e.detail.say); if (e.detail.do) stage.event("beat", e.detail); });
    story.addEventListener("ask", e => { voice.say(e.detail.say); this.play.ask(e.detail); });
    story.addEventListener("end", e => {
      const next = this.visit ? this.world : this.world + 1, marks = Math.round(this.w.metres / MARK_EVERY);
      this.play.finish(); if (marks > this.reached) { this.reached = marks; this.passed++; this.play.score += 500; stage.event("mark", marks); }      // what was still going on ends here, not in the next world
      voice.say(e.detail.say); stage.event("end");
      if (next >= WORLDS.length) { sound.finale(); this.over = true; this.finished(); return; }
      stage.cross(next, e.detail.crossing, () => { this.offset = this.erg.state.metres; this.base = 0; this.world = next; if (!this.visit) this.arrived(next); this.#tell(); words.call(this.w.name, "gold", 5, 3); sound.play("world"); });
    });
    stage.event("enter", { metres: this.base });
  }

  /** A slice of time, before the stage moves. */
  tick(t, dt) {
    const { play, plan, erg, w } = this, { stage } = this.game, m = erg.state.metres; play.tick(dt);
    if (!stage.crossing) {
      const at = this.place, s = at * UNITS_PER_METRE;
      plan.tick(dt, { metres: m, rowing: erg.state.rowing, busy: !!play.challenge, clear: at < w.metres - 400 && !w.challenges(s, s + CLEAR).length });
      this.story.at(at, (c, ending) => !ending && (!!play.challenge || !plan.allows(c)));       // who goes first: see plans.js
    }
    if (this.askLater && (this.askLater -= dt) <= 0) { this.askLater = 0; if (play.ready && !play.challenge) this.#boostCall(); }
    this.#wish(t);
  }
  /** And after it has moved: landmarks, hints, the display. */
  show(t) {
    const { play, erg, w } = this, { stage, words, sound, hud, echo } = this.game, s = erg.state, metres = this.place, i = Math.floor(metres / MARK_EVERY) + 1, left = Math.max(0, i * MARK_EVERY - metres), c = play.challenge;
    if (i - 1 > this.reached && i - 1 <= Math.ceil(w.metres / MARK_EVERY)) { this.reached = i - 1; this.passed++; words.call(`${w.markName(i - 1)}!`, "gold", 4); sound.arrive(); stage.burst(stage.pos, [1, .8, .4], 80, 6); play.score += 500; stage.event("mark", i - 1); }
    if (stage.nextBig < 42 && stage.nextBig > 30 && play.streak < CATCH_STREAK && play.boost <= 0 && !c && t - this.hinted > 20) { this.hinted = t; words.call(`${CATCH_STREAK} clean to catch it`, "", 3, 0); }
    const past = echo?.lead == null || this.time < 25 ? 0 : echo.lead < -3 ? 1 : echo.lead > 3 ? -1 : 0;
    if (past && past !== this.side) { if (this.side && !stage.quiet) words.call(past > 0 ? "Past your echo" : "Your echo comes past", past > 0 ? "gold small" : "small", 2.4, 0); this.side = past; }
    hud.update({
      pace: s.rowing && s.pace > 0 && s.pace < 600 ? clock(s.pace) : "-:--", watts: s.power || 0, rate: s.rowing ? s.strokeRate : 0, heart: s.heartRate,
      charge: play.boost > 0 ? Math.ceil(play.boost / 30 * FULL) : Math.min(FULL, play.charge), ready: play.ready, boosting: play.boost > 0, score: play.score, multiplier: play.multiplier,
      goal: `${w.markName(i)}  ${far(left)}`, progress: 1 - left / MARK_EVERY, echo: echo?.lead == null ? null : 1 - (left - echo.lead) / MARK_EVERY,
      power: play.power ? `${POWERS.find(p => p.id === play.power).name} ${Math.ceil(play.powerLeft)}` : "", got: c?.got ?? 0, n: c?.n ?? 0, plan: this.plan.view(),
    });
  }

  /** What is kept of this row. Null if there was no stroke. */
  record(at = Date.now()) {
    const { play, plan, erg } = this; if (!play.strokes || this.first === null) return null;
    const seconds = Math.max(1, Math.round((this.last ?? this.first) - this.first)), m = erg.state.metres, mean = a => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0), s = this.log.slices(), hearts = this.log.heart.filter(v => v > 0);
    return {
      at, world: this.world, from: this.from, to: [this.world, Math.min(this.place, this.w.metres)], metres: Math.round(m), seconds, strokes: play.strokes, rate: Math.round(play.strokes / seconds * 600) / 10, watts: mean(this.watts), ...(hearts.length ? { heart: mean(hearts) } : {}),
      clean: Math.round(100 * play.clean / play.strokes), best: play.best, slow: play.slow, score: play.score, crystals: play.crystals, bonus: this.bonus, big: play.caught, won: play.won, passed: this.passed,
      granted: this.wishes.filter(w => w.done).length, wishes: this.wishes.map(w => [w.text, w.done ? 1 : 0]), ...(this.visit ? { visit: 1 } : {}), ...(this.over ? { over: 1 } : {}),
      ...(plan.choice.kind !== "free" ? { plan: { kind: plan.choice.kind, size: plan.choice.size, done: plan.done, caught: plan.caught, of: plan.choice.kind === "waves" ? plan.choice.value : 0 } } : {}), ...(plan.eased ? { eased: plan.eased } : {}),
      bests: this.log.bests(), ...(this.curves.n >= 3 ? { curve: this.curves.pack() } : {}), ...pack(s),
    };
  }
}
