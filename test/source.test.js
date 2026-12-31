// Long lines hide mistakes: a comment put into the middle of one switches off the code behind it, and nothing complains.
import test from "node:test"; import assert from "node:assert/strict"; import { readdirSync, readFileSync } from "node:fs"; import { join } from "node:path";
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".js") ? [join(dir, e.name)] : []));
test("no comment swallows the code behind it", () => {
  const found = [];
  for (const f of files(new URL("../src", import.meta.url).pathname)) readFileSync(f, "utf8").split("\n").forEach((l, i) => {
    const at = l.search(/;\s+\/\/ /); if (at < 0 || l.slice(0, at).split("`").length % 2 === 0) return;
    if (/[)\w\]]\s*;\s*$/.test(l) && /(\w\(|=|=>|\+=)/.test(l.slice(at + 1))) found.push(`${f}:${i + 1}: ${l.slice(at, at + 160)}`);
  });
  assert.deepEqual(found, []);
});
/** Only what is run of a text: without comments, and without the words in strings and shaders, but with the code inside them. */
function code(t) {
  let out = ""; const nest = [];       // for every template that is open: how many brackets are open in the code inside it, or -1 in its words
  for (let i = 0; i < t.length; i++) {
    const c = t[i], two = c + t[i + 1];
    if (nest.at(-1) === -1) { if (c === "\\") i++; else if (c === "`") nest.pop(); else if (two === "${") { nest[nest.length - 1] = 0; i++; out += " "; } continue; }
    if (two === "//" && t[i - 1] !== "\\") { i = t.indexOf("\n", i); if (i < 0) break; out += "\n"; continue; } if (two === "/*") { i = t.indexOf("*/", i) + 1; continue; }
    if (c === "\"" || c === "'") { let k = i + 1; while (k < t.length && t[k] !== c && t[k] !== "\n") k += t[k] === "\\" ? 2 : 1; i = k; out += "\"\""; continue; }
    if (c === "`") { nest.push(-1); out += "\"\""; continue; }
    if (nest.length) { if (c === "{") nest[nest.length - 1]++; if (c === "}" && nest[nest.length - 1]-- === 0) { nest[nest.length - 1] = -1; continue; } }
    out += c;
  }
  return out;
}
test("whatever a file borrows from another one it has asked for: a name that is missing shows only where it is needed, kilometres further on", () => {
  // every name that any file imports is known; a file that calls one must import it as well, or make its own
  const all = files(new URL("../src", import.meta.url).pathname).map(f => [f, readFileSync(f, "utf8")]), known = new Set(), missing = [];
  const asked = t => [...t.matchAll(/^import\s[^"]*?\{([^}]*)\}[^"]*?from\s*"/gm)].flatMap(m => m[1].split(",").map(x => x.trim().split(/\s+as\s+/).at(-1)).filter(Boolean));
  for (const [, t] of all) for (const n of asked(t)) if (n.length > 1) known.add(n);
  for (const [f, t] of all) {
    const own = new Set(asked(t)), run = code(t.replace(/^import\s[^"]*"[^"]*";?/gm, ""));
    for (const n of known) if (!own.has(n) && new RegExp(`(?<![\\w$.#])${n}\\(`).test(run) && !new RegExp(`(?:const|let|function|class|get|async)\\s+${n}\\b|[,{(\\[]\\s*${n}\\s*(?:[,=)}\\]]|\\([^()]*\\)\\s*\\{)|^\\s*(?:async |static )?${n}\\([^\\n]*\\)\\s*\\{`, "m").test(run)) missing.push(`${f}: ${n}`);
  }
  assert.ok(known.size > 100); assert.deepEqual(missing, []);
});
