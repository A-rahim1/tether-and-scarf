import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { canDeploy, changePlayableSave, commitDecision, createCheckpoint, equip, recordOutcome } from '../src/core/campaign.js';
import { CAMPAIGN_STORAGE_KEY, STORAGE_KEY, createCampaignSaveService, getDefaultSave, normalizeSave } from '../src/core/saveService.js';
import { createMissionOwner } from '../src/core/mission.js';
import { PIER_LOCK } from '../src/content/v2/chapters.js';
import { recordPierMeeting } from '../src/core/campaignProgress.js';
import { createInitialState } from '../src/core/state.js';
import { loadLevel } from '../src/levels/index.js';

test('first clears grant two shards and advance once; replay, defeat and locked chapters never pay', () => {
  let save = getDefaultSave();
  assert.equal(canDeploy(save, 2), false);
  assert.equal(recordOutcome(save, 4, true, 0), null);
  assert.throws(() => loadLevel(4, new Scene()), RangeError);
  for (const chapter of [1, 2, 3]) {
    assert.ok(canDeploy(save, chapter));
    assert.equal(recordOutcome(save, chapter, false, 0).reward, 0);
    const result = recordOutcome(save, chapter, true, 1);
    assert.equal(result.reward, 2);
    save = normalizeSave(result.save);
    assert.equal(save.checkpoint, Math.min(3, chapter + 1));
    const duplicate = recordOutcome(save, chapter, true, 0);
    assert.equal(duplicate.reward, 0);
    assert.equal(duplicate.save.supplyShards, save.supplyShards);
    assert.deepEqual(duplicate.save.completed, save.completed);
  }
  assert.deepEqual(save.completed, [1, 2, 3]);
  assert.deepEqual(save.unlocked, [1, 2, 3]);
  assert.equal(save.supplyShards, 9);
});

test('slots equip freely and once-owned choices and checkpoint survive reload and retry', () => {
  let save = getDefaultSave();
  save = equip(save, 'scout');
  save = equip(save, 'engineer');
  save = equip(save, 'scout');
  save = equip(save, 'gas');
  assert.equal(equip(save, 'blade'), null);
  save = equip(save, 'gas');
  save = equip(save, 'gas');
  assert.equal(save.supplyShards, 0);
  assert.equal(save.loadout.support, 'scout');
  assert.equal(save.loadout.equipment, 'gas');
  assert.equal(commitDecision(save, 3, 'together'), null);
  save = commitDecision(save, 1, 'bell');
  assert.equal(commitDecision(save, 1, 'stall'), null);
  const checkpoint = createCheckpoint(normalizeSave(JSON.parse(JSON.stringify(save))), 1);
  assert.equal(checkpoint.upgrades.gasLevel, 2);
  assert.equal(checkpoint.choice, 'bell');
  const scene = new Scene();
  const state = createInitialState();
  const owner = createMissionOwner(scene, state);
  const first = owner.start(checkpoint);
  const size = scene.children.length;
  state.run.gas = 1;
  state.run.keeperHp = 0;
  const restarted = owner.start(checkpoint);
  assert.notEqual(first, restarted);
  assert.equal(scene.children.length, size);
  owner.applyChoice(first, 'stall');
  assert.equal(state.run.holdId, 'bell');
  assert.equal(state.run.gas, 125);
  assert.equal(state.run.keeperHp, 100);
  owner.dispose();
  assert.equal(scene.children.length, 0);
});

test('roof power and bridge shelter have independent objectives and crossing requirements', () => {
  let save = normalizeSave(recordOutcome(getDefaultSave(), 1, true, 0).save);
  const owner = createMissionOwner(new Scene(), createInitialState());
  const roof = owner.start(createCheckpoint(save, 2));
  roof.player.getPosition().copy(roof.level.high);
  assert.equal(owner.advance(roof, 1 / 60), 'choose');
  save = commitDecision(save, 2, 'shortcut');
  owner.applyChoice(roof, 'shortcut');
  assert.equal(roof.objective, 'roofShortcut');
  assert.ok(roof.level.anchors.some(({ id }) => id === 'roof-shortcut'));
  roof.player.getPosition().copy(roof.level.drops.returnLine);
  owner.advance(roof, 1 / 60);
  assert.equal(roof.stage, 2);
  save = normalizeSave(recordOutcome(save, 2, true, 0).save);
  save = commitDecision(save, 3, 'shelter');
  const bridge = owner.start(createCheckpoint(save, 3));
  bridge.player.getPosition().copy(bridge.level.bypass);
  owner.advance(bridge, 1 / 60);
  assert.equal(bridge.objective, 'bridgeClear');
  assert.equal(bridge.stage, 0);
  owner.dispose();
});

