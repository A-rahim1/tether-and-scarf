/**
 * Versioned persistence layer (offline-first localStorage).
 * Designed with an async-ready API so Supabase cloud sync can slot in later
 * without changing callers.
 */

const STORAGE_KEY = 'tether_and_scarf_save';
const SCHEMA_VERSION = 1;

export function getDefaultSave() {
  return {
    version: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    districtIndex: 1,
    highestDistrict: 1,
    supplyShards: 3,
    upgrades: {
      gasLevel: 1,
      bladeLevel: 1,
      hasScout: false,
      hasEngineer: false,
    },
    stats: {
      runsCompleted: 0,
      sentinelsDefeated: 0,
    },
  };
}

function migrate(raw) {
  const base = getDefaultSave();
  if (!raw || typeof raw !== 'object') return base;

  return {
    ...base,
    ...raw,
    version: SCHEMA_VERSION,
    upgrades: {
      ...base.upgrades,
      ...(raw.upgrades && typeof raw.upgrades === 'object' ? raw.upgrades : {}),
    },
    stats: {
      ...base.stats,
      ...(raw.stats && typeof raw.stats === 'object' ? raw.stats : {}),
    },
  };
}

export function loadSave() {
  try {
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    if (!serialized) return getDefaultSave();
    return migrate(JSON.parse(serialized));
  } catch (err) {
    console.warn('[saveService] Failed to read save, using defaults:', err);
    return getDefaultSave();
  }
}

export function persistSave(saveData) {
  const payload = {
    ...migrate(saveData),
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('[saveService] Failed to persist save:', err);
  }
  return payload;
}

export function clearSave() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.warn('[saveService] Failed to clear save:', err);
  }
  return getDefaultSave();
}

/**
 * Placeholder sync hook for future Supabase integration.
 */
export async function syncCloudSave(localSave) {
  return { synced: false, source: 'local', save: localSave };
}
