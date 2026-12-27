import * as THREE from 'three';

import { mesh } from './geometry';
import { smoothstep } from './math';

const COUNT = 6;
const LIFETIME = 1.9;

/** Hearts that drift up from Trixie while she is being stroked. */
export function createHearts() {
  const outline = new THREE.Shape();
  outline.moveTo(0, -0.9);
  outline.bezierCurveTo(-1.5, 0.1, -0.95, 1.15, 0, 0.45);
  outline.bezierCurveTo(0.95, 1.15, 1.5, 0.1, 0, -0.9);
  const geometry = new THREE.ShapeGeometry(outline, 10);
  const material = new THREE.MeshBasicMaterial({ color: '#ff5d7e', side: THREE.DoubleSide, toneMapped: false });

  const group = new THREE.Group();
  const hearts = Array.from({ length: COUNT }, () => {
    const heart = mesh(geometry, material, { castShadow: false, receiveShadow: false });
    heart.visible = false;
    group.add(heart);
    return { heart, age: LIFETIME, drift: 0 };
  });
  let untilNext = 0;
  let next = 0;

  return {
    group,
    update(delta: number, isHappy: boolean, camera: THREE.Camera) {
      untilNext = Math.max(0, untilNext - delta);
      if (isHappy && untilNext === 0 && delta > 0) {
        Object.assign(hearts[next], { age: 0, drift: Math.sin(next * 2.4) });
        next = (next + 1) % COUNT;
        untilNext = 0.42;
      }
      hearts.forEach((item) => {
        item.age = Math.min(LIFETIME, item.age + delta);
        const progress = item.age / LIFETIME;
        item.heart.visible = progress < 1;
        item.heart.position.set(
          item.drift * 0.09 + Math.sin(progress * 7 + item.drift * 3) * 0.018,
          0.2 + progress * 0.36,
          0.08
        );
        item.heart.scale.setScalar(0.026 * smoothstep(0, 0.2, progress) * smoothstep(1, 0.65, progress) + 0.0001);
        item.heart.quaternion.copy(camera.quaternion);
      });
    },
  };
}
