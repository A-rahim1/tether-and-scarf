import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SHAPES = {
  box: () => new THREE.BoxGeometry(),
  facet: () => new THREE.IcosahedronGeometry(0.5, 0),
  taper: () => new THREE.CylinderGeometry(0.4, 0.5, 1, 6),
  diamond: () => new THREE.OctahedronGeometry(0.5),
};

export function disposeMeshes(group) {
  const geometries = new Set();
  const materials = new Set();
  group.traverse((object) => {
    if (!object.geometry) return;
    geometries.add(object.geometry);
    materials.add(object.material);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}

export function createContactShadow(parent, width, depth) {
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    uniforms: { strength: { value: 0.52 } },
    vertexShader: `
      varying vec2 point;
      void main() {
        point = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 point;
      uniform float strength;
      void main() {
        float fade = 1.0 - smoothstep(0.04, 1.0, length(point));
        gl_FragColor = vec4(0.055, 0.065, 0.11, strength * fade);
      }
    `,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  parent.add(shadow);
  return shadow;
}

// Coordinates use +Z as forward. Each pivot gets one merged low-poly mesh.
export function createCharacterModel(role) {
  const keeper = role === 'keeper';
  const vanguard = role === 'vanguard';
  const root = new THREE.Group();
  root.name = role;
  root.scale.setScalar(keeper ? 0.76 : vanguard ? 1 : 0.9);
  const hips = new THREE.Group();
  const chest = new THREE.Group();
  hips.add(chest);
  root.add(hips);
  const cloth = { coat: keeper ? 0xd8ceaf : vanguard ? 0x33435b : role === 'scout' ? 0x456a62 : 0x977548,
    trim: keeper ? 0xa2b9c3 : vanguard ? 0x9ba9b2 : 0xcbb391 };
  const leather = 0x343039;
  const boot = 0x262533;
  const skin = keeper ? 0xc78865 : 0xc18868;
  const dark = 0x242131;
  const color = new THREE.Color();
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.83 });
  const torsoMaterial = painted.clone();

  function pivot(parent, x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  }

  function mesh(parent, parts, material = painted) {
    const pieces = parts.map(([shape, tint, x, y, z, w, h, d, turn = 0]) => {
      const geometry = SHAPES[shape]();
      geometry.scale(w, h, d);
      geometry.rotateX(turn);
      geometry.translate(x, y, z);
      const paint = new Float32Array(geometry.attributes.position.count * 3);
      color.setHex(tint);
      for (let i = 0; i < paint.length; i += 3) color.toArray(paint, i);
      geometry.setAttribute('color', new THREE.BufferAttribute(paint, 3));
      return geometry.index ? nonIndexed(geometry) : geometry;
    });
    const combined = mergeGeometries(pieces);
    for (const piece of pieces) piece.dispose();
    const model = new THREE.Mesh(combined, material);
    model.castShadow = true;
    parent.add(model);
  }

  function nonIndexed(geometry) {
    const result = geometry.toNonIndexed();
    geometry.dispose();
    return result;
  }

  mesh(hips, [
    ['box', leather, 0, 0.01, 0, 0.53, 0.22, 0.35],
    ['box', cloth.trim, 0, 0.08, 0.19, 0.17, 0.1, 0.07],
  ]);
  mesh(chest, [
    ['taper', cloth.coat, 0, 0.32, 0, 0.70, 0.56, 0.48, Math.PI],
    ['facet', cloth.trim, 0, 0.48, 0.18, 0.49, 0.45, 0.19],
    ['box', leather, 0, 0.14, 0, 0.56, 0.10, 0.4],
    ['box', keeper ? 0x9b866f : dark, -0.22, 0.24, -0.19, 0.17, 0.33, 0.15],
    ['box', vanguard ? 0x708997 : leather, 0.22, 0.24, -0.19, 0.17, 0.33, 0.15],
  ], torsoMaterial);

  const head = pivot(chest, 0, 0.62, 0);
  const headParts = [
    ['facet', skin, 0, 0.16, 0.035, 0.47, 0.54, 0.45],
    ['facet', keeper ? 0xe3d9c4 : dark, 0, keeper ? 0.205 : 0.25, keeper ? -0.065 : -0.035,
      keeper ? 0.61 : 0.51, keeper ? 0.68 : 0.46, keeper ? 0.57 : 0.49],
    ['box', dark, -0.08, 0.18, 0.222, 0.044, 0.034, 0.026],
    ['box', dark, 0.08, 0.18, 0.222, 0.044, 0.034, 0.026],
  ];
  if (vanguard) {
    headParts.push(['facet', dark, 0.11, 0.34, -0.07, 0.38, 0.32, 0.31]);
    headParts.push(['taper', 0xe02036, 0, -0.022, 0, 0.59, 0.15, 0.49]);
  }
  mesh(head, headParts);
  const collar = pivot(head, 0, -0.015, -0.22);

  const arms = [];
  const legs = [];
  const upperLeg = 0.40;
  const lowerLeg = 0.39;
  for (const side of [-1, 1]) {
    const shoulder = pivot(chest, side * 0.38, 0.46, 0);
    const elbow = pivot(shoulder, 0, -0.29, 0);
    const armParts = [['taper', cloth.coat, 0, -0.14, 0, 0.24, 0.34, 0.28]];
    armParts.push(['facet', cloth.trim, 0, 0.015, 0, 0.32, 0.28, 0.36]);
    mesh(shoulder, armParts);
    const forearmParts = [
      ['box', leather, 0, -0.11, 0, 0.16, 0.23, 0.17],
      ['facet', skin, 0, -0.257, 0.04, 0.22, 0.19, 0.21],
    ];
    if (vanguard) {
      forearmParts.push(
        ['box', leather, 0, -0.257, 0.10, 0.084, 0.09, 0.24],
        ['box', 0xba9460, 0, -0.238, 0.22, 0.25, 0.07, 0.055],
        ['box', 0xdcebf0, 0, -0.217, 0.66, 0.085, 0.04, 0.90],
        ['diamond', 0xf8eee0, 0, -0.217, 1.105, 0.085, 0.046, 0.28],
      );
    }
    mesh(elbow, forearmParts);
    arms.push({ shoulder, elbow, side });

    const thigh = pivot(hips, side * 0.167, 0, 0);
    const shin = pivot(thigh, 0, -upperLeg, 0);
    const foot = pivot(shin, 0, -lowerLeg, 0);
    mesh(thigh, [['taper', cloth.coat, 0, -0.17, 0, 0.30, 0.40, 0.31]]);
    mesh(shin, [['box', leather, 0, -0.18, 0, 0.19, 0.38, 0.225]]);
    mesh(foot, [['box', boot, 0, -0.035, 0.079, 0.22, 0.15, 0.39]]);
    legs.push({ thigh, shin, foot, side });
  }

  const shard = keeper ? new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({
    color: 0x86f6ff, toneMapped: false,
  })) : null;
  if (shard) root.add(shard);

  let stride = 0;
  let drive = 0;
  let landing = 0;
  let wasAirborne = false;
  const strideLength = keeper ? 0.69 : 0.83;

  function pose(time, dt, speed, { airborne = false, tethered = false, strike = 0, strikeStep = 1, channeling = false, marking = false } = {}) {
    drive += (Math.min(1, speed / 5) - drive) * (1 - Math.exp(-14 * dt));
    if (wasAirborne && !airborne) landing = 1;
    wasAirborne = airborne;
    landing = Math.max(0, landing - 6 * dt);
    stride = (stride + speed / root.scale.y * dt / (strideLength * 2)) % 1;
    hips.position.y = 0.862 - 0.075 * drive - landing * 0.13 + Math.sin(time * 3) * 0.007;
    chest.rotation.set(tethered ? 0.47 : airborne ? 0.22 : drive * 0.17 + landing * 0.23,
      drive * Math.sin(stride * Math.PI * 2) * 0.11, Math.sin(time * 2.4) * 0.031);
    head.rotation.x = -chest.rotation.x * 0.55;

    for (const { thigh, shin, foot, side } of legs) {
      const cycle = (stride + (side === 1 ? 0.5 : 0)) % 1;
      const travel = cycle < 0.5 ? 1 - cycle * 4 : -Math.cos((cycle - 0.5) * Math.PI * 2);
      const lift = cycle < 0.5 ? 0 : Math.sin((cycle - 0.5) * Math.PI * 2);
      const forward = airborne ? side * 0.22 - 0.08 : travel * strideLength * 0.5 * drive;
      const drop = airborne ? 0.58 + side * 0.075 : hips.position.y - 0.11 - lift * 0.27 * drive;
      const distance = THREE.MathUtils.clamp(Math.hypot(forward, drop), 0.15, upperLeg + lowerLeg - 0.001);
      const knee = Math.PI - Math.acos((upperLeg ** 2 + lowerLeg ** 2 - distance ** 2) / (2 * upperLeg * lowerLeg));
      const hip = Math.atan2(forward, drop) + Math.acos((upperLeg ** 2 + distance ** 2 - lowerLeg ** 2) / (2 * upperLeg * distance));
      thigh.rotation.x = -hip;
      shin.rotation.x = knee;
      foot.rotation.x = hip - knee;
    }

    const shardRaised = channeling || marking;
    for (const { shoulder, elbow, side } of arms) {
      const swing = Math.sin(stride * Math.PI * 2) * drive * side;
      const strikeDrive = strike * (strikeStep === 3 || side === (strikeStep === 1 ? -1 : 1) ? 1 : 0.4);
      shoulder.rotation.set(shardRaised ? -1.2 : tethered ? -1.12 : -0.12 + swing * 0.57 - strikeDrive * 0.78,
        strikeDrive * side * 0.85, side * (0.13 + strikeDrive * 0.62));
      elbow.rotation.x = shardRaised ? -0.73 : -0.24 - Math.max(0, -swing) * 0.56;
    }

    if (shard) {
      shard.position.set(shardRaised ? 0 : 0.48, (shardRaised ? 1.92 : 1.37) + Math.sin(time * 4) * 0.085,
        shardRaised ? 0.68 : 0.29);
      shard.rotation.y = time * (shardRaised ? 5.2 : 2.1);
    }
  }

  function reset() {
    stride = drive = landing = 0;
    wasAirborne = false;
    pose(0, 0, 0);
    torsoMaterial.color.setHex(0xffffff);
  }

  reset();
  return { root, collar, pose, reset, setHurt: (hurt) => torsoMaterial.color.setHex(hurt ? 0xff7980 : 0xffffff) };
}
