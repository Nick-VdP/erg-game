// Finds a place in the picture for every name that stands in the sky, and writes src/game/sky-places.js. Needed again when a world
// changes near one of its landmarks, or when a name gets longer.
//   python3 -m http.server 8080 &  node tools/sky.cjs [worlds, with commas] [http://localhost:8080/]      needs playwright; about half a minute for a name
// Every name is put up at the place where it is said, first in the middle of the picture, then further to the sides and nearer, until at least
// 96 of 100 points of it can be seen past trees, rocks, roofs, the moon and the tags in the corners, then and four seconds later; if there is no such
// place, earlier or later on the way. What lies behind it decides the paper.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), HERE = path.join(__dirname, "..");
const ALL = "river,stair,wood,city,deep,white,storm,empty", [ids = ALL, root = "http://localhost:8080/"] = process.argv.slice(2);
const FAR = [[.5, .165, 52], [.58, .165, 52], [.42, .165, 52], [.5, .165, 36], [.62, .165, 36], [.38, .165, 36], [.5, .165, 26], [.62, .165, 26], [.38, .165, 26], [.5, .13, 20]], NEAR = [[.5, .24, 16], [.5, .19, 16], [.62, .24, 16], [.38, .24, 16], [.5, .28, 14.5], [.64, .19, 15], [.36, .19, 15]];
const AIR = [[.70, .19, 52, .36], [.70, .19, 26, .36], [.70, .24, 16, .36], [.705, .25, 15, .32], [.295, .25, 15, .32], [.30, .24, 16, .36], [.32, .24, 30, .34]], SAID = [72, 98, 48];      // where she pulls the boat through the air, the middle is hers. SAID: metres before the landmark

