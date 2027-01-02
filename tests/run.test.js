import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { changePlayableSave, createCampaignDeployment, commitDecision, recordOutcome } from '../src/core/campaign.js';
import { createMissionOwner } from '../src/core/mission.js';
import { PIER_LOCK, QUAY_ENTRY } from '../src/content/v2/chapters.js';
import { recordPierMeeting } from '../src/core/campaignProgress.js';
import { CAMPAIGN_STORAGE_KEY, getDefaultSave, STORAGE_KEY } from '../src/core/saveService.js';
import { selectSession } from '../src/core/session.js';
import { createSimulation, MAX_FRAME_TIME } from '../src/core/simulation.js';
import {
  advanceRunClock, createInitialState, GATE_OPEN_SECONDS,
  PHASES, resetRunState, setPhase, settleRun,
} from '../src/core/state.js';
import { createEnemies } from '../src/entities/enemies.js';
import { createKeeper, GATE_CHANNEL_RADIUS } from '../src/entities/keeper.js';
import { createSquad } from '../src/entities/squad.js';

const arena = () => ({
  playerSpawn: new Vector3(), keeperSpawn: new Vector3(0, 0, 10),
  gatePos: new Vector3(), gateDoor: { position: new Vector3(0, 2.6, 0) },
  enemySpawns: [
    { id: 'sentinel-a', kind: 'sentinel', x: -5.4, z: -6.8, maxHp: 110, speed: 2.35, radius: 3.3 },
    { id: 'sentinel-b', kind: 'sentinel', x: 5.8, z: -4.2, maxHp: 110, speed: 2.15, radius: 3.3 },
  ],
  bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }, obstacles: [],
});

test('mission clock tracks active play only, at either step rate, and resets', () => {
  for (const hz of [30, 60]) {
    const state = createInitialState();
    advanceRunClock(state, 1);
    setPhase(state, PHASES.EXECUTE);
    for (let i = 0; i < hz * 2; i++) advanceRunClock(state, 1 / hz);
    setPhase(state, PHASES.PAUSE);
    advanceRunClock(state, 10);
    assert.ok(Math.abs(state.run.elapsed - 2) < 1e-9);
    state.camera.tiltX = 1;
    state.hitStop = 0.05;
    resetRunState(state);
    assert.equal(state.run.elapsed, 0);
    assert.equal(state.camera.tiltX, 0);
    assert.equal(state.hitStop, 0);
  }
});

test('Scout final blow uses the same death path and counts once', () => {
  const state = createInitialState({ upgrades: { hasScout: true } });
  const scene = new Scene();
  const level = arena();
  const enemies = createEnemies(scene, level);
  const squad = createSquad(scene, state, level);
  const sentinel = enemies.sentinels[0];
  sentinel.hp = 6;
  squad.units[0].mesh.position.copy(sentinel.root.position);
  squad.update(sentinel.root.position, level.keeperSpawn, enemies, state, 0, 1 / 60);
  assert.equal(sentinel.hp, 0);
  assert.equal(sentinel.aiState, 'dying');
  assert.equal(sentinel.hpFill.visible, false);
  assert.equal(enemies.aliveCount(), 1);
  assert.ok(enemies.getWeakPointAnchors().every(({ id }) => id !== sentinel.anchor.id));
  assert.equal(enemies.applyDamage(sentinel, 99, state), false);
  assert.equal(state.run.sentinelsDefeated, 1);
  for (let i = 0; i < 10; i++) enemies.reset();
  assert.equal(enemies.sentinels[0], sentinel);
  assert.equal(sentinel.hp, sentinel.maxHp);
  assert.equal(sentinel.hpFill.visible, true);
});

test('channel threshold and drawn ring agree, and the door moves before victory', () => {
  const state = createInitialState();
  setPhase(state, PHASES.EXECUTE);
  const scene = new Scene();
  const level = arena();
  const keeper = createKeeper(scene, level);
  const ring = scene.children.find((object) => object.geometry?.type === 'RingGeometry');
  assert.equal(ring.geometry.parameters.outerRadius, GATE_CHANNEL_RADIUS);
  keeper.root.position.x = GATE_CHANNEL_RADIUS + 0.01;
  keeper.root.position.z = 0;
  keeper.update(keeper.root.position, state, 0, 1 / 60);
  assert.equal(state.run.gateProgress, 0);
  keeper.root.position.x = GATE_CHANNEL_RADIUS;
  state.run.gateProgress = 0.999;
  keeper.update(keeper.root.position, state, 0, 1 / 60);
  assert.equal(state.run.gateProgress, 1);
  assert.ok(level.gateDoor.position.y > 2.6);
  assert.equal(settleRun(state), null);
  for (let i = 0; i < 67; i++) keeper.update(keeper.root.position, state, 0, 1 / 60);
  assert.equal(settleRun(state), 'victory');
  assert.equal(settleRun(state), null);
  keeper.reset();
  assert.equal(level.gateDoor.position.y, 2.6);
});

