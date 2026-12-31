// One row, from Start to End. Ties the rower's strokes to the rules (play.js), the story of the world you are in
// (story.js), what the row is for tonight (plans.js), the wishes, and everything you see and hear.
import { Erg } from "../erg.js";
import { WORLDS } from "./worlds/index.js";
import HOME, { START } from "./worlds/home.js";
import { APART, BIG_PULLS, BOOST_SECONDS, CATCH_STREAK, FULL, POWERS, POWER_SECONDS, Play } from "./play.js";
import { HOW } from "./lessons.js";
import { MARK_EVERY, UNITS_PER_METRE } from "./course.js";
import { Story } from "./story.js";
import { Plan, SPARE } from "./plans.js";
import { ALL_THREE, grant } from "./wishes.js";
import { Curves, Log, pack } from "./log.js";
import { clock, far } from "./records.js";
import { clamp } from "./maths.js";

const now = () => performance.now() / 1000, CLEAR = 250 * UNITS_PER_METRE;       // the plan's own tasks keep this far from the world's
const AWAY = 2, GONE = 6;              // seconds without a packet: the connection is lost; and nobody knows whether there is rowing
const COLD = 60, WON = 15;           // seconds in which nobody is asked for many strong pulls, and crystals for a challenge
const STAR = 15, fresh = () => ({ strokes: 0, clean: 0, won: 0, run: 0 });
const DRINK = 5, DRIFT = 16;         // seconds after a pause has been noticed until the way out is shown; and where resting is part of the rowing
const LAST = 150, AFTER = 6;         // metres before the end of a world, and seconds after a challenge, a landmark or the way into a world, that belong to what is seen there
const END = [WORLDS.length - 1, WORLDS.at(-1).metres];      // where the journey is while the story comes home
/** Three stars for the way to a landmark: for getting there, for a challenge finished or twenty clean strokes in a row, and for four clean ones in five. Never for strength or speed. */
export const starsFor = q => 1 + (q.strokes >= 30 && q.clean / q.strokes >= .8 ? 1 : 0) + (q.won > 0 || q.run >= 20 ? 1 : 0);

export class Row {
  /**
   * game: { stage, sound, voice, words, hud, echo, lessons }. at: { world, metres } where the boat is; visit: a place rowed before, so the journey stays where it is.
   * arrived(world): the story has moved on. ending(part): how far the ending has come. finished(): it is over. at.home: on Home River after the story.
   */
  constructor(game, { at, visit = false, plan, wishes = [], night = {}, stars = {}, stretch = null, arrived = () => {}, ending = () => {}, finished = () => {} }) {
    Object.assign(this, { game, visit, wishes, night, stars, arrived, ending, finished, home: !!at.home, world: at.world, base: at.metres, from: at.home && !visit ? END : [at.world, at.metres], offset: 0, first: null, last: null, time: 0, rowed: 0, planned: 0, hole: null, packet: now(), hinted: 0, bonus: 0, starred: [], stretch: stretch && stretch.world === at.world && stretch.i === Math.floor(at.metres / MARK_EVERY) ? { ...stretch } : fresh(), passed: 0, over: false, clock: 0, phase: null, pull: .9, stopped: null, teaching: false, told: false, level: 0 });
    this.erg = new Erg(); this.play = new Play(); this.play.night = night; this.plan = new Plan(plan); this.log = new Log(); this.curves = new Curves(); this.lines = []; this.watts = [];
    this.closed = false; game.stage.plain = false; this.#rower(); this.#rules(); this.#goals(); this.#tell(); if (at.ending || (this.home && !visit)) this.#close();
  }
  /** From the last thing the story asks for on, until this row is ended: nobody is praised, asked or told anything any more, nothing lies on the water, and only the voice still has its lines. What was won meanwhile is told after the row. */
  #close() { if (this.closed) return; const { play } = this; this.closed = true; this.saying = null; this.askLater = 0; this.game.stage.plain = true; play.boosts = false; play.charge = play.big = play.boost = play.powerLeft = 0; play.power = null; }
  get w() { return this.home ? HOME : WORLDS[this.world]; }
  /** Metres into the world the boat is in. */
  get place() { return this.base + this.erg.state.metres - this.offset; }
  /** A big moment, over which nothing else is said: the last stretch of a world and the way into the next, places that are kept quiet, and what follows a challenge. The one rule for all calls that are not the world's own: good news waits (#news), the rest is left out (#aside). */
  get still() { const { stage } = this.game; return !!(this.closed || stage.crossing || stage.quiet || stage.hush) || this.place > this.w.metres - LAST || this.time < (this.after ?? 0); }
  #aside(text, kind, seconds, weight = 0, lesson) { return !this.still && this.#call(text, kind, seconds, weight, lesson); }
  #news(text, kind, seconds, weight, sound = null, within = Infinity, sub = "") { if (this.closed) return; if (!this.saying || weight >= this.saying[3]) this.saying = [text, kind, seconds, weight, sound, this.time + within, sub]; }
  /** lesson: [id, n, what it means], said below the call the first n times that it is heard. */
  #call(text, kind, seconds, weight, [id, n, means] = []) { const { words, lessons } = this.game, tell = !!id && !!means && !!lessons?.fresh(id, n), said = words.call(text, kind, tell ? Math.max(4, seconds) : seconds, weight, tell ? means : ""); if (said && tell) lessons.did(id); return said; }
  /** Has the player stopped for a while, for a drink or for good? Later where resting is part of the rowing, and not while the story comes to its end. */
  get paused() { return this.stopped !== null && (!this.closed || this.over) && !this.game.stage.crossing && this.clock - this.stopped > (this.over || this.play.challenge?.type === "rest" || this.w.travel === "air" ? DRIFT : DRINK); }
  get silent() { return now() - this.packet > 1.6; }

