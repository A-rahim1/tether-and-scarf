/**
 * Central game state for Tether & Scarf.
 * Covers the 3-phase loop (prep -> execute -> debrief), tactical resources,
 * entity posture, and lightweight camera juice state.
 */

export const PHASES = Object.freeze({
  PREP: 'prep',
  EXECUTE: 'execute',
  PAUSE: 'pause',
  DEBRIEF: 'debrief',
});

export const POSTURES = Object.freeze({
  FOLLOW: 'FOLLOW',
  HOLD: 'HOLD',
});

export function createInitialState(saved = null) {
  return {
    phase: PHASES.PREP,
    districtIndex: saved?.districtIndex ?? 1,
    supplyShards: saved?.supplyShards ?? 3,
    upgrades: {
      gasLevel: saved?.upgrades?.gasLevel ?? 1,
      bladeLevel: saved?.upgrades?.bladeLevel ?? 1,
      hasScout: saved?.upgrades?.hasScout ?? false,
      hasEngineer: saved?.upgrades?.hasEngineer ?? false,
    },
    run: {
      elapsed: 0,
      gas: 100,
      maxGas: 100,
      blades: 4,
      maxBlades: 4,
      playerHp: 100,
      maxPlayerHp: 100,
      keeperHp: 100,
      maxKeeperHp: 100,
      posture: POSTURES.FOLLOW,
      gateProgress: 0, // 0..1
      gateOpening: 0,
      sentinelsDefeated: 0,
      outcome: null, // 'victory' | 'defeat' | null
    },
    camera: {
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      shake: 0,
      tiltX: 0,
      tiltZ: 0,
    },
    hitStop: 0,
  };
}

const listeners = new Set();

export function onStateChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emitStateChange(state, reason = 'update') {
  for (const fn of listeners) {
    fn(state, reason);
  }
}

export function setPhase(state, nextPhase) {
  if (state.phase === nextPhase) return;
  state.phase = nextPhase;
  emitStateChange(state, 'phase');
}

export function togglePosture(state) {
  state.run.posture =
    state.run.posture === POSTURES.FOLLOW ? POSTURES.HOLD : POSTURES.FOLLOW;
  emitStateChange(state, 'posture');
  return state.run.posture;
}

export function resetRunState(state) {
  const maxGas = 100 + (state.upgrades.gasLevel - 1) * 25;
  const maxBlades = 4 + (state.upgrades.bladeLevel - 1) * 2;
  state.run = {
    elapsed: 0,
    gas: maxGas,
    maxGas,
    blades: maxBlades,
    maxBlades,
    playerHp: 100,
    maxPlayerHp: 100,
    keeperHp: 100,
    maxKeeperHp: 100,
    posture: POSTURES.FOLLOW,
    gateProgress: 0,
    gateOpening: 0,
    sentinelsDefeated: 0,
    outcome: null,
  };
  Object.assign(state.camera, { targetX: 0, targetY: 0, targetZ: 0, shake: 0, tiltX: 0, tiltZ: 0 });
  state.hitStop = 0;
  emitStateChange(state, 'resetRun');
}

export function addCameraShake(state, amount) {
  state.camera.shake = Math.min(0.6, Math.max(state.camera.shake, amount));
}

export const GATE_OPEN_SECONDS = 1.1;

export function advanceRunClock(state, dt) {
  if (state.phase === PHASES.EXECUTE && !state.run.outcome) state.run.elapsed += dt;
}

export function settleRun(state) {
  const { run } = state;
  if (state.phase !== PHASES.EXECUTE || run.outcome) return null;

  // Damage and door motion settle together. Lethal damage takes priority on a tie.
  if (run.playerHp <= 0 || run.keeperHp <= 0) {
    run.outcome = 'defeat';
  } else if (run.gateOpening >= GATE_OPEN_SECONDS) {
    run.outcome = 'victory';
  }
  return run.outcome;
}
