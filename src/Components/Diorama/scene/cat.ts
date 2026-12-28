import * as THREE from 'three';

import { batch } from './batch';
import { type Ring, type Vec3, deform, joint, loft, mesh } from './geometry';
import { createRandom, damp, smoothstep } from './math';
import { createOutline } from './outline';
import { createFurTexture } from './textures';

const TAIL_BEADS = 90;
const HEAD_AT: Vec3 = [0.028, 0.093, 0.165];

/** Trixie: curled up, chin on the edge of the bed, tail hanging over the side. */
export function createCat() {
  const group = new THREE.Group();
  group.scale.setScalar(1.16);
  // Short and sleek, so it shines wherever it catches the light.
  const fur = new THREE.MeshStandardMaterial({
    color: '#0e0d0f',
    roughness: 0.46,
    bumpMap: createFurTexture([3, 5]),
    bumpScale: 0.5,
  });

  const body = createBody(fur);
  const head = createHead(fur);
  const tail = createTail(fur);
  // Larger than she is, because she is small on the screen and never quite still.
  const touchArea = new THREE.Mesh(new THREE.SphereGeometry(0.24), new THREE.MeshBasicMaterial({ visible: false }));
  touchArea.position.set(0, 0.08, 0.04);
  group.add(body, head.group, createPaw(fur), tail.group, touchArea);
  // Whiskers and eyes are left out of the outline, along with anything else that is not fur.
  const [coat] = batch(group, [body, ...head.moving, ...tail.beads]);

  const random = createRandom(31);
  let awake = 0;
  let wakeUntil = 0;
  let nextWake = 7;
  let nextTwitch = 3;
  let twitchingEar = 0;
  let twitch = 0;
  let flick = 0;
  let nextFlick = 5;

  return {
    group,
    touchArea,
    outline: createOutline([coat]),
    /** Something happened in the room, such as the light being switched on. */
    disturb(time: number) {
      wakeUntil = time + 4;
      nextWake = wakeUntil + 9;
      twitch = 1;
    },
    /** `affection` rises from 0 to 1 while she is being stroked. */
    update(time: number, delta: number, affection: number) {
      const breath = Math.sin(time * 1.5);
      const purr = Math.sin(time * 70) * 0.006 * affection;
      body.scale.set(1 + breath * 0.008 + purr, 1 + breath * 0.035 + purr, 1 + breath * 0.008);

      if (time > nextWake) {
        wakeUntil = time + 3 + random() * 2;
        nextWake = wakeUntil + 9 + random() * 8;
      }
      if (time > nextTwitch) {
        twitchingEar = Math.floor(random() * 2);
        twitch = 1;
        nextTwitch = time + 3 + random() * 6;
      }
      if (time > nextFlick) {
        flick = 1;
        nextFlick = time + 5 + random() * 6;
      }
      twitch = Math.max(0, twitch - delta * 2.2);
      flick = Math.max(0, flick - delta * 0.7);

      awake = damp(awake, time < wakeUntil ? 1 : 0, 2.4, delta);
      // A slow blink while awake is how a cat says it trusts you.
      const slowBlink = smoothstep(0.75, 0.95, Math.sin(time * 1.9));
      const isBlissful = affection > 0.4;
      head.setEyes(isBlissful ? 0 : smoothstep(0.25, 0.8, awake) * (1 - slowBlink) * 0.85, isBlissful);
      // She lifts her head to be stroked and rubs it from side to side.
      const lift = Math.max(awake, affection);
      const rub = Math.sin(time * 3.2) * affection;
      head.group.position.x = HEAD_AT[0] + rub * 0.012;
      head.group.position.y = HEAD_AT[1] + lift * 0.026 + affection * 0.01 + breath * 0.0014;
      head.group.rotation.set(
        0.2 - lift * 0.2 - affection * 0.16,
        0.12 + Math.sin(time * 0.6) * 0.22 * awake * (1 - affection) + rub * 0.14,
        0.34 * (1 - lift) + Math.sin(time * 0.8) * 0.05 * awake + rub * 0.24
      );
      head.twitchEar(twitchingEar, Math.sin(twitch * Math.PI * 3) * twitch);
      tail.update(time, Math.max(Math.sin(flick * Math.PI) * 1.1, affection * 0.45));
    },
  };
}

