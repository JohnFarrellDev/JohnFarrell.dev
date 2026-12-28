import * as THREE from 'three';

import { batch } from './batch';
import { type Vec3, deform, joint, loft, mesh, repeat } from './geometry';
import { createRandom } from './math';

const LEAVES = 900;
/** Clumps of foliage as [x, y, z, radius], from the bottom of the crown to the top. */
const CLUMPS: [number, number, number, number][] = [
  [-0.42, 1.0, 0.02, 0.27],
  [0.4, 1.04, 0.04, 0.27],
  [0.02, 1.12, 0.14, 0.32],
  [-0.56, 1.3, -0.04, 0.24],
  [0.55, 1.36, -0.02, 0.24],
  [-0.24, 1.44, 0.08, 0.33],
  [0.25, 1.5, 0.06, 0.33],
  [-0.02, 1.78, 0, 0.3],
];

/** The tree outside. `windowOnly` is what stops it from being seen anywhere but through the window. */
export function createTree(windowOnly: THREE.MeshStandardMaterialParameters) {
  const tree = new THREE.Group();
  // Leaves can be seen from both sides, and everything having the same two sides is what lets it be drawn in one go.
  const side = THREE.DoubleSide;
  const bark = new THREE.MeshStandardMaterial({ color: '#6f5440', roughness: 1, side });
  const foliage = new THREE.MeshStandardMaterial({ color: '#4f8a3a', roughness: 0.95, side });
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side });
  const hidden = { castShadow: false, receiveShadow: false };

  const addBranch = (from: Vec3, middle: Vec3, to: Vec3, radius: number) =>
    tree.add(
      mesh(
        loft(
          [
            { at: from, rx: radius },
            { at: middle, rx: radius * 0.75 },
            { at: to, rx: radius * 0.4 },
          ],
          { radial: 10, steps: 4 }
        ),
        bark,
        hidden
      )
    );
  addBranch([0.02, -1.6, 0], [-0.03, 0.1, 0], [0, 1.4, 0], 0.095);
  addBranch([-0.02, 0.45, 0], [-0.2, 0.75, 0.02], [-0.46, 1.15, 0], 0.048);
  addBranch([0, 0.6, 0], [0.18, 0.85, 0.03], [0.44, 1.2, 0], 0.044);

  const random = createRandom(42);
  CLUMPS.forEach(([x, y, z, radius]) => {
    const clump = deform(new THREE.IcosahedronGeometry(radius, 4), (point) => {
      const lumps = Math.sin(point.x * 24 + x * 9) * Math.sin(point.y * 21 + y * 7) * Math.sin(point.z * 23);
      point.multiplyScalar(0.94 + lumps * 0.1);
      point.y *= 0.86;
    });
    tree.add(mesh(clump, foliage, { ...hidden, position: [x, y, z] }));
  });

  // Loose leaves cover the clumps so that they do not read as balloons.
  const shape = new THREE.CircleGeometry(0.03, 5);
  shape.scale(0.62, 1.25, 1);
  const matrices: THREE.Matrix4[] = [];
  const colours: number[] = [];
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const colour = new THREE.Color();
  for (let i = 0; i < LEAVES; i++) {
    const [x, y, z, radius] = CLUMPS[i % CLUMPS.length];
    position.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    rotation.setFromEuler(new THREE.Euler(random() * 2 - 1, random() * 2 - 1, random() * 6));
    position.multiplyScalar(radius * (0.92 + random() * 0.16));
    position.set(position.x + x, position.y * 0.88 + y, position.z + z);
    matrices.push(new THREE.Matrix4().compose(position, rotation, size.setScalar(0.75 + random() * 0.7)));
    colour.setHSL(0.25 + random() * 0.06, 0.42 + random() * 0.14, 0.26 + random() * 0.2);
    for (let corner = 0; corner < shape.getAttribute('position').count; corner++) colours.push(...colour.toArray());
  }
  const foliageGeometry = repeat(shape, matrices);
  foliageGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const leaves = joint(mesh(foliageGeometry, leaf, hidden));
  tree.add(leaves);

  const [everything] = batch(tree, [leaves]);
  const material = everything.material as THREE.MeshStandardMaterial;
  material.setValues(windowOnly);
  // Drawn after the window has been marked out.
  everything.renderOrder = -1;
  return {
    tree,
    update(time: number, darkness: number) {
      // The lamp indoors would otherwise light the leaves as though there were no wall in the way.
      material.color.setScalar(1 - darkness * 0.72);
      // A light breeze.
      tree.rotation.z = Math.sin(time * 0.6) * 0.012 + Math.sin(time * 1.7) * 0.005;
      leaves.position.set(Math.sin(time * 1.9) * 0.006, Math.sin(time * 2.6) * 0.004, 0);
    },
  };
}
