// How much is worked out in a frame, by counting it: what nobody can see must stay cheap, however
// much is built in the world. Counts are the same on every machine, unlike times.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './dom.js';
import { ROUTES, lineOf } from '../scripts/routes.mjs';
import { RESTING, createRest } from '../src/core/resting.js';
import { FOOT, createTraffic } from '../src/vehicles/traffic.js';
import { letGoOfShades } from '../src/world/build.js';
import { buildLandmarks, landmarkCensus } from '../src/world/landmarks/index.js';
import { createAtmosphere } from '../src/world/atmosphere.js';
import { createLater } from '../src/world/later.js';
import * as LAYOUT from '../src/world/layout.js';
import { updateShown } from '../src/world/matrices.js';
import { SHADOW_LAYER } from '../src/world/scatter.js';
import { buildScenery } from '../src/world/scenery.js';
import { lookThroughHaze } from '../src/world/sight.js';
import { castShadows, createShadowMaps } from '../src/world/shadows.js';
import { drivingHeight } from '../src/world/terrain.js';

const FRAME = 1 / 60;

test('what rests is moved on a few times a second, by all the time gone by', () => {
  const rests = Array.from({ length: 40 }, createRest);
  const moved = rests.map(() => 0);
  let steps = 0;
  let most = 0;
  for (let frame = 0; frame < 600; frame++) {
    let woken = 0;
    rests.forEach((rest, i) => {
      const step = rest(FRAME, false);
      if (step === null) return;
      woken++;
      moved[i] += step;
      // The first time is sooner, so that they don't all wake together.
      assert.ok(step <= RESTING + FRAME + 1e-9, `moved on ${step} s at once`);
    });
    steps += woken;
    most = Math.max(most, woken);
  }
  assert.ok(steps <= (rests.length * 10) / RESTING + rests.length, `${steps} steps in ten seconds`);
  assert.ok(most <= 8, `${most} woke in one frame`);
  rests.forEach((rest, i) => assert.ok(Math.abs(moved[i] + rest(0, true) - 10) < 1e-6));
  // What is watched is moved every frame.
  const rest = createRest();
  for (let frame = 0; frame < 5; frame++) assert.equal(rest(FRAME, true), FRAME);
});

test('traffic nobody can see is moved a few times a second, and still gets as far', () => {
  const run = rests => {
    const traffic = createTraffic(new THREE.Scene(), FOOT);
    const player = { x: 1e5, z: 1e5, speed: 0, heading: 0 };
    let moves = 0;
    let far = 0;
    for (let frame = 0; frame < 1200; frame++) {
      const { x, z } = traffic.places[0];
      traffic.update(FRAME, { player, night: 0, rests });
      const gone = Math.hypot(traffic.places[0].x - x, traffic.places[0].z - z);
      if (gone > 0) moves++;
      far += gone;
    }
    return { moves, far };
  };
  const all = run(false);
  const resting = run(true);
  assert.ok(resting.moves <= 210, `moved in ${resting.moves} of 1200 frames`);
  assert.ok(Math.abs(resting.far / all.far - 1) < 0.1, `${resting.far} m rather than ${all.far} m`);
});

