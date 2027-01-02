import * as THREE from 'three';
import { PIER_LOCK, QUAY_ENTRY } from '../../content/v2/chapters.js';
import { createChunk } from '../chunk.js';
import { createSurfaces } from '../surfaces.js';

const stone = 0x778486;
const pale = 0xa69c84;
const iron = 0x394b4d;
const rust = 0x9d6240;
const timber = 0x6d5041;
const brass = 0xe1ae65;

function box(id, minX, maxX, minY, maxY, minZ, maxZ, color, walk = false) {
  return { id: `q1.${id}`, minX, maxX, minY, maxY, minZ, maxZ, color, walk };
}

const volumes = [
  box('arrival', -9, 10, -2, 0, 8, 18, stone, true),
  box('lower', -4, 4, -2, 0, -17, 8, stone, true),
  box('west-recess', -11, -4, -2, 0, -3, 4, pale, true),
  box('lock-deck', -10, 9, -2, 0, -24, -17, stone, true),
  box('curb', 5, 9, 0, 0.23, 7, 9, pale, true),
  ...Array.from({ length: 11 }, (_, index) =>
    box(`stair-${index}`, 5, 9, 0, (index + 2) * 0.25,
      6 - index * 0.85, 7 - index * 0.85, index % 2 ? stone : pale, true)),
  box('high-walk', 5, 9, 2.56, 3.25, -8, -2.5, iron, true),
  box('span', -7, 9, 2.56, 3.25, -12, -8, pale, true),
  box('roof', -10, -5, 2.56, 3.25, -16, -7, rust, true),
  ...Array.from({ length: 12 }, (_, index) =>
    box(`lock-stair-${index}`, -9.5, -5.5, -2, (12 - index) * 0.25,
      -16.15 - index * 0.55, -15.59 - index * 0.55, index % 2 ? stone : pale, true)),
  box('east-pier', 5, 6.3, -2, 2.56, -11.4, -10.4, iron),
  box('west-pier', -6.8, -5.6, -2, 2.56, -11.4, -10.4, iron),
  box('crane-post', -3.65, -3, 0, 6.4, -5.6, -5, iron),
  box('beam', -3.65, 3.8, 5.8, 6.4, -5.6, -5, timber),
  box('wall', -3.2, -0.4, 0, 3.8, -19.3, -18.6, iron),
  box('lock-wall', -4, 4, 0, 5, -24.7, -24, iron),
];

// Narrow stair slabs overlap slightly so the support query never sees a seam gap.
const surfaces = createSurfaces(volumes);
const playerSpawn = new THREE.Vector3(2, 0, 14);
const keeperSpawn = new THREE.Vector3(0, 0, 15);
const gatePos = new THREE.Vector3(2, 0, -22);
const keeperRoute = [
  ['arrival', 0, 15], ['lower-entry', 1.5, 7], ['under-span', 1.5, -10],
  ['lock-approach', 2, -18], ['lock', 2, -22],
].map(([id, x, z]) => ({ id: `q1.keeper-${id}`, x, y: 0, z }));
const checkpoints = Object.freeze({
  [QUAY_ENTRY.checkpointId]: { playerSpawn, keeperSpawn, keeperRoute },
  [PIER_LOCK.checkpointId]: {
    playerSpawn: new THREE.Vector3(2, 0, -20),
    keeperSpawn: gatePos,
    keeperRoute: [keeperRoute.at(-1)],
  },
});
const sockets = [
  { id: 'q1.beam', type: 'pylon', mode: 'swing', position: new THREE.Vector3(2, 5.65, -5.3) },
  { id: 'q1.roof', mode: 'pull-up', position: new THREE.Vector3(-7.5, 3.48, -9), landingSurface: 'q1.roof' },
];

