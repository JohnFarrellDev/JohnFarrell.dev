import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { batch, poseRig } from './batch';
import { mesh } from './geometry';

const red = new THREE.MeshStandardMaterial({ color: '#ff0000', roughness: 0.2 });
const blue = new THREE.MeshStandardMaterial({ color: '#0000ff', roughness: 0.9, metalness: 0.5 });

describe('batch', () => {
  it('should draw everything that is only painted as one mesh', () => {
    const group = new THREE.Group();
    group.add(mesh(new THREE.BoxGeometry(), red), mesh(new THREE.BoxGeometry(), blue));

    const [painted, ...others] = batch(group);

    expect(others).toHaveLength(0);
    expect(group.children).toEqual([painted]);
    const { color, finish } = painted.geometry.attributes;
    expect([color.getX(0), color.getZ(0), finish.getX(0)]).toEqual([1, 0, Math.fround(0.2)]);
    expect([color.getX(24), color.getZ(24), finish.getY(24)]).toEqual([0, 1, 0.5]);
  });

  it('should keep anything with a texture separate', () => {
    const wood = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
    const group = new THREE.Group();
    group.add(mesh(new THREE.BoxGeometry(), red), mesh(new THREE.BoxGeometry(), wood));

    expect(batch(group).map(({ material }) => material === wood)).toEqual([false, true]);
  });

  it('should put everything where it was', () => {
    const group = new THREE.Group();
    const inner = new THREE.Group();
    inner.position.x = 2;
    inner.add(mesh(new THREE.BoxGeometry(), red, { position: [0, 3, 0], scale: 2 }));
    group.add(inner);
    group.position.z = 5;

    const [painted] = batch(group);
    painted.geometry.computeBoundingBox();

    // Relative to the group, which can still be moved.
    expect(painted.geometry.boundingBox!.min.toArray()).toEqual([1, 2, -1]);
    expect(painted.geometry.boundingBox!.max.toArray()).toEqual([3, 4, 1]);
  });

  it('should put whatever casts a shadow first, so that it can be drawn alone', () => {
    const group = new THREE.Group();
    group.add(
      mesh(new THREE.BoxGeometry(), red, { castShadow: false }),
      mesh(new THREE.PlaneGeometry(), blue),
      mesh(new THREE.BoxGeometry(), blue)
    );

    const [{ geometry, userData }] = batch(group);

    expect(userData.casters.back).toEqual({ start: 0, count: 6 + 36 });
    expect(userData.casters.both.count).toBe(0);
    expect(geometry.index!.count).toBe(6 + 36 + 36);
  });

  it('should give thin things a back that faces the other way', () => {
    const curtain = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
    const group = new THREE.Group();
    group.add(mesh(new THREE.PlaneGeometry(), curtain));

    const [{ geometry, material, userData }] = batch(group);

    expect((material as THREE.Material).side).toBe(THREE.FrontSide);
    // The back comes first, in case it can be seen through the front.
    expect([geometry.attributes.part.getX(0), geometry.attributes.part.getX(4)]).toEqual([-1, 0]);
    const [a, b, c] = Array.from(geometry.index!.array);
    const [d, e, f] = Array.from(geometry.index!.array).slice(6);
    expect([a, b, c].map((corner) => corner + 4)).toEqual([e, d, f]);
    // Only one of the two is needed for the shadow.
    expect(userData.casters.both).toEqual({ start: 6, count: 6 });
  });

  it('should follow the parts that move', () => {
    const group = new THREE.Group();
    const arm = new THREE.Group();
    arm.add(mesh(new THREE.BoxGeometry(), blue));
    group.add(mesh(new THREE.BoxGeometry(), red), arm);

    const [painted] = batch(group, [arm]);
    const { part } = painted.geometry.attributes;
    expect([part.getX(0), part.getX(24)]).toEqual([0, 1]);

    arm.position.set(7, 8, 9);
    group.updateMatrixWorld();
    const rig = painted.userData.rig!;
    poseRig(rig);
    expect(Array.from(rig.pose.image.data!.slice(12, 24))).toEqual([1, 0, 0, 7, 0, 1, 0, 8, 0, 0, 1, 9]);

    arm.visible = false;
    poseRig(rig);
    expect(Array.from(rig.pose.image.data!.slice(12, 24))).toEqual(Array(12).fill(0));
    expect(rig.version).toBe(2);

    poseRig(rig);
    // Nothing has moved, so there is nothing new to send to the graphics card.
    expect(rig.version).toBe(2);
  });
});
