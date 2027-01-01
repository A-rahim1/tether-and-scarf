# Tether & Scarf — master rebuild plan

**Status: planning only.** The working title may change. Start at rebuild Part 1 when the owner requests implementation. Read [AGENTS.md](AGENTS.md) for stack, setup and commands. The audited baseline is [ee6354b](https://github.com/A-rahim1/tether-and-scarf/commit/ee6354b6a31796cdacfd51859ad2cd96821434e2). All five parts below are new work. No earlier chat, image, or attachment is required to use this plan.

Each part starts from the previous playable checkpoint, adds one testable experience and ends with a working build. Run earlier acceptance checks again. Avoid introducing half-wired features that need the next part to run. If resuming after a gap, inspect the current tree and results before deciding what remains.

## 1. Core vision and decisions

Make a mobile-first, story-driven 3D action adventure about two people who keep saving each other. The Vanguard is a fast twin-blade fighter with a red scarf and a tether. The younger Keeper carries a Key Shard that connects him to memories he cannot fully explain. The player must decide where to place him, when to risk bringing him along, and how to use scarce support. His decisions and abilities should save the Vanguard as the story unfolds.

### Locked direction

- **Platform.** A lightweight browser game for mid-range Android Chrome and desktop. Vanilla JS modules, Vite, Three.js, Web Audio, versioned local saves. Keep packaging as an app, cloud sync and co-op outside this rebuild.
- **World.** Open views, sky, clouds, distant gates and legible routes. Preserve low-poly geometry, readable combat and an original world. Use the emotional themes of loyalty, inherited memory and sacrifice. Give all characters, powers, insignia, dialogue and locations original designs.
- **Characters.** A distinctive crimson scarf, believable proportions and movement. Aim for a subtle personal resemblance in the Vanguard. Choose a few recognizable hair, expression or posture cues with the owner before final modeling. Start with a generic stylized face. Keep any personal reference material private.
- **Interaction.** Left joystick or WASD/arrows. Grapple on Shift/Space, Strike on E/J, Keeper order on Q. Give touch the same actions. Keep three main action buttons and contextual interactions. Every district has a tactical problem, a relationship beat, a decision with a visible consequence and a closing discovery.
- **Story.** Combine The Last Promise with fragmented memories from the shard. Protection becomes reciprocal. The final power reveal changes how the player solves the last encounter. Plan for ten chapters and allow the registry to expand.
- **Language.** Full বাংলা / English choice including onboarding, intel, dialogue, controls, accessibility settings, consequences, errors, result screens and ending. The intended audience speaks Bangla first.

### Working defaults for the first playable slice

These carry forward the recommended combination. The precise art treatment, values, supporting cast, names and ending dialogue are proposals to judge in play. The owner has not supplied a final title, personal likeness references or a final chapter count.

| Area | Starting direction |
| --- | --- |
| World | **Crimson Dusk**. Low amber sun, peach sky, blue-slate shadows, terracotta awnings, cool cyan tether points. Use the scarf as the brightest moving red accent. Use shapes, borders and motion to distinguish danger from the scarf. |
| Combat | **Ink & Steel**. Crisp two-tone accents, white blade arcs, outlined target and high-contrast floor warnings. Keep decoration out of the attack area. |
| Memories | **Moonlit Ruins**. Silver key light, muted lilac clouds, indigo stone, cyan inscriptions. Reuse the district geometry and change lighting and props. Preserve warning visibility. |
| Camera | Perspective, near 40° vertical FOV. Try 40–45° downward pitch in combat and a lower, wider establishing view at overlooks. Stable north-up orientation during play. Keep the Vanguard, lock and nearby danger in frame. Limit look-ahead, allow reduced motion and avoid camera roll. |
| Movement | Responsive starts, stops and turns. A quick assisted zip with limited air steering, early release and chained grapples. Start with a 100–150 ms action buffer and roughly 0.6 s of post-release Momentum Crit eligibility. Tune by feel at 30 and 60 FPS. |
| Strike | Fast twin slashes, a short three-hit sequence, aerial finisher and interruptible Sentinel windup. Start with 40–60 ms of hit-stop on confirmed heavy hits. Show a small crit-ready cue, contact sparks and a distinct impact sound. |
| Companion | FOLLOW / HOLD with nearby safe placements. Show the destination before committing. Use pathfinding, danger warnings, contextual help and a later rescue ability. The Keeper remains vulnerable during a gate channel. |
| Preparation | One support slot and one equipment slot. Shards unlock options permanently. Equipping and retrying are free. Start with Scout vs Engineer and reinforced blades vs extra gas. Intel should explain why either option might matter. |
| HUD | Slim health and gas meters, persistent objective and Keeper status, a pause control, faint joystick and three thumb-sized actions. Keep shards in prep. Use at least 48 CSS px for primary touch targets and respect device safe areas. |

### Current prototype and risks

The working loop is Prep → District 1 → Debrief. The Outer Market Courtyard has two stone Sentinels, six pylons, three rubble piles, four braziers, a north gate, working purchases, SFX and local saves. The Keeper channels automatically for about 10.5 seconds, or 7.8 with Engineer. A victory pays two shards and returns to the same district. Death of either lead ends the run. Use this as a repeatable baseline.

| Baseline observation | Cause or consequence to address |
| --- | --- |
| Right + Grapple at spawn can fire left. The camera swings far outside the courtyard. | The lock uses prior facing. A direction vector is multiplied by speed before reuse for camera tilt. Keep aim, velocity and camera offsets independent. |
| Quick taps disappear, especially on slow frames. A crit miss can freeze the game. | Input polls the down state each frame and discards some actions during hit-stop. Crit feedback starts before contact. |
| The Keeper can stick on rubble. Gate progress can start well outside the drawn ring. | Direct pursuit and circular pushback provide no route. The gameplay radius and visual boundary disagree. |
| Scout can leave a zero-HP Sentinel active. The grapple can start at 9 gas despite an 18 cost. | Scout bypasses enemy death handling. Gas validation uses half the cost. Blade damage upgrades work, but durability counters are unused. |
| Results show 0:00. Gate opening is mostly hidden. Prep restarts the run. | Elapsed time is never incremented. Debrief preempts the door animation. Pause needs a separate state. |
| Narrow screens lose objective progress. Short landscape screens clip prep. | The HUD hides the center card at 520 px and below. A centered panel can overflow above the scroll area. |
| Retrying recreates enemies and squad. A removed shadow mode triggers a warning. | Track resource ownership and reuse or dispose on reset. Switch to a supported Three.js shadow type. |

The audited build resolved Vite 8.4.6 and Three.js 0.188.0, approximately 603 KB minified JS and 152 KB gzip. Vite warned about the large chunk. That is a comparison point, not a phone benchmark. Desktop Chromium with software WebGL and emulated touch verified the prototype flow. Physical Android performance is still unmeasured.

## 2. Target architecture and exact file map

Paths are relative to the repo root. Part numbers refer to first planned work. A path in a part's scope is an allowed edit, not a requirement to create churn. Files listed as new should have a working caller or a runnable test when added.

### Keep and refactor

| Existing paths | Responsibility |
| --- | --- |
| `package.json`, `package-lock.json`, `.gitignore` | Keep the npm workflow, versions and ignore rules through these parts. Resolve any future dependency change explicitly. |
| `index.html` | P1. Canvas, DOM mounts, viewport, accessible controls, safe areas and base layout. P4 adds font and document language integration. |
| `src/main.js` | P1. Composition, one loop, phase transitions, input → simulation → presentation. Delegate mission construction and campaign rules as they arrive. |
| `src/core/state.js`, `src/core/input.js` | P1. Runtime state, phase guards, reset, queued input and active pointer ownership. |
| `src/core/renderer.js`, `src/core/fx.js`, `src/core/audio.js` | Camera and render lifecycle in P1, scene profiles and effect reuse in P2, confirmed combat cues in P3. Keep the audio unlock gesture and mute behavior. |
| `src/core/saveService.js` | P4. Sole durable storage boundary, v1 migration, validation, failures and reset. |
| `src/entities/player.js`, `src/entities/keeper.js`, `src/entities/enemies.js`, `src/entities/squad.js` | P1. Correct the existing actors first. P2 separates meshes and poses. P3 adds combat and partner behavior. |
| `src/levels/index.js`, `src/levels/district01.js` | Keep the registry and first level playable. Rebuild the market art in P2. Add mission data and level-specific spawns in P3–4. |
| `src/ui/hud.js`, `src/ui/prepScreen.js` | P1. Live status, actions, scrollable prep and results. P4 adds equipment, objectives, choices and translated text. |
| `src/style.css`, `src/counter.js`, `src/assets/hero.png`, `src/assets/javascript.svg`, `src/assets/vite.svg`, `public/favicon.svg`, `public/icons.svg` | Leave the unused starter files alone. Current game CSS lives in HTML and UI modules. Avoid importing the starter stylesheet. Review these files separately when branding is chosen. |

### Add by responsibility

| First part | Exact new paths |
| --- | --- |
| P1 | `src/core/targeting.js`, `src/ui/pause.js`, `tests/input.test.js`, `tests/targeting.test.js`, `tests/run.test.js` |
| P2 | `src/core/quality.js`, `src/levels/scenery.js`, `src/entities/characterModels.js`, `src/entities/scarf.js` |
| P3 | `src/core/navigation.js`, `src/entities/combat.js`, `tests/combat.test.js`, `tests/keeper.test.js` |
| P4 | `src/core/campaign.js`, `src/core/mission.js`, `src/core/i18n.js`, `src/content/en.js`, `src/content/bn.js`, `src/content/story.js`, `src/content/loadouts.js`, `src/ui/dialogue.js`, `src/ui/choices.js`, `src/levels/district02.js`, `src/levels/district03.js`, `public/fonts/NotoSansBengali.woff2`, `public/fonts/OFL.txt`, `tests/save.test.js`, `tests/campaign.test.js`, `tests/i18n.test.js` |
| P5 | `src/levels/district04.js`, `src/levels/district05.js`, `src/levels/district06.js`, `src/levels/district07.js`, `src/levels/district08.js`, `src/levels/district09.js`, `src/levels/district10.js`, `src/entities/warden.js`, `src/ui/ending.js`, `tests/finale.test.js` |

### Interfaces to preserve

- **Input** supplies a normalized movement vector and queued, timestamped actions. One physical press can cause one action. Expire stale actions, retain short intentional presses during recovery, and clear everything on blur, pause or restart.
- **World** owns render resources and collision data. A district builder returns its group, bounds, spawns, obstacles with heights, valid anchors, objective areas, cover nodes, update and dispose. Keep active district geometry separate from the persistent renderer.
- **Simulation** owns health, cooldowns, targeting, hit resolution and outcomes. Use stable enemy IDs to refresh moving weak points. Emit one result per event for HUD, audio and FX. A dead entity cannot act or award another kill.
- **Campaign** owns unlocks, choices, equipped items and chapter progression. Mission state owns transient combat, channels and timers. Content refers to message IDs. Translations never determine rules. UI sends choices to the state owner and renders results.
- **Saves** keep the key `tether_and_scarf_save`. V1 includes version, updatedAt, districtIndex, highestDistrict, supplyShards, gasLevel/bladeLevel and companion flags inside upgrades, plus runsCompleted and sentinelsDefeated inside stats. V2 adds language, settings, unlocks, loadout, completed chapters, persistent decisions and a checkpoint. Keep migrations idempotent. Do not persist transient targets, timers or meshes.

## 3. Repeatable verification

### Commands for each part

Run `npm ci` on first setup, then from the project root run the following after every playable checkpoint. Use a second terminal for commands while preview is running. The Node tests are first added in Part 1.

```sh
node --test
npm run build
git diff --check
git status --short
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open http://127.0.0.1:4173/ . Build must exit successfully. Check that the expected tests ran, there are zero failures and the production console has no new runtime errors or rejected promises. Record build size and investigate growth or new warnings. Check for out-of-scope changes. For live development and Android access see AGENTS.md.

### Shared play and performance checks

1. **Fresh profile.** Use an isolated browser profile. Deploy without upgrades. Test keyboard movement, simultaneous touch movement and action, gas depletion, lock, release, hit, miss, HOLD, FOLLOW and mute. Make the Keeper fall, retry and win. Confirm resource reset, reward once, debrief, reload and persistence. Test pause and hiding the tab. Preserve real player saves.
2. **Screen matrix.** Check 360×640 and 390×844 portrait, 740×320 and 800×360 landscape, and 1366×768 desktop in CSS pixels. Rotate during prep and play. Confirm all content is reachable, thumbs clear the objective, taps do not scroll combat and panel scrolling works. After P4 repeat with both languages.
3. **Measurements.** Use a production build on a named mid-range Android phone in Chrome and a typical laptop in Chromium. Record device, browser, resolution, pixel ratio and quality. Warm up for 30 seconds. Capture 60 seconds of repeated movement, grappling, strikes and FX in the market, then 60 seconds in the hardest available encounter. Repeat the harder sample after ten minutes of play. Retry as needed to keep active play in view. Exclude loading and menus. Use Chrome Performance traces or measured animation-frame intervals. Count presented frames over elapsed seconds and report p95 frame time.
4. **Targets.** Aim for 30+ FPS on Android and 60 FPS on desktop at 60 Hz. Proposed pacing checks are p95 at or under 40 ms on mobile and 20 ms on desktop. Compare with the preceding part on identical hardware. Check for sustained dips, heat-related degradation, large frame spikes and growing memory across ten retries. Test 30 and 60 FPS simulation for equivalent movement, gas and attack windows. Reduce shadow cost, draw calls, particle counts and pixel ratio before changing game rules.
5. **Evidence.** Capture prep, spawn, grapple, attack warning and results at comparable angles. Add the new feature's success and failure cases to each handoff. If hardware is unavailable, record the device gate as pending. Emulated touch can validate layout and logic. Reserve performance sign-off for real devices.

## 4. Five independently playable build parts

Every part below includes the shared checks in section 3. Run the focused tests first, then the full suite. Leave all files outside the listed scope untouched unless a specific dependency requires revising the scope. The architecture table gives the full names for every new file. All paths below are repo-relative.

### Part 1 — Reliable controls and a stable courtyard

**Goal and player experience.** Deploy into the existing courtyard, aim a grapple in the direction of the current input, fight, pause, retry and finish the gate sequence. A quick tap feels as dependable as a keyboard press. Keep existing art and the single-district economy for comparison.

**Files**

- Create the five P1 paths in section 2, including the three tests.
- Modify `index.html`, `src/main.js`, `src/core/input.js`, `src/core/state.js`, `src/core/renderer.js`, `src/core/fx.js`, `src/entities/player.js`, `src/entities/keeper.js`, `src/entities/enemies.js`, `src/entities/squad.js`, `src/ui/hud.js`, `src/ui/prepScreen.js`. Limit FX edits to reset handling.
- Defer all district files, the save schema, the audio module, visual polish, new models, new combat moves and story content.

**Implementation order**

1. [ ] Reproduce right + grapple at spawn, tap loss and a critical miss. Write tests against the public input and actor interfaces. Use the existing arena or small deterministic fixtures. Keep the new test runner independent of WebGL.
2. [ ] Queue actions on keydown or pointerdown. Ignore keyboard repeats, handle cancel and lost capture, reset the joystick pointer ID on blur and let a second finger act while steering. Preserve short taps during hit-stop and consume once. Apply a small joystick dead zone.
3. [ ] Extract target scoring. Use current movement first and facing when idle. Prefer valid visible targets in a forward cone, score angle and distance, favor a clearly aimed weak point, and use a stable tie-break. Show the lock before firing. Keep the current target briefly to reduce flicker. Track its live position and release cleanly if it dies. Require the full 18 gas before charging once.
4. [ ] Separate unit direction from grapple velocity. Start with a maximum camera lead of roughly one world unit. Smooth the follow target independently, ease back on release and cap shake. Trigger impact shake and hit-stop only after a confirmed hit. Keep the camera stable on a miss.
5. [ ] Centralize Sentinel damage and death in the enemy module for player and Scout. Advance mission time only during active play. Settle death and gate completion once, define a deterministic tie rule and test it. Give the door a short visible opening phase before awarding victory. Make the displayed and active channel radii agree.
6. [ ] Add Pause → Resume, Restart and Return to Prep. Confirm abandoning a run or clearing a save. Freeze simulation and audio cues on backgrounding. Reset grapples, cooldowns, posture, camera, particles and queued presses on retry. Reuse actors or release owned resources before rebuilding.
7. [ ] Keep gate progress on narrow screens. Make short landscape panels start at a reachable top edge, scroll to Deploy, and fit safe areas. Keep game controls out of prep. Replace the removed soft shadow setting with a supported PCF mode.

**Pass before moving on**

- Run `node --test tests/input.test.js tests/targeting.test.js tests/run.test.js`, then section 3. Time, Scout kills, gas at 17 and 18, idle lock and same-frame left/right aim should have explicit assertions.
- On each side of spawn, verify ten same-frame direction + grapple attempts choose the aimed side. Perform ten quick posture taps while steering. Count ten transitions. Hold one press and get one command. Try a quick strike during hit-stop.
- Pause during a grapple and during the channel. Resume at the same position, HP, gas and gate progress. Die, retry and win. Check nonzero time, one reward, visible door movement, saved purchase and ten clean retries. Record the first performance baseline.

**Checkpoint.** District 1 is fully replayable. No campaign or new art dependency.

### Part 2 — Open market and believable character movement

**Goal and player experience.** Step onto a market terrace overlooking the Cloud Gate. Identify the Vanguard, Keeper, danger zones, grapple points and at least two approaches at phone size. Recognize a living place through awnings, a half-packed stall and signs of a recent evacuation.

**Files**

- Create the four P2 paths in section 2.
- Modify `src/main.js`, `src/core/renderer.js`, `src/core/fx.js`, `src/levels/district01.js`, `src/entities/player.js`, `src/entities/keeper.js`, `src/entities/enemies.js`, `src/entities/squad.js`.
- Defer changes to input, targeting rules, damage, rewards, saves, menus, other districts and dialogue. Keep the existing district builder contract.

**Implementation order**

1. [ ] Establish low and standard render profiles. Start with one sun, sky fill, gradient sky, simple contact shadows and limited real-time shadows. Replace expensive point lights with emissive accents where suitable. Add slowly drifting cloud layers, sky-colored haze and distant silhouettes. Keep background geometry out of targeting.
2. [ ] Open the sides of the courtyard. Use low parapets and visible ledges for the playable boundary. Retain testable spawn anchors and gate locations. Build a sheltered stall route and a raised bell-platform route. Supply collision heights, approach positions and cover metadata for P3. Provide a ground route to every required objective.
3. [ ] Reuse low-poly modular architecture. Vary scale and stone colors subtly. Maintain human-sized steps and doorways, ground props, trim distracting foreground pieces and keep clear red warning contrast. Align the gate opening with an actual passage through its backing.
4. [ ] Separate actor visuals from collision roots. Give the leads articulated hips, arms and legs, a natural idle, readable hands, grounded run, tether lean and landing. Keep the Keeper shorter with a light hood and cyan shard. Use one dynamic ribbon with fixed segments and bounded simulated lag for the scarf. Reset the ribbon on respawn.
5. [ ] Pool burst effects. Track ownership of shared geometry and materials. Render the dusk, memory and bright combat treatments with the same scene assets. Apply the guide's strongest ideas first — directional light, sky fill, contact shadows, depth layers, believable scale, weight and consistent wind.

**Pass before moving on**

- Run `node --test` and section 3. Compare spawn, grapple and gate captures with P1. Check a low profile on a small screen. Confirm distinct horizon and routes, legible telegraphs, grounded feet, attached weapons and no scarf teleport streaks after retry.
- Walk both approaches and grapple across the market from each side. The Keeper can reach the gate using the ordinary ground route. Recheck that distant scenery cannot steal a grapple and nearby arches cannot hide attacks.
- Compare draw calls, triangles, textures and live geometries with P1 using Three.js renderer statistics in a debugger. Inspect ten restarts for upward trends. Record the effect of shadows and cloud layers on mobile frame time before adding detail.

**Checkpoint.** Finish the original encounter in the redesigned market with the P1 controls.

### Part 3 — Assisted aerial combat and an active Keeper

**Goal and player experience.** A player can deliberately chain a grapple into a weak-point interrupt, choose where the Keeper waits and see the consequences. Each lead gets a chance to help the other. The first district works as a standalone tactical encounter.

**Files**

- Create the four P3 paths in section 2.
- Modify `src/main.js`, `src/core/state.js`, `src/core/input.js`, `src/core/targeting.js`, `src/core/audio.js`, `src/core/fx.js`, `src/entities/player.js`, `src/entities/keeper.js`, `src/entities/enemies.js`, `src/entities/squad.js`, `src/entities/characterModels.js`, `src/levels/district01.js`, `src/ui/hud.js`, `tests/targeting.test.js`, `tests/run.test.js`.
- Defer the save service, campaign, localization, prep purchases, new districts, renderer and world palette. Keep placements and assistance local to this run.

**Implementation order**

1. [ ] Move the P1 damage path into shared combat rules. Define active frames, recovery, aim assistance, combo expiry and one hit per target per swing. Match visible arc and height to actual hit tests. Reward reaching an exposed rear crystal. Altitude alone should not guarantee a weak hit.
2. [ ] Preserve limited horizontal momentum on release, allow steering, and let another press latch a valid next anchor. Make early release and strike cancellation predictable. Permit passing over low rubble when high enough. Prevent flying through walls and targeting through blocked geometry.
3. [ ] Tune the three-strike chain, a visible Momentum Crit window and a windup interrupt. Address the prototype's 109 damage against a 110 HP Sentinel deliberately. Decide whether a perfect base attack should finish or clearly signal the follow-up. Give normal, armored and weak hits distinct sounds. Keep warnings readable with shake off.
4. [ ] Add a small navigation graph around static obstacles. Replan when the goal changes, a dangerous zone blocks the next segment or the Keeper gets stuck. FOLLOW maintains a useful gap, HOLD selects the nearby indicated cover point, and GO recalls him when free. Show channel commitment and what can interrupt it. Maintain a safe fallback for an unreachable order.
5. [ ] Implement the market choice. The stall gives shelter but requires a return trip. The bell platform lets him mark a weak point and attracts a patrol. Preview the trade-off. A tap uses the highlighted location, with a deliberate selection for the alternative available on both input schemes. Make Scout and Engineer positions respond consistently.
6. [ ] Add one contextual warning and the Keeper's early mark ability. Save the full rescue for Chapter 5. Move enemy spawns into district data. Introduce a quick Hunter as an alternate encounter after the first slam lesson. Keep tutorial prompts short and dismissible.

**Pass before moving on**

- Run `node --test tests/combat.test.js tests/keeper.test.js tests/targeting.test.js tests/run.test.js`, then section 3. Check a miss, armored front hit, aerial weak hit, dying target, combo timeout, interrupt, failed interrupt, Scout finishing blow and two enemies inside one arc.
- Play the stall and platform routes from fresh runs. Validate different risks and useful help. Order HOLD/GO repeatedly, move behind rubble, cross a ledge by tether and return. A ground-bound Keeper must find a safe path or communicate a blocked order.
- Clear the market with starting gear. Verify that rushing the gate creates danger and the early mark provides a real advantage. Compare phone frame pacing during two enemies, the companion and bursts with P2.

**Checkpoint.** A self-contained market encounter supports at least two viable tactics. Earlier prep and debrief remain available.

### Part 4 — Bilingual opening chapter, choices and durable progression

**Goal and player experience.** Choose a language, understand the promise, make a preparation decision, experience the first three cliffhangers and resume after closing the browser. The campaign ends cleanly at the current content boundary.

**Files**

- Create the P4 paths listed in section 2. The two font assets are a self-hosted Bengali webfont and its corresponding license. Verify the font source and license before inclusion.
- Modify `index.html`, `src/main.js`, `src/core/state.js`, `src/core/saveService.js`, `src/levels/index.js`, `src/levels/district01.js`, `src/entities/squad.js`, `src/entities/keeper.js`, `src/entities/player.js`, `src/ui/hud.js`, `src/ui/prepScreen.js`, `src/ui/pause.js`, `tests/run.test.js`, `tests/keeper.test.js`.
- Defer districts 4–10, Warden, ending, cloud authentication, co-op, app packaging and new rendering technology. Avoid changes to combat timing and input bindings.

**Implementation order**

1. [ ] Move level construction from startup into the mission owner. Register district IDs, intel, rewards, story hooks, objective definitions and builders. Tear down the prior mission before switching. Guard delayed callbacks by mission identity. An unregistered district must never silently replay District 1 or grant its reward.
2. [ ] Define persistent and temporary state separately. Validate numeric bounds, owned equipment and unlocked chapter IDs. Read legacy v1 saves without mutating them. Migrate once on a successful write. Preserve balances, purchased allies, effective gas and blade levels and stats. Retain earned base upgrades when introducing slots. Record any balance adjustment for review. Handle malformed data, blocked storage, quota errors and newer versions with a recoverable message.
3. [ ] Build a first-launch language picker with বাংলা highlighted and English equally reachable. Support switching in pause and prep while preserving the live run and current dialogue line. Use message keys, named variables, document language, Unicode-safe line breaks and native text rendering. Check Bangla conjuncts, font loading, labels and numerals. Draft pivotal Bangla lines naturally and review English for the same relationship and intent.
4. [ ] Introduce one support and one equipment slot. Unlock once, equip freely. Show one line of intel, exact costs and practical consequences. Prevent double purchases, require confirmation before reset and keep every district beatable with starter choices.
5. [ ] Add pre-mission exchanges, short situational barks, optional memory clues and closing discoveries. Allow reading at the player's pace. Pause combat during mandatory choices, queue important lines, skip or replay text and throttle repeated warnings. Save committed decisions by stable ID. Keep a choice consistent after reload and let retry restore the intended checkpoint.
6. [ ] Build missions 1–3 from section 5. Connect market placement to a later acknowledgment. Let taking the Keeper or leaving him sheltered change the bridge route. Award each first-clear payment once, save completion and the next unlock together, and offer replay without reward farming. Keep the old two-shard District 1 payout for the first clear. End Chapter 3 with an explicit chapter-complete screen and replay access.

**Pass before moving on**

- Run `node --test tests/save.test.js tests/campaign.test.js tests/i18n.test.js`, then section 3. Include a populated v1 save, a fresh save, duplicate completion, interrupted write, malformed JSON, unknown future version, locked district and checkpoint retry. Verify migration twice yields the same gameplay state.
- Complete chapters 1–3 in sequence. Close and reopen after a purchase, a choice and a victory. Check the correct next chapter, gear, language, balance and consequences. Retry defeat, replay a win and confirm chapter-complete leads somewhere valid.
- Verify matching translation keys and placeholders. Switch language mid-dialogue, pause and results. Check instructions such as “এখানে থাকো” and “আমার সঙ্গে চলো” on the shortest landscape screen. Confirm text remains comprehensible without audio. Recheck frame times and retained scene counts across chapter switches.

**Checkpoint.** A complete bilingual three-chapter demo can be shared for feedback before producing the remaining districts.

### Part 5 — Finish the campaign and validate release quality

**Goal and player experience.** The Keeper saves the Vanguard, the meaning of the earlier memories becomes clear and the player uses learned skills in a cooperative finale. The ending responds to earlier choices. A completed save supports replay.

**Files**

- Create the ten P5 paths in section 2. Build chapters in playable batches of 4–6, 7–9, then 10 and the ending.
- Modify `src/main.js`, `src/levels/index.js`, `src/levels/scenery.js`, `src/core/mission.js`, `src/core/campaign.js`, `src/core/quality.js`, `src/core/audio.js`, `src/core/fx.js`, `src/content/story.js`, `src/content/en.js`, `src/content/bn.js`, `src/content/loadouts.js`, `src/entities/keeper.js`, `src/entities/enemies.js`, `src/ui/dialogue.js`, `src/ui/prepScreen.js`, `tests/campaign.test.js`, `tests/keeper.test.js`, `tests/i18n.test.js`.
- Leave the first three district builders, core input, targeting, save schema and package files alone. Defer native packaging, public deployment, multiplayer and any repository or title rename.

**Implementation order**

1. [ ] Register each new district only when its builder, choices, translated text, objective and completion path work. Keep the chapter-complete fallback at the highest playable chapter in each batch. Reuse the scene kit while changing sight lines, weather, routes and hazards.
2. [ ] Build the archive, rescue and flooded relay missions. Give the Keeper an active rescue the player can respond to. Make the temporary memory loss legible. Ensure earlier equipment changes the method or difficulty without blocking progress.
3. [ ] Build the tower, guardian defense and extraction missions. Give the enemy clues a clear payoff. Carry at least one earlier choice into an ally response, available anchor or shield. Explain the cost of the final choice before the player commits.
4. [ ] Stage the finale in readable phases. Interrupt the Warden, protect the Keeper's link, then grapple between failing anchors while awakened guardians hold the gate. Provide recoverable phase checkpoints. Make both leads necessary. Let any valid prior choices reach the ending.
5. [ ] Resolve the promise with a quiet playable overlook, a remembered detail and a short localized closing exchange. Use approved dedication text only. Store campaign completion and allow chapter selection. Keep reset separate from replay.
6. [ ] Run the complete matrix, tune render profiles, confirm asset licenses, check cold load and late-game memory, and close blocking regressions before release sign-off.

**Pass before release**

- At each batch run `node --test tests/campaign.test.js tests/i18n.test.js`. When the finale exists run `node --test tests/finale.test.js`. Run section 3 at each boundary.
- Finish a fresh campaign and resume a migrated save. Verify every cliffhanger fires once per intended playthrough, decisions survive reload, defeat pays nothing and repeat completion cannot duplicate the final reward. Exercise both equipment branches, all finale checkpoints and chapter replay after the ending.
- Play the full experience in both languages across phone and desktop. Test background/resume, rotation, muted sound, reduced motion, screen edges, input loss, missing storage and an extended session. Run the hardest finale profile on a physical Android device and laptop. Record unresolved issues and performance results before any release decision.

**Checkpoint.** A complete playable ten-chapter browser campaign. Publishing remains a separate owner decision.

## 5. Story, choices and payoff

**The promise.** The Vanguard promises to get the Keeper through the Cloud Gate. He remembers making exactly the same promise to her. In fragments he sees the market from above and feels the weight of stone hands. He remembers some ordinary things about her clearly, but cannot tell whose eyes he was looking through. Plant a small shared detail in Chapter 1, such as how he always ties a crooked knot in the loose end of her scarf.

**The hidden truth.** The shard carries unfinished memories of people who tended the city, including people bound into the Sentinels. The gate was designed to draw on a single Keeper and consume his memories. He discovers he can reconnect the guardians and ask them to share the load. The last level makes that power playable. Earlier small acts of recognition now make sense, and the Vanguard has to trust him with her own safety.

**Pacing.** Aim for one clear purpose, a place worth exploring, a tactical decision, a reversal and a short discovery per chapter. Use two or three opening lines, brief contextual speech and environmental clues. Vary pressure with quiet spaces. Introduce one major mechanic at a time. Let choices change routes, enemy attention, resources or dialogue while keeping one main campaign. Avoid making every chapter an escort to another gate.

| Chapter | Player action and consequence | Closing discovery |
| --- | --- | --- |
| 1. Outer Market | Choose the protected stall and return for the Keeper, or expose him on the bell platform to mark a weak point. Learn to interrupt a slam. | A Sentinel stops mid-swing and repeats a phrase the two leads thought was private. |
| 2. Rooftop Quarter | Restore a high anchor while he calls directions from a lookout. Send power to a shortcut or a safer return line. | He remembers watching her cross these roofs from a tower he has never visited. |
| 3. Fallen Bridge | Keep him sheltered and clear the near span, or take him along to stabilize a faster crossing under attack. | A second span moves by itself. Something answered him. |
| 4. Bell Archive | Follow sound through ruined stacks. Recover a civilian account for safe passages or a guard record for enemy warnings. | Both accounts reveal a Sentinel shielding a child. |
| 5. Broken Barracks | Get trapped with little gas. Follow the Keeper's shield through the breach or use his opening to counterattack. He saves her either way. | For a moment, he cannot remember her name. |
| 6. Flooded Streets | Divert relay power into an elevated anchor or an emergency shield for the coming encounter. Flooding changes which ground route stays open. | A chorus of voices asks to be released. |
| 7. Watchtower | Align separated relays using his callouts. Spend the Chapter 6 advantage early or preserve it for the exposed upper platform. | The manifest records every previous Keeper returning without their memories. |
| 8. Ashen Gardens | Protect a damaged guardian while the Keeper contacts it. Lure attackers away or commit to holding the broken arch. | The guardian holds the arch open after he releases the shard. |
| 9. Inner Fortress | Choose the final anchor kit or shield, infiltrate the control room and attempt a safe shutdown. | The gate recognizes him and starts extracting memories without consent. |
| 10. Cloud Gate | Break the Warden's hold, reconnect the guardians and decide which failing span to rescue first. The other lead covers the second route. | He remembers the shared detail from Chapter 1. Both reach the overlook. The ending recalls a choice the player actually made. |

**Tone sample for the rescue.** Treat these as draft lines for native-speaker review. Use the same relationship and degree of familiarity across chapters.

| Speaker | বাংলা | English |
| --- | --- | --- |
| Vanguard | তোমাকে তো পেছনে থাকতে বলেছিলাম। | I told you to stay back. |
| Keeper | তুমি তো প্রতিবারই আমার জন্য ফিরে আসো। | You always come back for me. |
| Keeper | এবার আমাকে আসতে দাও। | Let it be my turn. |

### Handoff after each part

Record the part and revision, what the player can do, commands and results, screenshots, measured device and frame pacing, outstanding defects and the next permitted scope. Include a reproducible starting save or fixture description for any branching bug. Mark untested conditions explicitly. Recheck scope before continuing in a new chat.

### Naming and release decisions

Continue in this repository. The visible title, npm package name, repository slug, deployed URL and storage key are separate decisions. When the title is approved, update player-facing names in both languages, the HTML title and any relevant metadata together. If the owner also renames the GitHub repository, update remotes, deployment paths and links. Preserve the existing save key. A change of web origin needs a separate save-transfer plan because localStorage belongs to the old origin. Decide on hosting, offline install, cloud saves and co-op only when the browser campaign is stable.
