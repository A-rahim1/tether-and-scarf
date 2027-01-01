import * as THREE from 'three';
import { createScenery } from './scenery.js';

// Shared mission markers use the same silhouette and light as market anchors.
export function createMarkers(group) {
  const gem = new THREE.OctahedronGeometry(0.53);
  const disc = new THREE.RingGeometry(1.25, 1.48, 32);
  const cyan = new THREE.MeshBasicMaterial({ color: 0x63f4ef });
  const amber = new THREE.MeshBasicMaterial({ color: 0xffca75 });
  const meshes = [];

  function marker(position, ground = false, warm = false) {
    const mesh = new THREE.Mesh(ground ? disc : gem, warm ? amber : cyan);
    mesh.position.copy(position);
    if (ground) mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);
    meshes.push({ mesh, ground });
    return mesh;
  }

  return {
    marker,
    update(time) {
      for (const { mesh, ground } of meshes) {
        if (!ground) mesh.rotation.y = time * 1.35;
        mesh.scale.setScalar(1 + Math.sin(time * 4) * 0.08);
      }
    },
    dispose() {
      for (const resource of [gem, disc, cyan, amber]) resource.dispose();
    },
  };
}

export function buildDistrict02(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const { piece, finish } = createScenery(group);
  const marks = createMarkers(group);
  const point = (x, z, y = 0) => new THREE.Vector3(x, y, z);
  const cast = { cast: true };
  const obstacles = [];
  const bounds = { minX: -12, maxX: 12, minZ: -14, maxZ: 13 };
  const playerSpawn = point(0, 9);
  const keeperSpawn = point(-2.5, 9);
  const lookout = point(-8, 7);
  const clue = point(-8, 2);
  const high = point(1, -2, 5);
  const shortcut = point(3, -12, 0.07);
  const returnLine = point(-10, -10, 0.07);

  piece('box', 0x465b71, 0, -3.5, 0, 26.2, 6.9, 30, cast);
  for (let z = -13; z <= 13; z += 2) {
    for (let x = -12; x <= 12; x += 2) {
      const color = x <= -6 ? 0xb3b1a8 : (x + z) % 4 ? 0x788b9c : 0x8395a7;
      piece('box', color, x, -0.045, z, 1.98, 0.14, 1.97);
    }
  }
  for (const x of [-13, 13]) {
    piece('box', 0xb7a38c, x, 0.37, 0, 0.55, 0.75, 29);
    for (let z = -15; z <= 12; z += 4.5) {
      const height = 4.2 + Math.cos(z) * 2;
      piece('box', 0x70798b, x * 1.36, -height - 1.8, z, 5.8, height * 2, 4, cast);
      piece('box', 0x8e5650, x * 1.36, -1.85, z, 6.2, 0.55, 4.4);
    }
  }
  for (const [x, z, height] of [[-4, -5, 1.25], [7, 2, 1.1], [7, -9, 1.55]]) {
    piece('box', 0x7b5e57, x, height / 2, z, 1.95, height, 1.9, cast);
    piece('box', 0xb08c75, x, height, z, 2.15, 0.24, 2.12);
    obstacles.push({ x, z, radius: 1.24, height: height + 0.12 });
  }
  piece('column', 0xa58664, high.x, 1.65, high.z, 0.86, 3.3, 0.86, cast);
  piece('box', 0xc3a487, lookout.x - 1.45, 0.36, lookout.z, 0.4, 0.72, 3.4);
  const anchor = { id: 'roof-high', type: 'pylon', position: high };
  const poweredAnchor = { id: 'roof-shortcut', type: 'pylon', position: point(3, -12, 5) };
  const anchors = [anchor, { id: 'roof-return', type: 'pylon', position: point(-10, 5, 4) }];
  const drops = { shortcut, returnLine };
  const exits = Object.fromEntries(Object.entries(drops).map(([id, pos]) => [id, marks.marker(pos, true)]));
  for (const exit of Object.values(exits)) exit.visible = false;
  const shortcutGem = marks.marker(poweredAnchor.position);
  shortcutGem.visible = false;
  const dormant = marks.marker(high, false, true);
  const restored = marks.marker(high);
  restored.visible = false;
  marks.marker(anchors[1].position);
  marks.marker(clue.clone().setY(0.08), true, true);
  const disposeScenery = finish();

  return {
    group, bounds, anchors, obstacles, playerSpawn, keeperSpawn, occluders: [],
    gatePos: shortcut, high, drops, clue,
    coverNodes: [{ id: 'roofLookout', label: 'roofLookoutName', tip: 'roofLookoutTip', position: lookout }],
    enemySpawns: [{ id: 'roof-hunter', kind: 'hunter', x: 8, z: -2, maxHp: 52,
      speed: 4.8, radius: 2.6, windup: 0.68, recovery: 0.8, damage: 12 }],
    restoreAnchor() {
      dormant.visible = false;
      restored.visible = true;
    },
    activateRoute(choice) {
      exits[choice].visible = true;
      if (choice === 'shortcut' && !shortcutGem.visible) {
        shortcutGem.visible = true;
        anchors.push(poweredAnchor);
      }
    },
    update: marks.update,
    dispose() {
      disposeScenery();
      marks.dispose();
      scene.remove(group);
    },
  };
}
