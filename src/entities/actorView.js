import { Group, Object3D } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createActorAnimation } from './animation.js';

export function createActorView(manifest, template, packs, release) {
  const root = new Group();
  root.name = 'vanguard';
  const rig = clone(template);
  rig.scale.setScalar(manifest.scale);
  rig.rotation.y = manifest.forwardYaw;
  rig.position.y = manifest.groundOffset;
  root.add(rig);

  const neck = rig.getObjectByName(manifest.collar.bone);
  const cape = rig.getObjectByName(manifest.capeMesh);
  if (!neck?.isBone || !cape?.isSkinnedMesh) throw new Error('Missing Vanguard collar bone or cape mesh');
  const collar = new Object3D();
  collar.name = 'neck_socket';
  collar.position.fromArray(manifest.collar.position);
  neck.add(collar);
  // The development rig uses the simulated scarf as its outer layer.
  cape.visible = false;
  const animation = createActorAnimation(rig, manifest.clips, packs);

  let disposed = false;
  return {
    root, collar,
    pose(_time, dt, speed, posture) { animation.update(dt, speed, posture); },
    reset: animation.reset,
    dispose() {
      if (disposed) return;
      disposed = true;
      animation.dispose();
      root.removeFromParent();
      const skeletons = new Set();
      rig.traverse((object) => { if (object.isSkinnedMesh) skeletons.add(object.skeleton); });
      for (const skeleton of skeletons) skeleton.dispose();
      release();
    },
  };
}
