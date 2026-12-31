// Settings. Sound offers what the sound itself says it can do, so this screen never promises more than there is.
import { count, far } from "../records.js";
import { anew } from "../journey.js";
import { h, pick, sign, toggle } from "./ui.js";

const rows = j => `${count(j.rows.length)} ${j.rows.length === 1 ? "row" : "rows"}`;
const line = (name, about, control) => h("div.rowline", h("div", h("b", { style: "font-size:18px" }, name), about ? h("p.small", about) : null), control);
function slider(value, changed, done, label) { const e = h("input", { type: "range", min: 0, max: 100, step: 5, value: Math.round(value * 100), "aria-label": label, style: `--at:${Math.round(value * 100)}%` }); e.oninput = () => { e.style.setProperty("--at", `${e.value}%`); changed(e.value / 100); }; e.onchange = done; return e; }

function music(game, screens) {
  const { sound: s } = game, again = () => screens.again(), modes = s.modes, now = modes?.find(m => m.id === s.mode), songs = s.songs, link = s.spotify;
  if (!modes) return h("section.set", h("h3", "Sound"), line("Sound", null, toggle(s.on, () => s.toggle(), "Sound")));
  if (songs) { const { note, count: n } = songs; songs.onchange = () => { if ((songs.note !== note || (!n && songs.count)) && screens.top?.name === "settings") { songs.onchange = () => {}; again(); } }; }        // a song that could not be kept is found out a moment later
  const file = h("input", { type: "file", accept: "audio/*", multiple: true, hidden: true, onchange() { if (this.files.length) { s.addSongs(this.files); again(); } } });
  return h("section.set", h("h3", "Sound"),
    h("div.plans", modes.map(m => h(`div${m === now ? ".on" : ""}`, h("button", { "aria-pressed": String(m === now), onclick: () => { s.mode = m.id; s.sample?.(); again(); } }, m.name, m === now ? sign("check") : null, h("small", m.about))))),
    s.mode === "own" ? h("div.set", link ? h("button", { onclick: () => { if (songs?.count) songs.on = false; location.href = link.href; } }, "Open Spotify") : null, link ? h("p.small", "Start your music there, come back here, and row. It plays on.") : null,
      s.addSongs ? h("button", { onclick: () => file.click() }, songs?.count ? "Add more songs" : "Songs from this phone") : null, file,
      songs?.count ? h("div.set", h("p", `${count(songs.count)} ${songs.count === 1 ? "song" : "songs"}${songs.size > 1e6 ? `, ${count(Math.round(songs.size / 1e6))} MB` : ""}, kept on this phone.`), songs.note ? h("p.gold", songs.note) : null,
        line("Play them while I row", songs.on ? "Off: they stay here, and Spotify can play" : "They stay here. Spotify can play", toggle(songs.on, on => { songs.on = on; again(); }, "Play them while I row")),
        songs.on && songs.count > 1 ? line("Shuffle", null, toggle(songs.shuffle, on => { songs.shuffle = on; }, "Shuffle")) : null,
        songs.list.length <= (music.all ? Infinity : 6) ? songs.list.map((name, i) => h("div.rowline", h("span", { style: "overflow-wrap:anywhere" }, name), h("button", { "aria-label": `Remove ${name}`, onclick: () => { songs.remove(i); again(); } }, "Remove"))) : h("button", { onclick: () => { music.all = true; again(); } }, "Show all songs"),
        songs.count > 1 ? h("button", { onclick: () => { songs.clear(); again(); } }, "Remove all songs") : null) : null) : null,
    s.mode !== "silent" && "volume" in s ? h("label", h("b", "Volume of the game"), slider(s.volume, v => { s.volume = v; }, () => s.sample?.(), "Volume")) : null,
    s.mode !== "silent" && "speech" in s ? line("Spoken voice", "The voice that comes down the rope", toggle(s.speech, on => { s.speech = on; }, "Spoken voice")) : null);
}
export default function settings(game, _, screens) {
  const { journey: j, rower } = game, set = j.settings, put = (k, v) => { set[k] = v; game.save(); game.apply(); };
  const load = h("input", { type: "file", accept: ".json,application/json", hidden: true, async onchange() { const f = this.files[0]; if (!f) return; try { screens.open("restore", game.keeper.restore(await f.text())); } catch (e) { say.textContent = e.message; } } }), say = h("p.gold", { role: "status" });
  return {
    title: "Settings",
    body: h("div.stack.wide", music(game, screens),
      h("section.set", h("h3", "While rowing"),
        line("Words of the voice", "What it says, written on the screen", toggle(set.words, v => put("words", v), "Words of the voice")),
        h("div.set", h("b", { style: "font-size:18px" }, "Size of the display"), pick([[1, "Normal"], [1.15, "Large"], [1.3, "Largest"]], set.size, v => put("size", v), "Size of the display")),
        line("Less motion", "A calmer camera, and screens that don't slide", toggle(set.still, v => put("still", v), "Less motion")),
        h("div.set", h("b", { style: "font-size:18px" }, "Sharpness"), pick([["auto", "Auto"], [1, "Low"], [3, "Middle"], [5, "High"]], set.sharp, v => put("sharp", v), "Sharpness"), h("p.small", "Auto keeps the picture smooth on this phone.")),
        line("Smoothest picture", "Up to 120 pictures a second. The phone gets warmer", toggle(set.full, v => put("full", v), "Smoothest picture"))),
      h("section.set", h("h3", "The rowing machine"), h("p", rower.pretend ? "Nobody rows: you only watch." : rower.ready ? `Connected: ${rower.name}` : "Not connected. You do that on the first page."),
        rower.ready ? h("button#disconnect", { onclick: () => { rower.disconnect(); screens.again(); } }, rower.pretend ? "Stop watching" : "Disconnect") : h("button", { onclick: () => { rower.simulate(); screens.back(); } }, "Watch without rowing")),
      h("section.set", h("h3", "Your journey"), h("p", `${rows(j)}, ${far(j.total)}. Kept on this phone only.`),
        h("button", { onclick: () => { game.saveBackup(); say.textContent = "Saved. Keep the file somewhere safe."; } }, "Save a backup"), h("button", { onclick: () => load.click() }, "Load a backup"), load, say,
        game.install ? h("button", { onclick: () => { game.install.prompt(); game.install = null; screens.again(); } }, "Put the game on the home screen") : null,
        h("button.quiet", { onclick: () => screens.open("over") }, "Start over"))),
  };
}
/** Loading a backup replaces what is there, so it is shown first. */
export const restore = (game, j, screens) => ({ title: "Load this one?", cls: "ask", body: h("div.stack", sign("book"), h("p", { style: "font-size:20px" }, `The file holds ${rows(j)} and ${far(j.total)}.`), h("p.soft", `On this phone now: ${rows(game.journey)} and ${far(game.journey.total)}. The file takes its place.`)), main: h("button.main", { onclick: () => game.replace(j) }, "Load it") });
/** Asked twice. arg: true the second time. */
export const over = (game, sure, screens) => ({
  title: sure ? "Really everything?" : "Start over", cls: "ask",
  body: h("div.stack", sure ? sign("book") : null, h("p", { style: "font-size:20px" }, sure ? `${rows(game.journey)}, ${far(game.journey.total)}, all crystals and medals. There is no way back without a backup.` : "There are two ways."),
    sure ? null : h("section.set.plate", { style: "padding:18px" }, h("b", "Only the way"), h("p.soft", "Back to your own jetty. Rows, crystals, medals and everything in the boathouse stay yours."), h("button", { onclick: () => { anew(game.journey); game.save(); game.replace(game.journey); } }, "Row the journey again")),
    sure ? null : h("section.set.plate", { style: "padding:18px" }, h("b", "Everything"), h("p.soft", "As if this phone had never seen the game."), h("button", { onclick: () => screens.open("over", true) }, "Erase everything"))),
  main: sure ? h("button", { onclick: () => { game.saveBackup(); game.sound.songs?.clear?.(); game.replace(null); } }, "Back up, then erase") : null,
});
