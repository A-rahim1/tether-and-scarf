# v2 architecture and migration

[Roadmap and PR order](../../PLAN.md) · [Baseline audit](AUDIT.md) · [Campaign contract](CAMPAIGN.md)

Proposed boundaries for vanilla JavaScript ES modules. Each path below is relative to the repository. Existing paths are retained or adapted. New paths describe future implementation. Braces expand to the individual named files. Keep the dependency direction from app wiring to services and pure rules. World and story logic emit IDs and outcomes. UI and audio consume them. Meshes and translated strings never decide mission success.

## File ownership

| Path | Action and interface |
| --- | --- |
| `src/main.js` | Shrink to boot, dependency wiring, resize/visibility and one requestAnimationFrame. Pass the selected campaign to the session. No chapter switches or district-specific events here. |
| `src/core/session.js` | Add. Own deployment, active checkpoint, saves, replay, retry and phase transitions. Select legacy or rework once at boot during migration. |
| `src/core/simulation.js` | Add. Drive bounded fixed steps and resolve inputs, movement, combat, K, objectives and a single outcome. Consume each queued action once. Present interpolated transforms after steps. |
| `src/core/state.js` | Extend phases for loading, live play, map, choice, pause, recap, results and ending. Keep active clock and lethal-tie rule. Separate gate animation from chapter completion. |
| `src/core/mission.js` | Extract old level-specific logic to `src/legacy/mission.js` while still selectable. V2 composes a chapter director, persistent V/K and stream, with generation-checked start/stop. |
| `src/core/campaign.js` | Reuse equip, eligibility and first-clear logic. Route v2 decisions by chapter and decision ID. Resolve only published chapters, handle a temporary end-of-content and resume pending recaps. |
| `src/core/saveService.js` | Keep the sole storage boundary, error semantics, settings and reset protection. Delegate schema conversion to new `src/core/saveMigration.js`. Keep v1 and v2 fixtures independent of live story imports. |
| `src/core/i18n.js`, `src/content/{en,bn}.js` | Keep translation, Bengali numerals, named variables and document language. Compose new story/UI keys from `src/content/v2/{en,bn}.js`. Preserve `public/fonts/NotoSansBengali.woff2` and `public/fonts/OFL.txt`. |
| `src/core/audio.js`, `src/core/fx.js`, `src/core/quality.js` | Reuse gesture unlock, mute, pooled bursts and low/standard profiles. Add event-specific cues for latch, tension, snap, scan and paired relay. Keep a visual counterpart for critical sounds. |
| `src/content/loadouts.js`, `src/entities/squad.js` | Preserve ownership records. Existing optional support cannot replace K, collect logs, bypass stealth or add a command. Leave squad visuals in legacy mode until explicitly art-ready. |
| `src/content/story.js`, `src/levels/index.js`, `src/levels/district{01,02,03}.js` | Keep as old fixtures during cutover. Remove their production imports after the five chapters and migration tests pass. Never renumber the Market as the Quay. |
| `src/content/v2/chapters.js` | Add. Register stable chapter IDs, districts, required logs, vantage, optional memory, encounter alternatives, entry answer, exit cue, recap and published flag. No mesh imports. |
| `src/content/v2/tokens.js`, `src/content/v2/recaps.js` | Add. Immutable 01–11 ledger, owner, lock IDs, portrait line keys, chapter recap bullet keys and explicit evidence IDs for completeness tests. |
| `src/story/director.js`, `src/story/locks.js` | Add. Director advances objective events once per checkpoint and orders cues. Locks validate K's presence, channel duration, interruption, signature and chapter gates. |
| `src/story/{quay,belltower,archives,foundry,memoryGate}.js` | Add individually. Local objective sequences only. `src/story/extraction.js` owns Chapter 2 sweep, cover, decisions and caught reset. `src/story/finale.js` owns signal discrepancy, pairing, broadcast and drainage. |
| `src/assets/modelManifest.js` | Add. Stable actor IDs → exact case-sensitive asset names, rig and clip maps, scale, forward axis, socket calibration and optional attachments. Resolve URLs from Vite's base path. |
| `src/assets/modelCache.js` | Add. One GLTFLoader, shared in-flight loads by URL, reference-counted templates and clip packs, retry after error. Return an owned handle with idempotent release. |
| `src/entities/actorView.js`, `src/entities/animation.js` | Add. Clone skinned templates with SkeletonUtils.clone, attach sockets and provide root, collar, update, reset and dispose. Map semantic motion states to namespaced clips with AnimationMixer crossfades. |
| `src/entities/characterModels.js`, `src/entities/scarf.js` | Keep old body constructors legacy-only. Extract lightweight contact shadows to `src/entities/contactShadow.js`. Retain scarf strip simulation, sample a neck socket after animation and world matrix updates. Reset on teleport. |
| `src/entities/player.js`, `src/entities/movement.js` | Adapt player as coordinator. Add camera-relative motion, step/hop, dodge, landing, hazard recovery and swept collision in movement. Authoritative motion drives the rig. |
| `src/core/input.js`, `src/core/targeting.js` | Keep tap queue, dead zone, cancellation, stable IDs and lock hysteresis. Route joystick, drag and actions by pointer owner. Score projected visible, reachable sockets by reticle distance, depth and current intent. |
| `src/entities/rope.js`, `src/entities/ropeMotion.js`, `src/entities/ropeView.js` | Add state and resource ownership, pure per-step constraints and collision-safe movement, then reusable line and cues. Camera reads a bounded event, never the raw velocity vector. |
| `src/entities/combat.js`, `src/entities/enemies.js` | Keep shared hits, invulnerability checks, contact windows, death, telegraphs and knockback. Spawn data-driven archetypes using actor views. |
| `src/entities/foes/{shieldBearer,climber,golem}.js` | Add guard shield state, Climber/Sentinel surface pursuit and Warden phases. `src/world/destruction.js` applies authored pillar sweeps, cover and nav changes exactly once. |
| `src/entities/keeper.js`, `src/entities/keeperAbilities.js` | Retain follow, safe hold, interrupted channels and recovery. Add contextual Mark, Shield and Bridge-Hold with explicit unlock, trigger, duration, release and cue. K's physical presence is required. |
| `src/core/navigation.js`, `src/world/surfaces.js` | Extend walkers to connected surface nodes. New surfaces module answers support below a capsule, clearance, sweep, line of sight and safe landing. Share surface IDs across navigation and rope. |
| `src/core/renderer.js`, `src/core/chaseCamera.js`, `src/levels/scenery.js` | Keep persistent renderer, sky and light profiles. Extract camera rig and obstacle test. Extend reusable scenery with instanced trees, weathered industrial relics, variable roofs and distant walls. |
| `src/world/registry.js`, `src/world/stream.js` | Add metadata and explicit dynamic import functions per district. Stream owns the two resident chunks, boundary transitions, load cancellation and resource release. |
| `src/world/chunk.js`, `src/world/connectors.js` | Add authored-data validator and common builder. Connectors supply the immediate neighbor's gate/bridge shell and traversal handoff. No second active combat simulation. |
| `src/world/districts/{q1,q2,q3,q4}.js` | Add Pier Steps, Bell Scaffold, Drydock and Quay Gate independently. Each exports authored data and any small local build hook. |
| `src/world/districts/{b1,b2,b3,b4}.js` | Add Cut Cable, Western Signs, Flooded Vault and Ward Gate. |
| `src/world/districts/{a1,a2,a3,a4}.js` | Add Directorate Terminal, Record Hall, Steam Galleries and Lowering Span. |
| `src/world/districts/{f1,f2,f3,f4}.js` | Add Casting Yard, Plate Mill, Crane Deck and Viaduct. |
| `src/world/districts/{g1,g2,g3,g4}.js` | Add Thread Diagnostic, Sinking Causeway, Broken Arches and Dam Console. |
| `index.html`, `src/ui/layout.css`, `src/ui/hud.js` | Replace scattered control positioning with one CSS grid and safe-area variables. HUD binds live stats, reticle, Rope state, action labels and map access. Keep controls localized. |
| `src/ui/dialogue.js`, `src/ui/portraits.js` | Preserve line queue, speaker, skip and replay concepts. New compact DOM portrait renderer from `public/portraits/` with localized speaker-only fallback. Remove modal completion dependencies for live lines. |
| `src/ui/{choices,pause,prepScreen}.js` | Adapt to two independent decisions, checkpoint restart, language, audio, recap replay, next playable chapter and retry-save. |
| `src/ui/tacticalMap.js`, `src/ui/recap.js`, `src/ui/ending.js` | Add paused diagram, reusable one-card recap and quiet upper-wall close. Use DOM text and a 2D map built from metadata. No second WebGL renderer. |

