// The writing on the signs: each face has a picture of its own, and there are over a hundred of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './dom.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { SPAWN } from '../src/world/layout.js';
import { terrainHeight } from '../src/world/terrain.js';

const scene = new THREE.Scene();
const landmarks = buildLandmarks(scene, []);
const faces = landmarks.places.signs.group.children.filter(object => object.userData.within);
const camera = new THREE.PerspectiveCamera(50, 1.55, 0.5, 1900);
const shown = () => faces.filter(face => face.visible);
const away = face => Math.hypot(face.position.x - camera.position.x, face.position.z - camera.position.z);

test('the first frame draws the writing on the signs near the camera and on no others', () => {
  // As the game does before it: whatever that frame draws is sent to the graphics card, a picture for each face.
  camera.position.set(SPAWN.x, terrainHeight(SPAWN.x, SPAWN.z) + 4, SPAWN.z);
  landmarks.show(camera);
  const near = shown();
  assert.ok(faces.length > 100 && near.length > 2, `${near.length} of ${faces.length} faces shown`);
  for (const face of near) assert.ok(away(face) < face.userData.within, `one ${away(face).toFixed(0)} m off is shown`);
});

test('the writing comes out of a plain board little by little as the camera nears it', () => {
  // A small one and a large one, each come up to a metre at a time.
  const sized = (from, to) =>
    faces.find(({ geometry: { parameters } }) => parameters.width > from && parameters.width < to);
  for (const face of [sized(1, 2), sized(3.5, 3.6)]) {
    const { within } = face.userData;
    let drawn = 0;
    for (let off = within + 5; off > 5; off--) {
      camera.position.set(face.position.x + off, face.position.y + 2, face.position.z);
      landmarks.show(camera);
      const now = face.visible ? face.material.opacity : 0;
      assert.ok(now >= drawn && now - drawn < 0.05, `${(now - drawn).toFixed(2)} of it at once, ${off} m off`);
      drawn = now;
      if (off < within * 0.7) assert.equal(drawn, 1, `all of it is there ${off} m off`);
    }
    // Where it is seen through it still hides what is behind it, and nothing seen through is hidden by it.
    assert.ok(face.material.transparent && face.material.depthWrite && face.renderOrder < 0);
  }
});
