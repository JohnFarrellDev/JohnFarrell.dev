import { describe, expect, it } from 'vitest';

import { createRandom, damp, shortestTurn, smoothstep } from './math';

describe('shortestTurn', () => {
  it('should turn directly between nearby angles', () => {
    expect(shortestTurn(0.5, 1.5)).toBeCloseTo(1);
    expect(shortestTurn(1.5, 0.5)).toBeCloseTo(-1);
  });

  it('should cross the back of the circle rather than going all the way round', () => {
    expect(shortestTurn(-3, 3)).toBeCloseTo(6 - Math.PI * 2);
    expect(shortestTurn(3, -3)).toBeCloseTo(Math.PI * 2 - 6);
  });

  it('should ignore full turns', () => {
    expect(shortestTurn(1, 1 + Math.PI * 4)).toBeCloseTo(0);
  });
});

describe('smoothstep', () => {
  it('should clamp outside of the range', () => {
    expect(smoothstep(1, 2, 0)).toBe(0);
    expect(smoothstep(1, 2, 1.5)).toBe(0.5);
    expect(smoothstep(1, 2, 3)).toBe(1);
  });
});

describe('damp', () => {
  it('should cover the same distance regardless of frame rate', () => {
    const oneFrame = damp(0, 10, 4, 0.1);
    const twoFrames = damp(damp(0, 10, 4, 0.05), 10, 4, 0.05);
    expect(twoFrames).toBeCloseTo(oneFrame);
  });
});

describe('createRandom', () => {
  it('should repeat the same sequence for the same seed', () => {
    const first = createRandom(5);
    const second = createRandom(5);
    const values = Array.from({ length: 20 }, () => first());
    expect(Array.from({ length: 20 }, () => second())).toEqual(values);
    values.forEach((value) => {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    });
  });
});
