import * as THREE from 'three';
import { createTargeting } from '../core/targeting.js';
import { PALETTE } from '../core/renderer.js';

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

  // Stylized low-poly Vanguard body
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const cloakMat = new THREE.MeshStandardMaterial({
    color: 0x2f3b4f,
    roughness: 0.85,
    flatShading: true,
  });
  const gearMat = new THREE.MeshStandardMaterial({
    color: 0x1b212c,
    roughness: 0.55,
    metalness: 0.45,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe6c8b4,
    roughness: 0.8,
    flatShading: true,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xd9e6f2,
    metalness: 0.85,
    roughness: 0.2,
    flatShading: true,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: PALETTE.crimson,
    emissive: 0x520b14,
    emissiveIntensity: 0.45,
    roughness: 0.55,
    flatShading: true,
  });

  // Legs / lower stance
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.72, 6), gearMat);
  legs.position.y = 0.36;
  legs.castShadow = true;
  bodyGroup.add(legs);

  // Torso cloak
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 0.82, 6), cloakMat);
  torso.position.y = 1.04;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Head
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), skinMat);
  head.position.y = 1.66;
  head.castShadow = true;
  bodyGroup.add(head);

  // Hair cap (dark contrast)
  const hair = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.29, 0.22, 6), gearMat);
  hair.position.set(0, 1.8, -0.02);
  bodyGroup.add(hair);

  // Scarf collar ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 6, 10), scarfMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.4;
  bodyGroup.add(collar);

  // ODM gas pack on the back
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.3), gearMat);
  pack.position.set(0, 0.96, -0.36);
  pack.castShadow = true;
  bodyGroup.add(pack);

  // Twin steel blades angled along sides
  const leftBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 1.15), bladeMat);
  leftBlade.position.set(-0.48, 0.98, 0.38);
  leftBlade.rotation.x = -0.18;
  bodyGroup.add(leftBlade);

  const rightBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 1.15), bladeMat);
  rightBlade.position.set(0.48, 0.98, 0.38);
  rightBlade.rotation.x = -0.18;
  bodyGroup.add(rightBlade);

  // Dynamic multi-segment crimson scarf trail (in world space)
  const SCARF_SEGMENTS = 9;
  const scarfNodes = [];
  const scarfMeshes = [];
  for (let i = 0; i < SCARF_SEGMENTS; i++) {
    const startPos = root.position.clone().add(new THREE.Vector3(0, 1.4, -0.25 - i * 0.22));
    scarfNodes.push(startPos);

    const t = i / (SCARF_SEGMENTS - 1);
    const width = 0.26 * (1 - t * 0.45);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(width, 0.09, 0.32), scarfMat);
    seg.position.copy(startPos);
    seg.castShadow = true;
    scene.add(seg);
    scarfMeshes.push(seg);
  }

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
  const tmpNeck = new THREE.Vector3();

  const sightOrigin = new THREE.Vector3();
  const sightRay = new THREE.Raycaster();
  const sightHits = [];
  const occluders = [];
  level.group?.updateMatrixWorld(true);
  level.group?.traverse((object) => {
    if (object.isMesh && !object.material.transparent) occluders.push(object);
  });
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

  function updateScarf(time, dt) {
    // Anchor node 0 at the back of the Vanguard's collar
    tmpNeck.set(
      root.position.x - Math.sin(facingYaw) * 0.28,
      root.position.y + 1.38,
      root.position.z - Math.cos(facingYaw) * 0.28
    );
    scarfNodes[0].copy(tmpNeck);

    const segDist = 0.24;
    const speed = velocity.length();

    for (let i = 1; i < SCARF_SEGMENTS; i++) {
      const prev = scarfNodes[i - 1];
      const curr = scarfNodes[i];

      // Ambient storm breeze + gentle flutter
      curr.x += (Math.sin(time * 7.2 + i * 0.9) * 0.8 + 0.55) * dt * (1 + i * 0.15);
      curr.y += (Math.cos(time * 5.8 + i * 0.7) * 0.55 + (activeAnchor ? 0.8 : -0.35)) * dt;
      curr.z += Math.sin(time * 4.5 + i * 0.6) * 0.5 * dt;

      // Distance constraint keeps segments flowing smoothly like a ribbon
      tmpDir.subVectors(curr, prev);
      const d = tmpDir.length();
      if (d > segDist) {
        tmpDir.multiplyScalar(segDist / d);
        curr.copy(prev).add(tmpDir);
      }

      // Never sink into the stone floor
      if (curr.y < 0.18) curr.y = 0.18;
    }

    for (let i = 0; i < SCARF_SEGMENTS; i++) {
      const mesh = scarfMeshes[i];
      mesh.position.copy(scarfNodes[i]);
      if (i > 0) {
        mesh.lookAt(scarfNodes[i - 1]);
      } else {
        mesh.rotation.set(0, facingYaw, 0);
      }
      if (activeAnchor || speed > 6) {
        mesh.scale.z = 1.18;
      } else {
        mesh.scale.z = 1.0;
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

        // Update tether cable vertices
        const posArr = tetherGeo.attributes.position.array;
        posArr[0] = root.position.x;
        posArr[1] = root.position.y + 1.0;
        posArr[2] = root.position.z;
        posArr[3] = activeAnchor.position.x;
        posArr[4] = activeAnchor.position.y;
        posArr[5] = activeAnchor.position.z;
        tetherGeo.attributes.position.needsUpdate = true;
        tetherLine.visible = true;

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

    // Subtle run bob & body lean
    bodyGroup.rotation.y = facingYaw;
    const hSpeed = Math.hypot(velocity.x, velocity.z);
    if (root.position.y <= 0.02 && hSpeed > 0.5) {
      bodyGroup.position.y = Math.abs(Math.sin(time * 13)) * 0.11;
      bodyGroup.rotation.x = Math.min(0.2, hSpeed * 0.02);
    } else {
      bodyGroup.position.y = 0;
      bodyGroup.rotation.x = activeAnchor ? 0.34 : 0;
    }

    // Fade slash arc
    if (strikeTimer > 0) {
      strikeTimer -= dt;
      slashMat.opacity = Math.max(0, strikeTimer / STRIKE_DURATION_SEC);
      slashMesh.rotation.z += dt * 18;
      if (strikeTimer <= 0) slashMesh.visible = false;
    }

    updateScarf(time, dt);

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
    scarfNodes.forEach((node, i) => {
      node.copy(root.position);
      node.y += 1.38;
      node.z += 0.28 + i * 0.24;
    });
    updateScarf(0, 0);
  }

  function dispose() {
    scene.remove(root);
    scene.remove(tetherLine);
    scene.remove(lockRing);
    for (const seg of scarfMeshes) scene.remove(seg);
  }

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
