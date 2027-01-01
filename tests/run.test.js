import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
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
