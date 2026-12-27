/**
 * Room measurements in metres, taken from the room layout sketch.
 *
 * +x runs along the window wall (left to right), +y is up and +z comes out of the window wall into the room.
 */
export const ROOM = { width: 3.7, depth: 3, height: 2.4, wall: 0.1 } as const;

export const WINDOW = { left: 0.3, right: 1.58, bottom: 0.92, top: 2.12 } as const;

export const DESK = { x: 0.83, z: 0.5, width: 1.4, depth: 0.74, height: 0.74 } as const;

export const MONITOR = { x: 0.83, y: 1.07, z: 0.3, width: 0.82, height: 0.35 } as const;

export const KEYBOARD = { x: 0.76, y: DESK.height, z: 0.7 } as const;

export const MOUSE = { x: 1.1, y: DESK.height, z: 0.7 } as const;

export const REMOTE = { x: 1.22, y: DESK.height + 0.012, z: 0.78 } as const;

/** The seat turns on a post, which is `postZ` behind the middle of it. */
export const CHAIR = { x: 0.79, z: 1.2, postZ: 0.03 } as const;

/** Not quite straight, as nobody lines up a folding table. */
export const CHESS_TABLE = { x: 1.25, z: 2.24, height: 0.7, yaw: -0.06 } as const;

/**
 * John's side of the chess table, with his back to the wall. The chair waits far enough out for him to get into it, and
 * is pulled in by `pullsIn` once he is sitting.
 */
export const CHESS_CHAIR = { x: 0.34, z: CHESS_TABLE.z, pullsIn: 0.27 } as const;

export const CAT_TREE = { x: 3.02, z: 0.46, bedHeight: 1.42 } as const;

/** The middle of Trixie's bed, at the top of the cat tree. */
export const TRIXIE = { x: CAT_TREE.x + 0.12, y: CAT_TREE.bedHeight + 0.012, z: CAT_TREE.z + 0.03 } as const;

/** Where John stands to stroke her: close enough to reach, and to one side so that she can still be seen. */
export const BESIDE_TRIXIE = { x: TRIXIE.x - 0.38, z: TRIXIE.z + 0.41 } as const;

export const LIGHT_SWITCH = { x: 2.24, y: 1.22 } as const;

/** A standing lamp near the front corner, between the drawers and the cat tree in the opening view. `y` is the middle of its shade. */
export const LAMP = { x: 3.42, y: 1.5, z: 2.3 } as const;
