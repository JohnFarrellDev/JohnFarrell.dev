import {
  AT_DESK,
  type BodyPose,
  LEAVE_CHESS,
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
import { PRESS_TIME, REMOTE_DURATION, type RemotePose, sampleRemote } from './remoteTimeline';

/** How long John strokes Trixie for after each click, in seconds. */
export const STROKE_LENGTH = 4.5;
/** Nobody should wait long for the light or a game, so John is quicker about everything else once he is wanted. */
const HURRY = 1.8;

type Activity =
  | 'typing'
  | 'remote'
  | 'walkingThere'
  | 'stroking'
  | 'walkingBack'
  | 'spinning'
  | 'walkingToChess'
  | 'playing'
  | 'leavingChess';

interface RoutineOptions {
  reducedMotion: boolean;
  onRemotePressed: () => void;
  onStrokeStart: () => void;
  onStrokeEnd: () => void;
}

/** Decides what John is doing. He does one thing at a time, and gets round to whatever else was asked for afterwards. */
export function createRoutine({ reducedMotion, onRemotePressed, onStrokeStart, onStrokeEnd }: RoutineOptions) {
  let activity: Activity = 'typing';
  let time = 0;
  let wantsToStroke = false;
  let wantsToSpin = false;
  let wantsToPlay = false;

  function begin(next: Activity) {
    activity = next;
    time = 0;
    if (next === 'stroking') onStrokeStart();
  }

  function chooseNext(wantsLight: boolean) {
    if (wantsLight) {
      begin('remote');
    } else if (wantsToPlay) {
      begin(reducedMotion ? 'playing' : 'walkingToChess');
    } else if (wantsToStroke) {
      wantsToStroke = false;
      // Trixie still purrs when animations are turned off, but nobody walks across the room.
      begin(reducedMotion ? 'stroking' : 'walkingThere');
    } else if (wantsToSpin) {
      wantsToSpin = false;
      begin('spinning');
    }
  }

  function advance(delta: number, wantsLight: boolean) {
    const previous = time;
    const isWithTrixie = activity === 'walkingThere' || activity === 'walkingBack';
    const isWanted = wantsLight || wantsToPlay;
    time += (isWithTrixie && isWanted) || (activity === 'leavingChess' && wantsLight) ? delta * HURRY : delta;

    if (activity === 'remote') {
      if (previous < PRESS_TIME && time >= PRESS_TIME) onRemotePressed();
      if (time >= REMOTE_DURATION) begin('typing');
    }
    if (activity === 'walkingThere' && time >= WALK_THERE) begin('stroking');
    if (activity === 'stroking' && time >= (isWanted ? 1 : STROKE_LENGTH)) {
      onStrokeEnd();
      begin(reducedMotion ? 'typing' : 'walkingBack');
    }
    if (activity === 'walkingBack' && time >= WALK_BACK) begin('typing');
    if (activity === 'spinning' && time >= SPIN_DURATION) begin('typing');
    if (activity === 'walkingToChess' && time >= WALK_TO_CHESS) begin('playing');
    if (activity === 'playing' && !wantsToPlay) begin(reducedMotion ? 'typing' : 'leavingChess');
    if (activity === 'leavingChess' && time >= LEAVE_CHESS) begin('typing');
  }

  function getBody(): BodyPose {
    if (activity === 'remote') return sampleAim(time);
    if (activity === 'walkingThere') return sampleWalkThere(time);
    if (activity === 'stroking' && !reducedMotion) return sampleWalkThere(WALK_THERE);
    if (activity === 'walkingBack') return sampleWalkBack(time);
    if (activity === 'spinning') return sampleSpin(time);
    if (activity === 'walkingToChess') return sampleWalkToChess(time);
    if (activity === 'playing') return sampleWalkToChess(WALK_TO_CHESS);
    if (activity === 'leavingChess') return sampleLeaveChess(time);
    return AT_DESK;
  }

  return {
    /** Clicking again while he is already there makes it last longer. */
    strokeTrixie() {
      if (activity === 'stroking') time = 0;
      else if (activity !== 'walkingThere') wantsToStroke = true;
    },
    spinChair() {
      if (!reducedMotion && activity !== 'spinning') wantsToSpin = true;
    },
    /** He stays at the board until this is called with false. */
    playChess(isPlaying: boolean) {
      wantsToPlay = isPlaying;
    },
    isAtBoard: () => activity === 'playing',
    isStroking: () => activity === 'stroking',
    update(delta: number, wantsLight: boolean): { remote: RemotePose; body: BodyPose; isAtKeyboard: boolean } {
      // A game is not worth interrupting for the light, so then it changes by itself.
      if (wantsLight && (reducedMotion || activity === 'playing')) onRemotePressed();
      else if (activity === 'typing') chooseNext(wantsLight);
      if (activity !== 'typing') advance(delta, wantsLight);

      const remote = sampleRemote(activity === 'remote' ? time : 0);
      const body = getBody();
      return { remote, body, isAtKeyboard: remote.reach < 0.05 && remote.raise === 0 && body.away < 0.05 };
    },
  };
}
