import * as THREE from 'three';

import { mesh, roundedBox } from './geometry';
import { LIGHT_SWITCH } from './layout';
import { createOutline } from './outline';

const TILT = 0.16;

/** The switch on the wall. Clicking it asks John to change the light. */
export function createLightSwitch() {
  const group = new THREE.Group();
  group.position.set(LIGHT_SWITCH.x, LIGHT_SWITCH.y, 0);
  const plastic = new THREE.MeshStandardMaterial({ color: '#fbfbf8', roughness: 0.35 });
  const gap = new THREE.MeshStandardMaterial({ color: '#8f9296', roughness: 0.8 });

  const rocker = mesh(roundedBox(0.05, 0.078, 0.016, 0.005, 3), plastic, { position: [0, 0, 0.016] });
  // A little larger than the switch, which is small on the screen.
  const touchArea = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.24, 0.06),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  group.add(
    mesh(roundedBox(0.12, 0.13, 0.014, 0.006, 3), plastic, { position: [0, 0, 0.007] }),
    mesh(new THREE.PlaneGeometry(0.06, 0.088), gap, { position: [0, 0, 0.0145], castShadow: false }),
    rocker,
    touchArea
  );

  return {
    group,
    touchArea,
    outline: createOutline(group, [plastic, gap]),
    setOn(isOn: boolean) {
      rocker.rotation.x = isOn ? TILT : -TILT;
    },
  };
}
