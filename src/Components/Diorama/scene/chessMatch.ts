import type { Chess, Move } from 'chess.js';
import type * as THREE from 'three';

import { type BoardMove, type Square, type createChessBoard, fromSquare, toSquare } from './chessBoard';
import type { createThought } from './chessBot';
import { parsePosition } from './chessPosition';
import { clamp } from './math';

export interface ChessStatus {
  message: string;
  isOver: boolean;
  /** What is on the square that the arrow keys have reached, for screen readers. */
  cursor: string;
}

interface MatchOptions {
  board: ReturnType<typeof createChessBoard>;
  reducedMotion: boolean;
  /** John can only move once he has sat down. */
  isJohnReady: () => boolean;
  /** Called with null once the game has been left. */
  onChange: (status: ChessStatus | null) => void;
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
/** The least time John spends on a move, in seconds, plus up to as much again. */
const THINKING = 0.9;

/** The rules and the bot are only needed by people who play, so they are not part of the page until then. */
async function loadRules() {
  const [rules, bot] = await Promise.all([import('chess.js'), import('./chessBot')]);
  return { createGame: () => new rules.Chess(), createThought: bot.createThought };
}

function toBoardMove(move: Move): BoardMove {
  const { from, to, promotion, color } = move;
  const rank = color === 'w' ? 1 : 8;
  let captured: Square | undefined;
  if (move.isEnPassant()) captured = `${to[0]}${from[1]}` as Square;
  else if (move.isCapture()) captured = to;
  let rook: BoardMove['rook'];
  if (move.isKingsideCastle()) rook = { from: `h${rank}`, to: `f${rank}` };
  if (move.isQueensideCastle()) rook = { from: `a${rank}`, to: `d${rank}` };
  return { from, to, captured, promotion, rook };
}

/** A game between the visitor, who is white, and John. */
export function createChessMatch({ board, reducedMotion, isJohnReady, onChange }: MatchOptions) {
  let rules: Awaited<ReturnType<typeof loadRules>> | null = null;
  let game: Chess | null = null;
  let isPlaying = false;
  let selected: Square | null = null;
  let cursor: Square | null = null;
  let picked: { square: Square; wasSelected: boolean } | null = null;
  let thought: { process: ReturnType<typeof createThought>; choice: Move | null; time: number; length: number } | null =
    null;
  /** John's move, from when he reaches for the piece until he has put it down. */
  let isJohnMoving = false;
  let lastShown = '';

  const isVisitorsTurn = () => game !== null && game.turn() === 'w' && !game.isGameOver() && !isJohnMoving;
  const getTargets = (square: Square) => game?.moves({ square, verbose: true }).map(({ to }) => to) ?? [];
  const isOwnPiece = (square: Square) => game?.get(square)?.color === 'w';

  function describe() {
    if (!game) return 'Setting up the board…';
    const history = game.history();
    if (isJohnMoving) return 'John is moving…';
    if (game.isCheckmate()) return game.turn() === 'b' ? 'Checkmate. You win!' : 'Checkmate. John wins.';
    if (game.isStalemate()) return 'Stalemate. It’s a draw.';
    if (game.isGameOver()) return 'It’s a draw.';
    if (game.turn() === 'b') return isJohnReady() ? 'John is thinking…' : 'John is on his way over…';
    if (history.length === 0) return 'You’re white. Your move.';
    return `John played ${history[history.length - 1]}. ${game.isCheck() ? 'You’re in check.' : 'Your move.'}`;
  }

  function describeCursor() {
    if (!game || !cursor) return '';
    const piece = game.get(cursor);
    const contents = piece ? `${piece.color === 'w' ? 'white' : 'black'} ${NAMES[piece.type]}` : 'empty';
    const canMoveHere = selected && getTargets(selected).includes(cursor) ? ', can move here' : '';
    return `${cursor}, ${contents}${cursor === selected ? ', selected' : canMoveHere}`;
  }

  /** Tells the page what is going on, whenever that has changed. */
  function report() {
    const status = {
      message: describe(),
      isOver: Boolean(game?.isGameOver() && !isJohnMoving),
      cursor: describeCursor(),
    };
    const shown = JSON.stringify(status);
    if (shown === lastShown) return;
    lastShown = shown;
    onChange(status);
  }

  function showMarks() {
    const last = isJohnMoving ? undefined : game?.history({ verbose: true }).at(-1);
    const king = game?.isCheck() && !isJohnMoving ? game.findPiece({ type: 'k', color: game.turn() })[0] : undefined;
    board.setMarks({
      selected,
      targets: selected ? getTargets(selected) : [],
      lastMove: last ? [last.from, last.to] : [],
      check: king ?? null,
      cursor,
    });
  }

  function refresh() {
    showMarks();
    report();
  }

  function begin() {
    if (!rules) return;
    game = rules.createGame();
    selected = null;
    picked = null;
    thought = null;
    isJohnMoving = false;
    refresh();
  }

  function moveTo(target: Square) {
    if (!game || !selected || !getTargets(selected).includes(target)) return false;
    // Always a queen, which is nearly always what anybody wants.
    const move = game.move({ from: selected, to: target, promotion: 'q' });
    board.play(toBoardMove(move));
    selected = null;
    refresh();
    return true;
  }

  function press(square: Square | null) {
    if (!isVisitorsTurn()) return;
    if (square && moveTo(square)) return;
    selected = square && square !== selected && isOwnPiece(square) ? square : null;
    refresh();
  }

  function think(delta: number) {
    if (!game || !rules || game.turn() !== 'b' || game.isGameOver() || !isJohnReady() || board.isMoving()) return;
    thought ??= {
      process: rules.createThought(game),
      choice: null,
      time: 0,
      length: THINKING * (1 + Math.random()),
    };
    thought.time += delta;
    thought.choice ??= thought.process.consider();
    if (!thought.choice || thought.time < thought.length) return;

    const move = toBoardMove(game.move(thought.choice.san));
    thought = null;
    if (reducedMotion) {
      board.play(move);
      showMarks();
    } else {
      isJohnMoving = true;
      board.playByHand(move);
    }
  }

  return {
    isPlaying: () => isPlaying,
    isThinking: () => thought !== null,
    /** Sets the pieces up again and starts a fresh game. */
    async start() {
      const isFirstGame = !isPlaying;
      isPlaying = true;
      cursor = isFirstGame ? null : cursor;
      game = null;
      isJohnMoving = false;
      lastShown = '';
      board.setPieces(parsePosition(START), !reducedMotion);
      refresh();
      rules ??= await loadRules();
      if (isPlaying) begin();
    },
    leave() {
      isPlaying = false;
      // Nobody is there to finish the move, so put the piece where it was going.
      board.finishHandMove();
      game = null;
      thought = null;
      selected = null;
      cursor = null;
      isJohnMoving = false;
      board.clearMarks();
      board.highlight(null);
      onChange(null);
    },
    /** Picks up one of the visitor's pieces, so that it can either be dragged or left selected. */
    pickUp(ray: THREE.Ray) {
      const { square } = board.findSquare(ray);
      if (!square || !isVisitorsTurn() || !isOwnPiece(square)) return false;
      picked = { square, wasSelected: selected === square };
      selected = square;
      cursor = null;
      refresh();
      return true;
    },
    drag(ray: THREE.Ray) {
      if (picked) board.drag(picked.square, board.findSquare(ray, { ignorePieces: true }).point);
    },
    /** `ray` is null if the pointer was taken away, such as by the browser. */
    putDown(ray: THREE.Ray | null, wasDragged: boolean) {
      if (!picked) return;
      const { square, wasSelected } = picked;
      picked = null;
      if (wasDragged || !ray) {
        const target = ray && board.findSquare(ray, { ignorePieces: true }).square;
        if (!target || !moveTo(target)) board.drag(square, null);
      } else if (wasSelected) {
        press(square);
      }
    },
    isHolding: () => picked !== null,
    click(ray: THREE.Ray) {
      cursor = null;
      press(board.findSquare(ray).square);
    },
    /** Outlines the piece that clicking here would use, or the one being held. Returns whether a click would do anything. */
    hover(ray: THREE.Ray | null) {
      const square = picked ? picked.square : ray && board.findSquare(ray).square;
      const canClick =
        square !== null &&
        isVisitorsTurn() &&
        (isOwnPiece(square) || (selected !== null && getTargets(selected).includes(square)));
      board.highlight(canClick ? square : null);
      return canClick;
    },
    /** Arrow keys move around the board, and enter or space do the same as a click. Returns whether the key was used. */
    pressKey(key: string) {
      const step = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[key];
      if (step) {
        const { file, rank } = fromSquare(cursor ?? 'e1');
        cursor = toSquare(clamp(file + step[0], 0, 7), clamp(rank + step[1], 0, 7));
        refresh();
        return true;
      }
      if ((key === 'Enter' || key === ' ') && cursor) {
        press(cursor);
        return true;
      }
      return false;
    },
    update(delta: number) {
      board.update(delta);
      if (!isPlaying) return;
      if (isJohnMoving && !board.isHandBusy()) {
        isJohnMoving = false;
        showMarks();
      }
      think(delta);
      report();
    },
  };
}
