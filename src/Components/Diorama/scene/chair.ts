import * as THREE from 'three';

import { bar, cylinder, deform, mergeStatic, mesh, roundedBox } from './geometry';
import type { Materials } from './materials';
import { createOutline } from './outline';

/** The post that the seat turns on is slightly behind the middle of the chair. */
export const CHAIR_POST_Z = 0.03;

/** The seat faces the desk (-z) and turns on its base. */
export function createChair(materials: Materials) {
  // Its own copies, because the outline marks everything that shares a material with it.
  const blackPlastic = materials.blackPlastic.clone();
  const blackMetal = materials.blackMetal.clone();
  const greyPlastic = materials.greyPlastic.clone();
  const backMesh = new THREE.MeshStandardMaterial({
    color: '#34363c',
    roughness: 0.9,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });

  const base = new THREE.Group();
  base.add(
    mesh(cylinder(0.028, 0.028, 0.3), blackMetal, { position: [0, 0.27, 0] }),
    mesh(cylinder(0.045, 0.06, 0.06), blackPlastic, { position: [0, 0.1, 0] })
  );
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.3;
    const x = Math.cos(angle) * 0.26;
    const z = Math.sin(angle) * 0.26;
    base.add(
      mesh(bar([0, 0.1, 0], [x, 0.065, z], 0.016), blackPlastic),
      mesh(new THREE.SphereGeometry(0.027, 14, 10), blackPlastic, { position: [x, 0.028, z] })
    );
  }

  // Curved mesh back within a rounded frame.
  const bend = (point: THREE.Vector3) => {
    point.z += -point.x * point.x * 1.1 + 0.03 + point.y * 0.12;
  };
  const frame = new THREE.CatmullRomCurve3(
    [
      [-0.19, -0.17],
      [0, -0.185],
      [0.19, -0.17],
      [0.205, 0],
      [0.18, 0.17],
      [0, 0.19],
      [-0.18, 0.17],
      [-0.205, 0],
    ].map(([x, y]) => new THREE.Vector3(x, y, 0)),
    true
  );
  const upper = new THREE.Group();
  upper.add(
    mesh(roundedBox(0.48, 0.075, 0.46, 0.035, 5), greyPlastic, { position: [0, 0.415, -0.01] }),
    mesh(bar([0, 0.36, 0.13], [0, 0.6, 0.235], 0.018), blackMetal),
    mesh(deform(new THREE.TubeGeometry(frame, 64, 0.013, 8, true), bend), blackPlastic, {
      position: [0, 0.72, 0.175],
    }),
    mesh(deform(new THREE.PlaneGeometry(0.385, 0.35, 16, 12), bend), backMesh, { position: [0, 0.72, 0.175] })
  );

  const seat = new THREE.Group();
  const touchArea = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.95, 0.52),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  touchArea.position.set(0, 0.47, 0.02);
  seat.add(mergeStatic(upper), touchArea);

  const group = new THREE.Group();
  group.position.z = CHAIR_POST_Z;
  group.add(mergeStatic(base), seat);

  return {
    group,
    seat,
    touchArea,
    outline: createOutline(group, [blackPlastic, blackMetal, greyPlastic, backMesh]),
  };
}
