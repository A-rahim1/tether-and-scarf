import { pierSteps } from './districts/q1.js';

export const districts = Object.freeze({ [pierSteps.id]: pierSteps });

export function districtForCheckpoint(checkpoint) {
  const district = Object.hasOwn(districts, checkpoint.districtId) ? districts[checkpoint.districtId] : null;
  return district && Object.hasOwn(district.checkpoints, checkpoint.checkpointId) ? district : null;
}
