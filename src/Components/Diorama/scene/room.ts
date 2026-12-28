import * as THREE from 'three';

import { batch, drawLast } from './batch';
import { type Vec3, bar, cylinder, deform, mesh, roundedBox } from './geometry';
import { LAMP, ROOM, WINDOW } from './layout';
import type { Materials } from './materials';
import { createOutline } from './outline';
import { createCarpetTexture, createFuzzTexture } from './textures';

const { width, depth, height, wall } = ROOM;

export function createRoom(materials: Materials) {
  const group = new THREE.Group();
  const { shell, backWall, leftWall } = createShell();
  backWall.add(createBackFixtures(materials));
  leftWall.add(
    mesh(roundedBox(0.018, 0.1, depth, 0.006), materials.whitePaint, { position: [0.009, 0.05, depth / 2] })
  );
  drawLast(batch(backWall));
  drawLast(batch(leftWall));
  group.add(backWall, leftWall);

  const lamp = createLamp(materials);
  group.add(lamp.group);
  return {
    group,
    /** Everything that never moves or disappears. */
    still: shell,
    sunBlockers: createSunBlockers(),
    lamp,
    /** From behind a wall there should be nothing left of it, or of whatever is fixed to it. */
    hideWallsFacingAway(camera: THREE.Vector3) {
      backWall.visible = camera.z > 0;
      leftWall.visible = camera.x > 0;
    },
  };
}

/**
 * The walls are only drawn from the inside, so orbiting behind one looks straight through it like a doll's house.
 */
function createShell() {
  const shell = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({
    color: '#eceae4',
    roughness: 0.95,
    dithering: true,
    shadowSide: THREE.DoubleSide,
  });
  const cut = new THREE.MeshStandardMaterial({ color: '#fbfaf7', roughness: 0.9, shadowSide: THREE.DoubleSide });

  // One continuous sheet with the window cut out of it, so there are no joins to see.
  const outline = new THREE.Shape([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(width, 0),
    new THREE.Vector2(width, height),
    new THREE.Vector2(0, height),
  ]);
  outline.holes.push(
    new THREE.Path([
      new THREE.Vector2(WINDOW.left, WINDOW.bottom),
      new THREE.Vector2(WINDOW.left, WINDOW.top),
      new THREE.Vector2(WINDOW.right, WINDOW.top),
      new THREE.Vector2(WINDOW.right, WINDOW.bottom),
    ])
  );
  const windowWidth = WINDOW.right - WINDOW.left;
  const windowHeight = WINDOW.top - WINDOW.bottom;
  const windowX = (WINDOW.left + WINDOW.right) / 2;
  const windowY = (WINDOW.bottom + WINDOW.top) / 2;
  const quarter = Math.PI / 2;
  const backWall = new THREE.Group();
  const leftWall = new THREE.Group();
  const addSheet = (w: number, h: number, position: Vec3, rotation: Vec3, material = cut, parent = shell) =>
    parent.add(mesh(new THREE.PlaneGeometry(w, h), material, { position, rotation }));

  shell.add(mesh(new THREE.ShapeGeometry(outline), paint));
  addSheet(depth, height, [0, height / 2, depth / 2], [0, quarter, 0], paint);
  // The cut edges along the top and ends of the walls.
  addSheet(width + wall, wall, [(width - wall) / 2, height, -wall / 2], [-quarter, 0, 0], cut, backWall);
  addSheet(wall, depth, [-wall / 2, height, depth / 2], [-quarter, 0, 0], cut, leftWall);
  addSheet(wall, height, [width, height / 2, -wall / 2], [0, quarter, 0], cut, backWall);
  addSheet(wall, height, [-wall / 2, height / 2, depth], [0, 0, 0], cut, leftWall);
  // The ends where the two walls meet, which only show once the other wall has disappeared.
  addSheet(wall, height, [-wall, height / 2, -wall / 2], [0, -quarter, 0], cut, backWall);
  addSheet(wall, height, [-wall / 2, height / 2, 0], [0, Math.PI, 0], cut, leftWall);
  // The window recess.
  addSheet(windowWidth, wall, [windowX, WINDOW.bottom, -wall / 2], [-quarter, 0, 0], cut, backWall);
  addSheet(windowWidth, wall, [windowX, WINDOW.top, -wall / 2], [quarter, 0, 0], cut, backWall);
  addSheet(wall, windowHeight, [WINDOW.left, windowY, -wall / 2], [0, quarter, 0], cut, backWall);
  addSheet(wall, windowHeight, [WINDOW.right, windowY, -wall / 2], [0, -quarter, 0], cut, backWall);

  const carpet = new THREE.MeshStandardMaterial({
    map: createCarpetTexture(),
    bumpMap: createFuzzTexture([10, 8], 2),
    bumpScale: 1.5,
    roughness: 1,
  });
  const base = new THREE.MeshStandardMaterial({ color: '#7d6047', roughness: 0.7 });
  shell.add(
    mesh(roundedBox(width + wall + 0.06, 0.14, depth + wall + 0.06, 0.03, 3), base, {
      position: [(width - wall) / 2, -0.085, (depth - wall) / 2],
    }),
    mesh(new THREE.BoxGeometry(width + wall, 0.02, depth + wall), carpet, {
      position: [(width - wall) / 2, -0.01, (depth - wall) / 2],
    })
  );
  return { shell, backWall, leftWall };
}

