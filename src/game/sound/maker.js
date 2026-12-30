// A worker that works out the instruments, so the picture never waits for them.
import { KIT, room } from "./make.js";
onmessage = ({ data: { rate, name, at, options } }) => { const channels = name === "room" ? room(rate, options) : KIT[name].make(rate, at); postMessage({ name, at, channels }, channels.map(c => c.buffer)); };
