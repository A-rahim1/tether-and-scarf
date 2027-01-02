# Tether & Scarf · Gameplay art direction

[Eight phases](../../PLAN.md) · [Asset pipeline and tests](ARCHITECTURE.md) · [Story](CAMPAIGN.md)

Use the seven images the owner shared after the first v2.1 plan as art direction. This guide records them in upload order so another chat can work without the originals. They comprise three character sheets, two gameplay mockups and two portraits. The chapter cards still guide geography and lighting. The gameplay frames guide what the player should see while moving. Story and input rules govern what happens.

## Character lineup

Measure standing height on a shared floor plane from boot soles to crown in a neutral pose. Exclude scarf, hood tips and equipment. With V at scale 1, K is about 1.042 and the Archivist about 1.139 in **height**. Calibrate each imported rig from its actual bounds. Do not multiply those ratios blindly onto unrelated GLB scales. Retest ground contact, eye line, camera and sockets after fitting.

| Reference | Appearance to preserve | What should read on a phone |
| --- | --- | --- |
| 1 · Keeper turnaround | 172 cm. Loose, untied wavy brown hair. Grey hood down, weathered long grey travel jacket with rolled sleeves and a split back, cream lace-up shirt, brown cross-belts, hip pouch, dark trousers and boots. A brass key on a dark cord has a rounded double-lobed bow. | From behind, the lowered hood, long hem and brown hair separate K from V. From the front, frame the key against cream. Give the key a brief warm highlight when K verifies a lock. Keep the working Key-Cylinder inside this key-shaped housing. |
| 2 · Vanguard turnaround | 165 cm. Compact athletic build with soft proportions, short dark bob, thick woven crimson wrap, blue-grey cropped jacket, pale undershirt, crossed leather straps on the back, gloves, rope coil, belt hardware and travel boots. | From chase view, preserve the red collar, swept scarf tails, dark bob, X harness and hip coil. Keep the wrap seated at the neck. Animate the trailing fabric from the collar socket. A visible rope leaves the hand or rig and stays aligned to the selected socket. The hip coil is stowed gear. Retain twin blades for Strike. |
| 3 · Archivist turnaround | 188 cm. Tall, still human figure. Deep charcoal cowl, exposed pale lower face, narrow warm eye lights, layered weathered dark cloak, brass collar clasps, seal, key ring and gauntlets. | Read the hood and two narrow lights even in the small intercept. Treat light as a device cue. Show the gauntlet at the cut cable. Keep insignia indistinct until the Archives confirms access. The Warden is a different character. Use the existing portraits for transmissions. A full 3D Archivist is optional. |
| 6 · K portrait | Warm brown eyes, pronounced eyebrows, center-parted loose waves around the ears, focused neutral expression, laced cream neckline and brass key. | Use the portrait to check face and hair consistency against the existing neutral, alert and relieved cut-ins. Keep the eyes clear of the speech panel edge. |
| 7 · V portrait | Dark brown eyes, soft jawline, swept bangs, chin-length bob, slight smile, textured deep red scarf and leather strap. | Preserve the face shape, bangs and scarf across expressions. Keep fine knit detail in the close-up. At chase distance, cloth color, folds and motion do the work. |

**Style** · Clear anime-inspired faces and silhouettes in a grounded, hand-painted industrial city. Use a few broad planes of light and shade, restrained edge accents, matte stone, dark wood, worn leather and selective metal highlights. Spend detail near the hands, scarf, key and interactable surfaces. Distant buildings can share silhouettes and haze. Preserve open sky outdoors and deep sight lines indoors.

## Two playable compositions

### 4 · Sunken Archives, chapter 3, Phase 5B

**The player should see the way across before pressing Rope.** Start behind V, slightly left of center, looking down a tall vaulted gallery. Shelves and stone arches frame the edges. A warm upper window lights the far landing. Cool teal water fills the drop. A rope bridge crosses behind the action. K has a continuous dry route along the right gallery. His route must still work when V takes the high line.

- Put the active beam above and right of V. A cyan anchor reticle marks the specific socket. A hollow diamond identifies the distant landing. Keep the aim line, landing and nearby danger clear of text.
- During the swing, V grips the taut line with raised arms. Her hips follow the arc, legs trail and scarf lags behind the change of direction. Keep the landing visible through release. The camera must also work after a manual yaw or a missed latch.
- Suggest high-window light with vertex tints and simple bright floor shapes. Use instanced shelf fronts, repeated arch sections, a few steam wisps and narrow animated spill strips. Skip individual book meshes, reflective water and volumetric light.
- Compare three live frames from the same route at approach, mid-swing and supported landing. Verify K can regroup, a miss is recoverable and no hint covers the socket.

