import { districts } from '../world/registry.js';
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
    dispose();
    state.upgrades = checkpoint.upgrades;
    resetRunState(state);
    if (isRework && checkpoint.chapter === 1) {
      const level = districts.q1.build(scene);
      const player = createPlayer(scene, level, playerModel);
      const keeperPosition = level.keeperSpawn.clone();
      current = {
        level, player, keeperPosition, keeperRoute: createGroundRoute(level.district.keeperRoute),
        elapsed: 0, parts: [player, level], objective: level.meta.objective,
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
      const { gatePos } = mission.level;
      if (mission.keeperRoute.arrived && position.distanceTo(gatePos) <= 2.5 && !state.run.gateProgress) {
        state.run.gateProgress = 1;
        mission.objective = 'pierReached';
      }
      return null;
    }
    return campaign.advance(mission, dt, state);
  }

  return { start, dispose, advance, applyChoice, get current() { return current; } };
}
