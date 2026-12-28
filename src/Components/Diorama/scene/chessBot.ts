import type { Chess, Color, Move, PieceSymbol, Square } from 'chess.js';

/*
 * Meant to play like a casual player of around 1000. John looks at every move he could make, and works out what could be
 * taken in reply and what that would cost, but never looks any further ahead than that. His judgement is also a little
 * off, and now and then he forgets to check what his opponent could do next.
 *
 * It scores about 8% against Stockfish 11 at skill level 0, which is rated about 1350.
 */
const FORGETS_TO_CHECK = 0.05;
/** In hundredths of a pawn. */
const MISJUDGES_BY = 15;
/** How often he notices that he can win on the spot. */
const SPOTS_MATE = 0.95;

/** How much of the second piece he attacks at once he counts on winning. */
const FORKS = 0.6;

const MATE = 100_000;
const VALUES: Record<PieceSymbol, number> = { p: 100, n: 310, b: 320, r: 500, q: 900, k: 20_000 };

/** How good a position is for black, from the pieces on the board and roughly how well placed they are. */
export function evaluate(game: Chess) {
  let score = 0;
  let heavyPieces = 0;
  const kings: { colour: 1 | -1; file: number; advanced: number }[] = [];

  game.board().forEach((row, rowIndex) =>
    row.forEach((piece, file) => {
      if (!piece) return;
      const colour = piece.color === 'b' ? 1 : -1;
      const advanced = piece.color === 'b' ? rowIndex : 7 - rowIndex;
      const central = 3.5 - Math.max(Math.abs(file - 3.5), Math.abs(rowIndex - 3.5));
      let worth = piece.type === 'k' ? 0 : VALUES[piece.type];
      if (piece.type === 'p') worth += advanced * 5 + (file === 3 || file === 4 ? advanced * 6 : 0);
      if (piece.type === 'n' || piece.type === 'b') worth += central * 11 - (advanced === 0 ? 14 : 0);
      if (piece.type === 'q') worth += central * 2;
      if (piece.type === 'q' || piece.type === 'r') heavyPieces++;
      if (piece.type === 'k') kings.push({ colour, file, advanced });
      score += worth * colour;
    })
  );
  // Kings hide in the corner until most of the board has been cleared.
  kings.forEach(({ colour, file, advanced }) => {
    if (heavyPieces > 2) score += colour * ((file < 3 || file > 5 ? 28 : 0) - advanced * 18);
  });
  return score;
}

/** What taking a piece is worth once everybody has finished taking back, cheapest pieces first. */
function trade(value: number, attackers: number[], defenders: number[]): number {
  if (attackers.length === 0) return 0;
  const [attacker, ...others] = attackers;
  // A king cannot take anything that is protected.
  if (attacker === VALUES.k && defenders.length > 0) return 0;
  return Math.max(0, value - trade(attacker, defenders, others));
}

/** What each side could win by taking something, most valuable first. */
function findTrades(game: Chess) {
  const byBlack: number[] = [];
  const byWhite: number[] = [];
  const getAttackers = (square: Square, colour: Color) =>
    game
      .attackers(square, colour)
      .map((from) => VALUES[game.get(from)!.type])
      .sort((a, b) => a - b);

  game.board().forEach((row) =>
    row.forEach((piece) => {
      if (!piece || piece.type === 'k') return;
      const taker = piece.color === 'w' ? 'b' : 'w';
      const attackers = getAttackers(piece.square, taker);
      if (attackers.length === 0) return;
      const won = trade(VALUES[piece.type], attackers, getAttackers(piece.square, piece.color));
      (taker === 'b' ? byBlack : byWhite).push(won);
    })
  );
  const descending = (a: number, b: number) => b - a;
  return { byBlack: byBlack.sort(descending), byWhite: byWhite.sort(descending) };
}

/** How much the position is about to change, with white to move. */
function lookAhead(game: Chess) {
  const replies = game.moves();
  if (replies.some((reply) => reply.endsWith('#'))) return -MATE;
  const promotion = replies.some((reply) => reply.includes('=')) ? VALUES.q - VALUES.p : 0;
  const { byBlack, byWhite } = findTrades(game);
  // White can save one piece but not two, so a fork still wins something.
  return (byBlack[1] ?? 0) * FORKS - Math.max(byWhite[0] ?? 0, promotion);
}

/**
 * Chooses a move for black, considering one of his options each time `consider` is called so that thinking never holds
 * up the animation. The game is left as it was found in between.
 */
export function createThought(game: Chess, random: () => number = Math.random) {
  const moves = game.moves({ verbose: true });
  const mate = moves.find(({ san }) => san.endsWith('#'));
  const seesMate = mate && random() < SPOTS_MATE;
  const isCareless = random() < FORGETS_TO_CHECK;
  let best = moves[0];
  let bestScore = -Infinity;
  let next = 0;

  return {
    /** Returns the move once he has made up his mind. */
    consider(): Move | null {
      if (mate && seesMate) return mate;
      if (next === moves.length) return best;
      const move = moves[next++];
      game.move(move);
      const isDraw = game.isStalemate() || game.isThreefoldRepetition() || game.isInsufficientMaterial();
      // Having missed mate in one, he should not then find it by accident.
      const change = isCareless || move === mate ? 0 : lookAhead(game);
      const value = isDraw ? 0 : evaluate(game) + change;
      game.undo();
      const score = value + (random() - 0.5) * 2 * MISJUDGES_BY;
      if (score > bestScore) {
        best = move;
        bestScore = score;
      }
      return null;
    },
  };
}