/** In the page: puts a name up at each of these places and measures it. Stops at the first one that can be seen. */
function measure([tries, name, over]) {
  const stage = window.game.stage, { sky, R } = stage, gl = R.gl.domElement, c = document.createElement("canvas"), W = c.width = gl.width, H = c.height = gl.height, g = c.getContext("2d", { willReadFrequently: true }), out = [];
  const grab = () => { stage.drawn(); g.drawImage(gl, 0, 0); return g.getImageData(0, 0, W, H).data; }, light = v => (v / 255) ** 2.2, pink = (d, i) => d[i] > 170 && d[i + 2] > 170 && d[i + 1] < 150 && d[i] - d[i + 1] > 90;
  R.world.traverse(o => { o.userData.noShadow = o.userData.noMirror = true; });         // neither is needed here, and it is three times as fast without them
  sky.drop(); const bare = grab().slice();
  for (const [x, y, far, wide = x === .5 ? .5 : .4] of tries) {
    sky.drop(); sky.write(name, { over, stand: { x, y, far, wide, tone: "pale" } }); sky.tick(.01); sky.tick(9); const { mesh } = sky.now, { col, mat } = mesh.geometry.attributes; mesh.userData.noMirror = true;
    for (let i = 0; i < col.array.length; i += 4) { col.array[i] = col.array[i + 2] = 255; col.array[i + 1] = 0; mat.array[i] = 120; mat.array[i + 2] = 255; } col.needsUpdate = mat.needsUpdate = true;
    const mine = grab().slice(), others = R.world.children.filter(o => o !== mesh && o.visible); for (const o of others) o.visible = false; const water = R.water.visible, whole = (R.water.visible = false, grab()); for (const o of others) o.visible = true; R.water.visible = water;
    let all = 0, seen = 0, pale = 0, red = 0, dark = 0; for (let i = 0; i < W * H * 4; i += 4) if (pink(whole, i)) { const x = i / 4 % W / W, y = (i / 4 / W | 0) / H, tag = (x < .145 && y < .19) || (x > .885 && y < .28); all++; if (pink(mine, i) && !tag) seen++; const l = .21 * light(bare[i]) + .72 * light(bare[i + 1]) + .07 * light(bare[i + 2]); dark += l; pale += Math.min(6, .87 / (l + .05)); red += Math.min(6, (l + .05) / .18); }
    out.push({ at: [x, y, far, wide], share: seen / (all || 1), pale: pale / (all || 1), red: red / (all || 1), dark: dark / (all || 1) }); if (out.at(-1).share > .96) break;
  }
  sky.drop(); return out;
}
(async () => {
  const { BY_EYE } = await import(path.join(HERE, "src/game/sky-places.js"));
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  for (const id of ids.split(",")) {
    const page = await (await browser.newContext({ viewport: { width: 640, height: 288 }, serviceWorkers: "block" })).newPage(), found = {}, run = async ms => { for (let i = 0; i < ms; i += 100) await page.clock.runFor(100); }, wait = () => new Promise(r => setTimeout(r, 60));
    await page.clock.install(); await page.addInitScript(() => { Element.prototype.requestFullscreen = async () => { throw new Error("no"); }; }); await page.goto(`${root}?q=0&at=${id}:4`); while (!await page.evaluate(() => !!window.game?.ready)) { await page.clock.runFor(50); await wait(); }
    await page.evaluate(() => { const { stage, all } = window.game; stage.drawn = stage.render.bind(stage); stage.render = () => {}; document.querySelector("#simulate").click(); document.querySelector("#go").click(); all.voice.tell = () => {}; all.voice.hush(); all.words.call = () => true; });
    for (let i = 0; i <= 15; i++) {
      const name = await page.evaluate(i => (i ? window.game.stage.w.markName(i) : window.game.stage.w.name), i), over = i ? "" : "Chapter Three", chosen = BY_EYE[id]?.[i], tries = chosen ? [chosen.slice(0, 4)] : /storm|empty/.test(id) ? AIR : [...FAR, ...NEAR]; let best = null; if (!name) continue;
      for (const from of !i ? [0] : chosen ? [chosen[4] ?? SAID[0]] : SAID) {
        await page.evaluate(async ([i, from]) => { const { stage, all: { row }, erg } = window.game, { said } = await import("./src/game/sky-places.js"), m = i ? i * 1000 - said(stage.w, i, from) - 2 : 4; stage.enter(stage.index, m); row.base = m - erg.state.metres + row.offset; row.story.m = m; }, [i, from]);
        const settle = async ms => { await run(ms); for (let k = 0; k < 90 && await page.evaluate(() => window.game.stage.loaded) < 1; k++) { await run(100); await wait(); } }; await settle(2800); const first = await page.evaluate(measure, [tries, name, over]); await settle(4200);
        for (const a of first.sort((a, b) => b.share - a.share)) { if (best && a.share <= best.share + .01) break; const [b] = await page.evaluate(measure, [[a.at], name, over]), m = { name, at: a.at, ...(i && from !== SAID[0] ? { from } : {}) }; for (const k of ["share", "pale", "red", "dark"]) m[k] = +Math.min(a[k], b[k]).toFixed(3); if (!best || m.share > best.share + .01) best = m; if (m.share > .96) break; }
        if (best.share > .93) break;
      }
      found[i] = best; console.log(id, i, JSON.stringify(best));
    }
    await page.context().close(); write(id, found, BY_EYE[id] ?? {});
  }
  await browser.close();
})();
/** Only the two lines of this world change. */
function write(id, found, chosen) {
  const tone = q => (!q ? "p" : q.red > q.pale * 1.1 ? "r" : q.dark < .035 ? "l" : "p"), papers = Array.from({ length: 16 }, (_, i) => tone(found[i])).join("");
  const aside = Object.entries(found).filter(([i, q]) => !chosen[i] && (q.at[0] !== .5 || q.at[2] !== 52 || q.from)).map(([i, q]) => `${i}: [${[...q.at, ...(q.from ? [q.from] : [])].map(v => +v.toFixed(3)).join(", ")}]`).join(", ");
  const file = path.join(HERE, "src/game/sky-places.js"), text = fs.readFileSync(file, "utf8"), [head, tail] = [text.slice(0, text.indexOf("const ASIDE")), text.slice(text.indexOf("const ASIDE"))];
  fs.writeFileSync(file, head.replace(new RegExp(`${id}: "[plr]*"`), `${id}: "${papers}"`) + tail.replace(new RegExp(`^  ${id}: \\{.*\\},$`, "m"), `  ${id}: { ${aside} },`));
}
