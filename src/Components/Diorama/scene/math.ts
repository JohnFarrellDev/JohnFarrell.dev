export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

export function lerp(from: number, to: number, amount: number) {
  return from + (to - from) * amount;
}

/** Eased 0 → 1 progress of `value` between `start` and `end`. */
export function smoothstep(start: number, end: number, value: number) {
  const amount = clamp01((value - start) / (end - start));
  return amount * amount * (3 - 2 * amount);
}

/** Like `smoothstep`, but holding a steady speed in between speeding up and slowing down. */
export function glide(start: number, end: number, value: number) {
  const ramp = 0.3;
  const amount = clamp01((value - start) / (end - start));
  const fromEnd = Math.min(amount, 1 - amount);
  const eased = fromEnd / ramp;
  const covered = (eased < 1 ? ramp * (eased ** 3 - eased ** 4 / 2) : fromEnd - ramp / 2) / (1 - ramp);
  return amount <= 0.5 ? covered : 1 - covered;
}

/** The signed turn from one angle to another, going whichever way round is shorter. */
export function shortestTurn(from: number, to: number) {
  const turn = (to - from) % (Math.PI * 2);
  if (turn > Math.PI) return turn - Math.PI * 2;
  if (turn < -Math.PI) return turn + Math.PI * 2;
  return turn;
}

/** Frame rate independent interpolation towards a target. */
export function damp(from: number, to: number, speed: number, delta: number) {
  return lerp(from, to, 1 - Math.exp(-speed * delta));
}

/** Small seeded generator so the room looks the same on every visit. */
export function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
