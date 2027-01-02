import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMPAIGN_STORAGE_KEY, createCampaignSaveService, createSaveService, STORAGE_KEY } from '../src/core/saveService.js';
import { QUAY_ENTRY } from '../src/core/saveMigration.js';
import { PIER_LOCK } from '../src/content/v2/chapters.js';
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

test('v3 previews real v1 progress and only writes on intent, preserving exact original bytes', () => {
  const raw = JSON.stringify({
    version: 1, updatedAt: '2026-03-30T13:50:00.000Z', districtIndex: 2, highestDistrict: 3,
    supplyShards: 19, upgrades: { gasLevel: 5, bladeLevel: 3, hasScout: true, hasEngineer: true },
    stats: { runsCompleted: 11, sentinelsDefeated: 27 },
  }, null, 2) + '\n';
  const storage = storageWith(raw);
  const service = createCampaignSaveService(() => storage);
  const { save } = service.read();
  assert.equal(storage.getItem(CAMPAIGN_STORAGE_KEY), null);
  service.write(() => null);
  assert.equal(storage.getItem(CAMPAIGN_STORAGE_KEY), null);
  assert.equal(save.version, 3);
  assert.equal(save.campaignId, 'memory-dam');
  assert.equal(save.supplyShards, 19);
  assert.deepEqual(effectiveUpgrades(save), { gasLevel: 5, bladeLevel: 3, hasScout: true, hasEngineer: false });
  assert.deepEqual(save.stats, { runsCompleted: 11, sentinelsDefeated: 27 });
  assert.deepEqual(save.legacyHistory, { version: 1, districtIndex: 2, highestDistrict: 3 });
  assert.deepEqual(save.campaign.checkpoint, QUAY_ENTRY);
  assert.deepEqual(save.campaign.verifiedTokenIds, []);
  const written = service.write((current) => ({ ...current, language: 'bn' })).save;
  assert.deepEqual(service.read().save, written);
  assert.equal(storage.getItem(STORAGE_KEY), raw);
});

test('v2 clears, decisions and historical stats stay historical and a durable v3 wins on reload', () => {
  const raw = JSON.stringify({
    version: 2, language: 'bn', settings: { muted: true }, supplyShards: 12,
    upgrades: { gasLevel: 2, bladeLevel: 3 }, stats: { runsCompleted: 6, sentinelsDefeated: 10 },
    unlocks: ['gas', 'blade', 'engineer'], loadout: { equipment: 'gas', support: 'engineer' },
    completed: [1, 2, 3], unlocked: [1, 2, 3], decisions: { market: 'bell', power: 'shortcut', bridge: 'together' },
    checkpoint: 3,
  }, null, 2);
  const storage = storageWith(raw);
  const service = createCampaignSaveService(() => storage);
  const { save } = service.read();
  assert.equal(save.language, 'bn');
  assert.deepEqual(save.settings, { muted: true });
  assert.deepEqual(save.legacyHistory, {
    version: 2, completed: [1, 2, 3], checkpoint: 3,
    decisions: { market: 'bell', power: 'shortcut', bridge: 'together' },
  });
  assert.deepEqual(save.preview.unlocked, [1]);
  assert.deepEqual(save.campaign.checkpoint, QUAY_ENTRY);
  assert.deepEqual(save.campaign.verifiedTokenIds, []);
  assert.deepEqual(save.campaign.firstClears, []);
  assert.equal(save.supplyShards, 12);
  assert.deepEqual(save.loadout, { support: 'engineer', equipment: 'gas' });
  const written = service.write((current) => ({ ...current, language: 'en' })).save;
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.deepEqual(service.read().save, written);
  storage.setItem(STORAGE_KEY, '{"version":42}');
  assert.deepEqual(service.read().save, written);
  const reset = service.reset().save;
  assert.equal(reset.language, null);
  assert.equal(reset.supplyShards, 3);
  assert.equal(reset.legacyHistory, null);
  assert.equal(reset.importComplete, true);
  assert.equal(storage.getItem(STORAGE_KEY), '{"version":42}');
  storage.setItem(STORAGE_KEY, raw);
  assert.deepEqual(service.read().save, reset);
});

