# Erg game

A game played by rowing: live data from a Concept2 PM5 monitor, over Bluetooth, in a phone browser held in landscape.

**Play:** https://nick-vdp.github.io/erg-game/ (Chrome on Android). The whole journey is playable: connect in portrait, tap Start, and row. `connection-test.html` shows the bare numbers of the PM5, for when a connection gives trouble.

| File | What it does |
|---|---|
| `src/bluetooth.js`, `src/protocol.js`, `src/erg.js` | The PM5: connection, packets, and rower state and events (`drive`, `stroke`, `pause`, ...) |
| `src/sim.js` | A simulated rower that sends the same bytes as a PM5 |
| `src/screen.js` | Full screen, landscape, screen kept on |
| `sw.js` | Keeps a whole copy of the game on the phone, for a slow network or none. A new version is taken over only once all of it has arrived |
| `src/game/main.js`, `row.js`, `rower.js` | What ties it together; one row from Start to End; the connected or simulated rower, and what to do when connecting fails |
| `src/game/screens/`, `style.css`, `paper.js`, `draw.js` | The screens around the row, the paper they are written on, and the pictures in them. What the two halves of the game share (letters, colours, shapes) is the first part of `style.css` |
| `src/game/map/` | The map of the whole way: where everything lies on it, and how it is painted, one strip at a time |
| `src/game/journey.js`, `log.js` | What is kept on the phone: a save with a second copy, older versions carried over, and every row in a few hundred characters |
| `src/game/plans.js`, `wishes.js`, `nights.js`, `finds.js`, `records.js`, `medals.js`, `looks.js` | Training plans, small wishes, what tonight has that other nights have not, things that drift into the boat, personal bests, medals, and the boathouse. No page in them, so they are tested alone |
| `src/game/hud.js`, `words.js`, `rowing.css`, `sky.js`, `lessons.js`, `echo.js` | What is seen while rowing: pieces of paper at the edges, the strip on which the story is written, and names that stand in the sky (where each has room there: `sky-places.js`, made by `tools/sky.cjs`); what a new player is shown in the first rows, each thing once; a pale boat that rows one of your earlier rows beside you |
| `src/game/play.js`, `story.js` | The rules (clean strokes, boost, crystals, power-ups, challenges) and the telling of the story. No pictures or sound, so they are tested alone |
| `src/game/worlds/`, `src/game/actors/` | The worlds: what each place is, and what moves in it. **They hold the whole story, ending included** |
| `src/game/course.js`, `chunk.js`, `flora.js`, `models.js`, `maths.js` | What worlds share, and the background worker that builds them 48 units at a time |
| `src/game/stage.js`, `boat.js`, `moon.js` | What moves everywhere: boat, jointed rower, moon and rope, crystals, camera |
| `src/game/boat-hull.js`, `boat-crew.js` | How the boat and the oars are built; the rower, whose body follows the stroke bone by bone |
| `src/game/flock.js`, `weather.js` | Many birds, fish or leaves in one go; rain |
| `src/game/render.js`, `sharp.js` | Light, shadows, reflections, water, ice, sky; and how sharp to draw all of it, so that this phone keeps up |
| `src/game/sound.js`, `sound/`, `voice.js` | Live sound and music, and the player's own songs; the storyteller |

How to make a world: [docs/worlds.md](docs/worlds.md).

`npm test` runs the tests. `npm start` serves the game at http://localhost:8080. Add `?fps` to the address to see the frame rate, and `?q=0` to `?q=5` to fix the sharpness.

## Things to know

- **Browser:** Web Bluetooth works in Chrome on Android and in Chrome and Edge on computers. iPhone Safari does not have it.
- **Address:** Bluetooth only works on an `https://` address or on localhost, so a phone needs the page hosted. A Claude artifact does not work: its frame refuses the `bluetooth` feature (tried in Chrome on Android). Artifacts can still show the simulated rower.
- **Screens:** menus are in portrait. The Start button goes full screen and landscape, for the phone's mount on the rower; End returns to portrait with the rower still connected. The rowing screen is designed for a phone first. A TV should work by mirroring the phone, which keeps the Bluetooth link, so layouts must hold from about 19.5:9 to 16:9. Mirroring adds delay, which is untested.
- **Timing:** the start of a pull is seen within about 0.1 s plus the Bluetooth delay. Power is known only after the pull. Anything that must feel instant should follow `drive`; anything that judges a stroke should follow `stroke`.

## Not yet confirmed

- First real row on 2026-12-30, in Chrome on Android: it connected, the pull showed up as it happened, and the numbers matched the PM5, as reported by the rower. Exact delay, reconnecting and the force curve have not been checked on a real machine.
- Concept2's own specification could not be opened from the build environment. Layouts come from two open-source projects that agree.

## Sources

Libraries, in `lib`: three.js and delaunator, with their licences beside them. The letters, in `lib/fonts`, are Averia Serif Libre and Londrina Solid, both under the SIL Open Font License. The storyteller's voice, in `voice`, is a computer's: a mixture of two voices of Kokoro 82M (Apache 2.0), recorded with `tools/voice`.

Packet layouts: [ergarcade/pm5-base](https://github.com/ergarcade/pm5-base) (MIT) and [pm5-force-logger](https://github.com/jonstraveladventures/pm5-force-logger) (MIT). Recorded frames in `test/fixtures`: [VirtualPM5](https://github.com/john-occasionally-blogs/VirtualPM5) (Apache-2.0, licence beside them; reduced to two of its characteristics).
