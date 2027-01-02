import { getDefaultSave, LEGACY_VERSION, normalizeSave } from '../legacy/saveRules.js';
import { hasNewerCampaignProgress } from './campaignProgress.js';
import { CAMPAIGN_ID, CAMPAIGN_VERSION, importLegacySave, normalizeCampaignSave } from './saveMigration.js';

export { getDefaultSave, normalizeSave };
export const STORAGE_KEY = 'tether_and_scarf_save';
export const CAMPAIGN_STORAGE_KEY = 'tether_and_scarf_save_v3';

function inspect(storage, key, version, accepts) {
  try {
    const serialized = storage().getItem(key);
    if (serialized === null) return { raw: null };
    const raw = JSON.parse(serialized);
    if (Number.isInteger(raw?.version) && raw.version > version) return { error: 'saveFuture' };
    if (!accepts(raw)) return { error: 'saveMalformed' };
    return { raw };
  } catch (error) {
    return { error: error instanceof SyntaxError ? 'saveMalformed' : 'saveBlocked' };
  }
}

const inspectLegacy = (storage) => inspect(storage, STORAGE_KEY, LEGACY_VERSION,
  (raw) => [1, LEGACY_VERSION].includes(raw?.version));

function persist(storage, key, save) {
  try {
    storage().setItem(key, JSON.stringify(save));
    return { save };
  } catch (failure) {
    return { error: failure.name === 'QuotaExceededError' ? 'saveQuota' : 'saveBlocked' };
  }
}

export function createSaveService(storage = () => window.localStorage) {
  function read() {
    const { raw, error } = inspectLegacy(storage);
    return { save: raw ? normalizeSave(raw) : getDefaultSave(), error };
  }
  return {
    read,
    write(change) {
      const { save: current, error } = read();
      if (error) return { error };
      const next = change(current);
      if (!next) return { save: current };
      const save = normalizeSave({ ...next, version: LEGACY_VERSION, updatedAt: new Date().toISOString() });
      return persist(storage, STORAGE_KEY, save);
    },
    reset() {
      if (inspectLegacy(storage).error === 'saveFuture') return { error: 'saveFuture' };
      try {
        storage().removeItem(STORAGE_KEY);
        return { save: getDefaultSave() };
      } catch {
        return { error: 'saveBlocked' };
      }
    },
  };
}

export function createCampaignSaveService(storage = () => window.localStorage) {
  const isRecord = (value) => value && typeof value === 'object' && !Array.isArray(value);
  function inspectCampaign() {
    const result = inspect(storage, CAMPAIGN_STORAGE_KEY, CAMPAIGN_VERSION,
      (raw) => raw?.version === CAMPAIGN_VERSION);
    if (!result.raw) return result;
    const { raw } = result;
    if (typeof raw.campaignId === 'string' && raw.campaignId && raw.campaignId !== CAMPAIGN_ID) {
      return { error: 'saveFuture' };
    }
    if (raw.campaignId === CAMPAIGN_ID && hasNewerCampaignProgress(raw.campaign)) return { error: 'saveFuture' };
    if (raw.campaignId !== CAMPAIGN_ID || raw.importComplete !== true ||
        !isRecord(raw.campaign) || !isRecord(raw.preview)) return { error: 'saveMalformed' };
    return result;
  }

  function read() {
    const { raw, error } = inspectCampaign();
    if (error) return { save: importLegacySave(), error };
    if (raw) return { save: normalizeCampaignSave(raw) };
    const legacy = inspectLegacy(storage);
    return { save: importLegacySave(legacy.raw), error: legacy.error };
  }

  return {
    read,
    write(change) {
      const { save: current, error } = read();
      if (error) return { error };
      const next = change(current);
      if (!next) return { save: current };
      const save = normalizeCampaignSave({ ...next, updatedAt: new Date().toISOString() });
      return persist(storage, CAMPAIGN_STORAGE_KEY, save);
    },
    reset() {
      const { error } = inspectCampaign();
      if (error && error !== 'saveMalformed') return { error };
      return persist(storage, CAMPAIGN_STORAGE_KEY, { ...importLegacySave(), updatedAt: new Date().toISOString() });
    },
  };
}
