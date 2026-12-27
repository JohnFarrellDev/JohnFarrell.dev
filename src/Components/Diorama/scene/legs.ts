import * as THREE from 'three';

import { cylinder, loft, mergeStatic, mesh, roundedBox } from './geometry';
import type { Materials } from './materials';
import { lerp, smoothstep } from './math';
import type { Cloth } from './person';

const THIGH = 0.44;
const SHIN = 0.42;
const ANKLE_HEIGHT = 0.09;
/** How far each step carries him, in metres. */
export const STEP_LENGTH = 0.43;
const DOWN = new THREE.Vector3(0, -1, 0);

export interface LegsPose {
  /** Height of the hips above the floor. */
  hipHeight: number;
  /** 0 = sitting, 1 = standing. */
  stand: number;
  /** 0 = feet still, 1 = walking. */
  striding: number;
  /** Steps taken so far, in pairs. */
  strides: number;
  /** 0 = feet on the floor, 1 = feet lifted clear of it. */
  feetUp: number;
}

export function createLegs(cloth: Cloth, materials: Materials) {
  const group = new THREE.Group();
  const pelvis = mesh(
    loft(
      [
        { at: [0, 0.02, 0.038], rx: 0.13, rz: 0.09 },
        { at: [0, -0.06, 0.038], rx: 0.158, rz: 0.108 },
        { at: [0, -0.12, 0.038], rx: 0.135, rz: 0.095 },
      ],
      { squareness: 2.4, dome: 0.4 }
    ),
    cloth.jeans
  );
  const legs = ([-1, 1] as const).map((side) => ({ side, ...createLeg(cloth, materials, side) }));
  group.add(pelvis, ...legs.map((leg) => leg.group));

  const hip = new THREE.Vector3();
  const ankle = new THREE.Vector3();

  return {
    group,
    update({ hipHeight, stand, striding, strides, feetUp }: LegsPose) {
      pelvis.position.y = hipHeight;
      legs.forEach(({ side, place }) => {
        const progress = (strides + (side === 1 ? 0.5 : 0)) % 1;
        // The first half of a stride is spent on the floor, passing beneath him. The second swings forward again.
        const swing = Math.max(0, progress * 2 - 1);
        const ahead = progress < 0.5 ? 0.5 - progress * 2 : smoothstep(0, 1, swing) - 0.5;
        const lift = Math.sin(swing * Math.PI) * striding * stand;

        // The left foot rests a little further forward when he is sitting.
        const seatedZ = (side === -1 ? -0.42 : -0.33) + feetUp * 0.12;
        hip.set(side * lerp(0.095, 0.08, stand), hipHeight - stand * 0.035, lerp(0.08, 0.035, stand));
        ankle.set(
          side * lerp(0.125, 0.092, stand),
          ANKLE_HEIGHT + lift * 0.075 + feetUp * 0.07,
          lerp(seatedZ, 0.03 - ahead * STEP_LENGTH * striding, stand)
        );
        place(hip, ankle, lift * (swing - 0.65) * 0.9 - feetUp * 0.25);
      });
    },
  };
}

function createLeg({ jeans, slippers, skin }: Cloth, { blackPlastic }: Materials, side: 1 | -1) {
  const group = new THREE.Group();
  const thigh = mesh(
    loft(
      [
        { at: [0, 0, 0], rx: 0.085, rz: 0.077 },
        { at: [0, -0.2, 0.004], rx: 0.084, rz: 0.077 },
        { at: [0, -THIGH, 0], rx: 0.063, rz: 0.062 },
      ],
      { dome: 1 }
    ),
    jeans
  );
  const shin = mesh(
    loft([
      { at: [0, 0, 0], rx: 0.062, rz: 0.061 },
      { at: [0, -SHIN / 2, 0.004], rx: 0.058, rz: 0.06 },
      { at: [0, -SHIN, 0], rx: 0.054, rz: 0.058 },
    ]),
    jeans
  );
  const parts = new THREE.Group();
  const outward = side * 0.008;
  parts.add(
    mesh(cylinder(0.036, 0.036, 0.05), skin, { position: [0, -0.02, 0] }),
    mesh(
      loft(
        [
          { at: [0, -0.05, 0.06], rx: 0.042, rz: 0.03 },
          { at: [0, -0.045, -0.02], rx: 0.044, rz: 0.036 },
          { at: [outward, -0.05, -0.12], rx: 0.05, rz: 0.032 },
          { at: [outward, -0.058, -0.17], rx: 0.036, rz: 0.02 },
        ],
        { squareness: 2.4 }
      ),
      slippers
    ),
    mesh(roundedBox(0.098, 0.014, 0.27, 0.007), blackPlastic, { position: [outward / 2, -0.082, -0.06] })
  );
  const foot = mergeStatic(parts);
  group.add(thigh, shin, foot);

  const direction = new THREE.Vector3();
  const knee = new THREE.Vector3();
  const forward = new THREE.Vector3();

  return {
    group,
    /** Two bone inverse kinematics, with the knee always bending forwards (and upwards when sitting). */
    place(hip: THREE.Vector3, ankle: THREE.Vector3, pitch: number) {
      direction.copy(ankle).sub(hip);
      const distance = Math.min(direction.length(), (THIGH + SHIN) * 0.999);
      direction.normalize();
      const along = (THIGH ** 2 - SHIN ** 2 + distance ** 2) / (2 * distance);
      const out = Math.sqrt(Math.max(0, THIGH ** 2 - along ** 2));
      forward.set(side * 0.06, 0.35, -1);
      forward.addScaledVector(direction, -forward.dot(direction)).normalize();
      knee.copy(hip).addScaledVector(direction, along).addScaledVector(forward, out);

      thigh.position.copy(hip);
      thigh.quaternion.setFromUnitVectors(DOWN, forward.copy(knee).sub(hip).normalize());
      foot.position.copy(hip).addScaledVector(direction, distance);
      foot.rotation.x = pitch;
      shin.position.copy(knee);
      shin.quaternion.setFromUnitVectors(DOWN, forward.copy(foot.position).sub(knee).normalize());
    },
  };
}
