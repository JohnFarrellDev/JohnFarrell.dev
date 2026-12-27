import { describe, expect, it } from 'vitest';

import { PRESS_TIME, REMOTE_DURATION, sampleRemote } from './remoteTimeline';

describe('sampleRemote', () => {
  it('should start and finish with both hands on the keyboard', () => {
    const atKeyboard = { reach: 0, raise: 0, press: 0, holding: false };
    expect(sampleRemote(0)).toEqual(atKeyboard);
    expect(sampleRemote(REMOTE_DURATION)).toEqual(atKeyboard);
  });

  it('should have the remote raised and pressed when the light changes', () => {
    expect(sampleRemote(PRESS_TIME)).toEqual({ reach: 1, raise: 1, press: 1, holding: true });
  });

  it('should only raise the remote while it is being held', () => {
    for (let time = 0; time <= REMOTE_DURATION; time += 0.01) {
      const { raise, holding } = sampleRemote(time);
      if (raise > 0) expect(holding).toBe(true);
    }
  });
});