test('a lethal hit wins a tie with door completion', () => {
  const state = createInitialState();
  setPhase(state, PHASES.EXECUTE);
  state.run.gateOpening = GATE_OPEN_SECONDS;
  state.run.keeperHp = 0;
  assert.equal(settleRun(state), 'defeat');
  assert.equal(settleRun(state), null);
  assert.equal(state.run.outcome, 'defeat');
});

test('Hunter waits for the slam lesson and the bell order draws him to the Keeper', () => {
  const state = createInitialState();
  const scene = new Scene();
  const level = arena();
  level.enemySpawns[1] = {
    id: 'hunter', kind: 'hunter', x: 8, z: 0, maxHp: 68, speed: 5.3,
    radius: 2.6, windup: 0.62, damage: 14, delayed: true,
  };
  const enemies = createEnemies(scene, level);
  const keeper = createKeeper(scene, level);
  const [sentinel, hunter] = enemies.sentinels;
  const player = new Vector3(8, 0, -5);
  keeper.root.position.set(8, 0, 7);
  state.run.holdId = 'bell';
  enemies.update(player, keeper, [], state, 0, 1 / 60);
  assert.equal(hunter.root.visible, false);
  assert.equal(enemies.aliveCount(), 1);
  sentinel.aiState = 'windup';
  sentinel.timer = 0.01;
  enemies.update(player, keeper, [], state, 1 / 60, 1 / 60);
  assert.equal(state.run.slamLesson, true);
  assert.equal(hunter.root.visible, true);
  assert.ok(hunter.root.position.z > 0);
  assert.equal(enemies.aliveCount(), 2);
  enemies.reset();
  resetRunState(state);
  assert.equal(hunter.root.visible, false);
  assert.equal(state.run.slamLesson, false);
});

test('ten chapter switches retain only the active chapter scene and release it on exit', () => {
  const scene = new Scene();
  const owner = createMissionOwner(scene, createInitialState());
  const upgrades = { gasLevel: 1, bladeLevel: 1, hasScout: true, hasEngineer: false };
  const chapterCounts = new Map();
  for (let index = 0; index < 10; index++) {
    const chapter = index % 3 + 1;
    const previous = owner.current;
    const mission = owner.start({ chapter, upgrades });
    assert.equal(mission.level.group.parent, scene);
    if (previous) assert.equal(previous.level.group.parent, null);
    let count = 0;
    scene.traverse(() => count++);
    if (!chapterCounts.has(chapter)) chapterCounts.set(chapter, count);
    assert.equal(count, chapterCounts.get(chapter));
  }
  owner.dispose();
  assert.equal(scene.children.length, 0);
});

test('the default route uses classic storage and the rework route persists isolated v3 progress', () => {
  const liveBytes = JSON.stringify({ ...getDefaultSave(), language: 'bn', supplyShards: 42 }, null, 2);
  const data = new Map([[STORAGE_KEY, liveBytes]]);
  const browserStorage = () => ({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  });
  const boot = (query) => selectSession(new URLSearchParams(query), browserStorage);
  const standard = boot('');
  assert.equal(standard.isRework, false);
  assert.equal(boot('?rework=1').storage.read().save.version, 2);
  assert.equal(standard.storage.read().save.language, 'bn');

  const search = '?rework=2&lighting=memory';
  const trial = boot(search);
  assert.equal(trial.isRework, true);
  assert.equal(trial.campaign, standard.campaign);
  assert.equal(trial.storage.read().save.supplyShards, 42);
  assert.equal(data.has(CAMPAIGN_STORAGE_KEY), false);
  trial.storage.write((save) => ({ ...save, language: 'en' }));
  trial.storage.write((save) => changePlayableSave(save, (preview) => commitDecision(preview, 1, 'stall')));
  trial.storage.write((save) => changePlayableSave(save, (preview) => recordOutcome(preview, 1, true, 2, 'win').save));
  const progress = boot(search).storage.read().save;
  assert.deepEqual(progress.preview.completed, [1]);
  assert.equal(progress.preview.checkpoint, 2);
  assert.equal(progress.preview.decisions.market, 'stall');
  assert.deepEqual(progress.campaign.verifiedTokenIds, []);
  assert.equal(trial.storage.reset().save.supplyShards, 3);
  assert.equal(boot(search).storage.read().save.language, null);
  assert.equal(data.get(STORAGE_KEY), liveBytes);
});

