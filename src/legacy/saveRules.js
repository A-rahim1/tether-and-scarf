export const LEGACY_VERSION = 2;
const DECISIONS = {
  1: { id: 'market', options: ['stall', 'bell'] },
  2: { id: 'power', options: ['shortcut', 'returnLine'] },
  3: { id: 'bridge', options: ['shelter', 'together'] },
};
const LAST_CHAPTER = 3;
const LEGACY_SLOTS = { scout: 'support', engineer: 'support', gas: 'equipment', blade: 'equipment' };
const MAX_COUNT = Number.MAX_SAFE_INTEGER;
const integer = (value, min, max, fallback = min) =>
  Number.isSafeInteger(value) ? Math.max(min, Math.min(max, value)) : fallback;

export function getDefaultSave() {
  return {
    version: LEGACY_VERSION, updatedAt: null, language: null, settings: { muted: false },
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

  save.unlocks = Object.keys(LEGACY_SLOTS).filter((id) =>
    Array.isArray(raw.unlocks) && raw.unlocks.includes(id));
  for (const slot of Object.keys(save.loadout)) {
    const item = raw.loadout?.[slot];
    if (save.unlocks.includes(item) && LEGACY_SLOTS[item] === slot) save.loadout[slot] = item;
  }

  for (let chapter = 1; chapter <= LAST_CHAPTER; chapter++) {
    if (!Array.isArray(raw.completed) || !raw.completed.includes(chapter)) break;
    save.completed.push(chapter);
    if (chapter < LAST_CHAPTER) save.unlocked.push(chapter + 1);
  }
  save.checkpoint = save.unlocked.includes(raw.checkpoint) ? raw.checkpoint : save.unlocked.at(-1);
  for (const chapter of save.unlocked) {
    const { id, options } = DECISIONS[chapter];
    if (options.includes(raw.decisions?.[id])) save.decisions[id] = raw.decisions[id];
  }
  return save;
}
