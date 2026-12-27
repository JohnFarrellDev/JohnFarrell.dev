import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import type { HeroTheme } from '@/Utilities/heroTheme';

import { createCat } from './cat';
import { createCatTree } from './catTree';
import { createChess } from './chess';
import { createDesk } from './desk';
import { ROOM } from './layout';
import { createLighting } from './lighting';
import { createMaterials } from './materials';
import { damp, lerp, shortestTurn, smoothstep } from './math';
import { createOutside } from './outside';
import { createPerson } from './person';
import { PRESS_TIME, REMOTE_DURATION, SKY_DURATION, sampleRemote } from './remoteTimeline';
import { createRoom } from './room';
import { createScreen } from './screen';

interface DioramaOptions {
  theme: HeroTheme;
  reducedMotion: boolean;
  /** Called at the moment the remote is pressed, so that the page can change along with the room. */
  onThemeShown: (theme: HeroTheme) => void;
}

export type CameraMove = 'left' | 'right' | 'up' | 'down' | 'in' | 'out';
export type Diorama = ReturnType<typeof createDiorama>;

const FIELD_OF_VIEW = 26;
const TARGET = new THREE.Vector3(ROOM.width / 2, 0.85, ROOM.depth / 2 - 0.1);
const START = { azimuth: 0.62, polar: 1.17 };
/** Below this width the text sits above the room rather than beside it. */
const WIDE_LAYOUT = 900;
/** Space (in pixels) taken up by the text above the room and the controls below it in the narrow layout. */
const STACKED_HEADER = 190;
const STACKED_FOOTER = 64;

