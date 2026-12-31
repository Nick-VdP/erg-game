// Where the words in the sky stand: in the picture (across and down, 0 to 1), how far ahead, and of which paper they are, for the
// beginning of every world (0) and each of its landmarks. Found by trying: tools/sky.cjs puts every name up at the place where it
// is said, counts how much of it can be seen past trees, rocks, roofs and the moon, and how well it stands out from what is behind it.
import { MARK_EVERY, UNITS_PER_METRE } from "./course.js";

const NAMES = { p: "pale", l: "lit", r: "red" }, MIDDLE = { x: .5, y: .165, far: 52, wide: .5 }, SAID = 72;      // rowed metres before a landmark at which its name is said, while it can be seen
const PAPERS = { river: "rpprrrprrrprrppr", stair: "rrrrrrrprrrrrrrp", wood: "lppppplppplplppp", city: "plpppppppppppppp", deep: "ppppllplpppppprp", white: "prpplrrppplprrrr", storm: "prrrrppppprppppp", empty: "pppppppppppppppl" };
/** Where there is no room in the middle: [across, down, far, how much of the width], and where it has to be said earlier or later: how many metres before. */
const ASIDE = {
  river: { 1: [0.58, 0.165, 52, 0.4], 6: [0.62, 0.165, 36, 0.4], 8: [0.5, 0.165, 26, 0.5], 10: [0.58, 0.165, 52, 0.4], 13: [0.5, 0.165, 26, 0.5], 14: [0.62, 0.24, 16, 0.4] },
  stair: { 5: [0.58, 0.165, 52, 0.4], 6: [0.5, 0.24, 16, 0.5], 7: [0.5, 0.13, 20, 0.5], 15: [0.58, 0.165, 52, 0.4] },
  wood: { 1: [0.5, 0.165, 26, 0.5], 3: [0.64, 0.19, 15, 0.4], 4: [0.5, 0.13, 20, 0.5], 5: [0.38, 0.165, 36, 0.4], 9: [0.5, 0.13, 20, 0.5], 11: [0.5, 0.19, 16, 0.5, 48], 12: [0.5, 0.14, 16, 0.5], 14: [0.5, 0.19, 16, 0.5, 48], 15: [0.5, 0.165, 36, 0.5] },
  city: { 2: [0.5, 0.14, 16, 0.5, 98], 3: [0.5, 0.19, 16, 0.5, 48], 4: [0.5, 0.14, 16, 0.5, 98], 5: [0.62, 0.24, 16, 0.4, 48], 6: [0.5, 0.165, 36, 0.5], 7: [0.62, 0.24, 16, 0.4, 48], 9: [0.5, 0.14, 16, 0.5, 48], 10: [0.5, 0.24, 16, 0.5], 11: [0.5, 0.14, 16, 0.5, 48], 12: [0.62, 0.24, 16, 0.4, 98], 13: [0.5, 0.165, 26, 0.5], 14: [0.5, 0.14, 16, 0.5] },
  deep: { 1: [0.5, 0.28, 14.5, 0.5], 2: [0.38, 0.24, 16, 0.4, 48], 3: [0.5, 0.165, 36, 0.5], 5: [0.5, 0.165, 36, 0.5], 11: [0.5, 0.13, 20, 0.5], 12: [0.5, 0.28, 14.5, 0.5, 48], 13: [0.5, 0.28, 14.5, 0.5, 98], 14: [0.62, 0.24, 16, 0.4, 98], 15: [0.62, 0.24, 16, 0.4] },
  white: { 3: [0.5, 0.14, 16, 0.5], 4: [0.58, 0.165, 52, 0.4], 5: [0.5, 0.28, 14.5, 0.5], 7: [0.5, 0.28, 14.5, 0.5, 98], 8: [0.42, 0.165, 52, 0.4], 13: [0.5, 0.24, 16, 0.5], 14: [0.5, 0.165, 36, 0.5] },
  storm: { 1: [0.705, 0.25, 15, 0.32], 2: [0.72, 0.165, 52, 0.4], 3: [0.7, 0.19, 52, 0.36], 4: [0.705, 0.25, 15, 0.32], 5: [0.7, 0.19, 52, 0.36], 6: [0.705, 0.25, 15, 0.32], 7: [0.705, 0.25, 15, 0.32], 8: [0.705, 0.25, 15, 0.32], 9: [0.705, 0.25, 15, 0.32], 10: [0.705, 0.25, 15, 0.32], 11: [0.705, 0.25, 15, 0.32], 12: [0.7, 0.19, 52, 0.36], 13: [0.705, 0.25, 15, 0.32], 14: [0.7, 0.24, 16, 0.36], 15: [0.705, 0.25, 15, 0.32] },
  empty: { 1: [0.58, 0.165, 52, 0.4], 2: [0.64, 0.19, 15, 0.4], 3: [0.72, 0.165, 52, 0.4], 4: [0.5, 0.14, 16, 0.5], 5: [0.3, 0.24, 16, 0.36], 6: [0.3, 0.24, 16, 0.36, 48], 7: [0.5, 0.13, 20, 0.5], 8: [0.72, 0.165, 52, 0.4], 9: [0.62, 0.165, 26, 0.4], 10: [0.38, 0.165, 26, 0.4], 11: [0.72, 0.165, 52, 0.4], 12: [0.5, 0.165, 26, 0.5, 48], 13: [0.72, 0.165, 52, 0.4], 15: [0.38, 0.165, 26, 0.4] },
};
/** Chosen by eye, and not touched by the tool: the names of the chapters, two landmarks that stand where there is hardly any sky, and one behind a bridge. */
export const BY_EYE = {
  river: { 0: [.565, .19, 22, .45] }, stair: { 0: [.485, .19, 22, .46], 5: [.5, .19, 16, .46, 110] }, wood: { 0: [.485, .19, 22, .46], 2: [.5, .19, 15, .44] }, city: { 0: [.485, .19, 22, .46], 1: [.5, .29, 11, .32, 98] },
  deep: { 0: [.42, .2, 22, .46] }, white: { 0: [.485, .19, 22, .46] }, storm: { 0: [.765, .37, 18, .36] }, empty: { 0: [.75, .36, 30, .36] },
};
/** Where she pulls the boat through the air she hangs in the picture herself, on her rope: this part of it is hers, at the beginning of the world and later. */
const HERS = { storm: [{ x0: .425, x1: .515, y0: .1, y1: .6 }], empty: [{ x0: .43, x1: .55, y0: 0, y1: .6 }, { x0: .325, x1: .45, y0: .28, y1: .6 }] };
/** { x, y, far, wide, tone, from, hers } for landmark i of a world. */
export function standing(id, i) { const at = BY_EYE[id]?.[i] ?? ASIDE[id]?.[i], place = at ? { x: at[0], y: at[1], far: at[2], wide: at[3] } : MIDDLE; return { ...place, hers: HERS[id]?.[Math.min(i, HERS[id].length - 1)] ?? null, from: at?.[4] ?? SAID, tone: NAMES[PAPERS[id]?.[i]] ?? "pale" }; }
const ALONE = 19;                    // metres that a name has for itself before anything is asked for: about five seconds
/** How many metres before landmark i of world w its name is said: where it can be seen, or a little earlier when a task begins there. It goes away for a task. */
export function said(w, i, from = standing(w.id, i).from) { const at = i * MARK_EVERY - from, next = w.challenges(at * UNITS_PER_METRE, (at + ALONE) * UNITS_PER_METRE)[0]; return next ? i * MARK_EVERY - next.s / UNITS_PER_METRE + ALONE : from; }