export const pierSteps = {
  id: 'q1', surfaces, playerSpawn, keeperSpawn, keeperRoute, checkpoints, gatePos, sockets, fallY: -1.75,
  // A framing rehearsal for the beam and payload area. The fixture never applies an impact.
  yankPreview: { focus: new THREE.Vector3(2.5, 2.3, -3), pullback: 3.7, startZ: -0.5, endZ: -5.4 },
  build(scene, checkpointId = QUAY_ENTRY.checkpointId) {
    const spawn = checkpoints[checkpointId];
    const chunk = createChunk(scene, 'q1');
    const { piece } = chunk;
    const cast = { cast: true };
    for (const { minX, maxX, minY, maxY, minZ, maxZ, color, walk } of volumes) {
      piece('box', color, (minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2,
        maxX - minX, maxY - minY, maxZ - minZ, cast);
      if (walk && maxY === 0) {
        for (let z = minZ + 1.15; z < maxZ - 0.8; z += 2.3) {
          piece('box', 0x89918a, (minX + maxX) / 2, 0.007, z, maxX - minX - 0.15, 0.014, 2.17);
        }
      }
    }
    for (let x = -9.65; x < -5; x += 0.48) {
      piece('box', x < -8 ? timber : rust, x, 3.265, -11.5, 0.44, 0.03, 8.8);
    }
    for (let x = -6; x < 9; x += 1.6) {
      piece('box', iron, x, 3.43, -11.91, 0.11, 0.36, 0.11);
    }
    piece('box', iron, 1.4, 3.63, -11.91, 15.1, 0.09, 0.1);
    for (let z = 9; z < 18; z += 1.45) {
      piece('box', pale, 7, 0.025, z, 0.23, 0.035, 0.78);
    }
    for (let z = -17; z < 8; z += 2.6) {
      piece('box', 0x697674, -3.8, 0.02, z, 0.22, 0.04, 2.4);
      piece('box', 0x697674, 3.8, 0.02, z, 0.22, 0.04, 2.4);
    }

    // Waterline, the old mooring tree, and scattered dock hardware.
    piece('box', 0x2c5361, 0, -1.55, -22, 180, 0.15, 145);
    for (let i = 0; i < 52; i++) {
      const x = Math.sin(i * 3.71) * 43;
      const z = Math.cos(i * 9.1) * 34 - 9;
      piece('box', i % 2 ? 0x476976 : 0x3b606e, x, -1.465, z, 1.7 + i % 5, 0.008, 0.05);
    }
    piece('column', timber, -9.1, 2, 1.25, 0.9, 4, 0.9, { ...cast, roll: -0.14 });
    piece('column', timber, -8, 3.4, 1.15, 0.49, 2.6, 0.53, { ...cast, roll: -0.94 });
    for (let i = 0; i < 8; i++) {
      piece('stone', [0x466755, 0x636f4b, 0x7a8250][i % 3],
        -8.8 + Math.sin(i * 2.6) * 1.8, 4.2 + (i % 3) * 0.43, 1.25 + Math.cos(i * 2.2) * 1.3,
        2.7, 1.5, 2.4, cast);
    }
    for (const [x, z] of [[-8.2, -0.9], [-7.1, -1.7], [-8.5, 2.7], [4.8, -20]]) {
      piece('column', iron, x, 0.36, z, 0.8, 0.72, 0.8, cast);
      piece('column', rust, x, 0.64, z, 0.9, 0.1, 0.9);
    }
    piece('box', timber, -9, 0.2, -2.25, 2.8, 0.4, 0.7, { ...cast, yaw: 0.3 });
    piece('box', brass, -8.8, 0.44, -2.22, 0.55, 0.14, 0.46, { yaw: -0.4 });

    // Floodworks silhouette beyond the playable lock.
    for (const x of [-13, -7, 7, 13]) {
      piece('box', 0x59666a, x, 5.2, -57, 4.4, 14, 7.2);
      piece('box', iron, x, 12.4, -57, 5.1, 0.75, 8);
    }
    piece('box', 0x515e63, 0, 8.1, -58, 29, 4.3, 5);
    piece('box', 0x354850, 0, 2, -58, 12, 9, 3);
    for (let x = -5; x <= 5; x += 1.25) piece('box', 0x556163, x, 3, -56.4, 0.25, 9.6, 0.25);
    piece('box', brass, 0, 9.3, -55.45, 1.25, 0.14, 0.08);
    piece('box', rust, gatePos.x, 1.2, -23.93, 0.76, 1.6, 0.17);

    function signal(color, size, position) {
      const beacon = chunk.add(new THREE.Mesh(new THREE.OctahedronGeometry(size),
        new THREE.MeshBasicMaterial({ color })));
      beacon.position.copy(position);
      return beacon;
    }
    const markers = sockets.map(({ position }) => signal(0xebba70, 0.19, position));
    const keeperMarker = signal(0x83e4dc, 0.21, spawn.keeperSpawn);
    const lock = signal(0xffd791, 0.24, new THREE.Vector3(gatePos.x, 1.4, -23.77));
    chunk.finish();
    // Bounds and sweep come from the same authored volumes as the scenery.
    const update = (time, keeperPosition, ready) => {
      keeperMarker.position.copy(keeperPosition).y += 0.87 + Math.sin(time * 3) * 0.09;
      keeperMarker.rotation.y = time;
      lock.material.color.setHex(ready ? 0x83e4dc : 0xffd791);
      for (const marker of markers) marker.rotation.y = time * 0.8;
    };

    return {
      ...chunk, district: pierSteps, surfaces, ...spawn, gatePos,
      anchors: [sockets[0]], coverNodes: [],
      meta: { id: 1, objective: 'pierSteps' },
      update,
    };
  },
};
