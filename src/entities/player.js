import * as THREE from 'three';
import { createTargeting } from '../core/targeting.js';
import { PALETTE } from '../core/renderer.js';
import { createCharacterModel, createContactShadow, disposeMeshes } from './characterModels.js';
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
const CRIT_WINDOW_SEC = 0.65;
const STRIKE_COOLDOWN_SEC = 0.34;
const STRIKE_DURATION_SEC = 0.16;

export function createPlayer(scene, level) {
  const root = new THREE.Group();
  root.position.copy(level.playerSpawn);
  scene.add(root);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const model = createCharacterModel('vanguard');
  bodyGroup.add(model.root);
  bodyGroup.rotation.y = Math.PI;
  const scarf = createScarf(scene, model.collar);
  const contact = createContactShadow(scene, 1.72, 1.46);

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
  const slashGeo = new THREE.RingGeometry(0.95, 2.35, 14, 1, -Math.PI * 0.42, Math.PI * 0.84);
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const slashMesh = new THREE.Mesh(slashGeo, slashMat);
  slashMesh.rotation.x = -Math.PI / 2;
  slashMesh.position.y = 1.05;
  slashMesh.visible = false;
  bodyGroup.add(slashMesh);

  // Internal kinematic state
  const velocity = new THREE.Vector3();
  let facingYaw = Math.PI; // Faces north toward the courtyard/gate initially
  bodyGroup.rotation.y = facingYaw;

  let activeAnchor = null;
  let grappleTimer = 0;
  let critTimer = 0;
  let strikeCooldown = 0;
  let strikeTimer = 0;
  let lastStrikeWasCrit = false;
  let lastStrikeHit = null;
  let lockedAnchor = null;

  const tmpDir = new THREE.Vector3();
  const tmpTarget = new THREE.Vector3();

  const sightOrigin = new THREE.Vector3();
  const sightRay = new THREE.Raycaster();
  const sightHits = [];
  const occluders = level.occluders ?? [];
  level.group?.updateMatrixWorld(true);
  if (!level.occluders) {
    level.group?.traverse((object) => {
      if (object.isMesh && !object.material.transparent) occluders.push(object);
    });
  }
  const targeting = createTargeting((origin, target) => {
    sightOrigin.copy(origin).y += 1;
    if (target.isExposed && !target.isExposed(sightOrigin)) return false;
    sightRay.ray.direction.subVectors(target.position, sightOrigin);
    sightRay.far = sightRay.ray.direction.length() - 0.45;
    sightRay.ray.direction.normalize();
    sightRay.ray.origin.copy(sightOrigin);
    sightHits.length = 0;
    sightRay.intersectObjects(occluders, false, sightHits);
    return sightHits.length === 0;
  });

  function releaseGrapple() {
    activeAnchor = null;
    tetherLine.visible = false;
    critTimer = CRIT_WINDOW_SEC;
  }

  function resolveObstacles(pos, bounds, obstacles) {
    pos.x = Math.max(bounds.minX, Math.min(bounds.maxX, pos.x));
    pos.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, pos.z));

    const playerRadius = 0.52;
    for (const ob of obstacles) {
      const dx = pos.x - ob.x;
      const dz = pos.z - ob.z;
      const minDist = ob.radius + playerRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = (minDist - dist) / dist;
        pos.x += dx * push;
        pos.z += dz * push;
      }
    }
  }

  function startGrapple(anchor, state) {
    if (!anchor) return false;
    if (state.run.gas < GRAPPLE_GAS_COST) return false;

    activeAnchor = anchor;
    grappleTimer = 0.55;
    state.run.gas -= GRAPPLE_GAS_COST;
    return true;
  }

  function triggerStrike() {
    if (strikeCooldown > 0) return null;

    const isCrit = critTimer > 0 || root.position.y > 0.65;
    lastStrikeWasCrit = isCrit;
    strikeCooldown = STRIKE_COOLDOWN_SEC;
    strikeTimer = STRIKE_DURATION_SEC;

    // Cancel grapple into an aerial strike for snappy AoT feel
    if (activeAnchor) {
      activeAnchor = null;
      tetherLine.visible = false;
      critTimer = 0;
    } else if (isCrit) {
      critTimer = 0;
    }

    // Small forward lunge
    const lunge = isCrit ? 11.5 : 6.2;
    velocity.x += Math.sin(facingYaw) * lunge;
    velocity.z += Math.cos(facingYaw) * lunge;

    // Slash visual feedback
    slashMesh.visible = true;
    slashMat.color.setHex(isCrit ? PALETTE.crimson : 0xeef6ff);
    slashMat.opacity = isCrit ? 0.95 : 0.78;
    slashMesh.scale.setScalar(isCrit ? 1.38 : 1.0);
    slashMesh.rotation.z = isCrit ? -0.25 : 0.15;

    const hitPos = root.position
      .clone()
      .add(new THREE.Vector3(Math.sin(facingYaw) * 1.45, 1.0, Math.cos(facingYaw) * 1.45));

    lastStrikeHit = {
      active: true,
      position: hitPos,
      radius: isCrit ? 2.85 : 2.1,
      damage: isCrit ? 52 : 24,
      isCrit,
    };
    return lastStrikeHit;
  }

  function update(inp, state, time, dt, extraAnchors = []) {
    strikeCooldown = Math.max(0, strikeCooldown - dt);
    critTimer = Math.max(0, critTimer - dt);
    lastStrikeHit = null;

    if (activeAnchor?.type === 'weakpoint') {
      activeAnchor = extraAnchors.find(({ id }) => id === activeAnchor.id) ?? null;
      if (!activeAnchor) releaseGrapple();
    }

    const aim = inp.moveX || inp.moveZ ? inp : (inp.grappleAim ?? inp);
    lockedAnchor = activeAnchor ?? targeting.select(
      root.position, aim.moveX, aim.moveZ, facingYaw,
      [...level.anchors, ...extraAnchors], time, inp.grapplePressed
    );
    if (lockedAnchor) {
      lockRing.visible = true;
      lockRing.position.copy(lockedAnchor.position);
      lockRing.position.y += 0.15;
      lockRing.lookAt(
        lockedAnchor.position.x,
        lockedAnchor.position.y + 8,
        lockedAnchor.position.z + 8
      );
      lockRing.scale.setScalar(1 + Math.sin(time * 8) * 0.08);
    } else {
      lockRing.visible = false;
    }

    // Trigger grapple
    if (inp.grapplePressed) {
      if (activeAnchor) {
        // Early release keeps momentum & activates Momentum Crit window
        releaseGrapple();
      } else if (lockedAnchor) {
        startGrapple(lockedAnchor, state);
      }
    }

    // Trigger strike
    if (inp.strikePressed) {
      triggerStrike();
    }

    if (activeAnchor) {
      grappleTimer -= dt;
      tmpTarget.copy(activeAnchor.position);
      tmpDir.subVectors(tmpTarget, root.position);
      const dist = tmpDir.length();

      if (dist < 2.2 || grappleTimer <= 0) {
        releaseGrapple();
        velocity.y = Math.max(velocity.y, 4.5);
      } else {
        tmpDir.normalize();
        velocity.lerp(tmpTarget.copy(tmpDir).multiplyScalar(GRAPPLE_SPEED), 1 - Math.exp(-16 * dt));
        facingYaw = Math.atan2(velocity.x, velocity.z);
      }
    } else {
      tetherLine.visible = false;
      const desiredVX = inp.moveX * MOVE_SPEED;
      const desiredVZ = inp.moveZ * MOVE_SPEED;
      const blend = 1 - Math.exp(-ACCEL * dt);

      velocity.x += (desiredVX - velocity.x) * blend;
      velocity.z += (desiredVZ - velocity.z) * blend;

      if (root.position.y > 0 || velocity.y > 0) {
        velocity.y -= GRAVITY * dt;
      }

      if (Math.hypot(inp.moveX, inp.moveZ) > 0.1) {
        const targetYaw = Math.atan2(inp.moveX, inp.moveZ);
        let diff = targetYaw - facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        facingYaw += diff * (1 - Math.exp(-15 * dt));
      }

      // Regenerate gas while grounded
      if (root.position.y <= 0.01 && state.run.gas < state.run.maxGas) {
        state.run.gas = Math.min(state.run.maxGas, state.run.gas + GAS_REGEN_PER_SEC * dt);
      }

    }

    // Lead uses the unit pull direction, with one world unit of maximum offset.
    const leadBlend = 1 - Math.exp(-8 * dt);
    state.camera.tiltX += ((activeAnchor ? tmpDir.x : 0) - state.camera.tiltX) * leadBlend;
    state.camera.tiltZ += ((activeAnchor ? tmpDir.z : 0) - state.camera.tiltZ) * leadBlend;

    // Apply motion & clamp to courtyard
    root.position.addScaledVector(velocity, dt);
    if (root.position.y < 0) {
      root.position.y = 0;
      velocity.y = 0;
    }
    resolveObstacles(root.position, level.bounds, level.obstacles);

    const ground = level.groundHeight?.(root.position.x, root.position.z) ?? 0;
    const hSpeed = Math.hypot(velocity.x, velocity.z);
    bodyGroup.position.y = ground;
    bodyGroup.rotation.y = facingYaw;
    contact.position.set(root.position.x, ground + 0.018, root.position.z);
    contact.material.uniforms.strength.value = 0.52 / (1 + root.position.y * 0.8);
    model.pose(time, dt, hSpeed, {
      airborne: root.position.y > 0.02,
      tethered: Boolean(activeAnchor),
      strike: Math.sin(Math.PI * strikeTimer / STRIKE_DURATION_SEC),
    });
    if (activeAnchor) {
      const vertices = tetherGeo.attributes.position;
      vertices.setXYZ(0, root.position.x, root.position.y + ground + 1, root.position.z);
      vertices.setXYZ(1, activeAnchor.position.x, activeAnchor.position.y, activeAnchor.position.z);
      vertices.needsUpdate = true;
      tetherLine.visible = true;
    }

    // Fade slash arc
    if (strikeTimer > 0) {
      strikeTimer = Math.max(0, strikeTimer - dt);
      slashMat.opacity = Math.max(0, strikeTimer / STRIKE_DURATION_SEC);
      slashMesh.rotation.z += dt * 18;
      if (strikeTimer <= 0) slashMesh.visible = false;
    }

    scarf.update(time, dt, hSpeed, Boolean(activeAnchor), ground);

    // Camera follows the Vanguard smoothly
    state.camera.targetX = root.position.x;
    state.camera.targetZ = root.position.z;

    return {
      strikeHit: lastStrikeHit,
      isCritReady: critTimer > 0 || root.position.y > 0.65,
      isGrappling: Boolean(activeAnchor),
      hasTarget: Boolean(lockedAnchor),
      anchorId: (activeAnchor ?? lockedAnchor)?.id ?? null,
      lastStrikeWasCrit,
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
    strikeCooldown = 0;
    strikeTimer = 0;
    lastStrikeWasCrit = false;
    lastStrikeHit = null;
    tetherLine.visible = false;
    lockRing.visible = false;
    slashMesh.visible = false;
    model.reset();
    contact.position.set(root.position.x, 0.018, root.position.z);
    contact.material.uniforms.strength.value = 0.52;
    scarf.reset();
  }

  function dispose() {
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
    canStrike: (dt = 0) => strikeCooldown <= dt,
    dispose,
    getPosition: () => root.position,
    isGrappling: () => Boolean(activeAnchor),
    getLockPosition: () => (activeAnchor ?? lockedAnchor)?.position,
  };
}
