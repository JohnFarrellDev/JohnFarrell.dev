import * as THREE from 'three';

import { POSITION, type Piece, type PieceType, parsePosition } from './chessPosition';
import { bar, cylinder, mergeStatic, mesh, roundedBox } from './geometry';
import { CHESS_TABLE } from './layout';
import type { Materials } from './materials';
import { CHESSBOARD_PLAYABLE, createChessboardTexture } from './textures';

const BOARD_SIZE = 0.54;
const SQUARE = (BOARD_SIZE * CHESSBOARD_PLAYABLE) / 8;

/** Half silhouettes as [radius, height] pairs, spun into shape on the lathe. */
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

export function createChess(materials: Materials) {
  const group = new THREE.Group();
  group.position.set(CHESS_TABLE.x, 0, CHESS_TABLE.z);
  group.rotation.y = -0.06;
  group.add(createTable(materials), createBoard(materials));
  return mergeStatic(group);
}

/** Folding table: acacia top on two crossed pairs of black legs. */
function createTable({ acacia, blackMetal }: Materials) {
  const table = new THREE.Group();
  const top = CHESS_TABLE.height;
  table.add(mesh(roundedBox(0.8, 0.026, 0.68, 0.012, 3), acacia, { position: [0, top - 0.013, 0] }));
  [-0.27, 0.27].forEach((z) => {
    const inner = z * 0.9;
    table.add(
      mesh(bar([-0.33, 0.012, z], [0.29, top - 0.035, z], 0.011), blackMetal),
      mesh(bar([0.33, 0.012, inner], [-0.29, top - 0.035, inner], 0.011), blackMetal)
    );
  });
  table.add(
    mesh(bar([-0.26, 0.09, -0.27], [-0.26, 0.09, 0.27], 0.008), blackMetal),
    mesh(bar([0.26, 0.09, -0.24], [0.26, 0.09, 0.24], 0.008), blackMetal),
    mesh(bar([0.29, top - 0.035, -0.27], [0.29, top - 0.035, 0.27], 0.009), blackMetal),
    mesh(bar([-0.29, top - 0.035, -0.24], [-0.29, top - 0.035, 0.24], 0.009), blackMetal)
  );
  return table;
}

function createBoard(materials: Materials) {
  const board = new THREE.Group();
  board.position.y = CHESS_TABLE.height;
  const surface = new THREE.MeshStandardMaterial({ map: createChessboardTexture(), roughness: 0.6 });
  board.add(
    mesh(roundedBox(BOARD_SIZE + 0.05, 0.022, BOARD_SIZE + 0.01, 0.009, 3), materials.blackPlastic, {
      position: [0, 0.011, 0],
    }),
    mesh(new THREE.PlaneGeometry(BOARD_SIZE, BOARD_SIZE), surface, {
      position: [0, 0.0225, 0],
      rotation: [-Math.PI / 2, 0, 0],
      castShadow: false,
    })
  );
  parsePosition(POSITION).forEach((piece) => board.add(createPiece(piece, materials)));
  return board;
}

function createPiece({ type, colour, file, rank }: Piece, { lightWood, ebony }: Materials) {
  const material = colour === 'white' ? lightWood : ebony;
  const piece = new THREE.Group();
  piece.position.set((file - 3.5) * SQUARE, 0.023, (3.5 - rank) * SQUARE);
  piece.scale.setScalar(SQUARE * 0.92);

  const profile = PROFILES[type].map(([radius, height]) => new THREE.Vector2(radius, height));
  piece.add(mesh(new THREE.LatheGeometry(profile, 20), material));

  if (type === 'n') piece.add(createHorseHead(material, colour === 'white' ? 1 : -1));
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

function createHorseHead(material: THREE.Material, facing: 1 | -1) {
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
  return mesh(geometry, material, { position: [0, 0.4, 0], rotation: [0, (facing * Math.PI) / 2, 0] });
}
