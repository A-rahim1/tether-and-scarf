import { MathUtils, Vector3 } from 'three';
import { segmentEntry } from '../world/surfaces.js';

const BOOM = 6.25;
const START_PITCH = 0.30;
const SENSITIVITY = 0.005;
const CAMERA_RADIUS = 0.24;
const damp = (dt, rate) => 1 - Math.exp(-dt * rate);

export function cameraRelative({ moveX, moveZ }, yaw) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return { moveX: moveX * cos + moveZ * sin, moveZ: moveZ * cos - moveX * sin };
}

export function createChaseCamera(camera) {
  const pivot = new Vector3();
  const target = new Vector3();
  const offset = new Vector3();
  const desired = new Vector3();
  const lookAt = new Vector3();
  const lead = new Vector3();
  const desiredLead = new Vector3();
  const yawAxis = new Vector3(0, 1, 0);
  let yaw = 0;
  let pitch = START_PITCH;
  let targetYaw = 0;
  let targetPitch = START_PITCH;
  let height = 0;
  let length = BOOM;
  let pullback = 0;

  function update(position, velocity, volumes, dt, preview, reduced = false, reset = false) {
    const yawDelta = MathUtils.euclideanModulo(targetYaw - yaw + Math.PI, 2 * Math.PI) - Math.PI;
    yaw += yawDelta * damp(dt, 21);
    pitch = MathUtils.lerp(pitch, targetPitch, damp(dt, 21));
    const previewActive = preview && Math.abs(position.x - preview.focus.x) < 5 && position.y < 1.5 &&
      position.z <= preview.startZ && position.z >= preview.endZ;
    const blend = reset ? 1 : damp(dt, 7);
    pullback = MathUtils.lerp(pullback, previewActive && !reduced ? 1 : 0, blend);
    desiredLead.set(velocity.x, 0, velocity.z).multiplyScalar(reduced ? 0 : 0.075).clampLength(0, 0.55);
    lead.lerp(desiredLead, blend);
    height = MathUtils.clamp(MathUtils.lerp(height, position.y, reset ? 1 : damp(dt, 13)),
      position.y - 0.23, position.y + 0.23);
    pivot.set(position.x, height + 1.18, position.z);
    target.copy(pivot).lerp(preview?.focus ?? pivot, 0.32 * pullback);
    offset.set(0, Math.sin(pitch), Math.cos(pitch)).applyAxisAngle(yawAxis, yaw);
    const ideal = BOOM + (preview?.pullback ?? 0) * pullback;
    desired.copy(pivot).addScaledVector(offset, ideal);
    let safe = ideal;
    for (const box of volumes) {
      const hit = segmentEntry(pivot, desired, box, CAMERA_RADIUS);
      if (hit < 1) safe = Math.min(safe, Math.max(0, ideal * hit - 0.035));
    }
    // Retract before drawing any intersecting frame and ease back out at exits.
    length = reset ? safe : Math.min(safe, MathUtils.lerp(length, ideal, blend));
    camera.position.copy(pivot).addScaledVector(offset, length);
    lookAt.set(0, 0.19, -1.35).applyAxisAngle(yawAxis, yaw).add(target).add(lead);
    camera.lookAt(lookAt);
    camera.updateMatrixWorld();
  }

  return {
    get yaw() { return yaw; },
    look(dx, dy) {
      targetYaw = MathUtils.euclideanModulo(targetYaw - dx * SENSITIVITY, 2 * Math.PI);
      targetPitch = MathUtils.clamp(targetPitch + dy * SENSITIVITY, 0.06, 0.69);
    },
    clearPendingLook() {
      targetYaw = yaw;
      targetPitch = pitch;
    },
    reset(position, velocity, volumes) {
      yaw = targetYaw = 0;
      pitch = targetPitch = START_PITCH;
      pullback = 0;
      update(position, velocity, volumes, 0, null, false, true);
    },
    update,
  };
}
