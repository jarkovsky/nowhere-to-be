// What stands and floats at the harbour's quays and is a model made in Blender: the gantry cranes, the two big ships,
// the trawlers and the tug, the lighthouse with its keeper's house; and the containers in their stacks.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { penetration } from '../src/core/collision.js';
import { runToEnd } from '../src/core/slices.js';
import { BOX, containerYardSlices, hideInner } from '../src/world/landmarks/containers.js';
import { buildPort } from '../src/world/landmarks/port.js';
import { buildPortTown } from '../src/world/landmarks/porttown.js';
import { HARBOUR, SEA } from '../src/world/layout.js';
import { model } from '../src/world/models.js';

const PLACES = { port: buildPort, town: buildPortTown };

/** Builds a place on its own: what it draws, and what is solid. */
function stand(build) {
  const scene = new THREE.Group();
  const obstacles = [];
  const made = build(scene, obstacles);
  made.update?.(0.1, 0);
  scene.updateMatrixWorld(true);
  return { scene, obstacles };
}

/** The boxes round the meshes drawn near to that reach over a place on the ground. */
function reaching({ scene }, x, z) {
  const boxes = [];
  (function walk(node) {
    if (node.isMesh) {
      const box = new THREE.Box3().setFromObject(node, true);
      if (box.min.x < x && box.max.x > x && box.min.z < z && box.max.z > z) boxes.push(box);
    }
    (node.isLOD ? [node.levels[0].object] : node.children).forEach(walk);
  })(scene);
  return boxes;
}

test('each is within the triangles its size and number are worth', () => {
  for (const [name, most] of Object.entries({
    portcrane: 6000,
    boxship: 6000,
    trawler: 3500,
    tug: 3500,
    lighthouse: 2550,
  })) {
    const found = model(name);
    const triangles = found.parts.reduce((sum, node) => sum + node.triangles, 0);
    assert.ok(triangles <= most, `${name}: ${triangles} triangles`);
    const far = found.far.reduce((sum, node) => sum + node.triangles, 0);
    assert.ok(far > 0 && far < 900, `${name} from far off: ${far} triangles`);
  }
});

test('the lighthouse keeper’s house is solid, on the pier head and clear of the way there', () => {
  const { x, z } = HARBOUR.lighthouse;
  const near = stand(PLACES.town).obstacles.filter(o => Math.hypot(o.x - x, o.z - z) < HARBOUR.mole.head);
  assert.equal(near.length, 2, 'the tower and the house');
  const house = near.find(o => o.halfX);
  // It stands on the pier head, clear of where the way along the breakwater ends.
  const end = HARBOUR.breakwater.at(HARBOUR.breakwater.length);
  assert.equal(penetration(end.x, end.z, 4.5, house), null, 'room to turn before the lighthouse');
  assert.ok(
    Math.hypot(house.x - x, house.z - z) + Math.hypot(house.halfX, house.halfZ) < HARBOUR.mole.head,
    'on the head',
  );
});

test('the ships and boats float where their berths are, their keels under the water and their decks over it', () => {
  const town = stand(PLACES.town);
  const boats = [...HARBOUR.fish.berths, ...HARBOUR.fish.tugs];
  for (const berth of [...boats, ...HARBOUR.berths]) {
    const place = boats.includes(berth) ? town : stand(PLACES.port);
    const hull = reaching(place, berth.x, berth.z).filter(box => box.min.y < SEA.level && box.max.y > SEA.level + 2);
    assert.ok(hull.length, `nothing at ${berth.x}, ${berth.z}`);
  }
});

/** Every mesh of a yard that draws anything, with the corners of what it draws where they are. */
function drawnBy(yard) {
  const drawn = new Map();
  const [matrix, corner] = [new THREE.Matrix4(), new THREE.Vector3()];
  yard.traverse(mesh => {
    if (!mesh.isMesh || !mesh.visible || !mesh.count) return;
    const { position } = mesh.geometry.attributes;
    const corners = [];
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      for (let k = 0; k < position.count; k++)
        corners.push(corner.fromBufferAttribute(position, k).applyMatrix4(matrix).clone());
    }
    drawn.set(mesh.name, { count: mesh.count, corners });
  });
  return drawn;
}

/** A camera at (x, y, z) that looks at the middle of a container over the origin. */
function lookingFrom(x, y, z) {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(x, y, z);
  camera.lookAt(0, BOX.height / 2, 0);
  camera.updateMatrixWorld();
  return camera;
}

test('a container is a plain box of its size from far off, and has the walls that show near to', () => {
  const look = { color: '#35608a', banded: false, rust: 0 };
  const pair = [0, 1].map(i => ({ x: i * BOX.width, y: 0, z: 0, key: [i, 0, 0], ...look }));
  hideInner(pair, box => box.key);
  assert.deepEqual(
    pair.map(({ hidden }) => hidden),
    [['east'], ['west']],
  );
  const yard = runToEnd(containerYardSlices(pair));
  yard.update(lookingFrom(0, 20, 200));
  const far = drawnBy(yard);
  assert.deepEqual([...far.keys()], ['box'], 'one mesh from far off');
  const size = new THREE.Box3().setFromPoints(far.get('box').corners).getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.x - 2 * BOX.width) < 0.1 && Math.abs(size.y - BOX.height) < 0.05, `${size.x} by ${size.y}`);
  assert.ok(Math.abs(size.z - BOX.length) < 0.1, `${size.z} long`);

  yard.update(lookingFrom(15, 8, 20));
  const near = drawnBy(yard);
  // Each has one side to the open; the two between them are not drawn but for the boxes, which lie within the walls.
  assert.deepEqual(Object.fromEntries([...near].map(([name, { count }]) => [name, count])), {
    box: 2,
    side: 2,
    doors: 2,
    end: 2,
    roof: 2,
  });
  const walls = new THREE.Box3().setFromPoints(near.get('side').corners);
  const box = new THREE.Box3().setFromPoints(near.get('box').corners);
  assert.ok(box.min.x > walls.min.x + 0.08 && box.max.x < walls.max.x - 0.08, 'the plain box is behind the folds');
  // From behind the camera none needs its walls.
  const away = lookingFrom(15, 8, 20);
  away.rotateY(Math.PI);
  away.updateMatrixWorld();
  yard.update(away);
  assert.deepEqual([...drawnBy(yard).keys()], ['box']);
});
