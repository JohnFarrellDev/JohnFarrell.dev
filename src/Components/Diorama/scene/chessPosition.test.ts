import { describe, expect, it } from 'vitest';

import { POSITION, parsePosition } from './chessPosition';

describe('parsePosition', () => {
  it('should place pieces from the eighth rank down', () => {
    expect(parsePosition('r6K/8/8/8/8/8/8/3P4')).toEqual([
      { type: 'r', colour: 'black', file: 0, rank: 7 },
      { type: 'k', colour: 'white', file: 7, rank: 7 },
      { type: 'p', colour: 'white', file: 3, rank: 0 },
    ]);
  });

  it('should describe eight full ranks with one king each', () => {
    const ranks = POSITION.split('/').map((row) =>
      row.split('').reduce((total, character) => total + (Number(character) || 1), 0)
    );
    expect(ranks).toEqual(Array(8).fill(8));

    const kings = parsePosition(POSITION).filter(({ type }) => type === 'k');
    expect(kings.map(({ colour }) => colour).sort()).toEqual(['black', 'white']);
  });
});
