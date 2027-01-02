# Tether & Scarf v2.1 · Eight chats to a playable Memory Dam

**Locked scope for the Redmi 14C.** Start on [the asset branch](https://github.com/A-rahim1/tether-and-scarf/tree/chore/redmi14c-v2-1-plan). Bring in [the working v2 branch](https://github.com/A-rahim1/tether-and-scarf/tree/rework/v2) once. Keep vanilla JS, Three.js, Vite and static hosting. This document replaces the 21-milestone schedule and old Part 5. It authorizes no implementation by itself.

| Chat | What you can judge at the end | Suggested reasoning |
| --- | --- | --- |
| 1 | Both branches together, a safe Quay checkpoint that survives reload | High |
| 2 | **First visual review.** Pier Steps resembles card 1, K is visible, controls and portrait fit in Bangla | High |
| 3 | Swing over the pier, climb onto a roof, yank a shield or flank, dodge and strike | High |
| 4 | **First complete chapter.** Play the Quay through two logs, a choice of paths, gate and recap | High |
| 5 | **Three-district slice.** Extraction choices and the Archives bridge work across reloads | High |
| 6 | Foundry fight and the nine-versus-ten mystery | High |
| 7 | Final paired action, broadcast, drainage and all five recaps in both languages | Medium, High for state bugs |
| 8 | Static release candidate, tested default route, phone results and rollback instructions | High |

If your picker still offers the models you mentioned, use Sol 6.2 for the table above and reserve Astra 6.3 High for escalation. Otherwise use the normal coding model available in your picker. Medium is sufficient for isolated text and layout fixes. Reserve the strongest model you have for a reproducible migration, physics or resource bug after two distinct fixes fail. Keep the thread, give it the failing test and avoid asking for a fresh audit. Eight chats group work for continuity. Each row can take several small commits and more than one message. A device pass and a three-day finish cannot be inferred from the chat count.

## What changes and what stays

| Area | Keep | Trim or change now | Defer |
| --- | --- | --- | --- |
| `PLAN.md`, `AGENTS.md` | Build steps, mobile checks, rollback | Eight chats, one integration line, first three districts before the last two | Old Part 5, 21-PR queue, co-op, native wrapper |
| `docs/v2/AUDIT.md` | Actual branch evidence and GLB inventory | Distinguish asset-only and integrated baselines | Repeating a full repository audit every chat |
| `docs/v2/ARCHITECTURE.md` | One loop, session, actor cache, surface and save boundaries | Five district builders with named nodes, one small connector, one v3 key | Continuous 2.2 km terrain, twenty live regions, backend |
| `docs/v2/CAMPAIGN.md` | Eleven facts, five reveals/closures, extraction, recaps | Fold four beats into each district. Measure playtime after the slice | Padding to hit 68 minutes, sequel teaser |
| `src/levels/district01.js`, `district02.js`, `district03.js` and `index.js` | Playable classic route and regression fixtures | Keep their Market, Roof and Bridge rules isolated. Use 01–03 as the first three **playable slots** in v2.1 | Rewriting classic builders or adding classic 04/05 |
| `src/levels/scenery.js`, `src/world/` | Instancing, sky, Pier Steps surfaces, high and low routes | Extend `world/districts/q1.js` and add `b1.js`, `a1.js`, then `f1.js`, `g1.js` | Per-building interiors, full-world simulation |
| `public/assets/ui/cards/` | All five cards and their chapter order | One on explicit chapter entry or recap. Use them to guide real scenery | Boot carousel, painted images behind combat |
| `public/assets/ui/cutins/` | Nine expressions across V, K and Archivist | One live portrait with localized DOM lines | Portrait atlases, loading the full cast, separate `public/portraits/` pipeline |
| `public/assets/ui/badges/` | Audio, ledger, terminal | One selected log badge with transcript from JS data | Text in bitmaps, recorded narration as a dependency |
| Local masters | Original files under owner control | Leave `game-assets-ref.zip` and `ref_work/` ignored and untouched | Shipping or regenerating masters, adding the handoff ZIP to Git |

**Why this order matters.** The [audit](docs/v2/AUDIT.md) explains why starting from only the ZIP loses working v2 features. [Architecture and save checklist](docs/v2/ARCHITECTURE.md) defines the contracts. [Campaign](docs/v2/CAMPAIGN.md) owns story facts. [AGENTS.md](AGENTS.md) lists exact commands. Read the current phase and the relevant contract before editing.

## Gameplay references

[Visual direction and screenshot checks](docs/v2/VISUALS.md) records all seven owner references. Use the three turnarounds for character scale, clothing and equipment, the two portraits for faces, and the two gameplay mockups for framing and HUD placement. Compare live frames against the documented shots in Phases 2, 3, 5B, 6 and 8. The original images stay outside the runtime bundle.

## Player contract

- One compact, replayable district per chapter. The map represents a roughly 2.2 km basin with connected nodes. Its distances give story context. Each district has a recognisable skyline, a high objective, a lower path for K, two viable encounter solutions and one optional human memory. Keep 60–75 minutes as a playtest target. Record first clears separately from retries. Expand meaningful choices inside the five districts if the run feels short.
- **V is the only controlled fighter.** Left stick or WASD/arrows moves relative to camera with small auto-steps. Right/sky drag looks. Rope on Shift/Space, Strike on E/J, Dodge on Q. No jump, posture, command wheel or extra interact button. Pause glyph/Escape and Map/M are utilities. Retain chase framing around one-third of screen height with a visible horizon, lead, obstruction handling and damped pullback.
- **K is the squad companion.** He follows safe ground, waits in cover when V scouts overhead, regroups at safe nodes and alone verifies locks with his key. A hit interrupts channeling. He can Mark a seam after the Quay lesson, Shield V against steam and then hold a bridge in the Archives. His choices change risk and timing. Story decisions pause play. No K combat controls or second player. Scout and Engineer are prep effects, with no extra simulated troops.
- Preserve original secular, industrial fantasy, mutual protection, the crimson scarf and brass key. Keep live speech short. Follow each chapter's exit cue with one skippable **Story So Far** card, replayable from Pause and Map. All visible text, accessibility labels, save feedback, choices and log transcripts ship together in natural EN and BN. Keep Noto Sans Bengali and its license.

## Gates shared by every phase

**G1 · Reproducibility.** From a clean dependency install on Node 24 run the phase-specific tests below, then `node --test`, `npm run build` (Vite production build), `git diff --check` and `git status --short --branch`. Inspect new files and run `git diff --cached --check` before committing. Do not suppress the existing chunk warning. Track entry gzip against the integrated 200.21 kB baseline. Investigate increases above 10%. Never remove a failing assertion to pass a phase.

**G2 · Preview.** Serve fresh `dist/` using the command in AGENTS. Before cutover check both `/` (classic) and `/?rework=2` (new). After cutover check `/`, the old preview alias and `/?classic=1`. Actually deploy into play, move, pause, resume, retry and reload. Inspect console, WebGL canvas, HTTP errors and input. A 200 response alone proves only transport. If the private preview portal denies access, check the local server and try an available WebGL browser. If needed supply a tested ZIP of the **entire** dist with assets and local HTTP instructions. Record blocked checks honestly. Never promise single-file or file:// GLB loading.

**G3 · Mobile and art.** Use 740×320 and 800×360 CSS px landscape, a notched wide viewport and desktop 1366×768. Test both languages, rotate, background and resume. Tap targets ≥48 CSS px with 8 px gaps and safe insets. No hitbox or text overlap. Compare the same spawn and high-route camera with the relevant card, with HUD on and off. Verify that water, paths, danger, scarf and destination read at phone size. Save evidence outside Git. If a step only has simulation evidence, say so.

**G4 · Redmi 14C budget.** These are provisional engineering ceilings and acceptance tests. No on-device performance has been measured in this plan.

| Check | Target and measurement |
| --- | --- |
| Low profile | Android Chrome, WebGL2, start DPR 1, cap 1.25 and ~1 million drawing pixels. No MSAA, real-time shadow maps, reflections, bloom or full-screen blur. Two cloud layers, ≤32 transient particles. Desktop DPR ≤2. |
| Typical play and boss | Aim ≤90 draw calls and ≤100k triangles per frame. Short boss peaks ≤120 and ≤150k. Log `renderer.info.render`, active actors and slowest encounter. Four active enemies maximum, or Warden plus one helper. Reduce distant detail and effects first. |
| Memory | One active district, one inert gate/bridge shell, one WebGL context. Estimate unique resident scene textures ≤24 MiB including mip levels and shared maps counted once. Track buffers separately. No per-frame image decode. UI bound in Architecture. |
| Frame pacing | Warm 30 s, capture 3×60 s active traversal/combat with fixed quality and recorded route. Phone median frame interval ≤33.4 ms, p95 ≤50 ms. Laptop aim 60 FPS, p95 ≤25 ms. Repeat after ten minutes on phone. Report load stalls separately. |
| Growth | Compare warm counters to the same scene after 10 restarts and 20 crossings when available. No recurring increase in textures, geometries, programs, mixers, timers, DOM image references or listener counts. Zero district resources retained by Prep beyond documented shared caches. |
| Boot | Fresh and returning save, cache disabled. Before explicit Play/Continue or archive request, zero requests, preload hints or image decodes under `/assets/ui/`. Verify the production Network trace. Vite copying files into dist is expected. |

If a measured ceiling fails, profile the worst scene, fix the largest cost and retest. Keep input polling, physics, readable warnings and text quality intact. A missing phone leaves a named verification item open. It does not prove a pass or require discarding independently tested work.

## Build sequence

Paths in braces expand to exact files. **Edit** is the allowed existing-file set after integration. **Add** names new files. Reuse an equivalent already present at a later branch tip. Each numbered step is a small testable change. Every phase runs **G1–G4** in addition to its named checks. A phase prompt below is the first message of that numbered chat. Use the next heading after the previous handoff.

### Phase 1 · Integrate the right code and protect progress

**Goal** · Start from the staged art, recover the built Pier Steps demo and make the first safe checkpoint survive a cold reload.

**Edit** · Integration brings the existing v2 diff as a whole. New edits limited to `src/core/{session,mission,campaign,saveService,saveMigration}.js`, `src/world/{registry,districts/q1}.js`, `src/ui/prepScreen.js`, `src/content/{en,bn}.js`, `tests/{save,campaign,run,assets}.test.js`. **Add** `src/content/v2/chapters.js`, `src/core/campaignProgress.js`, `tests/uiAssets.test.js`. Install these six planning documents if absent.

1. Inspect status and fetch origin. Create `rework/v2-1` at `origin/chore/redmi14c-v2-1-plan` once. Verify both branch tips against the audit. If they advanced, inspect the delta. Merge the reviewed `origin/rework/v2` into this line locally. Preserve the asset and ignore entries. Never overlay the ZIP on a newer tree. Run the integrated baseline before new game edits. Install the six planning docs on the integration line and commit them separately if missing.
2. Preserve `q1.entry`. Author and validate its real supported spawn (the reserved `q1.pier` differs from actual `q1.arrival`). Register one additional safe Pier lock checkpoint. Only q1 is playable. Wire new deployment and progress to `campaign`, retaining old `preview` for compatibility. Apply the Phase 1 items in the Architecture migration checklist. Add later checkpoint fixtures as their districts ship. Leave classic behavior intact.
3. On reaching the Pier with K, save the supported meeting point once, with zero evidence and zero payout. Use the same location for the first real channel in Phase 4. Prove it loads from disk after changing language. Add an asset inventory test independent of the ignored CSV.

**Exit** · `node --test tests/{save,campaign,run,assets,uiAssets}.test.js` then G1–G4. Integrated baseline 64 cases in 11 files before additions. Test denied storage, quota retry, malformed and future records. Walk both routes, reload at lock, compare old key byte for byte. Record initial drawing size, draw calls, frame times and zero UI requests. No new actor or art work.

**Paste in Chat 1**

~~~text
Implement only Phase 1 of Tether & Scarf v2.1 in A-rahim1/tether-and-scarf. Read the attached v2.1 docs first. Check status, fetch, start rework/v2-1 from origin/chore/redmi14c-v2-1-plan and integrate the reviewed origin/rework/v2 once. Install the six attached planning docs including docs/v2/VISUALS.md at their matching paths on the integration branch, respecting any newer edits. Do not overwrite a newer integration branch. Follow PLAN.md Phase 1 and the save checklist. Preserve main, both source branches and all art. Run targeted tests, node --test, npm run build and G1–G4. Commit small verified changes and push only rework/v2-1. No PR or deployment. Report SHA, proof, any untested device checks and next chat. Follow AGENTS.md for preview failures and model escalation.
~~~

### Phase 2 · Make the Quay look intentional on a phone

**Goal** · See the supplied harbor composition in motion. A visible K walks the lower route, V stands out and neither thumb hides a warning.

**Edit** · `index.html`, `src/main.js`, `src/core/{renderer,quality,session,mission,chaseCamera,i18n}.js`, `src/assets/{modelManifest,modelCache}.js`, `src/entities/{actorView,animation,keeper,scarf}.js`, `src/levels/scenery.js`, `src/world/{chunk,districts/q1}.js`, `src/ui/{hud,dialogue,pause,prepScreen}.js`, `src/ui/layout.css`, `src/content/{en,bn}.js`, `tests/{assets,camera,input,i18n,uiAssets}.test.js`. **Add** `src/world/landmarks.js`, `src/assets/uiManifest.js`, `src/ui/{artSlot,portraits}.js`, `tests/presentation.test.js`.

1. Use card 1 as a shot list. Frame a curving sea wall, narrow terracotta facades, wood crane and a distant gate. Add warm sun-facing stone, cool arch shade, layered clouds and narrow broken glints on teal water. Instance trim and batch roof silhouettes. Keep existing support volumes, sight lines and chase collision reliable.
2. Generalize V-only model preparation for K. Replace the floating gem body with a rigged companion, brass key and independent mixer on the existing route. Preserve V's collar. Follow the asset fallback policy. Review both silhouettes from behind and at the lock.
3. Add the exact lazy art manifest and one disposable DOM art slot. After explicit deployment show a skippable c1 opening, then K's neutral line while moving. Missing or late art must leave usable text. Move HUD positioning into scoped grid regions. Use the Foundry thumb layout with distinct hook and crossed-blade icons, localized accessible names, plain localized Dodge text and SVG Pause. Use the Archives reticle and teaching lane. Protect the drag lane, center and warnings.

**Exit** · `node --test tests/{assets,camera,input,i18n,uiAssets,presentation,surfaces}.test.js` then G1–G4. Capture the VISUALS.md V/K lineup, matched before/after screenshots, three simultaneous touches, BN line wrap and portrait 404. No boot WebP, one live image, no artwork in WebGL textures. Compare two actors and ten retries with Phase 1. Do not scale scenery to more districts before reviewing these shots.

**Paste in Chat 2**

~~~text
Continue A-rahim1/tether-and-scarf on the latest verified rework/v2-1. Implement only PLAN.md Phase 2. Check Phase 1 first. Read docs/v2/VISUALS.md. Use the V/K sheets, portrait details and combined HUD rules there. Inspect the committed c1 and cut-ins, then improve the live Quay, animated K, lazy DOM art and EN/BN touch HUD. No new districts. Show matched gameplay screenshots and boot-network evidence. Follow AGENTS.md for preview failure and model escalation. Run the listed tests, node --test, npm run build and G1–G4. Commit and push only this branch, leaving main alone. Report SHA, unverified checks and the next phase.
~~~

### Phase 3 · Make Rope, Strike and Dodge earn their space

**Goal** · Cross the same obstacle by swinging or climbing, strip a shield or flank it, then land a deliberate momentum hit.

**Edit** · `src/core/{input,targeting,simulation,mission,chaseCamera,fx,audio}.js`, `src/entities/{player,movement,combat,enemies,actorView,animation}.js`, `src/assets/{modelManifest,modelCache}.js`, `src/world/{surfaces,districts/q1}.js`, `src/ui/{hud.js,layout.css}`, `src/content/{en,bn}.js`, `tests/{targeting,input,combat,surfaces,camera,assets,run}.test.js`. **Add** `src/entities/{rope,ropeMotion,ropeView}.js`, `src/entities/foes/shieldBearer.js`, `src/world/destruction.js`, `tests/rope.test.js`.

1. Replace the district-specific snap timer with a reticle tied to live, visible sockets. Check the advertised ID again on press. Wire the existing beam and roof. Implement tension, tangential release, swept Pull-Up, standable landing and the single emergency re-latch described in Architecture.
2. Give the guard a separate plate, hit volume and visible seam. Wire enemy updates and hit resolution into the district simulation before its current early return. Implement Yank, once-only pillar contact, real pullback and flank. Retire the scripted framing rehearsal and replace its fixture with a real event.
3. Preserve buffered Strike, post-release critical window and directional Dodge. Prioritize Dodge over a simultaneous new latch. Start with 40 ms confirmed-hit stop, short damped shake, none on miss and no shake with reduced motion. Tune after replay.

**Exit** · `node --test tests/{rope,targeting,input,combat,surfaces,camera,assets,run}.test.js` then G1–G4. Same 30/60 Hz traces reach the same surface with matching costs and hit counts. Try an overhead beam, invalidation, blocked roof, empty gas rescue, two rapid taps, interrupted yank and death. Reuse one rope buffer and pooled FX. Log worst pillar frame. No economy or campaign unlock changes.

**Paste in Chat 3**

~~~text
On A-rahim1/tether-and-scarf rework/v2-1 verify Phase 2, then implement only PLAN.md Phase 3. Work in small commits for targeting, Swing and rescue, Pull-Up, then real Yank and combat on q1. Reuse the v2 loop and compare 30/60 Hz traces. Use docs/v2/VISUALS.md for hand and scarf motion, rescue and crit cues, and second-tap release hints in both languages. Keep four actions. Follow AGENTS.md including the portal fallback and model escalation. Run the targeted tests, node --test, npm run build and G1–G4. Push only rework/v2-1 and return SHA, playable proof, gaps and the next phase.
~~~

### Phase 4 · Finish District 01 from first step to recap

**Goal** · Play a whole Sinking Quay chapter with genuine stakes for K and a reason to visit the Belltower.

**Edit** · `src/core/{session,simulation,mission,state,campaign,campaignProgress,saveMigration,navigation,i18n}.js`, `src/entities/keeper.js`, `src/content/v2/chapters.js`, `src/content/{en,bn,loadouts}.js`, `src/world/{registry,chunk,districts/q1}.js`, `src/ui/{hud,portraits,dialogue,pause,prepScreen}.js`, `src/ui/layout.css`, `tests/{save,campaign,keeper,i18n,presentation,run}.test.js`. **Add** `src/content/v2/{tokens,recaps,en,bn}.js`, `src/story/{director,locks,quay}.js`, `src/entities/keeperAbilities.js`, `src/ui/{tacticalMap,recap}.js`, `src/world/stream.js`, `tests/{story,stream,map}.test.js`.

1. Register all eleven facts with stable IDs and bilingual transcripts. Activate only chapter 1. Turn the Phase 1 meeting point into a pre-lock checkpoint. Teach the seam, unlock Mark, protect K at Bell Scaffold 01 and Drydock 02. Add mast vantage, optional note and the shield/flank routes.
2. Add paused diagram, discovered memories, lock states, K/V positions and log reader. Introduce live dialogue priorities. On the gate opening save first clear, two shards, cliffhanger and pending recap together. Archive on dismissal. Show completed Quay or replay until District 02 ships. Activate two-slot prep with useful effects and no paid gate.
3. Exercise one connector shell with the Quay gate and retry against a test destination. Restore the previous chapter on failed load. Never mount an unfinished district. Ensure old q1 checkpoint users reach the first lock without getting a free log.

**Exit** · `node --test tests/{story,stream,map,save,campaign,keeper,i18n,presentation,run}.test.js` then G1–G4. Interrupt K at 99%, verify exact IDs 01–02, retry, skip/reopen recap, reload before and after reward. Freeze combat and game time on map. One shell, one card or live portrait, no next-chapter imagery. Clear with no purchases.

**Paste in Chat 4**

~~~text
Continue A-rahim1/tether-and-scarf rework/v2-1 from verified Phase 3. Implement only Phase 4 of PLAN.md. Finish the Quay in small tested steps with K-only locks, Mark, EN/BN transcript data, tactical map, recap, prep and connector recovery. Respect docs/v2/CAMPAIGN.md and the character and speech rules in docs/v2/VISUALS.md. No playable District 02 yet. Run focused tests, node --test, npm run build and G1–G4. Use AGENTS.md preview recovery and escalation rules. Commit and push only rework/v2-1. Return SHA and a replay/reload walkthrough with any untested gates.
~~~

### Phase 5 · Prove the full 01–03 slice

**Goal** · Make two new districts behave differently while reusing one streaming, save and story system. This chat has two independent checkpoints. Finish and verify **5A** before touching **5B**.

**Edit for both** · `src/world/{registry,stream,landmarks}.js`, `src/core/{session,mission,simulation,navigation,campaignProgress,saveMigration,quality}.js`, `src/content/v2/{chapters,en,bn,recaps}.js`, `src/story/{director,locks}.js`, `src/entities/{keeper,keeperAbilities,enemies}.js`, `src/ui/{choices,tacticalMap,prepScreen,recap}.js`, `src/ui/layout.css`, `tests/{story,stream,map,save,campaign,keeper,combat,surfaces,i18n,presentation,run}.test.js`.

1. **5A · Add** `src/world/districts/b1.js`, `src/story/{ward,extraction}.js` and `tests/extraction.test.js`. Build the card 2 bell arcade, severed cable and distant dry bridge. Reveal the human Archivist early. Climb the belfry, flank or drop a pillar, find the watch rotation and verify 03–05. Then show the first direct pulse. Bell-Rafters versus Cellar Pipes changes the cover path. Split & Decoy versus Stay Bound changes who is exposed and channel time. Test all four combinations and caught retries at five logs. Save and reload each choice stage. Commit after G1–G4.
2. **5B · Add** `src/world/districts/a1.js`, `src/story/archives.js`, `src/entities/foes/climber.js` and `tests/archives.test.js`. Edit `src/assets/modelManifest.js` for the Climber. Build card 3's flooded shelves, warm upper windows and traversable iron beam. Prove the credentials. Teach Shield at the steam vents with an alternate valve route, then Bridge-Hold under pressure. Add the hidden flood line and logs 06–07. Reveal the key serial. Commit only after an uninterrupted 01→03 run.
3. Measure first-play time, route choices and recovery. Verify real district disposal, back-to-prep and delayed imports. No 04 or 05 builder or early unlock.

**Exit** · Run `node --test tests/{extraction,story,stream,map,save,campaign,keeper,combat,surfaces,i18n,presentation,run}.test.js` at 5A. Add `tests/archives.test.js` at 5B. G1–G4 at both. Show reload totals 2→5→7, K and V reunited after every variant, no loss on failed connector. Check 20 transfers with no resource growth, long BN messages and localized three-digit counters and no hidden image fetches. Review the intercept and the three Archives shots in VISUALS.md. Smoke-test the slice on a real Redmi when available before scaling the final fights.

**Paste in Chat 5**

~~~text
On A-rahim1/tether-and-scarf rework/v2-1 verify the Phase 4 Quay clear. Implement only PLAN.md Phase 5. Commit and verify 5A Belltower first, all four stealth outcomes and retries. Then complete 5B Archives and play 01–03 in order. Check the Archivist and capture the Archives approach, swing and landing from docs/v2/VISUALS.md. Do not add District 04. Follow CAMPAIGN.md and AGENTS.md including preview fallback and model escalation. Run targeted tests, node --test, npm run build and G1–G4 at both stops. Push only rework/v2-1. Give both SHAs, measurements and unverified checks. If interrupted after 5A, resume 5B in this chat.
~~~

### Phase 6 · District 04 and the Warden

**Goal** · Read the boss from a small screen and understand why the machine appears to have more evidence than K.

**Edit** · `src/world/{registry,landmarks,destruction}.js`, `src/core/{mission,simulation,chaseCamera,quality,campaignProgress,saveMigration,fx,audio}.js`, `src/entities/{enemies,keeperAbilities,combat,rope}.js`, `src/assets/{modelManifest,modelCache}.js`, `src/content/v2/{chapters,en,bn,recaps}.js`, `src/story/director.js`, `src/ui/{hud,tacticalMap,recap}.js`, `tests/{save,story,stream,combat,rope,camera,assets,i18n,surfaces}.test.js`. **Add** `src/world/districts/f1.js`, `src/entities/foes/warden.js`, `src/story/foundry.js`, `tests/warden.test.js`.

1. Match card 4's deep viaduct silhouette, ash haze and orange furnace pockets with instanced spans, emissive faces and a limited particle pool. Match the serial at the mill. Add 08–09, crane overlook and rejected stamp.
2. Mark the Warden's plate. Use a pillar or flank strip to expose it, escape a telegraphed slam on high ground and strike the opening. Test interrupt, retry and one-time defeat. Restore required solutions if a spent pillar would strand a retry.
3. Show the **machine-only** 10/11 signal reading. Keep exactly nine verified IDs in storage, map, HUD, recap and all replay paths. No tenth reward.

**Exit** · `node --test tests/{warden,save,story,stream,combat,rope,camera,assets,i18n,surfaces}.test.js` then G1–G4. Confirm both solutions on low settings, two-language warning visibility and reduced motion. Review the three Foundry shots in VISUALS.md. Profile peak Warden + one helper, no shadow or reflection pass. Verify no armor, AI or camera residue after ten deaths.

**Paste in Chat 6**

~~~text
Continue A-rahim1/tether-and-scarf rework/v2-1 only after checking Phase 5B. Implement PLAN.md Phase 6 in separate scenery, boss and conclusion commits. Follow docs/v2/VISUALS.md for viaduct framing, mechanical Warden, warning and exposed-core shots. Keep the Archivist human. Nine verified logs must survive the 10/11 display. Prove both solutions and profile the worst frame. Use AGENTS.md preview recovery and escalation. Run listed tests, node --test, npm run build and G1–G4. Push only rework/v2-1. Report SHA, art status, device evidence and the next chat.
~~~

### Phase 7 · District 05 and the complete ending

**Goal** · Resolve the promise through what the player and K do together. Finish and replay all five chapters in either language.

**Edit** · `src/world/{registry,landmarks}.js`, `src/core/{mission,session,simulation,quality,campaignProgress,saveMigration,audio}.js`, `src/entities/keeperAbilities.js`, `src/content/v2/{chapters,tokens,recaps,en,bn}.js`, `src/story/{director,locks}.js`, `src/ui/{prepScreen,pause,recap,tacticalMap,portraits}.js`, `src/ui/layout.css`, `tests/{story,save,campaign,keeper,i18n,stream,map,presentation,surfaces,run}.test.js`. **Add** `src/world/districts/g1.js`, `src/story/gate.js`, `src/ui/ending.js`, `tests/ending.test.js`.

1. Frame card 5's bright water, mountain silhouettes and gate wheels. Use saved route flags for the scarf diagnostic, with localized text or sound over the current scene. K verifies 10. Do not replay recorded frames or reload old districts.
2. Reach the spillway, find the evacuation note, swing past a sweep or drop a brace. Mark, Shield and hold the final span. V bridges the console and K seats the necklace. Only then grant 11. Interrupting the pair earns nothing. Recover a pending broadcast after reload. The eleven facts go public before the gate drains.
3. Finish on the quiet upper wall. Exactly three recap bullets, replay without payment, full chapter select. Review both languages, terminology, pauses, choice labels, retry and closure. All archive text is readable with images disabled.

**Exit** · `node --test tests/{ending,story,save,campaign,keeper,i18n,stream,map,presentation,surfaces,run}.test.js` then G1–G4. Try missing IDs, duplicate IDs, interrupted console, reload at each ending stage and replay from chapter 1. Check first clears never pay twice. No buffered movie, second scene, duplicate WebGL renderer or five-card decode. Record total time and unfinished art.

**Paste in Chat 7**

~~~text
On A-rahim1/tether-and-scarf rework/v2-1 verify nine saved IDs at Phase 6 exit. Implement only PLAN.md Phase 7 from CAMPAIGN.md. Build the diagnostic, paired console, broadcast-before-drain and final three-line recap. Check scarf and key continuity against docs/v2/VISUALS.md. Validate every EN/BN log and chapter replay. Leave default-route cutover for Phase 8. Follow AGENTS.md preview and escalation rules. Run targeted tests, node --test, npm run build and G1–G4. Commit and push only rework/v2-1. Report SHA, playable ending proof and release gaps.
~~~

### Phase 8 · Ship a testable static candidate

**Goal** · A first-time visitor can launch the new campaign directly, return after a phone interruption and finish it in EN or BN. Produce a candidate without publishing to production.

**Edit** · `index.html`, `src/main.js`, `src/core/{session,renderer,quality,input,saveService,saveMigration}.js`, `src/world/{stream,registry}.js`, `src/assets/{modelCache,uiManifest}.js`, `src/ui/{layout.css,hud.js,prepScreen.js,pause.js}`, `src/content/{en,bn}.js`, `src/content/v2/{en,bn}.js`, `tests/{run,save,assets,uiAssets,stream,presentation,i18n,input}.test.js`, `AGENTS.md`. **Add** `tests/release.test.js` and `docs/v2/RELEASE.md`. Fix a defect in its owning file only with a reproducer and focused regression.

1. Rehearse clean install and old saves, all five chapters, loss and resume, map, prep, choices, warnings, phone back/background, orientation and the last recap. Audit actual asset rights, Bengali shaping and audio unlock. Resolve missing mandatory art or record the candidate as provisional. Measure G4. Use dynamic imports to reduce startup code where justified.
2. After the campaign passes, commit a reversible route change on the integration branch only. Share one selector for session, model loading and save service. Default `/` and `/?rework=2` select v2.1. Explicit `/?classic=1` selects classic with its own key. Re-test the production output after this change. Rollback reverts the route commit and preserves save bytes. Do not deploy the old destructive v3 normalizer against progressed saves.
3. Package the entire `dist/` outside Git. Vercel uses the repository root, Node 24, `npm ci`, `npm run build` and output `dist`. No backend or server-side routing required for query strings. Test case-sensitive URL paths, font, WebPs, dynamically imported districts and GLBs from static HTTP. Record commit, commands, phone/browser/quality, p50/p95, counters, visual review, language sign-off, known issues and rollback in RELEASE.md.

**Exit** · `node --test tests/{release,run,save,assets,uiAssets,stream,presentation,i18n,input}.test.js` then G1–G4 including the complete regression suite and production build. Verify both fresh and returning cold starts, ten-minute phone heat test, twenty transfers and keyboard-only desktop. Require real Redmi 14C Chrome evidence for “Redmi verified.” If unavailable, hand over a playable candidate marked phone verification pending. Never auto-merge or publish.

**Paste in Chat 8 · final**

~~~text
Finish Phase 8 only on A-rahim1/tether-and-scarf rework/v2-1. Verify Phase 7. Follow PLAN.md, AGENTS.md, docs/v2/VISUALS.md, the migration checklist and campaign facts. Review both gameplay sequences on Low. Run all release checks, node --test, npm run build and G1–G4. Prove the production routes, EN/BN, all five chapters, offline art fallback and save rollback. If preview is blocked supply a tested complete dist ZIP plus HTTP steps. Keep physical Redmi and final art sign-off separate from browser tests. Commit and push only rework/v2-1. Return SHA, candidate, results, blockers and rollback. Do not merge to main or deploy. This is the last planned chat.
~~~

## How to carry progress between chats

The paste blocks assume you want commits pushed to **one dedicated integration branch** when you send them. If you prefer local-only work, remove push instructions and continue with the same local checkout or provide a complete updated snapshot to the next chat. For the default workflow, attach the planning ZIP once in Chat 1. Later chats should fetch the pushed branch, compare the reported SHA with its history, and read the checked-in plan. Never restart from the original handoff ZIP.

Keep the closing note to one screen. Give the last verified SHA, next phase or unfinished substep, targeted and full test counts, Vite result, playable route, observed device and visual evidence, unresolved failures and next exact action. A failed phase stays in its current chat. The old 21 milestone numbers have no remaining scheduling role.
