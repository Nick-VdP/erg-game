# How a world is made

The journey is a row of worlds (`src/game/worlds/index.js`). Each world is two files:

- `src/game/worlds/<id>.js`: **what the place is**. Its course, ground, standing things, light, words and challenges. Pure functions of place, so any stretch can be built at any time and always comes out the same. It is loaded by the page *and* by the background worker, so it must never import three.js, `render.js`, `stage.js` or touch the page.
- `src/game/actors/<id>.js`: **what moves**. Gets the stage, returns `{ tick(dt, o), event(name, data), dispose() }`. May import three.js. Registered with one line in `src/game/actors/index.js`.

`worlds/river.js` and `actors/river.js` are the finished example. Read them first, then `course.js`, `stage.js` and `models.js`.

## Measures

- `s` is the distance along the course and `x` the place across it, in **world units**. 1 rowed metre = 2 units (`UNITS_PER_METRE`). Words, challenges in `spread()` and `metres` are in **rowed metres**.
- Forward is -z in the scene: `stage.z(s)`. x is the same in both. Everything is shifted back by 512 units now and then, so never keep a z between frames: keep `s` and ask `stage.z(s)`, or handle `event("rebase", by)`.
- The boat is about 10 units long and its oars reach 4.6 units to each side. The rower's head is about 2 units up. An easy pace is 5 to 6 units a second.

## `defineWorld({ ... })`

