// Sending shapes to the graphics card ahead of the frame they are drawn in, without a graphics card:
// a stand-in for the renderer notes what it is given.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { runToEnd } from '../src/core/slices.js';
import { createSender } from '../src/world/sending.js';

function setUp() {
  const sent = [];
  const renderer = {
    info: { render: { calls: 0, triangles: 0, points: 0, lines: 0 }, autoReset: true },
    target: null,
    fails: false,
    getRenderTarget: () => renderer.target,
    setRenderTarget: target => (renderer.target = target),
    compile() {},
    render(scene) {
      if (renderer.fails) throw new Error('lost');
      sent.push(scene.children[0].geometry);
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

test('nothing that is let go of is sent any more', () => {
  const { sender, sent, look, root, add } = setUp();
  add(0, 900);
  runToEnd(sender.sending(root));
  sender.forget(root);
  look(0, 800);
  sender.goOn();
  assert.equal(sent.length, 0);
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
