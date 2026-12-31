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
