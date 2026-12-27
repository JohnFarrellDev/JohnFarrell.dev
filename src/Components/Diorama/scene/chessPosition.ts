/** The game from the photo of my board: white has just delivered mate with the rook on g8. */
export const POSITION = '1r1k2R1/p1p4p/2pbQ2p/2B1P3/2N4P/5P2/PP6/3R3K';

export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface Piece {
  type: PieceType;
  colour: 'white' | 'black';
  /** 0 = a-file, 7 = h-file. */
  file: number;
  /** 0 = first rank, 7 = eighth rank. */
  rank: number;
}

export function parsePosition(position: string): Piece[] {
  const pieces: Piece[] = [];

  position.split('/').forEach((row, rowIndex) => {
    let file = 0;
    row.split('').forEach((character) => {
      const emptySquares = Number(character);
      if (emptySquares) {
        file += emptySquares;
        return;
      }
      const type = character.toLowerCase() as PieceType;
      pieces.push({ type, colour: character === type ? 'black' : 'white', file, rank: 7 - rowIndex });
      file++;
    });
  });

  return pieces;
}
