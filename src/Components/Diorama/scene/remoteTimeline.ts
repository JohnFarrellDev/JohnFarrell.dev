import { smoothstep } from './math';

/** The moment (in seconds) the thumb presses the remote and the light actually changes. */
export const PRESS_TIME = 1.75;
export const REMOTE_DURATION = 3.7;

/** How long the sky takes to move between day and night once the remote is pressed. */
export const SKY_DURATION = 4;

export interface RemotePose {
  /** 0 = hand on the keyboard, 1 = hand at the remote's resting place on the desk. */
  reach: number;
  /** 0 = remote on the desk, 1 = remote raised and aimed at the ceiling light. */
  raise: number;
  /** 0 = thumb relaxed, 1 = button fully pressed. */
  press: number;
  /** Whether the remote is in the hand rather than on the desk. */
  holding: boolean;
}

export function sampleRemote(time: number): RemotePose {
  const reach = smoothstep(0, 0.65, time) - smoothstep(3.1, REMOTE_DURATION, time);
  const raise = smoothstep(0.75, 1.5, time) - smoothstep(2.25, 3, time);
  const press = smoothstep(PRESS_TIME - 0.12, PRESS_TIME, time) - smoothstep(PRESS_TIME + 0.12, PRESS_TIME + 0.3, time);

  return { reach, raise, press, holding: time >= 0.7 && time < 3.05 };
}
