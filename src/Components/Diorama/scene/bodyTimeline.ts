import { type Feet, planWalk, restFeet } from './footsteps';
import { BESIDE_TRIXIE, CHAIR, CHESS_CHAIR, LAMP, TRIXIE } from './layout';
import { glide, lerp, smoothstep } from './math';

/** How John is holding himself, apart from the hand that uses the remote. */
export interface Posture {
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
  /** 0 = away from the chess table, 1 = pulled in to it and looking at the board. */
  atBoard: number;
}

export interface BodyPose extends Posture {
  feet: Feet;
}

const SITTING: Posture = {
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
  atBoard: 0,
};
export const AT_DESK: BodyPose = { ...SITTING, feet: restFeet(SITTING) };

const FULL_TURN = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;

/** How far his hips move forwards as he gets out of the chair. His feet stay where they are. */
const OUT_OF_CHAIR = 0.4;
const DESTINATION = { x: BESIDE_TRIXIE.x - CHAIR.x, z: BESIDE_TRIXIE.z - CHAIR.z };
const FACING_TRIXIE = Math.atan2(BESIDE_TRIXIE.x - TRIXIE.x, BESIDE_TRIXIE.z - TRIXIE.z);

export const WALK_THERE = 3.7;
export const WALK_BACK = 4.2;
export const SPIN_DURATION = 3.6;

/** Swivels to the right, gets up, walks over and reaches out. His hand lands on Trixie at `WALK_THERE`. */
function walkThere(time: number): Posture {
  const swivel = -QUARTER_TURN * smoothstep(0.25, 0.8, time);
  const stand = smoothstep(0.8, 1.45, time);
  const walked = glide(1.15, 3.25, time);
  return {
    ...SITTING,
    x: lerp(OUT_OF_CHAIR * stand, DESTINATION.x, walked),
    // Curves round towards her rather than taking a straight line.
    z: DESTINATION.z * smoothstep(0.2, 1, walked),
    yaw: lerp(swivel, FACING_TRIXIE, smoothstep(1.9, 3.3, time)),
    chairYaw: swivel,
    away: smoothstep(0, 0.35, time),
    stand,
    stroke: smoothstep(3.05, WALK_THERE, time),
  };
}

/** Walks back facing the chair, turns round in front of it, sits down and swivels back to the desk. */
function walkBack(time: number): Posture {
  const stand = 1 - smoothstep(2.85, 3.45, time);
  const walked = 1 - glide(0.35, 2.55, time);
  const swivel = QUARTER_TURN * smoothstep(3.45, 4, time);
  return {
    ...SITTING,
    x: lerp(OUT_OF_CHAIR * stand, DESTINATION.x, walked),
    z: DESTINATION.z * smoothstep(0, 0.9, walked),
    yaw:
      lerp(FACING_TRIXIE, QUARTER_TURN, smoothstep(0.05, 1.15, time)) +
      QUARTER_TURN * 2 * smoothstep(1.95, 2.95, time) +
      swivel,
    chairYaw: swivel - QUARTER_TURN,
    away: 1 - smoothstep(3.85, WALK_BACK, time),
    stand,
    stroke: 1 - smoothstep(0, 0.45, time),
  };
}

/** While he is sitting his feet go wherever the chair turns. In between these they take steps instead. */
const LEAVES_CHAIR = 0.8;
const BACK_IN_CHAIR = 3.45;
const stepsThere = planWalk({
  sample: walkThere,
  from: walkThere(LEAVES_CHAIR),
  to: walkThere(WALK_THERE),
  start: 1.15,
  end: 3.35,
  steps: 5,
  firstFoot: -1,
});
const stepsBack = planWalk({
  sample: walkBack,
  from: walkBack(0),
  to: walkBack(BACK_IN_CHAIR),
  start: 0.1,
  end: 3.05,
  steps: 6,
  firstFoot: -1,
});

export function sampleWalkThere(time: number): BodyPose {
  const posture = walkThere(time);
  return { ...posture, feet: time < LEAVES_CHAIR ? restFeet(posture) : stepsThere(time) };
}

export function sampleWalkBack(time: number): BodyPose {
  const posture = walkBack(time);
  return { ...posture, feet: time > BACK_IN_CHAIR ? restFeet(posture) : stepsBack(time) };
}

export const WALK_TO_CHESS = 4.5;
export const LEAVE_CHESS = 4.6;

/** Where he sits before pulling the chair in. Seats turn about a post, which `findBody` allows for. */
const CHESS_SEAT = { x: CHESS_CHAIR.x - CHAIR.x - CHAIR.postZ, z: CHESS_CHAIR.z - CHAIR.z - CHAIR.postZ };
/** Facing the board, by way of facing into the room. */
const FACING_BOARD = QUARTER_TURN * 3;

