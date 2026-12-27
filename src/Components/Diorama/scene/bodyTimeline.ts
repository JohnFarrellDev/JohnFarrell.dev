import { BESIDE_TRIXIE, CHAIR, TRIXIE } from './layout';
import { lerp, smoothstep } from './math';

/** Everything about how John is holding himself, apart from using the remote. */
export interface BodyPose {
  /** How far he is from the chair, in metres. */
  x: number;
  z: number;
  /** The way he is facing. 0 is towards the desk, and it increases counterclockwise when seen from above. */
  yaw: number;
  chairYaw: number;
  /** 0 = hands on the keyboard, 1 = hands resting. */
  away: number;
  /** 0 = sitting, 1 = standing. */
  stand: number;
  /** 0 = hand by his side, 1 = hand on Trixie. */
  stroke: number;
  /** Below 0 squashes John and the seat down, above 0 stretches them up. */
  bounce: number;
  /** 0 = arms down, 1 = arms stretched over his head. */
  armsUp: number;
  /** 0 = feet on the floor, 1 = feet lifted clear of it. */
  feetUp: number;
}

export const AT_DESK: BodyPose = {
  x: 0,
  z: 0,
  yaw: 0,
  chairYaw: 0,
  away: 0,
  stand: 0,
  stroke: 0,
  bounce: 0,
  armsUp: 0,
  feetUp: 0,
};

const FULL_TURN = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;

/** How far his hips move forwards as he gets out of the chair. His feet stay where they are. */
const OUT_OF_CHAIR = 0.4;
const DESTINATION = { x: BESIDE_TRIXIE.x - CHAIR.x, z: BESIDE_TRIXIE.z - CHAIR.z };
const FACING_TRIXIE = Math.atan2(BESIDE_TRIXIE.x - TRIXIE.x, BESIDE_TRIXIE.z - TRIXIE.z);

export const WALK_THERE = 3.4;
export const WALK_BACK = 3.9;
export const SPIN_DURATION = 3.6;

/** Swivels to the right, gets up, walks over and reaches out. His hand lands on Trixie at `WALK_THERE`. */
export function sampleWalkThere(time: number): BodyPose {
  const swivel = -QUARTER_TURN * smoothstep(0.25, 0.8, time);
  const stand = smoothstep(0.7, 1.35, time);
  const walked = smoothstep(1.2, 3, time);
  return {
    ...AT_DESK,
    x: lerp(OUT_OF_CHAIR * stand, DESTINATION.x, walked),
    z: DESTINATION.z * walked,
    yaw: lerp(swivel, FACING_TRIXIE, smoothstep(2.4, 3.1, time)),
    chairYaw: swivel,
    away: smoothstep(0, 0.35, time),
    stand,
    stroke: smoothstep(2.8, WALK_THERE, time),
  };
}

/** Walks back facing the chair, turns round in front of it, sits down and swivels back to the desk. */
export function sampleWalkBack(time: number): BodyPose {
  const stand = 1 - smoothstep(2.5, 3.1, time);
  const walked = 1 - smoothstep(0.4, 2.2, time);
  const swivel = QUARTER_TURN * smoothstep(3, 3.6, time);
  return {
    ...AT_DESK,
    x: lerp(OUT_OF_CHAIR * stand, DESTINATION.x, walked),
    z: DESTINATION.z * walked,
    yaw:
      lerp(FACING_TRIXIE, QUARTER_TURN, smoothstep(0.15, 0.85, time)) +
      QUARTER_TURN * 2 * smoothstep(1.9, 2.6, time) +
      swivel,
    chairYaw: swivel - QUARTER_TURN,
    away: 1 - smoothstep(3.5, WALK_BACK, time),
    stand,
    stroke: 1 - smoothstep(0, 0.4, time),
  };
}

const WIND_UP = 0.5;
const SPIN_START = 1.15;

/** A stretch and a bounce, a small turn to the right, then a full turn counterclockwise that slows to a stop. */
export function sampleSpin(time: number): BodyPose {
  const bouncing = Math.max(0, time - 0.2);
  const spun = Math.min(1, Math.max(0, time - SPIN_START) / (SPIN_DURATION - 0.25 - SPIN_START));
  // Gets up to speed almost at once and spends the rest of the time slowing down.
  const spin = 1 - (1 - spun ** 1.3) ** 3;
  const yaw = -WIND_UP * smoothstep(0.65, SPIN_START, time) + (FULL_TURN + WIND_UP) * spin;
  return {
    ...AT_DESK,
    yaw,
    chairYaw: yaw,
    away: smoothstep(0, 0.3, time) - smoothstep(SPIN_DURATION - 0.35, SPIN_DURATION, time),
    bounce: -0.12 * Math.sin(bouncing * 11) * Math.exp(-bouncing * 2.4) * smoothstep(1.8, 1.2, time),
    armsUp: smoothstep(0.35, 0.75, time) - smoothstep(1.9, 2.8, time),
    feetUp: smoothstep(0.6, 0.95, time) - smoothstep(2.6, 3.2, time),
  };
}
