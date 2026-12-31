// Sending shapes to the graphics card ahead of the frame they are drawn in, without a graphics card:
// a stand-in for the renderer notes what it is given.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { runToEnd } from '../src/core/slices.js';
import { awaitsSending, createSender } from '../src/world/sending.js';
import { createShadowMaps } from '../src/world/shadows.js';

function setUp() {
  const sent = [];
  /** The lists of numbers that are on the graphics card. */
  const there = new Set();
  const renderer = {
    bytes: 0,
    info: { render: { calls: 0, triangles: 0, points: 0, lines: 0 }, autoReset: true },
    target: null,
    fails: false,
    getRenderTarget: () => renderer.target,
    setRenderTarget: target => (renderer.target = target),
    compile() {},
    render(scene) {
      if (renderer.fails) throw new Error('lost');
      const { geometry } = scene.children[0];
      const { index, attributes } = geometry;
      sent.push(geometry);
      for (const list of [index, ...Object.values(attributes)]) {
        if (!list || there.has(list)) continue;
        there.add(list);
        renderer.bytes += list.array.byteLength;
      }
    },
  };
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 4000);
  // High up and looking north, so that no hill stands in the way.
  const look = (x, z) => {
    camera.position.set(x, 900, z);
    camera.updateMatrixWorld();
  };
  look(0, 0);
  const root = new THREE.Group();
  const add = (x, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20));
    mesh.position.set(x, 900, z);
    root.add(mesh);
    return mesh.geometry;
  };
  return { sender: createSender(renderer, camera), renderer, sent, look, root, add };
}

test('what is near the camera is sent, and the rest once the camera comes near it', () => {
  const { sender, sent, look, root, add } = setUp();
  const [near, behind] = [add(0, 60), add(0, 900)];
  runToEnd(sender.sending(root));
  assert.ok(sent.length === 1 && sent[0] === near);
  sender.goOn();
  assert.equal(sent.length, 1);
  look(0, 800);
  sender.goOn();
  assert.ok(sent.length === 2 && sent[1] === behind);
  sender.goOn();
  assert.equal(sent.length, 2);
});

test('what a bend in the road is about to bring into the picture is sent before it does', () => {
  const { sender, sent, root, add } = setUp();
  // Six hundred metres off, a little outside the picture's edge, and far outside it.
  const [aside, away] = [add(-360, -600), add(-900, -600)];
  runToEnd(sender.sending(root, { none: true }));
  for (let i = 0; i < 4; i++) sender.goOn();
  assert.ok(sent.includes(aside) && !sent.includes(away));
});

test('what is in view but would not be drawn yet is not sent for nothing', () => {
  const { sender, sent, root, add } = setUp();
  const geometry = add(0, -600);
  let soon = false;
  runToEnd(sender.sending(root, { soon: () => soon }));
  for (let i = 0; i < 4; i++) sender.goOn();
  assert.equal(sent.length, 0);
  soon = true;
  for (let i = 0; i < 4; i++) sender.goOn();
  assert.ok(sent.length === 1 && sent[0] === geometry);
});

test('what is only drawn from near by is not sent from further off', () => {
  const { sender, sent, look, root, add } = setUp();
  // In the picture and near, but the writing on it can't be made out yet.
  const geometry = add(0, -160);
  root.children[0].userData.within = 50;
  runToEnd(sender.sending(root));
  sender.goOn();
  assert.equal(sent.length, 0);
  look(0, -80);
  sender.goOn();
  assert.ok(sent.length === 1 && sent[0] === geometry);
});

test('a shadow map that lasts takes nothing that isn’t there yet, and is drawn again once it is', () => {
  const { sender, look, root, add } = setUp();
  add(0, 300);
  const [house] = root.children;
  const sun = new THREE.DirectionalLight();
  sun.target.position.set(0, 900, 300);
  sun.position.set(-100, 1000, 300);
  const [, middle] = (shadows => {
    shadows.follow({ x: 0, z: -1 });
    return shadows.maps;
  })(createShadowMaps(sun));
  middle.look();
  house.updateMatrixWorld();
  house.geometry.computeBoundingSphere();
  runToEnd(sender.sending(root));
  Object.assign(middle, { waited: 1, due: false });
  assert.ok(!middle.intersectsObject(house) && !middle.wanting());
  look(0, 250);
  sender.goOn();
  assert.ok(middle.wanting() && middle.intersectsObject(house));
});

