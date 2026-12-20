# Kestrel over Coral Isles

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/onlyoyrao999/flight315/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/onlyoyrao999/flight315/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A complete, original flight game that plays offline in a desktop browser from
its own static files. You are the mail pilot of the Coral Isles, flying the
coral-and-cream prop plane *Kestrel* over a hand-built archipelago of ten
islands, turquoise shallows, palm beaches, pine slopes, a harbour town and a
striped lighthouse. Thread ten glowing rings around the isles — centred passes
score more — while throttle, drag, gravity and banked turns trade speed for
height, fuel burns down, gusts shove the nose around, and a stall drops it.
Then bring her home: gear down, flaps set, and land gently on the lit runway
for the delivery bonus. Three sorties (Mail Run, Storm Post, Dusk Delivery),
chase / cockpit / wing cameras, day and dusk palettes, a full lit instrument
cluster (airspeed, attitude, altimeter, fuel, throttle), compass and speed /
altitude tapes, a circular minimap, mission card, warnings, and fully
synthesised WebAudio engine, wind, chime and warning sounds. No libraries, no
network requests, no build step — plain Canvas 2D with a hand-rolled
pseudo-3D heightfield renderer, split into one-job modules under `game/src/`.

## How to play

Serve the `game/` folder with any static server and open it in desktop Chrome:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

Pick a sortie with `1` / `2` / `3`, press Enter (or click) to take off.

| Control | Action |
| --- | --- |
| ← → or A / D | Bank left / right |
| ↑ ↓ | Pitch (push / pull the stick) |
| W / S or mouse wheel | Throttle up / down |
| Hold mouse | Steer toward the pointer |
| Q / E | Rudder |
| G | Landing gear |
| F | Flaps |
| B or Space | Wheel brake (on the ground) |
| C | Camera: chase → cockpit → wing |
| T | Day / dusk |
| P | Pause |
| M | Mute |
| R | Restart the sortie |

Fly through the gold ring (the arrow and minimap point to it), then land on
runway 36 at home field. Hard arrivals damage the airframe; an empty tank
means gliding home; the lagoon is a survivable, embarrassing option.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via
`buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

<sub>Built for the make.fun best-flight-game-20261220-1200 bounty · Kestrel over Coral Isles · MIT licensed</sub>
