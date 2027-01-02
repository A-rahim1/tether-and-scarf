const CLEARANCE = 0.46;
const SIDES = 8;

function within(bounds, { x, z }) {
  return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
}

function crosses(from, to, obstacle, clearance) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length2 = dx * dx + dz * dz;
  const t = length2 ? Math.max(0, Math.min(1, ((obstacle.x - from.x) * dx + (obstacle.z - from.z) * dz) / length2)) : 0;
  return Math.hypot(from.x + t * dx - obstacle.x, from.z + t * dz - obstacle.z) < obstacle.radius + clearance - 0.001;
}

export function createNavigation({ bounds, obstacles, approaches = [] }) {
  const staticClear = (from, to) => !obstacles.some((obstacle) => crosses(from, to, obstacle, CLEARANCE));
  const ring = (obstacle) => Array.from({ length: SIDES }, (_, i) => {
    const angle = i * 2 * Math.PI / SIDES;
    const distance = (obstacle.radius + CLEARANCE + 0.16) / Math.cos(Math.PI / SIDES);
    return { x: obstacle.x + Math.cos(angle) * distance, z: obstacle.z + Math.sin(angle) * distance };
  });
  const nodes = [...approaches.flatMap(({ position, exit }) => [position, exit]), ...obstacles.flatMap(ring)]
    .filter((point) => within(bounds, point) && staticClear(point, point));
  const links = nodes.map((from) => nodes.map((to) => from !== to && staticClear(from, to)));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  function safe(from, to, dangers) {
    return !dangers.some((zone) => {
      if (distance(from, zone) < zone.radius + CLEARANCE && distance(to, zone) > distance(from, zone)) {
        // Allow escape from an active warning when the segment heads outward.
        return (from.x - zone.x) * (to.x - from.x) + (from.z - zone.z) * (to.z - from.z) < 0;
      }
      return crosses(from, to, zone, CLEARANCE);
    });
  }

  function clear(from, to, dangers = []) {
    return within(bounds, to) && staticClear(from, to) && safe(from, to, dangers);
  }

  function route(from, to, dangers) {
    if (clear(from, to, dangers)) return [to];
    if (!clear(to, to, dangers)) return [];
    const points = [...nodes, ...dangers.flatMap(ring).filter((point) => clear(point, point, dangers)), from, to];
    const start = points.length - 2;
    const end = start + 1;
    const costs = points.map(() => Infinity);
    const previous = points.map(() => -1);
    const visited = new Set();
    costs[start] = 0;
    while (true) {
      let current = -1;
      for (let i = 0; i < points.length; i++) {
        if (!visited.has(i) && costs[i] < (costs[current] ?? Infinity)) current = i;
      }
      if (current < 0) return [];
      if (current === end) break;
      visited.add(current);
      for (let i = 0; i < points.length; i++) {
        if (i === current || visited.has(i)) continue;
        const cost = costs[current] + distance(points[current], points[i]);
        if (cost >= costs[i]) continue;
        const linked = links[current]?.[i];
        if (linked === false || (linked === undefined && !staticClear(points[current], points[i])) ||
            !safe(points[current], points[i], dangers)) continue;
        costs[i] = cost;
        previous[i] = current;
      }
    }
    const path = [];
    for (let i = end; i !== start; i = previous[i]) path.unshift(points[i]);
    return path;
  }

  function createWalker() {
    let path = [];
    let goal;
    let retry = 0;
    let obstacleKey = '';
    return {
      reset() { path = []; goal = null; retry = 0; obstacleKey = ''; },
      step(position, destination, speed, dt, dangers = [], gap = 0) {
        const dist = distance(position, destination);
        let target = destination;
        if (dist > gap && gap > 0) {
          target = {
            x: destination.x + (position.x - destination.x) * gap / dist,
            z: destination.z + (position.z - destination.z) * gap / dist,
          };
        }
        if (dist <= gap + 0.08 && clear(position, position, dangers)) return 'arrived';
        retry -= dt;
        const key = dangers.map(({ id }) => id).join(',');
        if (!goal || distance(goal, target) > 0.95 || key !== obstacleKey ||
            (path[0] && !clear(position, path[0], dangers)) || retry <= 0) {
          goal = { x: target.x, z: target.z };
          obstacleKey = key;
          retry = 0.32;
          path = route(position, goal, dangers);
          // A useful gap is preferred. The actual reachable goal can lie around a corner.
          if (!path.length && !clear(position, position, dangers)) {
            const refuge = dangers.flatMap(ring)
              .filter((point) => clear(position, point, dangers))
              .sort((a, b) => distance(position, a) - distance(position, b))[0];
            if (refuge) path = [refuge];
          }
          if (!path.length && gap > 0) path = route(position, destination, dangers);
        }
        const next = path[0];
        if (!next) return 'blocked';
        const length = distance(position, next);
        const step = Math.min(length, speed * dt);
        if (length > 0) {
          position.x += (next.x - position.x) * step / length;
          position.z += (next.z - position.z) * step / length;
        }
        if (step >= length) path.shift();
        return 'moving';
      },
    };
  }

  return { createWalker, clear };
}

// Authored ground-only waypoints also work when the Keeper's visual asset is absent.
export function createGroundRoute(waypoints) {
  let index = 1;
  return {
    advance(position, player, dt) {
      const next = waypoints[index];
      if (!next) return;
      const dx = next.x - position.x;
      const dz = next.z - position.z;
      const distance = Math.hypot(dx, dz);
      const ahead = (player.x - position.x) * dx + (player.z - position.z) * dz;
      if (ahead < -3 * distance) return;
      const blend = distance > 0 ? Math.min(1, 5 * dt / distance) : 1;
      position.x += (next.x - position.x) * blend;
      position.z += (next.z - position.z) * blend;
      if (blend === 1) index++;
    },
    get arrived() { return index === waypoints.length; },
  };
}
