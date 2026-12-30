// Whether what the car comes to is on the graphics card before it is drawn, with the real world and
// the real sender, and only an account kept of what would go there: the frame that brings a town into the
// picture round a bend, or into a shadow map, must not have to wait for all of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './dom.js';
import { ROUTES, lineOf } from '../scripts/routes.mjs';
import { createArrivals } from '../src/world/arrivals.js';
import { letGoOfShades, lettingGoOfShades } from '../src/world/build.js';
import { buildLandmarks, landmarkCensus } from '../src/world/landmarks/index.js';
import { createLater } from '../src/world/later.js';
import * as LAYOUT from '../src/world/layout.js';
import { updateShown } from '../src/world/matrices.js';
import { buildScenery } from '../src/world/scenery.js';
import { createSender } from '../src/world/sending.js';
import { createShadowMaps } from '../src/world/shadows.js';
import { lookThroughHaze } from '../src/world/sight.js';
import { drivingHeight } from '../src/world/terrain.js';

const STEP = 14 / 60;

test('a town round the bend is on the graphics card before it is in the picture, and little else is', async () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1.55, 0.5, 1900);
  const sun = new THREE.DirectionalLight();
  const shadows = createShadowMaps(sun);
  const line = lineOf(ROUTES.first(LAYOUT));
  /** What has been sent: by each list of numbers, how many bytes, and whether it was `ahead` of being drawn and has been `drawn`. */
  const there = new Map();
  let now = 0;
  const send = (mesh, ahead) => {
    const { index, attributes } = mesh.geometry;
    for (const list of [index, ...Object.values(attributes), mesh.instanceMatrix, mesh.instanceColor]) {
      const source = list?.data ?? list;
      if (!source) continue;
      if (!there.has(source)) {
        const bytes = source.array?.byteLength ?? 0;
        there.set(source, { bytes, ahead, drawn: false });
        now += bytes;
        source.onUploadCallback?.();
      }
      if (!ahead) there.get(source).drawn = true;
    }
  };
  const renderer = {
    info: { render: {}, autoReset: true },
    getRenderTarget: () => null,
    setRenderTarget() {},
    compile() {},
    initTexture() {},
    properties: { get: () => ({}) },
    render: ({ children: [mesh] }) => send(mesh, true),
  };

  /** Puts the car `s` metres along, with the camera behind it. */
  const drive = s => {
    const car = line[Math.floor(s)];
    const [dx, dz] = [-Math.sin(car.heading), -Math.cos(car.heading)];
    const ground = drivingHeight(car.x, car.z);
    camera.position.set(car.x - dx * 9, ground + 4, car.z - dz * 9);
    camera.lookAt(car.x + dx * 8, ground + 1.2, car.z + dz * 8);
    camera.updateMatrixWorld();
    sun.target.position.set(car.x, ground, car.z);
    sun.position.set(car.x - 150, ground + 200, car.z + 100);
    return car;
  };
  drive(0);
  const built = [];
  const later = createLater((root, _added, away) => root && built.push([root, away]));
  const scenery = buildScenery(scene, later);
  const landmarks = buildLandmarks(scene, [...scenery.obstacles], later, landmarkCensus());
  const arrivals = createArrivals({
    later,
    farLands: { near() {}, waiting: () => false, room: () => Infinity, step() {} },
    sender: createSender(renderer, camera),
    letGo: lettingGoOfShades,
    compile: async () => {},
    awake: root => landmarks.places[root.name]?.awake,
    reach: root => landmarks.reach(root.name),
    shown: shadows.renew,
  });
  for (const root of [...scene.children]) letGoOfShades(root);
  const looking = new THREE.Vector3();
  /** Draws the wide shadow maps that are due, one a frame, or all of them at first. */
  const castWide = () => {
    const due = shadows.maps.slice(1).filter(map => map.wanting());
    for (const map of due.some(({ waited }) => waited === Infinity) ? due : due.slice(0, 1)) {
      Object.assign(map, { waited: 0, due: false });
      map.missing.length = 0;
      map.look();
      for (const root of landmarks.near(map))
        root.traverseVisible(object => {
          if (object.castShadow && object.frustumCulled && map.intersectsObject(object)) send(object, false);
        });
    }
  };
  shadows.follow(camera.getWorldDirection(looking));
  updateShown(scene);
  castWide();
  const inShadows = sphere => shadows.maps.some(map => map.intersectsSphere(sphere));
  for (const { group } of Object.values(landmarks.places)) if (group) arrivals.follow(group, inShadows);
  later.all(0, 0);
  for (const [root, away] of built) arrivals.add(root, away);

  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  /** One frame: what it sends as it is drawn, in bytes. */
  const frame = async s => {
    const car = drive(s);
    lookThroughHaze(0.0016, camera);
    landmarks.update(1 / 60, 0, { crossingClosed: false, player: { ...car, speed: 14 } });
    shadows.follow(camera.getWorldDirection(looking), 1 / 60);
    scenery.update(1 / 60, camera, shadows.maps);
    arrivals.near(camera.position);
    landmarks.show(camera);
    updateShown(scene);
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    now = 0;
    scene.traverseVisible(object => {
      if (object.geometry && (!object.frustumCulled || frustum.intersectsObject(object))) send(object, false);
    });
    castWide();
    const drawing = now;
    arrivals.goOn({ car: { ...car, speed: 14 }, driving: true, began: performance.now() });
    // What is built next to it is compiled meanwhile.
    await new Promise(setImmediate);
    return drawing;
  };
  let hurrying = true;
  arrivals.hurry(camera.position).then(() => (hurrying = false));
  for (let i = 0; i < 100 || hurrying; i++) await frame(0);

  // Past the bend where the new town, its station and the harbour come into view.
  let most = 0;
  for (let s = 0; s < 120; s += STEP) most = Math.max(most, await frame(s));
  // 10 MB were they sent as they are drawn; what is left is what fills itself in as it is drawn, and the harbour's largest shape.
  assert.ok(most < 4e6, `${(most / 1e6).toFixed(1)} MB sent in the frame that draws it`);
  const ahead = [...there.values()].filter(list => list.ahead);
  const sum = lists => lists.reduce((bytes, list) => bytes + list.bytes, 0) / 1e6;
  assert.ok(sum(ahead) > 20, `${sum(ahead)} MB sent ahead`);
  const idle = sum(ahead.filter(list => !list.drawn));
  assert.ok(idle < sum(ahead) * 0.6, `${idle} MB of ${sum(ahead)} not drawn yet`);
});
