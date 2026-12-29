import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { FIELD_OF_VIEW, START, START_ZOOM, TARGET, frameRoom, measureRoom, projectPoint } from './framing';

describe('frameRoom', () => {
  it.each([
    { canvas: [1500, 1220], stage: { x: 180, y: 130, width: 1140, height: 960 } },
    { canvas: [2200, 900], stage: { x: 860, y: 8, width: 760, height: 816 } },
    { canvas: [390, 790], stage: { x: 12, y: 220, width: 366, height: 308 } },
  ])(
    'should be centred on the stage, one scroll back from filling it, on a canvas of $canvas',
    ({ canvas: [width, height], stage }) => {
      const { distance, offsetX, offsetY } = frameRoom(width, height, stage);
      const pixelsPerMetre = height / 2 / (distance * Math.tan((FIELD_OF_VIEW * Math.PI) / 360));
      const room = measureRoom(distance);
      const left = width / 2 - offsetX + room.x * pixelsPerMetre;
      const top = height / 2 - offsetY + room.y * pixelsPerMetre;
      const [roomWidth, roomHeight] = [room.width * pixelsPerMetre, room.height * pixelsPerMetre];

      expect(left + roomWidth / 2).toBeCloseTo(stage.x + stage.width / 2);
      expect(top + roomHeight / 2).toBeCloseTo(stage.y + stage.height / 2);
      expect(Math.max(roomWidth / stage.width, roomHeight / stage.height)).toBeCloseTo(1 / START_ZOOM, 3);
    }
  );
});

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
