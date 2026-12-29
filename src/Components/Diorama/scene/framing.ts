import { CHESS_TABLE, ROOM } from './layout';
import { wheelZoomFactor } from './wheelZoom';

/*
 * How the room is framed when the page opens. The loading skeleton is drawn with the same numbers as the real camera
 * so that one lands exactly on top of the other. Keep three.js out of this file, as the skeleton cannot wait for it.
 */
export const FIELD_OF_VIEW = 26;
export const TARGET: [number, number, number] = [ROOM.width / 2, 0.85, ROOM.depth / 2 - 0.1];
export const START = { azimuth: 0.62, polar: 1.17 };
/** How much further away the camera starts than where the room fills its stage, which is one notch of a mouse wheel. */
export const START_ZOOM = wheelZoomFactor({ deltaY: 100, deltaMode: 0, ctrlKey: false });

/** The space that the page leaves for the room, in pixels from the top left of the canvas. */
export interface Stage {
  x: number;
  y: number;
  width: number;
  height: number;
}

const SLAB = 0.03;
const [left, right, front] = [-ROOM.wall - SLAB, ROOM.width + SLAB, ROOM.depth + SLAB];
/** Every corner that can be the outermost part of the room in the opening view. */
const CORNERS: [number, number, number][] = [
  [left, -0.155, front],
  [right, -0.155, front],
  [right, -0.155, left],
  [left, ROOM.height, front],
  [left, ROOM.height, left],
  [right, ROOM.height, left],
];

/** How much of the picture the room takes up, in the same units as `projectPoint`. */
export function measureRoom(distance: number) {
  const points = CORNERS.map((corner) => projectPoint(corner, distance));
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/**
 * Fits the room into its stage, with a little space around it. The canvas is larger, so nothing is cut off once the room
 * is turned.
 */
export function frameRoom(width: number, height: number, stage: Stage = { x: 0, y: 0, width, height }) {
  const slope = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
  let distance = 12;
  let pixelsPerMetre = 1;
  let room = measureRoom(distance);
  // Moving the camera changes the perspective, and so the size of the room, by a little less each time.
  for (let round = 0; round < 12; round++) {
    pixelsPerMetre = Math.max(1, Math.min(stage.width / room.width, stage.height / room.height) / START_ZOOM);
    distance = height / 2 / pixelsPerMetre / slope;
    room = measureRoom(distance);
  }
  return {
    ...START,
    target: TARGET,
    distance,
    /** Slides the picture, rather than the camera, so that the room is seen from the same angle wherever it is. */
    offsetX: width / 2 - (stage.x + stage.width / 2) + (room.x + room.width / 2) * pixelsPerMetre,
    offsetY: height / 2 - (stage.y + stage.height / 2) + (room.y + room.height / 2) * pixelsPerMetre,
  };
}

/**
 * Over the visitor's side of the chessboard, with John on the far side. Steep enough for the pieces in front not to hide
 * the ones behind.
 */
const BOARD_START = { azimuth: Math.PI / 2 + CHESS_TABLE.yaw, polar: 0.5 };
/** How much has to fit around the board, in metres. */
const BOARD_VIEW = { width: 0.72, height: 1.16 };

export function frameBoard(width: number, height: number) {
  const slope = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
  const distance = Math.max(BOARD_VIEW.height, (BOARD_VIEW.width * height) / width) / 2 / slope;
  const target: [number, number, number] = [CHESS_TABLE.x - 0.13, CHESS_TABLE.height + 0.04, CHESS_TABLE.z];
  return { ...BOARD_START, target, distance, offsetX: 0, offsetY: -28 };
}

/** Where a point in the room appears, in metres right of and below the centre of the picture. */
export function projectPoint([x, y, z]: readonly [number, number, number], distance: number): [number, number] {
  const [dx, dy, dz] = [x - TARGET[0], y - TARGET[1], z - TARGET[2]];
  const { azimuth, polar } = START;
  const right = dx * Math.cos(azimuth) - dz * Math.sin(azimuth);
  const outward = dx * Math.sin(azimuth) + dz * Math.cos(azimuth);
  const up = dy * Math.sin(polar) - outward * Math.cos(polar);
  const nearer = dy * Math.cos(polar) + outward * Math.sin(polar);
  const scale = distance / (distance - nearer);
  return [right * scale, -up * scale];
}
