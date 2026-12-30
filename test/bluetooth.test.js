import { test } from "node:test";
import assert from "node:assert/strict";
import { awaken, connect, known } from "../src/bluetooth.js";
import { CHAR, uuid } from "../src/protocol.js";
import { encode } from "../src/sim.js";

// A stand-in for the browser's Bluetooth and a PM5 behind it.
function fakePM5({ channelLimit = Infinity, refuse = 0 } = {}) {
  const pm5 = { on: new Map(), written: [], connects: 0, refuse, busy: false };
  const oneAtATime = async work => {
    if (pm5.busy) throw new Error("GATT operation already in progress");
    pm5.busy = true;
    await new Promise(setImmediate);
    try { return work(); } finally { pm5.busy = false; }
  };
  const makeCharacteristic = id => Object.assign(new EventTarget(), {
    startNotifications() { return oneAtATime(() => { if (pm5.on.size >= channelLimit) throw new Error("too many"); pm5.on.set(id, this); }); },
    stopNotifications() { return oneAtATime(() => { pm5.on.delete(id); }); },
    writeValueWithResponse(v) { return oneAtATime(() => { pm5.written.push([id, ...v]); }); },
  });
  const device = Object.assign(new EventTarget(), { name: "PM5 test" });
  device.gatt = {
    connected: false,
    async connect() {
      pm5.connects++;
      if (pm5.refuse > 0) { pm5.refuse--; throw new Error("out of range"); }
      this.connected = true;
      const made = new Map();
      return { getPrimaryService: async () => ({ getCharacteristic: async id => made.get(id) ?? made.set(id, makeCharacteristic(id)).get(id) }) };
    },
    disconnect() { if (this.connected) pm5.drop(); },
  };
  pm5.drop = () => { device.gatt.connected = false; pm5.on.clear(); device.dispatchEvent(new Event("gattserverdisconnected")); };
  pm5.send = (id, data) => {
    const c = pm5.on.get(uuid(id));
    if (!c) return;
    c.value = new DataView(Uint8Array.from(data).buffer);
    c.dispatchEvent(new Event("characteristicvaluechanged"));
  };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { bluetooth: { requestDevice: async () => device } } });
  return pm5;
}
const until = async check => { for (let i = 0; i < 500 && !check(); i++) await new Promise(r => setTimeout(r, 2)); assert.ok(check()); };
const packet = encode.status({ elapsed: 1, distance: 4, phase: 2, active: true, drag: 120 });

function run(pm5) {
  const got = [], states = [];
  return { got, states, link: connect({ onPacket: (id, b) => got.push([id, b.length]), onState: s => states.push(s), retryDelays: [1, 1, 1] }) };
}

test("connects, asks for ten updates a second and passes packets on", async () => {
  const pm5 = fakePM5(), { got, states, link } = run(pm5);
  const l = await link;
  assert.deepEqual(states, ["connecting", "live"]);
  assert.deepEqual(pm5.written, [[uuid(CHAR.rate), 3]]);
  pm5.send(CHAR.status, packet);
  assert.deepEqual(got, [[CHAR.status, 19]]);
  l.close();
});

test("a phone that allows few channels gets everything over the shared one, once", async () => {
  const pm5 = fakePM5({ channelLimit: 2 }), { got, link } = run(pm5);
  const l = await link;
  assert.deepEqual([...pm5.on.keys()], [uuid(CHAR.multiplexed)]);
  pm5.send(CHAR.multiplexed, [0x31, ...packet]);
  assert.deepEqual(got, [[CHAR.multiplexed, 20]]);
  l.close();
});

test("a dropped connection comes back by itself, and packets are not doubled", async () => {
  const pm5 = fakePM5(), { got, states, link } = run(pm5);
  const l = await link;
  pm5.refuse = 1;                      // the first attempt fails as well
  pm5.drop();
  await until(() => states.at(-1) === "live" && states.length === 4);
  assert.deepEqual(states, ["connecting", "live", "reconnecting", "live"]);
  assert.equal(pm5.connects, 3);
  pm5.send(CHAR.status, packet);
  assert.equal(got.length, 1);
  l.close();
});

test("gives up when the rower stays away, and closing never reconnects", async () => {
  const pm5 = fakePM5(), { states, link } = run(pm5);
  await link;
  pm5.refuse = 99;
  pm5.drop();
  await until(() => states.at(-1) === "lost");
  assert.equal(pm5.connects, 4);

  const second = fakePM5(), r = run(second);
  (await r.link).close();
  await new Promise(done => setTimeout(done, 20));
  assert.equal(second.connects, 1);
  assert.deepEqual(r.states, ["connecting", "live"]);
});

test("in the middle of a row it never gives up, and once the row is over it does", async () => {
  const pm5 = fakePM5(), states = []; let rowing = true;
  await connect({ onPacket() {}, onState: s => states.push(s), hopeful: () => rowing, retryDelays: [1, 1, 1] });
  pm5.refuse = 12; pm5.drop(); await until(() => states.at(-1) === "live" && states.length === 4); assert.equal(pm5.connects, 14);
  pm5.refuse = 1e9; pm5.drop(); await until(() => pm5.connects > 24); assert.equal(states.at(-1), "reconnecting"); rowing = false; await until(() => states.at(-1) === "lost");
});

test("a first connection that fails is reported to the caller", async () => {
  const pm5 = fakePM5({ refuse: 1 }), { states, link } = run(pm5);
  await assert.rejects(link, /out of range/);
  assert.deepEqual(states, ["connecting"]);
});

test("a rower used before is found again without the browser's list, once it is awake", async () => {
  fakePM5();
  assert.deepEqual(await known(), []);                                     // this browser can't say
  const asked = [], device = await navigator.bluetooth.requestDevice(), other = Object.assign(new EventTarget(), { name: "Headphones" });
  navigator.bluetooth.getDevices = async () => [other, device]; navigator.bluetooth.requestDevice = async () => { asked.push(1); return device; };
  const list = await known(); assert.deepEqual(list, [device]);
  assert.equal(await awaken(list), null);                                  // it can't listen either: the button stays the way in
  let listening; device.watchAdvertisements = async ({ signal }) => { listening = signal; };
  const waiting = awaken(list); await until(() => listening);
  device.dispatchEvent(new Event("advertisementreceived"));
  const near = await waiting; assert.equal(near, device); assert.ok(listening.aborted, "stops listening once found");
  const states = [], link = await connect({ device: near, onPacket() {}, onState: s => states.push(s) });
  assert.deepEqual(states, ["connecting", "live"]); assert.equal(asked.length, 0);
  link.close();
});

test("waiting for a rower can be stopped, and a refusal is not an error", async () => {
  fakePM5(); const device = await navigator.bluetooth.requestDevice(), stop = new AbortController();
  device.watchAdvertisements = async () => {}; const waiting = awaken([device], stop.signal); stop.abort(); assert.equal(await waiting, null);
  device.watchAdvertisements = async () => { throw new Error("not allowed"); }; assert.equal(await awaken([device]), null);
});
