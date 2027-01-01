import { GATE_OPEN_SECONDS, POSTURES } from '../core/state.js';
import { loadLevel } from '../levels/index.js';

const near = (a, b, radius) => Math.hypot(a.x - b.x, a.z - b.z) <= radius;

function prepareDeployment(mission, state, decisions, withOpening) {
  const { level, keeper, player } = mission;
  const { id, story } = level.meta;
  if (id === 2) keeper.order(player.getPosition(), state);

  const opening = withOpening ? [...story.opening] : [];
  if (withOpening && id === 2 && decisions.market) {
    opening.unshift(decisions.market === 'stall' ? 'stallEcho' : 'bellEcho');
  }
  return {
    opening,
    chooseBeforePlay: id !== 2 && !mission.choice,
    treatment: id === 3 ? 'memory' : 'dusk',
  };
}

function applyChoice(mission, choice, state) {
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

function advance(mission, dt, state) {
  const { level, player, keeper, enemies, choice } = mission;
  const { run } = state;
  const position = player.getPosition();
  if (level.meta.id === 2) {
    if (mission.stage === 0 && near(position, level.high, 2.8) && position.y >= 2.5) {
      mission.stage = 1;
      level.restoreAnchor();
      run.gateProgress = 0.5;
      if (!choice) return 'choose';
      applyChoice(mission, choice, state);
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

function finish(run, dt) {
  run.gateProgress = 1;
  run.gateOpening = Math.min(GATE_OPEN_SECONDS, run.gateOpening + dt);
}

export const legacyMission = { loadLevel, prepareDeployment, applyChoice, advance };
