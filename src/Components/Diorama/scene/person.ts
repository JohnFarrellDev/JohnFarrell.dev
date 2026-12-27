import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { type Vec3, bar, cylinder, deform, loft, mergeStatic, mesh, roundedBox } from './geometry';
import { CHAIR, LAMP, REMOTE } from './layout';
import type { Materials } from './materials';
import { createRandom, damp, lerp, smoothstep } from './math';
import type { RemotePose } from './remoteTimeline';
import { createFuzzTexture } from './textures';

/*
 * Everything here is relative to the floor beneath the chair, facing the desk (-z).
 */
const HIP: Vec3 = [0, 0.5, 0.03];
const SHOULDER: Vec3 = [0.166, 0.468, -0.005];
const UPPER_ARM = 0.27;
const FOREARM = 0.25;
const HEAD_SCALE = 1.14;

const REMOTE_ON_DESK = new THREE.Vector3(REMOTE.x - CHAIR.x, REMOTE.y, REMOTE.z - CHAIR.z);
const REACH_WRIST = REMOTE_ON_DESK.clone().add(new THREE.Vector3(-0.03, 0.045, 0.075));
const AIM_WRIST = new THREE.Vector3(0.47, 1.27, -0.04);
const LAMP_TARGET = new THREE.Vector3(LAMP.x - CHAIR.x, LAMP.y, LAMP.z - CHAIR.z);

