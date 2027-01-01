// What stands and floats at the harbour's quays and is a model made in Blender: the gantry cranes, the two big ships,
// the trawlers and the tug, the lighthouse with its keeper's house; and the containers, whose shape is made in code.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { penetration } from '../src/core/collision.js';
import { BOX, containerGeometry, hideInner } from '../src/world/landmarks/containers.js';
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

test('a container’s walls all face out of it, corrugated or plain, and none is drawn close behind another', () => {
  for (const plain of [false, true]) {
    const { position } = containerGeometry([{ x: 0, y: 0, z: 0, color: '#ffffff' }], { plain }).attributes;
    const [a, b, c, normal] = [0, 1, 2, 3].map(() => new THREE.Vector3());
    const box = new THREE.Box3();
    let volume = 0;
    for (let i = 0; i < position.count; i += 3) {
      [a, b, c].forEach((v, k) => box.expandByPoint(v.fromBufferAttribute(position, i + k)));
      volume += a.dot(normal.crossVectors(b, c)) / 6;
    }
    const size = box.getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.y - BOX.height) < 1e-6 && Math.abs(size.z - BOX.length) < 0.1, 'as big as a container is');
    // Were a wall turned inwards, it would take from the room inside instead of adding to it.
    const full = BOX.width * BOX.height * BOX.length;
    assert.ok(volume > full * 0.93 && volume < full * 1.01, `${volume.toFixed(1)} of ${full.toFixed(1)} m³`);
  }
  const pair = [0, 1].map(i => ({ x: i * BOX.width, y: 0, z: 0, color: '#ffffff', key: [i, 0, 0] }));
  hideInner(pair, box => box.key);
  assert.deepEqual(
    pair.map(({ hidden }) => hidden),
    [
      ['bottom', 'east'],
      ['bottom', 'west'],
    ],
  );
});
