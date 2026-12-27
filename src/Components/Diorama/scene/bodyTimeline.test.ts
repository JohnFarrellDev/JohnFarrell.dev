import { describe, expect, it } from 'vitest';

import {
  AIM_YAW,
  AT_DESK,
  type BodyPose,
  LEAVE_CHESS,
  type Posture,
  SPIN_DURATION,
  WALK_BACK,
  WALK_THERE,
  WALK_TO_CHESS,
  sampleAim,
  sampleLeaveChess,
  sampleSpin,
  sampleWalkBack,
  sampleWalkThere,
  sampleWalkToChess,
} from './bodyTimeline';
import { type Foot, findBody } from './footsteps';
import { BESIDE_TRIXIE, CHAIR, CHESS_CHAIR, CHESS_TABLE } from './layout';
import { getHipReach } from './legs';
import { PRESS_TIME, REMOTE_DURATION, sampleRemote } from './remoteTimeline';

const { feet: _feet, ...SITTING } = AT_DESK;
const FULL_TURN = Math.PI * 2;

/** The same pose with its angles between 0 and one full turn, as facing the desk again is back where he started. */
function expectSamePose(actual: BodyPose, expected: BodyPose) {
  (Object.keys(SITTING) as (keyof Posture)[]).forEach((key) => {
    const difference = actual[key] - expected[key];
    const turns = key === 'yaw' || key === 'chairYaw' ? Math.round(difference / FULL_TURN) * FULL_TURN : 0;
    expect(difference - turns, key).toBeCloseTo(0);
  });
  (['left', 'right'] as const).forEach((side) => {
    expect(actual.feet[side].x).toBeCloseTo(expected.feet[side].x);
    expect(actual.feet[side].z).toBeCloseTo(expected.feet[side].z);
    expect(Math.cos(actual.feet[side].yaw - expected.feet[side].yaw)).toBeCloseTo(1);
  });
}

describe('walking to Trixie', () => {
  it('should start at the desk, meet beside her and finish back at the desk', () => {
    expectSamePose(sampleWalkThere(0), AT_DESK);
    expectSamePose(sampleWalkBack(0), sampleWalkThere(WALK_THERE));
    expectSamePose(sampleWalkBack(WALK_BACK), AT_DESK);

    const { x, z, stand, stroke } = sampleWalkThere(WALK_THERE);
    expect([x + CHAIR.x, z + CHAIR.z]).toEqual([expect.closeTo(BESIDE_TRIXIE.x), expect.closeTo(BESIDE_TRIXIE.z)]);
    expect([stand, stroke]).toEqual([1, 1]);
  });

  it('should keep John facing the same way as the chair until he is out of it', () => {
    [
      { sample: sampleWalkThere, duration: WALK_THERE },
      { sample: sampleWalkBack, duration: WALK_BACK },
    ].forEach(({ sample, duration }) => {
      for (let time = 0; time <= duration; time += 0.02) {
        const { stand, yaw, chairYaw } = sample(time);
        if (stand < 0.9) expect(Math.cos(yaw - chairYaw)).toBeGreaterThan(0.95);
      }
    });
  });
});

describe('sampleAim', () => {
  it('should have him turned to the lamp when the remote is pressed, and back for when it is put down', () => {
    expectSamePose(sampleAim(0), AT_DESK);
    expectSamePose(sampleAim(REMOTE_DURATION), AT_DESK);
    expect(sampleAim(PRESS_TIME)).toMatchObject({ yaw: AIM_YAW, chairYaw: AIM_YAW, away: 1 });
    for (let time = 0; time < REMOTE_DURATION; time += 0.02) {
      // The remote is only on or near the desk while he is facing it.
      if (sampleRemote(time).raise < 0.1) expect(Math.abs(sampleAim(time).yaw)).toBeLessThan(0.1);
    }
  });
});

describe('walking to the chess table', () => {
  it('should finish pulled in and facing the board, then go back the way he came', () => {
    expectSamePose(sampleWalkToChess(0), AT_DESK);
    expectSamePose(sampleLeaveChess(0), sampleWalkToChess(WALK_TO_CHESS));
    expectSamePose(sampleLeaveChess(LEAVE_CHESS), AT_DESK);

    const pose = sampleWalkToChess(WALK_TO_CHESS);
    const body = findBody(pose);
    expect(body.x + CHAIR.x).toBeCloseTo(CHESS_CHAIR.x + CHESS_CHAIR.pullsIn);
    expect(body.z + CHAIR.z).toBeCloseTo(CHESS_TABLE.z);
    expect([pose.stand, pose.atBoard]).toEqual([0, 1]);
    // Facing along +x, away from the wall.
    expect(-Math.sin(pose.yaw)).toBeCloseTo(1);
  });
});