Keep Vite, Three.js, npm lockfile and existing testing tools. Use Three.js addons from the installed package. No dependency change is required for this design.

## Migration boundaries

### A. Separate game revision from save version

1. Ship the rework behind a temporary development entry such as `?rework=2`. Keep existing launch behavior while building the slice. First isolate classic decisions and chapter validation in `src/legacy/saveRules.js` with fixtures. Route legacy behavior through a common boot boundary. No simultaneous mission loops.
2. **Proposed safe rollout:** keep `tether_and_scarf_save` as the untouched legacy source during dual-run testing. Only `saveService.js` may read it. In rework mode prefer a separate `tether_and_scarf_save_v3` record with schema 3 and campaign ID `memory-dam`. If absent, inspect v1 or v2, normalize using frozen rules and preview the import in memory. Write on the first intentional save. A valid v3 record always wins. This preserves rollback even for old clients. No automatic deletion.
3. Carry language, mute, balances, owned equipment, valid base levels and historical stats. Preserve old completion and decisions as legacy history. Begin a new Quay campaign at zero logs. Never convert an old chapter clear to evidence or award an automatic payout. Explicit new-game reset writes a fresh v3 record with import complete so old purchases cannot silently reappear.
4. Store stable chapter and district IDs, checkpoint ID, spawn surface, objective stage, verified token IDs, optional memories, vantage visits, ability milestones, traversal changes, scoped decisions, first clears, reward flags and pending/archived recaps. Persist safe checkpoints at channel success, decision commit, ambush entry, crossing and chapter clear. Rebuild live objects from authored IDs. Exclude transient pointers, raw physics, mixers, timers, mesh IDs and precise airborne coordinates.
5. Validate unique known IDs and prerequisites, including reachability in the currently shipped registry. Derive counts, unlocked chapters and abilities from validated milestones. Handle an incomplete release by resuming the latest safe playable checkpoint. Protect unknown future formats, malformed records and disabled storage from overwrites. Show localized session-only or retry feedback. On quota failure retain the old durable checkpoint and one pending transaction. Persist completion, award, recap and next chapter together. Retry by stable event ID. Replaying an earlier chapter uses a separate attempt and cannot regress campaign progress.
6. During development compare legacy and rework in separate browser profiles. At cutover remove the temporary switch and legacy production dependencies, retain read-only import and migration fixtures. Keep the v3 key stable across a game title change.

