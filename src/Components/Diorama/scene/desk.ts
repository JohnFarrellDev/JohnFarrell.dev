import * as THREE from 'three';

import { type Vec3, bar, cylinder, deform, mesh, roundedBox } from './geometry';
import { DESK, KEYBOARD, MONITOR, MOUSE } from './layout';
import type { Materials } from './materials';
import { PREVIEW_AREA } from './screen';

export function createDesk(materials: Materials, screen: THREE.Texture) {
  const group = new THREE.Group();
  const furniture = new THREE.Group();
  furniture.add(
    createTable(materials),
    createMonitor(materials),
    createKeyboardAndMouse(materials),
    createSpeakers(materials),
    createTower(materials),
    createDrawers(materials)
  );
  const display = new THREE.MeshBasicMaterial({ map: screen, toneMapped: false });
  const [width, height] = [MONITOR.width - 0.02, MONITOR.height - 0.025];
  const [x, y, z] = [MONITOR.x, MONITOR.y + 0.004, MONITOR.z + 0.0165];
  const unlit = { castShadow: false, receiveShadow: false };
  // A flash laid over the preview, as redrawing the picture on every frame of it would take far longer.
  const { left, right, top, bottom } = PREVIEW_AREA;
  const flashing = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
  const flash = mesh(new THREE.PlaneGeometry(width * (right - left), height * (bottom - top)), flashing, {
    position: [x + width * ((left + right) / 2 - 0.5), y + height * (0.5 - (top + bottom) / 2), z + 0.0003],
    ...unlit,
  });
  group.add(mesh(new THREE.PlaneGeometry(width, height), display, { position: [x, y, z], ...unlit }), flash);
  return {
    group,
    still: furniture,
    updateDisplay(brightness: number, flashOpacity: number) {
      display.color.setScalar(brightness);
      flashing.color.setScalar(brightness);
      flashing.opacity = flashOpacity;
      flash.visible = flashOpacity > 0;
    },
  };
}

function createTable({ walnut, deskMat, whitePaint, blackPlastic }: Materials) {
  const table = new THREE.Group();
  const top = DESK.height - 0.014;
  table.add(
    mesh(roundedBox(DESK.width, 0.028, DESK.depth, 0.013, 3), walnut, { position: [DESK.x, top, DESK.z] }),
    mesh(roundedBox(0.58, 0.029, 0.4, 0.004), deskMat, { position: [DESK.x + 0.03, top + 0.001, DESK.z + 0.172] }),
    mesh(roundedBox(DESK.width - 0.3, 0.04, 0.06, 0.005), whitePaint, { position: [DESK.x, top - 0.034, DESK.z] })
  );
  [-1, 1].forEach((side) => {
    const x = DESK.x + side * 0.56;
    table.add(
      mesh(roundedBox(0.07, DESK.height - 0.06, 0.1, 0.008), whitePaint, { position: [x, DESK.height / 2, DESK.z] }),
      mesh(roundedBox(0.08, 0.03, 0.62, 0.012), whitePaint, { position: [x, 0.016, DESK.z] }),
      mesh(roundedBox(0.06, 0.03, 0.56, 0.008), whitePaint, { position: [x, top - 0.03, DESK.z] })
    );
  });
  // Height controls for the standing desk.
  table.add(
    mesh(roundedBox(0.15, 0.028, 0.04, 0.008), blackPlastic, { position: [DESK.x + 0.52, top - 0.029, DESK.z + 0.34] })
  );
  return table;
}

function createMonitor({ blackPlastic, blackMetal, greyPlastic }: Materials) {
  const monitor = new THREE.Group();
  const { x, y, z, width, height } = MONITOR;
  monitor.add(
    mesh(roundedBox(width, height, 0.03, 0.008), blackPlastic, { position: [x, y, z] }),
    mesh(roundedBox(width * 0.5, height * 0.55, 0.04, 0.015), blackPlastic, { position: [x, y, z - 0.025] }),
    mesh(roundedBox(0.05, 0.2, 0.025, 0.008), blackMetal, { position: [x, DESK.height + 0.1, z - 0.03] }),
    mesh(bar([x, DESK.height + 0.02, z - 0.03], [x - 0.21, DESK.height + 0.01, z + 0.1], 0.01), blackMetal),
    mesh(bar([x, DESK.height + 0.02, z - 0.03], [x + 0.21, DESK.height + 0.01, z + 0.1], 0.01), blackMetal)
  );

  const webcamY = y + height / 2 + 0.025;
  monitor.add(
    mesh(roundedBox(0.09, 0.034, 0.03, 0.01), blackPlastic, { position: [x - 0.02, webcamY, z] }),
    mesh(cylinder(0.011, 0.011, 0.01, 16), greyPlastic, {
      position: [x - 0.02, webcamY, z + 0.017],
      rotation: [Math.PI / 2, 0, 0],
    })
  );
  return monitor;
}

