import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LEAVE_CHESS, SPIN_DURATION, WALK_BACK, WALK_THERE, WALK_TO_CHESS } from './bodyTimeline';
import { PRESS_TIME, REMOTE_DURATION } from './remoteTimeline';
import { STROKE_LENGTH, createRoutine } from './routine';

describe('createRoutine', () => {
  let wantsLight = false;
  const onRemotePressed = vi.fn(() => (wantsLight = false));
  const onStrokeStart = vi.fn();
  const onStrokeEnd = vi.fn();
  const create = (reducedMotion = false) =>
    createRoutine({ reducedMotion, onRemotePressed, onStrokeStart, onStrokeEnd });

  function run(routine: ReturnType<typeof create>, seconds: number) {
    let state = routine.update(0, wantsLight);
    for (let frame = 0; frame < seconds * 100; frame++) state = routine.update(0.01, wantsLight);
    return state;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    wantsLight = false;
  });

  it('should only start the purring once John has reached Trixie', () => {
    const routine = create();
    routine.strokeTrixie();
    run(routine, WALK_THERE - 0.1);
    expect(onStrokeStart).not.toHaveBeenCalled();
    run(routine, 0.2);
    expect(onStrokeStart).toHaveBeenCalledTimes(1);
    expect(routine.isStroking()).toBe(true);

    run(routine, STROKE_LENGTH);
    expect(onStrokeEnd).toHaveBeenCalledTimes(1);
    expect(run(routine, WALK_BACK).isAtKeyboard).toBe(true);
  });

  it('should keep stroking for longer when Trixie is clicked again', () => {
    const routine = create();
    routine.strokeTrixie();
    run(routine, WALK_THERE + STROKE_LENGTH - 0.5);
    routine.strokeTrixie();
    run(routine, STROKE_LENGTH - 0.5);
    expect(onStrokeEnd).not.toHaveBeenCalled();
    expect(onStrokeStart).toHaveBeenCalledTimes(1);
  });

  it('should press the remote part way through reaching for it', () => {
    const routine = create();
    wantsLight = true;
    run(routine, PRESS_TIME - 0.1);
    expect(onRemotePressed).not.toHaveBeenCalled();
    run(routine, 0.2);
    expect(onRemotePressed).toHaveBeenCalledTimes(1);
    expect(run(routine, REMOTE_DURATION).isAtKeyboard).toBe(true);
  });

  it('should hurry back from Trixie when the light is wanted', () => {
    const routine = create();
    routine.strokeTrixie();
    run(routine, WALK_THERE + 0.5);
    wantsLight = true;
    run(routine, 0.6 + WALK_BACK / 1.8 + PRESS_TIME + 0.1);
    expect(onRemotePressed).toHaveBeenCalledTimes(1);
  });

  it('should finish one thing before starting the next', () => {
    const routine = create();
    routine.spinChair();
    run(routine, 0.5);
    routine.strokeTrixie();
    expect(run(routine, SPIN_DURATION - 0.7).body.x).toBe(0);
    expect(run(routine, WALK_THERE).body.x).toBeGreaterThan(1);
  });

  it('should sit at the board until the game is left, then go back to work', () => {
    const routine = create();
    routine.playChess(true);
    run(routine, WALK_TO_CHESS - 0.1);
    expect(routine.isAtBoard()).toBe(false);
    run(routine, 30);
    expect(routine.isAtBoard()).toBe(true);

    routine.playChess(false);
    expect(run(routine, LEAVE_CHESS + 0.1).isAtKeyboard).toBe(true);
  });

  it('should leave again if the game was left while he was on his way to it', () => {
    const routine = create();
    routine.playChess(true);
    run(routine, 1);
    routine.playChess(false);
    expect(run(routine, WALK_TO_CHESS + LEAVE_CHESS).isAtKeyboard).toBe(true);
  });

  it('should change the light without getting up from a game', () => {
    const routine = create();
    routine.playChess(true);
    run(routine, WALK_TO_CHESS + 0.1);
    wantsLight = true;
    run(routine, 0.1);
    expect(onRemotePressed).toHaveBeenCalled();
    expect(routine.isAtBoard()).toBe(true);
  });

  it('should skip the walking and spinning with reduced motion', () => {
    const routine = create(true);
    routine.spinChair();
    routine.strokeTrixie();
    expect(run(routine, 0.1).body.x).toBe(0);
    expect(onStrokeStart).toHaveBeenCalledTimes(1);
    wantsLight = true;
    run(routine, 0.02);
    expect(onRemotePressed).toHaveBeenCalledTimes(1);
  });
});
