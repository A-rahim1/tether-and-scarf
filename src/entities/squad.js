import * as THREE from 'three';
import { createNavigation } from '../core/navigation.js';
import { POSTURES } from '../core/state.js';
import { PALETTE } from '../core/renderer.js';
import { createCharacterModel, disposeMeshes } from './characterModels.js';
import { createContactShadow } from './contactShadow.js';

/**
 * Optional tactical squad companions unlocked via Prep upgrades:
 * - Scout Soldier: follows/distracts Sentinels & chips nearby weak points.
 * - Anchor Engineer: stays near Keeper/gate to speed up gate unlock (+35%)
 *   and gently tops up Vanguard gas when nearby.
 */

export function createSquad(scene, state, level, navigation = createNavigation(level)) {
  const units = [];

  const roster = new Map();
  function makeUnit(role, accentColor) {
    const mesh = new THREE.Group();
    const model = createCharacterModel(role);
    const contact = createContactShadow(mesh, 1.45, 1.28);
    const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshBasicMaterial({ color: accentColor }));
    model.root.add(badge);
    mesh.add(model.root);
    return { role, mesh, model, contact, badge, cooldown: 0, walker: navigation.createWalker() };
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
      unit.walker.reset();
      unit.model.reset();
      units.push(unit);
    }
  }

  rebuildFromUpgrades();

  function update(playerPos, keeperPos, enemies, stateObj, time, dt, dangers = [], visible = () => true) {
    let channelMult = 1.0;
    const aggroTargets = [];

    for (const u of units) {
      const p = u.mesh.position;
      const startX = p.x;
      const startZ = p.z;

      const scout = u.role === 'scout';
      const target = scout && stateObj.run.posture === POSTURES.FOLLOW && stateObj.run.keeperStatus !== 'channeling'
        ? playerPos : keeperPos;
      const goal = {
        x: THREE.MathUtils.clamp(target.x + (scout ? 1.5 : -1.4), level.bounds.minX, level.bounds.maxX),
        z: THREE.MathUtils.clamp(target.z + 0.65, level.bounds.minZ, level.bounds.maxZ),
      };
      u.walker.step(p, goal, scout ? 6.4 : 5.5, dt, dangers, scout ? 1.2 : 0.9);
      if (p.x !== startX || p.z !== startZ) u.mesh.rotation.y = Math.atan2(p.x - startX, p.z - startZ);

      if (scout) {
        aggroTargets.push(p);

        // Light chip damage on nearby Sentinel
        u.cooldown = Math.max(0, u.cooldown - dt);
        if (u.cooldown <= 0) {
          for (const s of enemies.sentinels) {
            if (!s.alive || s.aiState === 'dying') continue;
            const sd = Math.hypot(s.root.position.x - p.x, s.root.position.z - p.z);
            if (sd < 3.6 && visible(p.clone().add(new THREE.Vector3(0, 1.2, 0)),
              s.root.position.clone().add(new THREE.Vector3(0, 1.2, 0)))) {
              enemies.applyDamage(s, 6, stateObj);
              u.cooldown = 1.6;
              break;
            }
          }
        }
      } else if (u.role === 'engineer') {
        if (Math.hypot(keeperPos.x - p.x, keeperPos.z - p.z) < 4) channelMult = 1.35;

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
