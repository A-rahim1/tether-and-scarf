import * as THREE from 'three';
import { POSTURES } from '../core/state.js';
import { PALETTE } from '../core/renderer.js';

/**
 * Optional tactical squad companions unlocked via Prep upgrades:
 * - Scout Soldier: follows/distracts Sentinels & chips nearby weak points.
 * - Anchor Engineer: stays near Keeper/gate to speed up gate unlock (+35%)
 *   and gently tops up Vanguard gas when nearby.
 */

export function createSquad(scene, state, level) {
  const units = [];

  function makeUnitMesh(color, accentColor) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.4, 1.15, 6),
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.86,
        flatShading: true,
      })
    );
    body.position.y = 0.58;
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({ color: 0xe3c6b2, roughness: 0.8, flatShading: true })
    );
    head.position.y = 1.38;
    g.add(head);

    const badge = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: accentColor })
    );
    badge.position.y = 1.92;
    g.add(badge);

    scene.add(g);
    return g;
  }

  function rebuildFromUpgrades() {
    dispose();

    if (state.upgrades.hasScout) {
      const mesh = makeUnitMesh(0x3a615f, 0x62f2c5);
      mesh.position.set(level.playerSpawn.x + 2.2, 0, level.playerSpawn.z + 1.0);
      units.push({ role: 'scout', mesh, cooldown: 0 });
    }

    if (state.upgrades.hasEngineer) {
      const mesh = makeUnitMesh(0x5c4f3a, PALETTE.flameAmber);
      mesh.position.set(level.keeperSpawn.x - 1.5, 0, level.keeperSpawn.z + 0.5);
      units.push({ role: 'engineer', mesh, cooldown: 0 });
    }
  }

  rebuildFromUpgrades();

  function update(playerPos, keeperPos, enemies, stateObj, time, dt) {
    let channelMult = 1.0;
    const aggroTargets = [];

    for (const u of units) {
      const p = u.mesh.position;

      if (u.role === 'scout') {
        const anchorTarget =
          stateObj.run.posture === POSTURES.HOLD ? keeperPos : playerPos;
        const dx = anchorTarget.x + 2.1 - p.x;
        const dz = anchorTarget.z + 0.8 - p.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.8) {
          const step = Math.min(6.4 * dt, d);
          p.x += (dx / d) * step;
          p.z += (dz / d) * step;
          u.mesh.rotation.y = Math.atan2(dx, dz);
        }
        aggroTargets.push(p);

        // Light chip damage on nearby Sentinel
        u.cooldown = Math.max(0, u.cooldown - dt);
        if (u.cooldown <= 0) {
          for (const s of enemies.sentinels) {
            if (!s.alive || s.aiState === 'dying') continue;
            const sd = Math.hypot(s.root.position.x - p.x, s.root.position.z - p.z);
            if (sd < 3.6) {
              enemies.applyDamage(s, 6, stateObj);
              u.cooldown = 1.6;
              break;
            }
          }
        }
      } else if (u.role === 'engineer') {
        const dx = keeperPos.x - 1.4 - p.x;
        const dz = keeperPos.z + 0.6 - p.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.4) {
          const step = Math.min(5.5 * dt, d);
          p.x += (dx / d) * step;
          p.z += (dz / d) * step;
          u.mesh.rotation.y = Math.atan2(dx, dz);
        }

        // Speeds up Keeper gate unlock channel
        channelMult = 1.35;

        // Tops up Vanguard gas when nearby
        const pd = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
        if (pd < 5.5) {
          stateObj.run.gas = Math.min(stateObj.run.maxGas, stateObj.run.gas + 6 * dt);
        }
      }

      // Subtle bob
      u.mesh.children[2].position.y = 1.9 + Math.sin(time * 4 + units.indexOf(u)) * 0.08;
    }

    return { channelMult, aggroTargets };
  }

  function dispose() {
    for (const u of units) {
      scene.remove(u.mesh);
      for (const part of u.mesh.children) {
        part.geometry.dispose();
        part.material.dispose();
      }
    }
    units.length = 0;
  }

  return {
    units,
    rebuildFromUpgrades,
    update,
    dispose,
  };
}
