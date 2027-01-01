import assert from 'node:assert/strict';
import test from 'node:test';
import { createSaveService, STORAGE_KEY } from '../src/core/saveService.js';
import { effectiveUpgrades } from '../src/content/loadouts.js';

function storageWith(raw) {
  const entries = new Map(raw === undefined ? [] : [[STORAGE_KEY, raw]]);
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
}

test('populated v1 migrates on first write, with balances, ownership, base gear and stats intact', () => {
  const raw = JSON.stringify({
    version: 1, districtIndex: 1, highestDistrict: 1, supplyShards: 19,
    upgrades: { gasLevel: 5, bladeLevel: 3, hasScout: true, hasEngineer: true },
    stats: { runsCompleted: 11, sentinelsDefeated: 27 },
  });
  const storage = storageWith(raw);
  const service = createSaveService(() => storage);
  const { save } = service.read();
  assert.deepEqual(service.read().save, save);
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.deepEqual(save.unlocks, ['scout', 'engineer']);
  assert.deepEqual(effectiveUpgrades(save), { gasLevel: 5, bladeLevel: 3, hasScout: true, hasEngineer: false });
  assert.equal(save.supplyShards, 19);
  assert.deepEqual(save.stats, { runsCompleted: 11, sentinelsDefeated: 27 });
  const written = service.write((current) => ({ ...current, language: 'bn' })).save;
  assert.equal(written.version, 2);
  assert.deepEqual(service.read().save, written);
  const twice = service.write((current) => current).save;
  assert.deepEqual({ ...twice, updatedAt: written.updatedAt }, written);
});

test('fresh and malformed saves recover without overwriting unreadable bytes', () => {
  const storage = storageWith();
  const service = createSaveService(() => storage);
  assert.deepEqual(service.read().save.unlocked, [1]);
  assert.equal(service.read().save.language, null);
  storage.setItem(STORAGE_KEY, '{bad');
  assert.equal(service.read().error, 'saveMalformed');
  assert.equal(service.write((save) => save).error, 'saveMalformed');
  assert.equal(storage.getItem(STORAGE_KEY), '{bad');
  assert.equal(service.reset().save.supplyShards, 3);
});

test('unknown future data survives both ordinary writes and reset', () => {
  const storage = storageWith('{"version":42,"newData":true}');
  const service = createSaveService(() => storage);
  assert.equal(service.read().error, 'saveFuture');
  assert.equal(service.write((save) => save).error, 'saveFuture');
  assert.equal(service.reset().error, 'saveFuture');
  assert.equal(storage.getItem(STORAGE_KEY), '{"version":42,"newData":true}');
});

test('interrupted writes preserve the prior snapshot and blocked access is recoverable', () => {
  const storage = storageWith('{"version":1,"supplyShards":8}');
  const setItem = storage.setItem;
  const service = createSaveService(() => storage);
  storage.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  assert.equal(service.write((save) => ({ ...save, supplyShards: 9, completed: [1] })).error, 'saveQuota');
  assert.equal(service.read().save.supplyShards, 8);
  assert.deepEqual(service.read().save.completed, []);
  storage.setItem = setItem;
  assert.equal(service.write((save) => ({ ...save, supplyShards: 9 })).save.supplyShards, 9);
  const blocked = createSaveService(() => { throw new DOMException('Blocked', 'SecurityError'); });
  assert.equal(blocked.read().error, 'saveBlocked');
  assert.equal(blocked.reset().error, 'saveBlocked');
});

test('validation strips unowned gear, invalid decisions and unregistered or locked checkpoints', () => {
  const storage = storageWith(JSON.stringify({
    version: 2, supplyShards: -100, completed: [1, 3, 9], unlocked: [1, 2, 3, 9],
    checkpoint: 9, unlocks: ['gas', 'garbage'], loadout: { support: 'scout', equipment: 'gas' },
    decisions: { market: 'stall', power: 'invalid', bridge: 'together' },
  }));
  const { save } = createSaveService(() => storage).read();
  assert.equal(save.supplyShards, 0);
  assert.deepEqual(save.unlocked, [1, 2]);
  assert.equal(save.checkpoint, 2);
  assert.deepEqual(save.loadout, { support: null, equipment: 'gas' });
  assert.deepEqual(save.decisions, { market: 'stall' });
});
