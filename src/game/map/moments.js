// What the map remembers: the big moments of every world, each a picture with a name and a line that says what was told there (tale: by which passage). A picture is only
// painted, and its name only written, once it has been rowed past.
// at: rowed metres, never before what its line says has been told or seen; side: which side of the way it stands on; from: where a row to see it again begins (else a little
// before). lead: how far from there the way bends round it, where it stands beside an earlier place (dy: how much lower it is drawn)
import * as P from "./pictures.js";
import * as Q from "./pictures-far.js";

const m = (at, side, draw, name, say, more) => ({ at, side, draw, name, say, ...more });
export const MOMENTS = [
  [
    m(1780, -1, P.moths, "The moths", "They came for the moon's light, and there was not much left of it.", { dy: -56, tale: "river-04" }),
    m(2440, 1, P.lock, "The old gates", "There was no key. Small even waves opened them.", { from: 2180, dy: -17, tale: "river-08" }),
    m(3300, -1, P.barge, "The old boat", "The water came with the moon, and the boat stood up and floated.", { tale: "river-06" }),
    m(5100, 1, P.lamps, "The lamps", "People carried them down to the river for you, and left them burning.", { tale: "river-11" }),
    m(9200, -1, P.iron, "The iron ring", "Somebody scratched thirty lines into the stone, and then no more.", { tale: "river-15" }),
    m(12200, 1, P.ducks, "The ducks", "They made room for the boat."),
  ], [
    m(1170, 1, P.post, "The stone post", "A rope has cut into it, as deep as your hand.", { tale: "stair-03" }),
    m(2160, -1, P.mirror, "The still pool", "The moon looked into the water, and saw how big she really is.", { from: 1950, tale: "stair-04" }),
    m(3060, 1, P.salmon, "The salmon", "They were going home, and they did not mind that it was uphill.", { from: 2780, tale: "stair-05" }),
    m(4345, -1, P.goats, "The goats", "They stand on the rocks above the falls and look down."),
    m(6640, 1, P.curtain, "Behind the waterfall", "The water opened in the middle and let you through.", { from: 6450, dy: -36, tale: "stair-08b" }),
    m(7760, -1, P.wheel, "The water wheels", "They had stood still for years. Then the moon came past.", { dy: 8 }),
    m(10190, 1, P.left, "The boat on the bank", "Somebody let her go here, and walked on, alone.", { lead: -92, dy: -8, tale: "stair-12" }),
    m(12150, -1, P.edge, "The edge", "This time the moon went past you, and looked over first.", { lead: -105, dy: -10, tale: "stair-14" }),
  ], [
    m(1645, -1, P.shape, "The great animal", "You thought that it was a tree, until it took a step.", { dy: -36, tale: "wood-04" }),
    m(2430, 1, P.bell, "The bell in the water", "It still hangs in its tower, with its edge in the water.", { from: 2200, dy: -17, tale: "wood-05" }),
    m(3420, -1, P.flies, "The fireflies", "They drew the moon, as big as she was in the old days.", { tale: "wood-06" }),
    m(5400, 1, P.stag, "The fallen tree", "The great animal lifted it, and held it until you were through.", { from: 5180, tale: "wood-09" }),
    m(7024, -1, P.mothTree, "The moths' tree", "They had never eaten the moon's light. They had kept it for her.", { from: 6800, tale: "wood-11" }),
    m(10500, 1, P.gate, "The round gate", "It was built for the moon, for the time when she is whole.", { tale: "wood-14" }),
    m(12400, -1, P.lotus, "The water lilies", "They opened one after the other when you rowed past.", { from: 12200, tale: "wood-15b" }),
  ], [
    m(640, 1, P.papers, "The paper moons", "Every family had made one, for the nights without her.", { dy: 22, tale: "city-02" }),
    m(2690, -1, P.child, "The small lantern", "A child let go of it, and it came along behind your boat.", { tale: "city-05" }),
    m(4262, 1, P.race, "The race", "Afterwards all the rowers held their oars up into the air, for you.", { from: 3950, lead: -72, dy: -7, tale: "city-07" }),
    m(4960, -1, P.opera, "The opera", "They sang for you, and threw flowers.", { from: 4760, tale: "city-07b" }),
    m(6445, 1, P.fire, "The harbour", "They offered you a house here, with a hook beside the door.", { from: 5900, lead: -295, dy: -27, tale: "city-09" }),
    m(8480, -1, P.dragon, "The paper dragon", "It danced along beside the boat.", { from: 8200 }),
    m(10090, 1, P.glass, "The glass moon", "It was brighter than the real one, and everybody laughed.", { from: 9880, tale: "city-12" }),
    m(13690, -1, P.mural, "The old picture", "The rower who brought the moon and the thief have the same cap on.", { lead: -40, dy: -4, tale: "city-15" }),
  ], [
    m(300, -1, Q.street, "The street under the water", "The lanterns of the city sank down after the moon.", { from: 0 }),
    m(2140, 1, Q.eye, "The eye", "A whale looked at you, and let you pass.", { from: 1950 }),
    m(2960, -1, Q.jellies, "The jellyfish", "They began to shine when you rowed past.", { from: 2700 }),
    m(3800, 1, Q.hulk, "The great ship", "The way went in at one end of it and out at the other.", { from: 3350, dy: 16 }),
    m(5190, -1, Q.angler, "The wrong light", "It was not the moon. It was a big fish with a lamp.", { from: 4980 }),
    m(8760, 1, Q.reef, "The reef", "It had never been grey. It had only been dark.", { from: 8500, tale: "deep-03" }),
    m(9640, -1, Q.lit, "The lost ships", "They had looked for the moon, and she was not there.", { from: 9180, dy: -10, tale: "deep-04" }),
    m(11600, 1, Q.calf, "The whales", "They sang, and the moon answered.", { from: 11400, tale: "deep-06" }),
    m(13470, 1, Q.horns, "Under the ice", "The small whales have holes in the ice, but none is big enough for a boat.", { tale: "deep-08" }),
    m(14186, -1, Q.sleeper, "The one in the ice", "He stood there before the ice came, and it closed round him.", { from: 14020 }),
  ], [
    m(350, 1, Q.stopped, "The birds", "They hung still in the air, until the moon came past.", { from: 150, dy: -20, tale: "white-01" }),
    m(1640, -1, Q.bolt, "The lightning", "It had stopped on its way down. Then the moon came past.", { from: 1430, dy: -13 }),
    m(2560, 1, Q.beam, "The lighthouse", "Its light had stopped. It began to turn again.", { from: 2340, dy: -22 }),
    m(3930, -1, Q.below, "The whale under the ice", "It came up to see who was there.", { from: 3750 }),
    m(8550, 1, Q.yard, "All the boats", "Two hundred and eleven, one for everybody who has rowed the moon home.", { from: 8250, lead: -70, dy: 7, tale: "white-07" }),
    m(10180, -1, Q.truth, "The last boat", "The moon was never lost. She was let down to you.", { from: 9800, lead: -170, dy: 18, tale: "white-11" }),
    m(11760, 1, Q.herd, "The reindeer", "They had stopped in the middle of a step. Then they ran.", { from: 11520 }),
    m(12975, -1, Q.wave, "The great wave", "It had stood still for years. It fell when you were through.", { from: 12600, lead: -75, dy: 8, tale: "white-14b" }),
  ], [
    m(500, 1, Q.wedge, "The wild birds", "They made room for you between them.", { from: 300, dy: -18, tale: "storm-02" }),
    m(1750, -1, Q.keepers, "The houses in the clouds", "There is always a lamp in the window.", { from: 1500, tale: "storm-03" }),
    m(2900, 1, Q.bow, "The whole rainbow", "From the ground you see only half of it. It is a ring.", { from: 2700, tale: "storm-03b" }),
    m(4250, -1, Q.lost, "The lost things", "Everything that the wind takes away flies round and round here.", { from: 3900, tale: "storm-05" }),
    m(6200, 1, Q.door, "The doors of the storm", "They closed in front of you, and three hard strokes opened them.", { from: 5700 }),
    m(9060, -1, Q.adrift, "The lighthouse without a rock", "The moon pushed it a little, back towards the coast.", { from: 8850, tale: "storm-08b" }),
    m(10380, 1, Q.given, "The last crumbs of light", "The moths carried them after the moon, all the way from your river.", { from: 10150, dy: -34, tale: "storm-10" }),
    m(11840, -1, Q.paper, "The paper lantern", "A child had sent it to wait here for the moon.", { from: 11550, tale: "storm-11" }),
    m(12905, 1, Q.anchor, "The anchor", "The storm was never angry. It was only tied up.", { from: 12740, tale: "storm-12" }),
    m(14010, -1, Q.highest, "The last house", "Nobody was at home, and the tea was still warm.", { from: 13800, tale: "storm-13" }),
  ], [
    m(2960, 1, Q.comets, "The comets", "They were tied up like boats, until you rowed past.", { from: 2750 }),
    m(3710, -1, Q.look, "Everything you have rowed", "You could have covered it with one hand, and it was dark.", { from: 3500, tale: "empty-03" }),
    m(4900, 1, Q.whirl, "The lake of stars", "It turns, very slowly, and nobody knows since when.", { from: 4650 }),
    m(6260, -1, Q.hoops, "The rings", "Every ring has its own note.", { from: 6050 }),
    m(8520, 1, Q.together, "The pictures in the stars", "Everybody you met on the way was there.", { from: 8250, tale: "empty-06" }),
    m(9980, -1, Q.chase, "The game", "The moon ran away, so that you would come after her.", { from: 9750, tale: "empty-08" }),
    m(11716, 1, Q.little, "The first picture", "It shows how you found the moon, and how she remembers it.", { from: 11500, tale: "empty-09" }),
  ],
];
/** The passages from one world to the next, and at last the end of the way. */
export const WAYS = [
  ["Over the wall", "The water came up behind you and carried the boat over."], ["The highest step", "Ten hard strokes, out into the dark."], ["The dark city", "With every stroke there were more lamps."],
  ["The tower with the hook", "The rope broke. After that, for a long time, nobody tells anything."], ["Through the ice", "The moon made the ice soft, and you broke it."], ["The edge of the ice", "Three long strokes, and then you kept your hands still."],
  ["Out of the wind", "Three pulls, and after each of them you waited for the moon."], ["Her place", "You stopped rowing here."],
].map(([name, say]) => ({ name, say, from: 14600 }));
/** At the bottom of the sea, across both pages. */
export const FOUND = { at: 7500, name: "The bones of the whale", say: "The moon was lying between them, like a candle in a church.", tale: "deep-01", from: 7250 };
