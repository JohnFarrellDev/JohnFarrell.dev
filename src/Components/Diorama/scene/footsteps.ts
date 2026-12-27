import type { Posture } from './bodyTimeline';
import { CHAIR } from './layout';
import { clamp01, lerp, smoothstep } from './math';

export type Side = -1 | 1;

/** Where a foot is on the floor, in metres from the chair. */
interface Footprint {
  x: number;
  z: number;
  yaw: number;
}

export interface Foot extends Footprint {
  /** How far through swinging forward the foot is, or 0 while it is on the floor. */
  swing: number;
  /** Height the foot is carried at, in metres, on top of whatever `pitch` lifts it by. */
  lift: number;
  /** Above 0 is standing on the heel, below 0 is standing on the toes. */
  pitch: number;
}

export interface Feet {
  left: Foot;
  right: Foot;
}

interface Step {
  side: Side;
  liftsAt: number;
  landsAt: number;
  to: Footprint;
}

interface WalkPlan {
  sample: (time: number) => Posture;
  /** How he is before the first step and after the last one. His feet rest where these put them. */
  from: Posture;
  to: Posture;
  /** When the first foot leaves the floor and the last one lands. */
  start: number;
  end: number;
  steps: number;
  firstFoot: Side;
}

/** The part of the time between one step and the next that a foot spends in the air. The rest has both feet down. */
const AIRBORNE = 0.8;
const HEEL_RISE = 0.6;
const HEEL_STRIKE = 0.26;
const CARRY_HEIGHT = 0.055;
/** Steps longer than this roll all the way from heel to toe. Shorter ones are flatter. */
const FULL_STEP = 0.7;
/** People put their feet down almost in a line as they walk, and further apart when they stop. */
const STRIDING_WIDTH = 0.055;
const STANDING_WIDTH = 0.095;

/** The middle of his body. The chair turns about its post, which is slightly behind the middle of the seat. */
export function findBody({ x, z, yaw }: Posture) {
  return { x: x - Math.sin(yaw) * CHAIR.postZ, z: z + (1 - Math.cos(yaw)) * CHAIR.postZ };
}

/** Where a foot belongs when he is not walking: beneath him, or out in front when he is sitting. */
function restFoot(posture: Posture, side: Side, width = STANDING_WIDTH): Footprint {
  const { yaw, stand, feetUp } = posture;
  const body = findBody(posture);
  // The left foot rests a little further forward when he is sitting.
  const across = side * lerp(0.125, width, stand);
  const along = lerp((side === -1 ? -0.42 : -0.33) + feetUp * 0.12, 0.03, stand);
  return {
    x: body.x + across * Math.cos(yaw) + along * Math.sin(yaw),
    z: body.z - across * Math.sin(yaw) + along * Math.cos(yaw),
    yaw,
  };
}

const planted = (footprint: Footprint): Foot => ({ ...footprint, swing: 0, lift: 0, pitch: 0 });

export function restFeet(posture: Posture): Feet {
  return { left: planted(restFoot(posture, -1)), right: planted(restFoot(posture, 1)) };
}

/**
 * Works out where every step lands before he sets off. A foot on the floor never moves, which is what makes the
 * difference between walking and gliding.
 */
export function planWalk({ sample, from: before, to: after, start, end, steps, firstFoot }: WalkPlan) {
  const interval = (end - start) / (steps - 1 + AIRBORNE);
  const plan = Array.from({ length: steps }, (_, index): Step => {
    const side = (index % 2 === 0 ? firstFoot : -firstFoot) as Side;
    const liftsAt = start + index * interval;
    const landsAt = liftsAt + interval * AIRBORNE;
    // Land where his body will be halfway through standing on this foot. The last step of each foot is where he stops.
    const to =
      index + 2 < steps
        ? restFoot(sample((landsAt + liftsAt + interval * 2) / 2), side, STRIDING_WIDTH)
        : restFoot(after, side);
    return { side, liftsAt, landsAt, to };
  });

  function sampleFoot(side: Side, time: number): Foot {
    let from = restFoot(before, side);
    let sinceLanding = Infinity;
    let landedWith = 0;

    for (const { liftsAt, landsAt, to } of plan.filter((step) => step.side === side)) {
      const effort = clamp01(Math.hypot(to.x - from.x, to.z - from.z) / FULL_STEP);
      if (time < liftsAt) {
        const rise = smoothstep(liftsAt - interval * 0.55, liftsAt, time) * effort * HEEL_RISE;
        const settle = landedWith * smoothstep(interval * 0.3, 0, sinceLanding);
        return { ...from, swing: 0, lift: 0, pitch: settle - rise };
      }
      if (time < landsAt) {
        const swing = (time - liftsAt) / (landsAt - liftsAt);
        const moved = smoothstep(0, 1, swing);
        return {
          x: lerp(from.x, to.x, moved),
          z: lerp(from.z, to.z, moved),
          yaw: lerp(from.yaw, to.yaw, moved),
          swing,
          lift: Math.sin(swing * Math.PI) * CARRY_HEIGHT * lerp(0.6, 1, effort),
          pitch: lerp(-HEEL_RISE, HEEL_STRIKE, smoothstep(0, 0.9, swing)) * effort,
        };
      }
      from = to;
      sinceLanding = time - landsAt;
      landedWith = HEEL_STRIKE * effort;
    }
    return { ...from, swing: 0, lift: 0, pitch: landedWith * smoothstep(interval * 0.3, 0, sinceLanding) };
  }

  return (time: number): Feet => ({ left: sampleFoot(-1, time), right: sampleFoot(1, time) });
}