export function createPerson(materials: Materials) {
  const group = new THREE.Group();
  group.position.set(CHAIR.x, 0, CHAIR.z);

  const cloth = {
    hoodie: new THREE.MeshStandardMaterial({
      color: '#a0947a',
      roughness: 0.95,
      bumpMap: createFuzzTexture([4, 4], 11),
      bumpScale: 0.6,
    }),
    ribbing: new THREE.MeshStandardMaterial({ color: '#8c8169', roughness: 1 }),
    jeans: new THREE.MeshStandardMaterial({ color: '#1f2536', roughness: 0.9 }),
    slippers: new THREE.MeshStandardMaterial({ color: '#4a4b4d', roughness: 1 }),
    tshirt: new THREE.MeshStandardMaterial({ color: '#2c5f96', roughness: 0.9 }),
    skin: new THREE.MeshStandardMaterial({ color: '#e6b496', roughness: 0.65 }),
  };

  group.add(createChair(materials), createLegs(cloth, materials));

  const torso = createTorso(cloth, materials);
  torso.position.set(...HIP);
  const head = createHead(cloth.skin, materials);
  head.group.position.set(0, 0.725, -0.035);
  torso.add(head.group);
  group.add(torso);

  const left = createArm(cloth, -1);
  const right = createArm(cloth, 1);
  group.add(left.group, right.group);

  const remote = createRemote(materials);
  group.add(remote.group);

  const random = createRandom(4);
  const wrist = new THREE.Vector3();
  const handRotation = new THREE.Quaternion();
  const aimRotation = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().lookAt(AIM_WRIST, LAMP_TARGET, new THREE.Vector3(0, 1, 0))
  );
  // Roll the palm inwards so the thumb ends up on top of the remote.
  aimRotation.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 2.1));
  const shoulder = new THREE.Vector3();
  let typing = 1;
  let glance = 0;
  let nextGlance = 6;
  let nextBlink = 2;

  function placeArm(arm: typeof left, side: 1 | -1) {
    shoulder.set(SHOULDER[0] * side, SHOULDER[1], SHOULDER[2]);
    torso.updateMatrix();
    shoulder.applyMatrix4(torso.matrix);
    arm.reachFor(shoulder, wrist, handRotation);
  }

  return {
    group,
    /** Called for every character that appears on the monitor. */
    pressKey() {
      const hand = random() > 0.5 ? left : right;
      hand.pressFinger(Math.floor(random() * 4));
    },
    update(time: number, delta: number, isTyping: boolean, pose: RemotePose) {
      typing = damp(typing, isTyping ? 1 : 0.15, 6, delta);
      const { reach, raise, press, holding } = pose;

      // Now and then John checks the frontend on the right hand side of the monitor.
      if (time > nextGlance) {
        glance = glance ? 0 : 1;
        nextGlance = time + (glance ? 1.6 : 5 + random() * 5);
      }

      const lookingAtLamp = Math.max(raise, 0);
      torso.rotation.set(
        -0.07 - reach * (1 - raise) * 0.1 + Math.sin(time * 1.4) * 0.006,
        -raise * 0.2 - reach * 0.05,
        -raise * 0.03
      );
      torso.scale.set(1, 1 + Math.sin(time * 1.4) * 0.004, 1 + Math.sin(time * 1.4) * 0.012);

      const typingNod = Math.sin(time * 2.1) * 0.012 * typing;
      const headYaw = lerp(lerp(0.1, -0.16, glance), -0.5, reach);
      const headPitch = lerp(-0.02 + typingNod, -0.3, reach);
      head.group.rotation.y = damp(head.group.rotation.y, lerp(headYaw, -1.1, lookingAtLamp), 9, delta);
      head.group.rotation.x = damp(head.group.rotation.x, lerp(headPitch, 0.42, lookingAtLamp), 9, delta);

      if (time > nextBlink) nextBlink = time + 2.5 + random() * 3;
      head.setBlink(smoothstep(0.14, 0.07, nextBlink - time) * 1);

      // Left hand never leaves the keyboard.
      wrist.set(-0.145 + Math.sin(time * 0.9) * 0.012, 0.805 + Math.sin(time * 9) * 0.0025 * typing, -0.405);
      handRotation.setFromEuler(new THREE.Euler(0.05, -0.16, 0.04));
      left.update(delta, 0);
      placeArm(left, -1);

      // Right hand moves keyboard → remote → aimed at the lamp and back.
      wrist.set(0.095 + Math.sin(time * 0.7 + 2) * 0.018, 0.805 + Math.sin(time * 8 + 1) * 0.0025 * typing, -0.405);
      wrist.lerp(REACH_WRIST, reach);
      wrist.y += Math.sin(Math.min(1, reach) * Math.PI) * 0.04;
      wrist.lerp(AIM_WRIST, raise);
      handRotation.setFromEuler(new THREE.Euler(lerp(0.05, -0.12, reach), lerp(0.16, -0.3, reach), -0.04));
      handRotation.slerp(aimRotation, raise);
      right.update(delta, holding ? 1 : 0, press);
      placeArm(right, 1);

      remote.setPressed(press);
      if (holding) {
        right.hand.updateWorldMatrix(true, false);
        remote.group.position.set(-0.004, -0.028, -0.085).applyMatrix4(right.hand.matrix);
        remote.group.quaternion.copy(right.hand.quaternion).multiply(FACE_AWAY_FROM_PALM);
        // Picked up and put down flat, so ease between lying on the desk and sitting in the hand.
        const settled = smoothstep(0, 0.12, raise);
        remote.group.position.lerp(REMOTE_ON_DESK, 1 - settled);
        remote.group.quaternion.slerp(FLAT, 1 - settled);
      } else {
        remote.group.position.copy(REMOTE_ON_DESK);
        remote.group.quaternion.copy(FLAT);
      }
    },
  };
}

const FACE_AWAY_FROM_PALM = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.18);

type Cloth = Record<'hoodie' | 'ribbing' | 'jeans' | 'slippers' | 'tshirt' | 'skin', THREE.MeshStandardMaterial>;

