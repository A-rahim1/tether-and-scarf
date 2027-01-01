import * as THREE from 'three';
import { PALETTE } from '../core/renderer.js';
import { createScenery } from './scenery.js';

const STONE = [0x717985, 0x7c8490, 0x85868a, 0x666f7a, 0x929297];
const DECK_MIN_X = 13;
const DECK_SOUTH = 1.6;
const DECK_NORTH = -4.4;
const STEP_DEPTH = 0.35;
const STEP_RISE = 0.16;

export function buildDistrict01(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const bounds = { minX: -15.2, maxX: 15.2, minZ: -14.8, maxZ: 14.8 };
  const playerSpawn = new THREE.Vector3(0, 0, 9.5);
  const keeperSpawn = new THREE.Vector3(-2.1, 0, 11.2);
  const gatePos = new THREE.Vector3(0, 0, -14.2);
  const approaches = [
    { id: 'stall', position: new THREE.Vector3(-13.5, 0, 4), exit: new THREE.Vector3(-12.5, 0, -8) },
    { id: 'bell', position: new THREE.Vector3(14.2, 0, 4), exit: new THREE.Vector3(13.4, 0, -8) },
  ];
  const coverNodes = [
    { id: 'stall', label: 'stallName', tip: 'stallTip', position: new THREE.Vector3(-14.4, 0, -1.8), sheltered: true },
    { id: 'bell', label: 'bellName', tip: 'bellTip', position: new THREE.Vector3(14.4, 3 * STEP_RISE, -1.4), sheltered: false },
  ];

  const enemySpawns = [
    { id: 'market-sentinel', kind: 'sentinel', x: -5.4, z: -6.8, maxHp: 110,
      speed: 2.5, radius: 3.3, windup: 1.15, recovery: 1.25, damage: 18 },
    { id: 'bell-hunter', kind: 'hunter', x: 7.6, z: -10.2, maxHp: 68,
      speed: 5.3, radius: 2.6, windup: 0.62, recovery: 0.72, damage: 14, delayed: true },
  ];

  const { piece, finish } = createScenery(group);
  const cast = { cast: true };
  const frame = PALETTE.wallDark;
  const stone = PALETTE.wallSlate;
  const trim = 0xb8a489;
  const timber = 0x483e39;

  piece('box', 0x485366, 0, -0.57, 0, 33.6, 1.02, 33.6, cast);
  piece('box', frame, 0, -3.4, 0, 32.8, 5, 32.8);
  piece('box', trim, 0, -1.17, 0, 34.2, 0.22, 34.2);
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 13; col++) {
      const x = (col - 6) * 2.55;
      const z = (row - 7) * 2.23;
      const center = Math.abs(x) < 3;
      const lane = Math.abs(x) > 11;
      const color = center ? [0xa09b91, 0xaeaa9e, 0x9b9994][row % 3] :
        lane ? [0x8a8178, 0x95877a, 0x897e76][(row + col) % 3] : STONE[(row * 7 + col * 13) % STONE.length];
      piece('box', color, x, -0.033, z, 2.52, 0.065, 2.20);
    }
  }

  for (let z = -11; z <= 12; z += 2.23) {
    for (const side of [-1, 1]) {
      piece('box', 0xbcaa92, side * 3.86, 0.003, z, 0.15, 0.012, 2.12);
      piece('box', 0x686c76, side * 4.06, 0.003, z, 0.11, 0.012, 2.12);
    }
  }
  for (const z of [-7.8, 0, 7.8]) {
    piece('box', 0xb9a489, 0, 0.008, z, 1.32, 0.017, 1.32, { yaw: Math.PI / 4 });
    piece('box', 0x6c7784, 0, 0.022, z, 0.94, 0.017, 0.94, { yaw: Math.PI / 4 });
    piece('box', 0xc6b094, 0, 0.033, z, 0.32, 0.017, 0.32, { yaw: Math.PI / 4 });
  }

  // Low guard walls follow the cliff edge, with open views between the piers.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = (i - 3) * 4.64;
      piece('box', stone, side * 16.3, 0.30, z, 0.58, 0.60, 4.66, cast);
      piece('box', trim, side * 16.3, 0.64, z, 0.78, 0.12, 4.60);
      piece('box', frame, side * 16.33, 0.58, z - 2.28, 0.9, 1.16, 0.72, cast);
      piece('box', trim, side * 16.33, 1.18, z - 2.28, 1.02, 0.12, 0.85);
    }
    piece('box', stone, side * 9.9, 0.29, 16.2, 13.6, 0.58, 0.62, cast);
    piece('box', trim, side * 9.9, 0.62, 16.2, 13.6, 0.12, 0.82);
    piece('box', stone, side * 9.75, 0.82, -16.4, 12.7, 1.64, 0.7, cast);
    piece('box', trim, side * 9.75, 1.66, -16.4, 12.7, 0.13, 0.95);
  }

  // The raised door disappears into the masonry above a clear opening.
  for (const side of [-1, 1]) {
    piece('box', frame, side * 3.12, 2.75, -16.43, 1.14, 5.5, 1.85, cast);
    piece('box', stone, side * 3.15, 2.81, -15.61, 0.87, 5.62, 0.85, cast);
    piece('box', trim, side * 3.12, 0.29, -15.6, 1.3, 0.58, 1.2);
    piece('box', trim, side * 3.12, 4.83, -15.66, 1.26, 0.19, 0.96);
    piece('box', stone, side * 4.65, 4.24, -17, 1.5, 8.48, 2.0, cast);
    piece('box', trim, side * 4.65, 8.54, -17, 1.8, 0.18, 2.25);
    piece('box', timber, side * 4.65, 6.9, -15.91, 1.55, 0.10, 0.24);
    piece('box', 0x416b75, side * 4.65, 5.82, -15.86, 1.19, 2.11, 0.08);
    piece('box', 0xc2ac79, side * 4.65, 6.05, -15.805, 0.44, 0.44, 0.045, { roll: Math.PI / 4 });
  }
  piece('box', frame, 0, 6.46, -16.78, 7.55, 2.2, 1.43, cast);
  piece('box', trim, 0, 5.38, -15.79, 7.72, 0.24, 0.46);
  piece('box', stone, 0, 7.67, -16.78, 7.95, 0.31, 1.8);
  for (let i = 0; i < 10; i++) {
    piece('box', STONE[i % 5], 0, -0.11, -17 - i * 1.42, 5.15, 0.22, 1.4);
    for (const side of [-1, 1]) {
      piece('box', stone, side * 2.62, 0.32, -17 - i * 1.42, 0.36, 0.66, 1.43);
    }
  }

  const obstacles = [];
  const occluders = [];
  const dynamic = new THREE.Group();
  group.add(dynamic);
  function add(geometry, material, x, y, z, { blocker = false, shadow = false } = {}) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    dynamic.add(mesh);
    if (blocker) occluders.push(mesh);
    return mesh;
  }

  const gateDoor = add(new THREE.BoxGeometry(5.08, 5.22, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x334754, roughness: 0.71, metalness: 0.24 }), 0, 2.61, -16.18,
    { blocker: true, shadow: true });
  const gateSeam = add(new THREE.BoxGeometry(0.11, 4.82, 0.59),
    new THREE.MeshBasicMaterial({ color: PALETTE.pylonCyan, transparent: true, opacity: 0.55 }), 0, 2.58, -16.18);
  const doorBraces = new THREE.BoxGeometry(4.9, 0.12, 0.08);
  const brass = new THREE.MeshStandardMaterial({ color: 0xa68c67, roughness: 0.72 });
  for (const y of [-1.8, 0, 1.8]) {
    const brace = new THREE.Mesh(doorBraces, brass);
    brace.position.set(0, y, 0.31);
    gateDoor.add(brace);
  }
  const ringMat = new THREE.MeshBasicMaterial({ color: PALETTE.pylonCyan, transparent: true, opacity: 0.45, depthWrite: false });
  const gateRing = add(new THREE.RingGeometry(1.4, 1.75, 32), ringMat, gatePos.x, 0.03, gatePos.z);
  gateRing.rotation.x = -Math.PI / 2;
  const clue = new THREE.Vector3(-11.5, 0, 4);
  const clueRing = add(new THREE.RingGeometry(0.85, 1.02, 24),
    new THREE.MeshBasicMaterial({ color: 0xffca75, transparent: true, opacity: 0.8 }),
    clue.x, 0.045, clue.z);
  clueRing.rotation.x = -Math.PI / 2;

  const anchorCoords = [[-10.2, -9.5], [10.2, -9.5], [-11, 0.5], [11, 0.5], [-9.2, 9.2], [9.2, 9.2]];
  const postGeometry = new THREE.CylinderGeometry(0.36, 0.54, 4.1, 6);
  const postMat = new THREE.MeshStandardMaterial({ color: frame, roughness: 0.78 });
  const tipGeometry = new THREE.OctahedronGeometry(0.46);
  const tipMat = new THREE.MeshStandardMaterial({ color: PALETTE.pylonCyan, emissive: PALETTE.pylonCyan, emissiveIntensity: 1.5 });
  const anchors = anchorCoords.map(([x, z], i) => {
    add(postGeometry, postMat, x, 2.05, z, { blocker: true, shadow: true });
    piece('column', trim, x, 0.22, z, 1.45, 0.44, 1.45);
    piece('column', trim, x, 3.86, z, 1.07, 0.24, 1.07);
    obstacles.push({ x, z, radius: 0.72, height: 4.1 });
    return {
      id: `pylon_${i}`, type: 'pylon', position: new THREE.Vector3(x, 4.35, z),
      basePos: new THREE.Vector3(x, 0, z), tipMesh: add(tipGeometry, tipMat, x, 4.55, z),
    };
  });

  const rubbleGeometry = new THREE.DodecahedronGeometry(1);
  for (const [x, z, radius, height] of [[-5.2, -2.2, 1.15, 1.2], [5.4, 3.4, 1.25, 1], [4.8, -6.4, 0.95, 0.9]]) {
    const chunk = add(rubbleGeometry, postMat, x, height * 0.45, z, { blocker: true, shadow: true });
    chunk.scale.set(radius * 1.1, radius * 0.75, radius * 0.95);
    chunk.rotation.set(x * 0.5, z * 0.4, 0.2);
    piece('stone', stone, x + radius * 0.72, 0.18, z - 0.47, 0.64, 0.44, 0.71, cast);
    obstacles.push({ x, z, radius: radius * 0.92, height: chunk.position.y + chunk.scale.y });
  }

  const bowlGeometry = new THREE.CylinderGeometry(0.7, 0.38, 1.25, 6);
  const flameGeometry = new THREE.OctahedronGeometry(0.44);
  const flameMat = new THREE.MeshBasicMaterial({ color: PALETTE.flameAmber, toneMapped: false });
  const flames = [[-4.2, -13.2], [4.2, -13.2], [-6.6, 5.2], [6.6, 5.2]].map(([x, z]) => {
    add(bowlGeometry, postMat, x, 0.62, z, { blocker: true, shadow: true });
    obstacles.push({ x, z, radius: 0.75, height: 1.25 });
    return add(flameGeometry, flameMat, x, 1.44, z);
  });

  const awnings = [];
  const fabricGeometry = new THREE.PlaneGeometry(0.48, 2.6, 1, 4);
  const fabricPoints = fabricGeometry.attributes.position;
  for (let i = 0; i < fabricPoints.count; i++) {
    const sweep = fabricPoints.getY(i) / 1.3;
    fabricPoints.setZ(i, -0.21 * sweep * sweep - 0.25 * sweep);
  }
  fabricGeometry.computeVertexNormals();
  const fabricColors = [0xa75e49, 0xe0ac79, 0x9a533f];
  const stallPost = new THREE.BoxGeometry(0.18, 2.75, 0.18);
  const wood = new THREE.MeshStandardMaterial({ color: timber, roughness: 0.92 });
  for (const stallZ of [-5.2, -0.8]) {
    const fabrics = fabricColors.map(color => new THREE.MeshStandardMaterial({
      color, side: THREE.DoubleSide, roughness: 1, transparent: true, depthWrite: false,
    }));
    const strips = [];
    awnings.push({ stallZ, strips, fabrics });
    for (const z of [stallZ - 1.84, stallZ + 1.84]) {
      add(stallPost, wood, -15.1, 1.375, z, { blocker: true, shadow: true });
      obstacles.push({ x: -15.1, z, radius: 0.16, height: 2.75 });
    }
    piece('box', timber, -15.12, 2.76, stallZ, 0.15, 0.15, 3.85, cast);
    piece('box', timber, -15.94, 0.56, stallZ - 0.2, 0.72, 0.15, 2.7, cast);
    for (let i = 0; i < 7; i++) {
      const roof = add(fabricGeometry, fabrics[i % fabrics.length], -14.94, 2.76, stallZ - 1.44 + i * 0.48, { shadow: true });
      roof.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      strips.push(roof);
    }
  }
  for (const [x, y, z, scale] of [[-15.58, 0.28, -1.9, 0.58], [-15.51, 0.23, -1.31, 0.46], [-15.47, 0.2, -6.1, 0.4]]) {
    piece('box', 0x997456, x, y, z, scale, scale, scale, { cast: true, yaw: z });
    piece('box', timber, x, y, z, scale * 1.02, 0.07, scale * 1.02, { yaw: z });
  }
  piece('box', 0xd6b996, -15.83, 0.68, -0.44, 0.37, 0.12, 0.68, { yaw: 0.2 });
  piece('stone', 0xa9673c, -15.64, 0.17, -0.12, 0.45, 0.5, 0.45, { roll: 0.72 });
  piece('box', 0xa45243, -15.32, 0.024, 0.79, 1.22, 0.035, 1.42, { yaw: -0.27 });

  // Shallow steps at both ends and along the inner edge keep the terrace walkable.
  for (let i = 0; i < 3; i++) {
    const rise = (i + 1) * STEP_RISE;
    const start = DECK_MIN_X - (3 - i) * STEP_DEPTH;
    const north = DECK_NORTH - (3 - i) * STEP_DEPTH;
    const south = DECK_SOUTH + (3 - i) * STEP_DEPTH;
    piece('box', STONE[4 - i], (16.27 + start) / 2, rise / 2, (north + south) / 2,
      16.27 - start, rise, south - north, cast);
  }
  const bellZ = -1.45;
  for (const z of [bellZ - 0.95, bellZ + 0.95]) {
    piece('box', timber, 15.82, 1.62, z, 0.18, 2.28, 0.18, cast);
    piece('box', trim, 15.82, 0.61, z, 0.36, 0.24, 0.36);
  }
  piece('box', timber, 15.82, 2.77, bellZ, 0.27, 0.23, 2.26, cast);
  piece('column', 0xbd8c44, 15.82, 2.27, bellZ, 0.81, 0.66, 0.81, cast);
  piece('column', 0x6e5239, 15.82, 1.98, bellZ, 0.88, 0.12, 0.88);
  piece('stone', 0x9c6d3d, 15.82, 1.86, bellZ, 0.18, 0.22, 0.18);

  const disposeScenery = finish();

  function groundHeight(x, z) {
    const distance = Math.max(DECK_MIN_X - x, DECK_NORTH - z, z - DECK_SOUTH, 0);
    return Math.max(0, 3 - Math.floor(distance / STEP_DEPTH)) * STEP_RISE;
  }

  function update(time, playerPosition) {
    anchors.forEach(({ tipMesh }, i) => {
      tipMesh.rotation.y = time * 1.4 + i * 0.9;
      tipMesh.position.y = 4.55 + Math.sin(time * 2.3 + i) * 0.14;
    });
    flames.forEach((flame, i) => {
      const flicker = Math.sin(time * 11 + i * 2.4) * 0.12 + Math.sin(time * 23 + i) * 0.06;
      flame.scale.setScalar(1 + flicker);
      flame.rotation.y = time * 3.1 + i;
    });
    for (const { stallZ, strips, fabrics } of awnings) {
      const near = playerPosition && playerPosition.x < -12.8 && Math.abs(playerPosition.z - stallZ) < 3.2;
      for (const material of fabrics) material.opacity = near ? 0.27 : 1;
      strips.forEach((awning, i) => {
        awning.rotation.y = 0.075 + Math.sin(time * 1.8 + stallZ + i * 0.42) * 0.042;
        awning.castShadow = !near;
      });
    }
    ringMat.opacity = 0.32 + Math.sin(time * 2.8) * 0.14;
  }

  function dispose() {
    disposeScenery();
    scene.remove(group);
    const geometries = new Set();
    const materials = new Set();
    dynamic.traverse((object) => {
      if (!object.isMesh) return;
      geometries.add(object.geometry);
      materials.add(object.material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  return {
    group, bounds, anchors, obstacles, playerSpawn, keeperSpawn, gatePos, gateDoor, gateSeam,
    occluders, approaches, coverNodes, enemySpawns, groundHeight, update, dispose,
    clue,
  };
}
