# Working on Tether & Scarf

Follow [PLAN.md](PLAN.md) for the eight-chat v2.1 build. Start with [branch evidence](docs/v2/AUDIT.md). Read [runtime and migration contracts](docs/v2/ARCHITECTURE.md) and the [Memory Dam ledger](docs/v2/CAMPAIGN.md) for relevant work. For character, world, HUD and camera work use [the seven gameplay references](docs/v2/VISUALS.md). Check actual gameplay frames and record any provisional art. The previous Part 5 and 21-milestone queue are retired.

## Scope and workflow

- Follow the current user request. A request for planning or review authorizes documentation or review only. The roadmap describes future work and does not authorize starting implementation.
- Before editing, inspect `git status --short --branch`, `git log -1 --oneline` and the files involved. Preserve local work. Check the actual feature state against the plan, especially after another thread has worked here.
- Work only on the requested v2.1 phase and its targeted tests. Keep earlier districts, saves, desktop controls and touch controls playable. If a dependency forces a boundary change, explain the specific need and keep the change small. Avoid unrelated cleanup or package upgrades.
- The asset branch is `chore/redmi14c-v2-1-plan`. Integrate `rework/v2` once in Phase 1 on `rework/v2-1`. Later chats continue that verified line. Commit and push only when requested. Keep the ignored source art and local ZIPs out of Git. Keep publishing, merging and renaming under the owner's control. Never include credentials, personal reference photos, generated builds, browser profiles or device logs in a commit.
- Report changed files, verification results, device and browser, measured performance if available, remaining gaps and the next playable checkpoint. Distinguish simulation, software WebGL and physical-device results.

## Runtime and commands

Use vanilla JavaScript ES modules, Vite, Three.js WebGL, DOM/CSS UI, Web Audio and versioned localStorage. Use npm and the committed lockfile. The prototype resolves Vite 8.4.6 and Three.js 0.188.0. Vite requires Node `^20.19.0 || >=22.12.0`. Node 24 LTS is a suitable default. Run commands from the repository root.

| Command | Purpose |
| --- | --- |
| `node --version` and `npm --version` | Record the environment. |
| `npm ci` | Reproduce a clean dependency tree on first setup or after a lockfile change. It replaces node_modules. |
| `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` | Start local development at http://127.0.0.1:5173/ . |
| `npm run build` | Build the production bundle in dist. Check the exit code, warnings and compressed sizes. |
| `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort` | Serve the latest build at http://127.0.0.1:4173/ . Rebuild after edits. |
| `node --test` | Run the Node regression suite. The art branch passed 41 cases in eight files. The combined baseline passed 64 in eleven. |
| `git diff --check` and `git status --short` | Check whitespace in tracked changes and confirm scope, including newly created files. Use `git diff --cached --check` for staged work. |

The audited package defines only dev, build and preview. There is no npm test, lint, typecheck or browser automation script at baseline. Use the built-in Node test runner for existing and new regression cases. Browser smoke tests and real-device checks are in PLAN.md. A successful build alone does not establish playability.

If the default npm cache is unwritable, use `npm ci --cache /workspace/scratch/npm-cache` in this Cloud workspace. For Android testing on a trusted LAN, run `npm run preview -- --host 0.0.0.0 --port 4173 --strictPort` from a machine the phone can reach and open `http://<machine-LAN-IP>:4173/` in Android Chrome. For Cloud use a private preview when available. Keep a consistent origin for reload tests because browser storage is origin-specific.

## Engineering and performance

- Keep one animation loop. Sample queued actions once, update simulation with bounded time steps, then render. Pause safely on visibility loss. Clear stale keys, touches, timers, camera impulses and target references on the appropriate pause or reset boundary.
- Keep one active district and one adjacent gate or bridge shell. Reject stale loads and reference-count shared GLB templates. Remove listeners, release owned geometries, materials and textures and stop outstanding callbacks on teardown. Share repeated meshes, reuse effect buffers and avoid per-frame DOM writes when values are unchanged.
- Keep gameplay rules independent of language and rendering. Use stable IDs for levels, choices and dialogue. Route every save read, migration, write and reset through `src/core/saveService.js`. Protect the existing v1/v2 key `tether_and_scarf_save` during v3 import. Keep keys stable across a title change. Never silently overwrite an unknown newer schema.
- Support Bangla and English across every player-facing surface. Use native text rendering with Bengali shaping, check real strings at phone sizes and store the language preference. Keep both languages in sync as content is added.
- Aim for sustained 30 FPS or better on a mid-range Android phone in Chrome and 60 FPS on a typical laptop browser. Use PLAN.md for sample durations and frame-time checks. On Redmi 14C start at pixel ratio 1, cap at 1.25 and about one million drawing pixels. Cap desktop at 2. See PLAN.md G4 for budgets. Reduce shadows, particles and resolution first. Maintain the same input, collision, warning timing and simulation on both profiles.
- Use an elevated chase view, drag look, readable warnings and four gameplay inputs (movement, Rope, Strike, Dodge). Keep portraits non-blocking and pause combat for the tactical map. Use GLTFLoader and AnimationMixer for v2 actors. Attach scarf.js to an animated neck socket. Keep character and world designs original and retain license notices. Keep sensitive likeness references outside the repository.

## Handoff and verification

- Run the current phase tests, all Node tests, Vite build and G1–G4 in PLAN.md. Keep gameplay, model, save and localization tests together with the feature. Verify fresh and saved boot with zero UI WebP requests before explicit use.
- Use the preview route specified in PLAN.md. A previous preview portal denied access and shared Chrome lacked WebGL. Check local HTTP, real canvas rendering and input separately. If the portal fails, try an available WebGL browser. Package all of dist outside Git if a download is needed. With the ZIP extracted, run `python3 -m http.server 4173 --bind 127.0.0.1` inside the directory containing index.html and browse to the correct path. Test that package, record any blocked play checks and avoid changing access settings.
- If two distinct approaches fail the same reproducible high-risk test, report the smallest failing case, attempted fixes and why a stronger reasoning model may help. Ask the user to switch if available. Continue independent checks. Do not claim to switch their model or promise a subscription limit.
- End with the verified branch and SHA, changed areas, checks and measurements, open risks and next numbered phase or substep. No release claim without phone evidence.