function createChair({ blackPlastic, blackMetal, greyPlastic }: Materials) {
  const chair = new THREE.Group();
  const backMesh = new THREE.MeshStandardMaterial({
    color: '#34363c',
    roughness: 0.9,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });
  chair.add(
    mesh(roundedBox(0.48, 0.075, 0.46, 0.035, 5), greyPlastic, { position: [0, 0.415, 0.02] }),
    mesh(cylinder(0.028, 0.028, 0.26), blackMetal, { position: [0, 0.25, 0.03] }),
    mesh(cylinder(0.045, 0.06, 0.06), blackPlastic, { position: [0, 0.1, 0.03] }),
    mesh(bar([0, 0.36, 0.16], [0, 0.6, 0.265], 0.018), blackMetal)
  );
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.3;
    const x = Math.cos(angle) * 0.26;
    const z = Math.sin(angle) * 0.26 + 0.03;
    chair.add(
      mesh(bar([0, 0.1, 0.03], [x, 0.065, z], 0.016), blackPlastic),
      mesh(new THREE.SphereGeometry(0.027, 14, 10), blackPlastic, { position: [x, 0.028, z] })
    );
  }

  // Curved mesh back within a rounded frame.
  const bend = (point: THREE.Vector3) => {
    point.z += -point.x * point.x * 1.1 + 0.03 + point.y * 0.12;
  };
  const outline = new THREE.CatmullRomCurve3(
    [
      [-0.19, -0.17],
      [0, -0.185],
      [0.19, -0.17],
      [0.205, 0],
      [0.18, 0.17],
      [0, 0.19],
      [-0.18, 0.17],
      [-0.205, 0],
    ].map(([x, y]) => new THREE.Vector3(x, y, 0)),
    true
  );
  chair.add(
    mesh(deform(new THREE.TubeGeometry(outline, 64, 0.013, 8, true), bend), blackPlastic, {
      position: [0, 0.72, 0.205],
    }),
    mesh(deform(new THREE.PlaneGeometry(0.385, 0.35, 16, 12), bend), backMesh, { position: [0, 0.72, 0.205] })
  );
  return mergeStatic(chair);
}

function createLegs({ jeans, slippers, skin }: Cloth, { blackPlastic }: Materials) {
  const legs = new THREE.Group();
  [-1, 1].forEach((side) => {
    const x = 0.095 * side;
    const knee = 0.125 * side;
    // The left foot rests a little further forward.
    const footZ = side === -1 ? -0.42 : -0.33;
    legs.add(
      mesh(
        loft(
          [
            { at: [x, 0.5, 0.08], rx: 0.09, rz: 0.075 },
            { at: [x * 1.08, 0.505, -0.12], rx: 0.084, rz: 0.075 },
            { at: [knee, 0.505, -0.36], rx: 0.064, rz: 0.062 },
          ],
          { dome: 1 }
        ),
        jeans
      ),
      mesh(
        loft([
          { at: [knee, 0.51, -0.37], rx: 0.062, rz: 0.06 },
          { at: [knee, 0.3, (footZ - 0.37) / 2], rx: 0.058, rz: 0.06 },
          { at: [knee, 0.09, footZ], rx: 0.054, rz: 0.058 },
        ]),
        jeans
      ),
      mesh(cylinder(0.036, 0.036, 0.05), skin, { position: [knee, 0.07, footZ] }),
      mesh(
        loft(
          [
            { at: [knee, 0.04, footZ + 0.06], rx: 0.042, rz: 0.03 },
            { at: [knee, 0.045, footZ - 0.02], rx: 0.044, rz: 0.036 },
            { at: [knee + side * 0.008, 0.04, footZ - 0.12], rx: 0.05, rz: 0.032 },
            { at: [knee + side * 0.008, 0.032, footZ - 0.17], rx: 0.036, rz: 0.02 },
          ],
          { squareness: 2.4 }
        ),
        slippers
      ),
      mesh(roundedBox(0.098, 0.014, 0.27, 0.007), blackPlastic, {
        position: [knee + side * 0.004, 0.008, footZ - 0.06],
      })
    );
  });
  return mergeStatic(legs);
}

