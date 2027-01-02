import { effectiveUpgrades, LOADOUTS } from '../content/loadouts.js';
import { QUAY_CHAPTER } from '../content/v2/chapters.js';
import { getLevelMeta } from '../levels/index.js';
import { CAMPAIGN_VERSION } from './saveMigration.js';

// Keep the legacy development missions playable while the Quay is being built.
export function playableSave(save) {
  return save.version === CAMPAIGN_VERSION ? { ...save, ...save.preview } : save;
}

export function changePlayableSave(save, change) {
  const next = change(playableSave(save));
  if (!next || save.version !== CAMPAIGN_VERSION) return next;
  const { completed, unlocked, decisions, checkpoint, outcomeIds, ...profile } = next;
  return { ...profile, preview: { completed, unlocked, decisions, checkpoint, outcomeIds } };
}

export function canDeploy(save, chapter) {
  return Boolean(getLevelMeta(chapter) && save.unlocked.includes(chapter));
}

export function equip(save, id) {
  const item = Object.hasOwn(LOADOUTS, id) ? LOADOUTS[id] : null;
  if (!item) return null;
  const owned = save.unlocks.includes(id);
  if (!owned && save.supplyShards < item.cost) return null;
  return {
    ...save,
    supplyShards: save.supplyShards - (owned ? 0 : item.cost),
    unlocks: owned ? save.unlocks : [...save.unlocks, id],
    loadout: { ...save.loadout, [item.slot]: save.loadout[item.slot] === id ? null : id },
  };
}

export function commitDecision(save, chapter, option) {
  if (!canDeploy(save, chapter)) return null;
  const { id, options } = getLevelMeta(chapter).story.decision;
  if (save.decisions[id] || !options.includes(option)) return null;
  return { ...save, decisions: { ...save.decisions, [id]: option } };
}

export function createCheckpoint(save, chapter) {
  if (!canDeploy(save, chapter)) return null;
  const { id } = getLevelMeta(chapter).story.decision;
  return { chapter, choice: save.decisions[id], upgrades: effectiveUpgrades(save) };
}

export function createCampaignDeployment(save) {
  return { chapter: QUAY_CHAPTER.number, ...save.campaign.checkpoint, upgrades: effectiveUpgrades(save) };
}

export function recordOutcome(save, chapter, won, defeated, eventId) {
  if (!canDeploy(save, chapter)) return null;
  if (eventId && save.outcomeIds?.includes(eventId)) return null;
  const firstClear = won && !save.completed.includes(chapter);
  const nextChapter = firstClear && getLevelMeta(chapter + 1) ? chapter + 1 : chapter;
  const reward = firstClear ? getLevelMeta(chapter).rewardShards : 0;
  const add = (count, amount) => Math.min(Number.MAX_SAFE_INTEGER, count + amount);
  return {
    reward,
    save: {
      ...save,
      checkpoint: firstClear ? nextChapter : save.checkpoint,
      completed: firstClear ? [...save.completed, chapter] : save.completed,
      supplyShards: add(save.supplyShards, reward),
      stats: {
        runsCompleted: add(save.stats.runsCompleted, Number(won)),
        sentinelsDefeated: add(save.stats.sentinelsDefeated, defeated),
      },
      ...(eventId && save.outcomeIds ? { outcomeIds: [...save.outcomeIds, eventId] } : {}),
    },
  };
}
