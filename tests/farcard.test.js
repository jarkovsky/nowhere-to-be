// What a far land has on the graphics card, with the game's own renderer drawing it on a stand-in that counts (see
// card.js): all of it is taken off again once the land is let go of, a little every frame, and nothing piles up
// however often the land is visited.
import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFarLands } from '../src/world/farbuild.js';
import { FAR_LANDS } from '../src/world/farlands.js';
import { updateShown } from '../src/world/matrices.js';
import { createSender } from '../src/world/sending.js';
import { castShadows, createShadowMaps, giveDepthShadows } from '../src/world/shadows.js';
import { lookThroughHaze } from '../src/world/sight.js';
import { terrainHeight } from '../src/world/terrain.js';
import { createCard } from './card.js';

/** The most that may be taken off the card in one frame: a land has some 700 of them. */
const MOST = 90;
performance.now = () => 0;

const card = createCard();
const { warn } = console;
// The stand-in can do no more than it must, and the renderer says so.
console.warn = () => {};
const renderer = new THREE.WebGLRenderer({ canvas: card.canvas, context: card.context });
console.warn = warn;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#ffffff', 0.0016);
const sun = new THREE.DirectionalLight();
sun.castShadow = true;
scene.add(sun, sun.target, new THREE.HemisphereLight());
const eye = new THREE.PerspectiveCamera(50, 1.5, 0.5, 1900);
let root = null;
const lands = createFarLands(scene, { sender: createSender(renderer, eye), built: made => (root = made) });
// The sun's three maps, drawn as the game has them drawn, with what casts into the wide ones, which is not in the scene.
const shadows = createShadowMaps(sun);
const targets = giveDepthShadows(renderer, sun, 2048, shadows.maps.length);
castShadows(
  renderer,
  sun,
  shadows,
  targets,
  map => lands.casters(map),
  () => lands.unseen,
);

/** One frame from (x, z), looking towards (ax, az); `draws` is false for all of it but the drawing. */
function frame({ x, z }, { x: ax, z: az }, { night = 0, draws = true } = {}) {
  const y = terrainHeight(x, z) + 4;
  eye.position.set(x, y, z);
  eye.lookAt(ax, y - 0.6, az);
  eye.updateMatrixWorld();
  sun.target.position.set(x, y - 4, z);
  sun.position.set(x + 90, y + 140, z + 60);
  lookThroughHaze(0.0016, eye);
  shadows.follow({ x: ax - x, z: az - z }, 0.1);
  lands.update(0.1, eye, shadows.maps, { player: { x, z, speed: 10, heading: 0 }, night });
  if (!draws) return;
  updateShown(scene);
  renderer.render(scene, eye);
}
const HOME = [
  { x: 0, z: 0 },
  { x: 0, z: -10 },
];
/** Builds `land` and drives along its ways, day and night. */
function visit(land) {
  lands.near(land.x, land.z);
  for (const { path } of land.ways) {
    const from = path === land.road ? land.border : 0;
    for (let k = 0; k < 4; k++) {
      const s = from + ((path.length - from - 12) * k) / 3;
      frame(path.at(s), path.at(s + 10), { night: k % 2 });
    }
  }
  return root;
}
const onCard = () => ({
  buffers: card.kept('Buffer'),
  shapes: card.kept('VertexArray'),
  textures: card.kept('Texture'),
});
/** Leaves, and gives the most that was taken off the card in one frame. */
function leave(frames = Infinity) {
  let most = 0;
  frame(...HOME);
  for (let k = 0; k < frames && lands.leaving(); k++) {
    const before = card.taken('Buffer');
    frame(...HOME);
    most = Math.max(most, card.taken('Buffer') - before);
  }
  return most;
}
/** The materials under `from` with a shader of their own: the renderer holds on to each of them until it is disposed of. */
function shaders(from) {
  const found = new Set();
  from.traverse(({ material }) => {
    for (const one of [material].flat()) if (one?.isShaderMaterial) found.add(one);
  });
  return [...found];
}

// Once beforehand, for the few things of its own that the renderer keeps from then on.
frame(...HOME);
visit(FAR_LANDS[0]);
leave();
for (const land of FAR_LANDS) {
  test(`all of the ${land.id} is taken off the graphics card once it is let go of, a little every frame`, () => {
    // What is there however many lands there are, and what stays from the first: its shadows and shared pictures.
    const before = onCard();
    const own = shaders(visit(land));
    const there = onCard();
    const offstage = shadows.maps.slice(1).flatMap(map => lands.casters(map).filter(group => group.isGroup));
    let cast = 0;
    for (const group of offstage) group.traverse(({ isInstancedMesh, count }) => (cast += isInstancedMesh ? count : 0));
    assert.ok(cast > 100, `${cast} things cast into the wide maps`);
    assert.ok(there.buffers > before.buffers + 300, `${there.buffers} buffers are there to be let go of`);
    const taken = card.taken('Buffer');
    frame(...HOME);
    assert.equal(lands.getState()[land.id], 'asleep');
    assert.ok(card.taken('Buffer') - taken < 10, 'none of them in the frame the land goes in');
    assert.ok(lands.leaving() > 100);
    const most = leave();
    assert.ok(most <= MOST, `${most} buffers are taken off the card in one frame`);
    const after = onCard();
    assert.deepEqual({ ...after, textures: 0 }, { ...before, textures: 0 }, 'nothing of it is left');

    const again = shaders(visit(land));
    assert.deepEqual(onCard(), there, 'as much is there as the first time');
    assert.equal(again.length, own.length);
    assert.ok(
      again.every(material => own.includes(material)),
      'a new shader for every visit is never let go of',
    );
    leave();
    assert.deepEqual(onCard(), after, 'and as little once it is left again');
  });

  test(`the ${land.id} comes back whole while it is still being taken off the graphics card`, () => {
    const before = onCard();
    visit(land);
    const there = onCard();
    leave(3);
    const left = lands.leaving();
    assert.ok(left > 50, 'most of it is still there');
    visit(land);
    // Until the last of the old one is gone, and once round again for what they shared.
    while (lands.leaving()) frame(land.road.at(land.border + 60), land.road.at(land.border + 90));
    for (const { path } of land.ways) frame(path.at(path.length / 2), path.at(path.length / 2 + 10));
    assert.equal(lands.getState()[land.id], 'awake');
    const held = onCard();
    assert.ok(
      held.buffers >= there.buffers - 60 && held.buffers <= there.buffers + 60,
      `${held.buffers} of ${there.buffers} buffers`,
    );
    root.traverse(({ geometry, visible }) => {
      if (geometry && visible) for (const one of Object.values(geometry.attributes)) assert.ok((one.data ?? one).array);
    });
    leave();
    assert.deepEqual({ ...onCard(), textures: 0 }, { ...before, textures: 0 }, 'nothing of either is left');
  });
}

test('what was sent ahead of a land that was turned away from is taken off too', () => {
  const before = onCard();
  for (const land of FAR_LANDS) {
    const { x, z } = land.road.at(land.border - 300);
    eye.position.set(x, 120, z);
    eye.updateMatrixWorld();
    lands.near(x, z);
    assert.ok(card.kept('Buffer') > before.buffers);
    do frame(...HOME, { draws: false });
    while (lands.leaving());
  }
  assert.equal(card.kept('Buffer'), before.buffers);
});
