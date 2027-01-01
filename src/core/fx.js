import * as THREE from 'three';

/**
 * Lightweight 3D burst particles for blade sparks, weak-point crits,
 * and Sentinel stone crumble debris. Tuned for mobile performance.
 */

export function createFxSystem(scene) {
  const bursts = [];
  const cubeGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

  function spawnBurst(origin, {
    color = 0xffffff,
    count = 10,
    speed = 7,
    scale = 1,
    life = 0.45,
    gravity = 16,
  } = {}) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 1,
    });

    const batch = { remaining: count };
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(cubeGeo, mat);
      mesh.position.copy(origin);
      mesh.scale.setScalar(scale * (0.65 + Math.random() * 0.7));
      scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      bursts.push({
        mesh,
        mat,
        batch,
        vx: Math.cos(angle) * spd,
        vy: speed * (0.35 + Math.random() * 0.7),
        vz: Math.sin(angle) * spd,
        life,
        maxLife: life,
        gravity,
      });
    }
  }

  function update(dt) {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= dt;
      if (b.life <= 0) {
        removeBurst(b);
        bursts.splice(i, 1);
        continue;
      }

      b.vy -= b.gravity * dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      if (b.mesh.position.y < 0.08) {
        b.mesh.position.y = 0.08;
        b.vy *= -0.35;
      }

      b.mesh.rotation.x += dt * 7;
      b.mesh.rotation.y += dt * 5;
      b.mat.opacity = Math.max(0, b.life / b.maxLife);
    }
  }

  function removeBurst(burst) {
    scene.remove(burst.mesh);
    if (--burst.batch.remaining === 0) burst.mat.dispose();
  }

  function reset() {
    for (const burst of bursts) removeBurst(burst);
    bursts.length = 0;
  }

  function dispose() {
    reset();
    cubeGeo.dispose();
  }

  return { spawnBurst, update, reset, dispose };
}
