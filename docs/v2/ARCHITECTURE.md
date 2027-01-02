# v2.1 · Runtime contracts and migration checklist

[Plan and eight prompts](../../PLAN.md) · [Audit](AUDIT.md) · [Story ledger](CAMPAIGN.md)

## One owner per responsibility

| Owner under `src/` | Contract |
| --- | --- |
| `main.js`, `core/session.js` | One route selection, one RAF, one active session. Deploy, invalidate stale async work, dispose, retry, switch languages and handle pause. Use the same route decision for storage and actor loading. |
| `core/mission.js`, `core/simulation.js` | One current mission with owned parts. Bounded 60 Hz district steps, one input sample per rendered frame, consume taps once. Stop remaining steps on pause, transition or death. Resolve damage and interruption before goal completion. |
| `legacy/{mission,saveRules}.js`, `levels/index.js`, `content/story.js` | Freeze classic behavior, chapter decisions and old validation while retaining the original entry. The new graph never derives progression from these numeric IDs. |
| `core/{saveService,saveMigration,campaignProgress,campaign}.js` | Storage boundary, pure read/import validation, pure campaign transitions, shared profile and classic adapter respectively. Only saveService accesses localStorage. |
| `content/v2/{chapters,tokens,recaps,en,bn}.js` | Stable IDs, prerequisites, map nodes, log type, text keys, recap bullets and complete language data. Keep transcript strings outside save records and DOM templates. Merge with existing dictionaries via `core/i18n.js`. |
| `world/{registry,stream,chunk,surfaces,landmarks}.js`, `world/districts/{q1,b1,a1,f1,g1}.js` | Lightweight metadata and lazy factories, transition owner, owned scene resources, queryable layers, reusable silhouettes, five authored play spaces. `levels/scenery.js` retains shared instancing. |
| `assets/{modelManifest,modelCache}.js`, `entities/{actorView,animation,scarf}.js` | Case-sensitive GLBs, shared templates, clips, individual skeletons, collar and equipment sockets. No UI image is loaded through this pipeline. |
| `entities/{player,movement,rope,ropeMotion,ropeView,combat,keeper,keeperAbilities,enemies}.js` | Move and fight, evaluate rope states, follow the companion route and coordinate foes. `entities/foes/{shieldBearer,climber,warden}.js` owns enemy-specific behavior. `world/destruction.js` applies structural changes once. |
| `story/{director,locks,quay,ward,extraction,archives,foundry,gate}.js` | Consume mission events, enforce objective prerequisites, publish stable consequences. UI never grants a reward. |
| `assets/uiManifest.js`, `ui/{artSlot,portraits,dialogue,hud,choices,tacticalMap,recap,ending,pause,prepScreen}.js` | Resolve optional images and present state. Live lines never capture movement. Decision, map, pause and recap clear inputs and restore their parent phase. |

## Art that fits in memory

Use [VISUALS.md](VISUALS.md) for the seven reference descriptions, rig scale, camera compositions, HUD states and visual review. Character sheets guide model fitting. The existing WebPs remain the runtime image set.

All paths below are relative to `public/assets/ui/`. At runtime resolve against Vite's base URL plus `assets/ui/`. The ignored CSV is evidence for planning, never a runtime or CI dependency.

| Purpose | Exact files | Request trigger |
| --- | --- | --- |
| Chapter opener and recap | `cards/c{1,2,3,4,5}.webp` | Explicit Play/Continue into a relevant opening, or that recap becoming visible. Returning to a pending recap on boot first shows a text-only Continue. |
| V | `cutins/v/{neutral,alert,relieved}.webp` | First visible line of that expression |
| K | `cutins/k/keeper_{neutral,alert,relieved}.webp` | First visible line of that expression |
| Human Archivist | `cutins/archivist/archivist_{suspicious,stern,grim}.webp` | Cut-cable intercept, direct interference or final threat, respectively |
| Selected record | `badges/log_{audio,ledger,terminal}.webp` | Open that log. Group 01/03 under audio, 02/04/06/08/09 under ledger and 05/07/10/11 under terminal. Preserve the actual log names. |

