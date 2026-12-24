# Saltmere — The Lantern Coast

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/zhukaichen007/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/zhukaichen007/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Entered in the make.fun bounty [best-open-world-game-20261224-0000](https://make.fun/bounty/best-open-world-game-20261224-0000?ref=keen-badger-89-8798).

![Saltmere — crossing the sunwheat fields toward Aveline Windmill, quest tracker, compass and minimap in view](screenshots/1-cover.jpg)

An open-world island adventure in the browser. You are **Wick**, apprentice
lantern-keeper of Saltmere, and the festival of lanterns is three days off —
but Gullwatch lamp is dark, the sea-beacon is cold, a fisher is stranded in
the marsh, and nobody has lit the summit beacon in years. Cross the whole
island **on foot, by pony cart and by sail**, follow the six-quest chain from
Brinehaven Village to Mount Cinderpeak, and light every beacon on the coast.
Everything — art, names, music and sound — is original and generated in code:
no image or audio files, no libraries, no network requests. It plays offline
in desktop Chrome straight from `game/index.html`.

## The island

- **One continuous world, ~4×5 screens** — a hand-shaped island with a ragged
  coastline, Lake Lumen and its waterfall, a river with two wooden bridges,
  sunwheat field patchwork, emberpine forest, Mirror Marsh pools, beaches,
  and the snow-capped shoulder of Mount Cinderpeak. Terrain is painted from
  biome/elevation rules, so the map always matches the ground.
- **13 named landmarks** that pull you forward from afar: Brinehaven Village,
  Gullwatch Lighthouse (with a rotating beam once lit), Aveline Windmill with
  turning sails, Cartwright's Rest, Emberpine Shrine, the Ruins of Old
  Saltmere, Mirror Marsh, Tidebreak Harbor with its swaying crane, Frostbell
  Chapel, Lake Lumen, Mount Cinderpeak, Beacon Isle and Gull Rock. Reaching
  one names it on your map and in your journal.
- **A real road network** — twelve named roads and trails link the landmarks.
  Roads are faster underfoot, the cart flies on them, and the parchment map
  draws every route.
- **A living coast** — a full day/night cycle with dawn and dusk tints, stars,
  fireflies, drifting cloud shadows, birds, petals, passing rain showers,
  chimney smoke, and villagers who stroll, greet you and gossip.

## The journey

- **Six chained quests** carry you across the whole island: deliver the
  elder's parcel, gather sunwheat for the miller, light Gullwatch, rescue
  Bram from Mirror Marsh (he follows you home), sail east to light the
  sea-beacon, then climb Cinderpeak for the festival ending — with dialogue,
  coin rewards and a statistics screen.
- **Vehicles** — board either sailboat at the docks (momentum, slow stately
  turns, wake, full sail on Shift, land on any pale shore) or drive Old Tam's
  pony cart (quick on roads, bumpy off them). The world can be crossed both
  ways; Beacon Isle is reachable only by boat.
- **Navigation** — a parchment full map (**M**) with roads, discovered and
  undiscovered landmarks, your boats and cart, and an animated route line to
  the objective; a round minimap, a compass strip with quest bearing and
  distance, an edge-of-screen objective arrow, and a quest tracker.
- **Discovery** — 30 golden glow-shells hide along the beaches; every ten
  grows your stamina. Sprinting, marsh mud and mountain slopes all shape how
  a route feels.
- **Sound** — all synthesised live with WebAudio: a slow coastal pad, surf
  that swells near the shore, wind on the heights, footsteps, boat creaks,
  cart rattle, bells and chimes. **N** mutes.

## Controls

| Input | Action |
| --- | --- |
| W A S D / arrow keys | walk, sail, drive |
| Shift (hold) | sprint (stamina) / full sail |
| E / Space / mouse click | talk, board, light a beacon, advance dialogue |
| M / Tab | island map |
| Mouse | camera lean, buttons |
| H | help |
| Esc / P | pause |
| N | mute |

## Source layout

Plain static files under `game/`, ES modules, one clear job per file:
`config.js` (constants, shared state, noise), `world-data.js` (landmarks,
roads, people), `terrain.js` (coastline, biomes, ground painting, scatter),
`input.js`, `audio.js` (synthesised ambience and effects), `player.js`
(weighted movement and the character painter), `vehicles.js` (boats and
cart), `landmarks.js` (building painters), `npcs.js`, `quests.js` (the quest
chain and dialogue), `map-screen.js` (map, minimap, compass), `hud.js`
(HUD and screens), `main.js` (loop, camera, weather, discovery, rendering).

Run locally with `node serve.ts` and open http://localhost:8080, or open
`game/index.html` directly. `node main.ts` with `MAKEFUN_OUTPUT_DIR` set
copies `game/` and `screenshots/` to the output directory and writes
`dossier.json`.