  /** One packet from the rower. */
  feed(id, bytes, t) {
    const { state: s } = this.erg, before = s.metres; this.packet = now(); this.erg.feed(id, bytes, t);
    this.lines.push(`${t.toFixed(3)} ${id.toString(16)} ${Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("")}`);
    if (this.first === null) return;
    const gap = t - this.first - this.time; this.time = t - this.first;
    // the plan goes by the rower's own time, not by the pictures drawn: a hidden page costs nothing. After a lost connection the metres say whether there was rowing
    if (gap > AWAY) this.hole = { gap, from: before }; else if (s.rowing) this.rowed += gap;
    if (this.hole && s.metres > this.hole.from) { if (s.metres - this.hole.from > this.hole.gap) this.rowed += this.hole.gap; this.hole = null; }
    this.log.add(this.time, { metres: s.metres - this.began, rate: s.rowing ? s.strokeRate : 0, watts: s.rowing ? s.power : 0, heart: s.heartRate });
  }

  // ---- the strokes
  #rower() {
    const { erg, play, plan } = this, { stage, sound, words } = this.game; let drive = .9, rest = 1.9, began = null, ended = null;
    erg.addEventListener("drive", e => {
      const t = e.detail.t;
      if (this.first === null) { this.first = t; this.began = erg.state.metres; words.clear(); this.game.lessons?.did("start"); }
      this.stopped = null; this.phase = { pulling: true, at: this.clock };
      if (ended !== null && t - ended < 5) rest = rest * .4 + (t - ended) * .6;
      began = t; play.drive(t); stage.drive(drive); sound.drive(clamp((erg.state.power || 90) / Math.max(120, play.average * 1.4)));
    });
    erg.addEventListener("recovery", e => { ended = this.last = e.detail.t; if (began !== null) drive = clamp(drive * .3 + (ended - began) * .7, .45, 1.6); play.recovery(ended); this.pull = play.lastDrive; this.phase = { pulling: false, at: this.clock }; stage.recovery(rest); sound.recovery(); });
    erg.addEventListener("stroke", e => { const { power } = e.detail; if (power) this.watts.push(power); plan.stroke(power, play.average); play.stroke(e.detail); });
    erg.addEventListener("curve", e => this.curves.add(e.detail.points));
    erg.addEventListener("pause", () => { this.stopped = this.clock; this.phase = null; play.pause(); stage.rest(); (sound.rest ?? sound.quiet).call(sound); });
  }
  #rules() {
    const { play } = this, { stage, sound, words, lessons } = this.game, on = (type, f) => play.addEventListener(type, e => f(e.detail));
    on("graded", d => { stage.graded(d); if (sound.graded) sound.graded(d); else if (d.clean) sound.clean(d.streak); if (d.slow && this.night.calm) this.pay(this.night.calm); this.stretch.strokes++; if (d.clean) this.stretch.clean++; this.stretch.run = Math.max(this.stretch.run, d.run); 
      const learnt = lessons?.graded(d); if (learnt === "done" && this.#aside("Clean rowing", "gold", 3, 1) && play.boosts) lessons.point("boost", "Clean strokes fill the boost", 7);
      const level = Math.min(4, Math.floor(d.streak / 10)), up = level > this.level; this.level = level;      // ten clean strokes: from now on everything counts more
      if (!lessons?.beat && !learnt && d.clean && d.run && (d.run % 10 === 0 || (d.run === 5 && words.idle > 40))) this.#aside(`${d.run} clean`, "gold", 2, 0, up ? ["times", 3, `Points ×${level + 1}`] : []);
      else if (up && lessons?.free && lessons.fresh("times")) this.#aside(`Points ×${level + 1}`, "gold", 4, 0, ["times", 1, `for ${level * 10} clean strokes`]); });
    on("ready", () => { if (play.challenge) return; if (words.busy || this.still) this.askLater = 2.5; else this.#boostCall(); sound.ready(); });
    // what floats in the way: small ones come by themselves, a big one has to be earned
    const big = () => { if (this.told) lessons.did("big"); this.told = this.teaching = false; };
    on("big", ({ n }) => { this.#aside(["", "One!", "Two!", "Three!"][n] || "Again!", "gold", 1.6, 2); sound.big(n); });
    on("boost", () => { if (play.last === "glides") lessons?.did("glide"); this.#aside(`${this.w.boost.name}!`, "gold", 2.6, 2, ["boost", 3, `Points ×2 for ${BOOST_SECONDS} seconds`]); sound.boost(); stage.burst(stage.pos, [1, .7, .25], 90, 5); stage.event("boost"); });
    on("boostEnd", () => { sound.play("boostEnd"); stage.event("boostEnd"); });
    on("power", d => { big(); this.#aside(d.name, "gold", 3, 1, [d.id, 2, d.says]); sound.power(); stage.event("power", d); });
    on("crystal", () => { if (lessons?.free && lessons.fresh("crystal")) this.#aside("Crystals", "gold", 4, 1, ["crystal", 1, "Just row. The boat steers itself"]); sound.crystal(play.crystals); if (this.night.worth) this.pay(this.night.worth - 1); });
    on("missed", () => { big(); sound.missed(); });
    on("challenge", c => { if (c.kind === "gap") this.#close(); this.#call(c.call, "gold", 5, 3, [c.type, 2, HOW[c.type]]); sound.play("challenge"); stage.event("challenge", c); });
    on("challengeStep", c => { if (c.got < c.n && !this.closed) sound.step?.(c.got, c.n); stage.event("challengeStep", c); });
    const again = () => { if (play.ready) { play.choose(); this.askLater = 6; } };           // the boost has waited meanwhile
    on("challengeDone", c => { if (this.closed) return stage.event("challengeDone", c); words.call(c.done || "Done!", "gold", 3, 3); sound.play("done"); this.pay((c.slips ? WON : 2 * WON) * (this.night.asks ?? 1)); this.stretch.won++; if (c.type === "soft") lessons?.did("glide"); this.after = this.time + AFTER; if (!c.slips) stage.burst(stage.pos, [1, .8, .4], 40, 4); stage.event("challengeDone", c); again(); });      // twice as much without a slip
    on("challengeOver", c => { stage.event("challengeOver", c); again(); });
  }
  #boostCall() { this.#call(this.play.glides ? "3 long glides!" : this.w.boost.call, "gold", 5, 2, [this.play.glides ? "glides" : "pulls", 2, "to start the boost"]); }

  // ---- what the row is for, and the wishes
  #goals() {
    const { plan, play } = this, { words, sound, stage } = this.game, on = (type, f) => plan.addEventListener(type, e => f(e.detail)), shine = n => stage.burst(stage.pos, [1, .8, .4], n, 5);
    const mode = () => { play.hard = plan.part === "hard"; const was = play.gentle; play.gentle = plan.gentle; return was !== play.gentle; };
    mode();
    on("part", d => { const turned = mode(); if (this.closed) return; this.#news(`${this.wave ? "Caught! " : ""}${d.call}`, d.part === "hard" || this.wave ? "gold" : "", 3.4, 2, null, 10); this.wave = false; (d.part === "hard" ? sound.ready : sound.step ?? sound.ready).call(sound, 1, 1); if (turned && play.ready) { play.choose(); this.askLater = 5; } });
    on("soon", d => { if (this.closed) return; this.#aside(d.call, "", 2.4, 2); sound.step?.(1, 3); });
    on("wave", d => { if (d.caught) { this.pay(d.pay); if (this.closed) return; this.wave = true; shine(50); } });
    on("eased", d => { this.pay(d.pay); if (!this.closed) sound.crystal(play.crystals); });
    on("ask", c => { if (!this.closed) play.ask(c); });
    on("goal", d => { mode(); this.pay(d.pay); this.#news(d.call, "gold", 5, 3, "arrive"); });
  }
  /** Past landmark i: the stars for the way to it. Says how many, as text. */
  #star(i) {
    const n = starsFor(this.stretch), was = this.stars[`${this.world}:${i}`] ?? 0; this.starred.push([this.world, i, n]); if (n > was) this.pay((n - was) * STAR * (this.night.stars ?? 1));
    this.stretch = fresh(); return "★".repeat(n) + "☆".repeat(3 - n);
  }
  /** Crystals that were not picked up but given. */
  pay(n) { this.bonus += n; }
  #wish(t) {
    if (t < (this.wishAt ?? 0)) return; this.wishAt = t + .5;
    const { play } = this, got = grant(this.wishes, { clean: play.clean, streak: play.best, calm: play.slow, crystals: play.crystals, big: play.caught, won: play.won, mark: this.passed, metres: this.erg.state.metres + 10, minutes: this.time / 60 });
    for (const w of got) { this.pay(w.pay); const all = this.wishes.every(q => q.done); if (all) this.pay(ALL_THREE); this.#news(all ? "All three wishes!" : "Wish granted", "gold", 4, 1, "power", Infinity, all ? "" : w.text); }
  }

  // ---- the story of the world we are in, from here on
  #tell() {
    const { w } = this, { stage, voice, words, sound } = this.game, story = this.story = new Story(w, this.base); this.play.boosts = w.boosts !== false && !this.closed && !(this.home && !this.visit); this.reached = Math.max(0, Math.floor(this.base / MARK_EVERY)); stage.keep = part => { this.#close(); if (!this.visit) this.ending(part); }; stage.homeward = () => this.#homeward(); stage.play = this.play; stage.sound = sound; stage.voice = voice; stage.words = words; sound.world?.(w.id, this.base / w.metres);
    story.addEventListener("beat", e => { voice.say(e.detail.later && this.closed ? null : e.detail.say); if (e.detail.do) stage.event("beat", e.detail); if (e.detail.do === "home" && !this.visit && !this.over) { this.over = true; this.finished(); } });
    story.addEventListener("line", e => voice.say(e.detail.say));
    story.addEventListener("ask", e => { if (story.told !== e.detail.s) voice.say(e.detail.say); this.play.ask(e.detail); });
    story.addEventListener("end", e => {
      const next = this.visit ? this.world : this.world + 1, marks = Math.round(this.w.metres / MARK_EVERY);
      this.play.finish(); if (marks > this.reached) { this.reached = marks; this.passed++; this.#star(marks); this.play.score += 500; stage.event("mark", marks); }      // what was still going on ends here, not in the next world
      voice.queue.length = 0; voice.say(e.detail.say, !!e.detail.say); stage.event("end");         // and lines that were still waiting are not told in the next world
      if (this.home) { stage.cross(0, "mist", () => { this.offset = this.erg.state.metres; this.base = 0; this.#tell(); }, { home: true }); return; }       // your own river has no end
      if (this.world === WORLDS.length - 1) return;             // the last world ends the story in its own time: see actors/empty-ending.js
      stage.cross(next, e.detail.crossing, () => { this.offset = this.erg.state.metres; this.base = 0; this.world = next; if (!this.visit) this.arrived(next); this.#tell(); this.after = Math.max(this.after ?? 0, this.time + 2 * AFTER); words.call(this.w.name, "gold", 5, 3); sound.play("world"); });
    });
    stage.event("enter", { metres: this.base });
  }

  /** From the sky back to your own river: called by the last world when all has been seen. */
  #homeward() { const { stage, echo } = this.game; echo?.stop?.(); stage.cross(0, "silver", () => { this.offset = this.erg.state.metres; this.base = START; this.world = 0; this.home = true; stage.keep("home"); this.#tell(); }, { at: START, home: true }); }

  /** A slice of time, before the stage moves. */
  tick(t, dt) {
    const { play, plan, erg, w } = this, { stage, words, lessons } = this.game, m = erg.state.metres; this.clock += dt; if (this.first !== null) lessons?.tick(dt); play.tick(dt); if (now() - this.packet > GONE) erg.rest();
    if (!stage.crossing) {
      const at = this.place, s = at * UNITS_PER_METRE;
      if (this.rowed > this.planned) { const clear = at < w.metres - 400 && !w.challenges(s, s + CLEAR).length; for (let left = this.rowed - this.planned; left > 0; left--) plan.tick(Math.min(1, left), { metres: m, rowing: true, busy: !!play.challenge, clear }); this.planned = this.rowed; }
      if (t >= (this.lookAt ?? 0)) { this.lookAt = t + 1; play.strongSoon = w.challenges(s, s + Math.max(2, erg.state.speed) * APART * UNITS_PER_METRE).some(c => c.type === "strong" && plan.allows(c)); }
      this.story.at(at, (c, ending) => !ending && (!!play.challenge || !plan.allows(c) || (this.time < COLD && c.type === "strong" && c.n > 3)));       // who goes first: see plans.js
    }
    if (!this.home && this.world === WORLDS.length - 1 && !stage.crossing && this.place > w.metres + 600) this.#homeward();      // whatever went wrong up there, the story comes home
    if (play.challenge || !erg.state.rowing) this.asked = this.time; else if (this.time - (this.asked ?? 0) > SPARE.after && !play.ready && !stage.crossing && ["free", "goal"].includes(plan.part)) this.#spare();
    if (this.askLater && (this.askLater -= dt) <= 0) { this.askLater = 0; if (play.ready && !play.challenge) { if (words.busy || this.still) this.askLater = 1; else this.#boostCall(); } }
    if (this.saying && !words.busy && !play.challenge && !this.still) { const [text, kind, seconds, weight, ring, until, sub] = this.saying; this.saying = null; if (this.time < until) words.call(text, kind, seconds, weight, sub); if (ring) { this.game.sound[ring]?.(); if (ring === "arrive") stage.burst(stage.pos, [1, .8, .4], 120, 5); } }
    this.#wish(t);
  }
  /** A small thing to do where the world has been silent for long. The turn goes on with every one. */
  #spare() {
    const { w, play } = this, { stage } = this.game, s = this.place * UNITS_PER_METRE;
    if (this.closed || stage.quiet || stage.hush || !play.boosts || w.kept(s) || w.kept(s + 60) || this.place > w.metres - 400 || w.challenges(s, s + CLEAR).length) return;
    const c = SPARE.tasks[(this.spared = (this.spared ?? Math.floor(this.from[1] / 700)) + 1) % SPARE.tasks.length]; play.ask({ kind: "spare", ...c });
  }
  /** And after it has moved: landmarks, hints, the display. */
  show(t) {
    const { play, erg, w } = this, { stage, sound, words, hud, echo, lessons } = this.game, s = erg.state, metres = this.place, i = Math.floor(metres / MARK_EVERY) + 1, left = Math.max(0, i * MARK_EVERY - metres), c = this.closed ? null : play.challenge;      // at the end of the story there is nothing to count
    if (i - 1 > this.reached && i - 1 <= Math.ceil(w.metres / MARK_EVERY)) { this.reached = i - 1; this.passed++; this.after = Math.max(this.after ?? 0, this.time + AFTER + 1); const stars = this.#star(i - 1), name = stage.quiet ? w.markName(i - 1) : `${w.markName(i - 1)} ${stars}`; if (!stage.hush && !this.closed) { if (!this.#call(name, "gold", 4, 1, stage.quiet ? [] : ["stars", 2, "Stars for the way here"])) this.#news(name, "gold", 4, 2, null, 20); sound.arrive(); stage.burst(stage.pos, [1, .8, .4], 80, 6); } play.score += 500; stage.event("mark", i - 1); }
    // the first big ones: three marks that fill, instead of a hint that is gone
    this.teaching = !!lessons?.fresh("big", 2) && !lessons.beat && play.boosts && play.boost <= 0 && !play.ready && !c && !this.still && stage.nextBig < 64; this.told ||= this.teaching;
    if (!this.teaching && stage.nextBig < 66 && stage.nextBig > 44 && play.run < CATCH_STREAK && play.boost <= 0 && !c && !this.still && t - this.hinted > 20) { this.hinted = t; this.#aside(`${CATCH_STREAK} clean strokes catch it`, "", 3); }
    const past = echo?.lead == null || this.time < 25 ? 0 : echo.lead < -3 ? 1 : echo.lead > 3 ? -1 : 0;
    if (past && past !== this.side) { if (this.side) this.#aside(past > 0 ? "Past your echo" : "Your echo comes past", past > 0 ? "gold small" : "small", 2.4); this.side = past; }
    hud.update({
      pace: s.rowing && s.pace > 0 && s.pace < 600 ? clock(s.pace) : "-:--", watts: s.power || 0, rate: s.rowing ? s.strokeRate : 0, heart: s.heartRate,
      charge: play.boost > 0 ? Math.ceil(play.boost / BOOST_SECONDS * FULL) : play.ready ? FULL : Math.floor(play.charge), ready: play.ready, boosting: play.boost > 0, score: play.score, multiplier: play.multiplier,
      waits: play.ready ? (play.glides ? "long glides" : "big pulls") : "", big: Math.min(BIG_PULLS, Math.floor(play.big + .01)), boosts: play.boosts,
      line: lessons && this.phase && !this.still ? lessons.line({ pulling: this.phase.pulling, since: this.clock - this.phase.at, drive: this.pull, long: play.ready && play.glides ? play.long : 0 }) : null, tip: lessons?.tip, legend: this.first === null && !!lessons?.fresh("start", 2),
      goal: w.markName(i), left: far(left), progress: 1 - left / MARK_EVERY, echo: echo?.lead == null ? null : 1 - (left - echo.lead) / MARK_EVERY,
      power: play.power ? POWERS.find(p => p.id === play.power).name : "", powerLeft: play.powerLeft / POWER_SECONDS / (this.night.power ?? 1),
      ...(this.teaching ? { got: Math.min(CATCH_STREAK, play.run), n: CATCH_STREAK, ask: `Big crystal: ${CATCH_STREAK} clean strokes` } : { got: c?.got ?? 0, n: c?.n ?? 0, ask: (!words.shown && c?.call) || "" }), plan: this.closed ? null : this.plan.view(),       // what is asked is not written twice at once
    });
  }

  /** What is kept of this row. Null if there was no stroke. */
  record(at = Date.now()) {
    const { play, plan, erg } = this; if (!play.strokes || this.first === null) return null;
    const seconds = Math.max(1, Math.round((this.last ?? this.first) - this.first)), m = erg.state.metres, mean = a => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0), s = this.log.slices(), hearts = this.log.heart.filter(v => v > 0);
    return {
      at, world: this.world, from: this.from, to: this.home && !this.visit ? END : [this.world, Math.max(0, Math.min(this.place, this.w.metres))], metres: Math.round(m), seconds, strokes: play.strokes, rate: Math.round(play.strokes / seconds * 600) / 10, watts: mean(this.watts), ...(hearts.length ? { heart: mean(hearts) } : {}),
      clean: Math.round(100 * play.clean / play.strokes), best: play.best, slow: play.slow, score: play.score, crystals: play.crystals, bonus: this.bonus, ...(this.starred.length ? { stars: this.starred } : {}), stretch: { world: this.world, i: Math.floor(this.place / MARK_EVERY), ...this.stretch }, ...(this.night.finds ? { finds: this.night.finds } : {}), ...(this.night.id ? { night: this.night.id } : {}), big: play.caught, won: play.won, passed: this.passed,
      granted: this.wishes.filter(w => w.done).length, wishes: this.wishes.map(w => [w.text, w.done ? 1 : 0]), ...(this.visit ? { visit: 1 } : {}), ...(this.visit && this.home ? { home: 1 } : {}), ...(this.over ? { over: 1 } : {}),
      ...(plan.choice.kind !== "free" ? { plan: { kind: plan.choice.kind, size: plan.choice.size, done: plan.done, caught: plan.caught, of: plan.choice.kind === "waves" ? plan.choice.value : 0 } } : {}), ...(plan.eased ? { eased: plan.eased } : {}),
      bests: this.log.bests(), ...(this.curves.n >= 3 ? { curve: this.curves.pack() } : {}), ...pack(s),
    };
  }
}
