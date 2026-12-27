import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Vec3 = [number, number, number];

interface MeshOptions {
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3 | number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, options: MeshOptions = {}) {
  const { position, rotation, scale, castShadow = true, receiveShadow = true } = options;
  const result = new THREE.Mesh(geometry, material);
  if (position) result.position.set(...position);
  if (rotation) result.rotation.set(...rotation);
  if (typeof scale === 'number') result.scale.setScalar(scale);
  else if (scale) result.scale.set(...scale);
  result.castShadow = castShadow;
  result.receiveShadow = receiveShadow;
  return result;
}

export function roundedBox(width: number, height: number, depth: number, radius = 0.01, segments = 2) {
  return new RoundedBoxGeometry(width, height, depth, segments, Math.min(radius, width / 2, height / 2, depth / 2));
}

export function cylinder(radiusTop: number, radiusBottom: number, height: number, segments = 24) {
  return new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments);
}

/** A round bar running from one point to another. */
export function bar(from: Vec3, to: Vec3, radius: number, segments = 10) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const direction = end.clone().sub(start);
  const geometry = new THREE.CapsuleGeometry(radius, direction.length(), 3, segments);
  geometry.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize())
  );
  geometry.translate(...start.add(end).multiplyScalar(0.5).toArray());
  return geometry;
}

export function tube(points: Vec3[], radius: number, segments = 24, radialSegments = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  return new THREE.TubeGeometry(curve, segments, radius, radialSegments);
}

export interface Ring {
  at: Vec3;
  /** Radius across the shape (along `across`). */
  rx: number;
  /** Radius front to back. Defaults to `rx`. */
  rz?: number;
}

interface LoftOptions {
  /** Points around each ring. */
  radial?: number;
  /** Rings generated between each pair of supplied rings. */
  steps?: number;
  /** Direction that `rx` is measured along. */
  across?: Vec3;
  /** 2 is an ellipse, higher is boxier. */
  squareness?: number;
  /** How domed the ends are. 0 is flat and 1 is a hemisphere. Give two to make the first and last ends differ. */
  dome?: number | [number, number];
}

/** Skins a smooth, closed surface over a series of elliptical rings. Used for anything soft: bodies, limbs, cats. */
export function loft(rings: Ring[], options: LoftOptions = {}) {
  const { radial = 20, steps = 5, across = [1, 0, 0], squareness = 2, dome = 0.8 } = options;
  const path = new THREE.CatmullRomCurve3(rings.map((ring) => new THREE.Vector3(...ring.at)));
  const radii = new THREE.CatmullRomCurve3(rings.map((ring) => new THREE.Vector3(ring.rx, ring.rz ?? ring.rx, 0)));
  const count = (rings.length - 1) * steps;

  const sections: { centre: THREE.Vector3; tangent: THREE.Vector3; rx: number; rz: number }[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const radius = radii.getPoint(t);
    sections.push({ centre: path.getPoint(t), tangent: path.getTangent(t), rx: radius.x, rz: radius.y });
  }

  const [firstDome, lastDome] = typeof dome === 'number' ? [dome, dome] : dome;
  const domeSections = (end: (typeof sections)[number], amountOfDome: number) =>
    [0.35, 0.65, 0.88, 0.999].map((amount) => {
      const shrink = Math.sqrt(1 - amount * amount);
      const offset = Math.min(end.rx, end.rz) * amount * amountOfDome;
      return {
        centre: end.centre.clone().addScaledVector(end.tangent, offset),
        tangent: end.tangent,
        rx: end.rx * shrink,
        rz: end.rz * shrink,
      };
    });

  const all = [
    ...domeSections(sections[0], -firstDome).reverse(),
    ...sections,
    ...domeSections(sections[count], lastDome),
  ];
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const u = new THREE.Vector3(...across);
  const v = new THREE.Vector3();
  const point = new THREE.Vector3();
  const power = 2 / squareness;

  all.forEach((section, row) => {
    u.addScaledVector(section.tangent, -u.dot(section.tangent)).normalize();
    v.crossVectors(section.tangent, u);
    for (let i = 0; i <= radial; i++) {
      const angle = (i / radial) * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      point
        .copy(section.centre)
        .addScaledVector(u, Math.sign(cos) * Math.pow(Math.abs(cos), power) * section.rx)
        .addScaledVector(v, Math.sign(sin) * Math.pow(Math.abs(sin), power) * section.rz);
      positions.push(point.x, point.y, point.z);
      uvs.push(i / radial, row / all.length);
      if (row > 0 && i > 0) {
        const a = (row - 1) * (radial + 1) + i - 1;
        const b = row * (radial + 1) + i - 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  smoothSeam(geometry, all.length, radial);
  return geometry;
}

/** The first and last point of every ring share a position, so share their normal too. */
function smoothSeam(geometry: THREE.BufferGeometry, rows: number, radial: number) {
  const normals = geometry.getAttribute('normal');
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let row = 0; row < rows; row++) {
    const first = row * (radial + 1);
    a.fromBufferAttribute(normals, first);
    b.fromBufferAttribute(normals, first + radial);
    a.add(b).normalize();
    normals.setXYZ(first, a.x, a.y, a.z);
    normals.setXYZ(first + radial, a.x, a.y, a.z);
  }
}

/** Moves every vertex of a geometry and recalculates its normals. */
export function deform(geometry: THREE.BufferGeometry, move: (point: THREE.Vector3) => void) {
  const positions = geometry.getAttribute('position');
  const point = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    move(point);
    positions.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Collapses furniture that never moves into one mesh per material, which keeps draw calls low given
 * that everything is also rendered into the shadow maps.
 */
export function mergeStatic(group: THREE.Group) {
  group.updateMatrixWorld(true);
  const toGroup = group.matrixWorld.clone().invert();
  const batches: { source: THREE.Mesh; geometries: THREE.BufferGeometry[] }[] = [];
  const kept: THREE.Object3D[] = [];

  group.traverse((object) => {
    if (object instanceof THREE.InstancedMesh || !(object instanceof THREE.Mesh)) {
      if (object instanceof THREE.InstancedMesh) kept.push(object);
      return;
    }
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    Object.keys(geometry.attributes).forEach((name) => {
      if (!['position', 'normal', 'uv'].includes(name)) geometry.deleteAttribute(name);
    });
    geometry.clearGroups();
    geometry.applyMatrix4(object.matrixWorld.clone().premultiply(toGroup));
    object.geometry.dispose();

    const batch = batches.find(
      ({ source }) =>
        source.material === object.material &&
        source.castShadow === object.castShadow &&
        source.receiveShadow === object.receiveShadow
    );
    if (batch) batch.geometries.push(geometry);
    else batches.push({ source: object, geometries: [geometry] });
  });

  const merged = new THREE.Group();
  batches.forEach(({ source, geometries }) => {
    const { castShadow, receiveShadow } = source;
    merged.add(mesh(mergeGeometries(geometries), source.material as THREE.Material, { castShadow, receiveShadow }));
    geometries.forEach((geometry) => geometry.dispose());
  });
  kept.forEach((object) => merged.attach(object));
  merged.applyMatrix4(group.matrix);
  return merged;
}
