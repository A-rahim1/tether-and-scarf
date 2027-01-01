import * as THREE from 'three';
import { POSTURES } from '../core/state.js';
import { PALETTE } from '../core/renderer.js';
import { createCharacterModel, createContactShadow, disposeMeshes } from './characterModels.js';

/**
 * Optional tactical squad companions unlocked via Prep upgrades:
 * - Scout Soldier: follows/distracts Sentinels & chips nearby weak points.
 * - Anchor Engineer: stays near Keeper/gate to speed up gate unlock (+35%)
 *   and gently tops up Vanguard gas when nearby.
 */

export function createSquad(scene, state, level) {
  const units = [];

  const roster = new Map();
  function makeUnit(role, accentColor) {
    const mesh = new THREE.Group();
    const model = createCharacterModel(role);
    const contact = createContactShadow(mesh, 1.45, 1.28);
    const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshBasicMaterial({ color: accentColor }));
    model.root.add(badge);
    mesh.add(model.root);
    return { role, mesh, model, contact, badge, cooldown: 0 };
  }

  function rebuildFromUpgrades() {
    units.length = 0;
    for (const [role, owned, position, x, z, color] of [
      ['scout', state.upgrades.hasScout, level.playerSpawn, 2.2, 1, 0x62f2c5],
      ['engineer', state.upgrades.hasEngineer, level.keeperSpawn, -1.5, 0.5, PALETTE.flameAmber],
    ]) {
      if (!owned) {
        const unit = roster.get(role);
        if (unit) {
          scene.remove(unit.mesh);
          disposeMeshes(unit.mesh);
          roster.delete(role);
        }
        continue;
      }
      if (!roster.has(role)) {
        const unit = makeUnit(role, color);
        roster.set(role, unit);
        scene.add(unit.mesh);
      }
      const unit = roster.get(role);
      unit.mesh.position.set(position.x + x, 0, position.z + z);
      unit.mesh.rotation.y = 0;
      unit.model.root.position.y = 0;
      unit.contact.position.y = 0.018;
      unit.badge.position.y = 1.92;
      unit.cooldown = 0;
      unit.model.reset();
      units.push(unit);
    }
  }

  rebuildFromUpgrades();

  function update(playerPos, keeperPos, enemies, stateObj, time, dt) {
    let channelMult = 1.0;
    const aggroTargets = [];

    for (const u of units) {
      const p = u.mesh.position;
      const startX = p.x;
      const startZ = p.z;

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

      const ground = level.groundHeight?.(p.x, p.z) ?? 0;
      u.model.root.position.y = ground;
      u.contact.position.y = ground + 0.018;
      u.model.pose(time, dt, Math.hypot(p.x - startX, p.z - startZ) / Math.max(dt, 0.001));
      u.badge.position.y = 1.98 + Math.sin(time * 4) * 0.08;
    }

    return { channelMult, aggroTargets };
  }

  function dispose() {
    for (const unit of roster.values()) {
      scene.remove(unit.mesh);
      disposeMeshes(unit.mesh);
    }
    roster.clear();
    units.length = 0;
  }

  return {
    units,
    rebuildFromUpgrades,
    update,
    dispose,
  };
}
