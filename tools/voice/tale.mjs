// node tools/voice/tale.mjs: everything the storyteller has to say, as a list for tell.py. pieces: what is shown at once (voice.js); end: this is word for word the end of another passage, so that one's recording does for both
import { createHash } from "node:crypto"; import { CHAPTERS, plain, toldIn } from "../../src/game/tale/index.js"; import { pieces } from "../../src/game/voice.js";
const flat = p => plain(p).replace(/\s+/g, " ").trim(), out = [], seen = new Map();
CHAPTERS.forEach((_, world) => { for (const p of toldIn(world)) { const of = seen.get(p.id.replace(/-again$/, "")), text = flat(p), whole = of && (` ${flat(of)}`).endsWith(` ${text}`); if (!of) seen.set(p.id, p); out.push({ id: p.id, world, mood: (of ?? p).mood ?? "", text: p.text, more: p.more, pieces: pieces(p.text), says: createHash("sha1").update(p.text).digest("hex").slice(0, 10), ...(of ? { of: of.id, end: !!whole } : {}) }); } });
console.log(JSON.stringify(out, null, 1));
