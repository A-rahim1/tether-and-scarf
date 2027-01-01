import * as THREE from 'three';
import { addCameraShake } from '../core/state.js';
import { PALETTE } from '../core/renderer.js';
import { createContactShadow } from './characterModels.js';

/**
 * Towering armored Stone Sentinels (subtle AoT energy).
 * - Glowing rear weak point acts as a grapple target AND takes 2x damage.
 * - Attacks telegraph with an expanding red floor ring before slamming.
 */

const SENTINEL_SPAWNS = [
  { x: -5.4, z: -6.8, maxHp: 110, speed: 2.35 },
  { x: 5.8, z: -4.2, maxHp: 110, speed: 2.15 },
];

export function createEnemies(scene, level) {
  const sentinels = [];

  const armorMatBase = new THREE.MeshStandardMaterial({
    color: 0x455061,
    roughness: 0.85,
    metalness: 0.12,
    flatShading: true,
  });
  const coreMatBase = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    roughness: 0.9,
    flatShading: true,
  });
  const weakMatBase = new THREE.MeshStandardMaterial({
    color: 0xff5a36,
    emissive: 0xff3b1f,
    emissiveIntensity: 1.9,
    roughness: 0.2,
    flatShading: true,
  });

  function spawnOne(cfg, index) {
    const root = new THREE.Group();
    root.position.set(cfg.x, 0, cfg.z);
    scene.add(root);
    const visual = new THREE.Group();
    const contact = createContactShadow(root, 3.5, 2.72);
    root.add(visual);

    const armorMat = armorMatBase.clone();
    const weakMat = weakMatBase.clone();

    const gait = new THREE.Group();
    gait.position.y = 1.9;
    visual.add(gait);
    const legs = [];
    const arms = [];
    function part(parent, geometry, material, x, y, z) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    }
    const legGeo = new THREE.BoxGeometry(0.65, 1.58, 0.79);
    const footGeo = new THREE.BoxGeometry(0.76, 0.34, 1.11);
    const armGeo = new THREE.DodecahedronGeometry(0.67);
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.x = side * 0.48;
      gait.add(leg);
      part(leg, legGeo, coreMatBase, 0, -0.88, 0);
      part(leg, footGeo, armorMat, 0, -1.72, 0.18);
      legs.push(leg);

      const arm = new THREE.Group();
      arm.position.set(side * 1.18, 3.53, 0);
      visual.add(arm);
      const pauldron = part(arm, armGeo, armorMat, 0, -0.02, 0);
      pauldron.scale.set(1.16, 0.75, 1);
      const fist = part(arm, armGeo, armorMat, side * 0.18, -0.96, 0.16);
      fist.scale.set(0.8, 1.08, 0.91);
      arms.push(arm);
    }
    const torso = part(visual, new THREE.CylinderGeometry(1.19, 0.82, 2.05, 5), armorMat, 0, 2.68, 0);
    torso.scale.z = 0.67;
    part(visual, new THREE.BoxGeometry(1.47, 0.13, 0.92), coreMatBase, 0, 2.96, 0.25);
    part(visual, new THREE.BoxGeometry(0.95, 0.9, 0.9), coreMatBase, 0, 4.18, 0.12);

    // Subtle glowing amber eyes (front indicator)
    const eyeMat = new THREE.MeshBasicMaterial({ color: PALETTE.flameAmber });
    const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.1), eyeMat);
    leftEye.position.set(-0.22, 4.22, 0.56);
    visual.add(leftEye);
    const rightEye = leftEye.clone();
    rightEye.position.x = 0.22;
    visual.add(rightEye);

    // Glowing rear weak point (nape/back crystal)
    const weakPoint = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.56, 0),
      weakMat
    );
    weakPoint.position.set(0, 3.65, -0.92);
    visual.add(weakPoint);

    // Red floor telegraph ring for slam attacks
    const telegraphMat = new THREE.MeshBasicMaterial({
      color: PALETTE.crimson,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      toneMapped: false,
      depthWrite: false,
    });
    const telegraphRing = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 3.1, 24),
      telegraphMat
    );
    telegraphRing.rotation.x = -Math.PI / 2;
    telegraphRing.position.y = 0.038;
    telegraphRing.visible = false;
    root.add(telegraphRing);

    // Diegetic overhead HP bar
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.2),
      new THREE.MeshBasicMaterial({ color: 0x0f1724, side: THREE.DoubleSide })
    );
    hpBg.position.y = 5.15;
    visual.add(hpBg);

    const hpFillMat = new THREE.MeshBasicMaterial({
      color: PALETTE.crimson,
      side: THREE.DoubleSide,
    });
    const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 0.12), hpFillMat);
    hpFill.position.set(0, 5.15, 0.02);
    visual.add(hpFill);

    return {
      id: `sentinel_${index}`,
      root,
      armorMat,
      visual,
      contact,
      gait,
      legs,
      arms,
      weakMat,
      weakPoint,
      telegraphRing,
      telegraphMat,
      hpBg,
      hpFill,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      speed: cfg.speed,
      alive: true,
      aiState: 'chase', // 'chase' | 'windup' | 'recover' | 'dying'
      timer: 0,
      hitFlash: 0,
      knockVel: new THREE.Vector3(),
      yaw: 0,
      anchor: {
        id: `sentinel_${index}_weak`,
        type: 'weakpoint',
        position: new THREE.Vector3(),
        isExposed(origin) {
          const dx = origin.x - root.position.x;
          const dz = origin.z - root.position.z;
          return origin.y >= 4.3 || dx * Math.sin(root.rotation.y) + dz * Math.cos(root.rotation.y) < 0;
        },
      },
    };
  }

  function spawnAll() {
    for (let i = 0; i < SENTINEL_SPAWNS.length; i++) {
      sentinels.push(spawnOne(SENTINEL_SPAWNS[i], i));
    }
  }
  spawnAll();

  function getWeakPointAnchors() {
    const anchors = [];
    for (const s of sentinels) {
      if (!s.alive || s.aiState === 'dying') continue;
      s.weakPoint.getWorldPosition(s.anchor.position);
      anchors.push(s.anchor);
    }
    return anchors;
  }

  function applyDamage(s, amount, state, flash = 0.08) {
    if (!s.alive || s.aiState === 'dying' || amount <= 0) return false;
    s.hp = Math.max(0, s.hp - amount);
    s.hitFlash = flash;
    const ratio = Math.max(0.001, s.hp / s.maxHp);
    s.hpFill.scale.x = ratio;
    s.hpFill.position.x = -(1 - ratio) * 0.98;
    if (s.hp > 0) return false;

    s.aiState = 'dying';
    s.timer = 0.7;
    s.telegraphMat.opacity = 0;
    s.telegraphRing.visible = false;
    s.hpBg.visible = false;
    s.hpFill.visible = false;
    state.run.sentinelsDefeated += 1;
    return true;
  }

  function applyPlayerStrike(strikeHit, playerPos, state) {
    if (!strikeHit || !strikeHit.active) return { hit: false, isWeak: false, killed: false };

    let anyHit = false;
    let hitWeak = false;
    let killed = false;

    for (const s of sentinels) {
      if (!s.alive || s.aiState === 'dying') continue;

      const dist = Math.hypot(
        strikeHit.position.x - s.root.position.x,
        strikeHit.position.z - s.root.position.z
      );
      if (dist > strikeHit.radius + 1.15) continue;

      // Check if attack came from behind the Sentinel (weak point hit!)
      const toPlayerX = playerPos.x - s.root.position.x;
      const toPlayerZ = playerPos.z - s.root.position.z;
      const fwdX = Math.sin(s.yaw);
      const fwdZ = Math.cos(s.yaw);
      const len = Math.max(0.001, Math.hypot(toPlayerX, toPlayerZ));
      const dot = (toPlayerX * fwdX + toPlayerZ * fwdZ) / len;

      const isBehind = dot < -0.15 || playerPos.y > 1.3;
      const mult = isBehind ? 2.1 : 0.5;
      const finalDamage = Math.round(strikeHit.damage * mult);

      anyHit = true;
      if (isBehind) hitWeak = true;

      // Push Sentinel away slightly on Momentum Crit or rear hit
      const push = isBehind ? 5.2 : 2.1;
      s.knockVel.set((-toPlayerX / len) * push, 0, (-toPlayerZ / len) * push);

      // Interrupt windup on heavy weak-point Momentum Crit
      if (strikeHit.isCrit && isBehind && s.aiState === 'windup') {
        s.aiState = 'recover';
        s.timer = 1.0;
        s.telegraphMat.opacity = 0;
      }

      if (applyDamage(s, finalDamage, state, 0.22)) killed = true;
      if (isBehind || strikeHit.isCrit) state.hitStop = Math.max(state.hitStop, 0.05);
      addCameraShake(state, isBehind || strikeHit.isCrit ? 0.6 : 0.28);
    }

    return { hit: anyHit, isWeak: hitWeak, killed };
  }

  function update(playerPos, keeper, squadTargets, state, time, dt) {
    for (const s of sentinels) {
      if (!s.alive) continue;

      // Keep HP bar facing camera roughly
      s.hpBg.rotation.set(0, 0, 0);
      s.hpFill.rotation.set(0, 0, 0);
      s.weakPoint.rotation.y = time * 3.5;

      if (s.aiState === 'dying') {
        s.timer -= dt;
        s.root.rotation.x += dt * 1.9;
        s.root.position.y -= dt * 1.6;
        if (s.timer <= 0) {
          s.alive = false;
          s.root.visible = false;
        }
        continue;
      }

      // Flash feedback
      if (s.hitFlash > 0) {
        s.hitFlash -= dt;
        s.armorMat.color.setHex(0xffffff);
        s.weakMat.emissiveIntensity = 4.0;
      } else {
        s.armorMat.color.setHex(0x455061);
        s.weakMat.emissiveIntensity = s.aiState === 'recover' ? 3.2 : 1.9;
      }

      // Decay knockback
      s.root.position.addScaledVector(s.knockVel, dt);
      s.knockVel.multiplyScalar(Math.exp(-8 * dt));

      // Pick nearest priority target (Keeper while channeling draws threat)
      let targetPos = playerPos;
      let targetKind = 'player';
      let bestDist = Math.hypot(
        playerPos.x - s.root.position.x,
        playerPos.z - s.root.position.z
      );

      const keeperDist = Math.hypot(
        keeper.getPosition().x - s.root.position.x,
        keeper.getPosition().z - s.root.position.z
      );
      if (keeper.isChanneling() && keeperDist < bestDist + 2.5) {
        targetPos = keeper.getPosition();
        targetKind = 'keeper';
        bestDist = keeperDist;
      }

      for (const ally of squadTargets) {
        const d = Math.hypot(ally.x - s.root.position.x, ally.z - s.root.position.z);
        if (d < bestDist - 0.8) {
          targetPos = ally;
          targetKind = 'squad';
          bestDist = d;
        }
      }

      const startX = s.root.position.x;
      const startZ = s.root.position.z;
      if (s.aiState === 'chase') {
        s.telegraphMat.opacity = 0;
        const dx = targetPos.x - s.root.position.x;
        const dz = targetPos.z - s.root.position.z;
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - s.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        s.yaw += diff * (1 - Math.exp(-3.4 * dt));
        s.root.rotation.y = s.yaw;

        if (bestDist > 2.9) {
          s.root.position.x += Math.sin(s.yaw) * s.speed * dt;
          s.root.position.z += Math.cos(s.yaw) * s.speed * dt;
        } else {
          s.aiState = 'windup';
          s.timer = 1.05;
        }
      } else if (s.aiState === 'windup') {
        s.timer -= dt;
        const pct = 1 - Math.max(0, s.timer / 1.05);
        s.telegraphMat.opacity = 0.28 + pct * 0.55;
        s.telegraphRing.scale.setScalar(0.45 + pct * 0.72);

        if (s.timer <= 0) {
          // Slam impact!
          s.telegraphMat.opacity = 0;

          const slamRadius = 3.3;
          const pDist = Math.hypot(
            playerPos.x - s.root.position.x,
            playerPos.z - s.root.position.z
          );
          if (pDist < slamRadius && playerPos.y < 1.2 && !state.run.outcome) {
            state.run.playerHp = Math.max(0, state.run.playerHp - 18);
            addCameraShake(state, 0.48);
          }

          const kDist = Math.hypot(
            keeper.getPosition().x - s.root.position.x,
            keeper.getPosition().z - s.root.position.z
          );
          if (kDist < slamRadius && state.run.keeperHp > 0) {
            addCameraShake(state, 0.48);
            keeper.applyDamage(20, state);
          }

          s.aiState = 'recover';
          s.timer = 1.25;
        }
      } else if (s.aiState === 'recover') {
        s.timer -= dt;
        if (s.timer <= 0) {
          s.aiState = 'chase';
        }
      }

      // Clamp to courtyard bounds
      s.root.position.x = Math.max(
        level.bounds.minX + 0.8,
        Math.min(level.bounds.maxX - 0.8, s.root.position.x)
      );
      s.root.position.z = Math.max(
        level.bounds.minZ + 0.8,
        Math.min(level.bounds.maxZ - 0.8, s.root.position.z)
      );
      const { x, z } = s.root.position;
      const ground = level.groundHeight?.(x, z) ?? 0;
      s.visual.position.y = ground;
      s.contact.position.y = ground + 0.018;
      const gait = Math.hypot(startX - x, startZ - z) > 0.0001 ? Math.sin(time * 6.4) : 0;
      s.gait.position.y = 1.9 + Math.abs(gait) * 0.09;
      s.legs[0].rotation.x = gait * 0.26;
      s.legs[1].rotation.x = -gait * 0.26;
      const windup = s.aiState === 'windup' ? (1 - s.timer / 1.05) : 0;
      s.arms[0].rotation.x = -windup * 1.57 - gait * 0.32;
      s.arms[1].rotation.x = -windup * 1.57 + gait * 0.32;
      s.telegraphRing.visible = s.telegraphMat.opacity > 0;
      if (s.telegraphRing.visible && level.groundHeight) {
        // Project warning vertices onto the shallow steps without changing their footprint.
        const ring = s.telegraphRing;
        const points = ring.geometry.attributes.position;
        const scale = ring.scale.x;
        const sin = Math.sin(s.yaw);
        const cos = Math.cos(s.yaw);
        for (let i = 0; i < points.count; i++) {
          const localX = points.getX(i) * scale;
          const localZ = -points.getY(i) * scale;
          points.setZ(i, level.groundHeight(x + localX * cos + localZ * sin, z - localX * sin + localZ * cos) / scale);
        }
        points.needsUpdate = true;
      }
    }
  }

  function aliveCount() {
    let n = 0;
    for (const s of sentinels) if (s.alive && s.aiState !== 'dying') n++;
    return n;
  }

  function reset() {
    for (const [index, s] of sentinels.entries()) {
      const spawn = SENTINEL_SPAWNS[index];
      s.root.position.set(spawn.x, 0, spawn.z);
      s.root.rotation.set(0, 0, 0);
      s.root.visible = true;
      s.yaw = 0;
      s.hp = s.maxHp;
      s.alive = true;
      s.aiState = 'chase';
      s.timer = 0;
      s.hitFlash = 0;
      s.knockVel.set(0, 0, 0);
      s.armorMat.color.setHex(0x455061);
      s.weakMat.emissiveIntensity = 1.9;
      s.weakPoint.rotation.y = 0;
      s.telegraphMat.opacity = 0;
      s.telegraphRing.scale.setScalar(1);
      s.telegraphRing.visible = false;
      s.visual.position.y = 0;
      s.contact.position.y = 0.018;
      s.gait.position.y = 1.9;
      for (const limb of [...s.legs, ...s.arms]) limb.rotation.x = 0;
      s.hpBg.visible = true;
      s.hpFill.visible = true;
      s.hpFill.scale.x = 1;
      s.hpFill.position.x = 0;
    }
  }

  function dispose() {
    const geometries = new Set();
    const materials = new Set([armorMatBase, coreMatBase, weakMatBase]);
    for (const s of sentinels) {
      scene.remove(s.root);
      s.root.traverse((object) => {
        if (!object.isMesh) return;
        geometries.add(object.geometry);
        materials.add(object.material);
      });
    }
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    sentinels.length = 0;
  }

  return {
    sentinels,
    getWeakPointAnchors,
    applyPlayerStrike,
    applyDamage,
    update,
    aliveCount,
    reset,
    dispose,
  };
}
