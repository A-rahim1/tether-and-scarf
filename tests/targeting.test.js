import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { createTargeting } from '../src/core/targeting.js';
import { loadLevel } from '../src/levels/index.js';
import { createInitialState } from '../src/core/state.js';
import { createPlayer } from '../src/entities/player.js';
import { createEnemies } from '../src/entities/enemies.js';
import { STRIKE_HEIGHT } from '../src/entities/combat.js';

const anchor = (id, x, z, type = 'pylon') => ({
  id, type, position: new Vector3(x, 4, z),
});

function fixture(anchors = [anchor('left', -9, 0), anchor('right', 9, 0), anchor('north', 0, -15)]) {
  const level = {
    playerSpawn: new Vector3(),
    bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
    obstacles: [],
    anchors,
  };
  return { player: createPlayer(new Scene(), level), state: createInitialState() };
}

test('ten same-frame presses each way use current movement to aim', () => {
  const scene = new Scene();
  const level = loadLevel(1, scene);
  const player = createPlayer(scene, level);
  const state = createInitialState();
  for (const moveX of [1, -1]) {
    for (let i = 0; i < 10; i++) {
      const status = player.update({ moveX, moveZ: 0, grapplePressed: true }, state, 0, 1 / 60);
      assert.equal(status.isGrappling, true);
      assert.equal(status.anchorId, moveX === 1 ? 'pylon_5' : 'pylon_4');
      assert.equal(Math.sign(player.getPosition().x), moveX);
      assert.ok(Math.hypot(state.camera.tiltX, state.camera.tiltZ) <= 1);
      player.reset();
      state.run.gas = 100;
    }
  }
});

test('idle lock uses facing and gas must cover the full cost once', () => {
  const { player, state } = fixture();
  const idle = { moveX: 0, moveZ: 0 };
  state.run.gas = 17;
  assert.equal(player.update({ ...idle, grapplePressed: true }, state, 0, 0).isGrappling, false);
  assert.equal(state.run.gas, 17);
  state.run.gas = 18;
  assert.equal(player.update({ ...idle, grapplePressed: true }, state, 0, 0).anchorId, 'north');
  assert.equal(state.run.gas, 0);
  player.update(idle, state, 0, 1 / 60);
  assert.equal(state.run.gas, 0);
  assert.equal(player.update({ ...idle, grapplePressed: true }, state, 0, 0).isGrappling, false);
});

test('a critical miss generates an attack with no impact shake or hit-stop', () => {
  const { player, state } = fixture();
  const idle = { moveX: 0, moveZ: 0 };
  player.update({ ...idle, grapplePressed: true }, state, 0, 1 / 60);
  const { swing } = player.update({ ...idle, strikePressed: true }, state, 1 / 60, 1 / 60);
  assert.equal(swing.momentum, true);
  assert.equal(state.hitStop, 0);
  assert.equal(state.camera.shake, 0);
});

test('moving weak point anchors refresh by ID and disappear cleanly on death', () => {
  const { player, state } = fixture([]);
  const weak = anchor('sentinel', 0, -9, 'weakpoint');
  const idle = { moveX: 0, moveZ: 0 };
  assert.equal(player.update({ ...idle, grapplePressed: true }, state, 0, 1 / 60, [weak]).anchorId, 'sentinel');
  const moved = anchor('sentinel', 8, -9, 'weakpoint');
  player.update(idle, state, 0.017, 1 / 60, [moved]);
  assert.ok(player.velocity.x > 0);
  assert.equal(player.update(idle, state, 0.034, 1 / 60, []).isGrappling, false);
});

test('visible locks break ties by ID, hold briefly, and give a clearly aimed weak point priority', () => {
  const origin = new Vector3();
  const first = anchor('a', -1, -8);
  const other = anchor('b', 1, -8);
  const hidden = anchor('hidden', 0, -5, 'weakpoint');
  const weak = anchor('weak', 0, -10, 'weakpoint');
  const targeting = createTargeting((_, target) => target !== hidden);
  const candidates = [other, hidden, first];
  assert.equal(targeting.select(origin, 0, -1, 0, candidates, 0, false), first);
  assert.equal(targeting.select(origin, 0.12, -1, 0, candidates, 0.05, false), first);
  assert.equal(targeting.select(origin, 0.12, -1, 0, candidates, 0.06, true), other);
  assert.equal(targeting.select(origin, 0, -1, 0, [...candidates, weak], 0.25, true), weak);
});