/** Turns right round, gets up, walks down the side of the table, sits with his back to the wall and pulls himself in. */
function walkToChess(time: number): Posture {
  const swivel = Math.PI * smoothstep(0.25, 1.15, time);
  const stand = smoothstep(1.1, 1.75, time);
  const walked = glide(1.5, 2.85, time);
  const sit = smoothstep(3.05, 3.7, time);
  const pullIn = smoothstep(3.75, 4.4, time);
  return {
    ...SITTING,
    x: (CHESS_SEAT.x + OUT_OF_CHAIR) * walked - OUT_OF_CHAIR * sit + CHESS_CHAIR.pullsIn * pullIn,
    z: lerp(OUT_OF_CHAIR * stand, CHESS_SEAT.z, walked),
    yaw: swivel + QUARTER_TURN * smoothstep(2.25, 3.1, time),
    chairYaw: swivel,
    away: smoothstep(0, 0.35, time),
    stand: stand - sit,
    feetUp: Math.sin(pullIn * Math.PI) * 0.35,
    atBoard: pullIn,
  };
}

/** The same in reverse, turning round again in front of the computer chair. */
function leaveChess(time: number): Posture {
  const pushOut = smoothstep(0, 0.55, time);
  const stand = smoothstep(0.55, 1.2, time);
  const walked = glide(1.2, 2.6, time);
  const sit = smoothstep(2.95, 3.55, time);
  const swivel = Math.PI * smoothstep(3.6, 4.4, time);
  return {
    ...SITTING,
    x: lerp(CHESS_SEAT.x + OUT_OF_CHAIR * stand + CHESS_CHAIR.pullsIn * (1 - pushOut), 0, walked),
    z: lerp(CHESS_SEAT.z, OUT_OF_CHAIR * (1 - sit), walked),
    yaw: FACING_BOARD + QUARTER_TURN * smoothstep(0.95, 1.7, time) + Math.PI * smoothstep(2, 3, time) - swivel,
    chairYaw: Math.PI - swivel,
    away: 1 - smoothstep(4.25, LEAVE_CHESS, time),
    stand: stand - sit,
    feetUp: Math.sin(pushOut * Math.PI) * 0.35,
    atBoard: 1 - pushOut,
  };
}

const stepsToChess = planWalk({
  sample: walkToChess,
  from: walkToChess(1.1),
  to: walkToChess(3.72),
  start: 1.45,
  end: 3.2,
  steps: 4,
  firstFoot: -1,
});
const stepsFromChess = planWalk({
  sample: leaveChess,
  from: leaveChess(0.55),
  to: leaveChess(3.55),
  start: 0.95,
  end: 3.1,
  steps: 5,
  firstFoot: -1,
});

export function sampleWalkToChess(time: number): BodyPose {
  const posture = walkToChess(time);
  return { ...posture, feet: time < 1.1 || time > 3.72 ? restFeet(posture) : stepsToChess(time) };
}

export function sampleLeaveChess(time: number): BodyPose {
  const posture = leaveChess(time);
  return { ...posture, feet: time < 0.55 || time > 3.55 ? restFeet(posture) : stepsFromChess(time) };
}

export const FACING_LAMP = Math.atan2(CHAIR.x - LAMP.x, CHAIR.z - LAMP.z);
/** Not all the way round, as his right arm points a little to the right of the way he is facing. */
export const AIM_YAW = FACING_LAMP + 0.5;

/** Swivels round to the lamp with the remote, waits for it to be pressed and swivels back. */
export function sampleAim(time: number): BodyPose {
  const yaw = AIM_YAW * (smoothstep(0.85, 1.75, time) - smoothstep(2.35, 3.25, time));
  const posture: Posture = {
    ...SITTING,
    yaw,
    chairYaw: yaw,
    away: smoothstep(0.7, 1.1, time) - smoothstep(3.1, 3.6, time),
    feetUp: Math.sin((yaw / AIM_YAW) * Math.PI) * 0.4,
  };
  return { ...posture, feet: restFeet(posture) };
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
  const posture: Posture = {
    ...SITTING,
    yaw,
    chairYaw: yaw,
    away: smoothstep(0, 0.3, time) - smoothstep(SPIN_DURATION - 0.35, SPIN_DURATION, time),
    bounce: -0.12 * Math.sin(bouncing * 11) * Math.exp(-bouncing * 2.4) * smoothstep(1.8, 1.2, time),
    armsUp: smoothstep(0.35, 0.75, time) - smoothstep(1.9, 2.8, time),
    feetUp: smoothstep(0.6, 0.95, time) - smoothstep(2.6, 3.2, time),
  };
  return { ...posture, feet: restFeet(posture) };
}
