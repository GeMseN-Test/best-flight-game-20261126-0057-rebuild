# KESTREL-09

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057/GeMseN-Test/best-flight-game-20261126-0057-rebuild.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/GeMseN-Test/best-flight-game-20261126-0057-rebuild/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/GeMseN-Test/best-flight-game-20261126-0057-rebuild/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

**KESTREL-09: thermal canyon sortie — 3 missions, 18 rings, 5 strips, 1 tank**

Fly the twin-boom Kestrel through a golden-hour canyon. Thread 8 glowing gates down the river gorge, drop supplies on the miners' camp, scan the relay tower on Mesa 09, then put her down on a short mesa strip before the tank runs dry. Fuel, engine heat and hull damage turn every sortie into decisions — and golden thermal columns lift her for free when you cut the throttle.

## Run it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Or open `game/index.html` from any static server. No build step, no network requests — everything the game loads lives under `game/`.

## How to fly

| Key | Does |
|---|---|
| W / S | Throttle up / down |
| ← → / A D | Bank & turn |
| ↑ ↓ | Pitch |
| Q / E | Rudder |
| SPACE | Drop the supply crate |
| G | Landing gear |
| C | Chase / cockpit camera |
| P | Pause — R restart |
| Mouse drag | Look around |

## The sortie loop

1. **Canyon Gate Run** — 8 glowing gates down the canyon, one segment timer each. Bank clean, keep the speed up.
2. **Low-Pass Supply Drop** — slow under 42 m/s, get low over the orange smoke, press SPACE. The crate floats down on its parachute.
3. **Relay Scan + Cliff Touchdown** — orbit the relay tower until the scan hits 100%, then land on a mesa strip. Gear down, flare gentle, sink under 4.5 m/s for a smooth landing: fuel +35%, hull patched, engine cool — and the next sortie starts against a tighter clock.

**Thermals:** golden columns of rising air stand in the canyon. Cut the throttle to 25% or less inside one and the engine cools while the column lifts you for free. Full throttle plus a long climb cooks the engine — overheat cuts your thrust to 40% until she cools.

**Damage:** hard landings and canyon walls hurt the hull. Fly her home or glide her to a strip — an empty tank is not the end, it is a glider looking for a thermal.

## What is in the repo

- `game/index.html` + `game/style.css` — the page and the HUD
- `game/src/config.js` — tuning, missions, palette
- `game/src/random.js` — seeded RNG (the canyon is the same every run)
- `game/src/input.js` — keyboard + mouse
- `game/src/flight.js` — the flight model (lift, stall, heat, damage)
- `game/src/terrain.js` — canyon, river, mesas, strips, rings, thermals
- `game/src/aircraft.js` — the twin-boom Kestrel, control surfaces that move
- `game/src/hud.js` — HUD, attitude ball, cockpit gauges
- `game/src/missions.js` — the three-job sortie loop and scoring
- `game/src/audio.js` — synthesised engine, wind and chimes (WebAudio, no files)
- `game/src/shots.js` — the four deterministic screenshot poses
- `game/src/main.js` — boot, game loop, cameras, menu / pause / crash
- `game/vendor/three.min.js` — vendored Three.js r149 (MIT)
- `main.ts` — the entrypoint the grader runs (copies `game/` + `screenshots/`, writes `dossier.json`)
- `screenshots/` — 4 real renders of the game's own code (see `shots.json` for the exact poses)

## Screenshots

1. `1-chase.jpg` — chase view banking through the canyon, gate ahead, HUD lit
2. `2-cockpit.jpg` — cockpit view on final for strip 05, dashboard glowing
3. `3-drop.jpg` — low pass over the orange smoke, crate on its chute
4. `4-landing.jpg` — smooth touchdown on strip 09, sortie complete

---

<sub>Entered on [make.fun](https://make.fun/?ref=5c2wyg2x&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