/** Unseen extensions of the walls. Without them the sun would pour over the top of the open room. */
function createSunBlockers() {
  const unseen = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  return [
    mesh(new THREE.BoxGeometry(12, 6, 0.02), unseen, { position: [2, height + 3, -0.05] }),
    mesh(new THREE.BoxGeometry(6, 8, 0.02), unseen, { position: [width + 3, 4, -0.05] }),
    mesh(new THREE.BoxGeometry(6, 8, 0.02), unseen, { position: [-3 - wall, 4, -0.05] }),
  ];
}

function createBackFixtures(materials: Materials) {
  const fixtures = new THREE.Group();
  const { whitePaint, curtain, chrome } = materials;
  const windowWidth = WINDOW.right - WINDOW.left;
  const windowHeight = WINDOW.top - WINDOW.bottom;
  const centreX = (WINDOW.left + WINDOW.right) / 2;
  const centreY = (WINDOW.bottom + WINDOW.top) / 2;
  const transomY = WINDOW.bottom + windowHeight * 0.42;

  const addFrame = (w: number, h: number, x: number, y: number, d = 0.05) =>
    fixtures.add(mesh(roundedBox(w, h, d, 0.008), whitePaint, { position: [x, y, -0.06] }));
  addFrame(windowWidth, 0.05, centreX, WINDOW.top - 0.025);
  addFrame(windowWidth, 0.05, centreX, WINDOW.bottom + 0.025);
  addFrame(0.05, windowHeight, WINDOW.left + 0.025, centreY);
  addFrame(0.05, windowHeight, WINDOW.right - 0.025, centreY);
  addFrame(windowWidth, 0.07, centreX, transomY, 0.06);
  addFrame(0.022, windowHeight, centreX + 0.1, centreY, 0.03);
  fixtures.add(
    mesh(roundedBox(windowWidth + 0.04, 0.03, 0.09, 0.01), whitePaint, { position: [centreX, WINDOW.bottom, -0.02] }),
    mesh(roundedBox(0.1, 0.014, 0.02, 0.006), chrome, { position: [centreX - 0.02, transomY + 0.005, -0.02] })
  );

  // Skirting board.
  fixtures.add(mesh(roundedBox(width, 0.1, 0.018, 0.006), whitePaint, { position: [width / 2, 0.05, 0.009] }));

  // Curtains.
  const rail = WINDOW.top + 0.1;
  fixtures.add(
    mesh(bar([0.04, rail, 0.075], [1.96, rail, 0.075], 0.013), whitePaint),
    mesh(createCurtain(0.34, rail, 1), curtain, { position: [0.21, 0, 0.075] }),
    mesh(createCurtain(0.38, rail, 2), curtain, { position: [1.7, 0, 0.075] })
  );

  // Radiator under the window.
  fixtures.add(mesh(roundedBox(1, 0.5, 0.05, 0.012), whitePaint, { position: [centreX, 0.42, 0.05] }));
  for (let x = -0.46; x <= 0.47; x += 0.046) {
    fixtures.add(mesh(roundedBox(0.026, 0.44, 0.022, 0.01), whitePaint, { position: [centreX + x, 0.42, 0.078] }));
  }
  return fixtures;
}

