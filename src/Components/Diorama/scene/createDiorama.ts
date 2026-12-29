import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import type { Theme } from '@/Utilities/theme';

import { batch, createSamples, drawLast } from './batch';
import { createCat } from './cat';
import { createCatTree } from './catTree';
import { createChess } from './chess';
import { type ChessStatus, createChessMatch } from './chessMatch';
import { createDesk } from './desk';
import { createEnvironment } from './environment';
import { speedUpShaders } from './fasterShaders';
import { FIELD_OF_VIEW, START, START_ZOOM, TARGET, frameBoard, frameRoom } from './framing';
import { createHearts } from './hearts';
import { CHESS_TABLE, ROOM } from './layout';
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
import { createShadows } from './shadows';
import { createWheelLatch, wheelZoomFactor } from './wheelZoom';

interface DioramaOptions {
  /** The part of the page that the room should fill. */
  stage?: HTMLElement;
  /** Asked for once the room has been built, as it could have changed by then. */
  getTheme: () => Theme;
  reducedMotion: boolean;
  /** Called at the moment the remote is pressed, so that the page can change along with the room. */
  onThemeShown: (theme: Theme) => void;
  /** Called when something that controls the light is clicked. The page answers with `setTheme`. */
  onThemeToggled: () => void;
  /** Called as a game of chess goes on, and with null once it has been left. */
  onChessChanged: (status: ChessStatus | null) => void;
}

interface Interactive {
  touchAreas: THREE.Object3D[];
  outline: ReturnType<typeof createOutline>;
  activate: () => void;
}

export type CameraMove = 'left' | 'right' | 'up' | 'down' | 'in' | 'out';
/** What the page's own buttons can reach, for anybody not using a pointer. */
export type Target = 'trixie' | 'chair' | 'chess';
export type Diorama = Awaited<ReturnType<typeof createDiorama>>;

/** A press that moves further than this (in pixels) is turning the camera rather than clicking on something. */
const CLICK_TOLERANCE = 6;
/** How long the camera and light take to come to rest, in milliseconds. */
const SETTLING_TIME = 3000;
/** Everything a visitor can do that might change something about the room. */
const INPUTS = ['pointermove', 'pointerdown', 'pointerup', 'click', 'keydown', 'wheel', 'focusin'];
const ROOM_BOUNDS = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(ROOM.width, ROOM.height, ROOM.depth));
/** The chess table with some room around it, and John on the far side. */
const GAME_BOUNDS = new THREE.Box3(
  new THREE.Vector3(0.2, 0, CHESS_TABLE.z - 0.42),
  new THREE.Vector3(CHESS_TABLE.x + 0.48, 1.3, CHESS_TABLE.z + 0.42)
);

