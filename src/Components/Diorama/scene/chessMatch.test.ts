import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type Square, createChessBoard, fromSquare } from './chessBoard';
import { type ChessStatus, createChessMatch } from './chessMatch';
import type { Materials } from './materials';

const material = new THREE.MeshBasicMaterial();

describe('createChessMatch', () => {
  let isJohnReady: boolean;
  let status: ChessStatus | null;
  let match: ReturnType<typeof createChessMatch>;

  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    isJohnReady = true;
    status = null;
    const board = createChessBoard({ lightWood: material, darkWood: material } as unknown as Materials);
    match = createChessMatch({
      board,
      reducedMotion: false,
      isJohnReady: () => isJohnReady,
      onChange: (next) => (status = next),
    });
  });

  afterEach(() => vi.restoreAllMocks());

  function run(seconds: number) {
    for (let time = 0; time < seconds; time += 0.02) match.update(0.02);
  }

  /** Straight down on to the middle of a square, or as far off it as asked. */
  function over(square: Square, off = 0) {
    const { file, rank } = fromSquare(square);
    const size = 0.0579;
    return new THREE.Ray(
      new THREE.Vector3((file - 3.5) * size + off, 2, (3.5 - rank) * size),
      new THREE.Vector3(0, -1, 0)
    );
  }

  function click(square: Square) {
    if (match.pickUp(over(square))) match.putDown(over(square), false);
    else match.click(over(square));
  }

  it('should answer a move, but only once John has sat down', async () => {
    isJohnReady = false;
    await match.start();
    expect(status?.message).toBe('You’re white. Your move.');

    click('e2');
    click('e4');
    run(5);
    expect(status?.message).toBe('John is on his way over…');

    isJohnReady = true;
    run(0.1);
    expect(status?.message).toBe('John is thinking…');
    run(6);
    expect(status?.message).toMatch(/^John played .+ Your move\.$/);
  });

  it('should let pieces be dragged, and put them back if they cannot go there', async () => {
    await match.start();
    match.pickUp(over('g1'));
    match.drag(over('g4'));
    match.putDown(over('g4'), true);
    expect(status?.message).toBe('You’re white. Your move.');

    match.pickUp(over('g1'));
    match.drag(over('f3'));
    match.putDown(over('f3'), true);
    expect(status?.message).toBe('John is thinking…');
  });

  it('should ignore illegal moves and pieces that are not the visitor’s', async () => {
    await match.start();
    click('e7');
    click('e5');
    click('e2');
    click('e5');
    expect(status?.message).toBe('You’re white. Your move.');
    expect(match.canClick(over('e7'))).toBe(false);
    expect(match.canClick(over('e2'))).toBe(true);
  });

  it('should be playable from the keyboard', async () => {
    await match.start();
    match.pressKey('ArrowUp');
    expect(status?.cursor).toBe('e2, white pawn');
    match.pressKey('Enter');
    match.pressKey('ArrowUp');
    match.pressKey('ArrowUp');
    expect(status?.cursor).toBe('e4, empty, can move here');
    match.pressKey(' ');
    expect(status?.message).toBe('John is thinking…');
    expect(match.pressKey('Tab')).toBe(false);
  });

  it('should always start from a fresh game', async () => {
    await match.start();
    click('e2');
    click('e4');
    run(6);
    match.leave();
    expect(status).toBeNull();
    run(3);
    expect(status).toBeNull();

    await match.start();
    expect(status?.message).toBe('You’re white. Your move.');
    expect(match.canClick(over('e2'))).toBe(true);
  });

  it('should not carry on if the game was left while it was loading', async () => {
    const starting = match.start();
    match.leave();
    await starting;
    run(1);
    expect(status).toBeNull();
    expect(match.isPlaying()).toBe(false);
  });
});
