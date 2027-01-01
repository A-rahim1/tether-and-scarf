import * as THREE from 'three';

/**
 * Three.js renderer, dusk atmosphere, elevated 3/4 camera, and
 * lightweight courtyard builder for Part 1 verification.
 */

export const PALETTE = Object.freeze({
  skyBg: 0x111927,
  fog: 0x182334,
  stoneGround: 0x2a3444,
  stoneTileAlt: 0x242d3b,
  wallSlate: 0x3b485e,
  wallDark: 0x263042,
  brazierIron: 0x1b1e24,
  flameAmber: 0xff9c42,
  pylonCyan: 0x4de2f7,
  crimson: 0xe03a4c,
});

export function createRendererBundle(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });

  function pixelRatio() {
    const cap = navigator.maxTouchPoints > 0 ? 1.25 : 2;
    return Math.min(window.devicePixelRatio || 1, cap);
  }
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.skyBg);
  scene.fog = new THREE.FogExp2(PALETTE.fog, 0.0175);

  // Elevated 3/4 isometric-style camera
  const camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / Math.max(window.innerHeight, 1),
    0.5,
    180
  );
  const cameraOffset = new THREE.Vector3(0, 19, 17);
  camera.position.copy(cameraOffset);
  camera.lookAt(0, 0, 0);

  // Dusk sky-to-stone ambient fill
  const hemiLight = new THREE.HemisphereLight(0x88a8d8, 0x1f2530, 0.9);
  scene.add(hemiLight);

  // Cool stormy moonlight directional key
  const moonLight = new THREE.DirectionalLight(0xc2d8f8, 1.35);
  moonLight.position.set(18, 32, 14);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 4;
  moonLight.shadow.camera.far = 85;
  const d = 28;
  moonLight.shadow.camera.left = -d;
  moonLight.shadow.camera.right = d;
  moonLight.shadow.camera.top = d;
  moonLight.shadow.camera.bottom = -d;
  moonLight.shadow.bias = -0.0008;
  scene.add(moonLight);

  // Subtle rim light from behind the outer wall
  const rimLight = new THREE.DirectionalLight(0x52749e, 0.45);
  rimLight.position.set(-22, 14, -20);
  scene.add(rimLight);

  const ashSystem = createAshParticles(scene, 140);

  function handleResize() {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', handleResize);

  const followTarget = new THREE.Vector3();
  const cameraLead = new THREE.Vector3();
  const aim = new THREE.Vector3();

  function resetCamera(camState) {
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
      followTarget.y + 0.5 + shakeY,
      followTarget.z + cameraLead.z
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

  function updateAtmosphere(time, dt) {
    ashSystem.update(time, dt);
  }

  function dispose() {
    window.removeEventListener('resize', handleResize);
    renderer.dispose();
  }

  return {
    renderer,
    scene,
    camera,
    cameraOffset,
    updateCamera,
    resetCamera,
    offscreenLockDirection,
    updateAtmosphere,
    dispose,
  };
}

function createAshParticles(scene, count) {
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const spread = 44;

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spread;
    positions[i * 3 + 1] = Math.random() * 14 + 0.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spread;
    speeds[i] = 0.4 + Math.random() * 0.7;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: 0xd0d8e4,
    size: 0.16,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);
  scene.add(points);

  return {
    points,
    update(time, dt) {
      const pos = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        pos[idx] += Math.sin(time * 0.4 + i) * dt * 0.35 + dt * 0.25;
        pos[idx + 1] -= speeds[i] * dt * 0.45;
        if (pos[idx + 1] < 0.2) {
          pos[idx + 1] = 14 + Math.random() * 3;
          pos[idx] = (Math.random() - 0.5) * spread;
          pos[idx + 2] = (Math.random() - 0.5) * spread;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/**
 * Empty low-poly stone courtyard preview for Part 1.
 * Replaced/expanded by src/levels/district01.js in Part 2.
 */
export function buildEmptyCourtyard(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // Main courtyard slab
  const groundMat = new THREE.MeshStandardMaterial({
    color: PALETTE.stoneGround,
    roughness: 0.92,
    metalness: 0.05,
    flatShading: true,
  });
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(34, 1.2, 34),
    groundMat
  );
  ground.position.y = -0.6;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle inner flagstone ring for spatial orientation
  const tileMat = new THREE.MeshStandardMaterial({
    color: PALETTE.stoneTileAlt,
    roughness: 0.95,
    flatShading: true,
  });
  const centerSlab = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.5, 0.14, 12),
    tileMat
  );
  centerSlab.position.y = 0.02;
  centerSlab.receiveShadow = true;
  group.add(centerSlab);

  // Outer perimeter crumbling walls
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

  const wallSegments = [
    { x: 0, z: -17, w: 36, h: 6.5, d: 2.2 }, // North (far) wall
    { x: -17, z: 0, w: 2.2, h: 5.5, d: 34 }, // West wall
    { x: 17, z: 0, w: 2.2, h: 5.5, d: 34 }, // East wall
    { x: -10.5, z: 17, w: 13, h: 2.4, d: 2.0 }, // South-west low parapet
    { x: 10.5, z: 17, w: 13, h: 2.4, d: 2.0 }, // South-east low parapet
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

  // Towering distant concentric wall silhouette for subtle AoT scale
  const outerRing = new THREE.Mesh(
    new THREE.CylinderGeometry(36, 38, 16, 18, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x1e2838,
      roughness: 1,
      side: THREE.BackSide,
      flatShading: true,
    })
  );
  outerRing.position.y = 7.5;
  group.add(outerRing);

  // Grapple anchor pylons (glowing cyan tips)
  const pylonCoords = [
    [-9, -7],
    [9, -7],
    [-9, 7],
    [9, 7],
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
  const pylonTips = [];

  for (const [px, pz] of pylonCoords) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.48, 3.6, 6),
      pylonBaseMat
    );
    post.position.set(px, 1.8, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);

    const tip = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      pylonTipMat
    );
    tip.position.set(px, 4.05, pz);
    group.add(tip);
    pylonTips.push(tip);
  }

  // Warm flickering braziers flanking the north approach
  const brazierCoords = [
    [-4.5, -13],
    [4.5, -13],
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
      new THREE.CylinderGeometry(0.75, 0.42, 1.3, 6),
      ironMat
    );
    bowl.position.set(bx, 0.65, bz);
    bowl.castShadow = true;
    group.add(bowl);

    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      flameMat
    );
    flame.position.set(bx, 1.55, bz);
    group.add(flame);

    const light = new THREE.PointLight(PALETTE.flameAmber, 18, 18, 1.6);
    light.position.set(bx, 2.2, bz);
    group.add(light);
    brazierLights.push({ light, flame, baseX: bx, baseZ: bz });
  }

  // Subtle crimson marker at courtyard center (placeholder for Player spawn)
  const spawnMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.82, 16),
    new THREE.MeshBasicMaterial({
      color: PALETTE.crimson,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    })
  );
  spawnMarker.rotation.x = -Math.PI / 2;
  spawnMarker.position.y = 0.1;
  group.add(spawnMarker);

  return {
    group,
    update(time) {
      for (let i = 0; i < pylonTips.length; i++) {
        const tip = pylonTips[i];
        tip.rotation.y = time * 1.4 + i;
        tip.position.y = 4.05 + Math.sin(time * 2.2 + i) * 0.12;
      }
      for (let i = 0; i < brazierLights.length; i++) {
        const b = brazierLights[i];
        const flicker =
          Math.sin(time * 11 + i * 2.4) * 0.12 +
          Math.sin(time * 23 + i) * 0.06;
        b.light.intensity = 18 + flicker * 26;
        b.flame.scale.setScalar(1 + flicker);
        b.flame.rotation.y = time * 3.1 + i;
      }
    },
  };
}