/** Builds the room a piece at a time, so that the page can still be scrolled and clicked in the meantime. */
export async function createDiorama(canvas: HTMLCanvasElement, options: DioramaOptions) {
  const { reducedMotion, onThemeShown, onThemeToggled, onChessChanged } = options;
  speedUpShaders();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true });
  // The shadows are worked out by `createShadows`, but this is still what lets everything receive them.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  // Checking makes the browser wait for each shader instead of letting it compile in the background.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;

  let pixelRatio = Math.min(window.devicePixelRatio, 2);
  /** Clears the canvas, so it is only done when there is a need to. */
  function fitCanvas() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x === width && size.y === height && renderer.getPixelRatio() === pixelRatio) return;
    renderer.setDrawingBufferSize(width, height, pixelRatio);
  }
  // Before giving the browser anything else to do, as it would have to finish that first.
  fitCanvas();
  await takeBreath();

  const scene = new THREE.Scene();
  const environment = createEnvironment(renderer);
  scene.environment = environment.placeholder;
  await takeBreath();
  const lighting = createLighting(scene);
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 80);
  // The browser can compile the shaders in the background while the room is being built.
  const samples = createSamples();
  const outside = createOutside();
  scene.add(samples, outside.group);
  renderer.compile(scene, camera);
  // Otherwise they would only be sent once everything below is done.
  renderer.getContext().flush();
  scene.remove(samples);

  await takeBreath();
  const materials = createMaterials();
  await takeBreath();
  const screen = createScreen(renderer);
  await takeBreath();
  const room = createRoom(materials);
  await takeBreath();
  const desk = createDesk(materials, screen.texture);
  const catTree = createCatTree(materials);
  await takeBreath();
  const cat = createCat();
  await takeBreath();
  const chess = createChess(materials);
  await takeBreath();
  const person = createPerson(materials);
  await takeBreath();
  cat.group.position.copy(catTree.bed);
  const hearts = createHearts();
  const purr = createPurr();
  hearts.group.position.copy(catTree.bed);
  catTree.group.add(cat.group, hearts.group);
  const still = new THREE.Group();
  still.add(room.still, desk.still, catTree.still);
  drawLast(batch(still));
  await takeBreath();
  scene.add(still, room.group, desk.group, catTree.group, chess.group, person.group);
  scene.matrixWorldAutoUpdate = false;
  scene.updateMatrixWorld();
  const shadows = createShadows(renderer, scene, lighting.casters, room.sunBlockers);
  await takeBreath();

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

  let view: 'room' | 'board' = 'room';
  let framing = getFraming();
  const limits = { min: 0, max: Infinity };
  /** On the way between the room and the chessboard. */
  let isRefocusing = false;
  const pictureOffset = new THREE.Vector2(framing.offsetX, framing.offsetY);
  /** Where the camera buttons are taking the camera, or null while it is under the pointer's control. */
  let cameraGoal: THREE.Spherical | null = null;
  controls.addEventListener('start', () => {
    if (!isRefocusing) cameraGoal = null;
  });

  let wantedTheme = options.getTheme();
  let shownTheme = wantedTheme;
  let sky = wantedTheme === 'dark' ? 1 : 0;
  let lampBrightness = sky;
  let time = 0;
  let affection = 0;
  let isDisposed = false;
  let previousFrame = 0;
  let frameRequest = 0;
  let isRunning = false;
  /** With reduced motion there is nothing to draw until something happens, and for as long as it takes to settle. */
  let drawUntil = 0;
  let isAtDesk = true;
  let frames = 0;
  let slowFrames = 0;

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

  const match = createChessMatch({
    board: chess.board,
    reducedMotion,
    isJohnReady: routine.isAtBoard,
    onChange: onChessChanged,
  });

  function startChess() {
    highlight();
    routine.playChess(true);
    if (view !== 'board') focusOn('board');
    match.start().catch((error) => {
      console.warn('The chess game could not be loaded', error);
      leaveChess();
    });
  }

  function leaveChess() {
    if (!match.isPlaying()) return;
    keepDrawing();
    controls.enabled = true;
    canvas.style.cursor = '';
    match.leave();
    routine.playChess(false);
    focusOn('room');
  }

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
  const [lamp, remoteControl]: Interactive[] = [room.lamp, person.remote].map((control) => ({
    ...pick(control),
    activate: onThemeToggled,
  }));
  const chessTable: Interactive = { touchAreas: chess.touchAreas, outline: chess.outline, activate: startChess };
  const targets: Record<Target, Interactive> = { trixie, chair, chess: chessTable };
  // The chair does not spin with reduced motion, so it should not look as though it would.
  const interactives = [trixie, lamp, remoteControl, chessTable, ...(reducedMotion ? [] : [chair])];
  const raycaster = new THREE.Raycaster();
  const pressedAt = new THREE.Vector2();
  /** Whether the pointer went down on one of the visitor's chess pieces, which it can then drag. */
  let isPressingPiece = false;
  /** Where the mouse is on the canvas, so that what is under it stays right while the pieces and camera move. */
  let mouse: { offsetX: number; offsetY: number } | null = null;

  function aimAt({ offsetX, offsetY }: Pick<MouseEvent, 'offsetX' | 'offsetY'>) {
    const x = (offsetX / canvas.clientWidth) * 2 - 1;
    const y = 1 - (offsetY / canvas.clientHeight) * 2;
    raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
  }

  function findInteractive(event: MouseEvent) {
    aimAt(event);
    const [nearest] = raycaster.intersectObjects(interactives.flatMap(({ touchAreas }) => touchAreas));
    return interactives.find(({ touchAreas }) => touchAreas.includes(nearest?.object));
  }

  function highlight(highlighted?: Interactive) {
    interactives.forEach((interactive) => interactive.outline.setVisible(interactive === highlighted));
    canvas.style.cursor = highlighted ? 'pointer' : '';
  }

  function hoverPiece() {
    if (!match.isPlaying()) return;
    if (mouse) aimAt(mouse);
    const canClick = match.hover(mouse && raycaster.ray);
    if (!match.isHolding()) canvas.style.cursor = canClick ? 'pointer' : '';
  }

  function hasDragged({ offsetX, offsetY }: MouseEvent) {
    return Math.hypot(offsetX - pressedAt.x, offsetY - pressedAt.y) > CLICK_TOLERANCE;
  }

  function onPointerDown(event: PointerEvent) {
    if (!event.isPrimary) return;
    pressedAt.set(event.offsetX, event.offsetY);
    isPressingPiece = false;
    if (!match.isPlaying() || event.button !== 0) return;
    aimAt(event);
    isPressingPiece = match.pickUp(raycaster.ray);
    if (!isPressingPiece) return;
    // Otherwise the camera would turn along with the piece.
    controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = 'grabbing';
  }

  function onPointerUp(event: PointerEvent) {
    if (!event.isPrimary || !match.isHolding()) return;
    controls.enabled = true;
    canvas.style.cursor = '';
    aimAt(event);
    match.putDown(event.type === 'pointerup' ? raycaster.ray : null, hasDragged(event));
  }

  /** Dragging a piece should not scroll the page as well. */
  function onTouchStart(event: TouchEvent) {
    if (match.isHolding() && event.cancelable) event.preventDefault();
  }

  function onPointerMove(event: PointerEvent) {
    mouse = event.pointerType === 'touch' ? null : { offsetX: event.offsetX, offsetY: event.offsetY };
    if (match.isPlaying()) {
      aimAt(event);
      if (match.isHolding() && hasDragged(event)) match.drag(raycaster.ray);
      return;
    }
    // Fingers cannot hover, and nothing should light up while the room is being turned.
    if (event.pointerType !== 'touch' && event.buttons === 0) highlight(findInteractive(event));
  }

  function onPointerLeave() {
    mouse = null;
    if (!match.isPlaying()) highlight();
  }

  function onClick(event: MouseEvent) {
    if (hasDragged(event) || isPressingPiece) return;
    if (!match.isPlaying()) {
      findInteractive(event)?.activate();
      return;
    }
    aimAt(event);
    // Clicking well away from the game leaves it.
    if (raycaster.ray.intersectsBox(GAME_BOUNDS)) match.click(raycaster.ray);
    else leaveChess();
  }

  const isZoomingWithWheel = createWheelLatch();

  function canZoomWithWheel(event: WheelEvent) {
    // The browser is already scrolling the page, or the room is being turned.
    if (!event.cancelable || event.buttons !== 0 || event.deltaY === 0) return false;
    const { radius } = getCameraGoal();
    const hasRoomToZoom = event.deltaY < 0 ? radius > limits.min * 1.001 : radius < limits.max * 0.999;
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
  // Before OrbitControls hears about it.
  canvas.addEventListener('pointerdown', onPointerDown, { capture: true });
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  if (reducedMotion) INPUTS.forEach((input) => window.addEventListener(input, keepDrawing, { passive: true }));

  /** Where the camera is heading, or where it is if it is not being taken anywhere. */
  function getCameraGoal() {
    return cameraGoal ?? new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  }

  function zoomCamera(factor: number) {
    const goal = getCameraGoal();
    goal.radius = clamp(goal.radius * factor, limits.min, limits.max);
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
    desk.updateDisplay(lerp(0.88, 1, darkness), screen.getFlash());
  }

  function getFraming() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (view === 'board') return frameBoard(width, height);
    if (!options.stage) return frameRoom(width, height);
    const stage = options.stage.getBoundingClientRect();
    const { left, top } = canvas.getBoundingClientRect();
    return frameRoom(width, height, {
      x: stage.left - left,
      y: stage.top - top,
      width: stage.width,
      height: stage.height,
    });
  }

  function applyFraming() {
    framing = getFraming();
    const fitted = view === 'board' ? framing.distance : framing.distance / START_ZOOM;
    limits.min = fitted * (view === 'board' ? 0.55 : 0.3);
    limits.max = fitted * 1.35;
  }

  function focusOn(next: typeof view) {
    view = next;
    applyFraming();
    cameraGoal = new THREE.Spherical(framing.distance, framing.polar, framing.azimuth);
    isRefocusing = true;
  }

  /** Moves what the camera is looking at, and where that is in the picture. */
  function refocus(speed: number, delta: number) {
    const target = new THREE.Vector3(...framing.target);
    controls.target.lerp(target, damp(0, 1, speed, delta));
    pictureOffset.lerp(new THREE.Vector2(framing.offsetX, framing.offsetY), damp(0, 1, speed, delta));
    if (controls.target.distanceTo(target) < 0.002) {
      controls.target.copy(target);
      pictureOffset.set(framing.offsetX, framing.offsetY);
      isRefocusing = false;
    }
    offsetPicture();
  }

  function offsetPicture() {
    const { clientWidth: width, clientHeight: height } = canvas;
    camera.setViewOffset(width, height, pictureOffset.x, pictureOffset.y, width, height);
  }

  function updateCamera(delta: number) {
    if (cameraGoal) {
      const offset = camera.position.clone().sub(controls.target);
      const current = new THREE.Spherical().setFromVector3(offset);
      const speed = reducedMotion ? 1000 : isRefocusing ? 3.6 : 7;
      if (isRefocusing) refocus(speed, delta);
      const turn = shortestTurn(current.theta, cameraGoal.theta);
      const turned = damp(0, turn, speed, delta);
      current.theta += turned;
      current.phi = damp(current.phi, cameraGoal.phi, speed, delta);
      current.radius = damp(current.radius, cameraGoal.radius, speed, delta);
      camera.position.copy(controls.target).add(offset.setFromSpherical(current));
      const remaining =
        Math.abs(turn - turned) + Math.abs(current.phi - cameraGoal.phi) + Math.abs(current.radius - cameraGoal.radius);
      if (remaining < 0.002 && !isRefocusing) cameraGoal = null;
    }
    // Only held to the limits once it has arrived, as the room is seen from much further away than the board.
    controls.minDistance = cameraGoal ? 0 : limits.min;
    controls.maxDistance = cameraGoal ? Infinity : limits.max;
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

    const { remote, body, isAtKeyboard } = routine.update(delta, wantedTheme !== shownTheme);
    isAtDesk = isAtKeyboard;
    const typing = screen.update(time, idleDelta, isAtKeyboard);
    if (typing.pressed) person.pressKey();
    hoverPiece();
    match.update(delta);
    chess.setChair(body.atBoard);
    person.update(time, reducedMotion ? 1 : delta, isAtKeyboard && !typing.isPausing, remote, body, {
      hand: chess.board.hand,
      isThinking: match.isThinking(),
    });
    affection = damp(affection, routine.isStroking() ? 1 : 0, reducedMotion ? 1000 : 5, delta);
    cat.update(time, idleDelta, affection);
    hearts.update(idleDelta, routine.isStroking(), camera);
    catTree.update(time);
    updateLight(delta);
    updateCamera(delta);

    scene.updateMatrixWorld();
    shadows.update();
    renderer.clear();
    renderer.render(scene, camera);
  }

  function keepDrawing() {
    drawUntil = performance.now() + SETTLING_TIME;
  }

  function isAnythingHappening() {
    return wantedTheme !== shownTheme || match.isPlaying() || !isAtDesk || routine.isStroking() || cameraGoal !== null;
  }

  /** Waking a computer up can make its graphics card forget everything. three.js only sends what is not drawn there. */
  function onContextRestored() {
    scene.environment = environment.draw();
    screen.redraw();
    shadows.reset();
    keepDrawing();
  }

  function onFrame(now: number) {
    if (!isRunning) return;
    const elapsed = (now - previousFrame) / 1000;
    previousFrame = now;
    frameRequest = requestAnimationFrame(onFrame);
    if (renderer.getContext().isContextLost()) return;
    if (reducedMotion && now > drawUntil && !isAnythingHappening()) return;
    watchFrameRate(elapsed);
    render(Math.min(elapsed, 0.1));
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    fitCanvas();
    keepDrawing();
    const previousDistance = framing.distance;
    applyFraming();
    interactives.forEach(({ outline }) => outline.resize(width, height));
    chess.board.resize(width, height);
    camera.aspect = width / height;
    if (!isRefocusing) pictureOffset.set(framing.offsetX, framing.offsetY);
    offsetPicture();

    if (cameraGoal) cameraGoal.radius = framing.distance;
    if (isRefocusing) return;
    const zoom = camera.position.distanceTo(controls.target) / previousDistance;
    const offset = camera.position
      .clone()
      .sub(controls.target)
      .setLength(framing.distance * zoom);
    camera.position.copy(controls.target).add(offset);
  }

  camera.position
    .set(...TARGET)
    .add(new THREE.Vector3().setFromSphericalCoords(framing.distance, START.polar, START.azimuth));
  resize();
  controls.update();

  return {
    /** Asks John to change the light, unless nobody would see it. The room catches up once the remote has been pressed. */
    setTheme(theme: Theme) {
      wantedTheme = theme;
      if (!isRunning) showTheme();
      keepDrawing();
    },
    moveCamera(move: CameraMove) {
      keepDrawing();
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
      keepDrawing();
      cameraGoal = new THREE.Spherical(framing.distance, framing.polar, framing.azimuth);
    },
    activate(target: Target) {
      keepDrawing();
      targets[target].activate();
    },
    /** The same outline as hovering, for when one of the page's buttons has keyboard focus. */
    highlight(target: Target | null) {
      keepDrawing();
      highlight(target ? targets[target] : undefined);
    },
    leaveChess,
    restartChess: startChess,
    /** Plays from the keyboard. Returns whether the key did anything. */
    pressChessKey: (key: string) => match.isPlaying() && match.pressKey(key),
    /** Has to be done before starting. Draws the first frame, resolving once there is something to look at. */
    async prepare() {
      await Promise.all([environment.compiled, renderer.compileAsync(scene, camera), shadows.compile()]);
      if (isDisposed) return;
      scene.environment = environment.draw();
      await takeBreath();
      if (!isDisposed) render(0);
    },
    resize,
    start() {
      if (isRunning) return;
      isRunning = true;
      keepDrawing();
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
      canvas.removeEventListener('pointerdown', onPointerDown, { capture: true });
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      INPUTS.forEach((input) => window.removeEventListener(input, keepDrawing));
      purr.dispose();
      controls.dispose();
      scene.add(samples);
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;
        object.geometry.dispose();
        [object.material].flat().forEach(disposeMaterial);
      });
      shadows.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}

/** Lets the browser deal with anything the visitor has done before carrying on. */
function takeBreath() {
  return new Promise<void>((resolve) => setTimeout(resolve));
}

function pick({ touchArea, outline }: { touchArea: THREE.Object3D } & Pick<Interactive, 'outline'>) {
  return { touchAreas: [touchArea], outline };
}

function disposeMaterial(material: THREE.Material) {
  Object.values(material).forEach((value) => {
    if (value instanceof THREE.Texture) value.dispose();
  });
  material.dispose();
}