| Field | Meaning |
|---|---|
| `id`, `name`, `metres` | `metres` is how long the world is to row |
| `travel` | `"water"`, `"ice"`, `"dive"` or `"air"`. In the last two the boat rises with pulls stronger than your average and sinks with weaker ones, by up to `range` units (default 4) |
| `surface` | `"water"`, `"ice"` or `"none"`: which sheet is drawn at `waterY(s)` |
| `centre(s)`, `halfWidth(s)` | The course. Side slope below 1.1, never a loop. `path(s)` (the boat's line) follows from it, round `obstacles` |
| `waterY(s)` | Height of the surface. May step down, as at falls |
| `sheetY(x, s)` | Only if the surface is not level from bank to bank, as at the falls of the Water Stair. Must equal `waterY(s)` where the boat goes |
| `land(x, s, d)` | Height of the ground, or leave out for none. `d` is the distance from the bank: above zero on land |
| `paint({ x, s, d, y, steep })` | Colour of one ground triangle `[r, g, b]` (linear), or `[colour, [glow, gloss, haze held back]]`, or null for no triangle |
| `scenery({ B, w, index, s0, s1, len, put })` | Builds what stands still in the stretch s0 to s1 into Builder `B`, at `[x, height, -(s - s0)]`. `put(x, s, sink)` gives a place on the ground. Returns `[{ x, s, r }]` for soft shade on the ground. Use the seeded `R()`, `rr()`, `pick()` or `h2(i, key)`, never `Math.random()` |
| `obstacles(s0, s1)` | `[{ s, x, side, kind, clear? }]`; the boat steers round them. Must be at least 5.4 units from the path (or `clear`) |
| `kept(s)` | True near places of the story, where nothing else should be in the way |
| `light` | `{ every, order: [names or moods] }`, or a function of `s` that returns a mood. See `MOODS` in `render.js` for the fields; also `aurora`, `nebula`, `caustic`, `lamp`, and `hero`: how bright the boat and the rower stay at least (left out, it follows from the light). Fields of your own are blended too: Home River has `rain` and `bow` |
| `lane` | How far from the middle of the course the viewer may come, a number or a function of `s`. Left out, it stays over the water, a little away from the bank |
| `water` | Three colours from shallow to deep (for ice: ice, dark ice, deep) |
| `rise` | How much far land is lifted into view (default .085; 0 for none) |
| `horizon` | `false` for no mountains. `farDrop` moves them down |
| `view` | Camera for this world: any of `{ dist, high, pitch, fov, side, off, free }` |
| `marks`, `markWord` | Names of the landmarks, one per 1000 metres. Draw them in the actors. Each name is said some 70 metres before its landmark and stands in the sky there, folded out of paper (`sky.js`). Where in the picture it finds room is worked out beforehand: after changing the land near a landmark, or a name, run `node tools/sky.cjs <id>` |
| `boosts` | `false`: there is no boost here |
| `beats` | `[{ at, do }]`: a named event for the actors, at a rowed metre |
| `challenges(s0, s1)` | `[{ s, kind, type, n, how?, text?, seconds?, each? }]` that start between s0 and s1: what the row asks for. Types: `strong`, `even`, `soft`, `hold`, `rest` (see `play.js`; with `each`, a rest of that many seconds after every pull, n times). The sign and the words of a type are always the same (`ASKS` in `lessons.js`); `how` is a small line below them, for a rest: where to look. `text` only where none of the five fits. `points` if it is worth more than 500. At least 400 m between two strong ones, unless the world is about them. While a passage of the tale is told nothing is asked: `test/tale.test.js` says so if the two lie on top of each other |
| `after` | `{ crossing: "mist" / "white" / "dark" / "storm" }`: how it fades into the next world |

`spread([first places], from, every, jitter, key)` gives a repeatable list of places.

## The stage, for actors

`stage.s`, `stage.pos`, `stage.ahead`, `stage.right`, `stage.speed`, `stage.u` (0 to 1 pull, 1 to 2 recovery), `stage.pulling`, `stage.boost`, `stage.alt`, `stage.time`, `stage.mood`, `stage.play` (score, streak, average, challenge).

- `stage.mesh(B => ..., { mat, shadow, mirror, jit })`, `stage.remove(mesh)`: one moving thing. Call `seed(n)` first so it always looks the same.
- `stage.along(source, { make, tick, drop, ahead, behind })`: things at fixed places that move or change. Made and removed as they come and go.
- `stage.R.instances(geometry, count)`: many of the same thing in one draw call. Set matrices and the `tint` attribute (colour, and how much its glow counts). Add it to `stage.R.world`, remove it in `dispose()`.
- `stage.halos.add(x, y, z, size, colour, strength)`: a soft glow, to be added again every frame. At most 160 at once in all. With a size below zero it lies behind what shines, as it does round her; with a strength below zero it fades out down to the water, which would cut it off in a straight line.
- `new Flock(stage, build, count, shadow)` from `flock.js`: many birds, fish or leaves in one draw call. Every frame `add(x, y, z, turn, size, { pitch, roll, flap, c, glow })` for each, then `done()` and `clear()`. `new Rain(stage)` from `weather.js`: `tick(how hard)`. Both have a `dispose()`.
- `stage.rope(links, radius, colour)`, `stage.burst(place, colour, count, force)`, `stage.drop(...)`: ropes, bursts, single drops.
- `stage.boat.spot(name, out)`: where in the world a place on the boat is: `"tie"` (her rope, at the stern), `"ring"` (a second rope, at the bow), `"post"` (the top of the post on the stern deck), `"bow"`. `stage.boat.blade(side, out)`: a blade.
- `stage.moon`: `present` (0 or 1), `dim` (0 to 1), `lampOn`, `ropeOn`. `stage.moonAt`: null for the usual place behind the boat, `"above"` for ahead and up, or `(out, dt) => ...` that puts her place in `out`; give that function `clear = true` and she steps aside when she would hide the rower. `stage.R.U.uSwell.value`: a hill of water under the boat, that high; set it back to 0.
- `stage.tweak = mood => mood`: change the light. `stage.shot = () => ({ ... })`: change the camera for a while. `stage.liftBy`: lift the boat. `stage.liftTo` (-1 to 1): where a boat that rises and sinks should be, instead of by the strength of the pulls. `stage.moon.grow`: how much larger she is than elsewhere; `stage.moon.halo`: how strong the soft glow round her is (1). `stage.slopeBy`: how steeply it goes up or down while it is lifted (otherwise it follows the surface). `stage.R.U.uFlash.value`: lightning. For a dark world lit by her alone, `stage.R.U.uReach` (x, z, how far, how much glows beyond) makes everything that glows in the ground and in `stage.mesh` answer her light, and `uWave` (how far, how wide, how bright, light on the land) sends a ring of it out; set both back in `dispose()`. `stage.R.U.uLamp2` (x, y, z, how strong) and `uLampCol2` (colour, how fast it fades): a second lamp, such as a lantern; set it in every tick for as long as it burns. A big crystal close by takes it over. `stage.R.U.uPath` (colour, how bright): the path of light that a full moon lays on the water, towards `sun`; set it back to 0. `stage.cross(...)` is called for you at the end of the world.
- Own materials: `stage.R.raw(vertex, fragment, options)` with `stage.R.COMMON` (light, sky, haze) and `stage.R.BEND`. Tell `addMirror` and `addDepth` about them if they should be reflected or cast shadows. `stage.R.fx` is for what glows in the air, drawn after the water and the sky. A `Group` in there needs `renderOrder = stage.R.fx.renderOrder`, or it is drawn before both. `stage.R.ownSky = true`: this world paints its own sky all round.

- `stage.landMat`: a material of your own for the ground and the standing things of this world; set it while the actors are made. `stage.behind`: how many units of the course stay in place behind the boat (normally 46), for a camera that lingers. `stage.surfaceMat`: a material of your own for the sheet of water or ice. All three are put back when the world is left.
- `stage.shot` may also return a view of its own that is not tied to the boat: `{ eye: Vector3, yaw, pitch, fov }`. `stage.skyward = (out, dt) => ...`: where the moon is, always, in the menu too, once she is no longer on the rope.
- After the story `stage.home` is true, and Home River is built from `worlds/home.js` and `actors/home.js`: the same water at night, with her in the sky. The last world brings the row there with `stage.homeward()`, and `stage.keep(part)` remembers how far the ending has come, for a row that is ended in the middle of it (`whereabouts` in `journey.js`).
- `telling(stage)` from `actors/told.js`: `told(id)`, whether this passage is being told now, and `since(id, words)`, the seconds since these words of it were said (below zero they are still to come). So what is told and what is seen come together, whoever rows, and however long the telling takes.
- `stage.bare = true`: nothing of the display is seen. `"note"`: only what is asked for now.
- `stage.hush = true`: a landmark passed now counts, but nothing is said, played or thrown about it. For a moment that must not be interrupted.
- From "Stop rowing" at the end of the story until that row is ended, `row.js` keeps everything else quiet by itself: no calls, no challenges, no boost, nothing lying on the water (`stage.plain`). Only the storyteller may still tell what belongs there. `test/row.test.js` watches over it.

`event(name, data)` gets: `drive`, `recovery`, `graded` `{ clean, streak, run }` (run: clean ones without a slip between them; streak forgives a little), `boost`, `boostEnd`, `power`, `challenge`, `challengeStep`, `challengeDone`, `challengeOver` (data: the challenge, with `kind`, `got`, `n`), `beat` (the beat, with `do`), `mark`, `enter`, `end`, `rebase`. When a row is ended, what was still being asked for is over (`challengeOver`), and the next one begins with `enter`, mostly with the same actors: they have to be ready to be told of a place once more, for a passage that had only just begun is told again.

## Sound

`stage.sound` makes all of it, from the first tap on. Call it from actors; before that tap, or with a name it does not know, it does nothing. Always the same names, whatever the player listens to: over their own music the same call becomes something short and dull without a note in it.

- `stage.sound.play(name, strength, n)`: one sound. Strength is 0 to 1; `n` counts where things come in a row. All names are in `src/game/sound/effects.js`. Strokes, crystals, challenges, boosts and landmarks are already heard; don't play them again. When a step of a challenge has a sound of its own, the row's own tick steps back by itself.
- A new name needs an entry in `EFFECTS` and a place in `HEARD`, the list of what each world has ready; `test/sound.test.js` reads the actors and says so if one is missing. `thing(hits, notes)` sounds in both forms, `voiced(full, own)` is for what has a note or a voice. `lean: [how far, seconds]` lets the music make room.
- `stage.sound.near(name, strength)`: something that goes on while the boat is near it: `waterfall`, `crowd`, `wind`, `rain`, `hooves`. Call it as often as you like, and with 0 at the end.
- `stage.hum(strength)`: her own tone. It stays until you change it.
- `stage.sound.quiet()`: the music lets go. Called at every stroke it stays away.
- `stage.sound.bare = true`: nothing of the row's own is heard but the oars: no ticks, no praise. The next world puts it back. `stage.sound.still(seconds)`: not a sound at all, for the one moment that needs it.
- `stage.voice.tell(passage, atOnce)`: a passage that hangs on something that happens and not on a metre (`cue` in `tale/`). `stage.voice.hush()` breaks off what is being told.
- `stage.quiet = true`: no calls that count, praise or bring news, for places where nothing should be. They are held back by themselves in the last 150 m of a world, on the way to the next, and for a few seconds after a challenge, a landmark or the way into a world (`still` in `row.js`). `stage.play.boosts`: whether clean strokes fill the boost here.
- `stage.sound.energy` and `.beat`: how full the music is and where its beat falls, 0 to 1, for things that glow.

What a world sounds like is its entry in `src/game/sound/scores.js`: key, chords, instruments and layers, the air of the place (`bed`), water along the planks that follows the speed (`hull`), and what is heard there now and then (`life`). The music goes through passages (`SHAPES` and `ARCS` in `band.js`): two that carry, then a calm one that is nearly nothing, and always a calm one after a boost.

Timbres are pure functions, worked out in a worker: instruments in `sound/make.js`, what is struck, lit or broken in `things.js`, voices in `throats.js`, water and wind in `beds.js`, oars in `strokes.js`.

## The tale

`tale/<id>.js` holds what the storyteller tells in a world: passages `{ at, id, mood, text }`, told from a rowed metre on. A `|` in a text begins a new piece on the screen. A passage takes 20 to 41 seconds, so it needs about 120 m without anything the world asks for, and it speaks of what can be seen there, or of what cannot be seen at all. The storyteller never speaks about how somebody rows, and never explains a rule: that is the display's work. One name for one thing, everyday words, whole sentences.
A new row begins with the end of the last passage, told once more. Where that would not be understood by itself (who is "she"?), `tale/again.js` has a text of its own. `cue`: told when an actor says so, not by the metre.
Each passage is a recording in `voice/`; whoever changes a word has to record it again (`tools/voice/`). Tests: `test/tale.test.js`, `test/telling.test.js`, `test/words.test.js`.

## The map

The map (`screens/map.js`) is an open book of two pages, painted in strips by the files in `src/game/map/`. It asks every world for its order of stretches (`kindAt`, `look`, `pools` or `STRETCHES`), its landmark names and its name, so those are always right. Four things have to be kept in step by hand when a world changes:

- `map/moments.js`: the big moments, each a picture with a name and a line of at most 16 words that says what was told there (`tale`: by which passage), at the rowed metre where it happens. `from` is where a row to see it again begins: before the call that belongs to it.
- `map/lands.js`: the ground along the way, and what stands there for every kind of stretch. A new kind needs a line there. The air of the wood, the deep, the storm and the empty comes from the world's own `light`, the rest is written down.
- `map/marks.js`: what a landmark looks like, about 34 units high.
- `map/ways.js`: the passage to the next world.

Nothing ahead of the boat may be told, not even to somebody who has the page read aloud: beyond the mist nothing is painted, and no element is made for it (`test/map.test.js`).

## Limits

- At most about 55,000 triangles per stretch of 48 units and 160 draw calls in a picture. Anything there are many of belongs in the stretch or in instances.
- `tick` runs up to 120 times a second: no new objects in it where that can be avoided, and nothing built there.
- What the row asks for is a sign and at most four plain words. The player is out of breath, a metre away, and moving.
- Missing a challenge never costs anything. Gold is for what can be collected; danger is dark and jagged.
