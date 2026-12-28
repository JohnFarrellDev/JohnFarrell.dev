import * as THREE from 'three';

/** Where the triangles that cast shadows are in the index of a batch, by which of their sides cast them. */
export interface Casters {
  back: { start: number; count: number };
  both: { start: number; count: number };
}

export interface Rig {
  parts: THREE.Object3D[];
  /** One row for each part, with the top three rows of its matrix side by side. The fourth never changes. */
  pose: THREE.DataTexture;
  /** Goes up whenever any of the parts has moved. */
  version: number;
}

export type BatchedMesh = THREE.Mesh & { userData: { casters: Casters; rig: Rig | null } };

export interface BatchPiece {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  material: THREE.Material;
  part: number;
  shadow: 'back' | 'both' | null;
  /** The other side of something thin, which the shaders turn to face the opposite way. */
  isBack: boolean;
}

const RIG_DECLARATIONS = /* glsl */ `
  attribute float part;
  uniform highp sampler2D uPose;
`;
/** Backs have their part stored as a negative number, starting from -1. */
const RIG_ROWS = /* glsl */ `
  float facing = part < 0.0 ? -1.0 : 1.0;
  int partRow = int(part < 0.0 ? -part - 1.0 : part);
  vec4 rowX = texelFetch(uPose, ivec2(0, partRow), 0);
  vec4 rowY = texelFetch(uPose, ivec2(1, partRow), 0);
  vec4 rowZ = texelFetch(uPose, ivec2(2, partRow), 0);
`;
/** Cross products give the inverse transpose, give or take its length, so squashed parts are still lit correctly. */
const RIG_NORMAL = /* glsl */ `
  objectNormal = vec3(
    dot(cross(rowY.xyz, rowZ.xyz), objectNormal),
    dot(cross(rowZ.xyz, rowX.xyz), objectNormal),
    dot(cross(rowX.xyz, rowY.xyz), objectNormal)
  );
`;
const RIG_POSITION = /* glsl */ `
  transformed = vec3(dot(rowX, vec4(transformed, 1.0)), dot(rowY, vec4(transformed, 1.0)), dot(rowZ, vec4(transformed, 1.0)));
`;
/** The same for shaders of our own. Expects `transformed` and `objectNormal` to have been declared. */
export const RIG = { declarations: RIG_DECLARATIONS, rows: RIG_ROWS, normal: RIG_NORMAL, position: RIG_POSITION };

/** For everything that does not have a rig. Geometry without parts reads the first row. */
export const AT_REST = createPose(1);
AT_REST.image.data!.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);

/** Stands in for a missing texture, so that everything with either kind can share the shaders for both. */
const BLANK = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
BLANK.needsUpdate = true;
const BLANK_COLOUR = BLANK.clone();
BLANK_COLOUR.colorSpace = THREE.SRGBColorSpace;
BLANK_COLOUR.needsUpdate = true;

function createPose(parts: number) {
  const pose = new THREE.DataTexture(new Float32Array(parts * 12), 3, parts, THREE.RGBAFormat, THREE.FloatType);
  pose.needsUpdate = true;
  return pose;
}

function isTextured(material: THREE.Material) {
  const { map, bumpMap } = material as THREE.MeshStandardMaterial;
  return Boolean(map || bumpMap);
}

/**
 * `paint` and `glow` keep their colour and finish with every vertex, so that one material can draw all of them. Anything
 * that has a texture, is see-through or changes over time needs a material of its `own`.
 */
type Look = 'paint' | 'glow' | 'own';

function getLook(material: THREE.Material): Look {
  if (isTextured(material) || material.transparent || material.userData.changes) return 'own';
  if (material instanceof THREE.MeshBasicMaterial) return 'glow';
  return (material as THREE.MeshStandardMaterial).emissive.getHex() === 0 ? 'paint' : 'own';
}

/**
 * Teaches one of three's materials about moving parts and painted vertices. Every different combination of features needs
 * shaders of its own, which take far longer to compile than anything else about loading the room. So everything ends up
 * with the same ones, whether or not it uses all that they can do.
 */