function createTorso({ hoodie, ribbing, tshirt, skin }: Cloth, { whitePaint }: Materials) {
  const torso = new THREE.Group();
  torso.add(
    mesh(
      loft(
        [
          { at: [0, -0.03, 0.01], rx: 0.17, rz: 0.125 },
          { at: [0, 0.08, 0.012], rx: 0.18, rz: 0.13 },
          { at: [0, 0.24, 0.012], rx: 0.178, rz: 0.122 },
          { at: [0, 0.39, 0.015], rx: 0.196, rz: 0.12 },
          { at: [0, 0.485, 0.012], rx: 0.182, rz: 0.098 },
          { at: [0, 0.54, 0], rx: 0.1, rz: 0.075 },
        ],
        { squareness: 2.35, radial: 32 }
      ),
      hoodie
    ),
    mesh(
      loft(
        [
          { at: [0, -0.045, 0.01], rx: 0.17, rz: 0.126 },
          { at: [0, 0.01, 0.01], rx: 0.18, rz: 0.134 },
        ],
        { squareness: 2.35, radial: 32, dome: 0.1 }
      ),
      ribbing
    ),
    mesh(cylinder(0.05, 0.056, 0.13), skin, { position: [0, 0.59, -0.01] }),
    mesh(new THREE.TorusGeometry(0.062, 0.012, 10, 28), tshirt, {
      position: [0, 0.556, -0.012],
      rotation: [Math.PI / 2 + 0.2, 0, 0],
    })
  );

  // The hood: open at the throat, thick and slouched at the back.
  const collar = deform(new THREE.TorusGeometry(0.09, 0.03, 16, 48).rotateX(Math.PI / 2), (point) => {
    const back = smoothstep(-0.05, 0.12, point.z);
    const radius = Math.hypot(point.x, point.z);
    const outward = 1 + (radius - 0.09) * back * 6 * 0.6 + back * 0.12;
    point.x *= outward;
    point.z *= outward;
    point.y = point.y * (1 + back * 0.55) - (1 - back) * 0.018 + back * 0.012;
  });
  torso.add(
    mesh(collar, hoodie, { position: [0, 0.555, 0] }),
    mesh(
      loft(
        [
          { at: [0, 0.565, 0.115], rx: 0.1, rz: 0.03 },
          { at: [0, 0.49, 0.142], rx: 0.112, rz: 0.042 },
          { at: [0, 0.405, 0.142], rx: 0.07, rz: 0.03 },
        ],
        { dome: 0.7 }
      ),
      hoodie
    )
  );

  // Drawstrings, front pocket and the little woven label.
  [-1, 1].forEach((side) => {
    const end = side === 1 ? 0.33 : 0.29;
    torso.add(
      mesh(bar([side * 0.035, 0.52, -0.1], [side * 0.042, end, -0.124], 0.0045, 6), ribbing),
      mesh(bar([side * 0.042, end, -0.124], [side * 0.042, end - 0.016, -0.124], 0.0055, 6), whitePaint)
    );
  });
  torso.add(
    mesh(roundedBox(0.23, 0.13, 0.02, 0.01), hoodie, { position: [0, 0.1, -0.115] }),
    mesh(roundedBox(0.03, 0.016, 0.004, 0.001), whitePaint, { position: [0.1, 0.03, -0.122] })
  );
  const merged = new THREE.Group();
  merged.add(mergeStatic(torso));
  return merged;
}

/** Turns a point on a unit sphere into a point on a head that is facing -z. */
function shapeHead(point: THREE.Vector3) {
  const { x, y, z } = point;
  const below = Math.max(0, -y);
  point.set(x * 0.077 * (1 - below * below * 0.26), y * 0.112, z * 0.094);
  if (z > 0) point.z *= 1 - below * 0.35;
  else point.z -= below * 0.008;
}

