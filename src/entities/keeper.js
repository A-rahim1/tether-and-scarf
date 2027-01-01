import * as THREE from 'three';
import { GATE_OPEN_SECONDS, POSTURES } from '../core/state.js';
import { PALETTE } from '../core/renderer.js';
import { createCharacterModel, createContactShadow, disposeMeshes } from './characterModels.js';

/**
 * Keeper — boy companion carrying the glowing cyan Key Shard.
 * Follows the Vanguard on FOLLOW, stays put on HOLD, and channels
 * the north exit gate open when standing inside the gate ring.
 */

const KEEPER_SPEED = 6.0;
const FOLLOW_DISTANCE = 2.6;
export const GATE_CHANNEL_RADIUS = 3.8;
const CHANNEL_RING_OPACITY = 0.33;
const BASE_CHANNEL_RATE = 0.095; // ~10.5s solo to unlock

export function createKeeper(scene, level) {
  const root = new THREE.Group();
  root.position.copy(level.keeperSpawn);
  scene.add(root);

  const model = createCharacterModel('keeper');
  const contact = createContactShadow(root, 1.26, 1.17);
  root.add(model.root);

  // Posture indicator ring on the ground
  const ringMat = new THREE.MeshBasicMaterial({
    color: PALETTE.pylonCyan,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
  });
  const postureRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 18),
    ringMat
  );
  postureRing.rotation.x = -Math.PI / 2;
  postureRing.position.y = 0.08;
  root.add(postureRing);

  // Channeling progress ring at the gate
  const channelRingMat = new THREE.MeshBasicMaterial({
    color: PALETTE.pylonCyan,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: CHANNEL_RING_OPACITY,
  });
  const channelRing = new THREE.Mesh(
    new THREE.RingGeometry(GATE_CHANNEL_RADIUS - 0.13, GATE_CHANNEL_RADIUS, 36),
    channelRingMat
  );
  channelRing.rotation.x = -Math.PI / 2;
  channelRing.position.set(level.gatePos.x, 0.12, level.gatePos.z);
  scene.add(channelRing);

  let hurtFlash = 0;
  let isChanneling = false;
  const closedDoorY = level.gateDoor?.position.y ?? 2.6;
  const closedSeamY = level.gateSeam?.position.y ?? 2.55;

  function resolveBounds(pos) {
    pos.x = Math.max(level.bounds.minX, Math.min(level.bounds.maxX, pos.x));
    pos.z = Math.max(level.bounds.minZ, Math.min(level.bounds.maxZ, pos.z));
    const radius = 0.45;
    for (const ob of level.obstacles) {
      const dx = pos.x - ob.x;
      const dz = pos.z - ob.z;
      const minDist = ob.radius + radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.0001) {
        const d = Math.sqrt(distSq);
        const push = (minDist - d) / d;
        pos.x += dx * push;
        pos.z += dz * push;
      }
    }
  }

  function applyDamage(amount, state) {
    if (state.run.outcome || state.run.keeperHp <= 0) return;
    state.run.keeperHp = Math.max(0, state.run.keeperHp - amount);
    hurtFlash = 0.35;
  }

  function update(playerPos, state, time, dt, squadBonus = { channelMult: 1 }) {
    const startX = root.position.x;
    const startZ = root.position.z;
    const distToGate = Math.hypot(
      root.position.x - level.gatePos.x,
      root.position.z - level.gatePos.z
    );

    isChanneling = distToGate <= GATE_CHANNEL_RADIUS && state.run.gateProgress < 1 && state.run.keeperHp > 0;

    if (state.run.posture === POSTURES.FOLLOW && !isChanneling && state.run.gateProgress < 1) {
      const dx = playerPos.x - root.position.x;
      const dz = playerPos.z - root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > FOLLOW_DISTANCE) {
        const step = Math.min(KEEPER_SPEED * dt, dist - FOLLOW_DISTANCE + 0.02);
        root.position.x += (dx / dist) * step;
        root.position.z += (dz / dist) * step;
        root.rotation.y = Math.atan2(dx, dz);
      }
      resolveBounds(root.position);
      ringMat.color.setHex(PALETTE.pylonCyan);
    } else if (isChanneling) {
      // Face the gate & channel the Key Shard
      root.rotation.y = Math.atan2(
        level.gatePos.x - root.position.x,
        level.gatePos.z - root.position.z
      );
      ringMat.color.setHex(0xffffff);

      state.run.gateProgress = Math.min(
        1,
        state.run.gateProgress + BASE_CHANNEL_RATE * squadBonus.channelMult * dt
      );
    } else {
      // HOLD posture
      ringMat.color.setHex(PALETTE.flameAmber);
    }

    const ground = level.groundHeight?.(root.position.x, root.position.z) ?? 0;
    model.root.position.y = ground;
    contact.position.y = ground + 0.018;
    postureRing.position.y = ground + 0.035;
    model.pose(time, dt, Math.hypot(root.position.x - startX, root.position.z - startZ) / Math.max(dt, 0.001), {
      channeling: isChanneling,
    });

    // Gate visual reaction when progress climbs
    if (level.gateSeam) {
      level.gateSeam.material.opacity = 0.35 + state.run.gateProgress * 0.65;
    }
    channelRingMat.opacity = isChanneling
      ? 0.55 + Math.sin(time * 9) * 0.15
      : CHANNEL_RING_OPACITY;
    if (state.run.gateProgress >= 1) {
      state.run.gateOpening = Math.min(GATE_OPEN_SECONDS, state.run.gateOpening + dt);
      const lift = 4.8 * (state.run.gateOpening / GATE_OPEN_SECONDS);
      if (level.gateDoor) level.gateDoor.position.y = closedDoorY + lift;
      if (level.gateSeam) level.gateSeam.position.y = closedSeamY + lift;
    }

    hurtFlash = Math.max(0, hurtFlash - dt);
    model.setHurt(hurtFlash > 0);

    return { isChanneling, gateOpened: state.run.gateOpening >= GATE_OPEN_SECONDS };
  }

  function reset() {
    root.position.copy(level.keeperSpawn);
    root.rotation.y = 0;
    isChanneling = false;
    hurtFlash = 0;
    model.reset();
    model.root.position.y = 0;
    contact.position.y = 0.018;
    postureRing.position.y = 0.035;
    ringMat.color.setHex(PALETTE.pylonCyan);
    channelRingMat.opacity = CHANNEL_RING_OPACITY;
    if (level.gateDoor) level.gateDoor.position.y = closedDoorY;
    if (level.gateSeam) {
      level.gateSeam.position.y = closedSeamY;
      level.gateSeam.material.opacity = 0.35;
    }
  }

  function dispose() {
    scene.remove(root);
    scene.remove(channelRing);
    disposeMeshes(root);
    disposeMeshes(channelRing);
  }

  return {
    root,
    update,
    applyDamage,
    reset,
    dispose,
    getPosition: () => root.position,
    isChanneling: () => isChanneling,
  };
}