function createBody(fur: THREE.Material) {
  // Neck, shoulders, ribs, belly, hips and rump, wound around the bed. Each has an angle in degrees, a distance from the
  // middle, a height, and how tall and wide she is there.
  const shape = [
    [82, 0.112, 0.074, 0.04, 0.04],
    [118, 0.103, 0.07, 0.06, 0.057],
    [165, 0.098, 0.073, 0.07, 0.066],
    [220, 0.097, 0.075, 0.076, 0.069],
    [280, 0.097, 0.077, 0.081, 0.071],
    [330, 0.092, 0.066, 0.07, 0.062],
    [362, 0.09, 0.048, 0.042, 0.042],
  ];
  const spline = (columns: number[]) =>
    new THREE.CatmullRomCurve3(
      shape.map((ring) => new THREE.Vector3(...columns.map((column) => ring[column]))),
      false,
      'catmullrom'
    );
  const spine = spline([0, 1, 2]);
  const girth = spline([3, 4]);
  // Going round in small steps keeps the inside of the curl from creasing.
  const rings = Array.from({ length: 25 }, (_, index): Ring => {
    const { x: degrees, y: distance, z: height } = spine.getPoint(index / 24);
    const { x: rx, y: rz } = girth.getPoint(index / 24);
    const angle = THREE.MathUtils.degToRad(degrees);
    return { at: [Math.cos(angle) * distance, height, Math.sin(angle) * distance], rx, rz };
  });
  return joint(mesh(loft(rings, { across: [0, 1, 0], radial: 40, steps: 3 }), fur));
}

function createPaw(fur: THREE.Material) {
  return mesh(
    loft([
      { at: [-0.035, 0.05, 0.1], rx: 0.024 },
      { at: [-0.05, 0.058, 0.165], rx: 0.02 },
      { at: [-0.056, 0.036, 0.212], rx: 0.016 },
      { at: [-0.058, 0.002, 0.226], rx: 0.019, rz: 0.017 },
    ]),
    fur
  );
}

