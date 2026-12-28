import * as THREE from 'three';

import { HEIGHTS, createPieceMeshes } from './chessPieces';
import { POSITION, type Piece, parsePosition } from './chessPosition';
import type { Side } from './footsteps';
import type { Materials } from './materials';
import { clamp01, damp, smoothstep } from './math';
import { CHESSBOARD_PLAYABLE } from './textures';

export const BOARD_SIZE = 0.54;
const SQUARE = (BOARD_SIZE * CHESSBOARD_PLAYABLE) / 8;
const PIECE_SCALE = SQUARE * 0.92;
/** How high pieces are lifted over the others, in metres. */
const LIFT = 0.13;

/** John's hand on its way to, holding, and coming back from one of his pieces. All in seconds. */
const REACH = 0.6;
const GRIP = 0.12;
const CARRY = 0.75;
const RETURN = 0.55;

export type Square = `${'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h'}${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;

export interface BoardMove {
  from: Square;
  to: Square;
  /** Where the captured piece was, which is not where the pawn lands when capturing in passing. */
  captured?: Square;
  promotion?: Piece['type'];
  /** The rook's half of castling. */
  rook?: { from: Square; to: Square };
}

export interface Marks {
  selected: Square | null;
  targets: Square[];
  lastMove: Square[];
  check: Square | null;
  /** The square that the arrow keys are on. */
  cursor: Square | null;
}

export interface BoardHand {
  /** What John is reaching for, in the room. */
  point: THREE.Vector3;
  /** 0 = in his lap, 1 = at the point. */
  amount: number;
  side: Side;
  grip: number;
}

interface PlacedPiece {
  type: Piece['type'];
  colour: Piece['colour'];
  /** Null once it has been captured. */
  square: Square | null;
  position: THREE.Vector3;
  scale: number;
  glide: { from: THREE.Vector3; to: THREE.Vector3; time: number; duration: number; lift: number } | null;
}

const NO_MARKS: Marks = { selected: null, targets: [], lastMove: [], check: null, cursor: null };

export function toSquare(file: number, rank: number) {
  return `${'abcdefgh'[file]}${rank + 1}` as Square;
}

export function fromSquare(square: Square) {
  return { file: 'abcdefgh'.indexOf(square[0]), rank: Number(square[1]) - 1 };
}

function locate(square: Square) {
  const { file, rank } = fromSquare(square);
  return new THREE.Vector3((file - 3.5) * SQUARE, 0, (3.5 - rank) * SQUARE);
}

/** The pieces, and everything drawn on top of the squares. White sits at +z, and y is 0 on the surface. */
export function createChessBoard(materials: Materials) {
  const group = new THREE.Group();
  const meshes = createPieceMeshes(materials);
  const marks = createMarks();
  group.add(meshes.group, marks.group);

  let pieces: PlacedPiece[] = [];
  /** The move John is making by hand, and how long he has been at it. */
  let handMove: { move: BoardMove; piece: PlacedPiece; time: number; hasLanded: boolean } | null = null;
  let held: PlacedPiece | null = null;
  let needsPlacing = true;
  let highlighted: Square | null = null;
  const hand: BoardHand = { point: new THREE.Vector3(), amount: 0, side: 1, grip: 0 };

  const find = (square: Square) => pieces.find((piece) => piece.square === square);

  function glide(piece: PlacedPiece, to: THREE.Vector3, duration: number, lift: number) {
    piece.glide = { from: piece.position.clone(), to, time: 0, duration, lift };
  }

  /** Captured pieces stand in rows beside the board, in front of whoever captured them. */
  function capture(square: Square) {
    const piece = find(square);
    if (!piece) return;
    piece.square = null;
    const index = pieces.filter(({ square: at, colour }) => at === null && colour === piece.colour).length - 1;
    const side = piece.colour === 'black' ? 1 : -1;
    const across = (Math.floor(index / 2) - 3.5) * SQUARE * 1.05;
    glide(piece, new THREE.Vector3(across, -0.0225, side * (0.325 + (index % 2) * 0.042)), 0.45, LIFT);
  }

  function land(piece: PlacedPiece, { to, promotion, rook }: BoardMove) {
    piece.square = to;
    if (promotion) piece.type = promotion;
    const castled = rook && find(rook.from);
    if (castled) {
      castled.square = rook.to;
      glide(castled, locate(rook.to), 0.45, LIFT);
    }
  }

  function updateHand(delta: number) {
    if (!handMove) {
      // Only still up if he was interrupted.
      hand.amount = damp(hand.amount, 0, 8, delta);
      hand.grip = damp(hand.grip, 0, 8, delta);
      return;
    }
    const { move, piece } = handMove;
    handMove.time += delta;
    const { time } = handMove;
    const from = locate(move.from);
    const to = locate(move.to);
    const carried = smoothstep(REACH + GRIP, REACH + GRIP + CARRY, time);

    if (!handMove.hasLanded) {
      piece.position.lerpVectors(from, to, carried);
      piece.position.y = Math.sin(carried * Math.PI) * LIFT * 0.8;
      if (move.captured && carried > 0.55) {
        capture(move.captured);
        move.captured = undefined;
      }
      if (carried === 1) {
        handMove.hasLanded = true;
        land(piece, move);
      }
    }
    const lands = REACH + GRIP * 2 + CARRY;
    hand.amount = smoothstep(0, REACH, time) * smoothstep(lands + RETURN, lands, time);
    hand.grip = smoothstep(REACH, REACH + GRIP, time) * smoothstep(lands, lands - GRIP, time);
    // The piece might be captured while his hand is still on its way back.
    hand.point.copy(handMove.hasLanded ? to : piece.position);
    hand.point.y += HEIGHTS[piece.type] * PIECE_SCALE * 0.8;
    // Comes down from above rather than through the pieces in front.
    hand.point.y += (1 - hand.amount) * 0.12;
    group.localToWorld(hand.point);
    if (time >= lands + RETURN) {
      handMove = null;
    }
  }

  function setPieces(position: Piece[], isAnimated: boolean) {
    const previous = pieces;
    handMove = null;
    held = null;
    pieces = position.map(({ type, colour, file, rank }) => {
      const square = toSquare(file, rank);
      const home = locate(square);
      // Reuse a matching piece that is already somewhere on the table, so that it is seen being put back.
      const index = previous.findIndex((piece) => piece.type === type && piece.colour === colour);
      const [reused] = index === -1 ? [] : previous.splice(index, 1);
      const piece: PlacedPiece = { type, colour, square, position: home.clone(), scale: PIECE_SCALE, glide: null };
      if (isAnimated && reused) {
        piece.position.copy(reused.position);
        glide(piece, home, 0.5 + (file + rank) * 0.03, LIFT * 0.6);
      } else if (isAnimated) {
        piece.position.y = 0.25;
        glide(piece, home, 0.5 + (file + rank) * 0.03, 0);
      }
      return piece;
    });
    needsPlacing = true;
  }

  setPieces(parsePosition(POSITION), false);
  // Straight away, so that everything about the board exists by the time its shadows are set up.
  meshes.place(pieces, null);

  return {
    group,
    hand,
    setPieces,
    resize: meshes.resize,
    /** Outlines the piece on a square, if there is one. */
    highlight(square: Square | null) {
      if (square === highlighted) return;
      highlighted = square;
      needsPlacing = true;
    },
    setMarks: marks.show,
    clearMarks: () => marks.show(NO_MARKS),
    /** Whether John has yet to put down the piece that he is moving. */
    isHandBusy: () => handMove !== null && !handMove.hasLanded,
    isMoving: () => handMove !== null || pieces.some((piece) => piece.glide),
    /** Moves a piece by itself, for the visitor. */
    play(move: BoardMove) {
      const piece = find(move.from);
      if (!piece) return;
      if (move.captured) capture(move.captured);
      glide(piece, locate(move.to), held === piece ? 0.12 : 0.35, held === piece ? 0 : LIFT * 0.6);
      held = null;
      land(piece, move);
    },
    /** Has John pick the piece up and put it down. */
    playByHand(move: BoardMove) {
      const piece = find(move.from);
      if (!piece) return;
      // Whichever hand is nearer to the middle of the move. He faces the other way, so his right is towards the a-file.
      const middle = (locate(move.from).x + locate(move.to).x) / 2;
      hand.side = middle < 0 ? 1 : -1;
      handMove = { move: { ...move }, piece, time: 0, hasLanded: false };
    },
    finishHandMove() {
      if (!handMove) return;
      const { move, piece, hasLanded } = handMove;
      handMove = null;
      if (hasLanded) return;
      if (move.captured) capture(move.captured);
      glide(piece, locate(move.to), 0.3, 0);
      land(piece, move);
    },
    /** Holds a piece above a point while it is being dragged, or puts it back where it came from. */
    drag(square: Square, point: THREE.Vector3 | null) {
      const piece = find(square);
      if (!piece) return;
      if (!point) {
        held = null;
        glide(piece, locate(square), 0.2, 0);
        return;
      }
      held = piece;
      piece.glide = null;
      const edge = BOARD_SIZE / 2;
      piece.position.set(
        THREE.MathUtils.clamp(point.x, -edge, edge),
        0.035,
        THREE.MathUtils.clamp(point.z, -edge, edge)
      );
      needsPlacing = true;
    },
    /** Which square a ray points at. Pieces stand up from the board, so clicking the top of one counts as its square. */
    findSquare(
      worldRay: THREE.Ray,
      { ignorePieces = false } = {}
    ): { square: Square | null; point: THREE.Vector3 | null } {
      group.updateWorldMatrix(true, false);
      const ray = worldRay.clone().applyMatrix4(group.matrixWorld.clone().invert());
      const point = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      if (!ignorePieces) {
        const top = new THREE.Vector3();
        const onRay = new THREE.Vector3();
        let nearest: PlacedPiece | null = null;
        let nearestDistance = Infinity;
        pieces.forEach((piece) => {
          if (!piece.square) return;
          top.copy(piece.position).y += HEIGHTS[piece.type] * PIECE_SCALE;
          const isHit = ray.distanceSqToSegment(piece.position, top, onRay) < (PIECE_SCALE * 0.36) ** 2;
          const distance = onRay.distanceTo(ray.origin);
          if (!isHit || distance > nearestDistance) return;
          nearest = piece;
          nearestDistance = distance;
        });
        if (nearest) return { square: (nearest as PlacedPiece).square, point };
      }
      if (!point) return { square: null, point };
      const file = Math.floor(point.x / SQUARE + 4);
      const rank = Math.floor(4 - point.z / SQUARE);
      const isOnBoard = file >= 0 && file < 8 && rank >= 0 && rank < 8;
      return { square: isOnBoard ? toSquare(file, rank) : null, point };
    },
    update(delta: number) {
      updateHand(delta);
      let hasMoved = handMove !== null || needsPlacing;
      pieces.forEach((piece) => {
        if (!piece.glide) return;
        hasMoved = true;
        const { from, to, duration, lift } = piece.glide;
        piece.glide.time += delta;
        const progress = clamp01(piece.glide.time / duration);
        piece.position.lerpVectors(from, to, smoothstep(0, 1, progress));
        piece.position.y += Math.sin(progress * Math.PI) * lift;
        if (progress === 1) piece.glide = null;
      });
      if (hasMoved) meshes.place(pieces, (highlighted && find(highlighted)) ?? null);
      needsPlacing = false;
    },
  };
}

/** Flat shapes laid over the squares to show what is selected, where it can go, and what has just happened. */
function createMarks() {
  const group = new THREE.Group();
  const tile = new THREE.PlaneGeometry(SQUARE, SQUARE).rotateX(-Math.PI / 2);
  const dot = new THREE.CircleGeometry(SQUARE * 0.17, 24).rotateX(-Math.PI / 2);
  const frame = new THREE.RingGeometry(SQUARE * 0.58, SQUARE * 0.68, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
  const paint = (color: string, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, toneMapped: false });

  const createPool = (size: number, geometry: THREE.BufferGeometry, material: THREE.Material, height: number) => {
    const pool = Array.from({ length: size }, () => {
      const mark = new THREE.Mesh(geometry, material);
      mark.position.y = height;
      mark.visible = false;
      group.add(mark);
      return mark;
    });
    return (squares: (Square | null)[]) =>
      pool.forEach((mark, index) => {
        const square = squares[index];
        mark.visible = Boolean(square);
        if (square) mark.position.setX(locate(square).x).setZ(locate(square).z);
      });
  };
  const showLastMove = createPool(2, tile, paint('#f2c14e', 0.5), 0.0006);
  const showCheck = createPool(1, tile, paint('#e5484d', 0.65), 0.0009);
  const showSelected = createPool(1, tile, paint('#14b8c6', 0.65), 0.0012);
  // A queen in the middle of an empty board has 27 squares to choose from.
  const showTargets = createPool(27, dot, paint('#14b8c6', 0.9), 0.0015);
  const showCursor = createPool(1, frame, paint('#14b8c6', 1), 0.0018);

  return {
    group,
    show({ selected, targets, lastMove, check, cursor }: Marks) {
      showLastMove(lastMove);
      showCheck([check]);
      showSelected([selected]);
      showTargets(targets);
      showCursor([cursor]);
    },
  };
}