// The world as the game builds it: what lies near the start, and the rest once that has been drawn.
let kept = 0;
let gone = 0;
/** Where the code wrote to numbers that a shape no longer has, as it was given them anew when it was let go of. */
const written = new Set();
/** How many bytes the numbers let go of took up. */
const sizes = new WeakMap();
/** Lets go of the shades under `root`, and then does as the renderer does once it has sent them to the graphics card. */
const drawn = root => {
  const before = [];
  root.traverse(({ geometry, isInstancedMesh }) => {
    if (geometry && !isInstancedMesh) before.push([geometry, { ...geometry.attributes }]);
  });
  letGoOfShades(root);
  for (const [geometry, attributes] of before) {
    for (const [name, was] of Object.entries(attributes)) {
      if (geometry.attributes[name] === was) continue;
      const set = () => written.add(`${name}: ${new Error().stack.split('\n')[2].trim()}`);
      Object.defineProperty(was, 'needsUpdate', { set, configurable: true });
    }
  }
  root.traverse(({ geometry, isInstancedMesh }) => {
    if (!geometry || isInstancedMesh) return;
    for (const shades of [geometry.attributes.normal, geometry.attributes.color]) {
      // What is kept in short has its numbers in a buffer of its own.
      const attribute = shades?.data ?? shades;
      if (!attribute?.array) continue;
      const { byteLength } = attribute.array;
      sizes.set(attribute, byteLength);
      attribute.onUploadCallback();
      if (attribute.array) kept += byteLength;
      else gone += byteLength;
    }
  });
};
const scene = new THREE.Scene();
const later = createLater(root => root && drawn(root));
const scenery = buildScenery(scene, later);
const landmarks = buildLandmarks(scene, [...scenery.obstacles], later, landmarkCensus());
drawn(scene.getObjectByName('scenery'));
for (const { group } of Object.values(landmarks.places)) if (group) drawn(group);
// The places built later are made after the first ones have been drawn, some of the same shapes.
later.all(0, 0);

test('nothing looks again at the colours and normals let go of once they are drawn', () => {
  assert.ok(gone > 40e6 && gone > kept * 2, `let go of ${gone / 1e6} MB and kept ${kept / 1e6} MB`);
  // Then everything goes about its business for a while, the car by each place in turn.
  const places = Object.values(landmarks.places).filter(({ sphere }) => Number.isFinite(sphere.radius));
  const camera = new THREE.PerspectiveCamera(50, 1.44, 0.5, 1900);
  places.forEach(({ sphere: { center } }, i) => {
    const player = { x: center.x, z: center.z, speed: 0, heading: 0 };
    camera.position.set(center.x, 40, center.z + 60);
    camera.updateMatrixWorld();
    landmarks.show(camera);
    landmarks.hearHorn(player.x, player.z);
    for (let step = 0; step < 10; step++) {
      landmarks.update(0.4, ((i * 50 + step * 40) % 2000) / 2000, { crossingClosed: step < 5, player });
    }
  });
  // What moves its corners has to say so (see lettingGoOfShades), or it stands still from then on.
  assert.deepEqual([...written], []);
});

test('only the landmarks in view, or coming into it, are moved every frame', () => {
  const camera = new THREE.PerspectiveCamera(50, 1.44, 0.5, 1900);
  const looks = [
    ['the start', 0, 60],
    ['the winter land', 519, -620],
    ['the lakeland', 863, 1009],
    ['the forest', -1293, 180],
    ['the mountains', -84, -1439],
  ];
  for (const [name, x, z] of looks) {
    for (const [dx, dz] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ]) {
      camera.position.set(x, 40, z);
      camera.lookAt(x + dx * 100, 38, z + dz * 100);
      camera.updateMatrixWorld();
      landmarks.show(camera);
      const awake = Object.values(landmarks.places).filter(place => place.awake).length;
      assert.ok(awake <= 70, `${awake} landmarks awake at ${name}, looking (${dx}, ${dz})`);
    }
  }
});

/**
 * Has what casts drawn into `shadows`, the maps of `sun`, by a stand-in for the renderer that goes through it as three.js
 * does. Returns what draws a frame of them for `camera` and gives of how many of the wide maps a part was drawn in
 * it, `draws`, and how many `triangles` went into all three.
 */
