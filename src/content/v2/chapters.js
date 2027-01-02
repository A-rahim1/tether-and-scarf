export const QUAY_CHAPTER = Object.freeze({ id: 'quay', districtId: 'q1', number: 1 });

function quayCheckpoint(checkpointId, spawnSurfaceId, objectiveStageId) {
  return Object.freeze({
    chapterId: QUAY_CHAPTER.id, districtId: QUAY_CHAPTER.districtId,
    checkpointId, spawnSurfaceId, objectiveStageId,
  });
}

export const QUAY_ENTRY = quayCheckpoint('q1.entry', 'q1.arrival', 'q1.arrival');
export const PIER_LOCK = quayCheckpoint('q1.lock', 'q1.lock-deck', 'q1.meeting');