test('what the shadow maps have drawn already keeps its shadow while the rest waits to be sent', () => {
  const { sender, root, add } = setUp();
  add(0, 300);
  add(0, 3000);
  const [drawn, far] = root.children;
  runToEnd(sender.sending(root, { none: true, there: ({ center }) => center.z < 1000 }));
  assert.ok(!awaitsSending(drawn) && awaitsSending(far));
});

test('a large shape is sent a list of its numbers at a time, over several frames', () => {
  const { sender, renderer, sent, look, root } = setUp();
  const town = new THREE.BoxGeometry(20, 20, 20, 80, 80, 80);
  const mesh = new THREE.Mesh(town);
  mesh.position.set(0, 900, 900);
  root.add(mesh);
  const lists = [town.index, ...Object.values(town.attributes)];
  const [whole, largest] = [
    lists.reduce((sum, list) => sum + list.array.byteLength, 0),
    Math.max(...lists.map(list => list.array.byteLength)),
  ];
  assert.ok(whole > 1.5 * 1024 * 1024);
  runToEnd(sender.sending(root));
  assert.equal(renderer.bytes, 0);
  look(0, 800);
  let frames = 0;
  for (let before = -1; before !== renderer.bytes; frames++) {
    before = renderer.bytes;
    sender.goOn();
    assert.ok(renderer.bytes - before <= largest);
  }
  assert.equal(renderer.bytes, whole);
  assert.ok(frames > 3);
  // And at the end as itself, so that what was sent goes when it does.
  assert.equal(sent.at(-1), town);
});

test('only so much is sent in one frame, however quickly it goes', () => {
  const { sender, renderer, root, add } = setUp();
  for (let i = 0; i < 300; i++) add(0, 60).setAttribute('extra', new THREE.Float32BufferAttribute(5000, 1));
  const slices = sender.sending(root);
  sender.goOn();
  while (!sender.full()) assert.ok(!slices.next().done);
  assert.ok(renderer.bytes > 0 && renderer.bytes < 2 * 1024 * 1024);
  sender.goOn();
  assert.ok(!sender.full());
});

test('nothing that is let go of is sent any more', () => {
  const { sender, sent, look, root, add } = setUp();
  add(0, 900);
  runToEnd(sender.sending(root));
  sender.forget(root);
  look(0, 800);
  sender.goOn();
  assert.equal(sent.length, 0);
});

test('where the copies of a thing stand goes from the graphics card with it, though it was never drawn', () => {
  const { sender, renderer, root } = setUp();
  const meshes = [1, 2].map(() => new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), undefined, 4));
  for (const mesh of meshes) mesh.position.set(0, 900, 60);
  root.add(...meshes);
  // As the renderer does: it listens to whatever it is given to draw, and lets go of what that has by then.
  const gone = [];
  const { render } = renderer;
  renderer.render = scene => {
    render(scene);
    const [drawn] = scene.children;
    const letGo = ({ target }) => {
      drawn.removeEventListener('dispose', letGo);
      gone.push(target.instanceMatrix);
    };
    if (drawn.isInstancedMesh) drawn.addEventListener('dispose', letGo);
  };
  runToEnd(sender.sending(root));
  assert.deepEqual(gone, []);
  for (const mesh of meshes) mesh.dispose();
  assert.ok(gone.length === 2 && meshes.every((mesh, i) => gone[i] === mesh.instanceMatrix));
});

test('a picture is sent before what it is on is drawn, once', () => {
  const { sender, renderer, root } = setUp();
  const map = new THREE.DataTexture(new Uint8Array(16 * 16 * 4), 16, 16);
  const pictures = [];
  renderer.initTexture = picture => pictures.push(picture);
  for (let i = 0; i < 2; i++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ map }));
    mesh.position.set(0, 900, 60);
    root.add(mesh);
  }
  runToEnd(sender.sending(root));
  // One that hasn't come yet waits until it is drawn with.
  assert.deepEqual(pictures, []);
  map.needsUpdate = true;
  runToEnd(sender.sending(root));
  assert.ok(pictures.length === 1 && pictures[0] === map);
});

test('a shape that cannot be sent leaves the picture as it was', () => {
  const { sender, renderer, root, add } = setUp();
  const geometry = add(0, 60);
  renderer.fails = true;
  assert.throws(() => runToEnd(sender.sending(root)), /lost/);
  assert.equal(renderer.target, null);
  assert.equal(renderer.info.autoReset, true);
  assert.equal(geometry.drawRange.count, Infinity);
});