### B. Asset readiness

- Register `vanguard.glb` and `enemy_shield.glb` now in the proposed manifest. Treat `Vangaurd.glb` as an import alias only. Use `Rig_Medium_General.glb` and `Rig_Medium_MovementBasic.glb` for clips and discard their source mannequin render objects. Verify foot height, facing and track paths after GLTFLoader name normalization. Blend locomotion from actual speed. Strip unwanted root translation to prevent double movement.
- Desired additions under `public/models/` are `keeper.glb`, `climber.glb`, `golem.glb` and, if separate, `shield.glb` and `actions.glb`. Validate a brass necklace, hand attachments and visible breakable armor. Use existing rigged GLBs with distinctive scale or tint only for development if missing art blocks mechanics. Give K a recognizable silhouette. Fail a production readiness check for unapproved stand-ins. Show a retryable loading screen if an essential file fails. Do not restore stacked boxes.
- Prefer an authored neck marker. Otherwise attach a named socket near the base of `head` relative to `chest`, calibrated to V's collar in bind pose. Pass that Object3D to `scarf.js`. Inspect idle, leap, crouch, rope and landing from multiple angles. Ensure a cape cannot obscure the scarf. Each actor has a unique mixer and skeleton. Stop actions and uncache the root before releasing the instance. Free shared geometry, materials and image textures only at final release.
- Adopt `public/portraits/{vanguard,keeper,archivist}.webp` as proposed filenames; adapt the manifest to actual supplied names. Use compact, pre-sized 2D cut-ins. Missing optional art retains readable localized lines. Review rights and provenance before release.

### C. Stream exactly one district plus one adjoining connector

A district is a 3–4 minute region. A chapter is a sequence of these regions. The global registry holds only IDs, map outlines, lane links, connector sockets, spawn/checkpoint IDs, asset keys and import functions. A district module defines local coordinates, surfaces, blocking volumes, branch/beam anchors, standable ledges, safe K routes, fall recovery, trees, relics, locks, hints, destructibles, patrols, trigger volumes and outgoing connector transform. Use stable IDs qualified by district. Record one world transform for rendering, collision, anchors, map and pathfinding.

| Step | Stream behavior | Invariant / recovery |
| --- | --- | --- |
| Start | Load the active district and essential actors. Prepare only the immediately adjoining gate or bridge as a light shell. | One active AI and collision owner. Shell carries no enemies, rewards or invisible target sockets. |
| Approach | Resolve branch from the actual exit, prefetch its module and assets under an epoch and request ID. Replace an obsolete shell before preparing another. | Cached source data may be staged. Never mount a third playable group. Missing loads keep the current district playable with Retry. |
| Cross | Wait for K or an authored regroup, detach old ropes safely, clear stale locks and input, and checkpoint at the connector. Hold the camera on the bridge. | Require a valid supported spawn and connected path. No transfer during a channel, active yank, ambush or pause. |
| Promote | Validate the destination and reserve resources. Keep the connector visible, retire old active actors and geometry, then construct the new district behind the gate. Attach persistent V/K at destination sockets. | At most one full district and one shell. If construction fails, release partial handles, rebuild the last safe district from the checkpoint and offer retry. |
| Settle | Reindex surfaces, AI, interactables, map and current objective, reset camera/scarf, then enable simulation. Release the incoming connector before preparing the next one. | Returning through a supported exit reconstructs from saved flags. Never respawn a claimed log or consumed pillar. |
| Abort | On restart, exit, death or route reversal invalidate the epoch. Cancel fetches where possible. Check ownership again after every await and release any late handle. | One idempotent dispose path unregisters events, nav, targets, collision, FX, scene objects and asset references. Zero live chunks in Prep. |

