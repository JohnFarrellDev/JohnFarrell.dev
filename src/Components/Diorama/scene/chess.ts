import * as THREE from 'three';

import { BOARD_SIZE, createChessBoard } from './chessBoard';
import { bar, mergeStatic, mesh, roundedBox } from './geometry';
import { CHESS_CHAIR, CHESS_TABLE } from './layout';
import type { Materials } from './materials';
import { createOutline } from './outline';
import { createChessboardTexture } from './textures';

const SURFACE = 0.0225;

/** The table, the board on it and the chair beside it, which light up together because they all start a game. */
export function createChess(shared: Materials) {
  // Its own copies, because the outline marks everything that shares a material with it.
  const wood = shared.acacia.clone();
  const metal = shared.blackMetal.clone();
  const plastic = shared.blackPlastic.clone();
  const surface = new THREE.MeshStandardMaterial({ map: createChessboardTexture(), roughness: 0.6 });

  const table = new THREE.Group();
  table.position.set(CHESS_TABLE.x, 0, CHESS_TABLE.z);
  table.rotation.y = CHESS_TABLE.yaw;
  const board = createChessBoard(shared);
  board.group.position.y = CHESS_TABLE.height + SURFACE + 0.0005;
  // White sits on the open side of the table and black has his back to the wall.
  board.group.rotation.y = Math.PI / 2;
  const boardBase = createBoardBase(plastic, surface);
  table.add(mergeStatic(createTable(wood, metal)), mergeStatic(boardBase), board.group);

  const chair = createWoodenChair(wood, metal);
  chair.position.set(CHESS_CHAIR.x, 0, CHESS_CHAIR.z);
  chair.rotation.y = -Math.PI / 2;

  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  const tableArea = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.88, 0.68), invisible);
  tableArea.position.y = 0.44;
  table.add(tableArea);
  const chairArea = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.92, 0.5), invisible);
  chairArea.position.y = 0.46;
  chair.add(chairArea);

  const group = new THREE.Group();
  group.add(table, chair);

  return {
    group,
    board,
    touchAreas: [tableArea, chairArea],
    outline: createOutline(group, [wood, metal, plastic, surface]),
    /** 0 = waiting to be sat on, 1 = pulled in to the table. */
    setChair(pulledIn: number) {
      chair.position.x = CHESS_CHAIR.x + CHESS_CHAIR.pullsIn * pulledIn;
    },
  };
}

/** Folding table: acacia top on two crossed pairs of black legs. */
function createTable(wood: THREE.Material, metal: THREE.Material) {
  const table = new THREE.Group();
  const top = CHESS_TABLE.height;
  table.add(mesh(roundedBox(0.8, 0.026, 0.68, 0.012, 3), wood, { position: [0, top - 0.013, 0] }));
  [-0.27, 0.27].forEach((z) => {
    const inner = z * 0.9;
    table.add(
      mesh(bar([-0.33, 0.012, z], [0.29, top - 0.035, z], 0.011), metal),
      mesh(bar([0.33, 0.012, inner], [-0.29, top - 0.035, inner], 0.011), metal)
    );
  });
  table.add(
    mesh(bar([-0.26, 0.09, -0.27], [-0.26, 0.09, 0.27], 0.008), metal),
    mesh(bar([0.26, 0.09, -0.24], [0.26, 0.09, 0.24], 0.008), metal),
    mesh(bar([0.29, top - 0.035, -0.27], [0.29, top - 0.035, 0.27], 0.009), metal),
    mesh(bar([-0.29, top - 0.035, -0.24], [-0.29, top - 0.035, 0.24], 0.009), metal)
  );
  return table;
}

function createBoardBase(plastic: THREE.Material, surface: THREE.Material) {
  const base = new THREE.Group();
  base.add(
    mesh(roundedBox(BOARD_SIZE + 0.05, 0.022, BOARD_SIZE + 0.01, 0.009, 3), plastic, {
      position: [0, CHESS_TABLE.height + 0.011, 0],
    }),
    mesh(new THREE.PlaneGeometry(BOARD_SIZE, BOARD_SIZE), surface, {
      position: [0, CHESS_TABLE.height + SURFACE, 0],
      rotation: [-Math.PI / 2, 0, Math.PI / 2],
      castShadow: false,
    })
  );
  return base;
}

/** Matches the table: a wooden seat and back on thin black legs. Faces -z, and is as high as the computer chair. */
function createWoodenChair(wood: THREE.Material, metal: THREE.Material) {
  const parts = new THREE.Group();
  const seat = 0.4525;
  parts.add(
    mesh(roundedBox(0.42, 0.024, 0.4, 0.012, 3), wood, { position: [0, seat - 0.012, 0] }),
    mesh(roundedBox(0.4, 0.13, 0.018, 0.009, 3), wood, { position: [0, 0.82, 0.232], rotation: [0.1, 0, 0] }),
    mesh(roundedBox(0.39, 0.05, 0.016, 0.008, 3), wood, { position: [0, 0.66, 0.217], rotation: [0.1, 0, 0] })
  );
  [-0.18, 0.18].forEach((x) => {
    parts.add(
      mesh(bar([x * 1.08, 0.012, -0.19], [x, seat - 0.03, -0.165], 0.011), metal),
      mesh(bar([x * 1.08, 0.012, 0.215], [x, seat - 0.03, 0.18], 0.011), metal),
      mesh(bar([x, seat - 0.03, 0.18], [x, 0.875, 0.226], 0.011), metal),
      mesh(bar([x, seat - 0.03, -0.165], [x, seat - 0.03, 0.18], 0.009), metal),
      mesh(bar([x * 1.05, 0.16, -0.18], [x * 1.05, 0.16, 0.2], 0.007), metal)
    );
  });
  parts.add(
    mesh(bar([-0.18, seat - 0.03, -0.165], [0.18, seat - 0.03, -0.165], 0.009), metal),
    mesh(bar([-0.18, seat - 0.03, 0.18], [0.18, seat - 0.03, 0.18], 0.009), metal)
  );
  const chair = new THREE.Group();
  chair.add(mergeStatic(parts));
  return chair;
}
