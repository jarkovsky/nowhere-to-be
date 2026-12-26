// What the foothills' village, its garage and its chateau are all built from: plastered walls under
// half-hipped roofs of red tile, leafy trees, sets of windows that light up at night, and one
// smoke for several chimneys.
import * as THREE from 'three';
import { PartsBuilder, prism } from '../build.js';
import { foliageMaterial } from '../detail.js';
import { broadleafGeometry } from '../trees.js';

export const TILE = '#b04a32';
export const TILE_DARK = '#8f3c2a';
export const TRIM = '#f3eee0';
export const STONE = '#a29e92';
export const WOOD = '#8a6540';
export const DARK_WOOD = '#5b4030';
export const GLASS = '#46595d';
/** The colours the houses are plastered in. */
export const PLASTER = ['#e6cf8f', '#c9d6a8', '#e8bfa4', '#adc8d2', '#eee3c6'];

/** Polygons given as lists of corners, each turned to face away from `inside`, as triangles. */
function facesOf(faces, inside) {
  const triangles = [];
  const [ix, iy, iz] = inside;
  for (const corners of faces) {
    const [a, b, c] = corners.map(p => new THREE.Vector3(...p));
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    const out = normal.dot(new THREE.Vector3(corners[0][0] - ix, corners[0][1] - iy, corners[0][2] - iz)) >= 0;
    const ordered = out ? corners : [...corners].reverse();
    for (let k = 1; k + 1 < ordered.length; k++) triangles.push(ordered[0], ordered[k], ordered[k + 1]);
  }
  return triangles;
}

const solid = (faces, inside) => prism(facesOf(faces, inside));

/**
 * A half-hipped roof over walls `width` across and `depth` deep that reach `eave`, its ridge along
 * Z at `ridge`: two slopes that run on past the walls by `overhang`, and over each gable a small
 * hip `hip` metres deep, with the gable wall standing up straight under it. Returns the roof, open at
 * its ends, and the two upright gable ends that close it, to be coloured as the walls are.
 */
export function halfHipRoof(width, depth, eave, ridge, overhang = 0.5, hip = 0.9) {
  const [w, d, o] = [width / 2, depth / 2, overhang];
  const slope = (ridge - eave) / w;
  const low = eave - slope * o;
  // The hip begins 65% of the way up, where the slope has narrowed to a third of its width.
  const knee = eave + 0.65 * (ridge - eave);
  const reach = ((ridge - knee) * w) / (ridge - eave);
  const gable = 0.12;
  const e = d + gable;
  const corners = [
    [-(w + o), low, -e],
    [w + o, low, -e],
    [w + o, low, e],
    [-(w + o), low, e],
  ];
  const tops = [
    [-reach, knee, -e],
    [reach, knee, -e],
    [reach, knee, e],
    [-reach, knee, e],
  ];
  const ridgeEnds = [
    [0, ridge, -(d - hip)],
    [0, ridge, d - hip],
  ];
  const middle = [0, (ridge + low) / 2, 0];
  const roof = solid(
    [
      corners,
      [corners[1], corners[2], tops[2], ridgeEnds[1], ridgeEnds[0], tops[1]],
      [corners[0], corners[3], tops[3], ridgeEnds[1], ridgeEnds[0], tops[0]],
      [tops[3], tops[2], ridgeEnds[1]],
      [tops[0], tops[1], ridgeEnds[0]],
    ],
    middle,
  );
  // Each gable end is a thin plate on the open end of the roof, closing it.
  const plate = sign => {
    const [back, out] = [sign * e, sign * (e + 0.06)];
    const at = (z, list) => list.map(([x, y]) => [x, y, z]);
    const base = [
      [-(w + o), low],
      [w + o, low],
      [reach, knee],
      [-reach, knee],
    ];
    const [near, far] = [at(back, base), at(out, base)];
    return [
      far,
      near,
      [near[0], near[1], far[1], far[0]],
      [near[1], near[2], far[2], far[1]],
      [near[2], near[3], far[3], far[2]],
      [near[3], near[0], far[0], far[3]],
    ];
  };
  const middleOf = sign => [0, (low + knee) / 2, sign * (e + 0.03)];
  const ends = prism([...facesOf(plate(1), middleOf(1)), ...facesOf(plate(-1), middleOf(-1))]);
  return { roof, ends };
}

