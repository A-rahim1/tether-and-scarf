import { STEP_HEIGHT } from '../world/surfaces.js';

const RADIUS = 0.42;
const HEIGHT = 1.72;
const SKIN = 0.001;

export function moveOnSurfaces(surfaces, position, velocity, dt, fallY, spawn) {
  const floor = surfaces.support(position.x, position.z, position.y);
  const grounded = Boolean(floor && position.y - floor.maxY < SKIN && velocity.y <= 0);
  const step = grounded ? STEP_HEIGHT : 0;

  // Sweep in the direction of travel first, then try sliding along either axis.
  const x = position.x + velocity.x * dt;
  const z = position.z + velocity.z * dt;
  function slide(x, z) {
    const next = { x, z, y: position.y };
    const top = surfaces.support(x, z, position.y + step);
    if (top && top.maxY > next.y) next.y = top.maxY;
    if (surfaces.sweep(position, next, RADIUS, HEIGHT, step) < 1) return false;
    Object.assign(position, next);
    return true;
  }
  if (!slide(x, z)) {
    if (!slide(x, position.z)) velocity.x = 0;
    if (!slide(position.x, z)) velocity.z = 0;
  }

  const landing = surfaces.support(position.x, position.z, position.y);
  const nextY = position.y + velocity.y * dt;
  if (velocity.y <= 0 && landing && nextY <= landing.maxY) {
    position.y = landing.maxY;
    velocity.y = 0;
  } else {
    const next = { x: position.x, z: position.z, y: nextY };
    const fraction = surfaces.sweep(position, next, RADIUS, HEIGHT);
    position.y += (nextY - position.y) * fraction;
    if (fraction < 1) velocity.y = 0;
  }
  if (position.y < fallY) {
    Object.assign(position, spawn);
    Object.assign(velocity, { x: 0, y: 0, z: 0 });
    return true;
  }
  return false;
}
