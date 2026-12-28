import * as THREE from 'three';

import { AT_REST, type BatchedMesh, RIG, type Rig, poseRig } from './batch';
import { glsl } from './glsl';

type ShadowLight = THREE.DirectionalLight | THREE.SpotLight;

/** How many updates something has to hold still for before its shadow is kept rather than drawn every time. */
const SETTLES_AFTER = 40;

const vertexShader = glsl`
  ${RIG.declarations}
  void main() {
    vec3 transformed = position;
    ${RIG.rows}
    ${RIG.position}
    gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
  }
`;

interface Caster {
  source: THREE.Mesh;
  /** Stand-ins that only have what a shadow needs, one for each side that casts it. */
  copies: THREE.Mesh[];
  geometry: THREE.BufferGeometry | null;
  rig: Rig | null;
  /** Where it was in the last update. */
  previous: THREE.Matrix4;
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
      uniforms: { uPose: { value: rig?.pose ?? AT_REST } },
    });
    materials.push(material);
    return material;
  }

  const plain = { back: createMaterial(THREE.BackSide, null), both: createMaterial(THREE.DoubleSide, null) };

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

  function addCaster(source: THREE.Mesh) {
    const { casters: ranges, rig = null } = source.userData as Partial<BatchedMesh['userData']>;
    const sides = (['back', 'both'] as const).filter((side) => !ranges || ranges[side].count > 0);
    const copies = (ranges ? sides : [getSide(source)]).map((side) => {
      const material = rig ? createMaterial(side === 'back' ? THREE.BackSide : THREE.DoubleSide, rig) : plain[side];
      const copy = new THREE.Mesh(new THREE.BufferGeometry(), material);
      copy.userData = { side };
      copy.matrixWorld = source.matrixWorld;
      copy.matrixAutoUpdate = false;
      copy.matrixWorldAutoUpdate = false;
      copy.frustumCulled = false;
      stage.add(copy);
      return copy;
    });
    if (copies.length === 0) return;
    const caster: Caster = {
      source,
      copies,
      geometry: null,
      rig,
      previous: new THREE.Matrix4(),
      version: 0,
      isShown: true,
      isMoving: false,
      stillFor: 0,
    };
    shareGeometry(caster);
    casters.push(caster);
  }

  scene.traverse((object) => {
    if (object instanceof THREE.Mesh && object.userData.casters) addCaster(object);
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

  function hasMoved(caster: Caster) {
    const { source, rig, previous, version } = caster;
    if (rig) {
      poseRig(rig);
      caster.version = rig.version;
      return caster.version !== version;
    }
    if (previous.equals(source.matrixWorld)) return false;
    previous.copy(source.matrixWorld);
    return true;
  }

  function findMoving() {
    let hasSettledChanged = false;
    casters.forEach((caster) => {
      const { source } = caster;
      const isNew = caster.geometry !== source.geometry;
      const isShown = isVisible(source);
      const isDifferent = hasMoved(caster);
      if (isNew) shareGeometry(caster);
      if (isShown !== caster.isShown || (isNew && !caster.isMoving)) hasSettledChanged = true;
      caster.isShown = isShown;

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

  let turn = 0;

  // The shaders expect all of them to exist, even while a light is still off.
  states.forEach(({ map }) => clearDepth(map));
  renderer.setRenderTarget(null);

  return {
    /** Gets the shaders ready ahead of the first update. */
    compile() {
      renderer.setRenderTarget(states[0].map);
      const compiling = renderer.compileAsync(stage, lights[0].shadow.camera);
      renderer.setRenderTarget(null);
      return compiling;
    },
    /**
     * Expects everything to be in its place already. The lights take turns, as shadows are too soft for anybody to notice
     * that they move at half the frame rate.
     */
    update() {
      findMoving();
      states.forEach((state, index) => {
        const isItsTurn = turn === 0 || index % 2 === turn % 2;
        // There is no need to work out the shadows of a light that is off.
        if (isItsTurn && state.light.intensity > 0.01) drawShadow(state);
      });
      turn++;
      renderer.setRenderTarget(null);
    },
    /** Draws all of them again, for when the graphics card has forgotten them. */
    reset() {
      turn = 0;
      // Nothing has a matrix like this, so every light will seem to have moved.
      states.forEach(({ previous }) => previous.elements.fill(NaN));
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