test('release retains limited momentum, and the next deliberate press can chain a different anchor', () => {
  const { player, state } = fixture();
  const right = { moveX: 1, moveZ: 0 };
  for (let i = 0; i < 12; i++) {
    player.update({ ...right, grapplePressed: i === 0 }, state, i / 60, 1 / 60);
  }
  const released = player.update({ ...right, grapplePressed: true }, state, 0.2, 1 / 60);
  assert.equal(released.isGrappling, false);
  assert.equal(released.isCritReady, true);
  assert.ok(player.velocity.x > 8 && player.velocity.x <= 14);
  const next = player.update({ moveX: -1, moveZ: 0, grapplePressed: true }, state, 0.218, 1 / 60);
  assert.equal(next.anchorId, 'left');
  assert.equal(next.isGrappling, true);
  assert.equal(state.run.gas, 64);
});

test('an elevated player clears low rubble but stops at a tall obstacle', () => {
  for (const height of [0.7, 4.5]) {
    const level = {
      playerSpawn: new Vector3(),
      bounds: { minX: -8, maxX: 8, minZ: -8, maxZ: 8 },
      obstacles: [{ x: 2, z: 0, radius: 0.6, height }],
      anchors: [],
    };
    const player = createPlayer(new Scene(), level);
    player.root.position.y = 2.2;
    player.velocity.x = 13;
    const state = createInitialState();
    for (let i = 0; i < 20; i++) player.update({ moveX: 1, moveZ: 0 }, state, i / 60, 1 / 60);
    if (height < 1) assert.ok(player.root.position.x > 3.12);
    else assert.ok(player.root.position.x < 0.9);
  }
});

test('a market grapple aimed at protected geometry does not acquire a lock', () => {
  const scene = new Scene();
  const level = loadLevel(1, scene);
  const player = createPlayer(scene, level);
  // From low behind the near pylon, its post hides this lower anchor.
  player.root.position.set(-9.2, 0, 12);
  const hidden = { id: 'blocked', type: 'weakpoint', position: new Vector3(-9.2, 2, 6.4) };
  const status = player.update({ moveX: 0, moveZ: -1, grapplePressed: true }, createInitialState(),
    0, 1 / 60, [hidden]);
  assert.notEqual(status.anchorId, 'blocked');
});

test('a starter grapple into an aerial strike interrupts a rear-exposed Sentinel at 30 and 60 Hz', () => {
  for (const hz of [30, 60]) {
    const scene = new Scene();
    const level = {
      playerSpawn: new Vector3(0, 0, -6),
      bounds: { minX: -12, maxX: 12, minZ: -12, maxZ: 12 },
      obstacles: [],
      anchors: [],
      enemySpawns: [{ id: 'rear', kind: 'sentinel', x: 0, z: 0, maxHp: 110, radius: 3.3 }],
    };
    const state = createInitialState();
    const player = createPlayer(scene, level);
    const enemies = createEnemies(scene, level);
    const sentinel = enemies.sentinels[0];
    sentinel.aiState = 'windup';
    let impact;
    let struck = false;
    for (let i = 0; i < hz / 2; i++) {
      const strikePressed = !struck && player.getPosition().y >= 2;
      struck ||= strikePressed;
      const targets = strikePressed ? enemies.getStrikeTargets(player.getPosition().y + STRIKE_HEIGHT) : [];
      const input = { moveX: 0, moveZ: 1, grapplePressed: i === 0, strikePressed };
      const result = player.update(input, state, i / hz, 1 / hz, enemies.getWeakPointAnchors(), targets);
      impact ??= enemies.applyPlayerStrike(result.swing, result.strikeOrigin, state, player.visible)[0];
    }
    assert.equal(impact?.kind, 'weak', `${hz} Hz`);
    assert.equal(impact?.interrupted, true);
    assert.equal(impact?.killed, true);
  }
});
