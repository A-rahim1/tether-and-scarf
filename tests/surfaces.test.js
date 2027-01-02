import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { createMissionOwner } from '../src/core/mission.js';
import { createInitialState } from '../src/core/state.js';
import { createGroundRoute } from '../src/core/navigation.js';
import { moveOnSurfaces } from '../src/entities/movement.js';
import { pierSteps } from '../src/world/districts/q1.js';

const { surfaces, fallY, playerSpawn } = pierSteps;
const dt = 1 / 60;

function walker(x, y, z) {
  const position = new Vector3(x, y, z);
  const velocity = new Vector3();
  return {
    position,
    advance(dx, dz, frames) {
      for (let frame = 0; frame < frames; frame++) {
        velocity.x = dx;
        velocity.z = dz;
        velocity.y -= 28 * dt;
        if (moveOnSurfaces(surfaces, position, velocity, dt, fallY, playerSpawn)) return 'recovered';
      }
    },
  };
}

test('Pier Steps supports a lower walker and an upper walker at the same coordinates', () => {
  const lower = walker(1, 0, -6);
  lower.advance(0, -6, 66);
  assert.ok(lower.position.z < -12);
  assert.equal(lower.position.y, 0);

  const upper = walker(7, 0, 11);
  upper.advance(0, -6, 30);
  assert.equal(upper.position.y, 0.23);
  upper.advance(0, -6, 180);
  assert.equal(upper.position.y, 3.25);
  upper.advance(-6, 0, 60);
  assert.ok(Math.abs(upper.position.x - lower.position.x) < 0.001);
  assert.equal(surfaces.support(1, -10, upper.position.y).id, 'q1.span');
  assert.equal(surfaces.support(1, -10, lower.position.y).id, 'q1.lower');
  upper.advance(-6, 0, 85);
  assert.equal(surfaces.support(upper.position.x, upper.position.z, upper.position.y).id, 'q1.roof');
  upper.advance(0, -6, 121);
  upper.advance(6, 0, 95);
  assert.ok(upper.position.distanceTo(pierSteps.gatePos) < 0.8);
  assert.equal(upper.position.y, 0);
});

test('tall walls and overhead spans block motion while a fall recovers at spawn', () => {
  const walkerAtWall = walker(-1.5, 0, -16);
  walkerAtWall.advance(0, -14, 30);
  assert.ok(walkerAtWall.position.z > -18.18);
  assert.ok(walkerAtWall.position.z < -17.8);
  const jumper = new Vector3(1, 0, -10);
  const launch = new Vector3(0, 30, 0);
  for (let frame = 0; frame < 12; frame++) moveOnSurfaces(surfaces, jumper, launch, dt, fallY, playerSpawn);
  assert.ok(jumper.y < 1);
  assert.equal(launch.y, 0);

  const walkerAtEdge = walker(3, 0, 2);
  assert.equal(walkerAtEdge.advance(8, 0, 80), 'recovered');
  assert.deepEqual(walkerAtEdge.position, playerSpawn);
});

test('Keeper ground route reaches the lock through the underpass', () => {
  const route = createGroundRoute(pierSteps.keeperRoute);
  const position = pierSteps.keeperSpawn.clone();
  let crossedUnder = false;
  for (let i = 0; i < 600 && !route.arrived; i++) {
    const previous = position.clone();
    route.advance(position, previous, dt);
    assert.equal(surfaces.support(position.x, position.z, position.y)?.maxY, 0);
    assert.equal(surfaces.sweep(previous, position, 0.42, 1.72), 1);
    crossedUnder ||= position.z < -8 && position.z > -12;
  }
  assert.ok(crossedUnder && route.arrived);
  assert.deepEqual(position, pierSteps.gatePos);
});

test('rebuilding the district releases the outgoing scene', () => {
  const scene = new Scene();
  for (let i = 0; i < 10; i++) {
    const level = pierSteps.build(scene);
    assert.equal(scene.children.length, 1);
    level.dispose();
    assert.equal(scene.children.length, 0);
    assert.equal(level.group.children.length, 0);
  }
});

test('full-speed Vanguard can descend from the roof and meet Keeper at the lock', () => {
  const state = createInitialState();
  const owner = createMissionOwner(new Scene(), state, undefined, true);
  const mission = owner.start({ chapter: 1, upgrades: state.upgrades });
  function move(moveX, moveZ, seconds) {
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      mission.elapsed += dt;
      const status = mission.player.update({ moveX, moveZ }, state, mission.elapsed, dt);
      assert.equal(status.recovered, false);
      owner.advance(mission, dt);
    }
  }
  for (const [x, z, seconds] of [[1, 0, 0.6], [0, -1, 2.85], [-1, 0, 1.66], [0, -1, 1.44], [1, 0, 1.1]]) {
    move(x, z, seconds);
    move(0, 0, 0.23);
  }
  move(0, 0, 2.5);
  assert.equal(mission.objective, 'pierReached');
  assert.equal(mission.keeperRoute.arrived, true);
  owner.dispose();
});
