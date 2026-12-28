import * as THREE from 'three';

import { type BatchedMesh, RIG, type Rig, poseRig } from './batch';

type ShadowLight = THREE.DirectionalLight | THREE.SpotLight;

/** How many updates something has to hold still for before its shadow is kept rather than drawn every time. */
const SETTLES_AFTER = 20;

const vertexShader = /* glsl */ `
  #ifdef RIGGED
    ${RIG.declarations}
  #endif
  void main() {
    vec3 transformed = position;
    #ifdef RIGGED
      ${RIG.rows}
      ${RIG.position}
    #endif
    vec4 local = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * local;
  }
`;

interface Caster {
  source: THREE.Mesh;
  /** Stand-ins that only have what a shadow needs, one for each side that casts it. */
  copies: THREE.Mesh[];
  geometry: THREE.BufferGeometry | null;
  rig: Rig | null;
  /** Where it was in the last update. */
  previous: Float32Array;
  version: number;
  isShown: boolean;
  isMoving: boolean;
  stillFor: number;
}

interface LightState {
  light: ShadowLight;
  /** The shadows that are used to light the room. */
  map: THREE.WebGLRenderTarget;
  /** The shadows of everything that is holding still. */
  settled: THREE.WebGLRenderTarget;
  isStale: boolean;
  isEmpty: boolean;
  previous: THREE.Matrix4;
}

/**
 * Draws the shadow maps instead of three.js, which would draw the whole room for every light every time. Most of the room
 * never moves, so its shadows are drawn once and copied, and only what has moved is added on top.
 */
