import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { createNavigation } from '../src/core/navigation.js';
import { createInitialState, POSTURES } from '../src/core/state.js';
import { createKeeper } from '../src/entities/keeper.js';
import { loadLevel } from '../src/levels/index.js';

const dt = 1 / 60;
const bounds = { minX: -12, maxX: 12, minZ: -12, maxZ: 12 };

test('walkers route around rubble, replan around warnings and wait at an unreachable goal', () => {
  const obstacles = [{ x: 0, z: 0, radius: 2.5 }];
  const navigation = createNavigation({ bounds, obstacles });
  const walker = navigation.createWalker();
  const position = new Vector3(-8, 0, 0);
  const destination = new Vector3(8, 0, 0);
  const dangers = [{ id: 'slam', x: 3.5, z: 1.5, radius: 2.5 }];
  for (let i = 0; i < 300; i++) {
    const active = i >= 25 ? dangers : [];
    walker.step(position, destination, 6, dt, active);
    assert.ok(Math.hypot(position.x, position.z) >= 2.94);
    if (active.length) assert.ok(Math.hypot(position.x - 3.5, position.z - 1.5) >= 2.94);
  }
  assert.ok(position.distanceTo(destination) < 0.12);
  const safe = position.clone();
  assert.equal(walker.step(position, new Vector3(), 6, dt), 'blocked');
  assert.deepEqual(position, safe);
});

test('stall shelters the Keeper and asks for a return trip; the bell marks and can be recalled remotely', () => {
  for (const placement of ['stall', 'bell']) {
    const scene = new Scene();
    const level = loadLevel(1, scene);
    const state = createInitialState();
    const keeper = createKeeper(scene, level);
    const player = level.playerSpawn.clone();
    let marks = 0;
    if (placement === 'bell') keeper.selectAlternative(state);
    keeper.order(player, state);
    assert.equal(state.run.holdId, placement);
    for (let i = 0; i < 300; i++) {
      keeper.update(player, state, i * dt, dt, undefined, [], () => {
        marks++;
        return new Vector3();
      });
    }
    assert.equal(state.run.keeperStatus, placement === 'stall' ? 'sheltered' : 'lookout');
    assert.equal(marks, placement === 'bell' ? 1 : 0);
    keeper.order(player, state);
    if (placement === 'stall') {
      assert.equal(state.run.posture, POSTURES.HOLD);
      player.copy(keeper.getPosition());
      keeper.order(player, state);
    }
    assert.equal(state.run.posture, POSTURES.FOLLOW);
    assert.equal(state.run.holdId, null);
  }
});

test('channel commitment blocks orders and taking a hit interrupts it until recovery', () => {
  const scene = new Scene();
  const level = loadLevel(1, scene);
  const state = createInitialState();
  const keeper = createKeeper(scene, level);
  keeper.root.position.copy(level.gatePos);
  for (let i = 0; i < 120; i++) keeper.update(level.gatePos, state, i * dt, dt);
  const before = state.run.gateProgress;
  assert.ok(before > 0.1);
  keeper.order(level.gatePos, state);
  assert.equal(state.run.posture, POSTURES.FOLLOW);
  keeper.applyDamage(20, state);
  assert.equal(keeper.isChanneling(), false);
  assert.ok(state.run.gateProgress < before);
  const interrupted = state.run.gateProgress;
  keeper.update(level.gatePos, state, 2.1, 0.5);
  assert.equal(state.run.gateProgress, interrupted);
  keeper.update(level.gatePos, state, 2.7, 0.6);
  assert.ok(state.run.gateProgress > interrupted);
});

test('the bridge relay commits the Keeper and taking a hit releases that commitment', () => {
  const scene = new Scene();
  const level = loadLevel(3, scene);
  const state = createInitialState();
  const keeper = createKeeper(scene, level);
  keeper.root.position.copy(level.relay);
  keeper.setRelayChannel(true);
  keeper.update(level.relay, state, 0, dt);
  assert.equal(keeper.isChanneling(), true);
  assert.equal(state.run.keeperStatus, 'stabilizing');
  assert.equal(keeper.order(level.relay, state), 'committed');
  keeper.applyDamage(20, state);
  keeper.update(level.relay, state, dt, dt);
  assert.equal(keeper.isChanneling(), false);
  assert.equal(state.run.keeperStatus, 'recovering');
  assert.equal(state.run.gateProgress, 0);
  keeper.dispose();
  level.dispose();
  assert.equal(scene.children.length, 0);
});
