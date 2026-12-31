// Paper: pieces cut with scissors or torn by hand, and the grain of the sheet. For everything that lies on the picture, in the menus and while rowing.
import { mulberry } from "./maths.js";

/**
 * The outline of a piece, for clip-path: nearly straight, and never the same for two seeds. torn: how ragged the short ends are; wild: how
 * crooked the rest. Both are counted in --u, the measure of the screen the piece lies on.
 */
export function cutOut(seed, { torn = 0, wild = 2.2 } = {}) {
  const r = mulberry(seed), near = k => `calc(var(--u) * ${(r() * k).toFixed(2)})`, far = k => `calc(100% - var(--u) * ${(r() * k).toFixed(2)})`, ends = torn ? 7 : 2, p = [];
  for (const x of [0, 34, 68]) p.push(`${x}% ${near(wild)}`);
  for (let i = 0; i < ends; i++) p.push(`${far(torn || wild)} ${(i / ends * 100).toFixed(1)}%`);
  for (const x of [100, 61, 29]) p.push(`${x}% ${far(wild)}`);
  for (let i = 0; i < ends; i++) p.push(`${near(torn || wild)} ${(100 - i / ends * 100).toFixed(1)}%`);
  return `polygon(${p.join(",")})`;
}

/** A line of torn paper along one side: how far each of its points is from the edge. Two of them, close together: the face of the sheet, and the white fibres that show under it. */
function tear(seed, n = 19) { const r = mulberry(seed); let v = 9; return Array.from({ length: n + 1 }, (_, i) => { v = Math.min(16, Math.max(4, v + (r() - .5) * 15)); return [i % n ? (i + (r() - .5) * .9) / n * 100 : i / n * 100, v, Math.max(0, v - 1.5 - r() * 3.5)]; }); }
/** A page that lies on the picture. It is torn along its top, or sideways along its left: style.css knows which one is needed. */
export function page(seed = 77) {
  const e = document.createElement("i"), all = tear(seed); e.className = "page"; e.setAttribute("aria-hidden", "true");
  for (const [name, k] of [["face", 1], ["core", 2]]) {
    e.style.setProperty(`--${name}-top`, `polygon(${all.map(p => `${p[0].toFixed(1)}% calc(var(--u) * ${p[k].toFixed(1)})`).join(",")},100% 100%,0 100%)`);
    e.style.setProperty(`--${name}-left`, `polygon(${all.map(p => `calc(var(--u) * ${p[k].toFixed(1)}) ${p[0].toFixed(1)}%`).join(",")},100% 100%,100% 0)`);
  }
  return e;
}

/** A small tile of paper: warm fibres and specks, hardly to be seen. It fits its own edges, so it can be laid out without end. */
function grain(n = 160) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), r = mulberry(41), d = g.createImageData(c.width = n, c.height = n);
  for (let i = 0; i < d.data.length; i += 4) { const v = r(); d.data[i] = 96; d.data[i + 1] = 62; d.data[i + 2] = 28; d.data[i + 3] = v > .5 ? (v - .5) * 30 : 0; }
  g.putImageData(d, 0, 0);
  g.strokeStyle = "#6b45200d"; g.lineWidth = .7;
  for (let i = 0; i < 30; i++) {
    const x = r() * n, y = r() * n, a = r() * 6.28, l = 3 + r() * 9;
    for (const [i, j] of [[0, 0], [n, 0], [0, n], [n, n]]) { g.beginPath(); g.moveTo(x - i, y - j); g.quadraticCurveTo(x - i + Math.cos(a) * l, y - j + Math.sin(a) * l, x - i + Math.cos(a + .5) * l * 2, y - j + Math.sin(a + .5) * l * 2); g.stroke(); }
  }
  return c.toDataURL("image/png");
}
if (globalThis.document?.documentElement) document.documentElement.style.setProperty("--grain", `url(${grain()})`);
