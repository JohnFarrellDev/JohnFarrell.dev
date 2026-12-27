import { describe, expect, it } from 'vitest';

import {
  AT_DESK,
  type BodyPose,
  SPIN_DURATION,
  WALK_BACK,
  WALK_THERE,
  sampleSpin,
  sampleWalkBack,
  sampleWalkThere,
} from './bodyTimeline';
import { BESIDE_TRIXIE, CHAIR } from './layout';

const FULL_TURN = Math.PI * 2;

/** The same pose with its angles between 0 and one full turn, as facing the desk again is back where he started. */
function expectSamePose(actual: BodyPose, expected: BodyPose) {
  (Object.keys(expected) as (keyof BodyPose)[]).forEach((key) => {
    const difference = actual[key] - expected[key];
    const turns = key === 'yaw' || key === 'chairYaw' ? Math.round(difference / FULL_TURN) * FULL_TURN : 0;
    expect(difference - turns, key).toBeCloseTo(0);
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
