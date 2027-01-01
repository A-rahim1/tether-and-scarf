import { loadSave, persistSave, clearSave } from './core/saveService.js';
import {
  PHASES,
  POSTURES,
  createInitialState,
  togglePosture,
  resetRunState,
  setPhase,
  advanceRunClock,
  settleRun,
} from './core/state.js';
import { createRendererBundle, PALETTE } from './core/renderer.js';
import { createInputController } from './core/input.js';
import { createAudio } from './core/audio.js';
import { createFxSystem } from './core/fx.js';
import { loadLevel } from './levels/index.js';
import { createPlayer } from './entities/player.js';
import { createKeeper } from './entities/keeper.js';
import { createEnemies } from './entities/enemies.js';
import { createSquad } from './entities/squad.js';
import { createHud } from './ui/hud.js';
import { createOverlayManager } from './ui/prepScreen.js';
import { createPauseMenu } from './ui/pause.js';

const canvas = document.getElementById('game-canvas');
const touchRoot = document.getElementById('touch-controls');

let saveData = loadSave();
const state = createInitialState(saveData);
const view = createRendererBundle(canvas);
const audio = createAudio();
const fx = createFxSystem(view.scene, view.quality.burstCapacity);
const level = loadLevel(state.districtIndex, view.scene);
const player = createPlayer(view.scene, level);
const keeper = createKeeper(view.scene, level);
const enemies = createEnemies(view.scene, level);
const squad = createSquad(view.scene, state, level);
const input = createInputController();

// Unlock Web Audio cleanly on first pointer/key gesture
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

function unlockAudio() {
  if (!document.hidden) audio.unlock();
}

const isTouchDevice =
  'ontouchstart' in window || navigator.maxTouchPoints > 0;

let elapsedTime = 0;
let lastTime = performance.now();

function syncSave() {
  saveData = persistSave({
    ...saveData,
    districtIndex: state.districtIndex,
    supplyShards: state.supplyShards,
    upgrades: { ...state.upgrades },
  });
}

function resetEntities() {
  resetRunState(state);
  elapsedTime = 0;
  input.clear();
  fx.reset();
  player.reset();
  keeper.reset();
  enemies.reset();
  squad.rebuildFromUpgrades();
  hud.reset();
  state.camera.targetX = level.playerSpawn.x;
  state.camera.targetZ = level.playerSpawn.z;
  view.resetCamera(state.camera);
}

function showPhase(phase, shardsEarned = 0) {
  input.clear();
  setPhase(state, phase);
  input.setEnabled(phase === PHASES.EXECUTE);
  const showTouch = isTouchDevice && phase === PHASES.EXECUTE;
  touchRoot?.classList.toggle('active', showTouch);
  touchRoot?.setAttribute('aria-hidden', String(!showTouch));
  overlays.sync(state, level.meta, shardsEarned);
  hud.update(state, enemies.aliveCount(), 0);
  pauseMenu.sync(phase === PHASES.PAUSE);
  lastTime = performance.now();
}

function deploy() {
  resetEntities();
  showPhase(PHASES.EXECUTE);
  hud.showToast('PROTECT THE KEEPER', 1.1);
  document.getElementById('hud-prep-btn').blur();
}

function pause() {
  if (state.phase === PHASES.EXECUTE) showPhase(PHASES.PAUSE);
}

function resume() {
  if (state.phase !== PHASES.PAUSE || document.hidden) return;
  showPhase(PHASES.EXECUTE);
  document.getElementById('hud-prep-btn').blur();
}

const hud = createHud({
  onPause: pause,
  onToggleMute: () => audio.toggleMute(),
});

const overlays = createOverlayManager({
  onBuyUpgrade: (id) => {
    if (state.phase !== PHASES.PREP || state.supplyShards < 1) return;
    if (id === 'scout' && !state.upgrades.hasScout) {
      state.upgrades.hasScout = true;
      state.supplyShards -= 1;
    } else if (id === 'engineer' && !state.upgrades.hasEngineer) {
      state.upgrades.hasEngineer = true;
      state.supplyShards -= 1;
    } else if (id === 'gas') {
      state.upgrades.gasLevel += 1;
      state.supplyShards -= 1;
    } else if (id === 'blade') {
      state.upgrades.bladeLevel += 1;
      state.supplyShards -= 1;
    } else {
      return;
    }
    audio.playUiClick();
    squad.rebuildFromUpgrades();
    syncSave();
    overlays.sync(state, level.meta);
  },
  onDeploy: () => {
    if (state.phase !== PHASES.PREP) return;
    audio.playUiClick();
    deploy();
  },
  onRetry: () => {
    if (state.phase !== PHASES.DEBRIEF) return;
    audio.playUiClick();
    deploy();
  },
  onOpenPrep: () => {
    if (state.phase !== PHASES.DEBRIEF) return;
    audio.playUiClick();
    showPhase(PHASES.PREP);
  },
  onResetSave: () => {
    if (state.phase !== PHASES.PREP || !window.confirm('Clear purchases, shards and run history?')) return;
    audio.playUiClick();
    saveData = clearSave();
    state.supplyShards = saveData.supplyShards;
    state.upgrades = { ...saveData.upgrades };
    squad.rebuildFromUpgrades();
    overlays.sync(state, level.meta);
  },
});

const pauseMenu = createPauseMenu({
  onResume: resume,
  onRestart: () => {
    if (window.confirm('Abandon this run and restart the district?')) deploy();
  },
  onReturnToPrep: () => {
    if (window.confirm('Abandon this run and return to prep?')) {
      resetEntities();
      showPhase(PHASES.PREP);
    }
  },
});