test('return-line decisions relight the west exit and together requires the Keeper in range', () => {
  const state = createInitialState();
  const owner = createMissionOwner(new Scene(), state);
  const gear = { gasLevel: 1, bladeLevel: 1, hasScout: false, hasEngineer: false };
  const roof = owner.start({ chapter: 2, choice: 'returnLine', upgrades: gear });
  state.run.gas = 20;
  roof.player.getPosition().copy(roof.level.high);
  assert.equal(owner.advance(roof, 1 / 60), 'roofRestored');
  assert.equal(roof.objective, 'roofReturn');
  assert.equal(state.run.gas, 100);
  assert.ok(!roof.level.anchors.some(({ id }) => id === 'roof-shortcut'));

  const bridge = owner.start({ chapter: 3, choice: 'together', upgrades: gear });
  const { relay } = bridge.level;
  bridge.player.getPosition().copy(relay);
  owner.advance(bridge, 1);
  assert.equal(bridge.relayCharge, 0);
  bridge.keeper.getPosition().copy(relay);
  owner.advance(bridge, 1);
  assert.equal(bridge.keeper.isChanneling(), true);
  state.run.keeperStatus = 'recovering';
  owner.advance(bridge, 1 / 60);
  assert.equal(bridge.relayCharge, 0);
  state.run.keeperStatus = 'following';
  for (let step = 0; step <= 150; step++) owner.advance(bridge, 1 / 60);
  assert.equal(bridge.stage, 2);
  assert.equal(bridge.objective, 'bridgeExit');
  owner.dispose();
});

test('quota failure retains the durable checkpoint and retry commits a preview outcome exactly once', () => {
  const entries = new Map();
  let full = false;
  const service = createCampaignSaveService(() => ({
    getItem: (key) => entries.get(key) ?? null,
    setItem(key, value) {
      if (full) throw new DOMException('Full', 'QuotaExceededError');
      entries.set(key, value);
    },
  }));
  const original = service.write((save) => ({ ...save, language: 'en' })).save;
  let reward;
  const finish = (eventId, won, defeated) => (save) => changePlayableSave(save, (preview) => {
    const result = recordOutcome(preview, 1, won, defeated, eventId);
    reward = result?.reward;
    return result?.save;
  });
  full = true;
  assert.equal(service.write(finish('attempt-1', true, 2)).error, 'saveQuota');
  assert.deepEqual(service.read().save, original);
  full = false;
  const afterWin = service.write(finish('attempt-1', true, 2)).save;
  assert.equal(reward, 2);
  assert.deepEqual(afterWin.preview.completed, [1]);
  assert.deepEqual(afterWin.preview.unlocked, [1, 2]);
  assert.equal(afterWin.preview.checkpoint, 2);
  assert.equal(afterWin.supplyShards, original.supplyShards + 2);
  assert.equal(afterWin.stats.sentinelsDefeated, 2);
  assert.deepEqual(afterWin.campaign, original.campaign);
  const afterDefeat = service.write(finish('attempt-2', false, 1)).save;
  assert.equal(reward, 0);
  assert.equal(afterDefeat.stats.sentinelsDefeated, 3);
  assert.deepEqual(service.write(finish('attempt-1', true, 2)).save, afterDefeat);
  assert.equal(reward, undefined);
});

test('Pier meeting retries atomically from the last durable snapshot, with zero payout and no preview edits', () => {
  const legacy = ' {"version":2,"language":"en","supplyShards":18} ';
  const entries = new Map([[STORAGE_KEY, legacy]]);
  let full = false;
  let writes = 0;
  const storage = () => ({
    getItem: (key) => entries.get(key) ?? null,
    setItem(key, value) {
      if (full) throw new DOMException('Full', 'QuotaExceededError');
      writes++;
      entries.set(key, value);
    },
  });
  const service = createCampaignSaveService(storage);
  service.write((save) => ({ ...save, preview: { ...save.preview, outcomeIds: ['old-preview-win'] } }));
  const previous = entries.get(CAMPAIGN_STORAGE_KEY);
  full = true;
  assert.equal(service.write(recordPierMeeting).error, 'saveQuota');
  assert.equal(entries.get(CAMPAIGN_STORAGE_KEY), previous);
  full = false;
  const changedLanguage = service.write((save) => ({ ...save, language: 'bn' })).save;
  const written = service.write(recordPierMeeting).save;
  assert.deepEqual(written.campaign.checkpoint, PIER_LOCK);
  assert.deepEqual(written.campaign, { ...changedLanguage.campaign, checkpoint: PIER_LOCK });
  assert.deepEqual(written.preview, changedLanguage.preview);
  assert.deepEqual(written.stats, changedLanguage.stats);
  assert.equal(written.supplyShards, 18);
  assert.equal(written.language, 'bn');
  assert.deepEqual(createCampaignSaveService(storage).read().save, written);
  assert.deepEqual(service.write(recordPierMeeting).save, written);
  assert.equal(writes, 3);
  assert.equal(entries.get(STORAGE_KEY), legacy);
});
