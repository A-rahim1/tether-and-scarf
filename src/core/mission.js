import { createNavigation } from './navigation.js';
import { GATE_OPEN_SECONDS, POSTURES, resetRunState } from './state.js';
import { createPlayer } from '../entities/player.js';
import { createKeeper } from '../entities/keeper.js';
import { createEnemies } from '../entities/enemies.js';
import { createSquad } from '../entities/squad.js';
import { loadLevel } from '../levels/index.js';

const near = (a, b, radius) => Math.hypot(a.x - b.x, a.z - b.z) <= radius;

export function createMissionOwner(scene, state) {
  let current = null;

  function dispose() {
    if (!current) return;
    for (const part of current.parts) part.dispose();
    current = null;
  }

  function start(checkpoint) {
    if (!checkpoint) return null;
    dispose();
    state.upgrades = checkpoint.upgrades;
    resetRunState(state);
    const level = loadLevel(checkpoint.chapter, scene);
    const navigation = createNavigation(level);
    const player = createPlayer(scene, level);
    const keeper = createKeeper(scene, level, navigation);
    const enemies = createEnemies(scene, level, navigation);
    const squad = createSquad(scene, state, level, navigation);
    const mission = {
      parts: [player, keeper, enemies, squad, level],
      level, player, keeper, enemies, squad,
      choice: checkpoint.choice, objective: level.meta.objective,
      stage: 0, elapsed: 0, clueRead: false, warned: false, relayCharge: 0,
    };
    current = mission;
    if (checkpoint.choice) applyChoice(mission, checkpoint.choice);
    return mission;
  }

  function applyChoice(mission, choice) {
    if (mission !== current) return;
    mission.choice = choice;
    const { level, player, keeper } = mission;
    const { run } = state;
    if (level.meta.id === 1) {
      run.placementId = choice;
      keeper.order(player.getPosition(), state);
    } else if (level.meta.id === 2 && mission.stage === 1) {
      level.activateRoute(choice);
      mission.objective = choice === 'shortcut' ? 'roofShortcut' : 'roofReturn';
      if (choice === 'returnLine') run.gas = run.maxGas;
      mission.stage = 2;
    } else if (level.meta.id === 3) {
      level.activateRoute(choice);
      run.placementId = 'bridgeShelter';
      if (choice === 'shelter' && run.posture === POSTURES.FOLLOW) keeper.order(player.getPosition(), state);
      mission.objective = choice === 'shelter' ? 'bridgeClear' : 'bridgeRelay';
    }
  }

  function advance(mission, dt) {
    if (mission !== current) return null;
    const { level, player, keeper, enemies, choice } = mission;
    const { run } = state;
    const position = player.getPosition();
    if (level.meta.id === 2) {
      if (mission.stage === 0 && near(position, level.high, 2.8) && position.y >= 2.5) {
        mission.stage = 1;
        level.restoreAnchor();
        run.gateProgress = 0.5;
        if (!choice) return 'choose';
        applyChoice(mission, choice);
        return 'roofRestored';
      }
      if (mission.stage === 2 && near(position, level.drops[choice], 2) && position.y < 1.6) {
        mission.stage = 3;
      }
      if (mission.stage === 3) finish(run, dt);
    } else if (level.meta.id === 3) {
      if (mission.stage === 0 && choice === 'shelter' && enemies.aliveCount() === 0) {
        mission.stage = 1;
        mission.objective = 'bridgeBypass';
        run.gateProgress = 0.5;
      }
      if (mission.stage === 1 && choice === 'shelter' && near(position, level.bypass, 2)) {
        mission.stage = 2;
      }
      if (mission.stage === 0 && choice === 'together') {
        const ready = near(position, level.relay, 3.4) && near(keeper.getPosition(), level.relay, 3.4) &&
          run.posture === POSTURES.FOLLOW && run.keeperStatus !== 'recovering';
        mission.relayCharge = ready ? Math.min(2.5, mission.relayCharge + dt) : 0;
        run.gateProgress = mission.relayCharge / 5;
        keeper.setRelayChannel(ready);
        if (mission.relayCharge >= 2.5) {
          keeper.setRelayChannel(false);
          mission.stage = 2;
        }
      }
      if (mission.stage === 2 && mission.objective !== 'bridgeExit') {
        level.openExit(choice);
        mission.objective = 'bridgeExit';
        run.gateProgress = 0.75;
      }
      if (mission.stage === 2 && near(position, level.gatePos, 2) && position.y < 1.6) {
        mission.stage = 3;
      }
      if (mission.stage === 3) {
        finish(run, dt);
        level.finishCrossing(run.gateOpening / GATE_OPEN_SECONDS);
      }
    }
    return null;
  }

  return { start, dispose, advance, applyChoice, get current() { return current; } };
}

function finish(run, dt) {
  run.gateProgress = 1;
  run.gateOpening = Math.min(GATE_OPEN_SECONDS, run.gateOpening + dt);
}
