import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import type { HeroTheme } from '@/Utilities/heroTheme';

import { createCat } from './cat';
import { createCatTree } from './catTree';
import { createChess } from './chess';
import { createDesk } from './desk';
import { FIELD_OF_VIEW, START, TARGET, frameRoom } from './framing';
import { createHearts } from './hearts';
import { ROOM } from './layout';
import { createLightSwitch } from './lightSwitch';
import { createLighting } from './lighting';
import { createMaterials } from './materials';
import { clamp, damp, lerp, shortestTurn, smoothstep } from './math';
import type { createOutline } from './outline';
import { createOutside } from './outside';
import { createPerson } from './person';
import { createPurr } from './purr';
import { SKY_DURATION } from './remoteTimeline';
import { createRoom } from './room';
import { createRoutine } from './routine';
import { createScreen } from './screen';
import { createWheelLatch, wheelZoomFactor } from './wheelZoom';

interface DioramaOptions {
  theme: HeroTheme;
  reducedMotion: boolean;
  /** Called at the moment the remote is pressed, so that the page can change along with the room. */
  onThemeShown: (theme: HeroTheme) => void;
  /** Called when something that controls the light is clicked. The page answers with `setTheme`. */
  onThemeToggled: () => void;
}

interface Interactive {
  touchArea: THREE.Object3D;
  outline: ReturnType<typeof createOutline>;
  activate: () => void;
}

export type CameraMove = 'left' | 'right' | 'up' | 'down' | 'in' | 'out';
/** What the page's own buttons can reach, for anybody not using a pointer. */
export type Target = 'trixie' | 'chair';
export type Diorama = ReturnType<typeof createDiorama>;

/** A press that moves further than this (in pixels) is turning the camera rather than clicking on something. */
const CLICK_TOLERANCE = 6;
const ROOM_BOUNDS = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(ROOM.width, ROOM.height, ROOM.depth));

