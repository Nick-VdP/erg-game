import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHAR, ForceCurve, decode, paceFromSpeed, speedFromWatts, wattsFromSpeed } from "../src/protocol.js";
import { encode } from "../src/sim.js";

const bytes = hex => Uint8Array.from(hex.split(" "), h => parseInt(h, 16));
const real = JSON.parse(readFileSync(new URL("fixtures/real-pm5.json", import.meta.url)));

test("reads frames recorded from a real PM5 the way the recording's own decoder did", () => {
  let moving = 0;
  for (const f of real.frames) {
    const id = parseInt(f.char.slice(4), 16), d = decode(id, bytes(f.hex));
    assert.ok(d, f.hex);
    assert.ok(Math.abs(d.elapsed - f.elapsed_s) < 0.006, f.hex);
    if (id === CHAR.status) {
      assert.ok(Math.abs(d.distance - f.distance_m) < 0.06, f.hex);
      assert.equal(d.workoutState, f.workoutState);
      assert.equal(d.drag, f.drag);
    } else {
      assert.ok(Math.abs(d.speed - f.speed_mps) < 0.006, f.hex);
      assert.ok(Math.abs(d.pace - f.pace_s) < 0.006, f.hex);
      assert.equal(d.strokeRate, f.sr);
      if (d.speed > 0 && d.pace > 0) {
        moving++;
        assert.ok(Math.abs(paceFromSpeed(d.speed) - d.pace) < d.pace * 0.02, `speed and pace disagree: ${f.hex}`);
      }
    }
  }
  assert.ok(moving > 5, `only ${moving} frames with the boat moving`);
});

test("the shared channel gives the same values as the separate ones", () => {
  const s = { elapsed: 61.5, distance: 250.3, driveLength: 1.4, driveTime: 0.8, recoveryTime: 1.9, strokeDistance: 10.2,
    peakForce: 160.5, averageForce: 98.7, work: 480, count: 300 };
  const direct = encode.stroke(s);
  const shared = [0x35, ...direct.slice(0, 16), ...direct.slice(18)];     // without the work done
  assert.deepEqual(decode(CHAR.multiplexed, Uint8Array.from(shared)), decode(CHAR.stroke, Uint8Array.from(direct)));
  assert.equal(decode(CHAR.stroke, Uint8Array.from(direct)).count, 300);
});

test("short and unknown packets are ignored", () => {
  assert.equal(decode(CHAR.status, new Uint8Array(5)), null);
  assert.equal(decode(CHAR.multiplexed, new Uint8Array(0)), null);
  assert.equal(decode(0x3b, new Uint8Array(20)), null);
});

test("a force curve is joined from its packets; one with a packet missing is dropped", () => {
  const curve = Array.from({ length: 32 }, (_, i) => i * 9);
  const packets = encode.forceCurve(curve).map(p => Uint8Array.from(p));
  const join = new ForceCurve();
  assert.deepEqual(packets.map(p => join.add(p)).filter(Boolean), [curve]);
  assert.deepEqual(packets.filter((_, i) => i !== 1).map(p => join.add(p)).filter(Boolean), []);
  assert.deepEqual(packets.map(p => join.add(p)).filter(Boolean), [curve]);
});

test("power, speed and pace: 2:00 per 500 m is about 203 watts", () => {
  assert.equal(Math.round(wattsFromSpeed(500 / 120)), 203);
  assert.equal(Math.round(paceFromSpeed(speedFromWatts(203))), 120);
});