describe('footsteps', () => {
  const walks = [
    { name: 'there', sample: sampleWalkThere, from: 0.8, to: WALK_THERE },
    { name: 'back', sample: sampleWalkBack, from: 0, to: 3.45 },
    { name: 'to the chess table', sample: sampleWalkToChess, from: 1.1, to: 3.72 },
    { name: 'from the chess table', sample: sampleLeaveChess, from: 0.55, to: 3.55 },
  ];

  it.each(walks)('should never slide a foot that is on the floor on the way $name', ({ sample, from, to }) => {
    for (let time = from; time < to - 0.01; time += 0.01) {
      const [now, next] = [sample(time).feet, sample(time + 0.01).feet];
      (['left', 'right'] as const).forEach((side) => {
        if (now[side].swing > 0 || next[side].swing > 0) return;
        expect(Math.hypot(next[side].x - now[side].x, next[side].z - now[side].z)).toBeLessThan(0.002);
      });
    }
  });

  it.each(walks)('should always have a foot on the floor within reach on the way $name', ({ sample, from, to }) => {
    for (let time = from; time <= to; time += 0.01) {
      const { x, z, stand, feet } = sample(time);
      const down = [feet.left, feet.right].filter((foot) => foot.swing === 0);
      expect(down.length).toBeGreaterThan(0);
      if (stand === 1) down.forEach((foot) => expect(Math.hypot(foot.x - x, foot.z - z)).toBeLessThan(0.45));
    }
  });

  it.each(walks)('should walk upright without his hips jolting on the way $name', ({ sample, from, to }) => {
    const heights: number[] = [];
    for (let time = from; time <= to; time += 1 / 60) {
      const posture = sample(time);
      const body = findBody(posture);
      const toBody = (foot: Foot) => ({
        ...foot,
        z: (foot.x - body.x) * Math.sin(posture.yaw) + (foot.z - body.z) * Math.cos(posture.yaw),
      });
      const { left, right } = posture.feet;
      if (posture.stand === 1) heights.push(Math.min(0.982, getHipReach({ left: toBody(left), right: toBody(right) })));
    }
    // Any lower than this and he looks as though he is squatting.
    expect(Math.min(...heights)).toBeGreaterThan(0.92);
    heights.slice(1).forEach((height, index) => expect(Math.abs(height - heights[index])).toBeLessThan(0.015));
  });

  it('should move his feet smoothly from one part of the walk to the next', () => {
    walks.forEach(({ sample }) => {
      for (let time = 0; time < LEAVE_CHESS; time += 0.01) {
        const [now, next] = [sample(time).feet, sample(time + 0.01).feet];
        (['left', 'right'] as const).forEach((side) => {
          expect(Math.hypot(next[side].x - now[side].x, next[side].z - now[side].z)).toBeLessThan(0.05);
        });
      }
    });
  });
});

describe('sampleSpin', () => {
  const yaws = Array.from({ length: 361 }, (_, frame) => sampleSpin((frame / 360) * SPIN_DURATION).yaw);

  it('should turn a little to the right, then once around counterclockwise back to the start', () => {
    expectSamePose(sampleSpin(0), AT_DESK);
    expectSamePose(sampleSpin(SPIN_DURATION), AT_DESK);
    expect(Math.min(...yaws)).toBeCloseTo(-0.5, 1);
    expect(yaws[360]).toBeCloseTo(FULL_TURN);
    expect(Math.max(...yaws)).toBeCloseTo(FULL_TURN);
  });

  it('should slow down towards the end without turning back', () => {
    const turns = yaws.slice(1).map((yaw, index) => yaw - yaws[index]);
    const fastest = turns.indexOf(Math.max(...turns));
    expect(fastest).toBeLessThan(200);
    turns.slice(fastest + 1).forEach((turn, index) => {
      expect(turn).toBeGreaterThanOrEqual(0);
      expect(turn).toBeLessThanOrEqual(turns[fastest + index] + 1e-9);
    });
  });
});
