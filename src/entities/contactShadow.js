import * as THREE from 'three';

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
