import * as THREE from 'three';
import { PALETTE } from '../core/renderer.js';

/**
 * District 01 — Outer Market Courtyard
 * Provides courtyard bounds, grapple anchor pylons, obstacles, gate zone,
 * and animated dusk braziers/pylon crystals.
 */

export function buildDistrict01(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const bounds = { minX: -15.2, maxX: 15.2, minZ: -14.8, maxZ: 14.8 };
  const playerSpawn = new THREE.Vector3(0, 0, 9.5);
  const keeperSpawn = new THREE.Vector3(-2.1, 0, 11.2);
  const gatePos = new THREE.Vector3(0, 0, -14.2);

  // Main stone slab
  const groundMat = new THREE.MeshStandardMaterial({
    color: PALETTE.stoneGround,
    roughness: 0.92,
    metalness: 0.05,
    flatShading: true,
  });
  const ground = new THREE.Mesh(new THREE.BoxGeometry(36, 1.2, 36), groundMat);
  ground.position.y = -0.6;
  ground.receiveShadow = true;
  group.add(ground);

  // Flagstone road leading to the north exit gate
  const tileMat = new THREE.MeshStandardMaterial({
    color: PALETTE.stoneTileAlt,
    roughness: 0.95,
    flatShading: true,
  });
  const centerSlab = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 7.2, 0.14, 12),
    tileMat
  );
  centerSlab.position.y = 0.02;
  centerSlab.receiveShadow = true;
  group.add(centerSlab);

  const causeway = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.1, 28), tileMat);
  causeway.position.set(0, 0.02, -0.5);
  causeway.receiveShadow = true;
  group.add(causeway);

  // Subtle wall materials
  const wallMat = new THREE.MeshStandardMaterial({
    color: PALETTE.wallSlate,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const darkWallMat = new THREE.MeshStandardMaterial({
    color: PALETTE.wallDark,
    roughness: 0.94,
    flatShading: true,
  });

  // Perimeter crumbling walls
  const wallSegments = [
    { x: -10.4, z: -17, w: 15.2, h: 6.8, d: 2.4 }, // North-West wall
    { x: 10.4, z: -17, w: 15.2, h: 6.8, d: 2.4 }, // North-East wall
    { x: 0, z: -17.3, w: 6.2, h: 7.8, d: 2.0 }, // Gate lintel backing
    { x: -17, z: 0, w: 2.4, h: 5.6, d: 34 }, // West wall
    { x: 17, z: 0, w: 2.4, h: 5.6, d: 34 }, // East wall
    { x: -10.5, z: 17, w: 13, h: 2.2, d: 2.0 }, // South-West parapet
    { x: 10.5, z: 17, w: 13, h: 2.2, d: 2.0 }, // South-East parapet
  ];

  for (const s of wallSegments) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(s.w, s.h, s.d),
      s.h > 4 ? wallMat : darkWallMat
    );
    mesh.position.set(s.x, s.h / 2, s.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Heavy North Exit Gate (unlocked by Keeper in Part 3)
  const gateDoorMat = new THREE.MeshStandardMaterial({
    color: 0x202733,
    roughness: 0.6,
    metalness: 0.55,
    flatShading: true,
  });
  const gateDoor = new THREE.Mesh(new THREE.BoxGeometry(5.2, 5.2, 0.7), gateDoorMat);
  gateDoor.position.set(0, 2.6, -16.1);
  gateDoor.castShadow = true;
  gateDoor.receiveShadow = true;
  group.add(gateDoor);

  const gateSeamMat = new THREE.MeshBasicMaterial({
    color: PALETTE.pylonCyan,
    transparent: true,
    opacity: 0.55,
  });
  const gateSeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.9, 0.78), gateSeamMat);
  gateSeam.position.set(0, 2.55, -16.05);
  group.add(gateSeam);

  // Gate unlock circle (where Keeper channels Key Shard in Part 3)
  const gateRingMat = new THREE.MeshBasicMaterial({
    color: PALETTE.pylonCyan,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.45,
  });
  const gateRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.75, 24), gateRingMat);
  gateRing.rotation.x = -Math.PI / 2;
  gateRing.position.set(gatePos.x, 0.1, gatePos.z);
  group.add(gateRing);

  // Towering distant concentric wall silhouette for subtle AoT scale
  const outerRing = new THREE.Mesh(
    new THREE.CylinderGeometry(38, 40, 18, 20, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x1c2636,
      roughness: 1,
      side: THREE.BackSide,
      flatShading: true,
    })
  );
  outerRing.position.y = 8;
  group.add(outerRing);

  // Grapple anchor pylons — 6 tactical points across the courtyard
  const anchorCoords = [
    [-10.2, -9.5],
    [10.2, -9.5],
    [-11.0, 0.5],
    [11.0, 0.5],
    [-9.2, 9.2],
    [9.2, 9.2],
  ];

  const pylonBaseMat = new THREE.MeshStandardMaterial({
    color: PALETTE.wallSlate,
    roughness: 0.78,
    flatShading: true,
  });
  const pylonTipMat = new THREE.MeshStandardMaterial({
    color: PALETTE.pylonCyan,
    emissive: PALETTE.pylonCyan,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    flatShading: true,
  });

  const anchors = [];
  const obstacles = [];

  for (let i = 0; i < anchorCoords.length; i++) {
    const [px, pz] = anchorCoords[i];
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.54, 4.1, 6),
      pylonBaseMat
    );
    post.position.set(px, 2.05, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);

    const tip = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      pylonTipMat
    );
    tip.position.set(px, 4.55, pz);
    group.add(tip);

    anchors.push({
      id: `pylon_${i}`,
      type: 'pylon',
      position: new THREE.Vector3(px, 4.35, pz),
      basePos: new THREE.Vector3(px, 0, pz),
      tipMesh: tip,
    });

    obstacles.push({ x: px, z: pz, radius: 0.72 });
  }

  // Low-poly rubble piles for cover & depth
  const rubbleCoords = [
    { x: -5.2, z: -2.2, r: 1.15, h: 1.2 },
    { x: 5.4, z: 3.4, r: 1.25, h: 1.0 },
    { x: 4.8, z: -6.4, r: 0.95, h: 0.9 },
  ];
  for (const rb of rubbleCoords) {
    const chunk = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rb.r, 0),
      darkWallMat
    );
    chunk.position.set(rb.x, rb.h * 0.45, rb.z);
    chunk.scale.set(1.1, 0.75, 0.95);
    chunk.rotation.set(rb.x * 0.5, rb.z * 0.4, 0.2);
    chunk.castShadow = true;
    chunk.receiveShadow = true;
    group.add(chunk);
    obstacles.push({ x: rb.x, z: rb.z, radius: rb.r * 0.92 });
  }

  // Warm flickering orange braziers
  const brazierCoords = [
    [-4.2, -13.2],
    [4.2, -13.2],
    [-6.6, 5.2],
    [6.6, 5.2],
  ];
  const brazierLights = [];
  const ironMat = new THREE.MeshStandardMaterial({
    color: PALETTE.brazierIron,
    roughness: 0.65,
    metalness: 0.45,
    flatShading: true,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: PALETTE.flameAmber });

  for (const [bx, bz] of brazierCoords) {
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.38, 1.25, 6),
      ironMat
    );
    bowl.position.set(bx, 0.62, bz);
    bowl.castShadow = true;
    group.add(bowl);

    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      flameMat
    );
    flame.position.set(bx, 1.5, bz);
    group.add(flame);

    const light = new THREE.PointLight(PALETTE.flameAmber, 16, 17, 1.6);
    light.position.set(bx, 2.2, bz);
    group.add(light);
    brazierLights.push({ light, flame });
    obstacles.push({ x: bx, z: bz, radius: 0.75 });
  }

  function update(time) {
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      a.tipMesh.rotation.y = time * 1.4 + i * 0.9;
      a.tipMesh.position.y = 4.55 + Math.sin(time * 2.3 + i) * 0.14;
    }

    for (let i = 0; i < brazierLights.length; i++) {
      const b = brazierLights[i];
      const flicker =
        Math.sin(time * 11 + i * 2.4) * 0.12 +
        Math.sin(time * 23 + i) * 0.06;
      b.light.intensity = 16 + flicker * 24;
      b.flame.scale.setScalar(1 + flicker);
      b.flame.rotation.y = time * 3.1 + i;
    }

    gateRingMat.opacity = 0.32 + Math.sin(time * 2.8) * 0.14;
  }

  function dispose() {
    scene.remove(group);
  }

  return {
    group,
    bounds,
    anchors,
    obstacles,
    playerSpawn,
    keeperSpawn,
    gatePos,
    gateDoor,
    gateSeam,
    update,
    dispose,
  };
}
