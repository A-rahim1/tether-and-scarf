import { LOADOUTS } from '../content/loadouts.js';
import { CHAPTER_STORY } from '../content/story.js';

export const STORAGE_KEY = 'tether_and_scarf_save';
const VERSION = 2;
const LAST_CHAPTER = 3;
const MAX_COUNT = Number.MAX_SAFE_INTEGER;
const integer = (value, min, max, fallback = min) =>
  Number.isSafeInteger(value) ? Math.max(min, Math.min(max, value)) : fallback;

export function getDefaultSave() {
  return {
    version: VERSION, updatedAt: null, language: null, settings: { muted: false },
    supplyShards: 3, upgrades: { gasLevel: 1, bladeLevel: 1 },
    stats: { runsCompleted: 0, sentinelsDefeated: 0 },
    unlocks: [], loadout: { support: null, equipment: null },
    completed: [], unlocked: [1], decisions: {}, checkpoint: 1,
  };
}

export function normalizeSave(raw) {
  const save = getDefaultSave();
  save.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : null;
  save.language = ['en', 'bn'].includes(raw.language) ? raw.language : null;
  save.settings.muted = raw.settings?.muted === true;
  save.supplyShards = integer(raw.supplyShards, 0, MAX_COUNT, 3);
  for (const key of ['gasLevel', 'bladeLevel']) {
    // Leave headroom for slot bonuses and their derived capacities.
    save.upgrades[key] = integer(raw.upgrades?.[key], 1, Math.floor(MAX_COUNT / 100));
  }
  for (const key of Object.keys(save.stats)) save.stats[key] = integer(raw.stats?.[key], 0, MAX_COUNT);

  if (raw.version === 1) {
    save.unlocks = ['scout', 'engineer'].filter((id) =>
      raw.upgrades?.[id === 'scout' ? 'hasScout' : 'hasEngineer'] === true);
    save.loadout.support = save.unlocks[0] ?? null;
    return save;
  }

  save.unlocks = Object.keys(LOADOUTS).filter((id) =>
    Array.isArray(raw.unlocks) && raw.unlocks.includes(id));
  for (const slot of Object.keys(save.loadout)) {
    const item = raw.loadout?.[slot];
    if (save.unlocks.includes(item) && LOADOUTS[item].slot === slot) save.loadout[slot] = item;
  }

  for (let chapter = 1; chapter <= LAST_CHAPTER; chapter++) {
    if (!Array.isArray(raw.completed) || !raw.completed.includes(chapter)) break;
    save.completed.push(chapter);
    if (chapter < LAST_CHAPTER) save.unlocked.push(chapter + 1);
  }
  save.checkpoint = save.unlocked.includes(raw.checkpoint) ? raw.checkpoint : save.unlocked.at(-1);
  for (const chapter of save.unlocked) {
    const { id, options } = CHAPTER_STORY[chapter].decision;
    if (options.includes(raw.decisions?.[id])) save.decisions[id] = raw.decisions[id];
  }
  return save;
}

function inspect(storage) {
  try {
    const serialized = storage().getItem(STORAGE_KEY);
    if (serialized === null) return { raw: null };
    const raw = JSON.parse(serialized);
    if (Number.isInteger(raw?.version) && raw.version > VERSION) return { error: 'saveFuture' };
    if (![1, VERSION].includes(raw?.version)) return { error: 'saveMalformed' };
    return { raw };
  } catch (error) {
    return { error: error instanceof SyntaxError ? 'saveMalformed' : 'saveBlocked' };
  }
}

export function createSaveService(storage = () => window.localStorage) {
  return {
    read() {
      const { raw, error } = inspect(storage);
      return { save: raw ? normalizeSave(raw) : getDefaultSave(), error };
    },
    write(change) {
      const { raw, error } = inspect(storage);
      if (error) return { error };
      const current = raw ? normalizeSave(raw) : getDefaultSave();
      const next = change(current);
      if (!next) return { save: current };
      const save = normalizeSave({ ...next, version: VERSION, updatedAt: new Date().toISOString() });
      try {
        storage().setItem(STORAGE_KEY, JSON.stringify(save));
        return { save };
      } catch (failure) {
        return { error: failure.name === 'QuotaExceededError' ? 'saveQuota' : 'saveBlocked' };
      }
    },
    reset() {
      if (inspect(storage).error === 'saveFuture') return { error: 'saveFuture' };
      try {
        storage().removeItem(STORAGE_KEY);
        return { save: getDefaultSave() };
      } catch {
        return { error: 'saveBlocked' };
      }
    },
  };
}
