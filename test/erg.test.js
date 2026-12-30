import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAR } from "../src/protocol.js";
import { Erg } from "../src/erg.js";
import { SimErg, encode } from "../src/sim.js";

function setup(options = {}) {
  const erg = new Erg(), events = [];
  for (const type of ["drive", "recovery", "stroke", "strokeEnd", "curve", "pause", "resume"]) {
    erg.addEventListener(type, e => events.push({ type, ...e.detail }));
  }
  const sim = new SimErg({ onPacket: (...p) => erg.feed(...p), ...options });
  return { erg, sim, events, of: type => events.filter(e => e.type === type) };
}
const status = (elapsed, distance, phase = 4) =>
  Uint8Array.from(encode.status({ elapsed, distance, phase, active: true, drag: 120 }));

test("two minutes of steady rowing: every stroke arrives once, whole and in order", () => {
  const { erg, sim, of } = setup({ watts: 180, rate: 24 });
  sim.advance(120);
  const strokes = of("stroke");
  assert.ok(Math.abs(strokes.length - 48) <= 2, `${strokes.length} strokes`);
  assert.deepEqual(strokes.map(s => s.number), strokes.map((_, i) => i + 1));
  assert.ok(strokes.every(s => Math.abs(s.power - 180) < 10));
  assert.ok(Math.abs(of("drive").length - strokes.length) <= 1);
  assert.ok(Math.abs(of("curve").length - strokes.length) <= 1);
  assert.ok(of("strokeEnd").every(s => s.recoveryTime > s.driveTime));
  assert.ok(Math.abs(erg.state.metres - sim.distance) < 1);
  assert.ok(Math.abs(erg.state.power - 180) < 10);
});

test("a stroke's events come in the order they are felt", () => {
  const { sim, events } = setup();
  sim.advance(5);
  assert.deepEqual(events.slice(0, 6).map(e => e.type), ["resume", "drive", "stroke", "curve", "recovery", "strokeEnd"]);
});

test("stopping pauses once, and the next pull resumes", () => {
  const { erg, sim, of } = setup({ watts: 150 });
  sim.advance(20);
  sim.watts = 0;
  sim.advance(20);
  assert.equal(of("pause").length, 1);
  assert.equal(erg.state.rowing, false);
  assert.equal(erg.state.power, 0);
  sim.watts = 150;
  sim.advance(5);
  assert.equal(of("resume").length, 2);
  assert.equal(erg.state.rowing, true);
});

test("slow, light rowing is not mistaken for a pause", () => {
  const { sim, of } = setup({ watts: 60, rate: 14 });
  sim.advance(60);
  assert.equal(of("pause").length, 0);
});

test("metres keep counting when the PM5 starts a new piece", () => {
  const erg = new Erg();
  [[10, 40], [11, 44], [0, 0], [1, 4], [2, 8]].forEach(([e, d], i) => erg.feed(CHAR.status, status(e, d), i));
  assert.equal(Math.round(erg.state.metres), 12);
});

test("metres rowed while the connection was down count; an impossible jump does not", () => {
  const erg = new Erg();
  [[10, 40], [40, 160], [41, 900], [42, 904]].forEach(([e, d], i) => erg.feed(CHAR.status, status(e, d), i));
  assert.equal(Math.round(erg.state.metres), 124);
});

test("a second piece with the same stroke numbers still counts", () => {
  const erg = new Erg(), seen = [];
  erg.addEventListener("stroke", e => seen.push(e.detail.power));
  const send = (elapsed, count, power) => {
    const s = { elapsed, distance: elapsed * 4, driveLength: 1.4, driveTime: 0.8, recoveryTime: 1.9, strokeDistance: 10,
      peakForce: 150, averageForce: 90, work: 400, count, power };
    erg.feed(CHAR.stroke, Uint8Array.from(encode.stroke(s)), 0);
    erg.feed(CHAR.strokePower, Uint8Array.from(encode.strokePower(s)), 0);
  };
  send(3, 1, 100); send(6, 2, 110); send(2.5, 1, 120); send(5.5, 2, 130);
  assert.deepEqual(seen, [100, 110, 120, 130]);
});

test("a stroke whose power never arrives is still reported", () => {
  const erg = new Erg(), seen = [];
  erg.addEventListener("stroke", e => seen.push(e.detail.power));
  const base = { distance: 10, driveLength: 1.4, driveTime: 0.8, recoveryTime: 1.9, strokeDistance: 10, peakForce: 150, averageForce: 90, work: 400 };
  erg.feed(CHAR.stroke, Uint8Array.from(encode.stroke({ ...base, elapsed: 3, count: 1 })), 0);
  erg.feed(CHAR.stroke, Uint8Array.from(encode.stroke({ ...base, elapsed: 6, count: 2 })), 0);
  assert.deepEqual(seen, [null]);
});

test("the first stroke, which a real PM5 sends without timing or force, says so instead of giving zeros", () => {
  const erg = new Erg(), seen = [];
  erg.addEventListener("stroke", e => seen.push(e.detail));
  const s = { elapsed: 0.7, distance: 1.9, driveLength: 0.85, driveTime: 0, recoveryTime: 0, strokeDistance: 1.91,
    peakForce: 0, averageForce: 0, work: 0, count: 1, power: 71 };
  erg.feed(CHAR.stroke, Uint8Array.from(encode.stroke(s)), 0);
  erg.feed(CHAR.strokePower, Uint8Array.from(encode.strokePower(s)), 0);
  assert.equal(seen[0].power, 71);
  assert.equal(seen[0].driveTime, null);
  assert.equal(seen[0].peakForce, null);
});

test("back after a lost connection: a pull that was missed is not a pause, and the next one is seen", () => {
  const { erg, sim, of } = setup({ watts: 150, rate: 22 });
  const feed = sim.onPacket; let away = false; sim.onPacket = (...p) => { if (!away) feed(...p); };
  while (erg.state.phase !== "drive" || sim.t < 10) sim.advance(.1);           // it drops in the middle of a pull,
  away = true; sim.advance(9); while (sim.phase !== 2) sim.advance(.1);          // and comes back in the middle of another
  const before = of("drive").length; away = false; sim.advance(.1); assert.equal(of("drive").length, before + 1);
  sim.advance(20); assert.equal(of("pause").length, 0); assert.ok(Math.abs(erg.state.metres - sim.distance) < 1);
});

test("a new piece begun while the connection was away does not silence the strokes", () => {
  const erg = new Erg(), seen = [];
  erg.addEventListener("stroke", e => seen.push(e.detail.power));
  const send = (elapsed, count, power) => {
    const s = { elapsed, distance: elapsed * 4, driveLength: 1.4, driveTime: 0.8, recoveryTime: 1.9, strokeDistance: 10, peakForce: 150, averageForce: 90, work: 400, count, power };
    erg.feed(CHAR.stroke, Uint8Array.from(encode.stroke(s)), 0); erg.feed(CHAR.strokePower, Uint8Array.from(encode.strokePower(s)), 0);
  };
  send(250, 100, 100); send(260, 80, 110); send(263, 81, 120); send(263.1, 80, 1);          // the last is a late copy
  assert.deepEqual(seen, [100, 110, 120]);
});
