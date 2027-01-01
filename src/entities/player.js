import * as THREE from 'three';
import { createTargeting } from '../core/targeting.js';
import { PALETTE } from '../core/renderer.js';
import { createCharacterModel, disposeMeshes } from './characterModels.js';
import { createContactShadow } from './contactShadow.js';
import {
  assistStrike, createCombat, MOMENTUM_WINDOW, STRIKE_HALF_ARC, STRIKE_HEIGHT, STRIKE_REACH,
} from './combat.js';
import { segmentEntry } from '../world/surfaces.js';
import { createDodge, moveOnSurfaces } from './movement.js';
import { createScarf } from './scarf.js';

/**
 * Vanguard (Player) — red-scarf protector with 360° movement,
 * physics-driven crimson scarf trail, ODM-style 3D tether grapple,
 * twin-blade strike, and Momentum Crit bonus right after grappling.
 */

const MOVE_SPEED = 8.4;
const ACCEL = 26;
const GRAVITY = 28;
const GRAPPLE_SPEED = 27.5;
const GRAPPLE_GAS_COST = 18;
const GAS_REGEN_PER_SEC = 11;
const RELEASE_SPEED = 14;

export function createPlayer(scene, level, model = createCharacterModel('vanguard')) {
  const root = new THREE.Group();
  root.position.copy(level.playerSpawn);
  scene.add(root);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  bodyGroup.add(model.root);
  bodyGroup.rotation.y = Math.PI;
  const contact = createContactShadow(scene, 1.72, 1.46);
  const scarf = createScarf(scene, model.collar);

  // Glowing tether line during active grapple
  const tetherGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(),
    new THREE.Vector3(),
  ]);
  const tetherMat = new THREE.LineBasicMaterial({
    color: PALETTE.pylonCyan,
    transparent: true,
    opacity: 0.95,
  });
  const tetherLine = new THREE.Line(tetherGeo, tetherMat);
  tetherLine.visible = false;
  tetherLine.frustumCulled = false;
  scene.add(tetherLine);

  // Floating lock-on ring on nearest valid grapple anchor
  const lockRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.92, 16),
    new THREE.MeshBasicMaterial({
      color: PALETTE.pylonCyan,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
    })
  );
  lockRing.visible = false;
  scene.add(lockRing);

  // Slash arc visual
  const slashGeo = new THREE.RingGeometry(0.18, STRIKE_REACH, 22, 1, -Math.PI / 2 - STRIKE_HALF_ARC, STRIKE_HALF_ARC * 2);
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const slashMesh = new THREE.Mesh(slashGeo, slashMat);
  slashMesh.rotation.x = -Math.PI / 2;
  slashMesh.position.y = STRIKE_HEIGHT;
  slashMesh.visible = false;
  root.add(slashMesh);

  // Internal kinematic state
  const velocity = new THREE.Vector3();
  let facingYaw = Math.PI; // Faces north toward the courtyard/gate initially
  bodyGroup.rotation.y = facingYaw;

  let activeAnchor = null;
  let grappleTimer = 0;
  let critTimer = 0;
  const combat = createCombat();
  const dodge = createDodge();
  const strikeOrigin = new THREE.Vector3();
  let lastReleasedId = null;
  let lockedAnchor = null;
  let previousHp = null;

  const tmpDir = new THREE.Vector3();
  const tmpTarget = new THREE.Vector3();

  const sightOrigin = new THREE.Vector3();
  const sightOriginForRay = new THREE.Vector3();
  const sightRay = new THREE.Raycaster();
  const sightHits = [];
  const occluders = level.occluders ?? [];
  level.group?.updateMatrixWorld(true);
  if (!level.occluders && !level.surfaces) {
    level.group?.traverse((object) => {
      if (object.isMesh && !object.material.transparent) occluders.push(object);
    });
  }
  function visible(origin, position, endpoint = 0.12) {
    if (level.surfaces) {
      sightOriginForRay.subVectors(position, origin);
      const length = sightOriginForRay.length();
      if (length <= endpoint) return true;
      sightOriginForRay.multiplyScalar(1 - endpoint / length).add(origin);
      return !level.surfaces.volumes.some((box) => segmentEntry(origin, sightOriginForRay, box) < 1);
    }
    sightRay.ray.direction.subVectors(position, origin);
    sightRay.far = Math.max(0, sightRay.ray.direction.length() - endpoint);
    sightRay.ray.direction.normalize();
    sightRay.ray.origin.copy(origin);
    sightHits.length = 0;
    sightRay.intersectObjects(occluders, false, sightHits);
    return sightHits.length === 0;
  }

  function anchorVisible(origin, target) {
    sightOrigin.copy(origin).y += 1;
    return (!target.isExposed || target.isExposed(sightOrigin)) &&
      visible(sightOrigin, target.position, 0.45);
  }

  const targeting = createTargeting(anchorVisible);

  function releaseGrapple(lift = 0) {
    lastReleasedId = activeAnchor?.id ?? lastReleasedId;
    activeAnchor = null;
    tetherLine.visible = false;
    critTimer = MOMENTUM_WINDOW;
    const scale = Math.min(1, RELEASE_SPEED / Math.max(0.01, Math.hypot(velocity.x, velocity.z)));
    velocity.x *= scale;
    velocity.z *= scale;
    velocity.y = Math.max(lift, Math.min(8.5, velocity.y));
  }

  function clearMotion(from, x, y, z) {
    const { bounds, obstacles } = level;
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return false;
    const dx = x - from.x;
    const dz = z - from.z;
    const length2 = dx * dx + dz * dz;
    return !obstacles.some((obstacle) => {
      const t = length2 ? THREE.MathUtils.clamp(((obstacle.x - from.x) * dx +
        (obstacle.z - from.z) * dz) / length2, 0, 1) : 0;
      const radius = obstacle.radius + 0.52;
      const distance = Math.hypot(x - obstacle.x, z - obstacle.z);
      const before = Math.hypot(from.x - obstacle.x, from.z - obstacle.z);
      // Let an actor pushed inside a footprint escape outward.
      if (before < radius && distance > before) return false;
      return from.y + (y - from.y) * t < (obstacle.height ?? Infinity) &&
        Math.hypot(from.x + dx * t - obstacle.x, from.z + dz * t - obstacle.z) < radius;
    });
  }

  function startGrapple(anchor, state) {
    if (!anchor || state.run.gas < GRAPPLE_GAS_COST) return false;
    activeAnchor = anchor;
    grappleTimer = 0.55;
    critTimer = 0;
    state.run.gas -= GRAPPLE_GAS_COST;
    return true;
  }

  const groundAt = (x, z, y = root.position.y) => level.surfaces
    ? level.surfaces.support(x, z, y)?.maxY ?? level.district.fallY
    : level.groundHeight?.(x, z) ?? 0;

  function update(inp, state, time, dt, extraAnchors = [], targets = []) {
    let swing = combat.advance(dt);
    dodge.advance(dt);
    if (inp.dodgePressed && level.surfaces && !activeAnchor &&
        root.position.y <= groundAt(root.position.x, root.position.z) + 0.02 &&
        dodge.start(inp.dodgeAim ?? inp, facingYaw)) {
      combat.reset();
      swing = null;
    }
    critTimer = Math.max(0, critTimer - dt);
    let grappleStarted = false;
    let swingStarted = false;
    if (activeAnchor?.type === 'weakpoint') {
      const live = extraAnchors.find(({ id }) => id === activeAnchor.id);
      if (live) activeAnchor = live;
      else releaseGrapple();
    }
    if (activeAnchor && !anchorVisible(root.position, activeAnchor)) releaseGrapple();

    const aim = inp.moveX || inp.moveZ ? inp : (inp.grappleAim ?? inp);
    lockedAnchor = activeAnchor ?? targeting.select(
      root.position, aim.moveX, aim.moveZ, facingYaw, [...level.anchors, ...extraAnchors],
      time, inp.grapplePressed, critTimer > 0 ? lastReleasedId : null,
    );
    if (inp.grapplePressed && !dodge.active) {
      if (activeAnchor) releaseGrapple(3.5);
      else grappleStarted = startGrapple(lockedAnchor, state);
    }

    if (inp.strikePressed && !dodge.active && combat.canStrike(0)) {
      if (activeAnchor) releaseGrapple(2.5);
      const momentum = critTimer > 0;
      critTimer = 0;
      strikeOrigin.copy(root.position).y += STRIKE_HEIGHT;
      const strikeAim = inp.strikeAim ?? inp;
      const yaw = strikeAim.moveX || strikeAim.moveZ ? Math.atan2(strikeAim.moveX, strikeAim.moveZ) : facingYaw;
      swing = combat.start(assistStrike(strikeOrigin, yaw, targets, visible), momentum);
      swingStarted = true;
      facingYaw = swing.yaw;
      velocity.x += Math.sin(facingYaw) * (momentum ? 4 : 2.8);
      velocity.z += Math.cos(facingYaw) * (momentum ? 4 : 2.8);
    }

    if (activeAnchor) {
      grappleTimer -= dt;
      tmpTarget.copy(activeAnchor.position);
      tmpDir.subVectors(tmpTarget, root.position);
      const dist = tmpDir.length();

      if (dist < 2.0 || grappleTimer <= 0) {
        releaseGrapple(activeAnchor.type === 'weakpoint' ? 2.5 : 4.5);
      } else {
        tmpDir.normalize();
        velocity.lerp(tmpTarget.copy(tmpDir).multiplyScalar(GRAPPLE_SPEED), 1 - Math.exp(-16 * dt));
        facingYaw = Math.atan2(velocity.x, velocity.z);
      }
    }
    const oldGround = groundAt(root.position.x, root.position.z);
    if (!activeAnchor) {
      tetherLine.visible = false;
      const desiredVX = inp.moveX * MOVE_SPEED;
      const desiredVZ = inp.moveZ * MOVE_SPEED;
      const inAir = root.position.y > oldGround + 0.02 || velocity.y > 0;
      const blend = 1 - Math.exp(-(inAir ? 3.6 : ACCEL) * dt);

      if (dodge.active) {
        dodge.apply(velocity);
        facingYaw = Math.atan2(velocity.x, velocity.z);
      } else {
        velocity.x += (desiredVX - velocity.x) * blend;
        velocity.z += (desiredVZ - velocity.z) * blend;
      }

      if (inAir) {
        velocity.y -= GRAVITY * dt;
      }

      if (!dodge.active && !swing && Math.hypot(inp.moveX, inp.moveZ) > 0.1) {
        const targetYaw = Math.atan2(inp.moveX, inp.moveZ);
        let diff = targetYaw - facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        facingYaw += diff * (1 - Math.exp(-15 * dt));
      }

      // Regenerate gas while grounded
      if (!inAir && state.run.gas < state.run.maxGas) {
        state.run.gas = Math.min(state.run.maxGas, state.run.gas + GAS_REGEN_PER_SEC * dt);
      }

    }

    // Lead uses the unit pull direction, with one world unit of maximum offset.
    const leadBlend = 1 - Math.exp(-8 * dt);
    state.camera.tiltX += ((activeAnchor ? tmpDir.x : 0) - state.camera.tiltX) * leadBlend;
    state.camera.tiltZ += ((activeAnchor ? tmpDir.z : 0) - state.camera.tiltZ) * leadBlend;

    // Sweep the feet against obstacle footprints, sliding along blocked axes.
    const pos = root.position;
    let recovered = false;
    if (level.surfaces) {
      recovered = moveOnSurfaces(level.surfaces, pos, velocity, dt, level.district.fallY, level.playerSpawn);
      if (recovered) {
        reset();
        swing = null;
      } else if (activeAnchor && Math.hypot(velocity.x, velocity.y, velocity.z) < 0.1) {
        releaseGrapple();
      }
    } else {
      const x = pos.x + velocity.x * dt;
      const z = pos.z + velocity.z * dt;
      const y = pos.y + velocity.y * dt;
      if (clearMotion(pos, x, y, z)) {
        pos.x = x;
        pos.z = z;
      } else {
        if (clearMotion(pos, x, y, pos.z)) pos.x = x;
        else velocity.x = 0;
        if (clearMotion(pos, pos.x, y, z)) pos.z = z;
        else velocity.z = 0;
        if (activeAnchor && (velocity.x === 0 || velocity.z === 0)) releaseGrapple(2.5);
      }
      const floor = groundAt(pos.x, pos.z);
      pos.y = Math.max(floor, y);
      if (pos.y <= floor) velocity.y = 0;
    }
    const ground = groundAt(pos.x, pos.z);

    const lock = activeAnchor ?? (lockedAnchor?.id !== lastReleasedId || critTimer <= 0 ? lockedAnchor : null);
    lockedAnchor = lock;
    lockRing.visible = Boolean(lock);
    if (lock) {
      lockRing.position.copy(lock.position).y += 0.15;
      lockRing.lookAt(lock.position.x, lock.position.y + 8, lock.position.z + 8);
      lockRing.scale.setScalar(1 + Math.sin(time * 8) * 0.08);
    }

    const hSpeed = Math.hypot(velocity.x, velocity.z);
    bodyGroup.rotation.y = facingYaw;
    bodyGroup.rotation.x = dodge.active ? 0.19 : 0;
    state.run.dodgeCooldown = dodge.cooldown;
    state.run.dodgeInvulnerable = dodge.invulnerable;
    contact.position.set(pos.x, ground + 0.018, pos.z);
    contact.material.uniforms.strength.value = 0.52 / (1 + (pos.y - ground) * 0.8);
    const hit = state.run.playerHp < (previousHp ?? state.run.maxPlayerHp);
    previousHp = state.run.playerHp;
    model.pose(time, dt, hSpeed, {
      airborne: pos.y > ground + 0.02,
      rising: velocity.y > 0.5,
      hurt: hit,
      tethered: Boolean(activeAnchor),
      strike: swing ? Math.sin(Math.PI * swing.age / swing.recovery) : 0,
      strikeStep: swing?.step,
    });
    if (activeAnchor) {
      const vertices = tetherGeo.attributes.position;
      vertices.setXYZ(0, root.position.x, root.position.y + 1, root.position.z);
      vertices.setXYZ(1, activeAnchor.position.x, activeAnchor.position.y, activeAnchor.position.z);
      vertices.needsUpdate = true;
      tetherLine.visible = true;
    }

    slashMesh.visible = Boolean(swing && swing.age >= swing.start && swing.age <= swing.end);
    if (slashMesh.visible) {
      slashMesh.rotation.set(-Math.PI / 2, swing.yaw, 0, 'YXZ');
      slashMat.color.setHex(swing.momentum ? 0xffb76e : 0xeef6ff);
      slashMat.opacity = 0.88 - 0.55 * (swing.age - swing.start) / (swing.end - swing.start);
    }
    strikeOrigin.copy(pos).y += STRIKE_HEIGHT;
    scarf.update(time, dt, hSpeed, Boolean(activeAnchor), ground);

    // Camera follows the Vanguard smoothly
    state.camera.targetX = root.position.x;
    state.camera.targetZ = root.position.z;

    return {
      swing, strikeOrigin, swingStarted, grappleStarted, recovered,
      isCritReady: critTimer > 0 || Boolean(activeAnchor),
      isGrappling: Boolean(activeAnchor),
      anchorId: (activeAnchor ?? lockedAnchor)?.id ?? null,
    };
  }

  function reset() {
    root.position.copy(level.playerSpawn);
    velocity.set(0, 0, 0);
    facingYaw = Math.PI;
    bodyGroup.rotation.set(0, facingYaw, 0);
    bodyGroup.position.y = 0;
    activeAnchor = null;
    lockedAnchor = null;
    targeting.reset();
    grappleTimer = 0;
    critTimer = 0;
    combat.reset();
    dodge.reset();
    previousHp = null;
    lastReleasedId = null;
    tetherLine.visible = false;
    lockRing.visible = false;
    slashMesh.visible = false;
    model.reset();
    const floor = groundAt(root.position.x, root.position.z);
    contact.position.set(root.position.x, floor + 0.018, root.position.z);
    contact.material.uniforms.strength.value = 0.52;
    scarf.reset(floor);
  }

  function dispose() {
    model.dispose?.();
    scene.remove(root);
    scene.remove(tetherLine);
    scene.remove(lockRing);
    scene.remove(contact);
    for (const object of [root, tetherLine, lockRing, contact]) disposeMeshes(object);
    scarf.dispose();
  }

  reset();

  return {
    root,
    velocity,
    update,
    reset,
    canStrike: (dt = 0) => combat.canStrike(dt),
    canDodge: (dt = 0) => dodge.canStart(dt) && !activeAnchor &&
      root.position.y <= groundAt(root.position.x, root.position.z) + 0.02,
    visible,
    dispose,
    getPosition: () => root.position,
    isGrappling: () => Boolean(activeAnchor),
    getLockPosition: () => (activeAnchor ?? lockedAnchor)?.position,
  };
}
