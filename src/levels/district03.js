import * as THREE from 'three';
import { createScenery } from './scenery.js';
import { createMarkers } from './district02.js';

export function buildDistrict03(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const { piece, finish } = createScenery(group);
  const marks = createMarkers(group);
  const point = (x, z, y = 0) => new THREE.Vector3(x, y, z);
  const cast = { cast: true };
  const bounds = { minX: -9.8, maxX: 9.8, minZ: -14.5, maxZ: 13 };
  const playerSpawn = point(0, 10);
  const keeperSpawn = point(-6.2, 9);
  const clue = point(6.8, 8);
  const relay = point(0, 0);
  const exit = point(0, -12.8);
  const bypass = point(-7.7, -4);
  const obstacles = [];
  const deckColor = 0x536d79;

  piece('box', 0x364f61, 0, -2.6, 0, 21, 5.1, 30.8, cast);
  for (let z = -14; z <= 14; z += 2) {
    for (let x = -9; x <= 9; x += 2) {
      const color = x < -5 ? 0x8e9b91 : (x + z) % 4 === 1 ? deckColor : 0x62808d;
      piece('box', color, x, -0.05, z, 1.98, 0.15, 1.93);
    }
  }
  for (const x of [-10.55, 10.55]) {
    for (let z = -14; z <= 14; z += 3.5) {
      piece('column', 0xa6aba6, x, 0.62, z, 0.75, 1.35, 0.75, cast);
      if (z < -7 || z > 3) piece('box', 0x728383, x, 0.64, z + 1.7, 0.32, 0.37, 3.4);
    }
  }
  for (const [x, z, size] of [[-3, -2, 1.2], [3, -2, 1.4], [5.7, -5, 1.6], [-5.1, 1.9, 1.05]]) {
    piece('stone', 0x707a81, x, 0.43, z, size * 2, 1.3, size * 2, cast);
    obstacles.push({ x, z, radius: size, height: 1.15 });
  }
  for (const x of [-8.7, 8.7]) {
    piece('column', 0x40576c, x, -5.5, -4, 2.4, 10, 2.7);
    piece('column', 0x40576c, x, -5.5, 7, 2.4, 10, 2.7);
  }
  piece('box', 0x677b7e, -8.65, 0.46, 9, 0.4, 0.9, 5.2);
  piece('box', 0x87969b, 0, -0.12, -17.8, 6.2, 0.65, 4.6);
  const span = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.55, 5),
    new THREE.MeshStandardMaterial({ color: 0x749e9d, roughness: 0.84 }));
  span.position.set(0, -0.45, -21);
  span.rotation.x = -0.72;
  group.add(span);
  const anchors = [[-8, 4, 4], [2, -4.5, 4.7], [1, -11, 4.7]].map(([x, z, y], i) => {
    const position = point(x, z, y);
    marks.marker(position);
    return { id: `bridge-${i}`, type: 'pylon', position };
  });
  const routeMarkers = {
    shelter: marks.marker(bypass.clone().setY(0.08), true, true),
    together: marks.marker(relay.clone().setY(0.08), true),
  };
  const exitMarker = marks.marker(exit.clone().setY(0.08), true);
  exitMarker.visible = false;
  for (const mark of Object.values(routeMarkers)) mark.visible = false;
  marks.marker(clue.clone().setY(0.08), true, true);
  const disposeScenery = finish();

  return {
    group, bounds, anchors, obstacles, playerSpawn, keeperSpawn, occluders: [],
    gatePos: exit, relay, bypass, clue,
    coverNodes: [{ id: 'bridgeShelter', label: 'bridgeShelterName', tip: 'bridgeShelterTip', position: keeperSpawn, sheltered: true }],
    enemySpawns: [{ id: 'bridge-sentinel', kind: 'sentinel', x: 1.5, z: -1, maxHp: 85,
      speed: 2.5, radius: 3.3, windup: 1.15, recovery: 1.25, damage: 18 }],
    activateRoute(choice) { routeMarkers[choice].visible = true; },
    openExit(choice) {
      routeMarkers[choice].visible = false;
      exitMarker.visible = true;
    },
    finishCrossing(progress) {
      span.rotation.x = -0.72 * (1 - progress);
      span.position.y = -0.45 + progress * 0.25;
    },
    update: marks.update,
    dispose() {
      disposeScenery();
      marks.dispose();
      span.geometry.dispose();
      span.material.dispose();
      scene.remove(group);
    },
  };
}
