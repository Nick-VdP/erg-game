// The boathouse: crystals buy looks, never speed. The boat behind the menu wears whatever you are looking at.
import { KINDS, buy, state, wear, wearing } from "../looks.js";
import { facts } from "../medals.js";
import { count } from "../records.js";
import { cut, gem, lighter, mix, poly, svg } from "../draw.js";
import { crystals, h, pic } from "./ui.js";

// ---- a small picture of each thing, in its own colours (box 100 by 74)
const D = { hull: "#fff0d9", stripe: "#f0503a", deck: "#cf8443", deckD: "#9c5a31", shaft: "#e7a657", collar: "#f0503a", blade: "#f0503a", tip: "#fff8ef", shirt: "#f0503a", band: "#fff8ef", shorts: "#26406b", cap: "#fff8ef", brim: "#f0503a", bowCol: "#ffb545", bowMetal: "#5b4636", wake: "#d5efe9" };
const DRAW = {
  hull: w => { const c = { ...D, ...w }, b = c.bands || c.hull; return poly([[2, 27], [50, 33], [98, 22], [93, 33], [50, 43], [8, 36]], c.stripe) + poly([[2, 27], [30, 26], [50, 33]], lighter(c.deck, .16)) + poly([[30, 26], [74, 22], [50, 33]], c.deck) + poly([[74, 22], [98, 22], [50, 33]], lighter(c.deck, .1)) + poly([[34, 28], [68, 25], [60, 31], [44, 32]], c.deckD) + poly([[8, 36], [30, 39.5], [32, 53], [20, 48]], lighter(c.hull, .05)) + poly([[30, 39.5], [50, 43], [52, 57], [32, 53]], b) + poly([[50, 43], [72, 38], [72, 52], [52, 57]], lighter(c.hull, -.12)) + poly([[72, 38], [93, 33], [84, 45], [72, 52]], lighter(b, -.2)); },
  oars: w => { const c = { ...D, ...w }, one = (f, x) => poly([[x + 44 * f, 70], [x + 48 * f, 70], [x + 14 * f, 26], [x + 11 * f, 28]], f > 0 ? c.shaft : lighter(c.shaft, -.12)) + poly([[x + 37 * f, 62], [x + 42 * f, 62], [x + 37 * f, 55], [x + 33 * f, 56]], c.collar) + poly([[x + 15 * f, 30], [x + 10 * f, 34], [x - 1 * f, 22], [x + 6 * f, 16]], c.blade) + poly([[x + 15 * f, 30], [x + 6 * f, 16], [x + 13 * f, 12], [x + 20 * f, 22]], lighter(c.blade, .14)) + poly([[x - 1 * f, 22], [x + 6 * f, 16], [x + 1 * f, 3], [x - 8 * f, 9]], c.tip) + poly([[x + 6 * f, 16], [x + 13 * f, 12], [x + 9 * f, 2], [x + 1 * f, 3]], lighter(c.tip, -.1)); return one(1, 24) + one(-1, 76); },
  outfit: w => { const c = { ...D, ...w }; return poly([[36, 24], [50, 29], [50, 56], [35, 56], [35, 40], [27, 44], [21, 34]], lighter(c.shirt, .12)) + poly([[64, 24], [50, 29], [50, 56], [65, 56], [65, 40], [73, 44], [79, 34]], lighter(c.shirt, -.12)) + poly([[35, 42], [50, 43], [50, 49], [35, 48]], c.band) + poly([[65, 42], [50, 43], [50, 49], [65, 48]], lighter(c.band, -.12)) + poly([[35, 57], [50, 57], [48, 72], [33, 72]], lighter(c.shorts, .1)) + poly([[50, 57], [65, 57], [67, 72], [52, 72]], lighter(c.shorts, -.1)) + poly([[38, 15], [44, 4], [56, 4], [62, 15]], c.cap) + poly([[50, 4], [56, 4], [62, 15], [50, 15]], lighter(c.cap, -.12)) + poly([[36, 15], [62, 15], [76, 19], [60, 20]], c.brim); },
  bow: w => { const c = { ...D, ...w }; if (!w.bow) return poly([[24, 34], [76, 34], [76, 40], [24, 40]], "#2c6a77"); if (w.bow === "pennant") return poly([[26, 6], [30, 6], [30, 72], [26, 72]], c.bowMetal) + poly([[30, 10], [84, 24], [30, 24]], lighter(c.bowCol, .12)) + poly([[30, 24], [84, 24], [30, 40]], lighter(c.bowCol, -.12)); if (w.bow === "swallow") return poly([[26, 6], [30, 6], [30, 72], [26, 72]], c.bowMetal) + poly([[30, 10], [82, 14], [64, 25], [30, 25]], lighter(c.bowCol, .14)) + poly([[30, 25], [64, 25], [82, 36], [30, 41]], lighter(c.bowCol, -.1)); const paper = w.bow === "paper"; return `<circle cx="50" cy="42" r="34" fill="${c.bowCol}" opacity=".16"/>` + (paper ? cut([[36, 16], [64, 16], [78, 32], [78, 50], [64, 66], [36, 66], [22, 50], [22, 32]], c.bowCol, { at: [44, 36], strength: .3 }) + poly([[37, 10], [63, 10], [63, 17], [37, 17]], c.bowMetal) + poly([[37, 65], [63, 65], [63, 71], [37, 71]], c.bowMetal) : cut([[34, 24], [66, 24], [70, 44], [64, 62], [36, 62], [30, 44]], c.bowCol, { at: [46, 40], strength: .34 }) + poly([[28, 25], [72, 25], [56, 9], [44, 9]], c.bowMetal) + poly([[32, 61], [68, 61], [68, 69], [32, 69]], c.bowMetal)); },
  wake: w => { const c = w.wake ?? D.wake; return [0, 1, 2].map(i => { const y = 14 + i * 20, k = 14 + i * 12, t = 1 - i * .24; return poly([[50, y], [50 - k, y + 16], [50 - k + 6, y + 19], [50, y + 7]], mix("#17495a", lighter(c, .18), t)) + poly([[50, y], [50 + k, y + 16], [50 + k - 6, y + 19], [50, y + 7]], mix("#17495a", c, t)); }).join(""); },
};
const ware = (kind, item) => pic(svg(DRAW[kind](item.wear), { cls: "ware", box: "0 0 100 74" }));

