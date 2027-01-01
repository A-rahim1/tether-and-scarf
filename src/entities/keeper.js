import * as THREE from 'three';
import { GATE_OPEN_SECONDS, POSTURES } from '../core/state.js';
import { PALETTE } from '../core/renderer.js';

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

  const tunicMat = new THREE.MeshStandardMaterial({
    color: 0xd9d2c5,
    roughness: 0.9,
    flatShading: true,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    color: 0x3f5b78,
    roughness: 0.85,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xebd0be,
    roughness: 0.8,
    flatShading: true,
  });
  const shardMat = new THREE.MeshStandardMaterial({
    color: PALETTE.pylonCyan,
    emissive: PALETTE.pylonCyan,
    emissiveIntensity: 1.8,
    roughness: 0.15,
    flatShading: true,
  });

  // Compact boy silhouette (shorter than Vanguard)
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.36, 0.92, 6),
    tunicMat
  );
  body.position.y = 0.46;
  body.castShadow = true;
  root.add(body);

  const shawl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, 0.34, 6),
    capeMat
  );
  shawl.position.y = 0.78;
  root.add(shawl);

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.23, 0), skinMat);
  head.position.y = 1.16;
  head.castShadow = true;
  root.add(head);

  // Floating Key Shard crystal carried beside him
  const keyShard = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    shardMat
  );
  keyShard.position.set(0.42, 1.05, 0.18);
  root.add(keyShard);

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
        body.position.y = 0.46 + Math.abs(Math.sin(time * 10)) * 0.06;
      } else {
        body.position.y = 0.46;
      }
      resolveBounds(root.position);
      ringMat.color.setHex(PALETTE.pylonCyan);
    } else if (isChanneling) {
      // Face the gate & channel the Key Shard
      root.rotation.y = Math.atan2(
        level.gatePos.x - root.position.x,
        level.gatePos.z - root.position.z
      );
      body.position.y = 0.46;
      ringMat.color.setHex(0xffffff);

      state.run.gateProgress = Math.min(
        1,
        state.run.gateProgress + BASE_CHANNEL_RATE * squadBonus.channelMult * dt
      );
    } else {
      // HOLD posture
      body.position.y = 0.42;
      ringMat.color.setHex(PALETTE.flameAmber);

    }

    // Animate Key Shard orbit/float
    keyShard.rotation.y = time * (isChanneling ? 5.2 : 2.1);
    keyShard.position.y =
      (isChanneling ? 1.55 : 1.08) + Math.sin(time * 4) * 0.09;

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

    // Brief hurt flash
    if (hurtFlash > 0) {
      hurtFlash -= dt;
      tunicMat.color.setHex(0xe03a4c);
    } else {
      tunicMat.color.setHex(0xd9d2c5);
    }

    return { isChanneling, gateOpened: state.run.gateOpening >= GATE_OPEN_SECONDS };
  }

  function reset() {
    root.position.copy(level.keeperSpawn);
    root.rotation.y = 0;
    isChanneling = false;
    hurtFlash = 0;
    body.position.y = 0.46;
    tunicMat.color.setHex(0xd9d2c5);
    ringMat.color.setHex(PALETTE.pylonCyan);
    keyShard.rotation.y = 0;
    keyShard.position.y = 1.05;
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