function adapt(material: THREE.Material, rig: Rig | null) {
  const uPose = { value: rig?.pose ?? AT_REST };
  if (material.userData.uPose && material.userData.uPose.value !== uPose.value) {
    throw new Error('A material can only follow one rig');
  }
  material.userData.uPose = uPose;
  // Their backs are part of the geometry.
  material.side = THREE.FrontSide;
  const isLit = material instanceof THREE.MeshStandardMaterial;
  const isPainted = isLit && !isTextured(material);
  if (isLit && !isPainted) {
    material.map ??= BLANK_COLOUR;
    material.bumpMap ??= BLANK;
  } else {
    (material as THREE.MeshStandardMaterial).vertexColors = true;
    material.dithering = isPainted;
  }

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPose = uPose;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${RIG.declarations}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${RIG.rows}${RIG.normal}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${isLit ? '' : RIG.rows}${RIG.position}`);
    if (isLit) {
      // Like in three.js, shadows on the back are looked up as though from the front, unless it is see-through.
      const [chunk, normal] = material.transparent
        ? ['#include <defaultnormal_vertex>', 'transformedNormal']
        : ['#include <normal_vertex>', 'vNormal'];
      shader.vertexShader = shader.vertexShader.replace(chunk, `${chunk}\n${normal} *= facing;`);
    }
    if (isLit && !isPainted) {
      // Bumps on the front are dents in the back.
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vFacing;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacing = facing;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFacing;')
        .replace(
          '#include <normal_fragment_maps>',
          'normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), vFacing );'
        );
    }
    if (!isPainted) return;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 finish;\nvarying vec2 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFinish;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;');
  };
  material.customProgramCacheKey = () => (isPainted ? 'painted' : 'rigged');
  return material;
}

export function createMaterial(source: THREE.Material, look: Look, rig: Rig | null) {
  if (look === 'paint') return adapt(new THREE.MeshStandardMaterial(), rig);
  return adapt(look === 'glow' ? new THREE.MeshBasicMaterial() : source, rig);
}

/**
 * Collapses everything in a group into one mesh for each kind of material, as every separate mesh costs far more to
 * draw than its triangles do. The parts that move keep their own objects, which are posed as usual, but the
 * graphics card puts the triangles into place.
 */
export function batch(group: THREE.Object3D, moving: THREE.Object3D[] = []): BatchedMesh[] {
  group.updateWorldMatrix(true, true);
  const parts = [group, ...moving];
  const toPart = parts.map((part) => part.matrixWorld.clone().invert());
  const rig = moving.length ? createRig(parts) : null;

  const batches = new Map<string, { source: THREE.Mesh; look: Look; pieces: BatchPiece[] }>();
  const merged: THREE.Mesh[] = [];
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh || !object.material.visible) return;
    let part: THREE.Object3D = object;
    while (!parts.includes(part)) part = part.parent!;
    const index = parts.indexOf(part);
    const { material } = object;
    const look = getLook(material);
    const key = look === 'own' ? material.uuid : look;
    if (!batches.has(key)) batches.set(key, { source: object, look, pieces: [] });
    const piece: BatchPiece = {
      geometry: object.geometry,
      matrix: toPart[index].clone().multiply(object.matrixWorld),
      material,
      part: index,
      shadow: object.castShadow ? getShadowSide(material) : null,
      isBack: false,
    };
    const { pieces } = batches.get(key)!;
    pieces.push(piece);
    if (material.side === THREE.DoubleSide) pieces.push({ ...piece, shadow: null, isBack: true });
    merged.push(object);
  });

  const meshes = Array.from(batches.values()).map(({ source, look, pieces }) => {
    const { geometry, casters } = joinPieces(pieces, look);
    const result = createBatchedMesh(
      geometry,
      createMaterial(source.material as THREE.Material, look, rig),
      casters,
      rig
    );
    result.receiveShadow = source.receiveShadow;
    result.renderOrder = source.renderOrder;
    return result;
  });
  const geometries = new Set(merged.map(({ geometry }) => geometry));
  merged.forEach((object) => object.removeFromParent());
  geometries.forEach((geometry) => geometry.dispose());
  group.add(...meshes);
  return meshes;
}

/** For whatever is behind everything else, so that no time is spent on the pixels that end up covered. */
export function drawLast(meshes: BatchedMesh[]) {
  meshes.forEach((mesh) => (mesh.renderOrder = 0.5));
}

export function createRig(parts: THREE.Object3D[]): Rig {
  return { parts, pose: createPose(parts.length), version: 0 };
}

export function createBatchedMesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  casters: Casters,
  rig: Rig | null
) {
  const result = new THREE.Mesh(geometry, material);
  result.userData = { casters, rig };
  // Only ever moves along with its parent.
  result.matrixAutoUpdate = false;
  if (rig) {
    // Its vertices are put straight into the room, so its own position has nothing to add.
    result.matrixWorldAutoUpdate = false;
    result.frustumCulled = false;
    result.onBeforeRender = () => poseRig(rig);
  }
  return result as unknown as BatchedMesh;
}

const row = new Float32Array(12);

/** Copies where each part is to where the shaders look for it. Anything invisible is shrunk to nothing. */
export function poseRig(rig: Rig) {
  const { parts, pose } = rig;
  const data = pose.image.data as Float32Array;
  let hasMoved = false;
  for (let i = 0; i < parts.length; i++) {
    const { visible, matrixWorld } = parts[i];
    for (let to = 0; to < 12; to++) {
      row[to] = visible ? matrixWorld.elements[(to % 4) * 4 + (to >> 2)] : 0;
      if (data[i * 12 + to] === row[to]) continue;
      data[i * 12 + to] = row[to];
      hasMoved = true;
    }
  }
  if (!hasMoved) return;
  rig.version++;
  pose.needsUpdate = true;
}

function getShadowSide(material: THREE.Material) {
  const side = material.shadowSide ?? material.side;
  return side === THREE.DoubleSide ? 'both' : 'back';
}

/**
 * Writes every piece into one set of buffers. Those that cast the same kind of shadow are kept together so that they can
 * be drawn alone, and backs come first in case they can be seen through the front.
 */
export function joinPieces(pieces: BatchPiece[], look: Look) {
  const kinds = ['back', 'both', null];
  const getOrder = ({ isBack, shadow }: BatchPiece) => (isBack ? -1 : kinds.indexOf(shadow));
  const sorted = [...pieces].sort((a, b) => getOrder(a) - getOrder(b));
  const material = pieces[0].material as THREE.MeshStandardMaterial;
  const needsUv = look === 'own' && isTextured(material);
  const isPainted = !needsUv && material instanceof THREE.MeshStandardMaterial;

  let vertexCount = 0;
  let indexCount = 0;
  sorted.forEach(({ geometry }) => {
    const { count } = geometry.getAttribute('position');
    vertexCount += count;
    indexCount += geometry.index ? geometry.index.count : count;
  });
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = needsUv ? new Float32Array(vertexCount * 2) : null;
  const colours = needsUv ? null : new Float32Array(vertexCount * 3);
  const finishes = isPainted ? new Float32Array(vertexCount * 2) : null;
  const parts = pieces.some(({ part, isBack }) => part > 0 || isBack) ? new Float32Array(vertexCount) : null;
  const indices = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  const casters: Casters = { back: { start: 0, count: 0 }, both: { start: 0, count: 0 } };

  const normalMatrix = new THREE.Matrix3();
  let vertex = 0;
  let written = 0;
  sorted.forEach(({ geometry, matrix, material: own, part, shadow, isBack }) => {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const { count } = position;
    const end = vertex + count;
    positions.set(position.array, vertex * 3);
    transformPoints(positions, vertex, end, matrix);
    normals.set(normal.array, vertex * 3);
    transformNormals(normals, vertex, end, normalMatrix.getNormalMatrix(matrix));
    if (uvs) uvs.set(geometry.getAttribute('uv').array, vertex * 2);
    if (parts) parts.fill(isBack ? -part - 1 : part, vertex, end);
    if (colours) {
      const { color, vertexColors } = own as THREE.MeshStandardMaterial;
      const painted = vertexColors ? geometry.getAttribute('color').array : null;
      // Anything with its own material still has its colour multiplied in there.
      const tint = look === 'own' ? { r: 1, g: 1, b: 1 } : color;
      for (let i = 0; i < count; i++) {
        const to = (vertex + i) * 3;
        colours[to] = tint.r * (painted ? painted[i * 3] : 1);
        colours[to + 1] = tint.g * (painted ? painted[i * 3 + 1] : 1);
        colours[to + 2] = tint.b * (painted ? painted[i * 3 + 2] : 1);
      }
    }
    if (finishes) {
      const { roughness, metalness } = own as THREE.MeshStandardMaterial;
      for (let i = vertex; i < end; i++) {
        finishes[i * 2] = roughness;
        finishes[i * 2 + 1] = metalness;
      }
    }

    const start = written;
    if (geometry.index) {
      const { array } = geometry.index;
      for (let i = 0; i < array.length; i++) indices[written++] = array[i] + vertex;
    } else {
      for (let i = 0; i < count; i++) indices[written++] = vertex + i;
    }
    if (isBack) {
      for (let i = start; i < written; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
    }
    if (shadow) {
      if (casters[shadow].count === 0) casters[shadow].start = start;
      casters[shadow].count += written - start;
    }
    vertex = end;
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colours) geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  if (finishes) geometry.setAttribute('finish', new THREE.BufferAttribute(finishes, 2));
  if (parts) geometry.setAttribute('part', new THREE.BufferAttribute(parts, 1));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return { geometry, casters };
}

function transformPoints(array: Float32Array, start: number, end: number, { elements: e }: THREE.Matrix4) {
  for (let i = start * 3; i < end * 3; i += 3) {
    const [x, y, z] = [array[i], array[i + 1], array[i + 2]];
    array[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
    array[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    array[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
}

function transformNormals(array: Float32Array, start: number, end: number, { elements: e }: THREE.Matrix3) {
  for (let i = start * 3; i < end * 3; i += 3) {
    const [x, y, z] = [array[i], array[i + 1], array[i + 2]];
    const nx = e[0] * x + e[3] * y + e[6] * z;
    const ny = e[1] * x + e[4] * y + e[7] * z;
    const nz = e[2] * x + e[5] * y + e[8] * z;
    const length = Math.hypot(nx, ny, nz) || 1;
    array[i] = nx / length;
    array[i + 1] = ny / length;
    array[i + 2] = nz / length;
  }
}
