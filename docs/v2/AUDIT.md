# v2.1 · Verified starting point

[Roadmap](../../PLAN.md) · [Contracts and tests](ARCHITECTURE.md) · [Canon](CAMPAIGN.md)

## The asset branch and gameplay branch diverged

| Source | Evidence | Test and build result |
| --- | --- | --- |
| [chore/redmi14c-v2-1-plan at 5c52179](https://github.com/A-rahim1/tether-and-scarf/commit/5c521793d2cc0fea545b03bab2c35c3d5cefa43d) | Parent `2812732` was origin/main at inspection. Delta is .gitignore plus 17 images. The ZIP matches all 82 tracked files after path and line-ending normalization. | 41/41 in eight files. Vite entry JS 677.85 kB, gzip 180.34 kB. |
| [rework/v2 at 0a99317](https://github.com/A-rahim1/tether-and-scarf/commit/0a993171844c09248db2ea202e06d1c0238d1c00) | Through PR #10. Common ancestor `6b00ec6`. The integration brings 44 changed paths including session, v3, V, chase, Pier and three extra test files. | Tested with the staged art below. |
| Scratch combination of both tips | `git merge-tree --write-tree` returned a conflict-free tree `0903bbd22e4eea06f76ac7fd5c36b216a1a1def5`. A separate checkout of v2 with the ignore file and artwork from the asset branch reproduced the source. | 64/64 in eleven files. Entry JS 745.17 kB, gzip 200.21 kB. Async model cache 49.11 kB, gzip 14.90 kB. |

Both used Node 24.22.3, npm 11.19.1, `npm ci`, `node --test` and `npm run build` with Vite 8.4.6. Both builds passed with the entry chunk over 500 kB. The combined result is a planning experiment. No gameplay merge or device benchmark was performed on the owner's branches. Fetch again before implementation.

## What the newer code really does

- `src/main.js` and `src/core/session.js` gate both storage and Vanguard loading on `?rework=2`. The session still uses legacy campaign dispatch and a preview adapter. `core/mission.js` special-cases chapter 1 and marks a meeting at the Pier. Reaching that marker is the end of the demo.
- `core/saveMigration.js` defines a v3 shape but reconstructs an empty campaign during normalization. `core/campaign.js` overlays the preview on reads. The reserved Quay spawn ID differs from the actual surface ID. Add a positive campaign round-trip before writing any story progression.
- `world/districts/q1.js` contains real upper/lower surfaces, ground routing and sockets. K is a floating marker. The builder emits only the beam in its current anchor list. Pull-Up needs the roof socket too. The yank cue is a camera rehearsal. `entities/player.js` still uses a timed zip. The district step returns before classic combat in `core/simulation.js`.
- `levels/scenery.js` already instances shapes and draws sky. The new cards show architecture, atmospheric depth and geography missing from the basic Pier geometry. Improve silhouettes, water, light and landmarks in live 3D. Do not hide the problem behind chapter illustrations.
- The original eight test files remain relevant. The v2 branch adds `assets.test.js`, `camera.test.js` and `surfaces.test.js`. Production rendering, real touch and phone heat remain independent checks.

## Art verified from the supplied files

The Windows-style CSV's 17 exact paths and byte lengths match the branch and ZIP. Total **531,028 bytes (518.6 KiB)**. Five 960×540 cards, nine 320×320 portraits and three 128×128 badges. See [exact paths and mapping](ARCHITECTURE.md). The archived local masters were excluded from the upload. Their contents were not inspected or needed.

| Reference | Translate into the live scene |
| --- | --- |
| c1 · Quay | Stepped harbor, moorings, timber crane, clay roofs and a sea gate beyond blue-green water |
| c2 · Ward | Close bell silhouette, severed cable, brass controls and sunlit rooftops across a channel |
| c3 · Archives | Tall arched windows, shelves and iron galleries above flooded shadow, warm diagonal light |
| c4 · Foundry | Dark furnace frame opening onto a pale viaduct, orange coals and an armored silhouette |
| c5 · Gate | Open mountain horizon, paired wheels, white spillwater and light breaking through cloud |

The human antagonist's hood and illuminated eyes come from the cut-ins. Use them as a visor cue. K's key, V's crimson scarf and the Archivist's dark silhouette should remain readable at small sizes. The three pictures of each speaker are expression variants.

| GLB in `public/models/` | Bytes | Observed payload |
| --- | ---: | --- |
| `vanguard.glb` | 409,188 | Rigged Rogue with cape. v2 attaches a chest-relative neck socket. Filename already correct. |
| `enemy_shield.glb` | 484,712 | Ranger with quiver. No named detachable shield mesh. |
| `Knight.glb` | 341,688 | Knight with helmet, visor and cape. Only the capitalized name is present. |
| `Rig_Medium_General.glb` | 828,240 | 15 clips including idle, hit, interaction and death |
| `Rig_Medium_MovementBasic.glb` | 689,624 | 11 clips including walk, run and jump |

Five files total **2,753,452 bytes**. There is no dedicated Keeper, Climber, Golem, shield attachment or blade-combat pack. Do not make unavailable files a boot dependency. The role-specific rig reuse and fallback rules live in Architecture.
