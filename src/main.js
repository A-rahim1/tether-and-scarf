import { loadSave } from './core/saveService.js';
import {
  createInitialState,
  togglePosture,
  addCameraShake,
} from './core/state.js';
import {
  createRendererBundle,
  buildEmptyCourtyard,
} from './core/renderer.js';
import { createInputController } from './core/input.js';

const canvas = document.getElementById('game-canvas');
const statusText = document.getElementById('status-text');

const saveData = loadSave();
const state = createInitialState(saveData);
const view = createRendererBundle(canvas);
const courtyard = buildEmptyCourtyard(view.scene);
const input = createInputController();

// Clean Part 1 camera-pan verification inside the empty courtyard
const PAN_SPEED = 11;
const PAN_LIMIT = 12;

let lastTime = performance.now();
let elapsedTime = 0;

function update(dt) {
  const inp = input.sample();

  // Temporary test controls to confirm input + camera shake + posture wiring
  if (Math.abs(inp.moveX) > 0.01 || Math.abs(inp.moveZ) > 0.01) {
    state.camera.targetX = Math.max(
      -PAN_LIMIT,
      Math.min(PAN_LIMIT, state.camera.targetX + inp.moveX * PAN_SPEED * dt)
    );
    state.camera.targetZ = Math.max(
      -PAN_LIMIT,
      Math.min(PAN_LIMIT, state.camera.targetZ + inp.moveZ * PAN_SPEED * dt)
    );
  }

  if (inp.posturePressed) {
    const next = togglePosture(state);
    if (statusText) statusText.textContent = `Posture: ${next}`;
  }

  if (inp.strikePressed) {
    addCameraShake(state, 0.55);
    if (statusText) statusText.textContent = 'Strike input OK';
  }

  if (inp.grapplePressed) {
    addCameraShake(state, 0.35);
    if (statusText) statusText.textContent = 'Grapple input OK';
  }

  courtyard.update(elapsedTime);
  view.updateAtmosphere(elapsedTime, dt);
  view.updateCamera(state.camera, dt);
}

function loop(now) {
  const rawDt = (now - lastTime) / 1000;
  lastTime = now;

  // Clamp dt so tab-switching never explodes physics
  const dt = Math.min(rawDt, 0.05);
  elapsedTime += dt;

  update(dt);
  view.renderer.render(view.scene, view.camera);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
