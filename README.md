# Dawn Patrol — Ring Runner

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/wod-bounty/dawn-patrol-ring-runner/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/wod-bounty/dawn-patrol-ring-runner/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An entry for the make.fun [**Make the best flight game**](https://make.fun/bounty/best-flight-game-20261219-1200) bounty.

First light over a snowy river valley. You fly a little red dawn-patrol
plane through **eight golden rings** strung down the valley, minding fuel,
hull, a gusting crosswind and stall speed — then grease her onto the lit
runway for a grade from D to S.

![Cover: chase view toward the first golden ring](screenshots/1-cover.jpg)

## How to play

| Control | Action |
| --- | --- |
| `←` `→` or `A` / `D` | Bank left / right |
| `↑` / `↓` | Pitch up / down |
| `W` / `S` (or `Shift` / `Ctrl`) | Throttle up / down |
| Mouse | Steer toward the pointer |
| `C` | Chase / cockpit camera |
| `P` or `Esc` | Pause |
| `M` | Sound on / off |
| `R` | Restart |
| `Enter` / `Space` / click | Take off |

- Thread a ring dead centre for the biggest bonus; clip the rim and it
  costs hull; miss it and it is gone — the course only runs one way.
- Below **58 kt** the wing stalls: nose down, throttle up.
- Full throttle drinks fuel; gliding sips it. Run dry and you glide for
  the runway on nerve alone.
- Crosswind gusts push you off the line, harder in the narrow reaches.
- Landing is judged: sink rate, bank and speed all matter. A gentle
  arrival with fuel and hull to spare earns the S grade.

The HUD is a proper lit instrument panel: ALT / SPD / HDG readouts, a
compass tape, an attitude ball, fuel / hull / throttle bars, wind, a
course minimap with every ring, and a guidance arrow to the next gate.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static file server. The game is
plain HTML + ES modules on a single canvas: no libraries, no build step,
no network requests, and all sound (prop engine, wind, ring chimes) is
synthesised with WebAudio — there are no audio files.

Hand-in build (copies `game/` + `screenshots/` out and writes the
make.fun dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

```
game/index.html        page shell (canvas + status line)
game/src/main.js       game state, flight model, screens, main loop
game/src/world.js      dawn valley: sky, snow peaks, river, rings, runway
game/src/aircraft.js   the red plane (chase view) and cockpit panel
game/src/hud.js        instruments: readouts, compass, attitude, minimap
game/src/missions.js   the eight-ring course, runway, grading
game/src/input.js      keyboard + mouse flight controls
game/src/audio.js      WebAudio engine, wind and chimes
main.ts                hand-in entry (dossier via vendor/makefun-game.ts)
serve.ts               local static server for game/
screenshots/           1280×800 renders of the real game (?shot= presets)
```

Screenshot presets (`?shot=cover|cockpit|valley|landing`) pose the plane
mid-flight so the store images are honest frames of the game itself; see
`shots.json`.

## Licence

MIT — see [LICENSE](LICENSE).
