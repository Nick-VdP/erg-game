// Who lives on Home River, and the few things people keep beside it. Fronts are -z, feet at y = 0.
import { R, add, hex, lerp, mix3, pick, rr } from "../maths.js";
import { PAL } from "../models.js";

const WHITE = hex("#fff6ea"), BILL = hex("#f0a030"), GREEN = hex("#1f7a5c"), BROWN = [hex("#a9805c"), hex("#8b6446"), hex("#c7a37c")], WOOL = [hex("#fff3e2"), hex("#f1e0c9")], FACE = hex("#4a3a3a");

/** On the water. */
export function duck(B) {
  const b = BROWN[0], h = GREEN, w = BROWN[2];
  B.loft([[[-.05, .10, -.46], [.05, .10, -.46], [.05, .02, -.44], [-.05, .02, -.44]], [[-.20, .26, -.24], [.20, .26, -.24], [.17, -.08, -.24], [-.17, -.08, -.24]], [[-.24, .27, .10], [.24, .27, .10], [.19, -.08, .12], [-.19, -.08, .12]], [[-.10, .24, .40], [.10, .24, .40], [.07, .04, .38], [-.07, .04, .38]]], (p, n) => (p[1] < .06 ? w : b), [1, 1]);
  for (const s of [-1, 1]) B.loft([[[s * .20, .28, -.18], [s * .27, .16, -.14], [s * .21, .06, -.10]], [[s * .19, .30, .16], [s * .26, .18, .20], [s * .20, .10, .18]], [[s * .08, .27, .46], [s * .11, .22, .46], [s * .09, .19, .44]]], pick(BROWN), [1, 1]);
  B.tri([-.08, .22, .36], [.08, .22, .36], [0, .36, .56], WHITE);
  B.tube([[0, .18, -.34], [0, .42, -.40], [0, .52, -.42]], [.10, .075, .08], 6, h, [0, 0]); B.tube([[0, .33, -.385], [0, .37, -.395]], .094, 6, WHITE, [0, 0]);
  B.ico([0, .57, -.45], [.105, .11, .14], 1, .03, h); B.loft([[[-.05, .57, -.55], [.05, .57, -.55], [.05, .53, -.55], [-.05, .53, -.55]], [[-.045, .54, -.70], [.045, .54, -.70], [.045, .52, -.70], [-.045, .52, -.70]]], BILL, [1, 1]);
}
/** A swan, or a grey young one: neck in a curve, wings a little raised. */
export function swan(B, young = false) {
  const w = young ? hex("#b9aca4") : WHITE, d = young ? hex("#a3968f") : hex("#eadfd6"), r = (y, a, z0, z1) => Array.from({ length: 8 }, (_, k) => { const t = (k + .5) / 8 * 6.283; return [Math.cos(t) * a, y + (Math.sin(t) > 0 ? .10 * Math.sin(t) : 0), lerp(z0, z1, .5 + .5 * Math.sin(t))]; });
  B.loft([r(-.10, .26, -.55, .55), r(.12, .40, -.78, .80), r(.34, .34, -.62, .78), r(.46, .14, -.30, .60)], (p, n) => (p[1] < .05 ? d : w), [1, 1]); B.tri([-.12, .40, .72], [.12, .40, .72], [0, .58, 1.12], w);
  for (const s of [-1, 1]) B.loft([[[s * .22, .44, -.42], [s * .40, .28, -.36], [s * .30, .10, -.30]], [[s * .24, .62, .16], [s * .46, .40, .20], [s * .34, .16, .20]], [[s * .10, .56, .86], [s * .20, .44, .84], [s * .14, .32, .74]]], w, [1, 1]);
  const neck = young ? [[0, .22, -.62], [0, .50, -.74], [0, .74, -.72]] : [[0, .22, -.62], [0, .52, -.82], [0, .86, -.74], [0, 1.18, -.62], [0, 1.40, -.70], [0, 1.44, -.88]]; B.tube(neck, young ? [.15, .11, .10] : [.17, .12, .095, .085, .085, .09], 6, w, [0, 1]);
  const [, y, z] = neck.at(-1); B.ico([0, y, z - .05], [.105, .10, .15], 1, .02, w); B.loft([[[-.05, y + .03, z - .17], [.05, y + .03, z - .17], [.05, y - .05, z - .17], [-.05, y - .05, z - .17]], [[-.03, y - .05, z - .40], [.03, y - .05, z - .40], [.03, y - .08, z - .40], [-.03, y - .08, z - .40]]], young ? hex("#5a5058") : hex("#f08a34"), [1, 1]); if (!young) B.box([0, y + .035, z - .17], [.09, .06, .07], hex("#2c2430"));
}
/** The same duck in the air, wings out to the sides: the beat narrows it. */
export function flier(B) {
  B.tube([[0, .02, .42], [0, 0, .15], [0, 0, -.2], [0, .04, -.42], [0, .06, -.62]], [.04, .15, .15, .07, .08], 6, BROWN[0], [1, 1]); B.ico([0, .07, -.66], [.09, .09, .12], 0, 0, GREEN); B.tri([-.04, .06, -.76], [.04, .06, -.76], [0, .05, -.90], BILL);
  for (const s of [-1, 1]) { const tip = [s * 1.15, .10, .10], elbow = [s * .62, .16, -.14], back = [s * .12, .03, .16], mid = [s * .60, .08, .13]; B.tri([s * .1, .04, -.22], elbow, back, hex("#f3e6d2")); B.tri(elbow, tip, mid, hex("#cdbba6")); B.tri(elbow, mid, back, hex("#e2d0b8")); B.tri(mid, [s * .30, .055, .15], [s * .46, .06, .24], hex("#4f78b8")); }
}
/** A goose, seen from far below. */
export function goose(B) {
  const g = hex("#6f665f"), d = hex("#3e3a3c"); B.tube([[0, 0, .7], [0, 0, .2], [0, 0, -.35], [0, .06, -.8], [0, .1, -1.15]], [.05, .22, .20, .07, .08], 5, g, [1, 1]);
  for (const s of [-1, 1]) { B.tri([s * .12, .04, -.35], [s * .95, .34, -.28], [s * .15, .04, .35], g); B.tri([s * .95, .34, -.28], [s * 1.9, .22, .22], [s * .15, .04, .35], d); }
}
export function trout(B) {
  const c = [hex("#7fb0a4"), hex("#f4dcc0"), hex("#4b7d78")], ring = (z, r, k) => [[0, r * k, z], [r * .5, 0, z], [0, -r * k, z], [-r * .5, 0, z]];
  B.loft([ring(-.56, .05, 1), ring(-.30, .19, 1), ring(.08, .21, 1), ring(.44, .07, 1)], q => (q[1] > .05 ? c[2] : q[1] < -.05 ? c[1] : c[0]), [c[2], 1], [.10, .6, .2]); for (const s of [-1, 1]) B.tri([0, 0, .40], [0, s * .23, .72], [0, .02, .56], c[2]); B.tri([0, .18, -.1], [0, .34, .10], [0, .17, .22], c[2]);
}
/** A sheep in two parts, because the head comes up when something passes. Its joint is at [0, .92, -.58]. */
export function sheep(B) {
  for (const x of [-.2, .2]) for (const z of [-.36, .36]) B.tube([[x, 0, z], [x, .55, z]], .06, 4, FACE, [0, 0]);
  const w = pick(WOOL); B.ico([0, .84, 0], [.44, .42, .66], 1, .10, w); B.ico([0, 1.06, .1], [.32, .26, .46], 1, .12, WOOL[0]); B.ico([0, .9, .64], [.13, .15, .1], 0, .05, w);
}
export function sheepHead(B) { B.tube([[0, 0, .1], [0, .02, -.18]], [.19, .16], 6, WOOL[1], [0, 0]); B.ico([0, -.03, -.30], [.135, .15, .24], 1, .04, FACE); B.ico([0, .12, -.16], [.17, .11, .15], 0, .05, WOOL[0]); for (const s of [-1, 1]) B.tri([s * .10, .03, -.2], [s * .32, -.02, -.16], [s * .12, -.06, -.14], FACE); }
/** A petal or a leaf, folded along the middle. White: it gets its colour where it is used. */
export function leaf(B) { for (const s of [-1, 1]) B.tri([0, 0, -.5], [s * .32, .12, 0], [0, 0, .5], [1, 1, 1], [.05, 0, 0]); }

