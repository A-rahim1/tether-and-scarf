const GRAPPLE_RANGE = 18.5;
const MIN_ALIGNMENT = 0.3;
const LOCK_MARGIN = 0.12;
const LOCK_SECONDS = 0.12;

export function createTargeting(isVisible = () => true) {
  let lockedId = null;
  let holdUntil = 0;

  function select(origin, moveX, moveZ, facing, candidates, time, firing, excludedId = null) {
    const moving = Math.hypot(moveX, moveZ) > 0.001;
    const heading = moving ? Math.atan2(moveX, moveZ) : facing;
    const x = Math.sin(heading);
    const z = Math.cos(heading);
    const scored = [];

    for (const target of candidates) {
      if (target.id === excludedId) continue;
      const dx = target.position.x - origin.x;
      const dz = target.position.z - origin.z;
      const planarDistance = Math.hypot(dx, dz);
      const distance = Math.hypot(planarDistance, target.position.y - origin.y);
      if (distance > GRAPPLE_RANGE || planarDistance < 1.8) continue;
      const alignment = (dx * x + dz * z) / planarDistance;
      if (alignment < MIN_ALIGNMENT) continue;
      const weakBonus = target.type === 'weakpoint' && alignment >= 0.88 ? 0.22 : 0;
      const score = 1.45 * (1 - alignment) + distance / GRAPPLE_RANGE * 0.55 - weakBonus;
      scored.push({ target, score });
    }

    scored.sort((a, b) => a.score - b.score ||
      (a.target.id < b.target.id ? -1 : Number(a.target.id !== b.target.id)));
    const best = scored.find(({ target }) => isVisible(origin, target));
    let next = best?.target ?? null;
    if (best && !firing && time < holdUntil && lockedId !== next.id) {
      const prior = scored.find(({ target }) => target.id === lockedId);
      if (prior && prior.score <= best.score + LOCK_MARGIN && isVisible(origin, prior.target)) {
        next = prior.target;
      }
    }
    if (next?.id !== lockedId) {
      lockedId = next?.id ?? null;
      holdUntil = next ? time + LOCK_SECONDS : 0;
    }
    return next;
  }

  return {
    select,
    reset() {
      lockedId = null;
      holdUntil = 0;
    },
  };
}
