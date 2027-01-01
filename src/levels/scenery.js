import * as THREE from 'three';

// Each builder owns its batches. Individual instances never own resources.
export function createScenery(group) {
  const shapes = {
    box: new THREE.BoxGeometry(),
    stone: new THREE.DodecahedronGeometry(0.5),
    column: new THREE.CylinderGeometry(0.42, 0.5, 1, 6),
  };
  const batches = new Map();
  const meshes = [];
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();

  function piece(shape, color, x, y, z, w, h, d, { yaw = 0, cast = false, pitch = 0, roll = 0 } = {}) {
    const key = `${shape}:${cast}`;
    if (!batches.has(key)) batches.set(key, { shape, cast, entries: [] });
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.set(pitch, yaw, roll);
    transform.updateMatrix();
    batches.get(key).entries.push({ matrix: transform.matrix.clone(), color });
  }

  function finish() {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.93, flatShading: true });
    for (const { shape, cast, entries } of batches.values()) {
      const mesh = new THREE.InstancedMesh(shapes[shape], material, entries.length);
      entries.forEach(({ matrix, color }, index) => {
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, tint.setHex(color));
      });
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      group.add(mesh);
      meshes.push(mesh);
    }
    batches.clear();
    return () => {
      for (const mesh of meshes) {
        group.remove(mesh);
        mesh.dispose();
      }
      for (const geometry of Object.values(shapes)) geometry.dispose();
      material.dispose();
    };
  }

  return { piece, finish };
}

export function buildSky(scene, cloudLayers) {
  const group = new THREE.Group();
  scene.add(group);
  const horizon = new THREE.Color();
  const zenith = new THREE.Color();
  const skyGeometry = new THREE.SphereGeometry(190, 24, 12);
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { horizon: { value: horizon }, zenith: { value: zenith } },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 horizon;
      uniform vec3 zenith;
      void main() {
        vec3 ray = normalize(direction);
        float rise = smoothstep(-0.24, 0.10, ray.y);
        float glow = pow(max(0.0, dot(ray, normalize(vec3(-0.46, -0.08, -0.88)))), 20.0);
        gl_FragColor = vec4(mix(horizon, zenith, rise) + vec3(0.22, 0.13, 0.058) * glow, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeometry, skyMaterial);
  sky.renderOrder = -2;
  group.add(sky);

  const mountainGeometry = new THREE.CylinderGeometry(0.27, 1, 1, 5);
  const mountainMaterial = new THREE.MeshBasicMaterial();
  const mountains = new THREE.InstancedMesh(mountainGeometry, mountainMaterial, 26);
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < mountains.count; i++) {
    const angle = (i % 13) * Math.PI / 12;
    const far = i >= 13;
    const radius = far ? 126 : 86;
    const height = (far ? 30 : 22) + Math.sin(i * 8.2) * 5;
    transform.position.set(Math.cos(angle) * radius, -41 + height / 2, -Math.sin(angle) * radius);
    transform.scale.set(26 + i % 5 * 3, height, 18 + i % 4 * 4);
    transform.rotation.y = i;
    transform.updateMatrix();
    mountains.setMatrixAt(i, transform.matrix);
    mountains.setColorAt(i, tint.setHex(far ? 0x827b9a : 0x525d78).multiplyScalar(0.9 + i % 3 * 0.09));
  }
  group.add(mountains);

  const cloudGeo = new THREE.IcosahedronGeometry(1, 1);
  const cloudMat = new THREE.MeshBasicMaterial();
  const clouds = [];
  for (let layer = 0; layer < cloudLayers; layer++) {
    const cloud = new THREE.InstancedMesh(cloudGeo, cloudMat, 16);
    for (let i = 0; i < cloud.count; i++) {
      const cluster = Math.floor(i / 4);
      const lobe = i % 4;
      transform.position.set(-69 + cluster * 46 + lobe * 4.6, -17 + layer * 3.5 + Math.sin(i * 1.7) * 1.6, -64 - layer * 18 - cluster * 4);
      transform.scale.set(7 + lobe * 1.1, 1 + (lobe === 1 ? 1.2 : 0.25), 4 + (i % 3));
      transform.rotation.set(0, i * 0.35, 0);
      transform.updateMatrix();
      cloud.setMatrixAt(i, transform.matrix);
      cloud.setColorAt(i, tint.setHex(lobe === 0 ? 0xe0d2d0 : 0xffe9dc));
    }
    group.add(cloud);
    clouds.push(cloud);
  }

  return {
    setPalette(palette) {
      horizon.setHex(palette.horizon);
      zenith.setHex(palette.zenith);
      cloudMat.color.copy(horizon).lerp(tint.setHex(0xffffff), 0.71);
    },
    update(time) {
      for (const [i, cloud] of clouds.entries()) {
        cloud.position.x = Math.sin(time * (0.038 - i * 0.008) + i * 0.8) * (5 + i * 2);
      }
    },
    dispose() {
      scene.remove(group);
      mountains.dispose();
      for (const cloud of clouds) cloud.dispose();
      for (const geometry of [skyGeometry, mountainGeometry, cloudGeo]) geometry.dispose();
      for (const material of [skyMaterial, mountainMaterial, cloudMat]) material.dispose();
    },
  };
}
