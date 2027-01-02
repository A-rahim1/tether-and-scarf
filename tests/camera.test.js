import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { cameraRelative, createChaseCamera } from '../src/core/chaseCamera.js';
import { createDodge } from '../src/entities/movement.js';
import { pierSteps } from '../src/world/districts/q1.js';

const dt = 1 / 60;
const still = new Vector3();

test('drag changes camera-relative heading gradually, then holds it on release', () => {
  const camera = new PerspectiveCamera(46, 740 / 320, 0.13, 225);
  const chase = createChaseCamera(camera);
  const position = pierSteps.playerSpawn;
  chase.reset(position, still, []);
  const original = camera.position.clone();
  chase.look(314.16, 0);
  chase.update(position, still, [], dt);
  assert.ok(camera.position.distanceTo(original) < 3);
  for (let i = 0; i < 60; i++) chase.update(position, still, [], dt);
  const direction = cameraRelative({ moveX: 0, moveZ: -1 }, chase.yaw);
  assert.ok(direction.moveX > 0.999);
  assert.ok(Math.abs(direction.moveZ) < 0.001);
  const released = camera.position.clone();
  chase.update(position, still, [], dt);
  assert.ok(camera.position.distanceTo(released) < 0.0001);
});

test('chase clears the overhead span and expands smoothly once clear', () => {
  const camera = new PerspectiveCamera(46, 800 / 360, 0.13, 225);
  const chase = createChaseCamera(camera);
  const under = new Vector3(1, 0, -11);
  const volumes = pierSteps.surfaces.volumes;
  chase.reset(under, still, volumes);
  chase.look(0, 150);
  for (let frame = 0; frame < 60; frame++) chase.update(under, still, volumes, dt);
  assert.ok(camera.position.y + 0.24 < 2.56);
  const out = new Vector3(1, 0, -6.5);
  const oldBoom = camera.position.distanceTo(under.clone().add(new Vector3(0, 1.18, 0)));
  chase.update(out, still, volumes, dt);
  const newBoom = camera.position.distanceTo(out.clone().add(new Vector3(0, 1.18, 0)));
  assert.ok(newBoom > oldBoom && newBoom - oldBoom < 0.6);
});

test('the authored yank rehearsal pulls back and honors reduced motion', () => {
  const camera = new PerspectiveCamera(46, 915 / 412, 0.13, 225);
  const chase = createChaseCamera(camera);
  const position = new Vector3(2, 0, -3);
  const pivot = position.clone().add(new Vector3(0, 1.18, 0));
  chase.reset(position, still, []);
  const normal = camera.position.distanceTo(pivot);
  for (let frame = 0; frame < 120; frame++) chase.update(position, still, [], dt, pierSteps.yankPreview);
  assert.ok(camera.position.distanceTo(pivot) > normal + 3);
  for (let frame = 0; frame < 120; frame++) chase.update(position, still, [], dt, pierSteps.yankPreview, true);
  assert.ok(Math.abs(camera.position.distanceTo(pivot) - normal) < 0.01);
});

test('Dodge uses the tapped direction, grants brief immunity and locks out repeat presses', () => {
  const dodge = createDodge();
  const velocity = new Vector3();
  assert.ok(dodge.start({ moveX: 0, moveZ: -0.5 }, 0));
  dodge.apply(velocity);
  assert.equal(velocity.z, -16);
  assert.equal(dodge.invulnerable, true);
  assert.equal(dodge.start({ moveX: 1, moveZ: 0 }, 0), false);
  dodge.advance(0.15);
  assert.ok(dodge.active);
  assert.equal(dodge.invulnerable, false);
  dodge.advance(0.06);
  assert.equal(dodge.active, false);
  assert.equal(dodge.canStart(), false);
  dodge.advance(1);
  assert.ok(dodge.canStart());
});