const ROWER = ["skin", "hair", "style"], TABS = [["hull", "Hull"], ["oars", "Oars"], ["outfit", "Outfit"], ["bow", "Bow"], ["wake", "Wake"], ["rower", "Rower"]];
// where the camera stands for each: close to what is being changed
const VIEWS = { hull: {}, oars: { dist: 9.4 }, outfit: { dist: 6.2, high: 2.6, pitch: -.40 }, bow: { dist: 11.4, high: 3.3, yaw: 3.02, pitch: -.40 }, wake: { dist: 12, high: 5.2, yaw: .30, pitch: -.52, wake: 1 }, rower: { dist: 5.2, high: 2.7, pitch: -.46 } };

/** arg: { tab, item } */
export default function boathouse(game, arg, screens) {
  const { journey: j, stage } = game, f = facts(j), tab = arg?.tab ?? "hull", kind = KINDS.find(k => k.id === tab), at = kind ? kind.items.find(x => x.id === arg?.item) ?? wearing(j, tab) : null;
  const go = (t, item) => { screens.top.arg = { tab: t, item }; screens.again(screens.top.arg); };
  for (const k of KINDS) for (const x of k.items) if ((x.need && state(j, k.id, x, f) === "own") || (x.price && x.price <= j.crystals)) j.seen[`${k.id}:${x.id}`] = 1;
  const hidden = x => x.hides && state(j, tab, x, f) !== "own", has = at && state(j, tab, at, f), on = at && wearing(j, tab) === at;
  const put = (k, x) => { j.look[k] = x.id; game.save(); };
  const shelf = kind
    ? [h("div.goods", { role: "group", "aria-label": kind.name }, kind.items.map(x => { const s = state(j, tab, x, f), secret = hidden(x); return h(`button${s === "earn" ? ".not" : ""}`, { "aria-pressed": String(x === at), "aria-label": secret ? "Not found yet" : x.name, onclick: () => { if (s === "own") put(tab, x); go(tab, x.id); } }, secret ? h("b", { style: "font-size:34px;color:#4d8492" }, "?") : ware(tab, x), s === "own" ? (wearing(j, tab) === x ? h("span.gold", "On") : h("span.soft", "Yours")) : s === "buy" ? crystals(x.price) : h("span.soft", "To earn")); })),
      h("div.about", h("b", hidden(at) ? "?" : at.name), h("span", has === "earn" ? at.need : has === "buy" ? at.about + (j.crystals < at.price ? ` ${count(at.price - j.crystals)} crystals to go.` : "") : at.about))]
    : ROWER.map(id => { const k = KINDS.find(q => q.id === id); return h(`div.goods${id === "style" ? "" : ".tones"}`, { role: "group", "aria-label": k.name }, k.items.map(x => h("button", { "aria-pressed": String(wearing(j, id) === x), "aria-label": `${k.name}: ${x.name}`, style: id === "style" ? "min-height:52px" : null, onclick: () => { put(id, x); go("rower"); } }, x.colour ? h("span.tone", { style: `background:linear-gradient(112deg, ${lighter(x.colour, .10)} 50%, ${lighter(x.colour, -.12)} 50%)` }) : x.name))); });
  const view = VIEWS[tab];
  return {
    title: "Boathouse", cls: "clear", extra: h("span.plate", { style: "padding:8px 16px;font-size:20px" }, crystals(j.crystals)), arg,
    shelf: h("div.shelf", h("div.kinds", { role: "tablist" }, TABS.map(([id, name]) => h("button", { role: "tab", "aria-selected": String(id === tab), onclick: () => go(id) }, name))), shelf),
    main: has === "buy" ? h("button.main", { disabled: j.crystals < at.price, onclick: () => { if (buy(j, tab, at)) { game.sound.start(); game.sound.power(); stage.burst(stage.pos, [1, .8, .4], 60, 4); game.check(); game.save(); go(tab, at.id); } } }, j.crystals < at.price ? "Not yet" : ["Take it for ", crystals(at.price)]) : h("button.main", { onclick: () => screens.back() }, "Done"),
    shown() { stage.dress(wear(j, kind && !hidden(at) ? { [tab]: at.id } : {})); stage.menuView = view; stage.wakeShown = view.wake ? 1 : 0; document.querySelector(".sheet.clear .goods [aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "center" }); document.querySelector(".sheet.clear .kinds [aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "center" }); },
    leave() { stage.menuView = null; stage.wakeShown = 0; stage.dress(wear(j)); game.save(); },
  };
}
