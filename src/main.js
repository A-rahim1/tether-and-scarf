import { loadSave } from './core/saveService.js';
import {
  createInitialState,
  togglePosture,
} from './core/state.js';
import { createRendererBundle } from './core/renderer.js';
import { createInputController } from './core/input.js';
import { loadLevel } from './levels/index.js';
import { createPlayer } from './entities/player.js';

const canvas = document.getElementById('game-canvas');
const badgeTitle = document.querySelector('#status-badge strong');
const statusText = document.getElementById('status-text');

const saveData = loadSave();
const state = createInitialState(saveData);
const view = createRendererBundle(canvas);
const level = loadLevel(state.districtIndex, view.scene);
const player = createPlayer(view.scene, level);
const input = createInputController();

if (badgeTitle) {
  badgeTitle.textContent = `TETHER & SCARF — ${level.meta.name.toUpperCase()}`;
}

let lastTime = performance.now();
let elapsedTime = 0;
let critFlashTimer = 0;

function update(dt) {
  const inp = input.sample();

  if (inp.posturePressed) {
    togglePosture(state);
  }

  // Brief hit-stop freeze on Momentum Crits for punchy impact feel
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    view.updateCamera(state.camera, dt);
    return;
  }

  const pStatus = player.update(inp, state, elapsedTime, dt);
  if (pStatus.strikeHit?.isCrit) {
    critFlashTimer = 0.7;
  }
  critFlashTimer = Math.max(0, critFlashTimer - dt);

  level.update(elapsedTime);
  view.updateAtmosphere(elapsedTime, dt);
  view.updateCamera(state.camera, dt);

  if (statusText) {
    const gasPct = Math.round((state.run.gas / state.run.maxGas) * 100);
    if (critFlashTimer > 0) {
      statusText.textContent = `MOMENTUM CRIT! · Gas ${gasPct}%`;
    } else if (pStatus.isGrappling) {
      statusText.textContent = `TETHERED · E/J to Crit · Gas ${gasPct}%`;
    } else if (pStatus.isCritReady) {
      statusText.textContent = `CRIT READY · E/J · Gas ${gasPct}%`;
    } else {
      statusText.textContent = `Gas ${gasPct}% · ${state.run.posture} · Space/Shift Grapple`;
    }
  }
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
