import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { createInitialState } from '../src/core/state.js';
import { createCombat, assistStrike } from '../src/entities/combat.js';
import { createEnemies } from '../src/entities/enemies.js';

const visible = () => true;

function fixture() {
  const state = createInitialState();
  const enemies = createEnemies(new Scene(), {
    bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
    obstacles: [],
    enemySpawns: [-0.75, 0.75].map((x, index) => ({
      id: `sentinel-${index}`, kind: 'sentinel', x, z: 0, maxHp: 110,
      speed: 2.5, radius: 3.3, windup: 1.15, damage: 18,
    })),
  });
  for (const enemy of enemies.sentinels) {
    enemy.aiState = 'windup';
    enemy.timer = 1;
    enemy.telegraphRing.visible = true;
  }
  const combat = createCombat();
  return { state, enemies, combat };
}

test('active frames match the arc and height, with blocked, early and late swings missing', () => {
  const { state, enemies, combat } = fixture();
  const origin = new Vector3(0, 1.2, 2.7);
  const swing = combat.start(Math.PI, false);
  assert.deepEqual(enemies.applyPlayerStrike(swing, origin, state, visible), []);
  combat.advance(0.06);
  assert.deepEqual(enemies.applyPlayerStrike(swing, origin, state, () => false), []);
  assert.deepEqual(enemies.applyPlayerStrike(swing, new Vector3(0, 6, 2.7), state, visible), []);
  swing.yaw = 0;
  assert.deepEqual(enemies.applyPlayerStrike(swing, origin, state, visible), []);
  swing.yaw = Math.PI;
  combat.advance(0.1);
  assert.deepEqual(enemies.applyPlayerStrike(swing, origin, state, visible), []);
  assert.equal(state.hitStop, 0);
  assert.equal(state.camera.shake, 0);
});

test('one swing strikes two targets once, and a high frontal hit stays armored', () => {
  const { state, enemies, combat } = fixture();
  const origin = new Vector3(0, 3.6, 2.6);
  const swing = combat.start(Math.PI, true);
  combat.advance(0.06);
  const impacts = enemies.applyPlayerStrike(swing, origin, state, visible);
  assert.equal(impacts.length, 2);
  assert.ok(impacts.every(({ kind, interrupted }) => kind === 'armored' && !interrupted));
  assert.ok(enemies.sentinels.every((s) => s.hp === 93 && s.aiState === 'windup' && s.telegraphRing.visible));
  assert.deepEqual(enemies.applyPlayerStrike(swing, origin, state, visible), []);
});

test('the exposed rear crystal interrupts and a starter Momentum Crit finishes a 110 HP Sentinel', () => {
  const { state, enemies, combat } = fixture();
  const [first, second] = enemies.sentinels;
  const swing = combat.start(0, true);
  combat.advance(0.07);
  const impacts = enemies.applyPlayerStrike(swing, new Vector3(-0.75, 3.35, -2.65), state,
    (origin, point) => point.x < 0);
  assert.deepEqual(impacts.map(({ kind, killed, interrupted }) => [kind, killed, interrupted]), [['weak', true, true]]);
  assert.equal(first.hp, 0);
  assert.equal(first.aiState, 'dying');
  assert.equal(first.telegraphRing.visible, false);
  assert.equal(second.hp, 110);
  assert.equal(state.run.sentinelsDefeated, 1);
  assert.equal(state.hitStop, 0.05);
  combat.reset();
  const later = combat.start(0, false);
  combat.advance(0.075);
  assert.deepEqual(enemies.applyPlayerStrike(later, new Vector3(-0.75, 3.5, -2.6), state,
    (origin, point) => point.x < 0), []);
  assert.equal(state.run.sentinelsDefeated, 1);
});

test('a Bell mark opens the armor and lets a momentum hit interrupt from the front', () => {
  const { state, enemies, combat } = fixture();
  const [first, second] = enemies.sentinels;
  assert.ok(enemies.markNearest(new Vector3(-5, 0, -2), visible));
  assert.equal(first.markTime, 5);
  assert.equal(second.markTime, 0);
  const swing = combat.start(Math.PI, true);
  combat.advance(0.07);
  enemies.applyPlayerStrike(swing, new Vector3(0, 1.2, 2.6), state, visible);
  assert.equal(first.aiState, 'recover');
  assert.equal(first.telegraphRing.visible, false);
  assert.ok(first.hp < second.hp);
  assert.equal(second.aiState, 'windup');
});

test('aim assist honors visibility and the chain advances and expires at 30 and 60 Hz', () => {
  const origin = new Vector3(0, 1.15, 0);
  const targets = [{ body: new Vector3(0.7, 1.15, 2.3) }];
  assert.ok(assistStrike(origin, 0, targets, visible) > 0);
  assert.equal(assistStrike(origin, 0, targets, () => false), 0);
  for (const hz of [30, 60]) {
    const combat = createCombat();
    const step = () => combat.advance(1 / hz);
    for (const index of [1, 2, 3]) {
      const swing = combat.start(0, false);
      assert.equal(swing.step, index);
      let activeFrames = 0;
      while (!combat.canStrike(0)) {
        const current = step();
        if (current && current.age >= swing.start && current.age <= swing.end) activeFrames++;
      }
      assert.ok(activeFrames >= 2);
    }
    for (let i = 0; i < hz; i++) step();
    assert.equal(combat.start(0, false).step, 1);
  }
});
