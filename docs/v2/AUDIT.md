# v2 baseline audit

[Roadmap](../../PLAN.md) · [Architecture](ARCHITECTURE.md) · [Campaign](CAMPAIGN.md)

Inspected GitHub `main` at [bab2221](https://github.com/A-rahim1/tether-and-scarf/commit/bab2221eaacd4f6dd2331840485b06f43294f02f), after the three-chapter rebuild and GLB upload. Findings describe this revision. The older prototype audit and ten-chapter roadmap are historical. The v2 work begins on `rework/v2`.

## Gap analysis against the directive

| Area | Working foundations | Missing behavior and migration risks |
| --- | --- | --- |
| A · Story | `src/levels/index.js` registers three synchronous builders. `src/content/story.js` has Market, Roof and Bridge openings, clues, closings and one decision per chapter. `campaign.js` awards first clears once. EN/BN, language switching, number formatting, dialogue replay and the local Bengali font work. | The existing plot and chapter IDs conflict with the new basin story. `main.js` enters NARRATIVE for lines and `ui/dialogue.js` uses a modal. The new story needs K-only log collection, two extraction choices, local retry, next-chapter evidence, compact live portraits and five persistent recaps. `saveService.js` already writes schema **2**, caps progress at 3 and reads the old story for decision validation. Replacing story data first can corrupt progress or throw on load. |
| B · Actors | `entities/characterModels.js` builds procedural bodies, `enemies.js` builds enemy meshes and `scarf.js` consumes a collar object's world transform. Five GLBs are present. | No game import of GLTFLoader or AnimationMixer. The files need a model registry, independent skeletons, clips, sockets and lifetime management. The existing disposal helper assumes ownership that shared GLB resources cannot grant per instance. See the inventory below. |
| C · World and view | `renderer.js` provides sky, fog, bounded lead, palette presets, quality profiles and screen projection. District 1 has a height function, and later builders include a high anchor and a moving bridge. `mission.js` can dispose a mission and reject some stale callbacks. | Fixed camera offset (0,16.5,20.5), no free look. The small bounded levels rely mostly on XZ checks. District 2's high point is a position test, with no general standable roof system. `start` destroys the previous mission before constructing a whole level. Need multiple floors per XZ, navigable lanes for K, partial neighbor loading, transfer rollback and a map. |
| D · Controls and rope | `input.js` queues taps, tracks pointers and clears stale inputs. `targeting.js` includes visibility, stable IDs and facing bias. `player.js` supports release, limited momentum, refreshed weak points and chained locks. `main.js` subdivides variable frame time to at most 1/60 s per step. | Current tether steers velocity at a point for up to 0.55 s. Its rendered line supplies no tension. Planar distance filtering rejects overhead locks. Q, R, posture, cover and clue interactions compete with the new scheme. Need camera-space aim, distinct Swing/Pull-Up/Yank, swept steps, Dodge and a single visible emergency re-latch. |
| E · Encounters | `combat.js` handles attack windows and damage, `navigation.js` offers obstacle avoidance and `keeper.js` supports channel interruption. Bell placement can Mark an enemy. Sentinel and Hunter behaviors already exist. | Mark is tied to Market cover. Existing bridge charge is a mission-specific condition. Add independent Mark, Shield and Bridge-Hold, structural weak points, detachable armor, a climbing threat, stealth detection and the Foundry Warden. Every chapter needs two viable solutions, a high goal and an optional memory. |
| UI across A–E | `index.html` mounts touch controls, `ui/hud.js` has mobile rules, `pause.js` and `prepScreen.js` handle menus. | At 740×320 both languages show stats, objective, order, cover information, sound, pause, a hint and large actions at once. The hint and cover panel occupy play space. The sample showed crowding, not a universal overlap across devices. Separate absolute positions for prompts, toast, clue and actions offer no guarantee against collisions. Replace them with one layout and explicit priority. |

## GLB inventory from the binary headers and glTF JSON

All paths are case sensitive under `public/models/`. The spelling change in `bab2221` already renamed `Vangaurd.glb` to `vanguard.glb`. The canonical ID is `vanguard`. Resolve a legacy import through an explicit alias at manifest generation if needed. Serve one physical file on this branch.

| Filename | Bytes | Meshes / clips | Actual contents and next check |
| --- | ---: | --- | --- |
| `vanguard.glb` | 409,188 | 7 / 0 | Rogue body and cape. Validate scarf clearance, coverage and weapon sockets. |
| `enemy_shield.glb` | 484,712 | 8 / 0 | Ranger body and quiver. No separately named shield node. Require a distinct shield attachment with its own hit volume before signing off stripping. |
| `Knight.glb` | 341,688 | 9 / 0 | Knight armor, cape and helmet. Candidate test rig pending art approval. |
| `Rig_Medium_General.glb` | 828,240 | 6 / 15 | Mannequin plus clips including Idle_A, Hit_A, Interact and Death_A. Load for animation data only. |
| `Rig_Medium_MovementBasic.glb` | 689,624 | 6 / 11 | Mannequin plus Running_A, Walking_A, Jump_Start, Jump_Idle and Jump_Land. Both packs include T-Pose. Namespace clips by pack. |

All five have one skin and the same 23 joint names. In an isolated Chromium page probe GLTFLoader parsed all five, all animation track target names matched the three actor hierarchies, and mixing Idle_A, Running_A and Jump_Land moved each head. The probe imported Three.js separately from Vite's app bundle, producing a multiple-instance warning. Use a single app import graph in production. This check covers binding only. Foot sliding, mesh penetration, facing, equipment, scaling, action timing and mobile cost require a rendered actor review.

There is a `head` and `chest` bone but no named neck. The raw rig also exposes `handslot.l` and `handslot.r`. Verify sanitized names on load. No dedicated `keeper.glb`, portrait directory, Climber or Boss Golem file is tracked. No clearly labeled sword combo, dodge, rope or yank clips exist. Budget original animation work or authored skeletal poses. The repository contains the Bengali font license. Document model and portrait provenance and redistribution terms before shipping.

## Baseline verification

- Clean dependency install from lockfile, `node --test` and `npm run build` succeeded. All **41 tests across eight files** passed with zero skips. Vite 8.4.6 transformed 41 modules. JS measured 677.85 kB minified, 180.34 kB gzip, with the existing >500 kB chunk warning. Static GLB transfers are separate from JS weight.
- Ran the Vite app in headless Chromium using software WebGL, touch emulation and a 740×320 landscape viewport. Started a fresh session in each language, deployed through the opening dialogue and selected stall cover. Both reached live gameplay. This is a smoke check, not a physical-device FPS result or a full playthrough.
- `package.json` provides dev, build and preview. Use Node's test runner directly. Browser layout, actual GLB animation, streaming, Android frame times and the five-chapter story require new coverage.

| Existing test under `tests/` | Cases | Preserve or deliberately translate |
| --- | ---: | --- |
| `campaign.test.js` | 4 | First clear, slot ownership and reload. Freeze old roof/bridge fixtures until the replacement chapters cover their decision and retry invariants. |
| `combat.test.js` | 5 | Arc, height, one hit, armor, interruption, 30/60 timing. Exercise Mark independently of the bell. |
| `i18n.test.js` | 2 | Key and named-variable parity, document language and digits. Add content references and real clipping checks. |
| `input.test.js` | 6 | Tap buffering, repeat, blur and same-frame intent. Port posture stress to Dodge and simultaneous look. |
| `keeper.test.js` | 4 | Paths, interruption, recovery and channel commitments. Replace fixture-specific placement with cover and hold behavior. |
| `run.test.js` | 6 | Clock, death precedence, kills, door timing and ten clean switches. Extend disposal checks to partial loads. |
| `save.test.js` | 5 | v1, malformed, future, quota, blocked access, validation. Update future-version fixture when schema 3 lands. |
| `targeting.test.js` | 9 | Direction, gas, missed hits, ID refresh, lock ties, release, obstacle and rate checks. Move old zip expectations to legacy fixtures while adding rope assertions. |

Retain the guarantees behind these cases even when a v2 rule intentionally replaces an old assertion. A passing count alone cannot establish behavioral parity.