function createHead(skin: THREE.MeshStandardMaterial, { ebony, whitePaint }: Materials) {
  const group = new THREE.Group();
  group.scale.setScalar(HEAD_SCALE);
  group.rotation.order = 'YXZ';

  const hairMaterial = new THREE.MeshStandardMaterial({ color: '#211a17', roughness: 0.62 });
  const lips = new THREE.MeshStandardMaterial({ color: '#b87468', roughness: 0.7 });

  group.add(
    mesh(createFace(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 })),
    mesh(createHair(), hairMaterial)
  );

  const features = new THREE.Group();
  [-1, 1].forEach((side) => {
    features.add(
      mesh(new THREE.SphereGeometry(1, 16, 12), skin, {
        position: [side * 0.077, -0.004, 0.008],
        scale: [0.011, 0.027, 0.018],
        rotation: [0.1, side * 0.35, 0],
      }),
      mesh(roundedBox(0.032, 0.0085, 0.012, 0.004, 3), hairMaterial, {
        position: [side * 0.031, 0.031, -0.085],
        rotation: [0, side * -0.35, side * -0.08],
      })
    );
  });
  features.add(
    mesh(
      loft(
        [
          { at: [0, 0.018, -0.088], rx: 0.007 },
          { at: [0, -0.004, -0.098], rx: 0.0085 },
          { at: [0, -0.02, -0.103], rx: 0.0125, rz: 0.01 },
        ],
        { radial: 14 }
      ),
      skin
    ),
    mesh(bar([-0.016, -0.05, -0.0838], [0.016, -0.05, -0.0838], 0.0042), lips)
  );
  group.add(mergeStatic(features));

  const eyes = new THREE.Group();
  [-1, 1].forEach((side) =>
    eyes.add(
      mesh(new THREE.SphereGeometry(0.0115, 16, 12), whitePaint, {
        position: [side * 0.03, 0, 0],
        scale: [1.15, 0.8, 0.6],
        castShadow: false,
      }),
      mesh(new THREE.SphereGeometry(0.0074, 14, 10), ebony, {
        position: [side * 0.029, 0, -0.0045],
        scale: [1, 1, 0.5],
        castShadow: false,
      })
    )
  );
  eyes.position.set(0, 0.01, -0.0815);
  group.add(eyes);

  return {
    group,
    setBlink(amount: number) {
      eyes.scale.y = 1 - amount * 0.92;
    },
  };
}

