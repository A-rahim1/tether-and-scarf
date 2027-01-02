import * as THREE from 'three';
import { chooseQuality, LIGHTING } from './quality.js';
import { createChaseCamera } from './chaseCamera.js';
import { buildSky } from '../levels/scenery.js';

export const PALETTE = Object.freeze({
  stoneGround: 0x5e6574,
  stoneTileAlt: 0x909198,
  wallSlate: 0x66748b,
  wallDark: 0x3d485b,
  brazierIron: 0x1b1e24,
  flameAmber: 0xff9c42,
  pylonCyan: 0x4de2f7,
  crimson: 0xf23648,
});

export function createRendererBundle(canvas) {
  const options = new URLSearchParams(window.location.search);
  const quality = chooseQuality(
    navigator.maxTouchPoints, window.matchMedia('(pointer: coarse)').matches, options.get('quality')
  );
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality.antialias,
    powerPreference: 'high-performance',
  });

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = quality.shadowSize > 0;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(LIGHTING.dusk.horizon, 0.0085);
  const camera = new THREE.PerspectiveCamera(43, 1, 0.5, 225);
  const chase = createChaseCamera(camera);
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const previewYank = options.get('camera') === 'yank';
  const cameraOffset = new THREE.Vector3(0, 16.5, 20.5);
  const sky = buildSky(scene, quality.cloudLayers);
  const fill = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.position.set(-20, 28, -12);
  sun.castShadow = renderer.shadowMap.enabled;
  if (sun.castShadow) {
    sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 21, bottom: -21, near: 1, far: 66 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.045;
  }
  scene.add(fill, sun);

  function setTreatment(name) {
    const palette = Object.hasOwn(LIGHTING, name) ? LIGHTING[name] : LIGHTING.dusk;
    scene.fog.density = name === 'quay' ? 0.0175 : 0.0085;
    scene.fog.color.setHex(palette.horizon);
    fill.color.setHex(palette.skyFill);
    fill.groundColor.setHex(palette.groundFill);
    fill.intensity = palette.fillPower;
    sun.color.setHex(palette.sun);
    sun.intensity = palette.sunPower;
    sky.setPalette(palette);
  }
  setTreatment(options.get('lighting'));

  function handleResize() {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.75 ? 51 : 46;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelCap));
    renderer.setSize(w, h, false);
  }
  handleResize();
  window.addEventListener('resize', handleResize);

  const followTarget = new THREE.Vector3();
  const cameraLead = new THREE.Vector3();
  const aim = new THREE.Vector3();

  function resetCamera(camState) {
    camera.near = 0.5;
    camera.updateProjectionMatrix();
    followTarget.set(camState.targetX, camState.targetY, camState.targetZ);
    cameraLead.set(0, 0, 0);
    updateCamera(camState, 0);
  }

  function updateCamera(camState, dt) {
    const smooth = 1 - Math.exp(-8 * dt);
    aim.set(camState.targetX, camState.targetY, camState.targetZ);
    followTarget.lerp(aim, smooth);
    cameraLead.set(camState.tiltX, 0, camState.tiltZ).clampLength(0, 1);
    camera.position.copy(followTarget).add(cameraOffset).addScaledVector(cameraLead, 0.55);

    let shakeX = 0;
    let shakeY = 0;
    if (camState.shake > 0.001) {
      shakeX = (Math.random() - 0.5) * camState.shake * 0.9;
      shakeY = (Math.random() - 0.5) * camState.shake * 0.6;
      camState.shake = Math.max(0, camState.shake - dt * 3.8);
    }

    camera.lookAt(
      followTarget.x + cameraLead.x + shakeX,
      followTarget.y + 0.9 + shakeY,
      followTarget.z - 7.2 + cameraLead.z
    );
  }

  const projectedLock = new THREE.Vector3();
  const directions = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'];

  function offscreenLockDirection(position) {
    if (!position) return '';
    camera.updateMatrixWorld();
    projectedLock.copy(position).project(camera);
    const { x, y } = projectedLock;
    if (Math.abs(x) <= 0.94 && Math.abs(y) <= 0.94) return '';
    const direction = Math.round(Math.atan2(y, x) / (Math.PI / 4));
    return directions[(direction + directions.length) % directions.length];
  }

  function updateAtmosphere(time) {
    sky.update(time);
  }

  function dispose() {
    window.removeEventListener('resize', handleResize);
    sky.dispose();
    sun.dispose();
    renderer.dispose();
  }

  return {
    renderer,
    quality,
    setTreatment,
    scene,
    camera,
    cameraOffset,
    chase,
    resetChase(player, level) {
      camera.near = 0.13;
      camera.updateProjectionMatrix();
      chase.reset(player.getPosition(), player.velocity, level.surfaces.volumes);
    },
    updateChase(player, level, dt) {
      chase.update(player.getPosition(), player.velocity, level.surfaces.volumes,
        dt, previewYank ? level.district.yankPreview : null, motionPreference.matches);
    },
    updateCamera,
    resetCamera,
    offscreenLockDirection,
    updateAtmosphere,
    dispose,
  };
}
