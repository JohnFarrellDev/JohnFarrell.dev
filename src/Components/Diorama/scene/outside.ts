import * as THREE from 'three';

import { mesh } from './geometry';
import { WINDOW } from './layout';
import { createRandom } from './math';
import { createNeighbourTexture } from './textures';

const vertexShader = /* glsl */ `
  varying vec2 vPosition;
  void main() {
    vPosition = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uNeighbour;
  uniform float uNight;
  uniform float uSunset;
  uniform vec3 uTint;
  varying vec2 vPosition;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    float height = clamp((vPosition.y + 0.4) / 2.2, 0.0, 1.0);
    vec3 day = mix(vec3(0.72, 0.88, 0.97), vec3(0.22, 0.53, 0.86), height);
    vec3 dusk = mix(vec3(0.98, 0.42, 0.16), vec3(0.24, 0.16, 0.42), height);
    vec3 night = mix(vec3(0.022, 0.035, 0.09), vec3(0.005, 0.01, 0.04), height);
    vec3 colour = mix(mix(day, night, uNight), dusk, uSunset);

    // Stars and a moon fade in with the dark.
    vec2 cell = floor(vPosition * 22.0);
    vec2 offset = fract(vPosition * 22.0) - 0.5;
    float star = step(0.93, hash(cell)) * (1.0 - smoothstep(0.02, 0.14, length(offset)));
    colour += star * uNight * 0.8;
    float moon = length(vPosition - vec2(0.62, 1.12 + uNight * 0.28));
    colour = mix(colour, vec3(0.93, 0.92, 0.8), (1.0 - smoothstep(0.09, 0.1, moon)) * uNight);
    colour += vec3(0.16, 0.18, 0.26) * exp(-moon * 6.0) * uNight;

    // Hedge line across the bottom.
    float hedge = -0.12 + sin(vPosition.x * 9.0) * 0.025 + sin(vPosition.x * 23.0) * 0.02 + sin(vPosition.x * 51.0) * 0.01;
    colour = mix(vec3(0.1, 0.2, 0.08) * uTint, colour, smoothstep(hedge - 0.01, hedge + 0.01, vPosition.y));

    // The brick house opposite.
    vec2 uv = (vPosition - vec2(-1.75, -1.3)) / 2.7;
    if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
      vec4 house = texture2D(uNeighbour, uv);
      colour = mix(colour, house.rgb * uTint, house.a);
    }

    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * The view through the window. A stencil the exact shape of the window decides where it can be seen, so it has real
 * depth when the camera moves but never shows around the outside of the room.
 */
export function createOutside() {
  const group = new THREE.Group();
  const stencil = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    stencilWrite: true,
    stencilRef: 1,
    stencilZPass: THREE.ReplaceStencilOp,
  });
  const opening = mesh(new THREE.PlaneGeometry(WINDOW.right - WINDOW.left, WINDOW.top - WINDOW.bottom), stencil, {
    position: [(WINDOW.left + WINDOW.right) / 2, (WINDOW.bottom + WINDOW.top) / 2, -0.099],
    castShadow: false,
    receiveShadow: false,
  });
  opening.renderOrder = -3;

  const uniforms = {
    uNeighbour: { value: createNeighbourTexture() },
    uNight: { value: 0 },
    uSunset: { value: 0 },
    uTint: { value: new THREE.Color(1, 1, 1) },
  };
  const view = mesh(
    new THREE.PlaneGeometry(12, 9),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc,
    }),
    { position: [0.6, 0.75, -1.1], castShadow: false, receiveShadow: false }
  );
  view.renderOrder = -2;

  const stars = createStars();
  group.add(opening, view, stars);

  const day = new THREE.Color(1, 0.98, 0.94);
  const night = new THREE.Color(0.07, 0.085, 0.16);
  const dusk = new THREE.Color(0.95, 0.5, 0.34);

  return {
    group,
    update(darkness: number, sunset: number) {
      uniforms.uNight.value = darkness;
      uniforms.uSunset.value = sunset;
      uniforms.uTint.value
        .copy(day)
        .lerp(night, darkness)
        .lerp(dusk, sunset * 0.6);
      stars.visible = darkness > 0.3;
      stars.material.opacity = Math.max(0, (darkness - 0.3) / 0.7) * 0.85;
    },
  };
}

/** Stars surrounding the whole diorama, seen behind the room at night. */
function createStars() {
  const random = createRandom(99);
  const positions: number[] = [];
  for (let i = 0; i < 420; i++) {
    const y = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const spread = Math.sqrt(1 - y * y) * 30;
    positions.push(Math.cos(angle) * spread, y * 30, Math.sin(angle) * spread);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: '#dbe9ff',
    size: 2.2,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  return new THREE.Points(geometry, material);
}
