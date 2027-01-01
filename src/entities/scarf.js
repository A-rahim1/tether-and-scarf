import * as THREE from 'three';

const SEGMENTS = 12;
const SPACING = 0.185;

export function createScarf(scene, collar) {
  const nodes = Array.from({ length: SEGMENTS + 1 }, () => new THREE.Vector3());
  const geometry = new THREE.BufferGeometry();
  const vertices = new THREE.BufferAttribute(new Float32Array(nodes.length * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = [];
  const indices = [];
  const tint = new THREE.Color();
  for (let i = 0; i <= SEGMENTS; i++) {
    tint.setHex(0xfc243b).multiplyScalar(1 - i / SEGMENTS * 0.24);
    colors.push(tint.r, tint.g, tint.b, tint.r * 0.71, tint.g * 0.55, tint.b * 0.61);
    if (i > 0) {
      const n = i * 2;
      indices.push(n - 2, n - 1, n, n - 1, n + 1, n);
    }
  }
  geometry.setAttribute('position', vertices);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false });
  const ribbon = new THREE.Mesh(geometry, material);
  ribbon.name = 'vanguard_scarf';
  ribbon.frustumCulled = false;
  scene.add(ribbon);

  const neck = new THREE.Vector3();
  const back = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const span = new THREE.Vector3();
  const widthAxis = new THREE.Vector3();
  const side = new THREE.Vector3();
  const facing = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  function syncAnchor() {
    collar.updateWorldMatrix(true, false);
    collar.matrixWorld.decompose(neck, facing, scale);
    back.set(0, 0, -1).applyQuaternion(facing);
    side.set(1, 0, 0).applyQuaternion(facing);
  }

  function writeRibbon(time) {
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      span.subVectors(nodes[Math.min(SEGMENTS, i + 1)], nodes[Math.max(0, i - 1)]).normalize();
      widthAxis.copy(side).addScaledVector(span, -side.dot(span)).normalize();
      if (widthAxis.lengthSq() < 0.1) widthAxis.set(0, 1, 0);
      widthAxis.applyAxisAngle(span, Math.sin(time * 6 - i * 0.49) * t * 0.59);
      const half = (1 - t * 0.63) * 0.143;
      offset.copy(nodes[i]).addScaledVector(widthAxis, half);
      vertices.setXYZ(i * 2, offset.x, offset.y, offset.z);
      offset.copy(nodes[i]).addScaledVector(widthAxis, -half);
      vertices.setXYZ(i * 2 + 1, offset.x, offset.y, offset.z);
    }
    vertices.needsUpdate = true;
  }

  function reset(floor = 0) {
    syncAnchor();
    nodes.forEach((node, i) => {
      node.copy(neck).addScaledVector(back, SPACING * i * 0.62);
      node.y -= SPACING * i * 0.70;
      if (i > 0) node.y = Math.max(floor + 0.12, node.y);
    });
    writeRibbon(0);
  }

  function update(time, dt, speed, tethered, floor) {
    syncAnchor();
    nodes[0].copy(neck);
    for (let i = 1; i <= SEGMENTS; i++) {
      const node = nodes[i];
      const previous = nodes[i - 1];
      const gust = Math.sin(time * 6 - i * 0.59) * 0.7;
      node.addScaledVector(back, dt * (0.73 + Math.min(speed, 12) * 0.16));
      node.x += (0.64 + gust) * dt;
      node.y = Math.max(floor + 0.12, node.y + (tethered ? 0.4 : -1.32) * dt + gust * dt * 0.49);
      offset.subVectors(node, previous);
      if (offset.lengthSq() < 0.00001) offset.copy(back);
      node.copy(previous).add(offset.setLength(SPACING));
    }
    writeRibbon(time);
  }

  reset();
  return {
    reset, update,
    dispose() {
      scene.remove(ribbon);
      geometry.dispose();
      material.dispose();
    },
  };
}
