import * as THREE from 'three';

import { batch } from './batch';
import { type Vec3, cylinder, deform, mesh, roundedBox, tube } from './geometry';
import { CAT_TREE, TRIXIE } from './layout';
import type { Materials } from './materials';

export function createCatTree(materials: Materials) {
  const tree = new THREE.Group();
  const { plush, rope } = materials;
  const hollow = new THREE.MeshStandardMaterial({ color: '#2f2d31', roughness: 1 });

  const addBoard = (size: Vec3, position: Vec3) => tree.add(mesh(roundedBox(...size, 0.022, 4), plush, { position }));
  const addPost = (x: number, z: number, bottom: number, top: number) => {
    const height = top - bottom;
    const cuff = Math.min(0.09, height * 0.24);
    tree.add(
      mesh(cylinder(0.044, 0.044, height - cuff * 2), rope, { position: [x, (bottom + top) / 2, z] }),
      mesh(cylinder(0.05, 0.05, cuff), plush, { position: [x, bottom + cuff / 2, z] }),
      mesh(cylinder(0.05, 0.05, cuff), plush, { position: [x, top - cuff / 2, z] })
    );
  };

  addBoard([0.62, 0.055, 0.52], [0, 0.03, 0]);
  addPost(-0.22, 0.17, 0.05, 0.43);
  addPost(-0.22, -0.17, 0.05, 0.43);
  addPost(0.22, 0.17, 0.05, 0.43);
  addPost(0.22, -0.17, 0.05, 0.43);
  addBoard([0.62, 0.05, 0.5], [0, 0.45, 0]);

  // Hideaway box with its round doorway.
  tree.add(mesh(roundedBox(0.34, 0.3, 0.36, 0.035, 5), plush, { position: [0.12, 0.625, 0.03] }));
  const addDoor = (position: Vec3, rotation: Vec3) =>
    tree.add(
      mesh(new THREE.CircleGeometry(0.086, 32), hollow, { position, rotation, castShadow: false }),
      mesh(new THREE.TorusGeometry(0.088, 0.013, 10, 36), plush, { position, rotation })
    );
  addDoor([0.12, 0.62, 0.2115], [0, 0, 0]);
  addDoor([-0.0515, 0.62, 0.03], [0, -Math.PI / 2, 0]);

  // Side perch and hammock.
  addPost(-0.23, -0.02, 0.47, 0.93);
  addBoard([0.42, 0.04, 0.26], [-0.12, 0.95, -0.06]);
  addPost(-0.02, -0.19, 0.95, 1.2);
  const hammock = deform(new THREE.SphereGeometry(0.15, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), (point) => {
    const pleat = 1 + Math.sin(Math.atan2(point.z, point.x) * 16) * 0.025;
    point.set(point.x * pleat, point.y * 0.8, point.z * pleat);
  });
  const hammockCloth = plush.clone();
  hammockCloth.side = THREE.DoubleSide;
  tree.add(
    mesh(hammock, hammockCloth, { position: [-0.2, 1.2, -0.16] }),
    mesh(new THREE.TorusGeometry(0.15, 0.014, 10, 40), plush, {
      position: [-0.2, 1.2, -0.16],
      rotation: [Math.PI / 2, 0, 0],
    })
  );

  // Main post and the bed Trixie sleeps in.
  const bed = CAT_TREE.bedHeight;
  addPost(0.12, 0.03, 0.77, bed - 0.02);
  tree.add(
    mesh(cylinder(0.2, 0.18, 0.035, 40), plush, { position: [0.12, bed - 0.005, 0.03] }),
    mesh(new THREE.TorusGeometry(0.19, 0.042, 16, 56), plush, {
      position: [0.12, bed + 0.018, 0.03],
      rotation: [Math.PI / 2, 0, 0],
    })
  );

  tree.add(
    mesh(
      tube(
        [
          [-0.27, 0.43, 0.23],
          [-0.275, 0.3, 0.24],
          [-0.26, 0.12, 0.235],
        ],
        0.009
      ),
      rope
    )
  );

  const ball = createBall(materials);
  ball.position.set(0.24, bed - 0.02, 0.17);

  const group = new THREE.Group();
  group.position.set(CAT_TREE.x, 0, CAT_TREE.z);
  tree.position.copy(group.position);
  batch(ball);
  group.add(ball);

  return {
    group,
    /** Everything that never moves. */
    still: tree,
    /** Where the cat should be placed, relative to the tree. */
    bed: new THREE.Vector3(TRIXIE.x - CAT_TREE.x, TRIXIE.y, TRIXIE.z - CAT_TREE.z),
    update(time: number) {
      ball.rotation.set(Math.sin(time * 1.3) * 0.045, 0, Math.sin(time * 1.7 + 1) * 0.06);
    },
  };
}

function createBall({ plush, whitePaint }: Materials) {
  const ball = new THREE.Group();
  ball.add(
    mesh(cylinder(0.002, 0.002, 0.17, 5), whitePaint, { position: [0, -0.085, 0] }),
    mesh(new THREE.SphereGeometry(0.034, 20, 14), plush, { position: [0, -0.2, 0] })
  );
  return ball;
}
