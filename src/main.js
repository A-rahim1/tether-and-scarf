import { loadSave } from './core/saveService.js';
import {
  createInitialState,
  togglePosture,
  resetRunState,
} from './core/state.js';
import { createRendererBundle } from './core/renderer.js';
import { createInputController } from './core/input.js';
import { loadLevel } from './levels/index.js';
import { createPlayer } from './entities/player.js';
import { createKeeper } from './entities/keeper.js';
import { createEnemies } from './entities/enemies.js';
import { createSquad } from './entities/squad.js';

const canvas = document.getElementById('game-canvas');
const badgeTitle = document.querySelector('#status-badge strong');
const statusText = document.getElementById('status-text');

const saveData = loadSave();
const state = createInitialState(saveData);
const view = createRendererBundle(canvas);
const level = loadLevel(state.districtIndex, view.scene);
const player = createPlayer(view.scene, level);
const keeper = createKeeper(view.scene, level);
const enemies = createEnemies(view.scene, level);
const squad = createSquad(view.scene, state, level);
const input = createInputController();

if (badgeTitle) {
  badgeTitle.textContent = `TETHER & SCARF — ${level.meta.name.toUpperCase()}`;
}

let lastTime = performance.now();
let elapsedTime = 0;
let flashMsg = '';
let flashTimer = 0;

function setFlash(msg, dur = 0.75) {
  flashMsg = msg;
  flashTimer = dur;
}

function restartRun() {
  resetRunState(state);
  player.root.position.copy(level.playerSpawn);
  player.velocity.set(0, 0, 0);
  keeper.reset();
  enemies.reset();
  squad.rebuildFromUpgrades();
  setFlash('Run reset', 0.6);
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR' && state.run.outcome) {
    restartRun();
  }
});

function update(dt) {
  const inp = input.sample();

  if (inp.posturePressed && !state.run.outcome) {
    const next = togglePosture(state);
    setFlash(`Keeper: ${next}`, 0.7);
  }

  // Brief hit-stop freeze on Momentum Crits & weak-point hits
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    view.updateCamera(state.camera, dt);
    return;
  }

  if (!state.run.outcome) {
    state.run.elapsed += dt;
    const weakAnchors = enemies.getWeakPointAnchors();
    const pStatus = player.update(inp, state, elapsedTime, dt, weakAnchors);

    if (pStatus.strikeHit) {
      const hitRes = enemies.applyPlayerStrike(
        pStatus.strikeHit,
        player.getPosition(),
        state
      );
      if (hitRes.killed) {
        setFlash('SENTINEL DOWN!', 0.9);
      } else if (hitRes.hit && hitRes.isWeak) {
        setFlash(pStatus.strikeHit.isCrit ? 'WEAK-POINT CRIT!' : 'WEAK POINT!', 0.75);
      } else if (hitRes.hit) {
        setFlash('ARMORED — FLANK REAR!', 0.65);
      }
    }

    const squadBonus = squad.update(
      player.getPosition(),
      keeper.getPosition(),
      enemies,
      state,
      elapsedTime,
      dt
    );

    keeper.update(player.getPosition(), state, elapsedTime, dt, squadBonus);
    enemies.update(
      player.getPosition(),
      keeper,
      squadBonus.aggroTargets,
      state,
      elapsedTime,
      dt
    );
  }

  level.update(elapsedTime);
  view.updateAtmosphere(elapsedTime, dt);
  view.updateCamera(state.camera, dt);

  flashTimer = Math.max(0, flashTimer - dt);

  if (statusText) {
    const gasPct = Math.round((state.run.gas / state.run.maxGas) * 100);
    const gatePct = Math.round(state.run.gateProgress * 100);
    const alive = enemies.aliveCount();

    if (state.run.outcome === 'victory') {
      statusText.textContent = 'GATE UNLOCKED — VICTORY! (Press R to replay)';
    } else if (state.run.outcome === 'defeat') {
      statusText.textContent = 'DEFEATED — Press R to retry';
    } else if (flashTimer > 0) {
      statusText.textContent = flashMsg;
    } else {
      statusText.textContent = `HP ${state.run.playerHp} · Keeper ${state.run.keeperHp} · Gas ${gasPct}% · Gate ${gatePct}% · Sentinels ${alive}`;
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
