import * as THREE from 'three';

const THICKNESS = 3;
/** Marks the pixels an interactive object covers, so its outline is only drawn around them. 1 is the window. */
const COVERED = 2;

const vertexShader = /* glsl */ `
  uniform vec2 uPixel;
  void main() {
    vec4 local = vec4(position, 1.0);
    vec3 facing = normal;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      facing = mat3(instanceMatrix) * facing;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * local;
    vec2 direction = (projectionMatrix * vec4(normalMatrix * facing, 0.0)).xy;
    float size = length(direction / uPixel);
    if (size > 0.0) gl_Position.xy += direction / size * ${THICKNESS.toFixed(1)} * gl_Position.w;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColour;
  void main() {
    gl_FragColor = vec4(uColour, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * Shows that something in the room can be clicked, by drawing a slightly inflated copy of it behind itself.
 * Add everything interactive to one of these so that it all highlights the same way.
 */
export function createOutline(object: THREE.Object3D, materials: THREE.Material[]) {
  const uniforms = {
    /** The size of one pixel in clip space. */
    uPixel: { value: new THREE.Vector2(1, 1) },
    uColour: { value: new THREE.Color('#14b8c6') },
  };
  const inflated = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    // Drawn last, once see-through things such as the back of the chair have been marked as covered.
    transparent: true,
    stencilWrite: true,
    stencilRef: COVERED,
    stencilFunc: THREE.NotEqualStencilFunc,
  });
  materials.forEach((material) => {
    material.stencilWrite = true;
    material.stencilRef = COVERED;
    material.stencilZPass = THREE.ReplaceStencilOp;
  });

  const sources: THREE.Mesh[] = [];
  object.traverse((child) => {
    if (child instanceof THREE.Mesh && materials.includes(child.material)) sources.push(child);
  });
  const copies = sources.map((source) => {
    let copy = new THREE.Mesh(source.geometry, inflated);
    if (source instanceof THREE.InstancedMesh) {
      const instanced = new THREE.InstancedMesh(source.geometry, inflated, source.count);
      instanced.instanceMatrix = source.instanceMatrix;
      copy = instanced;
    }
    copy.frustumCulled = false;
    copy.renderOrder = 1;
    copy.visible = false;
    source.add(copy);
    return copy;
  });

  return {
    setVisible(isVisible: boolean) {
      copies.forEach((copy) => (copy.visible = isVisible));
    },
    resize(width: number, height: number) {
      uniforms.uPixel.value.set(2 / width, 2 / height);
    },
  };
}
