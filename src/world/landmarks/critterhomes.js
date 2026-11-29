// The homes of the quieter wild animals that are built things: the storks' nest on its pole, the
// beavers' lodge and dam, the squirrels' trees, the marmots' and the lynx's rocks, the seals'
// skerry. Each is a group of its own (see critters.js for the animals that live in them).
import * as THREE from 'three';
import { vertexColorMaterial } from '../build.js';
import { BEAVERS, LYNX, MARMOTS, SEALS, SQUIRRELS, STORKS, rockBase } from '../critterplaces.js';
import { beaverDam, beaverLodge, placedTogether, rockOf, squirrelTree, storkNest } from '../critterparts.js';
import { rockMaterial } from '../rocks.js';
import { OXBOW_LEVEL, terrainHeight, waterLevel } from '../terrain.js';

/** Puts `geometry` on the ground at (x, z) as a mesh in `group`. */
function standOn(
  group,
  geometry,
  x,
  z,
  { y = terrainHeight(x, z), rotation = 0, material = vertexColorMaterial } = {},
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotation;
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  group.add(mesh);
  return mesh;
}

function buildStorkNest(group, obstacles) {
  standOn(group, storkNest(STORKS.height), STORKS.x, STORKS.z);
  obstacles.push({ x: STORKS.x, z: STORKS.z, radius: 0.5 });
}

/** The lodge on the bank and the dam across the water below it, the dam standing on the bed and rising a little above the water. */
function buildBeaverPond(group, obstacles) {
  const { lodge, dam } = BEAVERS;
  // One mesh for both: they are drawn together, and nothing about either moves.
  const geometry = placedTogether([
    { geometry: beaverLodge(), x: lodge.x, y: terrainHeight(lodge.x, lodge.z), z: lodge.z, ry: lodge.rotation },
    { geometry: beaverDam(dam.length, 0.95), x: dam.x, y: OXBOW_LEVEL, z: dam.z, ry: dam.rotation },
  ]);
  standOn(group, geometry, 0, 0, { y: 0 });
  obstacles.push({ x: lodge.x, z: lodge.z, radius: 2.1 });
  obstacles.push({ ax: dam.from.x, az: dam.from.z, bx: dam.to.x, bz: dam.to.z, radius: 0.5 });
}

/** The two trees the squirrels live on, each with a thick trunk to run round. */
function buildSquirrelTrees(group, obstacles) {
  for (const tree of SQUIRRELS) {
    standOn(group, squirrelTree(tree.seed), tree.x, tree.z);
    obstacles.push({ x: tree.x, z: tree.z, radius: tree.radius + 0.1 });
  }
}

/** A boulder is solid, but not so near a way that a car could be held by it. */
function boulder(group, obstacles, rock, options) {
  const { x, z, seed, size } = rock;
  standOn(group, rockOf(seed, size, options), x, z, { material: rockMaterial, y: rockBase(rock) });
  obstacles.push({ x, z, radius: Math.min(size[0], size[2]) * 0.45 });
}

function buildMarmotRocks(group, obstacles) {
  const rocks = MARMOTS.map(den => ({
    geometry: rockOf(den.seed, den.size),
    x: den.x,
    y: rockBase(den),
    z: den.z,
  }));
  standOn(group, placedTogether(rocks), 0, 0, { material: rockMaterial, y: 0 });
  for (const { x, z, size } of MARMOTS) obstacles.push({ x, z, radius: Math.min(size[0], size[2]) * 0.45 });
}

function buildLynxRock(group, obstacles) {
  boulder(group, obstacles, LYNX, { moss: 0.5 });
}

/** The skerry: a pillar of rock from the sea bed, a little way out in the bay, standing about a metre out of the water. */
function buildSkerry(group, obstacles) {
  const floor = terrainHeight(SEALS.x, SEALS.z);
  const rise = waterLevel(SEALS.x, SEALS.z) + SEALS.top - floor;
  standOn(group, rockOf(SEALS.seed, [SEALS.size[0], rise / 0.46, SEALS.size[2]], { moss: 0.1 }), SEALS.x, SEALS.z, {
    material: rockMaterial,
  });
  obstacles.push({ x: SEALS.x, z: SEALS.z, radius: 3 });
}

/** The homes, each with the id its group goes by. */
export const CRITTER_HOMES = [
  { id: 'storks', build: buildStorkNest },
  { id: 'beavers', build: buildBeaverPond },
  { id: 'squirrels', build: buildSquirrelTrees },
  { id: 'marmots', build: buildMarmotRocks },
  { id: 'lynx', build: buildLynxRock },
  { id: 'seals', build: buildSkerry },
];
