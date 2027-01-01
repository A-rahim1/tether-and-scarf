import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { createTargeting } from '../src/core/targeting.js';
import { loadLevel } from '../src/levels/index.js';
import { createInitialState } from '../src/core/state.js';
import { createPlayer } from '../src/entities/player.js';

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
  player.root.position.y = 1.2;
  const { strikeHit } = player.update({ moveX: 0, moveZ: 0, strikePressed: true }, state, 0, 1 / 60);
  assert.equal(strikeHit.isCrit, true);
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
