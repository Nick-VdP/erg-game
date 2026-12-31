// One row, from Start to End. Ties the rower's strokes to the rules (play.js), the story of the world you are in
// (story.js), what the row is for tonight (plans.js), the wishes, and everything you see and hear.
import { Erg } from "../erg.js";
import { WORLDS } from "./worlds/index.js";
import HOME, { START } from "./worlds/home.js";
import { APART, BIG_PULLS, BOOST_SECONDS, CATCH_STREAK, FULL, POWERS, POWER_SECONDS, Play } from "./play.js";
import { ASKS } from "./lessons.js";
import { CHAPTERS, NUMBER, around, evening, recall } from "./tale/index.js";
import { MARK_EVERY, UNITS_PER_METRE } from "./course.js";
import { said } from "./sky-places.js";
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
const FIRST = 150;                    // seconds into a row before the boost asks for anything
const ASKING = 24, LEGEND = 14;      // seconds for which a full boost asks to be let go; seconds in which the first rows say what the numbers are, as soon as nothing is told
const CALM = 20, ECHOES = 3.5;        // metres before a passage, and seconds after it, in which nothing else is shown
const SEATED = 4, NUDGE = 12;         // seconds on the way home until your passenger begins to speak, and until somebody who does not row after that is asked to
const AGAIN = 6;                      // seconds into a row until the last words of the story are told once more
const WAIT = 100, ROOM = 130;            // metres that a task waits for the end of a passage before it is left out, and that the row's own small tasks keep free before the next one
const LAST = 330, AFTER = 6;         // metres before the end of a world, and seconds after a challenge, a landmark or the way into a world, that belong to what is seen there
const END = [WORLDS.length - 1, WORLDS.at(-1).metres];      // where the journey is while the story comes home
/** Three stars for the way to a landmark: for getting there, for a challenge finished or twenty clean strokes in a row, and for four clean ones in five. Never for strength or speed. */
export const starsFor = q => 1 + (q.strokes >= 30 && q.clean / q.strokes >= .8 ? 1 : 0) + (q.won > 0 || q.run >= 20 ? 1 : 0);

