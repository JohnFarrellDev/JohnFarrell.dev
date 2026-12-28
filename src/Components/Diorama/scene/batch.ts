import * as THREE from 'three';

/** Room for the parts is added this many at a time, so that batches of a similar size can share their shaders. */
const PART_STEP = 8;

/** Where the triangles that cast shadows are in the index of a batch, by which of their sides cast them. */
export interface Casters {
  back: { start: number; count: number };
  both: { start: number; count: number };
}

export interface Rig {
  parts: THREE.Object3D[];
  /** The top three rows of each part's matrix, which is all of it that ever changes. */
  uParts: { value: Float32Array };
  /** Every material that uses the rig needs these. */
  defines: { RIG_ROWS: number };
}

export type BatchedMesh = THREE.Mesh & { userData: { casters: Casters; rig: Rig | null } };

export interface BatchPiece {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  material: THREE.Material;
  part: number;
  shadow: 'back' | 'both' | null;
}

const RIG_DECLARATIONS = /* glsl */ `
  attribute float part;
  uniform vec4 uParts[RIG_ROWS];
`;
const RIG_ROWS = /* glsl */ `
  int row = int(part) * 3;
  vec4 rowX = uParts[row];
  vec4 rowY = uParts[row + 1];
  vec4 rowZ = uParts[row + 2];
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

/** Paint has no texture, so its colour and finish can be stored with every vertex and one material can draw all of it. */
function isPaint(material: THREE.Material): material is THREE.MeshStandardMaterial {
  return (
    material instanceof THREE.MeshStandardMaterial &&
    !material.map &&
    !material.bumpMap &&
    !material.transparent &&
    !material.dithering &&
    material.emissive.getHex() === 0
  );
}

function isPlainGlow(material: THREE.Material): material is THREE.MeshBasicMaterial {
  return (
    material instanceof THREE.MeshBasicMaterial && !material.map && !material.transparent && !material.userData.changes
  );
}

type Look = 'paint' | 'glow' | 'own';

function getLook(material: THREE.Material): Look {
  if (isPaint(material)) return 'paint';
  return isPlainGlow(material) ? 'glow' : 'own';
}

/** Teaches one of three's materials about moving parts and painted vertices. */
function adapt(material: THREE.Material, isPainted: boolean, rig: Rig | null) {
  if (rig) material.defines = { ...material.defines, ...rig.defines };
  material.onBeforeCompile = (shader) => {
    if (rig) {
      shader.uniforms.uParts = rig.uParts;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${RIG.declarations}`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${RIG.rows}${RIG.normal}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${material instanceof THREE.MeshBasicMaterial ? RIG.rows : ''}${RIG.position}`
        );
    }
    if (isPainted) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 finish;\nvarying vec2 vFinish;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFinish;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;');
    }
  };
  material.customProgramCacheKey = () => `${isPainted ? 'painted' : ''} ${rig ? 'rigged' : ''}`;
  return material;
}

export function createMaterial(source: THREE.Material, look: Look, rig: Rig | null) {
  const { side } = source;
  if (look === 'paint') {
    return adapt(new THREE.MeshStandardMaterial({ side, vertexColors: true }), true, rig);
  }
  if (look === 'glow') return adapt(new THREE.MeshBasicMaterial({ side, vertexColors: true }), false, rig);
  return rig ? adapt(source, false, rig) : source;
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
    const key = look === 'own' ? material.uuid : look + material.side;
    if (!batches.has(key)) batches.set(key, { source: object, look, pieces: [] });
    batches.get(key)!.pieces.push({
      geometry: object.geometry,
      matrix: toPart[index].clone().multiply(object.matrixWorld),
      material,
      part: index,
      shadow: object.castShadow ? getShadowSide(material) : null,
    });
    merged.push(object);
  });

  const meshes = Array.from(batches.values()).map(({ source, look, pieces }) => {
    const { geometry, casters } = joinPieces(pieces, look, rig !== null);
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
  const rows = Math.ceil(parts.length / PART_STEP) * PART_STEP * 3;
  return { parts, uParts: { value: new Float32Array(rows * 4) }, defines: { RIG_ROWS: rows } };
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

/** Copies where each part is to where the shaders look for it. Anything invisible is shrunk to nothing. */
export function poseRig({ parts, uParts }: Rig) {
  const rows = uParts.value;
  for (let i = 0; i < parts.length; i++) {
    const { visible, matrixWorld } = parts[i];
    const { elements } = matrixWorld;
    const at = i * 12;
    if (!visible) {
      rows.fill(0, at, at + 12);
      continue;
    }
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 4; column++) rows[at + row * 4 + column] = elements[column * 4 + row];
    }
  }
}

function getShadowSide(material: THREE.Material) {
  const side = material.shadowSide ?? material.side;
  return side === THREE.DoubleSide ? 'both' : 'back';
}

/** Writes every piece into one set of buffers, with those that cast shadows first so that they can be drawn alone. */
export function joinPieces(pieces: BatchPiece[], look: Look, isRigged: boolean) {
  const order = { back: 0, both: 1, none: 2 };
  const sorted = [...pieces].sort((a, b) => order[a.shadow ?? 'none'] - order[b.shadow ?? 'none']);
  const material = pieces[0].material as THREE.MeshStandardMaterial;
  const needsUv = look === 'own' && Boolean(material.map || material.bumpMap);
  const needsColour = look !== 'own' || material.vertexColors;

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
  const colours = needsColour ? new Float32Array(vertexCount * 3) : null;
  const finishes = look === 'paint' ? new Float32Array(vertexCount * 2) : null;
  const parts = isRigged ? new Float32Array(vertexCount) : null;
  const indices = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  const casters: Casters = { back: { start: 0, count: 0 }, both: { start: 0, count: 0 } };

  const normalMatrix = new THREE.Matrix3();
  let vertex = 0;
  let written = 0;
  sorted.forEach(({ geometry, matrix, material: own, part, shadow }) => {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const { count } = position;
    const end = vertex + count;
    positions.set(position.array, vertex * 3);
    transformPoints(positions, vertex, end, matrix);
    normals.set(normal.array, vertex * 3);
    transformNormals(normals, vertex, end, normalMatrix.getNormalMatrix(matrix));
    if (uvs) uvs.set(geometry.getAttribute('uv').array, vertex * 2);
    if (parts) parts.fill(part, vertex, end);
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
