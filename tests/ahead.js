// A drive through the real world with the real sender, and only an account kept of what would go to the
// graphics card: what is sent ahead, what is drawn, and how much of it goes there in the frame that draws it.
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

/** How many bytes a picture takes there, with the smaller copies of it that are made for when it is far off. */
const sizeOf = ({ image, generateMipmaps }) =>
  (image?.width ?? 0) * (image?.height ?? 0) * 4 * (generateMipmaps ? 4 / 3 : 1);
/** The pictures `mesh` is drawn with that have come. */
const picturesOf = mesh =>
  [mesh.material]
    .flat()
    .flatMap(material => Object.values(material ?? {}).filter(one => one?.isTexture && one.version));

/**
 * Drives the first `metres` of `route`, one of those in scripts/routes.mjs, `step` of them a frame, with the world round its
 * start built and ready. Gives, in megabytes, the `most` that went to the graphics card in a frame that draws it, all that
 * was `sent`, what of that went `ahead` of being drawn, and what was still not drawn by the end, `idle`: pictures as well as shapes.
 */
export async function driveAlong(route, metres, step) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1.55, 0.5, 1900);
  const sun = new THREE.DirectionalLight();
  const shadows = createShadowMaps(sun);
  const line = lineOf(ROUTES[route](LAYOUT));
  /** What has been sent: by each list of numbers and each picture, how many bytes, and whether it was `ahead` of being drawn and has been `drawn`. */
  const there = new Map();
  let now = 0;
  const goes = (what, bytes, ahead) => {
    if (!there.has(what)) {
      there.set(what, { bytes, ahead, drawn: false });
      now += bytes;
      what.onUploadCallback?.();
    }
    if (!ahead) there.get(what).drawn = true;
  };
  const send = (mesh, ahead) => {
    const { index, attributes } = mesh.geometry;
    for (const list of [index, ...Object.values(attributes), mesh.instanceMatrix, mesh.instanceColor]) {
      const source = list?.data ?? list;
      // Its numbers may have been let go of once they were there.
      if (source) goes(source, source.array?.byteLength ?? 0, ahead);
    }
  };
  const renderer = {
    info: { render: {}, autoReset: true },
    getRenderTarget: () => null,
    setRenderTarget() {},
    compile() {},
    initTexture: picture => goes(picture, sizeOf(picture), true),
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
      if (object.geometry && (!object.frustumCulled || frustum.intersectsObject(object))) {
        send(object, false);
        for (const picture of picturesOf(object)) goes(picture, sizeOf(picture), false);
      }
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

  let most = 0;
  for (let s = 0; s < metres; s += step) most = Math.max(most, await frame(s));
  const ahead = [...there.values()].filter(one => one.ahead);
  const sum = some => some.reduce((bytes, one) => bytes + one.bytes, 0) / 1e6;
  return {
    most: most / 1e6,
    sent: sum([...there.values()]),
    ahead: sum(ahead),
    idle: sum(ahead.filter(one => !one.drawn)),
  };
}
