// What the map remembers: the big moments of every world, each a picture with a name and a line. A picture is only
// painted, and its name only written, once it has been rowed past.
// at: rowed metres; side: which side of the way it stands on; from: where a row to see it again begins (else a little before)
import * as P from "./pictures.js";
import * as Q from "./pictures-far.js";

const m = (at, side, draw, name, say, more) => ({ at, side, draw, name, say, ...more });
export const MOMENTS = [
  [
    m(1780, -1, P.moths, "The moths", "They eat light. Five strong pulls, and they let her go.", { dy: -56 }),
    m(2440, 1, P.lock, "The old lock", "Shut for years. It opened for six even strokes.", { from: 2250, dy: -17 }),
    m(3300, -1, P.barge, "The stranded barge", "It had not floated in years. Then she came by."),
    m(5100, 1, P.lamps, "The lamps", "People leave them burning now, for the two of you."),
    m(9200, -1, P.iron, "The iron ring", "Somebody tied up here before you. With the same rope."),
    m(12200, 1, P.ducks, "The ducks", "They make way. Not in a hurry."),
  ], [
    m(1170, 1, P.post, "The worn post", "Rope did that. Something heavy, going up, over and over."),
    m(2160, -1, P.mirror, "The still pool", "She looked down, and in the water she was whole.", { from: 1950 }),
    m(3060, 1, P.salmon, "The giant salmon", "The salmon go up. Only the salmon.", { from: 2780 }),
    m(4345, -1, P.goats, "The goats", "They have seen worse."),
    m(6640, 1, P.curtain, "Behind the fall", "Everyone wants to, once.", { from: 6450, dy: -36 }),
    m(7760, -1, P.wheel, "The water wheels", "They stood still until she came.", { dy: 8 }),
    m(10098, 1, P.left, "The boat left behind", "It was a good one. Somebody went on by foot."),
    m(12045, -1, P.edge, "Over the edge", "This time she looked first."),
  ], [
    m(1645, -1, P.shape, "Between the trees", "Did that tree just move?", { dy: -36 }),
    m(2430, 1, P.bell, "The drowned bell", "Row in time, and it rings under the water.", { from: 2200, dy: -17 }),
    m(3420, -1, P.flies, "The fireflies", "They remembered her shape, and drew it."),
    m(5400, 1, P.stag, "The stag", "It lifted a tree for you, and asked for nothing.", { from: 5180 }),
    m(7024, -1, P.mothTree, "The moths' tree", "Every scrap they ever took. They kept it for her.", { from: 6800 }),
    m(10500, 1, P.gate, "The moon gate", "Round, and very old, and not much bigger than her."),
    m(12400, -1, P.lotus, "The lotus water", "Ten even strokes, and all of it in flower.", { from: 12200 }),
  ], [
    m(640, 1, P.papers, "Paper moons", "Everybody has one, for the nights without her.", { dy: 22 }),
    m(2690, -1, P.child, "The small light", "A child let it go. It followed you all the way."),
    m(4190, 1, P.race, "The regatta", "You didn't have to win. They raised their oars anyway.", { from: 3950 }),
    m(4960, -1, P.opera, "The opera", "They threw flowers. You were only passing.", { from: 4760 }),
    m(6150, 1, P.fire, "The harbour", "What a night. She went very dim.", { from: 5900 }),
    m(8480, -1, P.dragon, "The paper dragon", "It only dances if you keep time.", { from: 8200 }),
    m(10090, 1, P.glass, "The glass moon", "Pretty. Not her.", { from: 9880 }),
    m(13615, -1, P.mural, "The old painting", "Look at the small one, holding half a rope."),
  ], [
    m(300, -1, Q.street, "The street below", "The lanterns came down after you.", { from: 0 }),
    m(2140, 1, Q.eye, "The eye", "Something very large looked at you, and let you pass.", { from: 1950 }),
    m(2960, -1, Q.jellies, "The jellyfish", "They kept your rhythm, and glowed.", { from: 2700 }),
    m(3800, 1, Q.hulk, "The great ship", "Straight through the middle, and out at the other end.", { from: 3350, dy: 16 }),
    m(5190, -1, Q.angler, "A light", "Not hers.", { from: 4980 }),
    m(8760, 1, Q.reef, "The reef awake", "It was never grey down here. Only dark.", { from: 8500 }),
    m(9640, -1, Q.lit, "The lamplit ships", "They remembered. All of them.", { from: 9180, dy: -10 }),
    m(11600, 1, Q.calf, "The song", "They only sing when she is in the water.", { from: 11400 }),
    m(13470, 1, Q.horns, "Under the ice", "Tusks, spots, and good manners."),
    m(14186, -1, Q.sleeper, "The sleeper in the ice", "Waiting for summer. He took one look, and went on waiting.", { from: 14020 }),
  ], [
    m(350, 1, Q.stopped, "The birds that stopped", "She came by, and they remembered what they were doing.", { from: 150, dy: -20 }),
    m(1640, -1, Q.bolt, "The bolt", "It had been on its way down for years.", { from: 1430, dy: -13 }),
    m(2560, 1, Q.beam, "The lamp that stopped", "You gave it a beat, and round it went.", { from: 2340, dy: -22 }),
    m(3930, -1, Q.below, "Somebody below", "It came up to see who was there.", { from: 3750 }),
    m(8480, 1, Q.yard, "All the boats", "Everyone who ever towed her left one here.", { from: 8250 }),
    m(10010, -1, Q.truth, "The last boat", "She was never lost. She was let down to you.", { from: 9800 }),
    m(11760, 1, Q.herd, "The herd", "Caught in the middle of a step. Then not.", { from: 11520 }),
    m(12900, -1, Q.wave, "The great wave", "It still thought it was falling.", { from: 12600 }),
  ], [
    m(500, 1, Q.wedge, "The wild birds", "They live on long glides. You were allowed to join in.", { from: 300, dy: -18 }),
    m(1750, -1, Q.keepers, "The weather keepers", "They always leave a lamp on. They never say why.", { from: 1500 }),
    m(2900, 1, Q.bow, "The whole rainbow", "From below you only ever get half of one.", { from: 2700 }),
    m(4250, -1, Q.lost, "Lost things", "Everything the wind ever took. Also a hat.", { from: 3900 }),
    m(6200, 1, Q.door, "The storm's doors", "It shut them. You knocked, three times.", { from: 5700 }),
    m(9060, -1, Q.adrift, "The lighthouse adrift", "It slipped its rope. It happens.", { from: 8850 }),
    m(10380, 1, Q.given, "What the moths brought", "All that way behind her light, to give it back.", { from: 10150, dy: -34 }),
    m(11840, -1, Q.paper, "The small light, again", "It got here first.", { from: 11550 }),
    m(12905, 1, Q.anchor, "The anchor", "So that is why the storm never moved.", { from: 12740 }),
    m(14010, -1, Q.highest, "The highest house", "Nobody home. The lamp is on.", { from: 13800 }),
  ], [
    m(2960, 1, Q.comets, "The comet harbour", "Tied up for the season. The knots were not much good.", { from: 2750 }),
    m(3710, -1, Q.look, "Everywhere you have been", "It is not that big. It took a while, though.", { from: 3500 }),
    m(4900, 1, Q.whirl, "The slow lake", "Round it goes, whoever looks.", { from: 4650 }),
    m(6260, -1, Q.hoops, "The rings", "Every one of them has a note.", { from: 6050 }),
    m(8520, 1, Q.together, "Old friends", "You know these. They know you.", { from: 8250 }),
    m(9980, -1, Q.chase, "The race", "She wasn't running away. She wanted to play.", { from: 9750 }),
    m(11716, 1, Q.little, "The little one", "That is how you found her.", { from: 11500 }),
  ],
];
/** The passages from one world to the next, and at last the end of the way. */
export const WAYS = [
  ["Over the great weir", "Eight even strokes, and the water lifted you across."], ["The highest step", "Ten strong pulls into the dark. Then her light went out."], ["A city wakes", "Far lamps, keeping time with your oars."],
  ["The rope breaks", "One pull too many. Every light went out with her."], ["Through the ice", "Seven strong pulls, where it was brightest."], ["The edge", "Three long strokes, and no more ice. You did not fall."],
  ["The top of the storm", "Three pulls, and a long rest after each."], ["Her place", "You stopped rowing. That was all it took."],
].map(([name, say]) => ({ name, say, from: 14600 }));
/** At the bottom of the sea, across both pages. */
export const FOUND = { at: 7500, name: "Found", say: "Among the bones of something that sang.", from: 7250 };