export function createDiorama(canvas: HTMLCanvasElement, options: DioramaOptions) {
  const { reducedMotion, onThemeShown, onThemeToggled } = options;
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
  const lightSwitch = createLightSwitch();
  const lighting = createLighting(scene);
  cat.group.position.copy(catTree.bed);
  const hearts = createHearts();
  const purr = createPurr();
  hearts.group.position.copy(catTree.bed);
  catTree.group.add(cat.group, hearts.group);
  scene.add(room.group, desk.group, catTree.group, createChess(materials), person.group, outside.group);
  room.backWall.add(lightSwitch.group);

  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 80);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.6;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.54;
  controls.target.set(...TARGET);
  // Vertical swipes still scroll the page on touch screens. Horizontal ones turn the room.
  canvas.style.touchAction = 'pan-y';

  let homeDistance = 9;
  /** Where the camera buttons are taking the camera, or null while it is under the pointer's control. */
  let cameraGoal: THREE.Spherical | null = null;
  controls.addEventListener('start', () => (cameraGoal = null));

  let wantedTheme = options.theme;
  let shownTheme = options.theme;
  let sky = options.theme === 'dark' ? 1 : 0;
  let lampBrightness = sky;
  let time = 0;
  let affection = 0;
  let isDisposed = false;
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

  const routine = createRoutine({
    reducedMotion,
    onRemotePressed: showTheme,
    onStrokeStart: purr.play,
    onStrokeEnd: purr.fadeOut,
  });

  /** Everything in the room that responds to being clicked. */
  const trixie: Interactive = {
    ...pick(cat),
    activate() {
      purr.prepare();
      routine.strokeTrixie();
      // She looks up as soon as she is called, which also shows that the click did something.
      cat.disturb(time);
    },
  };
  const chair: Interactive = { ...pick(person.chair), activate: routine.spinChair };
  const [wallSwitch, lamp, remoteControl]: Interactive[] = [lightSwitch, room.lamp, person.remote].map((control) => ({
    ...pick(control),
    activate: onThemeToggled,
  }));
  const targets: Record<Target, Interactive> = { trixie, chair };
  // The chair does not spin with reduced motion, so it should not look as though it would.
  const interactives = [trixie, wallSwitch, lamp, remoteControl, ...(reducedMotion ? [] : [chair])];
  const raycaster = new THREE.Raycaster();
  const pressedAt = new THREE.Vector2();

  function aimAt({ offsetX, offsetY }: MouseEvent) {
    const x = (offsetX / canvas.clientWidth) * 2 - 1;
    const y = 1 - (offsetY / canvas.clientHeight) * 2;
    raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
  }

  function findInteractive(event: MouseEvent) {
    aimAt(event);
    // The light switch disappears along with its wall.
    const reachable = room.backWall.visible ? interactives : interactives.filter((it) => it !== wallSwitch);
    const [nearest] = raycaster.intersectObjects(reachable.map(({ touchArea }) => touchArea));
    return interactives.find(({ touchArea }) => touchArea === nearest?.object);
  }

  function highlight(highlighted?: Interactive) {
    interactives.forEach((interactive) => interactive.outline.setVisible(interactive === highlighted));
    canvas.style.cursor = highlighted ? 'pointer' : '';
  }

  function onPointerDown(event: PointerEvent) {
    pressedAt.set(event.offsetX, event.offsetY);
  }

  function onPointerMove(event: PointerEvent) {
    // Fingers cannot hover, and nothing should light up while the room is being turned.
    if (event.pointerType !== 'touch' && event.buttons === 0) highlight(findInteractive(event));
  }

  function onPointerLeave() {
    highlight();
  }

  function onClick(event: MouseEvent) {
    const moved = Math.hypot(event.offsetX - pressedAt.x, event.offsetY - pressedAt.y);
    if (moved <= CLICK_TOLERANCE) findInteractive(event)?.activate();
  }

  const isZoomingWithWheel = createWheelLatch();

  function canZoomWithWheel(event: WheelEvent) {
    // The browser is already scrolling the page, or the room is being turned.
    if (!event.cancelable || event.buttons !== 0 || event.deltaY === 0) return false;
    const { radius } = getCameraGoal();
    const hasRoomToZoom =
      event.deltaY < 0 ? radius > controls.minDistance * 1.001 : radius < controls.maxDistance * 0.999;
    if (!hasRoomToZoom) return false;
    aimAt(event);
    return raycaster.ray.intersectsBox(ROOM_BOUNDS);
  }

  /** Scrolling zooms while the pointer is over the room. Everywhere else, and once fully zoomed, it moves the page. */
  function onWheel(event: WheelEvent) {
    // OrbitControls would zoom wherever the pointer is.
    event.stopImmediatePropagation();
    if (!isRunning) return;
    // Pinching a trackpad sets ctrlKey. Left alone it would magnify the whole page.
    const isZooming = event.ctrlKey || isZoomingWithWheel(event.timeStamp, () => canZoomWithWheel(event));
    if (!isZooming || !event.cancelable) return;
    event.preventDefault();
    zoomCamera(wheelZoomFactor(event));
  }

  canvas.addEventListener('wheel', onWheel, { capture: true, passive: false });
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('click', onClick);

  /** Where the camera is heading, or where it is if it is not being taken anywhere. */
  function getCameraGoal() {
    return cameraGoal ?? new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  }

  function zoomCamera(factor: number) {
    const goal = getCameraGoal();
    goal.radius = clamp(goal.radius * factor, controls.minDistance, controls.maxDistance);
    cameraGoal = goal;
  }

  function updateLight(delta: number) {
    const isDark = shownTheme === 'dark';
    const step = reducedMotion ? 1 : delta / SKY_DURATION;
    sky = isDark ? Math.min(1, sky + step) : Math.max(0, sky - step);
    lampBrightness = damp(lampBrightness, isDark ? 1 : 0, reducedMotion ? 1000 : 14, delta);

    const darkness = smoothstep(0, 1, sky);
    const sunset = Math.sin(darkness * Math.PI) ** 2;
    lighting.update(darkness, sunset, lampBrightness);
    outside.update(time, darkness, sunset);
    room.lamp.setBrightness(lampBrightness);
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

    lightSwitch.setOn(wantedTheme === 'dark');
    const { remote, body, isAtKeyboard } = routine.update(delta, wantedTheme !== shownTheme);
    const typing = screen.update(time, idleDelta, isAtKeyboard);
    if (typing.pressed) person.pressKey();
    person.update(time, reducedMotion ? 1 : delta, isAtKeyboard && !typing.isPausing, remote, body);
    affection = damp(affection, routine.isStroking() ? 1 : 0, reducedMotion ? 1000 : 5, delta);
    cat.update(time, idleDelta, affection);
    hearts.update(idleDelta, routine.isStroking(), camera);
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
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    const { distance, offsetX, offsetY } = frameRoom(width, height);
    interactives.forEach(({ outline }) => outline.resize(width, height));
    camera.aspect = width / height;
    camera.setViewOffset(width, height, offsetX, offsetY, width, height);

    const zoom = camera.position.distanceTo(controls.target) / homeDistance;
    homeDistance = distance;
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
    .set(...TARGET)
    .add(new THREE.Vector3().setFromSphericalCoords(homeDistance, START.polar, START.azimuth));
  resize();
  controls.update();

  return {
    /** Asks John to change the light. The room catches up once the remote has been pressed. */
    setTheme(theme: HeroTheme) {
      wantedTheme = theme;
    },
    moveCamera(move: CameraMove) {
      if (move === 'in') return zoomCamera(0.78);
      if (move === 'out') return zoomCamera(1 / 0.78);
      const goal = getCameraGoal();
      if (move === 'left') goal.theta -= Math.PI / 8;
      if (move === 'right') goal.theta += Math.PI / 8;
      if (move === 'up') goal.phi -= Math.PI / 14;
      if (move === 'down') goal.phi += Math.PI / 14;
      goal.phi = clamp(goal.phi, controls.minPolarAngle, controls.maxPolarAngle);
      cameraGoal = goal;
    },
    resetCamera() {
      cameraGoal = new THREE.Spherical(homeDistance, START.polar, START.azimuth);
    },
    activate(target: Target) {
      targets[target].activate();
    },
    /** The same outline as hovering, for when one of the page's buttons has keyboard focus. */
    highlight(target: Target | null) {
      highlight(target ? targets[target] : undefined);
    },
    /** Draws the first frame, resolving once there is something to look at. */
    async prepare() {
      await renderer.compileAsync(scene, camera);
      if (!isDisposed) render(0);
    },
    resize,
    start() {
      if (isRunning) return;
      isRunning = true;
      if (routine.isStroking()) purr.play();
      previousFrame = performance.now();
      frameRequest = requestAnimationFrame(onFrame);
    },
    stop() {
      isRunning = false;
      purr.fadeOut();
      cancelAnimationFrame(frameRequest);
    },
    dispose() {
      isDisposed = true;
      isRunning = false;
      cancelAnimationFrame(frameRequest);
      canvas.removeEventListener('wheel', onWheel, { capture: true });
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
      purr.dispose();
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

function pick({ touchArea, outline }: Pick<Interactive, 'touchArea' | 'outline'>) {
  return { touchArea, outline };
}

function disposeMaterial(material: THREE.Material) {
  Object.values(material).forEach((value) => {
    if (value instanceof THREE.Texture) value.dispose();
  });
  material.dispose();
}
