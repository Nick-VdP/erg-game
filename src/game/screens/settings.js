// Settings. Sound offers what the sound itself says it can do, so this screen never promises more than there is.
import { count, far } from "../records.js";
import { TELLING, anew } from "../journey.js";
import { h, pick, toggle } from "./ui.js";

const rows = j => `${count(j.rows.length)} ${j.rows.length === 1 ? "row" : "rows"}`;
const line = (name, about, control) => h("div.line", h("div", h("b", name), about ? h("p.fine", about) : null), control);
const block = (name, ...kids) => h("div.stack", h("h4", name), kids);
function slider(value, changed, done, label) { const e = h("input", { type: "range", min: 0, max: 100, step: 5, value: Math.round(value * 100), "aria-label": label, style: `--at:${Math.round(value * 100)}%` }); e.oninput = () => { e.style.setProperty("--at", `${e.value}%`); changed(e.value / 100); }; e.onchange = done; return e; }

function music(game, screens) {
  const { sound: s } = game, again = () => screens.again(), modes = s.modes, now = modes?.find(m => m.id === s.mode), songs = s.songs, link = s.spotify;
  if (!modes) return h("section.stack", h("h3", "Sound"), line("Sound", null, toggle(s.on, () => s.toggle(), "Sound")));
  if (songs) { const { note, count: n } = songs; songs.onchange = () => { if ((songs.note !== note || (!n && songs.count)) && screens.top?.name === "settings") { songs.onchange = () => {}; again(); } }; }        // a song that could not be kept is found out a moment later
  const file = h("input", { type: "file", accept: "audio/*", multiple: true, hidden: true, onchange() { if (this.files.length) { s.addSongs(this.files); again(); } } });
  return h("section.stack", h("h3", "Sound"),
    h("div.plans.modes", { role: "group", "aria-label": "Sound" }, modes.map(m => h("button.paper", { "aria-pressed": String(m === now), onclick: () => { s.mode = m.id; s.sample?.(); again(); } }, m.name))), h("p", now.about),
    s.mode === "own" ? h("div.stack.paper.slip", link ? h("a.button.paper", { href: link.href, onclick: () => { if (songs?.count) songs.on = false; } }, "Open Spotify") : null, link ? h("p.fine", "Start your music there, come back here, and row. It plays on.") : null,
      s.addSongs ? h("button.paper", { onclick: () => file.click() }, songs?.count ? "Add more songs" : "Songs from this phone") : null, file,
      songs?.count ? h("div.stack", h("p", `${count(songs.count)} ${songs.count === 1 ? "song" : "songs"}${songs.size > 1e6 ? `, ${count(Math.round(songs.size / 1e6))} MB` : ""}, kept on this phone.`), songs.note ? h("p.good", songs.note) : null,
        line("Play them while I row", songs.on ? "Off: they stay here, and Spotify can play" : "They stay here. Spotify can play", toggle(songs.on, on => { songs.on = on; again(); }, "Play them while I row")),
        songs.on && songs.count > 1 ? line("Shuffle", null, toggle(songs.shuffle, on => { songs.shuffle = on; }, "Shuffle")) : null,
        songs.list.length <= (music.all ? Infinity : 6) ? h("div.lines", songs.list.map((name, i) => h("div.line", h("span", name), h("button.quiet", { "aria-label": `Remove ${name}`, onclick: () => { songs.remove(i); again(); } }, "Remove")))) : h("button.quiet", { onclick: () => { music.all = true; again(); } }, "Show all songs"),
        songs.count > 1 ? h("button.quiet", { onclick: () => { songs.clear(); again(); } }, "Remove all songs") : null) : null) : null,
    s.mode !== "silent" && "volume" in s ? h("label.stack", { style: "gap:0" }, h("h4", "Volume of the game"), slider(s.volume, v => { s.volume = v; }, () => s.sample?.(), "Volume of the game")) : null,
    s.mode !== "silent" && "speech" in s ? line("The storyteller", "Hear the story while you row", toggle(s.speech, on => { s.speech = on; }, "The storyteller")) : null);
}
export default function settings(game, _, screens) {
  const { journey: j, rower } = game, set = j.settings, put = (k, v) => { set[k] = v; game.save(); game.apply(); };
  const load = h("input", { type: "file", accept: ".json,application/json", hidden: true, async onchange() { const f = this.files[0]; if (!f) return; try { screens.open("restore", game.keeper.restore(await f.text())); } catch (e) { say.textContent = e.message; } } }), say = h("p.good", { role: "status" });
  return {
    title: "Settings",
    body: h("div.halves",
      h("div.stack.wide", music(game, screens),
        h("section.stack", h("h3", "The rowing machine"), h("p", rower.pretend ? "Nobody rows: you only watch." : rower.ready ? `Connected: ${rower.name}` : "Not connected. You do that on the first page."),
          rower.ready ? h("button.paper#disconnect", { onclick: () => { rower.disconnect(); screens.again(); } }, rower.pretend ? "Stop watching" : "Disconnect") : h("button.paper", { onclick: () => { rower.simulate(); screens.back(); } }, "Watch without rowing"))),
      h("div.stack.wide",
        h("section.stack", h("h3", "While rowing"),
          h("div.lines", line("The story in writing", "See each sentence while it is told", toggle(set.words, v => put("words", v), "The story in writing")),
            block("Size of the display", pick([[1, "Normal"], [1.15, "Large"], [1.3, "Largest"]], set.size, v => put("size", v), "Size of the display")),
            line("Less motion", "A calmer camera, and screens that don't slide", toggle(set.still, v => put("still", v), "Less motion")),
            block("Sharpness", pick([["auto", "Auto"], [1, "Low"], [3, "Middle"], [5, "High"]], set.sharp, v => put("sharp", v), "Sharpness"), h("p.fine", "Auto keeps the picture smooth on this phone.")),
            line("Smoothest picture", "Up to 120 pictures a second. The phone gets warmer", toggle(set.full, v => put("full", v), "Smoothest picture")))),
        h("section.stack", h("h3", "Your journey"), h("p", `${rows(j)}, ${far(j.total)}. Kept on this phone only.`),
          h("button.paper", { onclick: () => { game.saveBackup(); say.textContent = "Saved. Keep the file somewhere safe."; } }, "Save a backup"), h("button.paper", { onclick: () => load.click() }, "Load a backup"), load, say,
          game.install ? h("button.paper", { onclick: () => { game.install.prompt(); game.install = null; screens.again(); } }, "Put the game on the home screen") : null,
          h("button.quiet", { style: "justify-self:start", onclick: () => screens.open("over") }, "Start over")))),
  };
}
/** Loading a backup replaces what is there, so it is shown first. */
export const restore = (game, j) => ({ title: "Load this one?", cls: "ask", body: h("div.stack", h("p.told", `The file holds ${rows(j)} and ${far(j.total)}.`), h("p", `On this phone now: ${rows(game.journey)} and ${far(game.journey.total)}. The file takes its place.`)), main: h("button.paper.main", { onclick: () => game.replace(j) }, "Load it") });
/** The story is told in a new way, and this journey began before that. Asked until it is answered. */
export const retold = (game, arg, screens) => { const j = game.journey, answer = begin => { j.telling = TELLING; if (begin) anew(j, true); game.save(); if (begin) game.replace(j); else screens.back(); };
  return { title: "A new storyteller", cls: "ask", noBack: true, body: h("div.stack", h("p.told", "Somebody new tells you the story now, and he begins at your own jetty."), h("p", "Rows, crystals, medals and everything in the boathouse stay yours, wherever you go on."), h("button.paper", { onclick: () => answer(false) }, "Go on where I am")), main: h("button.paper.main", { onclick: () => answer(true) }, "From the beginning") }; };
/** Asked twice. arg: true the second time. */
export const over = (game, sure, screens) => ({
  title: sure ? "Really everything?" : "Start over", cls: "ask",
  body: sure ? h("p.told", `${rows(game.journey)}, ${far(game.journey.total)}, all crystals and medals. There is no way back without a backup.`) : h("div.stack.wide",
    h("section.stack", h("h3", "Only the way"), h("p", "Back to your own jetty. Rows, crystals, medals and everything in the boathouse stay yours."), h("button.paper", { onclick: () => { anew(game.journey); game.save(); game.replace(game.journey); } }, "Row the journey again")),
    h("section.stack", h("h3", "Everything"), h("p", "As if this phone had never seen the game."), h("button.paper", { onclick: () => screens.open("over", true) }, "Erase everything"))),
  main: sure ? h("button.paper.main", { onclick: () => { game.saveBackup(); game.sound.songs?.clear?.(); game.replace(null); } }, "Back up, then erase") : null,
});