function createKeyboardAndMouse({ blackPlastic, greyPlastic }: Materials) {
  const group = new THREE.Group();
  group.add(
    mesh(roundedBox(0.42, 0.016, 0.15, 0.006), blackPlastic, {
      position: [KEYBOARD.x, KEYBOARD.y + 0.01, KEYBOARD.z],
      rotation: [0.05, 0, 0],
    })
  );
  const key = new THREE.BoxGeometry(0.0165, 0.006, 0.0165);
  for (let row = 0; row < 6; row++) {
    for (let column = 0; column < 19; column++) {
      const isGap = column === 13 || (column === 17 && row === 0);
      if (isGap) continue;
      const isSpacebar = row === 5 && column > 3 && column < 9;
      if (isSpacebar && column !== 6) continue;
      const position: Vec3 = [
        KEYBOARD.x - 0.189 + column * 0.021,
        KEYBOARD.y + 0.021 - (row - 2.5) * 0.001,
        KEYBOARD.z - 0.055 + row * 0.021,
      ];
      group.add(mesh(key, greyPlastic, { position, scale: isSpacebar ? [5.6, 1, 1] : 1, castShadow: false }));
    }
  }

  const mouse = deform(new THREE.SphereGeometry(1, 24, 16), (point) => {
    point.set(point.x * 0.031, Math.max(0, point.y) * 0.034, point.z * 0.056);
  });
  group.add(
    mesh(mouse, blackPlastic, { position: [MOUSE.x, MOUSE.y + 0.001, MOUSE.z] }),
    mesh(cylinder(0.006, 0.006, 0.006, 12), greyPlastic, {
      position: [MOUSE.x, MOUSE.y + 0.029, MOUSE.z - 0.026],
      rotation: [0, 0, Math.PI / 2],
    })
  );
  return group;
}

function createSpeakers({ blackPlastic, greyPlastic }: Materials) {
  const speakers = new THREE.Group();
  const greenLight = new THREE.MeshBasicMaterial({ color: '#3dff7c' });
  [0.3, 1.38].forEach((x, index) => {
    const speaker = new THREE.Group();
    speaker.position.set(x, DESK.height + 0.105, 0.36);
    speaker.rotation.set(-0.08, index === 0 ? 0.2 : -0.2, 0);
    speaker.add(mesh(roundedBox(0.082, 0.21, 0.1, 0.012, 3), blackPlastic));
    [0.05, -0.022].forEach((y) =>
      speaker.add(
        mesh(new THREE.TorusGeometry(0.029, 0.004, 8, 28), greyPlastic, { position: [0, y, 0.05] }),
        mesh(new THREE.SphereGeometry(0.02, 20, 10), greyPlastic, { position: [0, y, 0.047], scale: [1, 1, 0.4] })
      )
    );
    if (index === 1) {
      speaker.add(
        mesh(cylinder(0.011, 0.011, 0.014, 16), greyPlastic, { position: [0, -0.08, 0.052], rotation: [1.57, 0, 0] }),
        mesh(new THREE.SphereGeometry(0.004, 8, 8), greenLight, { position: [0, -0.06, 0.051], castShadow: false })
      );
    }
    speakers.add(speaker);
  });
  return speakers;
}

function createTower({ blackPlastic, blackMetal }: Materials) {
  const tower = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#15171b', roughness: 0.12, metalness: 0.3 });
  const redGlow = new THREE.MeshBasicMaterial({ color: '#ff3b2f' });
  const blueGlow = new THREE.MeshBasicMaterial({ color: '#4a6dff' });
  tower.position.set(1.18, 0, 0.44);

  tower.add(
    mesh(roundedBox(0.25, 0.42, 0.42, 0.008), blackPlastic, { position: [0, 0.23, 0] }),
    mesh(roundedBox(0.17, 0.36, 0.008, 0.003), glass, { position: [-0.03, 0.235, 0.21] }),
    mesh(roundedBox(0.008, 0.36, 0.34, 0.003), glass, { position: [0.125, 0.235, 0] }),
    mesh(new THREE.BoxGeometry(0.014, 0.02, 0.003), blueGlow, { position: [0.09, 0.39, 0.211], castShadow: false })
  );
  [0.33, 0.21].forEach((y) =>
    tower.add(
      mesh(new THREE.TorusGeometry(0.042, 0.003, 6, 32), redGlow, { position: [-0.03, y, 0.215], castShadow: false }),
      mesh(new THREE.TorusGeometry(0.046, 0.003, 6, 32), redGlow, {
        position: [0.13, y, 0.04],
        rotation: [0, Math.PI / 2, 0],
        castShadow: false,
      })
    )
  );

  // Router and its antennas live on top of the tower.
  tower.add(mesh(roundedBox(0.15, 0.022, 0.11, 0.008), blackMetal, { position: [0.02, 0.452, -0.08] }));
  [-0.05, 0.02, 0.09].forEach((x) =>
    tower.add(mesh(bar([x, 0.46, -0.12], [x + (x - 0.02) * 0.3, 0.58, -0.15], 0.005), blackMetal))
  );
  return tower;
}

