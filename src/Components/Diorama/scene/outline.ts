import * as THREE from 'three';

import { type BatchedMesh, RIG, type Rig } from './batch';

const THICKNESS = 3;
/** Marks the pixels an interactive object covers, so its outline is only drawn around them. 1 is the window. */
const COVERED = 2;
const COVERED_PIECE = 3;

const vertexShader = /* glsl */ `
  uniform vec2 uPixel;
  #ifdef RIGGED
    ${RIG.declarations}
  #endif
  void main() {
    vec3 transformed = position;
    vec3 objectNormal = normal;
    #ifdef RIGGED
      ${RIG.rows}
      ${RIG.normal}
      ${RIG.position}
    #endif
    vec4 local = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      objectNormal = mat3(instanceMatrix) * objectNormal;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * local;
    vec2 direction = (projectionMatrix * vec4(normalMatrix * objectNormal, 0.0)).xy;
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
 * Add everything interactive to one of these so that it all highlights the same way. Each mesh needs materials of its own,
 * as everything that shares them would be marked as covered too.
 */
export function createOutline(sources: THREE.Mesh[]) {
  const inflated: ReturnType<typeof createInflatedMaterial>[] = [];
  const copies = sources.map((source) => {
    const material = source.material as THREE.Material;
    material.stencilWrite = true;
    material.stencilRef = COVERED;
    material.stencilZPass = THREE.ReplaceStencilOp;

    const { rig = null } = source.userData as Partial<BatchedMesh['userData']>;
    const outline = createInflatedMaterial(COVERED, rig);
    inflated.push(outline);
    let copy = new THREE.Mesh(source.geometry, outline.material);
    if (source instanceof THREE.InstancedMesh) {
      const instanced = new THREE.InstancedMesh(source.geometry, outline.material, source.count);
      instanced.instanceMatrix = source.instanceMatrix;
      copy = instanced;
    }
    copy.matrixAutoUpdate = false;
    copy.matrixWorldAutoUpdate = source.matrixWorldAutoUpdate;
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
      inflated.forEach(({ resize }) => resize(width, height));
    },
  };
}

/** Outlines one piece out of a batch at a time, wherever it goes. */
export function createPieceOutline() {
  const { material: inflated, resize } = createInflatedMaterial(COVERED_PIECE);
  /** Marks what the piece covers without drawing anything, as its own material belongs to all of the others too. */
  const cover = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    stencilWrite: true,
    stencilRef: COVERED_PIECE,
    stencilZPass: THREE.ReplaceStencilOp,
  });
  const group = new THREE.Group();
  const copies = [cover, inflated].map((material, index) => {
    const copy = new THREE.Mesh(new THREE.BufferGeometry(), material);
    copy.matrixAutoUpdate = false;
    copy.frustumCulled = false;
    copy.renderOrder = 1 + index;
    group.add(copy);
    return copy;
  });
  group.visible = false;

  return {
    group,
    show(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4) {
      group.visible = true;
      copies.forEach((copy) => {
        copy.geometry = geometry;
        copy.matrix.copy(matrix);
        copy.matrixWorldNeedsUpdate = true;
      });
    },
    hide() {
      group.visible = false;
    },
    resize,
  };
}

function createInflatedMaterial(covered: number, rig: Rig | null = null) {
  const uniforms = {
    /** The size of one pixel in clip space. */
    uPixel: { value: new THREE.Vector2(1, 1) },
    uColour: { value: new THREE.Color('#14b8c6') },
    ...(rig && { uParts: rig.uParts }),
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: rig ? { RIGGED: '', ...rig.defines } : {},
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    // Drawn last, once see-through things such as the back of the chair have been marked as covered.
    transparent: true,
    stencilWrite: true,
    stencilRef: covered,
    stencilFunc: THREE.NotEqualStencilFunc,
  });
  return {
    material,
    resize(width: number, height: number) {
      uniforms.uPixel.value.set(2 / width, 2 / height);
    },
  };
}