test('a retried mission uses one input sample per frame and ignores stale dispatch', () => {
  const scene = new Scene();
  const state = createInitialState();
  const { campaign } = selectSession(new URLSearchParams('?rework=2'));
  const owner = createMissionOwner(scene, state, campaign);
  const checkpoint = { chapter: 1, upgrades: state.upgrades };
  const previous = owner.start(checkpoint);
  const mission = owner.start(checkpoint);
  owner.applyChoice(previous, 'bell');
  assert.equal(state.run.placementId, null);
  assert.equal(owner.advance(previous, 1), null);
  assert.equal(previous.level.group.parent, null);

  const inputs = [];
  const sampled = { moveX: 0, moveZ: 0, posturePressed: true };
  const update = mission.player.update;
  mission.player.update = (stepInput, ...args) => {
    inputs.push(stepInput);
    return update(stepInput, ...args);
  };
  let samples = 0;
  const outcomes = [];
  const simulation = createSimulation({
    state, owner, input: { sample() { samples++; return sampled; } },
    audio: { playPosture() {} }, fx: {},
    hud: { showOrder() {} },
    onOutcome: (run) => outcomes.push(run),
  });
  setPhase(state, PHASES.PAUSE);
  assert.equal(simulation.advance(MAX_FRAME_TIME, 0), null);
  assert.equal(samples, 0);
  setPhase(state, PHASES.EXECUTE);
  assert.equal(simulation.advance(MAX_FRAME_TIME, 0), mission);
  assert.equal(samples, 1);
  assert.deepEqual(inputs, [sampled, { moveX: 0, moveZ: 0 }, { moveX: 0, moveZ: 0 }]);
  assert.ok(Math.abs(state.run.elapsed - MAX_FRAME_TIME) < 1e-9);
  state.run.playerHp = 0;
  simulation.advance(MAX_FRAME_TIME, 50);
  assert.deepEqual(outcomes, [mission]);
  assert.equal(state.run.outcome, 'defeat');
  owner.dispose();
});

test('Quay deployment uses supported campaign spawns and only reaches the lock with grounded V and K', () => {
  const state = createInitialState();
  const { storage } = selectSession(new URLSearchParams('?rework=2'), () => ({ getItem: () => null }));
  const save = storage.read().save;
  const owner = createMissionOwner(new Scene(), state, undefined, true);
  assert.equal(owner.start({ ...createCampaignDeployment(save), chapter: 2 }), null);
  const mission = owner.start(createCampaignDeployment(save));
  const { surfaces, keeperRoute, gatePos } = mission.level;
  function supported(position, id) {
    const floor = surfaces.support(position.x, position.z, position.y);
    assert.equal(floor.id, id);
    assert.equal(floor.maxY, position.y);
    assert.equal(surfaces.sweep(position, position, 0.42, 1.72), 1);
  }
  supported(mission.player.getPosition(), QUAY_ENTRY.spawnSurfaceId);
  const position = mission.player.getPosition();
  position.copy(gatePos);
  owner.advance(mission, 1 / 60);
  assert.equal(mission.checkpointReached, undefined);
  position.y = 0.8;
  for (let step = 0; step < 600; step++) owner.advance(mission, 1 / 60);
  assert.equal(mission.keeperRoute.arrived, true);
  assert.equal(mission.checkpointReached, undefined);
  position.copy(gatePos);
  owner.advance(mission, 1 / 60);
  assert.equal(mission.checkpointReached, true);
  mission.checkpointReached = false;
  owner.advance(mission, 1 / 60);
  assert.equal(mission.checkpointReached, false);
  const restored = owner.start(createCampaignDeployment(recordPierMeeting(save)));
  supported(restored.player.getPosition(), PIER_LOCK.spawnSurfaceId);
  supported(restored.keeperPosition, PIER_LOCK.spawnSurfaceId);
  assert.equal(surfaces.sweep(restored.player.getPosition(), restored.keeperPosition, 0.42, 1.72), 1);
  for (const [idx, from] of keeperRoute.slice(0, -1).entries()) {
    const to = keeperRoute[idx + 1];
    assert.equal(surfaces.sweep(from, to, 0.42, 1.72), 1);
  }
  assert.equal(restored.objective, 'pierReached');
  assert.equal(restored.keeperRoute.arrived, true);
  owner.advance(restored, 1 / 60);
  assert.equal(restored.checkpointReached, undefined);
  owner.dispose();
});