function createFace() {
  const geometry = new THREE.SphereGeometry(1, 48, 36);
  const positions = geometry.getAttribute('position');
  const skin = new THREE.Color('#e6b496');
  const stubble = new THREE.Color('#9a7763');
  const flush = new THREE.Color('#df9a83');
  const colour = new THREE.Color();
  const colours: number[] = [];

  for (let i = 0; i < positions.count; i++) {
    const [x, y, z] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    const jaw = smoothstep(-0.2, -0.45, y) * smoothstep(0.35, -0.1, z);
    const cheek = Math.exp(-((Math.abs(x) - 0.5) ** 2 + (y + 0.12) ** 2) * 14) * smoothstep(0, -0.4, z);
    colour
      .copy(skin)
      .lerp(flush, cheek * 0.55)
      .lerp(stubble, jaw * 0.85);
    colours.push(colour.r, colour.g, colour.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return deform(geometry, shapeHead);
}

/** Dark, tousled hair: a shell that dips under the skin to form the hairline, topped with loose locks. */
function createHair() {
  const shell = deform(new THREE.SphereGeometry(1, 60, 44), (point) => {
    const { x, y, z } = point;
    const hairline = z < 0 ? lerp(0.02, 0.56, smoothstep(0.15, 0.75, -z)) : lerp(0.02, -0.5, smoothstep(0.05, 0.6, z));
    const cover = smoothstep(hairline - 0.05, hairline + 0.07, y);
    const waves = Math.sin(x * 19 + Math.sin(z * 11) * 2) * Math.cos(z * 15 + y * 9) * 0.5 + 0.5;
    const volume = lerp(0.07, 0.24, smoothstep(0.15, 0.85, y)) + waves * lerp(0.03, 0.09, smoothstep(0.2, 0.7, y));
    shapeHead(point);
    point.multiplyScalar(lerp(0.9, 1 + volume, cover));
  });

  const random = createRandom(12);
  const locks: THREE.BufferGeometry[] = [];
  const root = new THREE.Vector3();
  for (let i = 0; i < 260; i++) {
    const angle = random() * Math.PI * 2;
    const y = 0.45 + random() * 0.52;
    const spread = Math.sqrt(1 - y * y);
    root.set(Math.cos(angle) * spread, y, Math.sin(angle) * spread);
    const outward = root.clone();
    shapeHead(root);
    root.multiplyScalar(1.13);
    // Swept forwards and over to one side, with some disorder.
    const sweep = new THREE.Vector3(0.45 + (random() - 0.5) * 1.1, 0.1, -0.65 + (random() - 0.5) * 1.1);
    const length = 0.03 + random() * 0.018;
    const middle = root
      .clone()
      .addScaledVector(outward, 0.012)
      .addScaledVector(sweep, length * 0.5);
    const tip = middle
      .clone()
      .addScaledVector(outward, -0.013)
      .addScaledVector(sweep, length * 0.55);
    const thickness = 0.0065 + random() * 0.004;
    locks.push(
      loft(
        [
          { at: root.toArray(), rx: thickness, rz: thickness * 0.7 },
          { at: middle.toArray(), rx: thickness * 0.85, rz: thickness * 0.6 },
          { at: tip.toArray(), rx: 0.0015 },
        ],
        { radial: 5, steps: 2, across: [outward.z, 0.1, -outward.x] }
      )
    );
  }
  const merged = mergeGeometries([shell, ...locks]);
  [shell, ...locks].forEach((geometry) => geometry.dispose());
  return merged;
}

function createRemote({ whitePaint, greyPlastic, redPlastic }: Materials) {
  const group = new THREE.Group();
  const light = new THREE.MeshBasicMaterial({ color: '#3a1512' });
  const button = mesh(cylinder(0.009, 0.009, 0.006, 18), redPlastic, { position: [0, 0.009, -0.03] });
  group.add(
    mesh(roundedBox(0.042, 0.016, 0.13, 0.007, 3), whitePaint),
    button,
    mesh(new THREE.SphereGeometry(0.005, 10, 8), light, { position: [0, 0.002, -0.066], castShadow: false })
  );
  for (let row = 0; row < 3; row++) {
    for (let column = -1; column <= 1; column += 2) {
      group.add(
        mesh(cylinder(0.0055, 0.0055, 0.004, 12), greyPlastic, {
          position: [column * 0.009, 0.0085, -0.002 + row * 0.018],
          castShadow: false,
        })
      );
    }
  }
  return {
    group,
    setPressed(amount: number) {
      button.position.y = 0.009 - amount * 0.003;
      light.color.set(amount > 0.5 ? '#ff4a36' : '#3a1512');
    },
  };
}

function createArm({ hoodie, ribbing, skin }: Cloth, side: 1 | -1) {
  const group = new THREE.Group();
  const upper = mesh(
    loft([
      { at: [0, 0.012, 0], rx: 0.071, rz: 0.076 },
      { at: [0, -UPPER_ARM * 0.5, 0], rx: 0.061 },
      { at: [0, -UPPER_ARM, 0], rx: 0.055 },
    ]),
    hoodie
  );
  const lower = new THREE.Group();
  lower.add(
    mesh(
      loft([
        { at: [0, 0, 0], rx: 0.055 },
        { at: [0, -FOREARM * 0.5, 0], rx: 0.053 },
        { at: [0, -FOREARM * 0.82, 0], rx: 0.045 },
      ]),
      hoodie
    ),
    mesh(
      loft(
        [
          { at: [0, -FOREARM * 0.8, 0], rx: 0.039 },
          { at: [0, -FOREARM * 0.98, 0], rx: 0.036 },
        ],
        { dome: 0.2 }
      ),
      ribbing
    )
  );

  const hand = new THREE.Group();
  hand.add(
    mesh(
      loft(
        [
          { at: [0, 0, 0.02], rx: 0.024, rz: 0.018 },
          { at: [0, 0.002, -0.03], rx: 0.036, rz: 0.017 },
          { at: [0, 0, -0.07], rx: 0.036, rz: 0.013 },
        ],
        { squareness: 2.6 }
      ),
      skin
    )
  );
  const fingers = [-0.027, -0.009, 0.009, 0.027].map((x, index) => {
    const finger = new THREE.Group();
    const length = [0.026, 0.031, 0.029, 0.021][side === 1 ? index : 3 - index];
    finger.position.set(x, 0, -0.074);
    const tip = new THREE.Group();
    tip.position.z = -length;
    tip.add(mesh(bar([0, 0, 0], [0, 0, -length * 0.8], 0.0082, 8), skin));
    finger.add(mesh(bar([0, 0, 0], [0, 0, -length], 0.0088, 8), skin), tip);
    hand.add(finger);
    return { finger, tip, press: 0 };
  });
  const thumb = new THREE.Group();
  thumb.position.set(-side * 0.03, -0.004, -0.028);
  thumb.add(mesh(bar([0, 0, 0], [-side * 0.012, 0, -0.05], 0.01, 8), skin));
  hand.add(thumb);
  group.add(upper, lower, hand);

  const elbow = new THREE.Vector3();
  const pole = new THREE.Vector3(side * 0.55, -1, 0.35);
  const direction = new THREE.Vector3();
  const bend = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);

  return {
    group,
    hand,
    pressFinger(index: number) {
      fingers[index].press = 1;
    },
    update(delta: number, grip: number, thumbPress = 0) {
      fingers.forEach((digit) => {
        digit.press = Math.max(0, digit.press - delta * 9);
        const relaxed = -0.38 - Math.sin(digit.press * Math.PI) * 0.35;
        digit.finger.rotation.x = damp(digit.finger.rotation.x, lerp(relaxed, -1.05, grip), 30, delta);
        digit.tip.rotation.x = lerp(-0.55, -1.25, grip);
      });
      thumb.rotation.set(lerp(-0.25, -0.75 - thumbPress * 0.25, grip), lerp(0, -side * 0.35, grip), 0);
    },
    /** Two bone inverse kinematics from the shoulder to the wrist. */
    reachFor(shoulder: THREE.Vector3, wrist: THREE.Vector3, rotation: THREE.Quaternion) {
      direction.copy(wrist).sub(shoulder);
      const distance = Math.min(direction.length(), (UPPER_ARM + FOREARM) * 0.998);
      direction.normalize();
      const along = (UPPER_ARM ** 2 - FOREARM ** 2 + distance ** 2) / (2 * distance);
      const out = Math.sqrt(Math.max(0, UPPER_ARM ** 2 - along ** 2));
      bend.copy(pole).addScaledVector(direction, -pole.dot(direction)).normalize();
      elbow.copy(shoulder).addScaledVector(direction, along).addScaledVector(bend, out);

      upper.position.copy(shoulder);
      upper.quaternion.setFromUnitVectors(down, bend.copy(elbow).sub(shoulder).normalize());
      hand.position.copy(shoulder).addScaledVector(direction, distance);
      lower.position.copy(elbow);
      lower.quaternion.setFromUnitVectors(down, bend.copy(hand.position).sub(elbow).normalize());
      hand.quaternion.copy(rotation);
      hand.updateMatrix();
    },
  };
}