/**
 * Broadleaved trees that stand by themselves in a place rather than in a wood, each { x, y, z } with
 * its `height` to the top of the crown and the colour of its `leaves`, added to `group` as one mesh.
 */
export function plantTrees(group, trees) {
  const geometry = broadleafGeometry();
  geometry.computeBoundingBox();
  const mesh = new THREE.InstancedMesh(geometry, foliageMaterial('boughs'), trees.length);
  const matrix = new THREE.Matrix4();
  trees.forEach(({ x, y, z, height, leaves }, i) => {
    matrix.makeRotationY(i * 2.4 + x);
    matrix.scale(new THREE.Vector3().setScalar(height / geometry.boundingBox.max.y));
    mesh.setMatrixAt(i, matrix.setPosition(x, y - 0.1, z));
    mesh.setColorAt(i, new THREE.Color(leaves));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}

/**
 * A window in the wall of a frame: its dark glass goes to `glow`, which lights up at night, with a
 * white frame and sill, and shutters either side if `shutters` is a colour. The window faces
 * along `ry` from the point `p` (x, y, z in the world) standing out `out` from the wall.
 */
export function window(parts, glow, p, ry, { width = 0.95, height = 1.15, shutters = null } = {}) {
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const shift = (side, out) => ({ x: p.x + cos * side + sin * out, y: p.y, z: p.z - sin * side + cos * out });
  glow.box(width, height, 0.04, '#ffffff', { ...shift(0, 0.03), ry });
  parts.box(width + 0.24, height + 0.24, 0.03, TRIM, { ...shift(0, 0.005), ry });
  parts.box(width + 0.4, 0.1, 0.2, TRIM, { ...shift(0, 0.08), y: p.y - height / 2 - 0.12, ry });
  if (shutters) {
    for (const side of [-1, 1])
      parts.box(0.34, height + 0.1, 0.05, shutters, { ...shift(side * (width / 2 + 0.34), 0.03), ry });
  }
}

/** A chimney stack with a cap, standing from `y0` to `top`, on the world point (x, z). */
export function chimney(parts, x, z, y0, top, color, ry = 0) {
  parts.box(0.7, top - y0, 0.7, color, { x, y: (y0 + top) / 2, z, ry });
  parts.box(0.9, 0.14, 0.9, STONE, { x, y: top + 0.07, z, ry });
}

/**
 * Smoke from several chimneys in one instanced mesh: each rises from its own origin ({ x, y, z })
 * with `puffs` puffs, and drifts with the wind.
 */
export function createSmokes(group, origins, { puffs = 5, rate = 0.1, rise = 8, size = 0.5 } = {}) {
  const material = new THREE.MeshLambertMaterial({
    color: '#e7e8e1',
    transparent: true,
    opacity: 0.4,
    flatShading: true,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size, 0), material, origins.length * puffs);
  const box = new THREE.Box3();
  for (const o of origins) box.expandByPoint(new THREE.Vector3(o.x, o.y, o.z));
  box.expandByVector(new THREE.Vector3(8, rise, 8));
  mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  group.add(mesh);
  const dummy = new THREE.Object3D();
  const set = time => {
    origins.forEach((origin, n) => {
      for (let i = 0; i < puffs; i++) {
        const t = (time * rate + i / puffs + n * 0.37) % 1;
        dummy.position.set(origin.x + t * 2.8, origin.y + t * rise, origin.z - t * 1.4);
        dummy.scale.setScalar((0.5 + t * 2.2) * Math.min(1, (1 - t) * 3.5));
        dummy.updateMatrix();
        mesh.setMatrixAt(n * puffs + i, dummy.matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  set(0);
  return { mesh, update: set };
}

/** The material the windows and lamps are drawn with: dark glass by day, warm light at night. */
export function createGlowMaterial() {
  return new THREE.MeshLambertMaterial({ color: GLASS, emissive: '#ffcf7a', emissiveIntensity: 0 });
}

/** A parts builder for what glows. */
export const glowParts = () => new PartsBuilder();
