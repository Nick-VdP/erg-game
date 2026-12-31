// Words that stand in the world like something folded out of paper: over the river, in front of the sky, mirrored in the water.
// The name of a chapter where it begins, the name of a landmark while it can be seen, and nothing else but a few great moments.
// Every letter is a ribbon folded along its middle, like the numerals this game began with. They use the light and the shader of
// everything else that is solid, so nothing has to be made ready for them, and while none stands there they cost nothing.
import { Vector3 } from "../../lib/three.module.min.js";
import { clamp, hex, mulberry } from "./maths.js";
import { MARK_EVERY } from "./course.js";
import { standing } from "./sky-places.js";

// Each letter: how wide, and its strokes, on a field 10 high. A stroke that ends where it began is closed.
const O = [[1.9, 0], [0, 2], [0, 8], [1.9, 10], [4.9, 10], [6.8, 8], [6.8, 2], [4.9, 0], [1.9, 0]], BOWL = [[0, 0], [0, 10], [4.2, 10], [6, 8.4], [6, 6], [4.2, 4.4], [0, 4.4]];
export const LETTERS = {
  A: [6.8, [[0, 0], [2.7, 10], [4.1, 10], [6.8, 0]], [[1.1, 3], [5.7, 3]]], B: [6, [[0, 0], [0, 10], [4, 10], [5.6, 8.7], [5.6, 6.6], [4.2, 5.2]], [[0, 5.2], [4.2, 5.2], [6, 3.7], [6, 1.6], [4.3, 0], [0, 0]]],
  C: [6, [[6, 7.9], [4.3, 10], [1.8, 10], [0, 8], [0, 2], [1.8, 0], [4.3, 0], [6, 2.1]]], D: [6.3, [[0, 0], [0, 10], [3.8, 10], [6.3, 7.5], [6.3, 2.5], [3.8, 0], [0, 0]]], E: [5.3, [[5.3, 10], [0, 10], [0, 0], [5.3, 0]], [[0, 5.1], [4.4, 5.1]]], F: [5.2, [[5.2, 10], [0, 10], [0, 0]], [[0, 4.9], [4.3, 4.9]]],
  G: [6.2, [[6, 7.9], [4.3, 10], [1.8, 10], [0, 8], [0, 2], [1.8, 0], [4.4, 0], [6.2, 1.9], [6.2, 4.7], [3.6, 4.7]]], H: [6.2, [[0, 0], [0, 10]], [[6.2, 0], [6.2, 10]], [[0, 5], [6.2, 5]]], I: [0, [[0, 0], [0, 10]]], J: [4.4, [[4.4, 10], [4.4, 1.9], [2.9, 0], [1.4, 0], [0, 1.6]]],
  K: [6, [[0, 0], [0, 10]], [[5.8, 10], [.4, 4.4]], [[2.1, 6.1], [6, 0]]], L: [5, [[0, 10], [0, 0], [5, 0]]], M: [8.2, [[0, 0], [0, 10], [4.1, 3.4], [8.2, 10], [8.2, 0]]], N: [6.4, [[0, 0], [0, 10], [6.4, 0], [6.4, 10]]], O: [6.8, O],
  P: [6, BOWL], Q: [6.8, O, [[4.2, 3], [7, -.9]]], R: [6.2, BOWL, [[2.7, 4.4], [6.2, 0]]], S: [5.9, [[5.8, 8.2], [4.2, 10], [1.7, 10], [.1, 8.4], [.1, 6.7], [1.6, 5.3], [4.3, 4.7], [5.8, 3.3], [5.8, 1.6], [4.2, 0], [1.6, 0], [0, 1.8]]],
  T: [6.2, [[0, 10], [6.2, 10]], [[3.1, 10], [3.1, 0]]], U: [6.3, [[0, 10], [0, 2], [1.9, 0], [4.4, 0], [6.3, 2], [6.3, 10]]], V: [6.8, [[0, 10], [2.8, 0], [4, 0], [6.8, 10]]], W: [9.2, [[0, 10], [2, 0], [4.6, 7.6], [7.2, 0], [9.2, 10]]],
  X: [6.4, [[0, 0], [6.4, 10]], [[0, 10], [6.4, 0]]], Y: [6.4, [[0, 10], [3.2, 4.8], [6.4, 10]], [[3.2, 4.8], [3.2, 0]]], Z: [6, [[.2, 10], [5.9, 10], [0, 0], [6, 0]]], "'": [0, [[0, 10.6], [-.4, 7.9]]], "’": [0, [[0, 10.6], [-.4, 7.9]]], ",": [0, [[.2, .3], [-.5, -1.9]]], ".": [0, [[0, 0], [0, .2]]], "?": [5.6, [[0, 8.2], [1.6, 10], [4, 10], [5.6, 8.3], [5.6, 6.6], [2.9, 4.4], [2.9, 2.9]], [[2.9, 0], [2.9, .2]]], "-": [3, [[0, 4.8], [3, 4.8]]],
};
const THICK = 2.3, GAP = 1.75, BLANK = 3.2, RIDGE = 1.05, DEEP = 1.1, EDGE = .62;      // EDGE: how far the paper underneath can be seen all round
/** How wide a line of text is, when its letters are 10 high. */
export const lineWidth = text => [...text].reduce((a, c) => a + (c === " " ? BLANK + GAP : LETTERS[c][0] + THICK + GAP), -GAP);
/** The text in at most two lines of about the same length. */
export function lines(text, most = 13) { const w = text.split(" "); if (text.length <= most || w.length < 2) return [text]; let best = null; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(" "), b = w.slice(i).join(" "), m = Math.max(a.length, b.length) + (a.length > b.length ? .5 : 0); if (!best || m < best.m) best = { m, all: [a, b] }; } return best.all; }

