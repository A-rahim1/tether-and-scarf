import { CHAPTER_STORY } from '../content/story.js';
import { buildDistrict01 } from './district01.js';
import { buildDistrict02 } from './district02.js';
import { buildDistrict03 } from './district03.js';

export const LEVEL_META = Object.freeze({
  1: { id: 1, rewardShards: 2, builder: buildDistrict01, objective: 'marketGate', story: CHAPTER_STORY[1] },
  2: { id: 2, rewardShards: 2, builder: buildDistrict02, objective: 'roofAnchor', story: CHAPTER_STORY[2] },
  3: { id: 3, rewardShards: 2, builder: buildDistrict03, objective: 'bridgeShelter', story: CHAPTER_STORY[3] },
});

export function getLevelMeta(chapter) {
  return Object.hasOwn(LEVEL_META, chapter) ? LEVEL_META[chapter] : null;
}

export function loadLevel(chapter, scene) {
  const meta = getLevelMeta(chapter);
  if (!meta) throw new RangeError(`Unregistered chapter: ${chapter}`);
  return { meta, ...meta.builder(scene) };
}