function createDrawers(materials: Materials) {
  const { whitePaint, chrome, blueMetal, redPlastic } = materials;
  const drawers = new THREE.Group();
  drawers.position.set(1.9, 0, 0.34);
  drawers.add(mesh(roundedBox(0.44, 0.66, 0.54, 0.01), whitePaint, { position: [0, 0.34, 0] }));
  [0.13, 0.34, 0.55].forEach((y) =>
    drawers.add(
      mesh(roundedBox(0.41, 0.195, 0.02, 0.006), whitePaint, { position: [0, y, 0.275] }),
      mesh(roundedBox(0.12, 0.012, 0.014, 0.005), chrome, { position: [0, y + 0.06, 0.29] })
    )
  );

  // Notepads and water bottle.
  drawers.add(
    createPrinter(materials),
    mesh(roundedBox(0.2, 0.018, 0.14, 0.004), redPlastic, { position: [0.09, 0.68, 0.19], rotation: [0, 0.2, 0] }),
    mesh(roundedBox(0.19, 0.014, 0.13, 0.004), blueMetal, { position: [0.09, 0.696, 0.19], rotation: [0, -0.05, 0] }),
    mesh(cylinder(0.034, 0.034, 0.17), blueMetal, { position: [-0.15, 0.755, 0.17] }),
    mesh(cylinder(0.02, 0.032, 0.025), blueMetal, { position: [-0.15, 0.852, 0.17] }),
    mesh(cylinder(0.021, 0.021, 0.035), chrome, { position: [-0.15, 0.88, 0.17] })
  );
  return drawers;
}

function createPrinter({ whitePaint, blackPlastic, greyPlastic }: Materials) {
  const printer = new THREE.Group();
  printer.position.set(0.04, 0.67, -0.1);
  const paper = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
  const casing = new THREE.MeshStandardMaterial({ color: '#d9dce0', roughness: 0.5 });
  const display = new THREE.MeshBasicMaterial({ color: '#6fd3ff' });
  const ready = new THREE.MeshBasicMaterial({ color: '#3dff7c' });
  const glowing = { castShadow: false, receiveShadow: false };

  printer.add(
    mesh(roundedBox(0.3, 0.1, 0.22, 0.016, 3), casing, { position: [0, 0.052, 0] }),
    // Scanner lid, with the dark seam where it opens.
    mesh(roundedBox(0.292, 0.008, 0.212, 0.003), blackPlastic, { position: [0, 0.105, 0] }),
    mesh(roundedBox(0.298, 0.02, 0.218, 0.009, 3), whitePaint, { position: [0, 0.118, 0] }),
    // Paper waiting to go in at the back.
    mesh(roundedBox(0.19, 0.11, 0.008, 0.004), greyPlastic, { position: [0, 0.155, -0.118], rotation: [-0.3, 0, 0] }),
    mesh(roundedBox(0.16, 0.135, 0.005, 0.001), paper, { position: [0, 0.17, -0.114], rotation: [-0.3, 0, 0] }),
    // A finished page in the tray at the front.
    mesh(roundedBox(0.2, 0.034, 0.012, 0.004), blackPlastic, { position: [-0.03, 0.038, 0.107] }),
    mesh(roundedBox(0.18, 0.006, 0.075, 0.003), greyPlastic, {
      position: [-0.03, 0.022, 0.142],
      rotation: [0.06, 0, 0],
    }),
    mesh(roundedBox(0.15, 0.004, 0.085, 0.001), paper, { position: [-0.03, 0.03, 0.145], rotation: [0.08, 0.03, 0] }),
    // Control panel.
    mesh(roundedBox(0.056, 0.05, 0.012, 0.004), blackPlastic, { position: [0.112, 0.068, 0.107] }),
    mesh(new THREE.PlaneGeometry(0.036, 0.02), display, { position: [0.112, 0.077, 0.1137], ...glowing }),
    mesh(new THREE.SphereGeometry(0.0035, 8, 6), ready, { position: [0.112, 0.054, 0.113], ...glowing })
  );
  return printer;
}