1. Import strings and metadata only. No HTML preload, hidden image, CSS background URL, eager glob, service-worker precache, decode loop or speculative prefetch. Do not rely on `loading=lazy` alone. Explicitly mount one image after the relevant state becomes visible. Show text immediately. Keep fixed aspect ratios and text separate, with a small portrait slot and card contained within safe bounds.
2. One owner and generation ID per visible request. Clear stale callbacks and detach the old image before a replacement. Ignore a late result after skip, retry, pause, language switch or district change. Leave the localized speaker/text available after a 404 or decode error. Use decorative empty alt text when the adjacent DOM supplies the meaning. No large crossfade surfaces.
3. A 960×540 card costs about 1.98 MiB at RGBA8, a portrait 0.39 MiB and a badge 0.0625 MiB. All seventeen would total about 13.6 MiB before browser copies. Bound the live slot to one image and about 2 MiB of source pixels. The browser controls decode caches. These estimates are neither measured VRAM nor a guarantee of immediate reclamation. Check Network, DOM references and resource trends separately. Estimate GPU texture memory by dimensions, bytes per pixel, actual compression and mip levels (roughly ×4/3 for a full uncompressed chain).
4. Use GLTFLoader, SkeletonUtils.clone and AnimationMixer. Parameterize the currently V-only actor name, cape and collar checks per role. Hide V's cape, keep the calibrated chest socket and reset scarf on warp. K needs a key socket, a guard needs a separately targetable plate, the Warden needs removable armor. Share the two clip packs and unload their mannequins. Drive missing actions with short bone poses if necessary. Track per-instance material ownership, skeletons and mixer cleanup. Dispose shared images only at last release.
5. For rehearsal only, prototype K from the unhelmeted Knight if it reads well, otherwise a muted Rogue instance with a distinctive jacket and brass key. Use Ranger with a separate authored plate for the guard and a scaled armored Knight with distinct jointed plates for the Warden. Keep all bodies rigged. No missing URL probes. If supplied and approved, replacements use `public/models/{keeper,climber,golem,shield,actions}.glb` individually, with the manifest and asset tests updated in the relevant phase. Obtain approval for reused final designs or mark art provisional. Check rights before publishing.

## District and input contracts

- Registry order is `01/quay/q1`, `02/ward/b1`, `03/archives/a1`, `04/foundry/f1`, `05/gate/g1`. Each has local node IDs, spawn surfaces, safe return and K route, walk layers, blockers, vantage, memory, enemies, locks, anchor transforms and story triggers. Validate a single transform for drawing, collision, LOS, map and pathfinding. Unreleased metadata cannot unlock a chapter.
- Stage only a lightweight adjacent bridge or gate. The shell has no live AI, collision, rewards or sockets. On transfer require K regroup and stable support. Cancel live rope and stale pointers. Never transfer mid-channel, fight resolution or modal. Validate destination metadata, save the safe boundary, release the old full district and then build the next behind the shell. Rebind camera, scarf, routes, AI and map before resuming. Dispose the incoming shell before preparing another.
- Stamp requests with a generation. On failure, release partial handles and restore the last safe playable boundary with Retry. Never lose the first-clear receipt. On restart or return to prep cancel stale fetches where possible and release late handles after every await. Dispose owned geometries, textures, listeners, timers, targets and nav exactly once. Avoid freeing a cached shared material from `chunk.add`.
- Keep each pointer with its first owner until up/cancel. UI wins over look. Cancel queued taps on blur, phase change, pointer loss and rotation. Hints yield to attacks. A single safe speech lane queues displaced lines. Tactical map uses metadata and DOM/SVG, shows V/K, seals, known logs and vantages, conceals hidden finds, and pauses all clocks including abilities. Nested archive returns to the map without catch-up.
- Score authored sockets by camera visibility, reticle distance, direction, range and stable ID. Include overhead beams, reject through-wall targets. Revalidate the shown ID on action. Misses spend nothing. Swing constrains length, removes outward radial speed at tension and releases on a second press. Pull-Up sweeps feet and head to a supported landing. Yank rechecks line at impact, strips one plate or topples one pillar with one hit per victim. One successful airborne rescue Swing/Pull-Up is allowed even at empty gas. Indicate it on Rope. Only stable ground or respawn refreshes it.
- K waits under cover while V climbs, takes safe regroup links and never warps across a visible locked gate. Decisions can hide him or keep both together. If incapacitated, retry the last safe node without erasing evidence. He never earns logs on a partial channel. Keep existing prep slots and costs. Scout reveals the first patrol path, Engineer adds a marked anchor, Gas/Blade use existing modifiers. No purchase is required.

## Save migration checklist

