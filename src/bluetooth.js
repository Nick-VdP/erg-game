// The Bluetooth link to a PM5. Hands every packet to onPacket(id, bytes, seconds) and keeps the
// link alive: if it drops mid-row it reconnects by itself, without asking the player anything.
import { CHAR, RATE_100MS, SERVICE, uuid } from "./protocol.js";

const NEEDED = [CHAR.status, CHAR.stroke, CHAR.strokePower, CHAR.status2];
const CONNECT_TIMEOUT = 15000;   // connecting can hang for ever instead of failing (GoogleChrome/samples#668)
const RETRY_DELAYS = [500, 1000, 2000, 4000, 8000, 8000, 8000, 8000, 8000, 8000];

export const supported = () => typeof navigator !== "undefined" && !!navigator.bluetooth;

const wait = ms => new Promise(r => setTimeout(r, ms));
const clock = () => performance.now() / 1000;

/** Show the browser's device list and connect. Must be called from a tap.
 *  onState gets "connecting", "live", "reconnecting" or "lost". It is not lost while hopeful() says that it is still
 *  wanted, as in the middle of a row: a PM5 that fell asleep wakes up at the next pull, however long that takes.
 *  device: a rower from known(), to connect to that one without the list; then no tap is needed. */
export async function connect({ device, onPacket, onState = () => {}, hopeful = () => false, retryDelays = RETRY_DELAYS }) {
  device ??= await navigator.bluetooth.requestDevice({
    // Newer firmware may not announce the discovery service, so match in three ways.
    filters: [{ services: [uuid(SERVICE.discovery)] }, { services: [uuid(SERVICE.info)] }, { namePrefix: "PM5" }],
    optionalServices: [uuid(SERVICE.rowing)],
  });
  const link = new Link(device, onPacket, onState, hopeful, retryDelays);
  onState("connecting");
  try {
    await link.open();
  } catch (e) {
    link.close();
    throw e;
  }
  onState("live");
  return link;
}

/** Rowers this browser was allowed to use before. Empty in browsers that can't say (most still can't). */
export async function known() {
  try { return (await navigator.bluetooth?.getDevices?.() ?? []).filter(d => (d.name ?? "PM5").startsWith("PM5")); } catch { return []; }
}

/** Waits until one of these rowers is awake and near, and gives it. Null where the browser can't listen for them, or once signal stops it. */
export async function awaken(devices, signal) {
  const can = devices.filter(d => d.watchAdvertisements);
  if (!can.length || signal?.aborted) return null;
  const stop = new AbortController();
  signal?.addEventListener("abort", () => stop.abort(), { once: true });
  try {
    return await new Promise((found, failed) => {
      stop.signal.addEventListener("abort", () => found(null), { once: true });
      let refused = 0;
      for (const d of can) {
        d.addEventListener("advertisementreceived", () => found(d), { once: true, signal: stop.signal });
        Promise.resolve().then(() => d.watchAdvertisements({ signal: stop.signal })).catch(e => { if (++refused === can.length) failed(e); });
      }
    });
  } catch { return null; } finally { stop.abort(); }
}

class Link {
  constructor(device, onPacket, onState, hopeful, retryDelays) {
    Object.assign(this, { device, onPacket, onState, hopeful, retryDelays, live: false, closed: false, session: 0 });
    this.onDrop = () => { if (this.live && !this.closed) { this.live = false; this.#reconnect(); } };
    device.addEventListener("gattserverdisconnected", this.onDrop);
  }

  get name() { return this.device.name ?? "PM5"; }

  async open() {
    const session = ++this.session;   // packets still arriving from an earlier attempt are ignored
    const server = await this.#connectGatt();
    const service = await server.getPrimaryService(uuid(SERVICE.rowing));
    let multiplexed = false;

    const subscribe = async (id, isMultiplexed = false) => {
      const c = await service.getCharacteristic(uuid(id));
      c.addEventListener("characteristicvaluechanged", e => {
        if (session !== this.session || multiplexed !== isMultiplexed) return;
        const v = e.target.value;
        this.onPacket(id, new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)), clock());
      });
      await c.startNotifications();
      return c;
    };

    // One request at a time: a phone refuses a second while the first is running.
    const direct = [];
    try {
      for (const id of NEEDED) direct.push(await subscribe(id));
      await subscribe(CHAR.forceCurve).catch(() => {});       // nice to have
    } catch {
      multiplexed = true;                                     // this phone allows too few channels: use the shared one
      for (const c of direct) await c.stopNotifications().catch(() => {});
      await subscribe(CHAR.multiplexed, true);
    }
    // Ten updates a second instead of two, so a pull shows on screen as it starts.
    try {
      const rate = await service.getCharacteristic(uuid(CHAR.rate));
      await rate.writeValueWithResponse(Uint8Array.of(RATE_100MS));
      this.fast = true;
    } catch { this.fast = false; }
    if (!this.device.gatt.connected) throw new Error("The rower disconnected while connecting.");
    this.live = true;
  }

  async #connectGatt() {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("The rower did not answer.")), CONNECT_TIMEOUT);
    });
    try {
      return await Promise.race([this.device.gatt.connect(), timeout]);
    } catch (e) {
      this.device.gatt.disconnect();   // also gives up a connection still being made
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  async #reconnect() {
    this.onState("reconnecting");
    for (let i = 0; i < this.retryDelays.length || this.hopeful(); i++) {
      await wait(this.retryDelays[Math.min(i, this.retryDelays.length - 1)]);
      if (this.closed) return;
      try {
        await this.open();
        if (this.closed) return this.close();
        this.onState("live");
        return;
      } catch { /* try again */ }
    }
    this.close();
    this.onState("lost");
  }

  close() {
    this.closed = true;
    this.live = false;
    this.session++;
    this.device.removeEventListener("gattserverdisconnected", this.onDrop);
    this.device.gatt.disconnect();
  }
}