export function createDiorama(canvas: HTMLCanvasElement, options: DioramaOptions) {
  const { reducedMotion, onThemeShown } = options;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;

  const scene = new THREE.Scene();
  const environment = new THREE.PMREMGenerator(renderer);
  const environmentMap = environment.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environmentMap;
  environment.dispose();

  const materials = createMaterials();
  const screen = createScreen();
  const room = createRoom(materials);
  const desk = createDesk(materials, screen.texture);
  const catTree = createCatTree(materials);
  const cat = createCat();
  const person = createPerson(materials);
  const outside = createOutside();
  const lighting = createLighting(scene);
  cat.group.position.copy(catTree.bed);
  catTree.group.add(cat.group);
  scene.add(room.group, desk.group, catTree.group, createChess(materials), person.group, outside.group);

  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 80);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.6;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.54;
  controls.target.copy(TARGET);
  // Vertical swipes still scroll the page on touch screens. Horizontal ones turn the room.
  canvas.style.touchAction = 'pan-y';

  let homeDistance = 9;
  /** Where the camera buttons are taking the camera, or null while it is under the pointer's control. */
  let cameraGoal: THREE.Spherical | null = null;
  controls.addEventListener('start', () => (cameraGoal = null));

  let wantedTheme = options.theme;
  let shownTheme = options.theme;
  let remoteTime: number | null = null;
  let remoteWasPressed = false;
  let sky = options.theme === 'dark' ? 1 : 0;
  let lampBrightness = sky;
  let time = 0;
  let previousFrame = 0;
  let frameRequest = 0;
  let isRunning = false;
  let refreshShadows = false;
  let frames = 0;
  let slowFrames = 0;
  let pixelRatio = Math.min(window.devicePixelRatio, 2);

  function showTheme() {
    if (shownTheme === wantedTheme) return;
    shownTheme = wantedTheme;
    onThemeShown(shownTheme);
    cat.disturb(time);
  }

  function updateRemote(delta: number) {
    if (reducedMotion) {
      showTheme();
      return sampleRemote(0);
    }
    if (remoteTime === null) {
      if (wantedTheme === shownTheme) return sampleRemote(0);
      remoteTime = 0;
      remoteWasPressed = false;
    }
    remoteTime += delta;
    if (!remoteWasPressed && remoteTime >= PRESS_TIME) {
      remoteWasPressed = true;
      showTheme();
    }
    const pose = sampleRemote(remoteTime);
    if (remoteTime >= REMOTE_DURATION) remoteTime = null;
    return pose;
  }

  function updateLight(delta: number) {
    const isDark = shownTheme === 'dark';
    const step = reducedMotion ? 1 : delta / SKY_DURATION;
    sky = isDark ? Math.min(1, sky + step) : Math.max(0, sky - step);
    lampBrightness = damp(lampBrightness, isDark ? 1 : 0, reducedMotion ? 1000 : 14, delta);

    const darkness = smoothstep(0, 1, sky);
    const sunset = Math.sin(darkness * Math.PI) ** 2;
    lighting.update(darkness, sunset, lampBrightness);
    outside.update(darkness, sunset);
    room.setLamp(lampBrightness);
    // Real screens look brighter in a dark room.
    desk.display.color.setScalar(lerp(0.88, 1, darkness));
  }

  function updateCamera(delta: number) {
    if (cameraGoal) {
      const offset = camera.position.clone().sub(controls.target);
      const current = new THREE.Spherical().setFromVector3(offset);
      const speed = reducedMotion ? 1000 : 7;
      const turn = shortestTurn(current.theta, cameraGoal.theta);
      const turned = damp(0, turn, speed, delta);
      current.theta += turned;
      current.phi = damp(current.phi, cameraGoal.phi, speed, delta);
      current.radius = damp(current.radius, cameraGoal.radius, speed, delta);
      camera.position.copy(controls.target).add(offset.setFromSpherical(current));
      const remaining =
        Math.abs(turn - turned) + Math.abs(current.phi - cameraGoal.phi) + Math.abs(current.radius - cameraGoal.radius);
      if (remaining < 0.002) cameraGoal = null;
    }
    controls.update();
    room.hideWallsFacingAway(camera.position);
  }

  /** Drops the resolution on devices that cannot keep up. */
  function watchFrameRate(delta: number) {
    if (delta > 0.034) slowFrames++;
    if (++frames < 60) return;
    if (slowFrames > 35 && pixelRatio > 1) {
      pixelRatio = Math.max(1, pixelRatio - 0.5);
      resize();
    }
    frames = 0;
    slowFrames = 0;
  }

  function render(delta: number) {
    // With reduced motion the room holds still, but the camera and light still respond.
    const idleDelta = reducedMotion ? 0 : delta;
    time += idleDelta;

    const pose = updateRemote(delta);
    const isAtKeyboard = pose.reach < 0.05 && pose.raise === 0;
    const typing = screen.update(time, idleDelta, isAtKeyboard);
    if (typing.pressed) person.pressKey();
    person.update(time, reducedMotion ? 1 : delta, !typing.isPausing, pose);
    cat.update(time, idleDelta);
    catTree.update(time);
    updateLight(delta);
    updateCamera(delta);

    // Every light redraws the whole room for its shadows, so do that at half the frame rate.
    refreshShadows = !refreshShadows;
    renderer.shadowMap.needsUpdate = refreshShadows;
    renderer.render(scene, camera);
  }

  function onFrame(now: number) {
    if (!isRunning) return;
    const elapsed = (now - previousFrame) / 1000;
    previousFrame = now;
    watchFrameRate(elapsed);
    render(Math.min(elapsed, 0.1));
    frameRequest = requestAnimationFrame(onFrame);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const isWide = width >= WIDE_LAYOUT;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Slide the picture, rather than the camera, to make space for the text.
    if (isWide) camera.setViewOffset(width, height, -width * 0.18, 0, width, height);
    else camera.setViewOffset(width, height, 0, (STACKED_FOOTER - STACKED_HEADER) / 2, width, height);
    camera.updateProjectionMatrix();

    const halfHeight = isWide ? 2.05 : (1.9 * height) / Math.max(200, height - STACKED_HEADER - STACKED_FOOTER);
    const halfWidth = 2.6;
    const usableAspect = camera.aspect * (isWide ? 0.6 : 0.98);
    const zoom = homeDistance ? camera.position.distanceTo(controls.target) / homeDistance : 1;
    homeDistance =
      Math.max(halfHeight, halfWidth / usableAspect) / Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
    controls.minDistance = homeDistance * 0.3;
    controls.maxDistance = homeDistance * 1.35;
    if (cameraGoal) cameraGoal.radius = homeDistance;
    const offset = camera.position
      .clone()
      .sub(controls.target)
      .setLength(homeDistance * zoom);
    camera.position.copy(controls.target).add(offset);
  }

  camera.position
    .copy(TARGET)
    .add(new THREE.Vector3().setFromSphericalCoords(homeDistance, START.polar, START.azimuth));
  resize();
  controls.update();
  person.update(0, 1, true, sampleRemote(0));

  return {
    /** Asks John to change the light. The room catches up once the remote has been pressed. */
    setTheme(theme: HeroTheme) {
      wantedTheme = theme;
    },
    moveCamera(move: CameraMove) {
      const goal = cameraGoal ?? new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      if (move === 'left') goal.theta -= Math.PI / 8;
      if (move === 'right') goal.theta += Math.PI / 8;
      if (move === 'up') goal.phi -= Math.PI / 14;
      if (move === 'down') goal.phi += Math.PI / 14;
      if (move === 'in') goal.radius *= 0.78;
      if (move === 'out') goal.radius /= 0.78;
      goal.phi = THREE.MathUtils.clamp(goal.phi, controls.minPolarAngle, controls.maxPolarAngle);
      goal.radius = THREE.MathUtils.clamp(goal.radius, controls.minDistance, controls.maxDistance);
      cameraGoal = goal;
    },
    resetCamera() {
      cameraGoal = new THREE.Spherical(homeDistance, START.polar, START.azimuth);
    },
    resize,
    start() {
      if (isRunning) return;
      isRunning = true;
      previousFrame = performance.now();
      frameRequest = requestAnimationFrame(onFrame);
    },
    stop() {
      isRunning = false;
      cancelAnimationFrame(frameRequest);
    },
    dispose() {
      isRunning = false;
      cancelAnimationFrame(frameRequest);
      controls.dispose();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;
        object.geometry.dispose();
        [object.material].flat().forEach(disposeMaterial);
      });
      environmentMap.dispose();
      renderer.dispose();
    },
  };
}

function disposeMaterial(material: THREE.Material) {
  Object.values(material).forEach((value) => {
    if (value instanceof THREE.Texture) value.dispose();
  });
  material.dispose();
}
