# Erg game

A game played by rowing: live data from a Concept2 PM5 monitor, over Bluetooth, in a phone browser held in landscape.

So far this holds the technical base and a connection test page. The game itself waits for a concept and an art style.

| File | What it does |
|---|---|
| `src/bluetooth.js` | Connects to the PM5, reconnects by itself, falls back to one shared channel on phones that allow few |
| `src/protocol.js` | Reads the PM5's packets |
| `src/erg.js` | Turns packets into rower state and events (`drive`, `stroke`, `pause`, ...). The game listens to this only |
| `src/sim.js` | A simulated rower that sends the same bytes as a PM5 |
| `src/screen.js` | Full screen, landscape, screen kept on |
| `index.html` | Connection test page, with "Save recording" to capture a real row |

`npm test` runs the tests. `npm start` serves the page at http://localhost:8080.

## Things to know

- **Browser:** Web Bluetooth works in Chrome on Android and in Chrome and Edge on computers. iPhone Safari does not have it.
- **Address:** Bluetooth only works on an `https://` address or on localhost, so a phone needs the page hosted. A Claude artifact does not work: its frame refuses the `bluetooth` feature (tried in Chrome on Android). Artifacts can still show the simulated rower.
- **Screens:** menus are in portrait. The Start button goes full screen and landscape, for the phone's mount on the rower; End returns to portrait with the rower still connected. The rowing screen is designed for a phone first. A TV should work by mirroring the phone, which keeps the Bluetooth link, so layouts must hold from about 19.5:9 to 16:9. Mirroring adds delay, which is untested.
- **Timing:** the start of a pull is seen within about 0.1 s plus the Bluetooth delay. Power is known only after the pull. Anything that must feel instant should follow `drive`; anything that judges a stroke should follow `stroke`.

## Not yet confirmed

- First real row on 2026-12-30, in Chrome on Android: it connected, the pull showed up as it happened, and the numbers matched the PM5, as reported by the rower. Exact delay, reconnecting and the force curve have not been checked on a real machine.
- Concept2's own specification could not be opened from the build environment. Layouts come from two open-source projects that agree.

## Sources

Packet layouts: [ergarcade/pm5-base](https://github.com/ergarcade/pm5-base) (MIT) and [pm5-force-logger](https://github.com/jonstraveladventures/pm5-force-logger) (MIT). Recorded frames in `test/fixtures`: [VirtualPM5](https://github.com/john-occasionally-blogs/VirtualPM5) (Apache-2.0, licence beside them; reduced to two of its characteristics).