- [ ] **Separate keys.** Preserve `tether_and_scarf_save` for classic v1/v2. On v2.1 read `tether_and_scarf_save_v3` first, version 3, `campaignId = memory-dam`, `importComplete = true`. No new version just for the v2.1 name. Freeze old rules in `src/legacy/saveRules.js`. Never let a v2.1 operation write or clear the classic key.
- [ ] **Import once.** Only absent v3 permits legacy import. Preview in memory, commit on first intentional save. Keep language, mute, supply, valid upgrades, ownership, loadout and stats. Store old decisions/clears as history. Preserve prior v3 `preview` and its outcome IDs, never promote those to evidence. New campaign starts with zero logs. Valid v3 wins even when classic later changes.
- [ ] **Repair the current normalizer first.** `normalizeCampaignSave` currently returns a fresh `campaign` even for a populated input. Replace this behavior with a validated round trip. Route rework writes around the classic `playableSave` preview overlay. Keep the reserved `q1.entry` ID. Explicitly map its old `q1.pier` spawn to a safe supported `q1.arrival` location. Test supported feet and an unobstructed K path. A fabricated `f4.unlock` still fails.
- [ ] **Validate each field.** Persist chapter, district, checkpoint, spawn surface and objective IDs plus `verifiedTokenIds`, `optionalMemoryIds`, `vantageIds`, `abilityMilestones`, `traversalChanges`, `decisions`, `firstClears`, `rewardFlags`, `pendingRecap` and `archivedRecaps`. Keep only legal reachable combinations. Derive counts and abilities. Distinguish the real 09 checkpoint from diagnostic 10. Do not save meshes, positions in flight, input, animation times, rendered copy or images.
- [ ] **Checkpoints.** Persist successful channels, safe regroup, ambush entry, each choice stage, essential traversal changes, bridge crossing, clears, diagnostic, paired verification, broadcast and ending. Restore the last consistent supported stage after death or a known invalid combination. Unknown future schema or unrecognized newer campaign content must remain untouched. Use a read-only notice if a downgraded client cannot interpret progress.
- [ ] **Atomic reward.** Apply each transition to a fresh snapshot. One `setItem` commits evidence, decision effects, first-clear flag, two shards on a first clear, pending recap and safe next destination together where applicable. Key receipts by deterministic campaign/chapter/event IDs. Retry the same failed event. A failed write leaves durable bytes and the prior checkpoint intact. Do not let a later language change erase a pending reward. Prevent double submit. Replay earlier chapters in an isolated attempt without regressing the main save.
- [ ] **Failures and reset.** Test blocked storage, quota, truncated JSON, missing keys, wrong campaign and newer schemas. Show localized session-only or Retry feedback. Never auto-overwrite unreadable bytes. Explicit confirmed reset can replace damaged known data with fresh v3, keeping import complete. Preserve unknown future data even on reset. Compare both keys before and after. Check post-reset reload never reimports legacy purchases.
- [ ] **Final rehearsal.** On one origin, switch EN↔BN mid-quest, reload before/after each cue, fail and retry extraction, reopen recaps, refresh after 11 but before broadcast and verify only one ending. Classic, preview and release routes must choose the intended service. A rollback must keep the safe v3 reader.

## Regression checklist by test file

Run `node --test` after every focused run. Keep the eight base files and all three v2 additions. When a rule changes, keep its legacy fixture and add a new positive fixture for the campaign.

| Test under `tests/` | Required additions or preserved checks |
| --- | --- |
| `save.test.js` | v1/v2 import, populated v3 round trip, invalid and supported checkpoint pairs, future and damaged bytes, blocked/quota, reset, language-only write |
| `campaign.test.js` | Legacy Market/Roof/Bridge, new 2→5→7→9→11 progression, no skipped prerequisite, spend once, duplicate retries, replay |
| `run.test.js` | Route and save pairing, one loop, input once, stale dispatch, death priority, no duplicate mission or listener after restart |
| `input.test.js` | Simultaneous move/look/action, no leaked cancelled tap, menu/rotation clearing, key equivalents and Dodge priority |
| `targeting.test.js` | Visible socket wins, overhead selection, tie order, owner death, occlusion and no spend on stale lock |
| `combat.test.js` | Arc and height, confirmed crit only, one victim hit, shield/flank, interruption, reduced motion |
| `keeper.test.js` | Classic orders stay classic. Cover, regroup, channel interruption, staged abilities and crossing recovery |
| `i18n.test.js` | Identical keys, placeholders, transcript and recap lengths, speaker labels, localized digits, settings and errors. Inspect rendered Bengali manually. |
| `assets.test.js` | v2 addition. Exact casing, required bones and clips, socket fit, independent poses, retry, shared disposal |
| `camera.test.js` | v2 addition. Framing, sweep, yaw, collision, actual pullback, reset and reduced motion |
| `surfaces.test.js` | v2 addition. Two levels at one XZ, stairs, wall, roof, fall, supported checkpoints and K reachability per district |
| `uiAssets.test.js`, `presentation.test.js` | 17 case-sensitive paths, dimensions, file sizes, no boot request via fake loader, stale decode and 404, warning priority. Confirm actual production requests in browser. |
| `rope.test.js`, `stream.test.js`, `map.test.js` | Motion determinism, rescue once, interruption, no stale owner, promotion rollback, pause and nested replay |
| `story.test.js`, `extraction.test.js`, `archives.test.js` | Eleven canonical facts, chapter hooks and recaps, all four combinations, caught recovery, Shield and Bridge-Hold |
| `warden.test.js`, `ending.test.js`, `release.test.js` | Two boss solutions, nine versus ten, exact eleven, broadcast order, final recap, default and fallback routes, dist inventory |

Node cannot establish real-device frame pacing, font legibility or browser network behavior. Use the production walkthrough and G1–G4 in PLAN.md for those gates.