test('future v3-key data, malformed records and corrupt import sources are protected', () => {
  const storage = storageWith(' { "version": 2 } ');
  const service = createCampaignSaveService(() => storage);
  for (const [bytes, key] of [
    [' { "version": 4, "unknown": true } ', 'saveFuture'],
    ['{broken', 'saveMalformed'],
    ['{"version":3,"campaignId":"memory-dam","importComplete":true}', 'saveMalformed'],
  ]) {
    storage.setItem(CAMPAIGN_STORAGE_KEY, bytes);
    assert.equal(service.read().error, key);
    assert.equal(service.write((current) => current).error, key);
    if (key === 'saveFuture') assert.equal(service.reset().error, key);
    assert.equal(storage.getItem(CAMPAIGN_STORAGE_KEY), bytes);
  }
  assert.equal(service.reset().save.version, 3);
  storage.removeItem(CAMPAIGN_STORAGE_KEY);
  storage.setItem(STORAGE_KEY, 'broken import');
  assert.equal(service.read().error, 'saveMalformed');
  assert.equal(service.write((current) => current).error, 'saveMalformed');
  assert.equal(storage.getItem(CAMPAIGN_STORAGE_KEY), null);
  assert.equal(service.reset().save.version, 3);
  assert.equal(storage.getItem(STORAGE_KEY), 'broken import');
});

test('unpublished or fabricated checkpoints and logs resolve to the Quay entry', () => {
  const service = createCampaignSaveService(() => storageWith());
  const { save } = service.read();
  const storage = storageWith();
  storage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify({
    ...save,
    campaign: { checkpoint: { chapterId: 'foundry', districtId: 'f4', checkpointId: 'f4.unlock' },
      verifiedTokenIds: ['01', '01', '11', '12'], rewardFlags: ['foundry'], pendingRecap: 'foundry' },
  }));
  const reopened = createCampaignSaveService(() => storage).read().save;
  assert.deepEqual(reopened.campaign, save.campaign);
});

test('blocked v3 storage is recoverable and never falls through to a legacy write', () => {
  const storage = storageWith(' {"version":2,"supplyShards":8} ');
  let blocked = true;
  const service = createCampaignSaveService(() => {
    if (blocked) throw new DOMException('Blocked', 'SecurityError');
    return storage;
  });
  assert.equal(service.read().error, 'saveBlocked');
  assert.equal(service.write((save) => save).error, 'saveBlocked');
  assert.equal(service.reset().error, 'saveBlocked');
  blocked = false;
  assert.equal(service.read().save.supplyShards, 8);
  assert.equal(storage.getItem(CAMPAIGN_STORAGE_KEY), null);
});

test('old v3 arrival maps to supported terrain and retains preview history', () => {
  const storage = storageWith();
  const service = createCampaignSaveService(() => storage);
  const { save } = service.read();
  save.campaign.checkpoint.spawnSurfaceId = 'q1.pier';
  save.preview.outcomeIds = ['old-win'];
  const original = JSON.stringify(save);
  storage.setItem(CAMPAIGN_STORAGE_KEY, original);
  assert.deepEqual(service.read().save.campaign.checkpoint, QUAY_ENTRY);
  assert.equal(storage.getItem(CAMPAIGN_STORAGE_KEY), original);
  const written = service.write((current) => ({ ...current, language: 'bn' })).save;
  assert.deepEqual(written.preview.outcomeIds, ['old-win']);
  assert.deepEqual(service.read().save, written);
});

test('an invalid lock pair falls back to entry; coherent newer progress is read-only', () => {
  const storage = storageWith();
  const service = createCampaignSaveService(() => storage);
  const { save } = service.read();
  const invalid = { ...PIER_LOCK, spawnSurfaceId: 'q1.roof' };
  storage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify({ ...save, campaign: { ...save.campaign, checkpoint: invalid } }));
  assert.deepEqual(service.read().save.campaign.checkpoint, QUAY_ENTRY);

  const later = { chapterId: 'ward', districtId: 'b1', checkpointId: 'b1.entry',
    spawnSurfaceId: 'b1.arrival', objectiveStageId: 'b1.arrival' };
  for (const newer of [
    { ...save, campaignId: 'another-campaign' },
    { ...save, campaign: { ...save.campaign, checkpoint: later } },
    { ...save, preview: undefined, campaign: { ...save.campaign, checkpoint: later } },
    { ...save, campaign: { ...save.campaign, checkpoint: { ...PIER_LOCK, objectiveStageId: 'q1.channeling' } } },
    { ...save, campaign: { ...save.campaign, checkpoint: PIER_LOCK, verifiedTokenIds: ['01'] } },
  ]) {
    const original = JSON.stringify(newer, null, 2);
    storage.setItem(CAMPAIGN_STORAGE_KEY, original);
    assert.equal(service.read().error, 'saveFuture');
    assert.equal(service.write((current) => ({ ...current, language: 'bn' })).error, 'saveFuture');
    assert.equal(service.reset().error, 'saveFuture');
    assert.equal(storage.getItem(CAMPAIGN_STORAGE_KEY), original);
  }
});
