import { PIER_LOCK, QUAY_ENTRY } from '../content/v2/chapters.js';
import { districtForCheckpoint } from '../world/registry.js';
import { createGroundRoute, createNavigation } from './navigation.js';
import { resetRunState } from './state.js';
import { createPlayer } from '../entities/player.js';
import { createKeeper } from '../entities/keeper.js';
import { createEnemies } from '../entities/enemies.js';
import { createSquad } from '../entities/squad.js';
import { legacyMission } from '../legacy/mission.js';

export function createMissionOwner(scene, state, campaign = legacyMission, isRework = false) {
  let current = null;

  function dispose() {
    if (!current) return;
    for (const part of current.parts) part.dispose();
    current = null;
  }

  function start(checkpoint, playerModel) {
    if (!checkpoint) return null;
    const districtCheckpoint = checkpoint.checkpointId ? checkpoint : QUAY_ENTRY;
    const district = isRework && checkpoint.chapter === 1 ? districtForCheckpoint(districtCheckpoint) : null;
    if (isRework && !district) return null;
    dispose();
    state.upgrades = checkpoint.upgrades;
    resetRunState(state);
    if (district) {
      const level = district.build(scene, districtCheckpoint.checkpointId);
      const atLock = districtCheckpoint.checkpointId === PIER_LOCK.checkpointId;
      if (atLock) state.run.gateProgress = 1;
      const player = createPlayer(scene, level, playerModel);
      const keeperPosition = level.keeperSpawn.clone();
      current = {
        level, player, keeperPosition, keeperRoute: createGroundRoute(level.keeperRoute),
        elapsed: 0, parts: [player, level], objective: atLock ? 'pierReached' : level.meta.objective,
      };
      return current;
    }
    const level = campaign.loadLevel(checkpoint.chapter, scene);
    const navigation = createNavigation(level);
    const player = createPlayer(scene, level, playerModel);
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
    if (!mission || mission !== current || mission.level.district) return;
    mission.choice = choice;
    campaign.applyChoice(mission, choice, state);
  }

  function advance(mission, dt) {
    if (!mission || mission !== current) return null;
    if (mission.level.district) {
      const position = mission.player.getPosition();
      mission.keeperRoute.advance(mission.keeperPosition, position, dt);
      const { gatePos, surfaces } = mission.level;
      if (!state.run.gateProgress && mission.keeperRoute.arrived && position.distanceTo(gatePos) <= 2.5 &&
          !mission.player.isGrappling() && mission.player.velocity.y === 0 &&
          surfaces.support(position.x, position.z, position.y)?.maxY === position.y) {
        state.run.gateProgress = 1;
        mission.objective = 'pierReached';
        mission.checkpointReached = true;
      }
      return null;
    }
    return campaign.advance(mission, dt, state);
  }

  return { start, dispose, advance, applyChoice, get current() { return current; } };
}
