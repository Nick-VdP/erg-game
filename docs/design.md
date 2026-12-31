# Game design

What was decided before anything was built, and the rules of play with their reasons. How it is made is in the [README](../README.md) and in [worlds.md](worlds.md).

## Decided by the player

- Played live while rowing, and as much of a game as possible, with power-ups.
- Many worlds and maps, big ones. Never rowing in circles.
- **The story drives the worlds, not the other way round.** A world exists because the story needs that place.
- **Worlds differ in how you travel.** In some you fly, such as space. In others you don't.
- Made for one player and one phone (Snapdragon 8 Elite, 12 GB). No simpler version for weaker phones.
- It has to look pretty. **Low-poly 3D**, chosen from eight examples.
- Web app, no native app. Phone first, TV perhaps later.
- Menus in portrait. Start goes full screen and landscape, for the phone's mount.

## Proposed at the time, and built

Both independent brainstorms arrived at these:

- One map and one direction. Real metres move you along it, and the next row starts where the last one ended.
- Power-ups are earned by rowing well and never need a tap. Boosts multiply score, never metres.
- Every world has its own rule, so it feels different to row and not only to look at.

These worlds came before the story, so they are examples only. The story decided which ones exist (`src/game/worlds/index.js`):

| World | How you travel | Its own rule |
|---|---|---|
| River | On the water | Steady power keeps you in the fast current |
| Canyon | On the water | Short hard chutes, then calm pools to recover in |
| Sunken city, at night | On the water | An even rhythm lights the streets and opens the locks |
| Deep sea | Diving | Pull harder to rise, ease off to sink |
| Ice | Between the floes | Cross in as few, long strokes as you can |
| Space | Flying | Pull harder to climb; between pulls you drift, so long recoveries carry you far |

## What the PM5 allows

From a first real row of 14 strokes:

- The start of a pull is known at once, about ten updates a second.
- Its power is known within 0.2 s of the pull ending, so a stroke can be judged while the player slides back.
- Every pull comes with its force curve, about 55 points.
- The first stroke comes without timing or force and must not be judged.

## The rules of play, and why

Tried out with simulated people (uneven beginner, improving, strong, and one who ignores every call) over rows of 10 to 40 minutes and whole journeys of 70 rows. `test/people.test.js` keeps the most important of it true.

- **Steady and easy is fully worth it.** Points go by time, not by strokes, power or metres. About three strokes in four are clean for an uneven beginner, and more for who rows more evenly.
- **The boost is a treat every three minutes**, not a reason to sprint. Three strong pulls let it go one time, three long glides the next. Who does neither gets it a little later all the same.
- **Hard moments are followed by rest.** Strong pulls are asked for at most every two minutes (except on the Water Stair), never while cold, and never in an easy or steady row or after a cool-down.
- **A long, slow recovery** is at least twice the pull and a little longer than the player's own usual one.
- **Three stars for the way to every landmark**: for getting there, for something done there, and for four clean strokes in five. They stay on the map, and get better when a place is rowed again.
- **One thing drifts into the boat in every row** of a kilometre or more. Eight in every world, more than one journey brings.
- **Every night has something special**, by the date, and always to the good. Nothing is missed for long.
- **Wishes**: one easy, one fair, one a stretch. One or two come true nearly always, all three in about every third row.
- **The boathouse** holds enough for forty to fifty rows of 20 minutes, something new in nearly every one of the first ten.
- **Big moments are left alone**: praise and news wait until they are over.
