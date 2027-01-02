export const STEP_HEIGHT = 0.32;
const SKIN = 0.001;

export function containsXZ(box, x, z) {
  return x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
}

// First intersection of a segment with an axis-aligned volume in [0, 1].
export function segmentEntry(from, to, box, radius = 0, height = radius, below = radius) {
  let enter = 0;
  let exit = 1;
  for (const [axis, min, max] of [
    ['x', box.minX - radius, box.maxX + radius],
    ['y', box.minY - height, box.maxY + below],
    ['z', box.minZ - radius, box.maxZ + radius],
  ]) {
    const delta = to[axis] - from[axis];
    if (Math.abs(delta) < SKIN) {
      if (from[axis] <= min || from[axis] >= max) return 1;
      continue;
    }
    const first = (min - from[axis]) / delta;
    const last = (max - from[axis]) / delta;
    enter = Math.max(enter, Math.min(first, last));
    exit = Math.min(exit, Math.max(first, last));
    if (enter >= exit) return 1;
  }
  return enter;
}

export function createSurfaces(volumes) {
  const walkable = volumes.filter(({ walk }) => walk);

  function support(x, z, maxY) {
    let best = null;
    for (const surface of walkable) {
      if (surface.maxY <= maxY + SKIN && containsXZ(surface, x, z) &&
          (!best || best.maxY < surface.maxY)) best = surface;
    }
    return best;
  }

  // Only a grounded walker may step. Higher surfaces stay solid from below.
  function sweep(from, to, radius, height, step = 0) {
    let fraction = 1;
    for (const box of volumes) {
      if (box.walk && box.maxY <= from.y + step + SKIN && box.maxY <= to.y + SKIN) continue;
      if (step && box.walk && box.maxY <= from.y + step + SKIN && to.y >= from.y) continue;
      fraction = Math.min(fraction, segmentEntry(from, to, box, radius, height - SKIN, -SKIN));
    }
    return fraction;
  }

  return { support, sweep, volumes };
}
