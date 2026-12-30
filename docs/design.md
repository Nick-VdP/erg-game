# Game design

What has been decided so far, and what is still a proposal.

## Decided by the player

- Played live while rowing, and as much of a game as possible, with power-ups.
- Many worlds and maps, big ones. Never rowing in circles.
- **The story drives the worlds, not the other way round.** A world exists because the story needs that place.
- **Worlds differ in how you travel.** In some you fly, such as space. In others you don't.
- Made for one player and one phone (Snapdragon 8 Elite, 12 GB). No simpler version for weaker phones.
- It has to look pretty. The art style is chosen from eight examples before anything visual is built.
- Web app, no native app. Phone first, TV perhaps later.
- Menus in portrait. Start goes full screen and landscape, for the phone's mount.

## Proposed

Both independent brainstorms arrived at these:

- One map and one direction. Real metres move you along it, and the next row starts where the last one ended.
- Power-ups are earned by rowing well and never need a tap. Boosts multiply score, never metres.
- Every world has its own rule, so it feels different to row and not only to look at.

These worlds came before the story, so they are examples only. The story decides which ones exist:

| World | How you travel | Its own rule |
|---|---|---|
| River | On the water | Steady power keeps you in the fast current |
| Canyon | On the water | Short hard chutes, then calm pools to recover in |
| Sunken city, at night | On the water | An even rhythm lights the streets and opens the locks |
| Deep sea | Diving | Pull harder to rise, ease off to sink |
| Ice | Between the floes | Cross in as few, long strokes as you can |
| Space | Flying | Pull harder to climb; between pulls you drift, so long recoveries carry you far |

The first version is the story's first world alone, to find out whether the game is fun.

## What the PM5 allows

From a first real row of 14 strokes:

- The start of a pull is known at once, about ten updates a second.
- Its power is known within 0.2 s of the pull ending, so a stroke can be judged while the player slides back.
- Every pull comes with its force curve, about 55 points.
- The first stroke comes without timing or force and must not be judged.
