import { PIER_LOCK, QUAY_ENTRY } from '../content/v2/chapters.js';

export function createCampaignProgress(checkpoint = QUAY_ENTRY) {
  return {
    checkpoint: { ...checkpoint }, verifiedTokenIds: [], optionalMemoryIds: [],
    vantageIds: [], abilityMilestones: [], traversalChanges: [], decisions: {},
    firstClears: [], rewardFlags: [], pendingRecap: null, archivedRecaps: [],
  };
}

function matchesCheckpoint(value, checkpoint) {
  return Object.entries(checkpoint).every(([field, id]) => value?.[field] === id);
}

export function normalizeCampaignProgress(raw) {
  // The old q1.entry used q1.pier, a reserved ID with no physical surface.
  // Any invalid or obsolete starting position falls back to the supported arrival.
  return createCampaignProgress(matchesCheckpoint(raw?.checkpoint, PIER_LOCK) ? PIER_LOCK : QUAY_ENTRY);
}

export function recordPierMeeting(save) {
  if (!matchesCheckpoint(save.campaign?.checkpoint, QUAY_ENTRY)) return null;
  return { ...save, campaign: { ...save.campaign, checkpoint: { ...PIER_LOCK } } };
}

const isId = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9._:-]*$/.test(value);
const isRecord = (value) => value && typeof value === 'object' && !Array.isArray(value);

export function hasNewerCampaignProgress(raw) {
  const { checkpoint, ...emptyFields } = createCampaignProgress();
  const candidate = raw?.checkpoint;
  if (!Object.keys(checkpoint).every((field) => isId(candidate?.[field]))) return false;
  const { chapterId, districtId, checkpointId, spawnSurfaceId, objectiveStageId } = candidate;
  const coherent = [checkpointId, spawnSurfaceId, objectiveStageId].every((id) => id.startsWith(`${districtId}.`));
  if (!coherent) return false;
  if (chapterId !== QUAY_ENTRY.chapterId || districtId !== QUAY_ENTRY.districtId) {
    // Mixed known chapter/district pairs are invalid, not a future district.
    return chapterId !== QUAY_ENTRY.chapterId && districtId !== QUAY_ENTRY.districtId;
  }
  if (![QUAY_ENTRY.checkpointId, PIER_LOCK.checkpointId].includes(checkpointId) ||
      ![QUAY_ENTRY.objectiveStageId, PIER_LOCK.objectiveStageId].includes(objectiveStageId)) return true;

  // A complete save containing later story state belongs to a newer reader.
  // Incomplete or ill-typed fields are damaged Phase 1 data and can fall back safely.
  const arrays = Object.keys(emptyFields).filter((field) => Array.isArray(emptyFields[field]));
  if (!arrays.every((field) => Array.isArray(raw[field]) && raw[field].every(isId)) ||
      !isRecord(raw.decisions) || !Object.entries(raw.decisions).every(([key, value]) => isId(key) && isId(value)) ||
      !(raw.pendingRecap === null || isId(raw.pendingRecap))) return false;
  return arrays.some((field) => raw[field].length) || Object.keys(raw.decisions).length > 0 ||
    raw.pendingRecap !== null || Object.keys(raw).some((field) => field !== 'checkpoint' && !Object.hasOwn(emptyFields, field));
}
