import * as THREE from 'three';

import type { Feet, Foot, Side } from './footsteps';
import { cylinder, joint, loft, mesh } from './geometry';
import { lerp } from './math';
import type { Cloth } from './person';

const THIGH = 0.44;
const SHIN = 0.42;
const ANKLE_HEIGHT = 0.09;
/** From the ankle to the parts of the foot that it rolls over. */
const TOES = 0.13;
const HEEL = 0.06;
/** Where the legs meet the hips, below the middle of them, when he is standing. */
const HIP_JOINT = 0.035;
const DOWN = new THREE.Vector3(0, -1, 0);

export interface LegsPose {
  /** Relative to his body rather than to the room. */
  feet: Feet;
  hips: THREE.Object3D;
  /** 0 = sitting, 1 = standing. */
  stand: number;
  /** 0 = feet on the floor, 1 = feet lifted clear of it. */
  feetUp: number;
}

/** Rolling onto the toes or the heel raises the ankle. */
function getAnkleHeight({ pitch, lift }: Foot) {
  return ANKLE_HEIGHT + lift + Math.sin(Math.abs(pitch)) * (pitch < 0 ? TOES : HEEL);
}

/** The highest his hips can be without lifting his feet away from where they should be, which is why they fall and rise as he walks. */
export function getHipReach({ left, right }: Feet) {
  const reach = (THIGH + SHIN) * 0.998;
  return Math.min(
    ...[left, right].map((foot) => {
      const distance = Math.min(Math.abs(foot.z - 0.03), reach * 0.8);
      return Math.sqrt(reach ** 2 - distance ** 2) + getAnkleHeight(foot) + HIP_JOINT;
    })
  );
}

export function createLegs(cloth: Cloth) {
  const group = new THREE.Group();
  const pelvis = joint(
    mesh(
      loft(
        [
          // Narrows towards the bottom so that it blends into the tops of the legs.
          { at: [0, 0.02, 0.002], rx: 0.13, rz: 0.09 },
          { at: [0, -0.045, 0], rx: 0.15, rz: 0.092 },
          { at: [0, -0.1, -0.002], rx: 0.105, rz: 0.082 },
          { at: [0, -0.165, -0.002], rx: 0.035, rz: 0.055 },
        ],
        { dome: 0.4 }
      ),
      cloth.jeans
    )
  );
  /** Joins the tops of his legs, which is what he sits on. */
  const bottom = joint(
    mesh(
      loft(
        [
          { at: [-0.088, 0, 0], rx: 0.085 },
          { at: [0, 0, 0], rx: 0.084 },
          { at: [0.088, 0, 0], rx: 0.085 },
        ],
        { across: [0, 1, 0], dome: 1 }
      ),
      cloth.jeans
    )
  );
  const legs = ([-1, 1] as const).map((side) => ({ side, ...createLeg(cloth, side) }));
  group.add(pelvis, bottom, ...legs.map((leg) => leg.group));

  const hip = new THREE.Vector3();
  const ankle = new THREE.Vector3();

  return {
    group,
    moving: [pelvis, bottom, ...legs.flatMap(({ moving }) => moving)],
    update({ feet, hips, stand, feetUp }: LegsPose) {
      pelvis.position.copy(hips.position);
      pelvis.quaternion.copy(hips.quaternion);
      // Folds up when he sits, or it would come out underneath the chair.
      pelvis.scale.y = lerp(0.4, 1, stand);
      const height = stand * -HIP_JOINT;
      const depth = lerp(0.05, -0.002, stand);
      bottom.position.set(0, height, depth).applyQuaternion(hips.quaternion).add(hips.position);
      bottom.quaternion.copy(hips.quaternion);
      bottom.scale.set(lerp(1, 0.85, stand), 1, 1);
      legs.forEach(({ side, place }) => {
        const foot = side === -1 ? feet.left : feet.right;
        hip.set(side * lerp(0.095, 0.08, stand), height, depth);
        hip.applyQuaternion(hips.quaternion).add(hips.position);
        ankle.set(foot.x, getAnkleHeight(foot) + feetUp * 0.07, foot.z);
        place(hip, ankle, foot.yaw, foot.pitch - feetUp * 0.25);
      });
    },
  };
}

function createLeg({ jeans, socks, skin }: Cloth, side: Side) {
  const group = new THREE.Group();
  const thigh = joint(
    mesh(
      loft(
        [
          { at: [0, 0, 0], rx: 0.085, rz: 0.086 },
          { at: [0, -0.2, 0.002], rx: 0.081, rz: 0.08 },
          { at: [0, -THIGH, 0], rx: 0.063, rz: 0.062 },
        ],
        { dome: 1 }
      ),
      jeans
    )
  );
  const shin = joint(
    mesh(
      loft([
        { at: [0, 0, 0], rx: 0.062, rz: 0.061 },
        { at: [0, -SHIN / 2, 0.004], rx: 0.058, rz: 0.06 },
        { at: [0, -SHIN, 0], rx: 0.054, rz: 0.058 },
      ]),
      jeans
    )
  );
  const foot = new THREE.Group();
  const outward = side * 0.008;
  foot.add(
    mesh(cylinder(0.036, 0.036, 0.05), skin, { position: [0, -0.02, 0] }),
    mesh(
      loft(
        [
          { at: [0, -0.059, 0.06], rx: 0.042, rz: 0.03 },
          { at: [0, -0.05, -0.02], rx: 0.044, rz: 0.039 },
          { at: [outward, -0.057, -0.12], rx: 0.05, rz: 0.032 },
          { at: [outward, -0.067, -0.17], rx: 0.036, rz: 0.02 },
        ],
        { squareness: 2.4 }
      ),
      socks
    )
  );
  foot.rotation.order = 'YXZ';
  group.add(thigh, shin, foot);

  const direction = new THREE.Vector3();
  const knee = new THREE.Vector3();
  const forward = new THREE.Vector3();

  return {
    group,
    moving: [thigh, shin, foot],
    /** Two bone inverse kinematics, with the knee always bending forwards (and upwards when sitting). */
    place(hip: THREE.Vector3, ankle: THREE.Vector3, yaw: number, pitch: number) {
      direction.copy(ankle).sub(hip);
      const distance = Math.min(direction.length(), (THIGH + SHIN) * 0.999);
      direction.normalize();
      const along = (THIGH ** 2 - SHIN ** 2 + distance ** 2) / (2 * distance);
      const out = Math.sqrt(Math.max(0, THIGH ** 2 - along ** 2));
      // The knee points somewhere between the way his body faces and the way his foot does.
      forward.set(side * 0.06 - Math.sin(yaw * 0.6), 0.35, -Math.cos(yaw * 0.6));
      forward.addScaledVector(direction, -forward.dot(direction)).normalize();
      knee.copy(hip).addScaledVector(direction, along).addScaledVector(forward, out);

      thigh.position.copy(hip);
      thigh.quaternion.setFromUnitVectors(DOWN, forward.copy(knee).sub(hip).normalize());
      foot.position.copy(hip).addScaledVector(direction, distance);
      foot.rotation.set(pitch, yaw, 0);
      shin.position.copy(knee);
      shin.quaternion.setFromUnitVectors(DOWN, forward.copy(foot.position).sub(knee).normalize());
    },
  };
}
