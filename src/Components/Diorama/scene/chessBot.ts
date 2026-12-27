import type { Chess, Move, PieceSymbol, Square } from 'chess.js';

/*
 * Meant to play like a casual player of around 800: it scores about 3% against Stockfish 11 at skill level 0, which is
 * rated about 1350. John looks at every move he could make and at what could be taken in reply, which
 * is enough to win loose pieces and to avoid leaving his own where they can be taken. He makes mistakes in three ways:
 * he never looks any further ahead than that, his judgement is a little off, and sometimes he forgets to check what
 * his opponent could do next.
 */
const FORGETS_TO_CHECK = 0.15;
/** In hundredths of a pawn. */
const MISJUDGES_BY = 28;
/** How often he notices that he can win on the spot. */
const SPOTS_MATE = 0.85;

const MATE = 100_000;
const VALUES: Record<PieceSymbol, number> = { p: 100, n: 310, b: 320, r: 500, q: 900, k: 0 };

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
      let worth = VALUES[piece.type];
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

/** The most that white could win with one reply, allowing for black taking back. */
function findThreat(game: Chess) {
  let worst = 0;
  for (const reply of game.moves()) {
    if (reply.endsWith('#')) return MATE;
    const promotion = reply.includes('=') ? VALUES.q - VALUES.p : 0;
    let won = 0;
    if (reply.includes('x')) {
      const square = reply.split('x')[1].slice(0, 2) as Square;
      // An empty square means that a pawn is being taken in passing.
      const taken = VALUES[game.get(square)?.type ?? 'p'];
      const attacker = VALUES[(/^[NBRQK]/.test(reply) ? reply[0].toLowerCase() : 'p') as PieceSymbol];
      won = game.isAttacked(square, 'b') ? Math.max(0, taken - attacker) : taken;
    }
    worst = Math.max(worst, won + promotion);
  }
  return worst;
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
      const threat = isCareless || move === mate ? 0 : findThreat(game);
      const value = isDraw ? 0 : evaluate(game) - threat;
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