function shadowsDrawn(sun, shadows) {
  const frame = { draws: 0, triangles: 0 };
  const shadowMap = {
    render([light], root, camera) {
      const map = shadows.maps.find(one => one.camera === light.shadow.camera);
      light.shadow.updateMatrices(light);
      const walk = object => {
        if (!object.visible) return;
        const { geometry } = object;
        if (object.isMesh && object.castShadow && object.layers.test(camera.layers))
          if (!object.frustumCulled || light.shadow.getFrustum().intersectsObject(object)) {
            // As the renderer does: what has far shapes settles which of them go into this map.
            if (object.userData.drawnFar) object.onBeforeShadow(null, object, camera, light.shadow.camera, geometry);
            const whole = Math.min(geometry.drawRange.count, (geometry.index ?? geometry.attributes.position).count);
            // A big shape may have only some of its parts drawn.
            const parts = Array.isArray(object.material) && geometry.groups;
            const corners = parts ? parts.reduce((sum, { count }) => sum + count, 0) : whole;
            frame.triangles += (corners / 3) * (object.isInstancedMesh ? object.count : 1);
            if (object.userData.drawnFar) object.onAfterShadow(null, object, camera, light.shadow.camera, geometry);
          }
        for (const child of object.children) walk(child);
      };
      walk(root);
      if (map.level) frame.draws++;
    },
  };
  const valley = scene.getObjectByName('scenery');
  const targets = Array.from({ length: shadows.layers }, () => ({}));
  castShadows({ shadowMap }, sun, shadows, targets, map => [valley, scenery.casters(map), ...landmarks.near(map)]);
  return camera => {
    Object.assign(frame, { draws: 0, triangles: 0 });
    shadowMap.render([sun], scene, camera);
    return frame;
  };
}

/**
 * Takes the camera along the first `metres` of the route `name` (see scripts/routes.mjs), a
 * frame at a time at 14 m/s, everything standing about it kept as the game keeps it, and counts
 * what each frame would send to the graphics chip and draw: `sent` in all and `most` in one frame, in
 * bytes, and the most `calls` and `triangles` a view takes, without the shadows'; and how many triangles go into the
 * shadow maps, `shaded` over all of its `frames` and `atOnce` in the worst of them.
 */
