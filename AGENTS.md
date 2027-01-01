# Working on Tether & Scarf

This file applies to this repository. Read [PLAN.md](PLAN.md) for the design, baseline defects, file boundaries and acceptance checks. Tether & Scarf is a working title. The last audited prototype is `ee6354b` on `main`. Its commit message "Part 5 - Polish" refers to the original prototype. The five rebuild parts in PLAN.md start **after** that commit.

## Scope and workflow

- Follow the current user request. A request for planning or review authorizes documentation or review only. The roadmap describes future work and does not authorize starting implementation.
- Before editing, inspect `git status --short --branch`, `git log -1 --oneline` and the files involved. Preserve local work. Check the actual feature state against the plan, especially after another thread has worked here.
- For a requested rebuild part, use the exact file scope in PLAN.md. Keep earlier districts, saves, desktop controls and touch controls playable. If a dependency forces a boundary change, explain the specific need and keep the change small. Avoid unrelated cleanup or package upgrades.
- Prefer one reviewable branch per requested part, with small commits when requested. Keep publishing, merging and renaming under the owner's control. Never include credentials, personal reference photos, generated builds, browser profiles or device logs in a commit.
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
| `node --test` | Run all Node regression tests **after** the first planned test files exist. Confirm tests were discovered. |
| `git diff --check` and `git status --short` | Check whitespace in tracked changes and confirm scope, including newly created files. Use `git diff --cached --check` for staged work. |

The audited package defines only dev, build and preview. There is no npm test, lint, typecheck or browser automation script at baseline. Use the built-in Node test runner for the planned regression cases. Browser smoke tests and real-device checks are in PLAN.md. A successful build alone does not establish playability.

If the default npm cache is unwritable, use `npm ci --cache /workspace/scratch/npm-cache` in this Cloud workspace. For Android testing on a trusted LAN, run `npm run preview -- --host 0.0.0.0 --port 4173 --strictPort` from a machine the phone can reach and open `http://<machine-LAN-IP>:4173/` in Android Chrome. For a remote Cloud workspace use its authenticated preview or a tunnel. Keep a consistent origin for reload tests because browser storage is origin-specific.

## Engineering and performance

- Keep one animation loop. Sample queued actions once, update simulation with bounded time steps, then render. Pause safely on visibility loss. Clear stale keys, touches, timers, camera impulses and target references on the appropriate pause or reset boundary.
- Give each level one lifetime. Remove listeners, release owned geometries, materials and textures and stop outstanding callbacks on teardown. Share repeated meshes, reuse effect buffers and avoid per-frame DOM writes when values are unchanged.
- Keep gameplay rules independent of language and rendering. Use stable IDs for levels, choices and dialogue. Route every save read, migration, write and reset through `src/core/saveService.js`. Preserve the existing key `tether_and_scarf_save` across a title change. Never silently overwrite an unknown newer schema.
- Support Bangla and English across every player-facing surface. Use native text rendering with Bengali shaping, check real strings at phone sizes and store the language preference. Keep both languages in sync as content is added.
- Aim for sustained 30 FPS or better on a mid-range Android phone in Chrome and 60 FPS on a typical laptop browser. Use PLAN.md for sample durations and frame-time checks. Start mobile at pixel ratio 1–1.25, cap at 1.5, and cap desktop at 2. Reduce shadows, particles and resolution first. Maintain the same input, collision, warning timing and simulation on both profiles.
- Preserve the elevated camera, readable floor warnings, three primary touch actions and keyboard equivalents. Keep character and world designs original. Use small procedural or licensed assets and retain license notices. Keep sensitive likeness references outside the repository.