export class Row {
  /**
   * game: { stage, sound, voice, words, hud, echo, lessons }. at: { world, metres } where the boat is; visit: a place rowed before, so the journey stays where it is. until: [world, metres] of the journey itself: who rows on that far from a visit is on the journey again.
   * arrived(world): the story has moved on. ending(part): how far the ending has come. finished(): it is over. at.home: on Home River after the story, for the time number evening (0: the first).
   */
  constructor(game, { at, visit = false, until = null, plan, wishes = [], night = {}, stars = {}, stretch = null, evening: nth = 0, arrived = () => {}, ending = () => {}, finished = () => {}, joined = () => {} }) {
    Object.assign(this, { game, nth, visit, until, joined, wishes, night, stars, arrived, ending, finished, home: !!at.home, world: at.world, base: at.metres, from: at.home && !visit ? END : [at.world, at.metres], offset: 0, first: null, last: null, time: 0, rowed: 0, planned: 0, hole: null, packet: now(), bonus: 0, starred: [], stretch: stretch && stretch.world === at.world && stretch.i === Math.floor(at.metres / MARK_EVERY) ? { ...stretch } : fresh(), passed: 0, over: false, clock: 0, phase: null, pull: .9, stopped: null, teaching: false, told: false });
    this.erg = new Erg(); this.play = new Play(); this.play.night = night; this.plan = new Plan(plan); this.log = new Log(); this.curves = new Curves(); this.lines = []; this.watts = [];
    this.closed = false; game.stage.plain = false; this.#rower(); this.#rules(); this.#goals(); this.#tell(); if (at.ending || (this.home && !visit)) this.#close();
  }
  /** From the last thing the story asks for on, until this row is ended: nobody is praised, asked or told anything any more, nothing lies on the water, and only the voice still has its lines. What was won meanwhile is told after the row. */
  #close() { if (this.closed) return; const { play } = this; this.closed = true; this.saying = null; this.game.stage.plain = true; play.boosts = false; play.charge = play.big = play.boost = play.powerLeft = 0; play.power = null; }
  get w() { return this.home ? HOME : WORLDS[this.world]; }
  /** What stands in the sky before the first pull, if this row begins where a chapter does. */
  get title() { return !this.visit && !this.home && this.base < 20 ? [`Chapter ${NUMBER[this.world]}`, this.w.name] : null; }
  /** Metres into the world the boat is in. */
  get place() { return this.base + this.erg.state.metres - this.offset; }
  /** A big moment, over which nothing else is said: the last stretch of a world and the way into the next, places that are kept quiet, and what follows a challenge. The one rule for all calls that are not the world's own: good news waits (#news), the rest is left out (#aside). */
  get still() { const { stage, voice } = this.game; return !!(this.closed || voice.telling || this.time < (this.quietTill ?? 0) || this.story.passages.some(p => p.at > this.place && p.at < this.place + CALM) || stage.crossing || stage.quiet || stage.hush) || this.place > this.w.metres - LAST || this.time < (this.after ?? 0); }
  #aside(text, kind, seconds, weight = 0, lesson) { return !this.still && this.#call(text, kind, seconds, weight, lesson); }
  #news(text, kind, seconds, weight, sound = null, within = Infinity, sub = "") { if (this.closed) return; if (!this.saying || weight >= this.saying[3]) this.saying = [text, kind, seconds, weight, sound, this.time + within, sub]; }
  /** lesson: [id, n, what it means], said below the call the first n times that it is heard. */
  #call(text, kind, seconds, weight, [id, n, means] = [], under = "") { const { words, lessons } = this.game, tell = !!id && !!means && !!lessons?.fresh(id, n), said = words.call(text, kind, tell ? Math.max(4, seconds) : seconds, weight, tell ? means : under); if (said && tell) lessons.did(id); return said; }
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
      const learnt = this.teach ? lessons?.graded(d) : null; if (learnt === "done" && play.boosts) lessons.point("boost", "Clean strokes fill this", 7);
    });
    on("ready", () => { if (play.challenge) return; sound.ready(); });
    // what floats in the way: small ones come by themselves, a big one has to be earned
    const big = () => { if (this.told) lessons.did("big"); this.told = this.teaching = false; };
    on("big", ({ n }) => { sound.big(n); });
    on("boost", () => { if (play.last === "glides") lessons?.did("glide"); if (lessons?.fresh("boost", 2)) { this.#aside("Every crystal comes to you", "note", 3.4, 1); lessons.did("boost"); lessons.did("magnet"); } sound.boost(); stage.burst(stage.pos, [1, .7, .25], 90, 5); stage.event("boost"); });
    on("boostEnd", () => { sound.play("boostEnd"); stage.event("boostEnd"); });
    on("power", d => { big(); if (d.says && lessons?.fresh(d.id, 1) && this.#aside(d.says, "note", 3.4, 1)) lessons.did(d.id); sound.power(); stage.event("power", d); });
    on("crystal", () => { sound.crystal(play.crystals); if (this.night.worth) this.pay(this.night.worth - 1); });
    on("missed", () => { big(); sound.missed(); });
    on("challenge", c => { if (words.shown || words.named) words.clear(); if (c.kind === "gap") this.#close(); this.how = c.how ?? (lessons?.fresh(c.type, 2) ? ASKS[c.type].how : ""); if (this.how && !c.how) lessons.did(c.type); this.won = null; sound.play("challenge"); stage.event("challenge", c); });      // one thing at a time: a stamp or a name that is still there makes room at once
    on("challengeStep", c => { if (c.got < c.n && !this.closed) sound.step?.(c.got, c.n); stage.event("challengeStep", c); });
    const again = () => { if (play.ready) { play.choose(); } };           // the boost has waited meanwhile
    on("challengeDone", c => { if (this.closed) return stage.event("challengeDone", c); const pay = (c.slips ? WON : 2 * WON) * (this.night.asks ?? 1); this.won = { type: c.type, n: c.n, pay, until: this.clock + 2.2 }; sound.play("done"); this.pay(pay); this.stretch.won++; if (c.type === "soft") lessons?.did("glide"); this.after = this.time + AFTER; if (!c.slips) stage.burst(stage.pos, [1, .8, .4], 40, 4); stage.event("challengeDone", c); again(); });      // twice as much without a slip
    on("challengeOver", c => { stage.event("challengeOver", c); again(); });
  }

  // ---- what the row is for, and the wishes
  #goals() {
    const { plan, play } = this, { words, sound, stage } = this.game, on = (type, f) => plan.addEventListener(type, e => f(e.detail)), shine = n => stage.burst(stage.pos, [1, .8, .4], n, 5);
    const mode = () => { play.hard = plan.part === "hard"; const was = play.gentle; play.gentle = plan.gentle; return was !== play.gentle; };
    mode();
    on("part", d => { const turned = mode(); if (this.closed) return; (d.part === "hard" ? sound.ready : sound.step ?? sound.ready).call(sound, 1, 1); if (turned && play.ready) { play.choose(); } });
    on("soon", () => { if (!this.closed) sound.step?.(1, 3); });         // in words it stands on the display: what now, how long still, what next
    on("wave", d => { if (d.caught) { this.pay(d.pay); if (!this.closed) shine(50); } });
    on("eased", d => { this.pay(d.pay); if (!this.closed) sound.crystal(play.crystals); });
    on("ask", c => { if (!this.closed) play.ask(c); });
    on("goal", d => { mode(); this.pay(d.pay); this.#news(d.call, "note goal", 5, 3, "arrive"); });
  }
  /** Past landmark i: the stars for the way to it. */
  #star(i) {
    const n = starsFor(this.stretch), was = this.stars[`${this.world}:${i}`] ?? 0; this.starred.push([this.world, i, n]); if (n > was) this.pay((n - was) * STAR * (this.night.stars ?? 1));
    this.stretch = fresh();
  }
  /** Crystals that were not picked up but given. */
  pay(n) { this.bonus += n; }
  #wish(t) {
    if (t < (this.wishAt ?? 0)) return; this.wishAt = t + .5;
    const { play } = this, got = grant(this.wishes, { clean: play.clean, streak: play.best, calm: play.slow, crystals: play.crystals, big: play.caught, won: play.won, mark: this.passed, metres: this.erg.state.metres + 10, minutes: this.time / 60 });
    for (const w of got) { this.pay(w.pay); const all = this.wishes.every(q => q.done); if (all) this.pay(ALL_THREE); this.#news(all ? "All three goals" : w.text, "note wish", 4, 1, "power"); }
  }

  // ---- the story of the world we are in, from here on
  #tell() {
    const { w } = this, { stage, voice, words, sound } = this.game, story = this.story = new Story(w, this.base, this.home ? (this.visit ? this.#evening() : CHAPTERS[7].home) : CHAPTERS[this.world].passages); this.held = null; this.play.boosts = w.boosts !== false && !this.closed && !(this.home && !this.visit); this.reached = Math.max(0, Math.floor(this.base / MARK_EVERY)); stage.keep = part => { this.#close(); if (!this.visit) this.ending(part); }; stage.homeward = () => this.#homeward(); stage.play = this.play; stage.sound = sound; stage.voice = voice; stage.words = words; sound.world?.(w.id, this.base / w.metres);
    story.addEventListener("passage", e => { if (!e.detail.cue && (!this.closed || /^(home|empty)/.test(e.detail.id))) voice.tell(e.detail); });
    story.addEventListener("beat", e => { if (e.detail.do) stage.event("beat", e.detail); if (e.detail.do === "home" && !this.visit && !this.over) { this.over = true; this.finished(); } });
    // a task waits until the passage has been told, and a moment longer; only what carries the story on does not
    story.addEventListener("ask", e => { const c = e.detail; if ((voice.telling || this.time < (this.quietTill ?? 0)) && c.s < w.length - 330) this.held = { c, until: this.place + WAIT }; else this.play.ask(c); });
    story.addEventListener("end", e => {
      const next = this.visit ? this.world : this.world + 1, marks = Math.round(this.w.metres / MARK_EVERY);
      this.play.finish(); if (marks > this.reached) { this.reached = marks; this.passed++; this.#star(marks); this.play.score += 500; stage.event("mark", marks); }      // what was still going on ends here, not in the next world
      voice.queue.length = 0; stage.event("end");
      if (this.home) { stage.cross(0, "mist", () => { this.offset = this.erg.state.metres; this.base = 0; this.#tell(); }, { home: true }); return; }       // your own river has no end
      if (this.world === WORLDS.length - 1) return;             // the last world ends the story in its own time: see actors/empty-ending.js
      stage.cross(next, e.detail.crossing, () => { this.offset = this.erg.state.metres; this.base = 0; this.world = next; if (!this.visit) this.arrived(next); this.#tell(); this.after = Math.max(this.after ?? 0, this.time + 2 * AFTER); if (!this.visit) { words.call(this.w.name, "chapter", 6, 3, `Chapter ${NUMBER[next]}`); this.named2 = this.clock + 7; } sound.play("world"); });
    });
    stage.event("enter", { metres: this.base });
  }

  /** What is told on this evening at home, once, wherever on the river the row begins: every row there goes on from where the last one ended. */
  #evening() { const p = evening(this.nth); this.nth = Infinity; return p ? [{ ...p, at: this.base + p.at }] : []; }
  /** From the sky back to your own river: called by the last world when all has been seen. */
  #homeward() { const { stage, echo } = this.game; echo?.stop?.(); stage.cross(0, "silver", () => { this.offset = this.erg.state.metres; this.base = START; this.world = 0; this.home = true; stage.keep("home"); this.#tell(); }, { at: START, home: true }); }

  /** A row that begins in the middle of the way: the last words of what was told before, and then the story goes on. */
  #again() {
    if (this.recalled || this.first === null || this.time < AGAIN) return; this.recalled = true; const { last, to } = around(this.world, this.base), { silent } = CHAPTERS[this.world];
    if (last && !last.cue && !this.game.voice.telling && !this.home && !this.visit && !this.closed && !(silent && this.base < silent[1]) && to > 90 && !this.w.challenges(this.base * UNITS_PER_METRE, (this.base + 80) * UNITS_PER_METRE).length) this.game.voice.tell(recall(last));
  }
  /** On the way home your passenger begins to speak without being asked, whether you row or not: you have just been asked to stop. Only somebody who still sits there long after the question is told what to do. */
  #aboard(dt) {
    const { stage, voice, words } = this.game; if (!this.home || this.visit || stage.crossing || this.first === null) return; this.sat = (this.sat ?? 0) + dt;
    if (!this.greeted && this.sat > SEATED) { this.greeted = true; voice.tell(this.story.passages[0]); }
    if (this.stopped === null) { if (this.nudged) { this.nudged = false; words.clear(); } this.still3 = 0; } else if (this.greeted && !voice.telling && this.place < -120 && (this.still3 = (this.still3 ?? 0) + dt) > NUDGE && !this.nudged) { this.nudged = true; words.call("Row home", "ready", 3600, 3); }
  }
  /** From a visit back to where the journey was waiting: from here on it moves on with this row. */
  #join() { this.visit = false; this.from = this.until; this.recalled = true; this.joined(this.place); this.#news("Your journey goes on", "note", 4, 1); }
  /** A slice of time, before the stage moves. */
  tick(t, dt) {
    if (this.visit && this.until && !this.game.stage.crossing && this.world === this.until[0] && this.place >= this.until[1]) this.#join();
    const { play, plan, erg, w } = this, { stage, words, lessons } = this.game; if (this.game.voice.telling) this.quietTill = this.time + ECHOES; this.#again(); this.#aboard(dt);
    const m = erg.state.metres; this.clock += dt; if (this.first !== null) lessons?.tick(this.asking ? 0 : dt); play.tick(dt); if (now() - this.packet > GONE) erg.rest();
    if (t >= (this.fetchAt ?? 0)) { this.fetchAt = t + 3; this.game.voice.ahead?.(this.story.soon()); }
    if (!stage.crossing) {
      const at = this.place, s = at * UNITS_PER_METRE;
      if (this.rowed > this.planned) { const clear = at < w.metres - 400 && !this.#taken && !w.challenges(s, s + CLEAR).length; for (let left = this.rowed - this.planned; left > 0; left--) plan.tick(Math.min(1, left), { metres: m, rowing: true, busy: !!play.challenge, clear }); this.planned = this.rowed; }
      if (t >= (this.lookAt ?? 0)) { this.lookAt = t + 1; play.strongSoon = w.challenges(s, s + Math.max(2, erg.state.speed) * APART * UNITS_PER_METRE).some(c => c.type === "strong" && plan.allows(c)); }
      this.story.at(at, (c, ending) => !ending && (!!play.challenge || !plan.allows(c) || (this.time < COLD && c.type === "strong" && c.n > 3)));       // who goes first: see plans.js
    }
    if (!this.home && this.world === WORLDS.length - 1 && !stage.crossing && this.place > w.metres + 600) this.#homeward();      // whatever went wrong up there, the story comes home
    if (play.challenge || !erg.state.rowing) this.asked = this.time; else if (this.time - (this.asked ?? 0) > SPARE.after && !play.ready && !stage.crossing && ["free", "goal"].includes(plan.part)) this.#spare();
    if (this.held && !this.game.voice.telling && this.time >= (this.quietTill ?? 0) && !play.challenge) { const { c, until } = this.held; this.held = null; if (this.place < until) play.ask(c); }
    if (this.saying && !words.busy && !play.challenge && !this.still) { const [text, kind, seconds, weight, ring, until, sub] = this.saying; this.saying = null; if (this.time < until) words.call(text, kind, seconds, weight, sub); if (ring) { this.game.sound[ring]?.(); if (ring === "arrive") stage.burst(stage.pos, [1, .8, .4], 120, 5); } }
    this.#wish(t);
  }
  /** Is something being told, was it only just, or will it be soon? Then the row and its plan ask for nothing of their own. */
  get #taken() { return this.game.voice.telling || this.time < (this.quietTill ?? 0) || this.story.passages.some(p => p.at > this.place && p.at < this.place + ROOM); }
  /** A small thing to do where the world has been silent for long. The turn goes on with every one. */
  #spare() {
    const { w, play } = this, { stage } = this.game, s = this.place * UNITS_PER_METRE;
    if (this.closed || this.#taken || stage.quiet || stage.hush || !play.boosts || w.kept(s) || w.kept(s + 60) || this.place > w.metres - 400 || w.challenges(s, s + CLEAR).length) return;
    const c = SPARE.tasks[(this.spared = (this.spared ?? Math.floor(this.from[1] / 700)) + 1) % SPARE.tasks.length]; play.ask({ kind: "spare", ...c });
  }
  /** And after it has moved: landmarks, hints, the display. */
  show(t) {
    const { play, erg, w } = this, { stage, sound, words, hud, echo, lessons } = this.game, s = erg.state, metres = this.place, i = Math.floor(metres / MARK_EVERY) + 1, left = Math.max(0, i * MARK_EVERY - metres), c = this.closed && play.challenge?.kind !== "gap" ? null : play.challenge;      // at the end of the story there is nothing to count
    if (i - 1 > this.reached && i - 1 <= Math.ceil(w.metres / MARK_EVERY)) { this.reached = i - 1; this.passed++; this.after = Math.max(this.after ?? 0, this.time + AFTER + 1); this.#star(i - 1); if (!stage.hush && !this.closed) { sound.arrive(); stage.burst(stage.pos, [1, .8, .4], 80, 6); } play.score += 500; stage.event("mark", i - 1); }
    if (this.saidOf !== i) { this.saidOf = i; this.saidAt = said(w, i); }
    if (left < this.saidAt && left > 4 && this.named !== i && !this.game.voice.telling && this.time >= (this.quietTill ?? 0) && !c && !stage.hush && !this.closed && !words.busy && !(this.won && this.clock < this.won.until) && i * MARK_EVERY < w.metres) { this.named = i; words.call(w.markName(i), "place", 4.5, 1); }
    // the first big ones: three marks that fill, instead of a hint that is gone
    this.teach = !!lessons && !this.still && (this.world > 0 || this.place > 285);      // the story comes first: what a clean stroke is, is shown after its first three passages
    this.teaching = !!lessons?.fresh("big", 2) && !lessons.beat && play.boosts && play.boost <= 0 && !play.ready && !c && !this.still && stage.nextBig < 64; this.told ||= this.teaching;
    const { voice } = this.game, asks = play.ready && !c && play.boosts && !this.still && !words.shown && !lessons?.beat && this.time > FIRST ? (this.asked2 ??= this.clock) + ASKING > this.clock : (play.ready || (this.asked2 = null), false);      // the boost asks for a while, in the one place for everything that is asked for; after that only its crystal glows, and it comes by itself
    const ask = this.teaching && !words.shown ? { type: "clean", got: Math.min(CATCH_STREAK, play.run), n: CATCH_STREAK, how: "for the big crystal" } : c ? { type: c.type, got: c.got, n: c.kind === "gap" ? 0 : c.n, low: c.kind === "gap", how: this.how, ...(c.text ? { text: c.text } : {}) } : this.won && this.clock < this.won.until ? { ...this.won, got: this.won.n, done: true } : asks ? { type: play.glides ? "soft" : "strong", got: Math.min(BIG_PULLS, Math.floor(play.big + .01)), n: BIG_PULLS, how: lessons?.fresh("boost", 2) ? "to start the boost" : "" } : null; this.asking = !!ask;      // one thing at a time: what is explained waits until nothing is asked for
    const line = lessons && this.phase && this.teach && !c && !words.shown && !(this.won && this.clock < this.won.until) ? lessons.line({ pulling: this.phase.pulling, since: this.clock - this.phase.at, drive: this.pull, long: 0 }) : null;
    // what the numbers are is said for a few seconds in the first rows, where nothing else is said: and not in the short breath between two passages
    const legend = this.first !== null && !voice.telling && this.time >= (this.quietTill ?? 0) && !ask && !line && !words.named && !!lessons?.fresh("start", 3) && !(this.explained > LEGEND); if (legend) this.explained = (this.explained ?? 0) + t - (this.shownAt ?? t); this.shownAt = t;
    hud.update({
      pace: s.rowing && s.pace > 0 && s.pace < 600 ? clock(s.pace) : "-:--", rate: s.rowing ? s.strokeRate : 0, heart: s.heartRate, telling: voice.telling, before: this.first === null, boosts: play.boosts,
      charge: play.boost > 0 ? play.boost / BOOST_SECONDS * FULL : play.ready ? FULL : play.charge, ready: play.ready, boosting: play.boost > 0, power: play.power, powerLeft: play.powerLeft / POWER_SECONDS / (this.night.power ?? 1),
      line, tip: ask || voice.telling ? null : lessons?.tip, legend,
      ask,
      ahead: t < (this.aheadAt ?? 0) ? null : (this.aheadAt = t + .25, this.closed) ? [] : [...this.story.passages.filter(p => p.at > metres && p.at < metres + 1000 && !p.cue).map(p => ({ id: p.id, kind: "page", in: p.at - metres })), ...[i, i + 1].filter(n => n * MARK_EVERY <= w.metres).map(n => ({ id: `mark${n}`, kind: "light", in: n * MARK_EVERY - metres }))],
      echo: echo?.lead == null ? null : Math.max(0, echo.lead), plan: this.closed ? null : this.plan.view(),
    });
  }

  /** The row is ended: nothing is asked for any more. Otherwise the world would go on waiting for it, with its view turned that way, through the next row. */
  leave() { const c = this.play.challenge; if (!c) return; this.play.challenge = null; this.game.stage.event("challengeOver", c); }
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