function drivePast(name, metres) {
  const line = lineOf(ROUTES[name](LAYOUT));
  const camera = new THREE.PerspectiveCamera(50, 1.55, 0.5, 1900);
  const sun = new THREE.DirectionalLight();
  const shadows = createShadowMaps(sun);
  const cast = shadowsDrawn(sun, shadows);
  const ahead = new THREE.Vector3();
  const view = new THREE.Frustum();
  const through = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  const versions = new WeakMap();
  const count = { sent: 0, most: 0, calls: 0, triangles: 0, refills: 0, shaded: 0, atOnce: 0, frames: 0 };

  /** How many bytes of `attribute`, or of a texture, a frame sends: all of it the first time it is drawn, then the parts of it that changed. */
  function sends(attribute) {
    const source = attribute?.data ?? attribute;
    if (!source) return 0;
    const before = versions.get(source);
    if (before === source.version) return 0;
    versions.set(source, source.version);
    if (before === undefined) {
      const { byteLength } = source.array ?? source.image?.data ?? { byteLength: sizes.get(source) };
      // Some let go of their numbers once they are sent, and the next route sends them anew.
      sizes.set(source, byteLength);
      source.onUploadCallback?.();
      return byteLength;
    }
    count.refills++;
    if (!source.updateRanges.length) return (source.array ?? source.image.data).byteLength;
    const sent = source.updateRanges.reduce((sum, range) => sum + range.count, 0) * source.array.BYTES_PER_ELEMENT;
    // The renderer forgets the parts once it has sent them.
    source.clearUpdateRanges();
    return sent;
  }

  /** What the frame draws and sends, for the camera and for the shadows. */
  function look() {
    const frame = { sent: 0, calls: 0, triangles: 0 };
    const add = object => {
      const { geometry, material } = object;
      if (!geometry || !material) return;
      // What only casts a shadow, into whichever of the sun's maps, is on a layer of its own.
      const casts = object.layers.mask >= 1 << SHADOW_LAYER;
      if (!casts && object.frustumCulled) {
        const bounds =
          object.boundingSphere ??
          (geometry.boundingSphere || (geometry.computeBoundingSphere(), geometry.boundingSphere));
        if (!view.intersectsSphere(sphere.copy(bounds).applyMatrix4(object.matrixWorld))) return;
      }
      // Those with joints turn them as they are about to be drawn.
      if (object.userData.joints) object.onBeforeRender(null, scene, camera);
      for (const attribute of [
        ...(object.userData.textures ?? []),
        ...Object.values(geometry.attributes),
        geometry.index,
        object.instanceMatrix,
        object.instanceColor,
      ])
        frame.sent += sends(attribute);
      if (casts) return;
      // As the renderer does: what is far enough off is drawn as its far shape.
      if (object.userData.drawnFar) {
        object.onBeforeRender(null, scene, camera, geometry);
        object.onAfterRender(null, scene, camera, geometry);
      }
      const corners = Math.min(geometry.drawRange.count, (geometry.index ?? geometry.attributes.position).count);
      frame.calls += Array.isArray(material) ? geometry.groups.length : 1;
      frame.triangles += (corners / 3) * (object.isInstancedMesh ? object.count : 1);
    };
    // As the renderer does: of what is drawn plainly from far off, one of its shapes is there.
    scene.traverseVisible(object => object.isLOD && object.update(camera));
    scene.traverseVisible(add);
    // What casts into the wide shadow maps isn't in the scene, and is sent like the rest.
    for (const map of shadows.maps.slice(1)) scenery.casters(map).traverseVisible(add);
    return frame;
  }

  const pace = 14 * FRAME;
  for (let s = 0, frames = 0; s < metres; s += pace, frames++) {
    const car = line[Math.floor(s)];
    const [dx, dz] = [-Math.sin(car.heading), -Math.cos(car.heading)];
    const ground = drivingHeight(car.x, car.z);
    camera.position.set(car.x - dx * 9, ground + 4, car.z - dz * 9);
    camera.lookAt(car.x + dx * 8, ground + 1.2, car.z + dz * 8);
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(through.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // The light goes along with the car.
    sun.target.position.set(car.x, ground, car.z);
    sun.position.set(car.x + 90, ground + 140, car.z + 60);
    lookThroughHaze(0.0016, camera);
    landmarks.update(FRAME, 0, {
      crossingClosed: false,
      player: { x: car.x, z: car.z, speed: 14, heading: car.heading },
    });
    shadows.follow(camera.getWorldDirection(ahead), FRAME);
    scenery.update(FRAME, camera, shadows.maps);
    shadows.goOn(Infinity);
    landmarks.show(camera);
    updateShown(scene);
    const frame = look();
    const { triangles } = cast(camera);
    // The first frames fill in what is round the start.
    if (frames < 60) continue;
    count.sent += frame.sent;
    count.shaded += triangles;
    count.atOnce = Math.max(count.atOnce, triangles);
    count.frames++;
    for (const key of ['calls', 'triangles']) count[key] = Math.max(count[key], frame[key]);
    count.most = Math.max(count.most, frame.sent);
  }
  return count;
}

/**
 * What each route may cost at the most: MB sent to the graphics chip for every 100 m (`sent`) and in
 * the worst frame (`most`), buffers filled again for every 100 m (`refills`), and the calls and the
 * thousands of triangles of the fullest view, and of what goes into the shadow maps in a frame, `shaded`, and in the worst one,
 * `atOnce`. `most` is a town seen for the first time by someone who was put down before it: one who drives there has had it
 * sent ahead, a little in each frame (see ahead.test.js). They are what the routes take now and a tenth more:
 * bring them down when something is made cheaper, and think twice before putting one up. The textures with the
 * joints of what moves are counted among what is sent and among the refills.
 */
const LIMITS = {
  valley: { sent: 23.4, most: 4.2, refills: 3700, calls: 240, triangles: 825, shaded: 46, atOnce: 162 },
  forest: { sent: 8.3, most: 0.4, refills: 3260, calls: 122, triangles: 620, shaded: 48, atOnce: 169 },
  gorge: { sent: 20.3, most: 2.5, refills: 4540, calls: 280, triangles: 1280, shaded: 71, atOnce: 185 },
  newtown: { sent: 19.9, most: 4.4, refills: 7230, calls: 178, triangles: 1000, shaded: 146, atOnce: 350 },
  winter: { sent: 24.1, most: 18.6, refills: 3940, calls: 297, triangles: 1230, shaded: 35.6, atOnce: 161 },
};

test('what is sent and drawn along the way stays within its limits', () => {
  const METRES = 320;
  const over = [];
  for (const [name, limits] of Object.entries(LIMITS)) {
    const { sent, most, refills, calls, triangles, shaded, atOnce, frames } = drivePast(name, METRES);
    const hundreds = METRES / 100;
    const cost = {
      sent: sent / 1e6 / hundreds,
      most: most / 1e6,
      refills: refills / hundreds,
      calls,
      triangles: triangles / 1000,
      shaded: shaded / frames / 1000,
      atOnce: atOnce / 1000,
    };
    for (const [what, limit] of Object.entries(limits))
      if (cost[what] > limit) over.push(`${name}: ${what} ${cost[what].toFixed(2)}, at most ${limit}`);
  }
  assert.deepEqual(over, []);
});

test('standing still while the sun comes up, the shadow maps cost little more than they do by day', () => {
  // How many thousand triangles go into the maps for every sixtieth of a second.
  for (const [name, mean] of [
    ['valley', 55],
    ['newtown', 75],
  ]) {
    const sun = new THREE.DirectionalLight();
    const sky = createAtmosphere(
      Object.assign(new THREE.Scene(), { background: new THREE.Color(), fog: new THREE.FogExp2() }),
      sun,
      new THREE.HemisphereLight(),
    );
    const shadows = createShadowMaps(sun);
    const cast = shadowsDrawn(sun, shadows);
    const camera = new THREE.PerspectiveCamera(50, 1.55, 0.5, 1900);
    const car = lineOf(ROUTES[name](LAYOUT))[0];
    const [dx, dz] = [-Math.sin(car.heading), -Math.cos(car.heading)];
    const ground = drivingHeight(car.x, car.z);
    camera.position.set(car.x - dx * 9, ground + 4, car.z - dz * 9);
    camera.lookAt(car.x + dx * 8, ground + 1.2, car.z + dz * 8);
    camera.updateMatrixWorld();
    lookThroughHaze(0.0016, camera);
    landmarks.show(camera);
    const ahead = camera.getWorldDirection(new THREE.Vector3());
    // From the end of the night until the sun stands where it does by day.
    const [NIGHT, SECONDS, FPS] = [320, 60, 30];
    for (let i = 0; i < NIGHT; i++) sky.update(1, car, true);
    let [sum, most] = [0, 0];
    for (let i = -FPS; i < SECONDS * FPS; i++) {
      sky.update(1 / FPS, car, true);
      shadows.follow(ahead, 1 / FPS);
      scenery.update(1 / FPS, camera, shadows.maps);
      shadows.goOn(Infinity);
      const { draws, triangles } = cast(camera);
      assert.ok(draws <= 1, 'the wide maps are never both drawn in one frame');
      if (i >= 0) sum += triangles;
      most = Math.max(most, triangles);
    }
    const thousands = sum / SECONDS / 60 / 1000;
    const said = `${name}: ${thousands.toFixed(0)} thousand triangles a sixtieth of a second, ${(most / 1000).toFixed(0)} at most in a frame`;
    // The first frames, with nothing in the wide maps yet, have as much as goes into any.
    assert.ok(thousands < mean && most < 390e3, said);
  }
});
