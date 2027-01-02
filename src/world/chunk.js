import { Group } from 'three';
import { createScenery } from '../levels/scenery.js';

export function createChunk(scene, id) {
  const group = new Group();
  group.name = id;
  scene.add(group);
  const scenery = createScenery(group);
  const owned = [];
  return {
    group,
    piece: scenery.piece,
    finish() { owned.push(scenery.finish()); },
    add(mesh) {
      group.add(mesh);
      owned.push(() => {
        mesh.geometry.dispose();
        mesh.material.dispose();
      });
      return mesh;
    },
    dispose() {
      for (const release of owned.splice(0)) release();
      group.removeFromParent();
      group.clear();
    },
  };
}