function createCurtain(curtainWidth: number, top: number, seed: number) {
  const geometry = new THREE.PlaneGeometry(curtainWidth, top - 0.04, 72, 16);
  return deform(geometry, (point) => {
    const fall = 0.5 - point.y / (top - 0.04);
    const x = point.x / curtainWidth;
    const folds = Math.sin(x * 40 + seed) * 0.026 + Math.sin(x * 17 + seed * 3 + fall) * 0.012;
    // Folds are pinched together at the rail and relax towards the floor.
    point.z = folds * (0.55 + fall * 0.55);
    point.x *= 0.92 + fall * 0.1 + Math.sin(fall * 5 + seed) * 0.02;
    point.y += (top + 0.04) / 2;
  });
}

function createLamp(materials: Materials) {
  const group = new THREE.Group();
  const fabric = { color: '#f7ead2', emissive: '#ffb765', emissiveIntensity: 0, roughness: 0.9 };
  const shade = new THREE.MeshStandardMaterial(fabric);
  const lining = new THREE.MeshStandardMaterial({ ...fabric, emissive: '#ffc27a' });
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff6e4', emissive: '#ffd9a0', emissiveIntensity: 0 });
  const metal = materials.blackMetal;
  // The light source sits inside the shade, which would otherwise shut it in.
  const inShade = (y: number, geometry: THREE.BufferGeometry, material: THREE.Material) =>
    mesh(geometry, material, { position: [0, LAMP.y + y, 0], castShadow: false });

  const outside = new THREE.CylinderGeometry(0.14, 0.21, 0.24, 40, 1, true);
  // The room's light shines from the bulb in one direction, which this close would burn a hard white patch into the
  // shade. So the inside can be seen from within, but keeps facing outwards where that light never reaches it.
  const inside = outside.clone();
  inside.index!.array.reverse();

  group.position.set(LAMP.x, 0, LAMP.z);
  group.add(
    mesh(cylinder(0.14, 0.14, 0.022), metal, { position: [0, 0.011, 0] }),
    mesh(cylinder(0.011, 0.011, LAMP.y - 0.06), metal, { position: [0, (LAMP.y - 0.06) / 2, 0] }),
    inShade(-0.06, cylinder(0.02, 0.02, 0.06), metal),
    inShade(0, outside, shade),
    inShade(0, inside, lining),
    inShade(0, new THREE.SphereGeometry(0.045, 20, 14), bulb),
    inShade(0.12, new THREE.TorusGeometry(0.14, 0.004, 8, 40).rotateX(Math.PI / 2), shade),
    inShade(-0.12, new THREE.TorusGeometry(0.21, 0.004, 8, 48).rotateX(Math.PI / 2), shade)
  );
  // The whole lamp can be clicked, but not the empty space either side of its stand.
  const silhouette = [
    [0, 0],
    [0.17, 0],
    [0.17, 0.05],
    [0.05, 0.08],
    [0.05, LAMP.y - 0.16],
    [0.24, LAMP.y - 0.14],
    [0.17, LAMP.y + 0.14],
    [0, LAMP.y + 0.14],
  ].map(([radius, height]) => new THREE.Vector2(radius, height));
  const touchArea = new THREE.Mesh(
    new THREE.LatheGeometry(silhouette, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  // The bulb is inside the shade, where it would only spoil the outline.
  const outline = createOutline(batch(group).filter(({ material }) => material !== bulb));
  group.add(touchArea);

  return {
    group,
    touchArea,
    outline,
    setBrightness(brightness: number) {
      shade.emissiveIntensity = brightness * 0.85;
      lining.emissiveIntensity = brightness * 1.5;
      bulb.emissiveIntensity = brightness * 3;
    },
  };
}