export function createShadows(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  lights: ShadowLight[],
  /** Things that are only there to cast a shadow, so are not part of the scene. */
  unseen: THREE.Mesh[]
) {
  const stage = new THREE.Scene();
  stage.matrixWorldAutoUpdate = false;
  const materials: THREE.Material[] = [];
  const casters: Caster[] = [];

  function createMaterial(side: THREE.Side, rig: Rig | null) {
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: 'void main() {}',
      side,
      colorWrite: false,
      defines: rig ? { RIGGED: '', ...rig.defines } : {},
      uniforms: rig ? { uParts: rig.uParts } : {},
    });
    materials.push(material);
    return material;
  }

  const plain = { back: createMaterial(THREE.BackSide, null), both: createMaterial(THREE.DoubleSide, null) };

  function addCaster(source: THREE.Mesh) {
    const { casters: ranges, rig = null } = source.userData as Partial<BatchedMesh['userData']>;
    const sides = (['back', 'both'] as const).filter((side) => !ranges || ranges[side].count > 0);
    const copies = (ranges ? sides : [getSide(source)]).map((side) => {
      const material = rig ? createMaterial(side === 'back' ? THREE.BackSide : THREE.DoubleSide, rig) : plain[side];
      let copy = new THREE.Mesh(new THREE.BufferGeometry(), material);
      if (source instanceof THREE.InstancedMesh) {
        const instanced = new THREE.InstancedMesh(copy.geometry, material, 0);
        instanced.instanceMatrix = source.instanceMatrix;
        instanced.count = source.count;
        copy = instanced;
      }
      copy.userData = { side };
      copy.matrixWorld = source.matrixWorld;
      copy.matrixAutoUpdate = false;
      copy.matrixWorldAutoUpdate = false;
      copy.frustumCulled = false;
      stage.add(copy);
      return copy;
    });
    if (copies.length === 0) return;
    const previous = new Float32Array(rig ? rig.uParts.value.length : 16);
    const caster = { source, copies, geometry: null, rig, previous, version: 0, isShown: true, isMoving: false };
    casters.push({ ...caster, stillFor: 0 });
  }

  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object.userData.casters || (object instanceof THREE.InstancedMesh && object.castShadow)) addCaster(object);
  });
  unseen.forEach((mesh) => {
    mesh.updateMatrixWorld();
    addCaster(mesh);
  });

  const states: LightState[] = lights.map((light) => {
    const map = createShadowMap(light.shadow.mapSize);
    light.shadow.map = map;
    light.shadow.camera.updateProjectionMatrix();
    return {
      light,
      map,
      settled: createShadowMap(light.shadow.mapSize),
      isStale: true,
      isEmpty: true,
      previous: new THREE.Matrix4(),
    };
  });

  /** Shares the geometry of the original, so nothing is sent to the graphics card twice. */
  function shareGeometry(caster: Caster) {
    const { geometry } = caster.source;
    if (caster.geometry === geometry) return;
    caster.geometry = geometry;
    const { casters: ranges } = caster.source.userData as Partial<BatchedMesh['userData']>;
    caster.copies.forEach((copy) => {
      const shared = new THREE.BufferGeometry();
      shared.setAttribute('position', geometry.getAttribute('position'));
      if (geometry.hasAttribute('part')) shared.setAttribute('part', geometry.getAttribute('part'));
      shared.setIndex(geometry.index);
      const range = ranges?.[copy.userData.side as 'back' | 'both'];
      if (range) shared.setDrawRange(range.start, range.count);
      copy.geometry = shared;
    });
  }

  function hasMoved({ source, rig, previous }: Caster) {
    if (rig) poseRig(rig);
    const current = rig ? rig.uParts.value : source.matrixWorld.elements;
    const length = rig ? rig.parts.length * 12 : 16;
    let isDifferent = false;
    for (let i = 0; i < length; i++) {
      // Both are stored with the same precision, or they would never be equal.
      const value = Math.fround(current[i]);
      if (previous[i] === value) continue;
      previous[i] = value;
      isDifferent = true;
    }
    return isDifferent;
  }

  function findMoving() {
    let hasSettledChanged = false;
    casters.forEach((caster) => {
      const { source } = caster;
      const isNew = caster.geometry !== source.geometry;
      const version = source instanceof THREE.InstancedMesh ? source.instanceMatrix.version : 0;
      const isShown = isVisible(source);
      const isDifferent = hasMoved(caster) || version !== caster.version;
      if (isNew) shareGeometry(caster);
      if (isShown !== caster.isShown || (isNew && !caster.isMoving)) hasSettledChanged = true;
      Object.assign(caster, { version, isShown });

      caster.stillFor = isDifferent ? 0 : caster.stillFor + 1;
      const isMoving = !isNew && (isDifferent || (caster.isMoving && caster.stillFor < SETTLES_AFTER));
      if (isMoving !== caster.isMoving) hasSettledChanged = true;
      caster.isMoving = isMoving;
    });
    if (hasSettledChanged) states.forEach((state) => (state.isStale = true));
  }

  function draw(target: THREE.WebGLRenderTarget, camera: THREE.Camera, belongs: (caster: Caster) => boolean) {
    casters.forEach((caster) => caster.copies.forEach((copy) => (copy.visible = caster.isShown && belongs(caster))));
    renderer.setRenderTarget(target);
    renderer.render(stage, camera);
  }

  function clearDepth(target: THREE.WebGLRenderTarget) {
    renderer.setRenderTarget(target);
    renderer.clear(false, true, false);
  }

  function drawShadow(state: LightState) {
    const { light, map, settled, previous } = state;
    const { shadow } = light;
    // The two kinds of shadow each want their own kind of light, which they always have.
    (shadow as THREE.LightShadow).updateMatrices(light);
    if (!previous.equals(shadow.matrix)) {
      previous.copy(shadow.matrix);
      // Everything's shadow moves along with the light, so there is nothing worth keeping.
      state.isStale = true;
      state.isEmpty = false;
      clearDepth(map);
      draw(map, shadow.camera, () => true);
      return;
    }
    const isAnythingMoving = casters.some(({ isMoving, isShown }) => isMoving && isShown);
    if (!isAnythingMoving && !state.isStale && !state.isEmpty) return;
    if (state.isStale) {
      clearDepth(settled);
      draw(settled, shadow.camera, ({ isMoving }) => !isMoving);
      state.isStale = false;
    }
    renderer.copyTextureToTexture(settled.depthTexture!, map.depthTexture!);
    if (isAnythingMoving) draw(map, shadow.camera, ({ isMoving }) => isMoving);
    // With nothing left on top, the copy will do until something moves.
    state.isEmpty = isAnythingMoving;
  }

  // The shaders expect all of them to exist, even while a light is still off.
  states.forEach(({ map }) => clearDepth(map));
  renderer.setRenderTarget(null);

  return {
    stage,
    /** Expects everything to be in its place already. */
    update() {
      findMoving();
      // There is no need to work out the shadows of a light that is off.
      states.filter(({ light }) => light.intensity > 0.01).forEach(drawShadow);
      renderer.setRenderTarget(null);
    },
    dispose() {
      casters.forEach(({ copies }) => copies.forEach(({ geometry }) => geometry.dispose()));
      unseen.forEach(({ geometry }) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      states.forEach(({ map, settled }) => [map, settled].forEach(disposeShadowMap));
    },
  };
}

function getSide({ material }: THREE.Mesh): 'back' | 'both' {
  const { side, shadowSide } = material as THREE.Material;
  return (shadowSide ?? side) === THREE.DoubleSide ? 'both' : 'back';
}

function isVisible(object: THREE.Object3D | null) {
  for (let current = object; current; current = current.parent) if (!current.visible) return false;
  return true;
}

/** What three.js would create for itself, except that the picture nobody looks at takes up less memory. */
function createShadowMap({ x, y }: THREE.Vector2) {
  const map = new THREE.WebGLRenderTarget(x, y, { format: THREE.RedFormat });
  const depth = new THREE.DepthTexture(x, y, THREE.UnsignedIntType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = THREE.LinearFilter;
  depth.magFilter = THREE.LinearFilter;
  map.depthTexture = depth;
  return map;
}

function disposeShadowMap(map: THREE.WebGLRenderTarget) {
  map.depthTexture?.dispose();
  map.dispose();
}