Measure resource counts after warm-up and after 20 crossings, rapid restart and late responses. Shared sky, camera, sound and UI persist. Confirm cached handles return to a bounded plateau and GPU memory does not grow per crossing. Profile dynamic imports separately from decoded GPU assets.

### D. Four controls and camera

- Left joystick / WASD or arrows move camera-relative. Auto-step only over low obstacles with a supported destination and free overhead space. Never auto-hop a void. Right-side or open-sky drag owns yaw and limited pitch. Desktop uses mouse drag. The camera gesture and menu navigation are outside the four gameplay inputs.
- Rope on Shift/Space, Strike on E/J and Dodge on Q are proposed desktop bindings. Remove legacy cover and posture actions from the live HUD. K follows, hides, channels and regroups by context. Present explicit story decisions in paused choice panels. Auto-trigger nearby clues or use the paused map. No separate jump, interact or ability key.
- Assign each pointer one owner until cancel/up. Buttons, HUD and overlays win hit testing over look, then joystick, then free drag. Preserve steering while looking and pressing an action. Clear held state on blur, rotation, modal entry and resume.
- Interpret “1/3 hero height” as V occupying roughly one third of usable screen height in normal chase. Use actual projected feet-to-head bounds. Start with 28–36%, test both 16:9 and wide phones. Add small joystick lead, collision-safe boom shortening and damped pullback to include a boss or a large yank's impact area. Keep aim stable on release and honor reduced motion.
- Place stats and map in top corners, reticle at the aim point, thumb controls below and one shared message lane outside the reticle and dodge area. Warnings preempt portraits; queue and replay text. Live cut-ins do not consume gameplay pointers or pause combat. Use actual EN/BN text bounds, safe areas and at least 48 CSS px tap targets. Preserve a usable portrait fallback.
- Map tap or M dims and pauses simulation, input, AI, damage, physics, channels, mission clock and timed abilities. Display district lanes, current K and V, collected/missing tokens, Archive Seals and vantage status. Hide undiscovered secret locations. Read from state plus metadata, including unloaded areas. Nested recap returns to the map. Restore the prior phase on close, with no time catch-up or buffered action.

### E. Resolve one clear Rope intent

A socket declares ID, owner, mode, live transform, range, visibility volume, allowed approach, landing surface or effect ID and availability. Project curated sockets only. Reject behind-camera, occluded, invalid or out-of-range entries. Include directly overhead beams. Use screen distance, current look, intent, depth and stable IDs to resolve ties. Show the winning mode and highlight its target. Revalidate the displayed ID at press time. An invalid lock costs nothing.

| Mode | Action | Success and interruption |
| --- | --- | --- |
| Swing | Latch an arch, branch or beam. Integrate gravity, bounded tangential steering and rope length. Remove outward radial speed at tension. | Press Rope again to release with tangential momentum. Sweep collision each step. Break safely on blockage, lost owner or transition. |
| Pull-Up | Lock a marked lip with a valid standing polygon. Sweep toward a clearance point above the edge and settle inside the polygon. | Check headroom and feet throughout. Stand and walk on roofs, walls and towers. If blocked, release to safe motion with no wall clipping. |
| Yank | Lock a shield, armor plate, pillar cable or authored switch. Recheck distance and line at impact. | Strip the shield or play one authored toppling arc with a telegraphed swept hit area. Apply damage once per target, update nav/cover and remove the spent socket. Big effects request camera pullback. |
| Aerial rescue | While falling free after release or a missed ledge, show a distinct one-use Rope badge when an eligible Swing or Pull-Up target is in reach. | Proposed rule: one successful airborne re-latch per flight, usable even on empty gas. Consume on attachment only. A miss, wall brush, Dodge or pause cannot refresh it. Reset on a confirmed stable landing or checkpoint respawn. |

Use a 60 Hz fixed simulation with bounded catch-up, difficulty-independent collision, a short tap buffer and an interpolated camera. Dodge has a visible cooldown and a short invulnerability window. Strike preserves the existing confirmed-hit logic and limited momentum window. Specify cancellation order in tests, including simultaneous Rope and Dodge, death during a yank and K taking a hit at channel completion. Keep actual values in one tuning location and compare identical input traces at 30 and 60 rendered FPS.