### 5 · Ash Foundry, chapter 4, Phase 6

**The player should see the Warden's wind-up and a safe escape together.** Place V in the lower foreground, slightly left of center. K starts offset to the left near cover. The Warden approaches in the middle distance on a wide stone-and-iron viaduct. Stacks, cranes, chains and orange furnace openings mass on the left. Keep the right edge open to receding bridge arches, rushing water and a cool mountain skyline.

- Build a broad mechanical silhouette with heavy forearms, jointed dark armor, hot seams and a circular amber core. Distinguish a closed plate from an exposed strike window by shape and animation. Keep K clear of the main attack line unless his chosen action puts him at risk.
- The red floor warning must match the actual hit area and timing. Give it a visible advancing edge and a pose cue. Pull back smoothly for a slam or large Yank. Keep V, the attack boundary and an escape lane in frame without taking aim away.
- Fake furnace light with emissive faces and nearby warm tints. Batch spans and rails, layer haze and reuse a small smoke pool. Keep the skyline visible on Low. Never sacrifice a warning for scenery.
- Compare approach, full warning and exposed-core frames. Test flank and pillar solutions, camera recovery and reduced motion. Repeat with Bangla text at the shortest supported landscape height.

## One HUD across both scenes

Use the Foundry frame for the compact utility icons and thumb positions. Use the Archives frame for targeting, rescue state and short teaching hints. Keep the same positions across chapters.

| Region | Decision |
| --- | --- |
| Upper left | A translucent charcoal panel with a red health bar and amber gas bar, readable numbers and compact labels. Thin light edges and solid text remain readable over sky and furnace light. |
| Upper middle | One short chapter and objective line. Allow a compact second line for BN or shorten the chapter label. A percentage may appear only when real objective progress exists. The mockups' 38% and 62% are sample values. Never substitute these for verified evidence. |
| Upper right | Compact sound and two-bar Pause SVGs with localized accessible names. Retain the planned map utility. Collapse sound into Pause first if space is tight. Keep all utilities clear of drag look. |
| Lower left | Translucent circular stick with an easy-to-see red thumb cap. Preserve diagonal movement and independent touch ownership. |
| Lower right | Rope sits just left of Strike, Dodge above Strike. Use a hook-and-coil silhouette for Rope and crossed blades for Strike, with localized names and tutorial labels. Dodge stays plain localized text without arrow decoration. Identical hit areas across states. |
| Feedback | Cyan identifies a valid Rope target. Use a different symbol for Swing, Pull-Up or Yank. Show a single rescue pip on Rope when available. Warm gold marks the short momentum Strike opportunity. Use shape and motion as well as color. |
| Speech and hints | One compact, dismissible teaching line or portrait at a time. Warnings win. When a target projects beneath a hint, move or suppress the hint. Clear it on success. Use DOM text, Bengali shaping and no full-screen blur. |

The Archives illustration says to release Rope. The planned input uses a second press. Teach the action precisely. **EN** “Tap Rope again to let go.” **BN** “ছাড়তে আবার দড়ি চাপুন।” Match the shipped Rope label in each language. Test that lifting a finger after the initial tap keeps the swing attached.

## Review evidence

- **Phase 2** · Compare V and K side by side on level ground, front and back. Capture the normal gameplay view with K ahead. Check the portrait against the model. Flag approximate rigs, including an unmodified Knight or Rogue, as provisional. Clothing, hair and equipment may require a custom rigged mesh even if the current animations are reusable.
- **Phase 3** · Record one successful swing and one rescue. Inspect collar, hand-to-rope alignment, visible mode, rescue pip, momentum cue and simultaneous touches. Keep V near one-third of usable screen height in normal chase.
- **Phases 4–7** · Keep portraits consistent with 6 and 7, verify the Chapter 2 intercept against 3, then capture the two three-frame sequences above. Recheck the key and scarf at the final console. Compare in-engine views with HUD on and off, without replacing a scene with a painted plate.
- **Phase 8** · Review 740×320 and 800×360 in both languages, desktop and physical Redmi when available. Require 48 CSS px targets and 8 px gaps. Test a live warning, right-side drag and long Bangla hint together. Record observed gaps and the device used. Apply PLAN.md G1–G4 throughout.

The seven reference images are design inputs. Keep them outside the public build. Continue using the 17 staged WebPs on demand. No new startup downloads, UI texture uploads or permanent reference panels are needed.
