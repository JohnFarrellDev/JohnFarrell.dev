import { describe, expect, it } from 'vitest';

import { createWheelLatch, wheelZoomFactor } from './wheelZoom';

const wheel = (deltaY: number, options = {}) => wheelZoomFactor({ deltaY, deltaMode: 0, ctrlKey: false, ...options });

describe('wheelZoomFactor', () => {
  it('moves closer when scrolling up and further away when scrolling down', () => {
    expect(wheel(-100)).toBeLessThan(1);
    expect(wheel(100)).toBeGreaterThan(1);
    expect(wheel(-100) * wheel(100)).toBeCloseTo(1);
  });

  it('treats lines and pages like the equivalent pixels', () => {
    expect(wheel(3, { deltaMode: 1 })).toBeCloseTo(wheel(48));
    expect(wheel(1, { deltaMode: 2 })).toBeCloseTo(wheel(120));
  });

  it('exaggerates pinches and limits very large movements', () => {
    expect(wheel(5, { ctrlKey: true })).toBeGreaterThan(wheel(5));
    expect(wheel(5000)).toBe(wheel(360));
    expect(wheel(5000, { ctrlKey: true })).toBe(wheel(120));
  });
});

describe('createWheelLatch', () => {
  it('keeps zooming until the wheel rests, even once the zoom has run out', () => {
    const latch = createWheelLatch();
    expect(latch(0, () => true)).toBe(true);
    expect(latch(200, () => false)).toBe(true);
    expect(latch(400, () => false)).toBe(true);
    expect(latch(700, () => false)).toBe(false);
  });

  it('does not catch a page scroll that passes over the room', () => {
    const latch = createWheelLatch();
    expect(latch(0, () => false)).toBe(false);
    expect(latch(100, () => true)).toBe(false);
    expect(latch(500, () => true)).toBe(true);
  });
});
