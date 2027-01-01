import * as THREE from 'three';

export function createFxSystem(scene, capacity = 64) {
  const geometry = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  const opacity = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('burstOpacity', opacity);
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute float burstOpacity; varying float vBurstOpacity;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBurstOpacity = burstOpacity;');
    shader.fragmentShader = 'varying float vBurstOpacity;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vBurstOpacity;');
  };
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);

  const slots = Array.from({ length: capacity }, () => ({
    position: new THREE.Vector3(), velocity: new THREE.Vector3(),
    life: 0, maxLife: 0, gravity: 0, scale: 1, color: new THREE.Color(),
  }));
  const transform = new THREE.Object3D();

  function spawnBurst(origin, {
    color = 0xffffff, count = 10, speed = 7, scale = 1, life = 0.45, gravity = 16,
  } = {}) {
    for (const slot of slots) {
      if (count <= 0) break;
      if (slot.life > 0) continue;
      count--;
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      slot.velocity.set(Math.cos(angle) * spd, speed * (0.35 + Math.random() * 0.7), Math.sin(angle) * spd);
      slot.position.copy(origin);
      slot.life = slot.maxLife = life;
      slot.gravity = gravity;
      slot.scale = scale * (0.65 + Math.random() * 0.7);
      slot.color.setHex(color);
    }
  }

  function update(dt) {
    let count = 0;
    for (const slot of slots) {
      if (slot.life <= 0) continue;
      slot.life -= dt;
      if (slot.life <= 0) continue;
      slot.velocity.y -= slot.gravity * dt;
      slot.position.addScaledVector(slot.velocity, dt);
      if (slot.position.y < 0.08) {
        slot.position.y = 0.08;
        slot.velocity.y *= -0.35;
      }
      transform.position.copy(slot.position);
      transform.scale.setScalar(slot.scale);
      const age = slot.maxLife - slot.life;
      transform.rotation.set(age * 7, age * 5, 0);
      transform.updateMatrix();
      mesh.setMatrixAt(count, transform.matrix);
      mesh.setColorAt(count, slot.color);
      opacity.setX(count, slot.life / slot.maxLife);
      count++;
    }
    mesh.count = count;
    if (count > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      opacity.needsUpdate = true;
    }
  }

  function reset() {
    for (const slot of slots) slot.life = 0;
    mesh.count = 0;
  }

  function dispose() {
    scene.remove(mesh);
    mesh.dispose();
    geometry.dispose();
    material.dispose();
  }

  function strikeImpact({ position, kind, killed }) {
    const color = kind === 'weak' ? 0xffa362 : kind === 'armored' ? 0xd9e6f2 : 0xa5eaff;
    spawnBurst(position, {
      color, count: killed ? 16 : kind === 'weak' ? 11 : 6,
      speed: killed ? 9 : 6, scale: killed ? 1.2 : 0.75, life: killed ? 0.6 : 0.32,
    });
  }

  return { spawnBurst, strikeImpact, update, reset, dispose };
}
