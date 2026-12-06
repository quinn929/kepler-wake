# KEPLER WAKE (开普勒尾迹)

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/quinn929/kepler-wake/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/quinn929/kepler-wake/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Built for the [make.fun "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

A hard sci-fi telemetry space exploration & cartography game built with zero external dependencies, zero build steps, and pure Canvas 2D + Web Audio synthesis.

## Features

- **Procedural Deep-Sector Cartography**: Deterministic `Mulberry32` + 2D value-noise world generation across 3 escalating sectors (*Rim Belt*, *Crimson Nebula*, *Singularity Graveyard*).
- **Pre-baked Procedural Planets & Relics**: Offscreen canvas texture synthesis with terminator shading, atmospheric limb glow, tilted planetary rings, ancient monoliths, and derelict stations.
- **Inertial Flight & Active Sonar**: WASD/Arrow thruster physics, inertial damper (`Shift` / `B`), click-to-set autopilot waypoints, and active radar pulse (`Space`) revealing hidden anomalies and hazards.
- **Orbital Encounters**: Enter a body's gravity ring (`E` or auto-prompt) for 3-choice risk/reward expeditions, hull repairs, hydrogen skimming, and relic decoding.
- **Ship Engineering & Codex**: Upgrade Engines, Radar, Hull Armor, and Refinery using salvaged Alloys & Alien Samples, and browse the full Discovery Log & Codex (`Tab` or `U`).
- **Procedural Web Audio**: Real-time `AudioContext` thruster noise, sonar ping, FM encounter pad, discovery chimes, hull impact, and warp jump synthesis.

## Run Locally

```sh
node serve.ts
# Open http://localhost:8080
```

Deterministic showcase states for inspection:
- `?shot=title&seed=1`
- `?shot=explore&seed=1`
- `?shot=encounter&seed=1`
- `?shot=upgrades&seed=1`

## Build Dossier

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](./LICENSE).