function createHead(fur: THREE.Material) {
  const group = new THREE.Group();
  group.position.set(...HEAD_AT);
  group.rotation.order = 'YXZ';

  const skull = deform(new THREE.SphereGeometry(1, 30, 22), (point) => {
    const cheeks = 1 + Math.max(0, 0.3 - Math.abs(point.y + 0.25)) * 0.28;
    point.set(point.x * 0.052 * cheeks, point.y * 0.042, point.z * 0.046);
  });
  const nose = new THREE.MeshStandardMaterial({ color: '#3a2b2b', roughness: 0.4 });
  const innerEar = new THREE.MeshStandardMaterial({ color: '#2a2022', roughness: 0.9 });
  const eyelid = new THREE.MeshStandardMaterial({ color: '#4b423f', roughness: 0.8 });
  const iris = new THREE.MeshStandardMaterial({
    color: '#d6d23c',
    emissive: '#a9b31f',
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const pupil = new THREE.MeshStandardMaterial({ color: '#050505', roughness: 0.15 });
  const whisker = new THREE.MeshBasicMaterial({ color: '#8d8a86' });

  group.add(
    mesh(skull, fur),
    mesh(new THREE.SphereGeometry(1, 18, 12), fur, { position: [0, -0.014, 0.035], scale: [0.024, 0.017, 0.02] }),
    mesh(new THREE.SphereGeometry(1, 10, 8), nose, { position: [0, -0.006, 0.054], scale: [0.0052, 0.0036, 0.003] })
  );

  const ears = [-1, 1].map((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.031, 0.031, -0.002);
    ear.rotation.set(-0.08, side * 0.25, side * -0.3);
    ear.add(
      mesh(new THREE.ConeGeometry(0.0205, 0.042, 20), fur, { position: [0, 0.014, 0], scale: [1, 1, 0.45] }),
      mesh(new THREE.ConeGeometry(0.0135, 0.029, 16), innerEar, { position: [0, 0.011, 0.0052], scale: [1, 1, 0.4] })
    );
    group.add(ear);
    return { ear, rest: ear.rotation.z, side };
  });

  const eyes = [-1, 1].map((side) => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.021, 0.006, 0.0415);
    eye.rotation.y = side * 0.36;
    eye.add(
      mesh(new THREE.SphereGeometry(0.0095, 18, 12), iris, { scale: [1, 0.92, 0.45], castShadow: false }),
      mesh(new THREE.SphereGeometry(0.0046, 12, 10), pupil, {
        position: [0, 0, 0.0028],
        scale: [0.75, 1.55, 0.5],
        castShadow: false,
      })
    );
    const closed = joint(mesh(new THREE.TorusGeometry(0.0085, 0.0011, 6, 14, Math.PI), eyelid, { castShadow: false }));
    closed.position.set(side * 0.021, 0.008, 0.0425);
    closed.rotation.set(0, side * 0.36, Math.PI);
    closed.scale.set(1, 0.5, 1);
    group.add(eye, closed);

    for (let i = 0; i < 3; i++) {
      const line = mesh(new THREE.CylinderGeometry(0.0003, 0.0005, 0.045, 3), whisker, {
        position: [side * 0.038, -0.014 + i * 0.004, 0.042],
        rotation: [0, side * -0.35, side * (1.72 - i * 0.16)],
        castShadow: false,
      });
      group.add(line);
    }
    return { eye, closed };
  });

  return {
    group,
    moving: [group, ...ears.map(({ ear }) => ear), ...eyes.flatMap(({ eye, closed }) => [eye, closed])],
    /** Closed eyes curve downwards in sleep and upwards when she is happy. */
    setEyes(openness: number, isHappy: boolean) {
      eyes.forEach(({ eye, closed }) => {
        eye.scale.y = Math.max(0.02, openness);
        eye.visible = openness > 0.06;
        closed.visible = !eye.visible;
        closed.rotation.z = isHappy ? 0 : Math.PI;
      });
    },
    twitchEar(index: number, amount: number) {
      ears.forEach(({ ear, rest, side }, ear2) => {
        ear.rotation.z = rest - (ear2 === index ? amount * 0.4 * side : 0);
      });
    },
  };
}

/** The tail is a string of overlapping beads so that it can bend freely. */
function createTail(fur: THREE.Material) {
  // Longer than they are wide, which smooths out the ridges in between, but short enough not to stick out of a bend.
  const shape = new THREE.SphereGeometry(1, 14, 8).scale(1, 1.45, 1);
  // The same hairs carry on from one bead to the next.
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5);
  const beads = Array.from({ length: TAIL_BEADS }, () => joint(mesh(shape, fur)));

  const points = [
    [0.09, 0.05, 0.01],
    [0.128, 0.062, 0.07],
    [0.142, 0.068, 0.125],
    [0.155, 0.03, 0.17],
    [0.162, -0.035, 0.185],
    [0.158, -0.09, 0.194],
    [0.138, -0.128, 0.212],
    [0.112, -0.132, 0.226],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const rest = points.map((point) => point.clone());
  const curve = new THREE.CatmullRomCurve3(points);
  const up = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();

  return {
    group: joint(...beads),
    beads,
    update(time: number, flick: number) {
      points.forEach((point, index) => {
        const looseness = Math.max(0, index - 2) / 5;
        const sway = Math.sin(time * 1.1 - index * 0.55) * 0.02 + Math.sin(time * 9 - index) * 0.022 * flick;
        point.copy(rest[index]);
        point.x += sway * looseness;
        point.y += looseness * looseness * (Math.sin(time * 0.7) * 0.007 + flick * 0.035);
        point.z += looseness * looseness * flick * 0.03;
      });
      beads.forEach((bead, index) => {
        const t = index / (TAIL_BEADS - 1);
        curve.getPoint(t, bead.position);
        bead.quaternion.setFromUnitVectors(up, curve.getTangent(t, direction));
        bead.scale.setScalar(0.021 - t * 0.006);
      });
    },
  };
}
