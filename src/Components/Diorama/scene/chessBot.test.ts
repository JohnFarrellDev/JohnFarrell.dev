import { Chess, type Move } from 'chess.js';
import { describe, expect, it } from 'vitest';

import { createThought, evaluate } from './chessBot';
import { createRandom } from './math';

const isCareful = () => 0.5;

function chooseMove(game: Chess, random: () => number) {
  const thought = createThought(game, random);
  let move: Move | null = null;
  while (!move) move = thought.consider();
  return move;
}

describe('createThought', () => {
  it('should take a piece that has been left hanging', () => {
    expect(chooseMove(new Chess('4k3/8/8/3p4/4Q3/8/8/4K3 b - - 0 1'), isCareful).san).toBe('dxe4');
  });

  it('should not swap his queen for a protected pawn', () => {
    expect(chooseMove(new Chess('3qk3/8/8/8/3P4/2P5/8/4K3 b - - 0 1'), isCareful).san).not.toBe('Qxd4');
  });

  it('should usually finish the game when he can, but not always', () => {
    const position = '6k1/8/8/8/8/1r6/r7/7K b - - 0 1';
    expect(chooseMove(new Chess(position), isCareful).san).toBe('Rb1#');
    expect(chooseMove(new Chess(position), () => 0.99).san).not.toBe('Rb1#');
  });

  it('should only ever play legal moves, right up to the end of a game', () => {
    const random = createRandom(3);
    const game = new Chess();
    while (!game.isGameOver() && game.history().length < 70) {
      const moves = game.moves();
      if (game.turn() === 'w') game.move(moves[Math.floor(random() * moves.length)]);
      else {
        const before = game.fen();
        const move = chooseMove(game, random);
        expect(game.fen()).toBe(before);
        expect(moves).toContain(move.san);
        game.move(move);
      }
    }
    // Somebody moving at random should be no match for him.
    expect(evaluate(game)).toBeGreaterThan(500);
  });
});
