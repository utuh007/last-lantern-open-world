# The Last Lantern — every road you walk lights up forever

**6 districts · 7 beacons · 18 tasks · 24 landmarks · 60 star shards · walk + sailboat + glider · route-memory trail**

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/utuh007/last-lantern-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/utuh007/last-lantern-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Entry for the [make.fun open world game bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).

![The Last Lantern — Emberport at golden hour](screenshots/1-cover.jpg)

A complete 3D open world in the browser. You are the last lantern courier of the
Amber Isles: cross one large island and its islets **on foot, by sailboat and by
canvas glider**, deliver parcels between **6 districts**, discover **24
landmarks**, gather **60 star shards**, and relight all **7 beacons**.

The hook: **every road you travel lights up behind you, forever** — a glowing
route-memory trail in the world and on your map. Your chosen route becomes the
map: safe lit roads, hill shortcuts, a coast-hugging sail, or a glider line off
the high passes, each with different delivery-timer trade-offs. Rain slows dirt
roads; a fair breeze lifts the glider; night makes your lantern and the lit
beacons carry the horizon.

## Play

- 18 tasks: 7 beacon relightings + 11 timed deliveries, ending in the Festival of Roads.
- Title screen, quest tracker, compass, circular minimap with route line, full
  map (M) with shrine fast-travel, journal, upgrades and a village shop.
- Villagers walk the roads, birds circle, fish jump, chimneys smoke, a windmill
  turns, and the day/night cycle recolours sky, fog and water.
- Progress saves in localStorage (Continue on the title screen).

## Controls

| Key | Action |
| --- | --- |
| WASD | Move (camera-relative) |
| Shift | Sprint (stamina) |
| Space | Jump |
| Mouse drag / scroll | Orbit camera / zoom |
| E | Talk, light a beacon, open shop, launch glider |
| F | Board / leave the boat, deploy glider while falling |
| M | Full map (click a discovered shrine to fast-travel) |
| Esc | Pause: journal, upgrades, how to play, settings |

Boat: W/S sail, A/D steer. Glider: mouse or A/D steer, W dive, S climb.

## Graphics

Stylized-realistic PBR in the browser, all assets procedural. Ridged-noise
displaced mountains with snow caps and sedimentary strata; 512px procedural
rock, moss, snow, road, grass, sand and wood textures with generated normal
and roughness maps; alpha-cut leaf-card foliage and shore reeds with a
translucency (subsurface) approximation; GPU instancing for trees, grass,
rocks, reeds and lanterns; PCF soft directional shadows with a two-range
cascade approximation; two-layer animated-normal water with fresnel rim,
sun-path glitter, shoreline caustics and ripple rings; mirrored beacon
reflections plus a periodic CubeCamera probe that also feeds PBR environment
lighting; layered volumetric valley fog, god-ray shafts and volumetric
chimney smoke; emissive beacons with additive glow (bloom approximation);
clearcoat-flake boat paint and lantern metal; vertex ambient occlusion with
contact shadows; fresnel rim light; speed trails with an FOV kick
(motion-blur approximation); ACES filmic tone mapping with sRGB output.
High-detail procedural rock and wood stand in for photoscanned assets so the
game ships as static files with no downloads. Quality (Low / Medium / High)
is in Settings; Low disables shadows and dense grass/reeds.

Navigation: the minimap arrow, compass, full map and quest-tracker arrow all
share one bearing convention (north up) — follow the golden route and the
distance counts down.

## Run

Static files, no build step, no network requests: serve `game/` with any static
server, or `node serve.ts` and open http://localhost:8126/.
Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` writes `game/`, `screenshots/`
and `dossier.json`.

Original idea, art, names and code. Three.js is vendored under `game/vendor/`
(MIT). MIT licensed.
