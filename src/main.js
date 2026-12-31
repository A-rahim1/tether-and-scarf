import { loadSave, persistSave, clearSave } from './core/saveService.js';
import {
  PHASES,
  createInitialState,
  togglePosture,
  resetRunState,
  setPhase,
} from './core/state.js';
import { createRendererBundle } from './core/renderer.js';
import { createInputController } from './core/input.js';
import { loadLevel } from './levels/index.js';
import { createPlayer } from './entities/player.js';
import { createKeeper } from './entities/keeper.js';
import { createEnemies } from './entities/enemies.js';
import { createSquad } from './entities/squad.js';
import { createHud } from './ui/hud.js';
import { createOverlayManager } from './ui/prepScreen.js';

const canvas = document.getElementById('game-canvas');
const touchRoot = document.getElementById('touch-controls');

let saveData = loadSave();
const state = createInitialState(saveData);
const view = createRendererBundle(canvas);
const level = loadLevel(state.districtIndex, view.scene);
const player = createPlayer(view.scene, level);
const keeper = createKeeper(view.scene, level);
const enemies = createEnemies(view.scene, level);
const squad = createSquad(view.scene, state, level);
const input = createInputController();

const isTouchDevice =
  'ontouchstart' in window || navigator.maxTouchPoints > 0;

let lastShardsEarned = 0;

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
  player.root.position.copy(level.playerSpawn);
  player.velocity.set(0, 0, 0);
  keeper.reset();
  enemies.reset();
  squad.rebuildFromUpgrades();
}

function updateTouchVisibility() {
  if (!touchRoot) return;
  const showTouch = isTouchDevice && state.phase === PHASES.EXECUTE;
  touchRoot.classList.toggle('active', showTouch);
}

const hud = createHud({
  onOpenPrep: () => {
    setPhase(state, PHASES.PREP);
    overlays.sync(state, level.meta);
    updateTouchVisibility();
  },
});

const overlays = createOverlayManager({
  onBuyUpgrade: (id) => {
    if (state.supplyShards < 1) return;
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
    squad.rebuildFromUpgrades();
    syncSave();
    overlays.sync(state, level.meta);
  },
  onDeploy: () => {
    resetEntities();
    setPhase(state, PHASES.EXECUTE);
    overlays.sync(state, level.meta);
    updateTouchVisibility();
    hud.showToast('PROTECT THE KEEPER', 1.1);
  },
  onRetry: () => {
    resetEntities();
    setPhase(state, PHASES.EXECUTE);
    overlays.sync(state, level.meta);
    updateTouchVisibility();
  },
  onOpenPrep: () => {
    setPhase(state, PHASES.PREP);
    overlays.sync(state, level.meta);
    updateTouchVisibility();
  },
  onResetSave: () => {
    saveData = clearSave();
    state.supplyShards = saveData.supplyShards;
    state.upgrades = { ...saveData.upgrades };
    squad.rebuildFromUpgrades();
    overlays.sync(state, level.meta);
  },
});

// Start on the Tactical Prep screen for the full Prep -> Execute -> Debrief loop
setPhase(state, PHASES.PREP);
overlays.sync(state, level.meta);
updateTouchVisibility();

let lastTime = performance.now();
let elapsedTime = 0;

function enterDebrief() {
  if (state.run.outcome === 'victory') {
    lastShardsEarned = level.meta.rewardShards;
    state.supplyShards += lastShardsEarned;
    saveData.stats.runsCompleted = (saveData.stats.runsCompleted || 0) + 1;
  } else {
    lastShardsEarned = 0;
  }
  saveData.stats.sentinelsDefeated =
    (saveData.stats.sentinelsDefeated || 0) + state.run.sentinelsDefeated;
  syncSave();

  setPhase(state, PHASES.DEBRIEF);
  overlays.sync(state, level.meta, lastShardsEarned);
  updateTouchVisibility();
}

function update(dt) {
  const inp = input.sample();

  // Gentle live courtyard orbit while on Prep/Debrief
  if (state.phase !== PHASES.EXECUTE) {
    state.camera.targetX = Math.sin(elapsedTime * 0.22) * 3.2;
    state.camera.targetZ = Math.cos(elapsedTime * 0.22) * 2.2 - 1.5;
    level.update(elapsedTime);
    view.updateAtmosphere(elapsedTime, dt);
    view.updateCamera(state.camera, dt);
    hud.update(state, enemies.aliveCount(), dt);
    return;
  }

  if (inp.posturePressed && !state.run.outcome) {
    const next = togglePosture(state);
    hud.showToast(`KEEPER: ${next}`, 0.65);
  }

  // Brief hit-stop freeze on Momentum Crits & weak-point hits
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    view.updateCamera(state.camera, dt);
    return;
  }

  const weakAnchors = enemies.getWeakPointAnchors();
  const pStatus = player.update(inp, state, elapsedTime, dt, weakAnchors);

  if (pStatus.strikeHit) {
    // Scale strike damage by Blade upgrade level (+20% per level past 1)
    const bladeMult = 1 + (state.upgrades.bladeLevel - 1) * 0.2;
    pStatus.strikeHit.damage = Math.round(pStatus.strikeHit.damage * bladeMult);

    const hitRes = enemies.applyPlayerStrike(
      pStatus.strikeHit,
      player.getPosition(),
      state
    );
    if (hitRes.killed) {
      hud.showToast('SENTINEL DOWN!', 0.9);
    } else if (hitRes.hit && hitRes.isWeak) {
      hud.showToast(
        pStatus.strikeHit.isCrit ? 'WEAK-POINT CRIT!' : 'WEAK POINT!',
        0.75
      );
    } else if (hitRes.hit) {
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

  if (state.run.outcome) {
    enterDebrief();
  }

  level.update(elapsedTime);
  view.updateAtmosphere(elapsedTime, dt);
  view.updateCamera(state.camera, dt);
  hud.update(state, enemies.aliveCount(), dt);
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