/** Builds one line, its middle at x = 0 and its foot at y0. high: of a letter. each(i): called before letter i is built. */
function build(B, text, y0, high, { colour, glow, under, dim }, each, edge = EDGE) {
  const k = high / 10, r = mulberry(text.length * 7 + 5); let cx = -lineWidth(text) * k / 2 + THICK * k / 2;
  for (const ch of text) {
    if (ch === " ") { cx += (BLANK + GAP) * k; continue; } each(cx); const [w, ...strokes] = LETTERS[ch];
    strokes.forEach((line, layer) => {
      const closed = line.length > 2 && line[0][0] === line.at(-1)[0] && line[0][1] === line.at(-1)[1], pts = closed ? line.slice(0, -1) : line, n = pts.length, at = i => pts[(i + n) % n], way = i => { const a = at(i), b = at(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, z = layer * -.12 * k;
      const P = (x, y, h) => [cx + x * k, y0 + (y + THICK / 2) * k, z + h * k], J = pts.map((p, i) => { const a = i || closed ? way(i - 1) : way(0), b = i < n - 1 || closed ? way(i) : way(n - 2), nx = -(a[1] + b[1]), ny = a[0] + b[0], l = Math.hypot(nx, ny) || 1, q = THICK / 2 / Math.max(.5, (nx * -b[1] + ny * b[0]) / l), end = !closed && (i === 0 ? 1 : i === n - 1 ? -1 : 0);
        // where a stroke ends, the fold ends a little before it, and the ribbon a little behind
        const e = end ? THICK / 2 : 0, x = p[0] - (end ? b[0] * end * e : 0), y = p[1] - (end ? b[1] * end * e : 0), more = q * (1 + edge / THICK * 2), ex = end ? b[0] * end * edge : 0, ey = end ? b[1] * end * edge : 0;
        return { l: [x + nx / l * q, y + ny / l * q], r: [x - nx / l * q, y - ny / l * q], c: end ? [x + b[0] * end * THICK * .55, y + b[1] * end * THICK * .55] : p, l2: [x - ex + nx / l * more, y - ey + ny / l * more], r2: [x - ex - nx / l * more, y - ey - ny / l * more] }; });
      const tone = v => colour.map(c => clamp(c * (v + (r() - .5) * .10))), m = glow, side = (p, q) => B.quad(P(...p, 0), P(...q, 0), P(...q, -DEEP), P(...p, -DEEP), tone(.52), m);
      for (let i = 0; i < (closed ? n : n - 1); i++) { const a = J[i], b = J[(i + 1) % n]; B.quad(P(...a.l2, -DEEP), P(...b.l2, -DEEP), P(...b.r2, -DEEP), P(...a.r2, -DEEP), under, dim); B.quad(P(...a.l, 0), P(...b.l, 0), P(...b.c, RIDGE), P(...a.c, RIDGE), tone(1), m); B.quad(P(...a.c, RIDGE), P(...b.c, RIDGE), P(...b.r, 0), P(...a.r, 0), tone(.84), m); side(a.l, b.l); side(b.r, a.r); }
      if (!closed) for (const a of [J[0], J[n - 1]]) { B.tri(P(...a.l, 0), P(...a.c, RIDGE), P(...a.r, 0), tone(.93), m); side(a.l, a.r); }
    });
    cx += (w + THICK + GAP) * k;
  }
}

const UP = 1.5, DOWN = .9, STEP = .055;       // seconds a letter needs to fold up, and to lie down again, and between one letter and the next
const NEARER = .17;                  // how much of the way to them you catch up with while you read them
const TALL = .092, LINE = 1.42;      // a letter's height as a part of the picture's, and from one line to the next
/** Two papers: a pale one that is folded, and a coloured one underneath that shows as an edge, so that the letters can be read in front of a bright sky as well as in the dark. [colours, how much each glows] */
const PAPERS = { red: ["#fff3da", .30, "#8f1d0d", .02], pale: ["#fff0d0", .46, "#3a2a5c", .10], lit: ["#fff0d0", .85, "#4a3378", .16] };
const SIDE = .02, ABOVE = .015;       // how much air there has to be between a name and anything else in the picture; the view turns a little faster than the name follows
const dir = new Vector3();

/**
 * How a name is written so that it lies on nothing: in one line or two, and if need be a little to the side, lower or smaller. place: see standing(). taken: what is
 * in the picture already, [{ x0, x1, y0, y1 }] (0 to 1): see tags() in hud.js. Gives its lines, the height of a letter as a part of the picture's, where its
 * middle is, and the room it takes when it has come nearest.
 */
export function fit(text, over, { x, y, wide, hers }, aspect, taken = []) {
  const upright = aspect < 1, whole = lines(text), tall = TALL * (upright ? .62 : 1), broad = l => (lineWidth(l) + EDGE * 3) / 10, zoom = 1 / (1 - NEARER); if (upright) { x = .5; y = .2; wide = .7; } else if (hers) taken = [...taken, hers]; let best = null;
  for (const all of [whole, ...(whole.length < 2 && text.includes(" ") ? [lines(text, 0)] : [])]) {
    const need = Math.max(...all.map(broad)), foot = ((all.length - 1) * LINE - (over ? .6 : 0)) / 2 - .5, head = foot + (over ? 2.1 : 1), deep = (all.length - 1) * LINE - foot + .1, full = Math.min(tall, aspect * wide / need);
    for (let k = 1; k > .4; k -= .06) for (const down of upright ? [0, .03, .06, .09] : [0, .02, .04]) for (let d = 0; d <= .4; d += .01) for (const side of d ? [-1, 1] : [1]) {
      const size = full * k, cost = 1 - size / tall + (d + down) * 2 + (all === whole ? 0 : .12); if (best && cost >= best.cost) continue;
      const half = Math.max(need, over ? broad(over) * .56 : 0) * size * zoom / aspect / 2, mid = x + d * side, top = Math.max(.03, y + down - head * size * zoom), box = { x0: mid - half, x1: mid + half, y0: top, y1: top + (head + deep) * size * zoom };
      if (box.x0 < .01 || box.x1 > .99 || taken.some(t => box.x0 < t.x1 + SIDE && box.x1 > t.x0 - SIDE && box.y0 < t.y1 + ABOVE && box.y1 > t.y0 - ABOVE)) continue; best = { all, size, x: mid, y: y + down, foot, head, box, cost };
    }
  }
  if (best) return best; const all = lines(text, 0), foot = ((all.length - 1) * LINE - (over ? .6 : 0)) / 2 - .5; return { all, size: Math.min(tall, aspect * wide / Math.max(...all.map(broad))) * .6, x, y, foot, head: foot + (over ? 2.1 : 1), box: null };
}

export class SkyWords {
  constructor(stage) { this.stage = stage; this.next = this.now = null; this.taken = () => []; }
  /** Is something standing there, or about to? */
  get busy() { return !!(this.next || this.now); }
  /**
   * o: { over: a smaller line above, seconds: how long it stands, mark: which landmark it is (0: the beginning of the world) }. Where in the picture there is
   * room for it, and which paper can be seen there, is known for every landmark: see sky-places.js.
   */
  write(text, o = {}) { this.next = { text, seconds: 5, ...o }; }
  clear() { this.next = null; if (this.now) this.now.left = Math.min(this.now.left, 0); }
  drop() { const { now } = this; this.now = this.next = null; if (now) this.stage.remove(now.mesh); }
  #raise() {
    const { stage, next: o } = this, { camera } = stage.R, half = Math.tan(camera.fov * Math.PI / 360), { aspect } = camera, taken = this.taken(); this.next = null; const over = o.over ? o.over.toUpperCase() : "";
    const place = o.stand ?? standing(stage.w.id, o.mark ?? Math.ceil(stage.metres / MARK_EVERY)), far = aspect < 1 ? place.far * .6 : place.far, view = 2 * far * half;
    const { all, size: part, x, y: down, foot, head } = fit(o.text.toUpperCase().replace(/[^A-Z ',.?’-]/g, ""), over, place, aspect, taken), size = part * view, { tone } = place, [folded, shine, below, faint] = PAPERS[tone], paper = { colour: hex(folded), glow: [shine, 0, .85], under: hex(below), dim: [faint, 0, .85] }, letters = [], from = [];
    const mesh = stage.mesh(B => {
      let y = foot * size; const edge = tone === "red" ? EDGE * 1.4 : EDGE, each = high => x => { letters.push({ x, y, high }); from.push(B.P.length / 3); };
      if (over) { const first = y; y += size * 1.5; build(B, over, y, size * .56, paper, each(size * .56), EDGE * 1.5); y = first; } for (const l of all) { build(B, l, y, size, paper, each(size), edge); y -= size * LINE; }
    }, { shadow: false, jit: 0 });
    const spots = mesh.geometry.attributes.position, rest = spots.array.slice(); from.push(rest.length / 3); mesh.rotation.order = "YXZ";
    // it goes along ahead of the boat, and you come a little closer to it: see tick
    this.now = { mesh, place: spots, rest, from, letters, t: 0, left: o.seconds, moving: true, yaw: camera.rotation.y, side: Math.atan((x * 2 - 1) * half * aspect), up: Math.atan((1 - down * 2) * half), high: head * size, roof: Math.atan(.94 * half), tilt: camera.rotation.x, far }; this.#fold(0); this.#stand(0);
  }
  #stand(dt) {
    const { now } = this, { camera } = this.stage.R; const near = Math.min(1, dt * (camera.aspect < 1 ? 2.5 : .9)); now.yaw += (camera.rotation.y - now.yaw) * near; now.tilt += (camera.rotation.x - now.tilt) * near; const far = now.far * (1 - NEARER * Math.min(1, now.t / 7)), yaw = now.yaw - now.side;
    dir.set(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(far / Math.cos(now.side)); now.mesh.position.copy(camera.position).add(dir); now.mesh.position.y = camera.position.y + Math.min(Math.tan(now.tilt + now.up) * far, Math.tan(now.tilt + now.roof) * far - now.high);      // where it belongs, but never with its top above the picture
    now.mesh.rotation.y = now.yaw;
  }
  /** Puts every corner where it is at this moment: each letter turns up round its own foot. */
  #fold(t, back = 0) {
    const { place, rest, from, letters } = this.now, to = place.array; let moving = false;
    for (let i = 0; i < letters.length; i++) {
      const u = back ? 1 - clamp((back - i * STEP * .5) / DOWN) : clamp((t - i * STEP) / UP), e = back ? u * u : 1 - Math.exp(-6 * u) * Math.cos(7.5 * u), a = (1 - (u >= 1 ? 1 : e)) * 1.5708, c = Math.cos(a), s = Math.sin(a), { x, y: y0 } = letters[i], small = Math.min(1, u * 5); if (u < 1 || back) moving = true;
      for (let k = from[i] * 3, end = from[i + 1] * 3; k < end; k += 3) { const y = (rest[k + 1] - y0) * small, z = rest[k + 2] * small; to[k] = x + (rest[k] - x) * small; to[k + 1] = y0 + y * c + z * s; to[k + 2] = z * c - y * s; }
    }
    place.needsUpdate = true; return moving;
  }
  tick(dt) {
    const { stage, now } = this; if (!now) { if (this.next && !stage.crossing) this.#raise(); return; }
    now.t += dt; this.#stand(dt); if (now.moving && now.left > 0) now.moving = this.#fold(now.t); else if ((now.left -= dt) <= 0) { now.back = (now.back ?? 0) + dt; this.#fold(0, now.back); if (now.back > DOWN + now.letters.length * STEP * .5) this.drop(); }
  }
}
