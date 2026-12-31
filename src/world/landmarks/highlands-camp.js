// Round the camp on the lagoon's shore: a wall of lava stones somebody has laid against the wind, bent round behind the awning,
// and along the black sand the ice the lagoon has put ashore, worn down to clear lumps.
import * as THREE from 'three';
import { createRandom, lerp } from '../../core/math.js';
import { satinMaterial } from '../../vehicles/modelled.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../highlands.js';
import { model } from '../models.js';
import { terrainHeight } from '../terrain.js';
import { Faces } from './highlands-faces.js';
import { layStoneWalls } from './highlands-fold.js';

const { x: X, z: Z, heading } = HIGHLANDS.campsite;
/** A place in the frame of the camp (see overlandCamp in overland.js): so far to the right of the car, and behind it. */
const at = (right, back) => ({
  x: X + right * Math.cos(heading) + back * Math.sin(heading),
  z: Z - right * Math.sin(heading) + back * Math.cos(heading),
});

/** The wall goes round this place, `radius` metres out, between these angles from straight out to the right. */
const WALL = { right: 5.4, back: -3.4, radius: 12.5, from: -0.62, to: 0.55, pieces: 6, high: 0.95 };

export function* windbreakSlices(group, obstacles) {
  const { right, back, radius, from, to, pieces, high } = WALL;
  // Its ends come in a little, as such walls do.
  const on = k => {
    const t = k / pieces;
    const a = lerp(from, to, t);
    const r = radius - 1.1 * Math.abs(t * 2 - 1) ** 3;
    return at(right + Math.cos(a) * r, back + Math.sin(a) * r);
  };
  const walls = Array.from({ length: pieces }, (_, k) => [on(k), on(k + 1)]);
  const faces = new Faces();
  yield* layStoneWalls(walls, faces, { ground: terrainHeight, seed: 5, high });
  const mesh = new THREE.Mesh(faces.geometry(), vertexColorMaterial);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  for (const [a, b] of walls)
    for (const t of [0.25, 0.75]) obstacles.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), radius: 0.55 });
  return {};
}

/** How many lumps of ice lie on the shore, and how far along it either way from the camp. */
const LUMPS = 46;
const ALONG = 75;

export function buildBeachIce(group, obstacles) {
  const bergs = model('bergs');
  if (!bergs) return {};
  const { outOfLagoon, iceAt } = HIGHLANDS_LIE;
  const random = createRandom(7933);
  const parts = new PartsBuilder();
  const [matrix, turn, lies, size] = [
    new THREE.Matrix4(),
    new THREE.Quaternion(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  const turned = new THREE.Euler();
  for (let k = 0, tries = 0; k < LUMPS && tries < 4000; tries++) {
    const [x, z] = [X - 60 + random() * 70, Z + (random() * 2 - 1) * ALONG];
    const out = outOfLagoon(x, z);
    // At the water's edge, where the last high water left them.
    if (out < -0.6 || out > 3.4 + random() * 3 || HIGHLANDS.wayAt(x, z, 1.2) || iceAt(x, z) > 0) continue;
    const big = 0.075 + random() ** 3 * 0.24;
    const piece = ['fin', 'wedge', 'floe'][Math.floor(random() * 3)];
    lies.set(x, terrainHeight(x, z) - big * 0.9, z);
    turned.set((random() - 0.5) * 1.1, random() * Math.PI * 2, (random() - 0.5) * 1.1);
    size.set(big, big * (1 + random() * 0.6), big * (0.8 + random() * 0.5));
    matrix.compose(lies, turn.setFromEuler(turned), size);
    parts.add(bergs.node(big > 0.25 ? piece : `far.${piece}`).geometry, null, matrix);
    if (big > 0.14) obstacles.push({ x, z, radius: big * 3 });
    k++;
  }
  const mesh = parts.mesh({ material: satinMaterial });
  mesh.castShadow = true;
  group.add(mesh);
  return {};
}
