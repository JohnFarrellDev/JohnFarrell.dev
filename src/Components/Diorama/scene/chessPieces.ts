import * as THREE from 'three';

import { batch, createBatchedMesh, createMaterial, createRig, joinPieces } from './batch';
import type { Piece, PieceType } from './chessPosition';
import { cylinder, mesh, roundedBox } from './geometry';
import type { Materials } from './materials';
import { createPieceOutline } from './outline';

/** Half silhouettes as [radius, height] pairs in squares, spun into shape on the lathe. */
const PROFILES: Record<PieceType, [number, number][]> = {
  p: [
    [0.42, 0],
    [0.42, 0.12],
    [0.3, 0.2],
    [0.17, 0.42],
    [0.15, 0.62],
    [0.27, 0.68],
    [0.16, 0.74],
    [0.25, 0.88],
    [0.22, 1.04],
    [0, 1.14],
  ],
  r: [
    [0.44, 0],
    [0.44, 0.14],
    [0.32, 0.24],
    [0.24, 0.5],
    [0.22, 0.95],
    [0.32, 1.05],
    [0.34, 1.32],
    [0.22, 1.32],
    [0.22, 1.2],
    [0, 1.2],
  ],
  n: [
    [0.44, 0],
    [0.44, 0.14],
    [0.34, 0.24],
    [0.28, 0.4],
    [0, 0.42],
  ],
  b: [
    [0.44, 0],
    [0.44, 0.14],
    [0.3, 0.26],
    [0.18, 0.6],
    [0.15, 0.95],
    [0.29, 1.02],
    [0.17, 1.1],
    [0.26, 1.3],
    [0.16, 1.52],
    [0.05, 1.6],
    [0.06, 1.68],
    [0, 1.72],
  ],
  q: [
    [0.46, 0],
    [0.46, 0.15],
    [0.32, 0.28],
    [0.19, 0.7],
    [0.16, 1.2],
    [0.31, 1.28],
    [0.19, 1.36],
    [0.31, 1.72],
    [0.2, 1.74],
    [0.1, 1.82],
    [0.08, 1.9],
    [0, 1.94],
  ],
  k: [
    [0.46, 0],
    [0.46, 0.15],
    [0.33, 0.28],
    [0.2, 0.75],
    [0.17, 1.3],
    [0.33, 1.38],
    [0.2, 1.47],
    [0.3, 1.86],
    [0.12, 1.94],
    [0, 1.96],
  ],
};

/** How tall each piece is, in squares. */
export const HEIGHTS: Record<PieceType, number> = { p: 1.14, r: 1.44, n: 1.62, b: 1.72, q: 1.94, k: 2.28 };

/** Captured pieces stay on the table, so there are never more than there were at the start. */
const MOST_PIECES = 32;
const KNIGHT_TURN = 0.95;

interface DrawnPiece extends Pick<Piece, 'type' | 'colour'> {
  position: THREE.Vector3;
  scale: number;
}

/** Draws every piece together, each standing wherever it has got to. */
export function createPieceMeshes({ lightWood, darkWood }: Materials) {
  const group = new THREE.Group();
  const outline = createPieceOutline();
  const shapes = {} as Record<PieceType, THREE.BufferGeometry>;
  (Object.keys(PROFILES) as PieceType[]).forEach((type) => {
    [{ geometry: shapes[type] }] = batch(createPiece(type, lightWood));
  });

  const spots = Array.from({ length: MOST_PIECES }, () => {
    const spot = new THREE.Object3D();
    spot.matrixAutoUpdate = false;
    return spot;
  });
  const rig = createRig([group, ...spots]);
  const unused = { start: 0, count: 0 };
  const set = createBatchedMesh(
    new THREE.BufferGeometry(),
    createMaterial(lightWood, 'paint', rig),
    { back: unused, both: unused },
    rig
  );
  set.receiveShadow = true;
  group.add(outline.group, ...spots, set);
  /** Which pieces the shared geometry has been made for. It only changes with a new game or a promotion. */
  let made = '';

  function make(pieces: DrawnPiece[]) {
    const needed = pieces.map(({ type, colour }) => colour + type).join();
    if (needed === made) return;
    made = needed;
    const { geometry, casters } = joinPieces(
      pieces.map(({ type, colour }, index) => ({
        geometry: shapes[type],
        matrix: new THREE.Matrix4(),
        material: colour === 'white' ? lightWood : darkWood,
        part: index + 1,
        shadow: 'back',
        isBack: false,
      })),
      'paint'
    );
    set.geometry.dispose();
    set.geometry = geometry;
    set.userData.casters = casters;
  }

  const size = new THREE.Vector3();
  const upright = new THREE.Vector3(0, 1, 0);
  const turn = new THREE.Quaternion();

  return {
    group,
    resize: outline.resize,
    /** Moves every piece to where it is now, with an outline around one of them. */
    place<T extends DrawnPiece>(pieces: T[], outlined: T | null) {
      make(pieces);
      outline.hide();
      pieces.forEach((piece, index) => {
        const { type, colour, position, scale } = piece;
        const { matrix } = spots[index];
        // Knights look across the board, but turned enough to be recognised from behind and above.
        turn.setFromAxisAngle(upright, (colour === 'white' ? 0 : Math.PI) + (type === 'n' ? KNIGHT_TURN : 0));
        matrix.compose(position, turn, size.setScalar(scale));
        spots[index].matrixWorldNeedsUpdate = true;
        if (piece === outlined) outline.show(shapes[type], matrix);
      });
    },
    dispose() {
      Object.values(shapes).forEach((shape) => shape.dispose());
    },
  };
}

function createPiece(type: PieceType, material: THREE.Material) {
  const piece = new THREE.Group();
  const profile = PROFILES[type].map(([radius, height]) => new THREE.Vector2(radius, height));
  piece.add(mesh(new THREE.LatheGeometry(profile, 20), material));

  if (type === 'n') piece.add(createHorseHead(material));
  if (type === 'k') {
    piece.add(
      mesh(roundedBox(0.1, 0.36, 0.09, 0.03), material, { position: [0, 2.1, 0] }),
      mesh(roundedBox(0.28, 0.1, 0.09, 0.03), material, { position: [0, 2.14, 0] })
    );
  }
  if (type === 'r') {
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      piece.add(
        mesh(cylinder(0.075, 0.075, 0.14, 8), material, {
          position: [Math.cos(angle) * 0.27, 1.37, Math.sin(angle) * 0.27],
        })
      );
    }
  }
  return piece;
}

function createHorseHead(material: THREE.Material) {
  const outline = new THREE.Shape();
  outline.moveTo(-0.24, 0);
  outline.bezierCurveTo(-0.34, 0.5, -0.26, 0.9, 0.02, 1.08);
  outline.lineTo(0.08, 1.22);
  outline.lineTo(0.14, 1.04);
  outline.bezierCurveTo(0.3, 0.98, 0.42, 0.8, 0.5, 0.66);
  outline.bezierCurveTo(0.5, 0.52, 0.38, 0.48, 0.28, 0.56);
  outline.bezierCurveTo(0.14, 0.6, 0.1, 0.54, 0.12, 0.44);
  outline.bezierCurveTo(0.24, 0.3, 0.26, 0.14, 0.24, 0);
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth: 0.14,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.07,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geometry.translate(0, 0, -0.07);
  // Knights look across the board at their opponent.
  return mesh(geometry, material, { position: [0, 0.4, 0], rotation: [0, Math.PI / 2, 0] });
}
