import * as THREE from 'three';
import { createNavigation } from '../core/navigation.js';
import { GATE_OPEN_SECONDS, POSTURES, togglePosture } from '../core/state.js';
import { PALETTE } from '../core/renderer.js';
import { createCharacterModel, disposeMeshes } from './characterModels.js';
import { createContactShadow } from './contactShadow.js';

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

export function createKeeper(scene, level, navigation = createNavigation(level)) {
  const walker = navigation.createWalker();
  const placements = level.coverNodes ?? [];
  const usesGate = (level.meta?.id ?? 1) === 1;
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
  channelRing.visible = usesGate;

  const destinationRing = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 1.02, 24),
    new THREE.MeshBasicMaterial({ color: PALETTE.flameAmber, side: THREE.DoubleSide, toneMapped: false })
  );
  destinationRing.rotation.x = -Math.PI / 2;
  destinationRing.visible = false;
  scene.add(destinationRing);

  let hurtFlash = 0;
  let stun = 0;
  let markCooldown = 0;
  let markPose = 0;
  let isChanneling = false;
  let relayChannel = false;
  const closedDoorY = level.gateDoor?.position.y ?? 2.6;
  const closedSeamY = level.gateSeam?.position.y ?? 2.55;

  const cover = (id) => placements.find((placement) => placement.id === id);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const lastSafe = root.position.clone();

  function preview(run) {
    return cover(run.holdId) ?? cover(run.placementId) ??
      placements.reduce((nearest, item) => !nearest || distance(root.position, item.position) <
        distance(root.position, nearest.position) ? item : nearest, null);
  }

  function selectAlternative(state) {
    if (state.run.posture === POSTURES.HOLD || isChanneling || placements.length < 2) return;
    const current = placements.indexOf(preview(state.run));
    state.run.placementId = placements[(current + 1) % placements.length].id;
  }

  function order(playerPos, state) {
    const { run } = state;
    if (isChanneling || relayChannel || run.gateOpening > 0) return 'committed';
    const selected = preview(run);
    if (run.posture === POSTURES.HOLD && selected?.sheltered && run.keeperStatus === 'sheltered' &&
        distance(playerPos, root.position) > 5) return 'return-to-stall';
    togglePosture(state);
    run.holdId = run.posture === POSTURES.HOLD ? selected?.id ?? null : null;
    run.placementId = null;
    lastSafe.copy(root.position);
    walker.reset();
    return run.posture === POSTURES.HOLD ? 'hold' : 'follow';
  }

  function applyDamage(amount, state) {
    if (state.run.outcome || state.run.keeperHp <= 0) return;
    state.run.keeperHp = Math.max(0, state.run.keeperHp - amount);
    hurtFlash = 0.35;
    stun = 1.05;
    relayChannel = false;
    if (isChanneling) {
      isChanneling = false;
      state.run.gateProgress = Math.max(0, state.run.gateProgress - 0.1);
    }
  }

  function update(playerPos, state, time, dt, squadBonus = { channelMult: 1 }, dangers = [], markEnemy) {
    const { run } = state;
    const startX = root.position.x;
    const startZ = root.position.z;
    const selected = preview(run);
    const holding = run.posture === POSTURES.HOLD;
    stun = Math.max(0, stun - dt);
    markCooldown = Math.max(0, markCooldown - dt);
    markPose = Math.max(0, markPose - dt);
    let markPosition;

    isChanneling = usesGate && !holding && stun <= 0 && distance(root.position, level.gatePos) <= GATE_CHANNEL_RADIUS &&
      run.gateProgress < 1 && run.keeperHp > 0;
    if (usesGate && run.gateProgress >= 1) {
      run.keeperStatus = 'opening';
    } else if (stun > 0) {
      run.keeperStatus = 'recovering';
    } else if (relayChannel) {
      run.keeperStatus = 'stabilizing';
      root.rotation.y = Math.atan2(level.relay.x - startX, level.relay.z - startZ);
    } else if (isChanneling) {
      root.rotation.y = Math.atan2(level.gatePos.x - startX, level.gatePos.z - startZ);
      run.keeperStatus = 'channeling';
      run.gateProgress = Math.min(1, run.gateProgress + BASE_CHANNEL_RATE * squadBonus.channelMult * dt);
    } else {
      const destination = holding ? cover(run.holdId)?.position ?? lastSafe : playerPos;
      const status = walker.step(root.position, destination, KEEPER_SPEED, dt, dangers, holding ? 0 : FOLLOW_DISTANCE);
      const dx = root.position.x - startX;
      const dz = root.position.z - startZ;
      if (Math.hypot(dx, dz) > 0.001) root.rotation.y = Math.atan2(dx, dz);
      run.keeperStatus = status === 'blocked' ? 'blocked' :
        !holding ? 'following' : status === 'moving' ? 'to-cover' :
          selected?.sheltered ? 'sheltered' : 'lookout';
      if (holding && status === 'arrived' && selected?.id === 'bell' && markCooldown <= 0) {
        markPosition = markEnemy?.(root.position);
        markCooldown = markPosition ? 7 : 0.5;
        if (markPosition) {
          markPose = 0.8;
          root.rotation.y = Math.atan2(markPosition.x - startX, markPosition.z - startZ);
        }
      }
    }
    run.placementPreview = selected;
    destinationRing.visible = Boolean(selected && !isChanneling && run.gateProgress < 1);
    if (destinationRing.visible) destinationRing.position.copy(selected.position).y += 0.045;
    ringMat.color.setHex(isChanneling ? 0xffffff : holding ? PALETTE.flameAmber : PALETTE.pylonCyan);

    const ground = level.groundHeight?.(root.position.x, root.position.z) ?? 0;
    model.root.position.y = ground;
    contact.position.y = ground + 0.018;
    postureRing.position.y = ground + 0.035;
    model.pose(time, dt, Math.hypot(root.position.x - startX, root.position.z - startZ) / Math.max(dt, 0.001), {
      channeling: isChanneling || relayChannel,
      marking: markPose > 0,
    });

    // Gate visual reaction when progress climbs
    if (level.gateSeam) {
      level.gateSeam.material.opacity = 0.35 + state.run.gateProgress * 0.65;
    }
    channelRingMat.opacity = isChanneling
      ? 0.55 + Math.sin(time * 9) * 0.15
      : CHANNEL_RING_OPACITY;
    if (usesGate && state.run.gateProgress >= 1) {
      state.run.gateOpening = Math.min(GATE_OPEN_SECONDS, state.run.gateOpening + dt);
      const lift = 4.8 * (state.run.gateOpening / GATE_OPEN_SECONDS);
      if (level.gateDoor) level.gateDoor.position.y = closedDoorY + lift;
      if (level.gateSeam) level.gateSeam.position.y = closedSeamY + lift;
    }

    hurtFlash = Math.max(0, hurtFlash - dt);
    model.setHurt(hurtFlash > 0);

    return { isChanneling, markPosition };
  }

  function reset() {
    root.position.copy(level.keeperSpawn);
    root.rotation.y = 0;
    isChanneling = relayChannel = false;
    hurtFlash = stun = markCooldown = markPose = 0;
    walker.reset();
    lastSafe.copy(root.position);
    destinationRing.visible = false;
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
    scene.remove(destinationRing);
    disposeMeshes(root);
    disposeMeshes(channelRing);
    disposeMeshes(destinationRing);
  }

  return {
    root,
    update,
    applyDamage,
    order,
    selectAlternative,
    reset,
    dispose,
    getPosition: () => root.position,
    setRelayChannel: (active) => { relayChannel = active; },
    isChanneling: () => isChanneling || relayChannel,
  };
}