/** A round bale, and a bit of fence. at(u, v) gives a place on the ground. */
export function bale(B, p, turn) { const c = Math.cos(turn), s = Math.sin(turn), h = hex("#dcb45c"), e = mix3(h, PAL.earth, .3), q = u => [p[0] + u * c, p[1] + .78, p[2] + u * s]; B.tube([q(-.72), q(.72)], .85, 10, () => mix3(h, e, R()), [e, e]); }
export function fence(B, a, b) {
  const w = mix3(PAL.wood, PAL.cream, .45); B.box(add(a, [0, .5, 0]), [.16, 1.25, .16], PAL.dark, rr(-.1, .1));
  for (const y of [.45, .85]) B.tube([add(a, [0, y, 0]), add(b, [0, y + rr(-.05, .05), 0])], .055, 4, w, [1, 1]);
}
/** A lamp somebody hung out by the water. The light in it is drawn by the actors, because it comes on. */
export function lampPost(B, p, side) {
  B.tube([p, add(p, [0, 2.7, 0]), add(p, [-side * .28, 3.05, 0]), add(p, [-side * .75, 3.05, 0])], [.09, .07, .055, .045], 5, PAL.dark, [0, 1]); const l = add(p, [-side * .75, 2.62, 0]), eaves = [[-.2, -.2], [.2, -.2], [.2, .2], [-.2, .2]].map(([x, z]) => add(l, [x, .30, z])), top = add(l, [0, .50, 0]);
  B.fan(eaves, top, PAL.dark); B.box(add(l, [0, -.24, 0]), [.36, .06, .36], PAL.dark); for (const x of [-.15, .15]) for (const z of [-.15, .15]) B.box(add(l, [x, .03, z]), [.04, .52, .04], PAL.dark);
}
