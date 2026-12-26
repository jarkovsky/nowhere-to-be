// The homes of the quieter wild animals that are built things: the storks' nest on its pole, the
// beavers' lodge and dam, the squirrels' trees, the marmots' and the lynx's rocks, the seals'
// skerry. Each is a group of its own (see critters.js for the animals that live in them).
import * as THREE from 'three';
import { vertexColorMaterial } from '../build.js';
import { BEAVERS, FALCONS, LIZARDS, LYNX, MARMOTS, SEALS, SQUIRRELS, STORKS, rockBase } from '../critterplaces.js';
import {
  SQUIRREL_LEAVES,
  beaverDam,
  beaverLodge,
  falconSitting,
  placedTogether,
  rockOf,
  squirrelTree,
  stickNest,
  storkNest,
} from '../critterparts.js';
import { PartsBuilder } from '../build.js';
import { foliageMaterial } from '../detail.js';
import { ROCK_PIECES, TOWER_HEIGHT, TOWER_RADIUS } from '../rockplan.js';
import { rockMaterial } from '../rocks.js';
import { OXBOW_LEVEL, placeBoulder, terrainHeight, waterLevel } from '../terrain.js';

/** The matrix that stands a rock's geometry at (x, y, z), unturned, as placedTogether does. */
const standing = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z).elements;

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
  const geometry = squirrelTree();
  for (const tree of SQUIRRELS) {
    // Foliage is drawn as instances, each with the colour of its own leaves.
    const mesh = new THREE.InstancedMesh(geometry, foliageMaterial('boughs'), 1);
    const at = new THREE.Vector3(tree.x, terrainHeight(tree.x, tree.z), tree.z);
    mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationY(tree.seed * 2.2).setPosition(at));
    mesh.setColorAt(0, new THREE.Color(SQUIRREL_LEAVES[tree.seed]));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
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
  // Knee high at most, they are driven over as the boulders are, by whatever climbs that much.
  rocks.forEach(({ geometry, x, y, z }, i) => {
    const radius = Math.min(MARMOTS[i].size[0], MARMOTS[i].size[2]) * 0.45;
    obstacles.push({ x, z, radius, climb: placeBoulder(geometry, standing(x, y, z)) });
  });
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

/** The two flat stones by the lookout's track where the lizards sun themselves: low, and not in anyone's way. */
function buildLizardStones(group, obstacles) {
  const stones = LIZARDS.map(stone => ({
    geometry: rockOf(stone.seed, stone.size, { moss: 0.1 }),
    x: stone.x,
    y: rockBase(stone),
    z: stone.z,
  }));
  standOn(group, placedTogether(stones), 0, 0, { material: rockMaterial, y: 0 });
  // A hand high, they are bumps the tyres ride over.
  for (const { geometry, x, y, z } of stones)
    obstacles.push({ x, z, radius: 0.6, climb: placeBoulder(geometry, standing(x, y, z)) });
}

/**
 * The falcon's ledge on a tall tower of the rock by the falls: a flat slab of sandstone standing out
 * from the face near the top, a nest of sticks on it and the falcon sitting beside it, facing out.
 */
function buildFalconLedge(group) {
  const tower = ROCK_PIECES.filter(piece => piece.kind === 'tower').reduce((best, piece) =>
    Math.hypot(piece.x - FALCONS.nest.x, piece.z - FALCONS.nest.z) <
    Math.hypot(best.x - FALCONS.nest.x, best.z - FALCONS.nest.z)
      ? piece
      : best,
  );
  const radius = TOWER_RADIUS[tower.shape] * tower.sxz;
  const top = terrainHeight(tower.x, tower.z) + TOWER_HEIGHT[tower.shape] * tower.sy;
  // Out towards the falls' pool, where the water is seen from.
  const out = Math.atan2(FALCONS.x - tower.x, FALCONS.z - tower.z);
  const [sin, cos] = [Math.sin(out), Math.cos(out)];
  const at = reach => ({ x: tower.x + sin * (radius + reach), z: tower.z + cos * (radius + reach) });
  const y = top - 3.4;
  const slab = new PartsBuilder({ bevel: 0.05 });
  const [front, rear] = [at(0.35), at(0.1)];
  slab.box(1.8, 0.35, 1.9, '#c4ae84', { x: front.x, y: y - 0.2, z: front.z, ry: out });
  slab.box(1.5, 0.3, 1.5, '#b39d73', { x: rear.x, y: y - 0.5, z: rear.z, ry: out });
  const nest = at(0.6);
  const sitter = at(0.95);
  // One mesh for the lot: the ledge, the nest and the falcon.
  const geometry = placedTogether([
    { geometry: slab.geometry() },
    { geometry: stickNest(), x: nest.x, y: y - 0.02, z: nest.z, ry: out },
    { geometry: falconSitting(), x: sitter.x, y, z: sitter.z, ry: out - Math.PI / 2 + 0.4 },
  ]);
  standOn(group, geometry, 0, 0, { y: 0 });
}

/** The homes, each with the id its group goes by. */
export const CRITTER_HOMES = [
  { id: 'storks', build: buildStorkNest },
  { id: 'beavers', build: buildBeaverPond },
  { id: 'squirrels', build: buildSquirrelTrees },
  { id: 'marmots', build: buildMarmotRocks },
  { id: 'lynx', build: buildLynxRock },
  { id: 'seals', build: buildSkerry },
  { id: 'lizards', build: buildLizardStones, sight: 150 },
  { id: 'falcons', build: buildFalconLedge, sight: 200 },
];
