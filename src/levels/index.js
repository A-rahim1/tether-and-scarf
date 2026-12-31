import { buildDistrict01 } from './district01.js';

/**
 * District registry. Add districts 2–10+ here as the campaign expands.
 */
export const LEVEL_META = Object.freeze({
  1: {
    id: 1,
    name: 'Outer Market Courtyard',
    intel: 'Armored Stone Sentinels guard the northern gate. Use pylons to flank rear weak points.',
    rewardShards: 2,
    builder: buildDistrict01,
  },
});

export function getLevelMeta(districtIndex = 1) {
  return LEVEL_META[districtIndex] ?? LEVEL_META[1];
}

export function loadLevel(districtIndex, scene) {
  const meta = getLevelMeta(districtIndex);
  return {
    meta,
    ...meta.builder(scene),
  };
}
