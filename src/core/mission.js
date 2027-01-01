import { createNavigation } from './navigation.js';
import { resetRunState } from './state.js';
import { createPlayer } from '../entities/player.js';
import { createKeeper } from '../entities/keeper.js';
import { createEnemies } from '../entities/enemies.js';
import { createSquad } from '../entities/squad.js';
import { legacyMission } from '../legacy/mission.js';

export function createMissionOwner(scene, state, campaign = legacyMission) {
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
    if (!mission || mission !== current) return;
    mission.choice = choice;
    campaign.applyChoice(mission, choice, state);
  }

  function advance(mission, dt) {
    if (!mission || mission !== current) return null;
    return campaign.advance(mission, dt, state);
  }

  return { start, dispose, advance, applyChoice, get current() { return current; } };
}
