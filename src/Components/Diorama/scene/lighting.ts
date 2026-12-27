import * as THREE from 'three';

import { LAMP, MONITOR, WINDOW } from './layout';
import { lerp, smoothstep } from './math';

const SUN_TARGET = new THREE.Vector3(1.75, 0, 1.6);

export function createLighting(scene: THREE.Scene) {
  const sky = new THREE.HemisphereLight('#e9f6ff', '#c7ab86', 1);

  /** The sun by day and the moon by night, always outside the window. */
  const sun = new THREE.DirectionalLight('#fff0d2', 4);
  sun.target.position.copy(SUN_TARGET);
  setUpShadow(sun, 2048, 3.4);
  sun.shadow.radius = 3;

  /** Bounce from the open side of the room, which gives everything its shape. */
  const fill = new THREE.DirectionalLight('#ffffff', 1);
  fill.position.set(5.6, 6.4, 7);
  fill.target.position.set(1.8, 0.8, 1.4);
  setUpShadow(fill, 1024, 3.2);
  fill.shadow.radius = 6;

  const lamp = new THREE.SpotLight('#ffd3a0', 0, 9, 1.25, 0.4, 1.5);
  lamp.position.set(LAMP.x, LAMP.y, LAMP.z);
  // Out of the corner and across the whole room.
  lamp.target.position.set(1.3, 0.55, 0.8);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 0.3;
  lamp.shadow.camera.far = 6;
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.035;
  lamp.shadow.radius = 5;

  /** Light escaping through the lampshade on to the walls. */
  const lampGlow = new THREE.PointLight('#ffc78c', 0, 7, 1.6);
  lampGlow.position.set(LAMP.x - 0.5, LAMP.y + 0.4, LAMP.z - 0.5);

  const monitorGlow = new THREE.PointLight('#a9d4ff', 0, 2.2, 2);
  monitorGlow.position.set(MONITOR.x, MONITOR.y, MONITOR.z + 0.2);

  /** Soft daylight spilling in around the window. */
  const windowGlow = new THREE.PointLight('#dff1ff', 0, 4.5, 2);
  windowGlow.position.set((WINDOW.left + WINDOW.right) / 2, 1.6, 0.4);

  scene.add(windowGlow, sky, sun, sun.target, fill, fill.target, lamp, lamp.target, lampGlow, monitorGlow);

  [sun, lamp].forEach((light) => (light.shadow.needsUpdate = true));

  const daySky = new THREE.Color('#e9f6ff');
  const nightSky = new THREE.Color('#5f78b8');
  const noon = new THREE.Color('#fff0d2');
  const golden = new THREE.Color('#ff8a3d');
  const moonlight = new THREE.Color('#8fb0ff');

  return {
    /** `darkness` runs from day (0) to night (1) and `lampBrightness` from off (0) to on (1). */
    update(darkness: number, sunset: number, lampBrightness: number) {
      const sunHeight = lerp(1, 0.42, smoothstep(0, 0.5, darkness));
      const isMoon = darkness > 0.5;
      // The sun has set before the moon takes over the same light, so the swap is never visible.
      const sunStrength = 7.5 * smoothstep(0.5, 0.05, darkness);
      const moonStrength = 0.9 * smoothstep(0.6, 1, darkness);

      sun.intensity = isMoon ? moonStrength : sunStrength;
      sun.color.copy(isMoon ? moonlight : noon);
      if (!isMoon) sun.color.lerp(golden, sunset);
      const height = isMoon ? 1.1 : sunHeight * 1.02;
      sun.position.set(SUN_TARGET.x - 1.7, height * 3.1, SUN_TARGET.z - 4);

      sky.color
        .copy(daySky)
        .lerp(nightSky, darkness)
        .lerp(golden, sunset * 0.25);
      sky.intensity = lerp(0.85, 0.34, darkness);
      fill.intensity = lerp(1.05, 0.16, darkness);
      fill.color
        .copy(daySky)
        .lerp(nightSky, darkness)
        .lerp(golden, sunset * 0.3);
      scene.environmentIntensity = lerp(0.42, 0.1, darkness);

      windowGlow.intensity = lerp(1.7, 0, darkness);
      lamp.intensity = lampBrightness * 14;
      lampGlow.intensity = lampBrightness * 3.2;
      monitorGlow.intensity = lerp(0.12, 0.5, darkness);

      // There is no need to work out the shadows of a light that is off.
      [sun, lamp].forEach((light) => (light.shadow.autoUpdate = light.intensity > 0.01));
    },
  };
}

function setUpShadow(light: THREE.DirectionalLight, size: number, extent: number) {
  light.castShadow = true;
  light.shadow.mapSize.set(size, size);
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.018;
  Object.assign(light.shadow.camera, {
    left: -extent,
    right: extent,
    top: extent,
    bottom: -extent,
    near: 0.1,
    far: 16,
  });
}
