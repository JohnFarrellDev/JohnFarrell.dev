import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { FIELD_OF_VIEW, START, TARGET, frameRoom, projectPoint } from './framing';

describe('projectPoint', () => {
  it.each([
    [1440, 836],
    [390, 800],
  ])('should agree with the three.js camera at %ix%i', (width, height) => {
    const { distance, offsetX, offsetY } = frameRoom(width, height);
    const target = new THREE.Vector3(...TARGET);
    const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, width / height, 0.1, 80);
    camera.position.setFromSphericalCoords(distance, START.polar, START.azimuth).add(target);
    camera.lookAt(target);
    camera.setViewOffset(width, height, offsetX, offsetY, width, height);
    camera.updateMatrixWorld();
    const pixelsPerMetre = height / 2 / (distance * Math.tan((FIELD_OF_VIEW * Math.PI) / 360));

    (
      [
        [0, 0, 0],
        [3.7, 2.4, 0],
        [0.79, 1.24, 1.2],
        [3.7, 0, 3],
      ] as const
    ).forEach((point) => {
      const actual = new THREE.Vector3(...point).project(camera);
      const [x, y] = projectPoint(point, distance);
      expect(width / 2 - offsetX + x * pixelsPerMetre).toBeCloseTo(((actual.x + 1) / 2) * width, 3);
      expect(height / 2 - offsetY + y * pixelsPerMetre).toBeCloseTo(((1 - actual.y) / 2) * height, 3);
    });
  });
});
