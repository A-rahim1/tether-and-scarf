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

const DODGE_DURATION = 0.19;
const DODGE_SPEED = 16;
export const DODGE_COOLDOWN = 0.85;
const DODGE_IMMUNITY = 0.14;

export function createDodge() {
  let cooldown = 0;
  let duration = 0;
  let x = 0;
  let z = 0;
  return {
    canStart: (dt = 0) => cooldown <= dt,
    advance(dt) {
      cooldown = Math.max(0, cooldown - dt);
      duration = Math.max(0, duration - dt);
    },
    start({ moveX = 0, moveZ = 0 }, facingYaw) {
      if (cooldown > 0) return false;
      const length = Math.hypot(moveX, moveZ);
      x = (length > 0.1 ? moveX / length : Math.sin(facingYaw)) * DODGE_SPEED;
      z = (length > 0.1 ? moveZ / length : Math.cos(facingYaw)) * DODGE_SPEED;
      cooldown = DODGE_COOLDOWN;
      duration = DODGE_DURATION;
      return true;
    },
    apply(velocity) {
      velocity.x = x;
      velocity.z = z;
    },
    reset() { duration = cooldown = 0; },
    get active() { return duration > 0; },
    get invulnerable() { return duration > DODGE_DURATION - DODGE_IMMUNITY; },
    get cooldown() { return cooldown; },
  };
}
