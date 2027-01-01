import { getDefaultSave, normalizeSave } from '../legacy/saveRules.js';

export const CAMPAIGN_VERSION = 3;
export const CAMPAIGN_ID = 'memory-dam';

// The Quay entry is reserved for milestone 05. No evidence or later checkpoint is reachable yet.
export const QUAY_ENTRY = Object.freeze({
  chapterId: 'quay', districtId: 'q1', checkpointId: 'q1.entry',
  spawnSurfaceId: 'q1.pier', objectiveStageId: 'q1.arrival',
});

function memoryDamStart() {
  return {
    checkpoint: { ...QUAY_ENTRY }, verifiedTokenIds: [], optionalMemoryIds: [],
    vantageIds: [], abilityMilestones: [], traversalChanges: [], decisions: {},
    firstClears: [], rewardFlags: [], pendingRecap: null, archivedRecaps: [],
  };
}

function profile({ language, settings, supplyShards, upgrades, stats, unlocks, loadout }) {
  return { language, settings, supplyShards, upgrades, stats, unlocks, loadout };
}

function previewProgress({ completed, unlocked, decisions, checkpoint }, outcomeIds = []) {
  return { completed, unlocked, decisions, checkpoint, outcomeIds };
}

function legacyHistory(raw) {
  if (!raw) return null;
  const legacy = normalizeSave(raw);
  if (raw.version === 1) {
    const district = (id) => Number.isInteger(id) && id >= 1 && id <= 3 ? id : 1;
    const districtIndex = district(raw.districtIndex);
    return { version: 1, districtIndex, highestDistrict: Math.max(districtIndex, district(raw.highestDistrict)) };
  }
  return { version: 2, completed: legacy.completed, decisions: legacy.decisions, checkpoint: legacy.checkpoint };
}

export function importLegacySave(raw = null) {
  const legacy = raw ? normalizeSave(raw) : getDefaultSave();
  return {
    version: CAMPAIGN_VERSION, updatedAt: null, campaignId: CAMPAIGN_ID,
    importComplete: true, legacyHistory: legacyHistory(raw),
    ...profile(legacy),
    campaign: memoryDamStart(),
    preview: previewProgress(getDefaultSave()),
  };
}

export function normalizeCampaignSave(raw) {
  const legacy = profile(normalizeSave({ ...raw, version: 2 }));
  const preview = normalizeSave({ ...raw.preview, version: 2 });
  const ids = Array.isArray(raw.preview?.outcomeIds) ? raw.preview.outcomeIds : [];
  const outcomeIds = [...new Set(ids.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 80))];
  // Until a playable checkpoint registry ships, any campaign progress falls back to the Quay entry.
  return {
    ...importLegacySave(), ...legacy,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    legacyHistory: legacyHistory([1, 2].includes(raw.legacyHistory?.version) ? raw.legacyHistory : null),
    preview: previewProgress(preview, outcomeIds),
  };
}