showPhase(PHASES.PREP);

window.addEventListener('keydown', (event) => {
  if (event.code !== 'Escape' || event.repeat) return;
  if (state.phase === PHASES.EXECUTE || state.phase === PHASES.PAUSE) {
    event.preventDefault();
    if (state.phase === PHASES.EXECUTE) pause();
    else resume();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  lastTime = performance.now();
});

function enterDebrief() {
  let shardsEarned = 0;
  const won = state.run.outcome === 'victory';
  audio.playOutcome(won);

  if (won) {
    shardsEarned = level.meta.rewardShards;
    state.supplyShards += shardsEarned;
    saveData.stats.runsCompleted = (saveData.stats.runsCompleted || 0) + 1;
    fx.spawnBurst(level.gatePos.clone().setY(2.2), {
      color: PALETTE.pylonCyan,
      count: 20,
      speed: 9,
      scale: 1.25,
      life: 0.9,
      gravity: 6,
    });
  }
  saveData.stats.sentinelsDefeated =
    (saveData.stats.sentinelsDefeated || 0) + state.run.sentinelsDefeated;
  syncSave();

  showPhase(PHASES.DEBRIEF, shardsEarned);
}

function updateMission(dt, inp) {
  advanceRunClock(state, dt);
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    return;
  }

  if (inp.posturePressed) {
    const next = togglePosture(state);
    audio.playPosture(next === POSTURES.HOLD);
    hud.showToast(`KEEPER: ${next}`, 0.65);
  }

  const wasGrappling = player.isGrappling();
  const weakAnchors = enemies.getWeakPointAnchors();
  const pStatus = player.update(inp, state, elapsedTime, dt, weakAnchors);

  if (!wasGrappling && pStatus.isGrappling) {
    audio.playGrapple();
    fx.spawnBurst(player.getPosition().clone().setY(1.0), {
      color: PALETTE.pylonCyan,
      count: 6,
      speed: 5,
      scale: 0.75,
      life: 0.28,
      gravity: 4,
    });
  }

  if (pStatus.strikeHit) {
    audio.playSlash(pStatus.strikeHit.isCrit);

    // Scale strike damage by Blade upgrade level (+20% per level past 1)
    const bladeMult = 1 + (state.upgrades.bladeLevel - 1) * 0.2;
    pStatus.strikeHit.damage = Math.round(pStatus.strikeHit.damage * bladeMult);

    const hitRes = enemies.applyPlayerStrike(
      pStatus.strikeHit,
      player.getPosition(),
      state
    );
    if (hitRes.killed) {
      audio.playHit(true, true);
      fx.spawnBurst(pStatus.strikeHit.position, {
        color: 0x5c6a80,
        count: 18,
        speed: 9.5,
        scale: 1.5,
        life: 0.75,
      });
      hud.showToast('SENTINEL DOWN!', 0.9);
    } else if (hitRes.hit && hitRes.isWeak) {
      audio.playHit(true, false);
      fx.spawnBurst(pStatus.strikeHit.position, {
        color: PALETTE.crimson,
        count: 14,
        speed: 8.5,
        scale: 1.05,
        life: 0.48,
      });
      hud.showToast(
        pStatus.strikeHit.isCrit ? 'WEAK-POINT CRIT!' : 'WEAK POINT!',
        0.75
      );
    } else if (hitRes.hit) {
      audio.playHit(false, false);
      fx.spawnBurst(pStatus.strikeHit.position, {
        color: 0xd9e6f2,
        count: 6,
        speed: 5.5,
        scale: 0.65,
        life: 0.26,
      });
      hud.showToast('ARMORED — FLANK REAR!', 0.65);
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

  if (state.run.gateOpening > 0) {
    const focus = Math.min(1, state.run.gateOpening / 0.45);
    state.camera.targetX += (level.gatePos.x - state.camera.targetX) * focus;
    state.camera.targetZ += (level.gatePos.z - state.camera.targetZ) * focus;
  }

  if (settleRun(state)) enterDebrief();
}

const MAX_STEP = 1 / 60;

function loop(now) {
  const previousFrame = lastTime;
  const dt = Math.max(0, Math.min((now - previousFrame) / 1000, MAX_STEP * 3));
  lastTime = now;

  if (!document.hidden && state.phase !== PHASES.PAUSE) {
    elapsedTime += dt;
    if (state.phase === PHASES.EXECUTE && dt > 0) {
      const ready = state.hitStop <= 0;
      const inputFrame = input.sample({
        grapple: ready,
        posture: ready,
        strike: ready && player.canStrike(Math.min(dt, MAX_STEP)),
      }, previousFrame);
      const movement = { moveX: inputFrame.moveX, moveZ: inputFrame.moveZ };
      let remaining = dt;
      let stepInput = inputFrame;
      while (remaining > 0 && state.phase === PHASES.EXECUTE) {
        const step = Math.min(remaining, MAX_STEP);
        updateMission(step, stepInput);
        stepInput = movement;
        remaining -= step;
      }
    } else if (state.phase === PHASES.PREP) {
      state.camera.targetX = Math.sin(elapsedTime * 0.22) * 3.2;
      state.camera.targetZ = Math.cos(elapsedTime * 0.22) * 2.2 - 1.5;
    }

    level.update(elapsedTime, player.getPosition());
    fx.update(dt);
    view.updateAtmosphere(elapsedTime);
    view.updateCamera(state.camera, dt);
    hud.update(state, enemies.aliveCount(), dt, view.offscreenLockDirection(player.getLockPosition()));
  }
  if (!document.hidden) view.renderer.render(view.scene, view.camera);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
