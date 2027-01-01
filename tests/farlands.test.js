import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createObstacleIndex } from '../src/core/collision.js';
import { MAP_PLACES } from '../src/ui/mapart.js';
import { arrivalAt } from '../src/world/arrival.js';
import { surfaceUnder } from '../src/world/drivable.js';
import { FILLED, GONE, THERE, createFarLands } from '../src/world/farbuild.js';
import { createShadowMaps } from '../src/world/shadows.js';
import { farField } from '../src/world/farfields.js';
import { FAR_LANDS, SETTLED, farFrom, farLandAt } from '../src/world/farlands.js';
import { packField, unpackField } from '../src/world/heightfield.js';
import { layLand } from '../src/world/landsite.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { FROZENSEA, GRAVEL, PLACES, TRACKS, insideFence, insideNearFence } from '../src/world/layout.js';
import { pack, unpack } from '../src/world/pack.js';
import { buildScenery, fencesRound } from '../src/world/scenery.js';
import {
  AXIS,
  GRID,
  drivingHeight,
  heightField,
  heights,
  isDriveable,
  terrainHeight,
  waterLevel,
} from '../src/world/terrain.js';
import { everyVehicleDrives, stretch } from './farland.js';

const ids = FAR_LANDS.map(land => land.id);

// The world as the page first has it, before any far land is built.
const scene = new THREE.Scene();
const obstacles = [...buildScenery(scene).obstacles];
buildLandmarks(scene, obstacles);

test('none of a far land is worked out until something near it asks', () => {
  // Not by assert.equal, which would write out all of a land's heights.
  for (const land of FAR_LANDS)
    assert.ok(farField(land).made === null, `the ground of ${land.id} is worked out already`);
});

test('the ground is what it was, bit for bit, but for the cuttings the roads out go through', () => {
  for (const [k, box] of heightField.farRoads.entries()) {
    const { road } = FAR_LANDS[k];
    // One that came later also has the mountains along the border shaped to meet its own.
    const later = !SETTLED.includes(FAR_LANDS[k]);
    let changed = 0;
    box.before.forEach((before, i) => {
      const [ix, iz] = [box.ix0 + (i % box.columns), box.iz0 + Math.floor(i / box.columns)];
      const now = heights[iz * GRID + ix];
      if (before === now) return;
      changed++;
      // Inside the fence of the land it leaves, no more than the road's own banks.
      const { distance } = road.nearest(AXIS[ix], AXIS[iz]);
      if (insideNearFence(AXIS[ix], AXIS[iz], 60)) assert.ok(distance < 40, `${distance} m from the road`);
      const fromBorder = 1800 - Math.max(Math.abs(AXIS[ix]), Math.abs(AXIS[iz]));
      assert.ok(now >= before || distance < 290 || (later && fromBorder < 440));
    });
    assert.ok(changed > 100 && changed < (later ? 25000 : 3000), `${changed} points changed for ${ids[k]}`);
  }
});

test('the ground kept from before the cuttings comes back from the file it is stored in', () => {
  const { farRoads } = unpackField(unpack(pack(packField(heightField))));
  farRoads.forEach((box, k) => assert.deepEqual(box.before, heightField.farRoads[k].before));
});

test('the far lands meet the rest of the world along the border with no step', () => {
  for (const land of FAR_LANDS) {
    const { box, side } = land;
    const at = {
      south: (t, d) => [box.x0 + t * (box.x1 - box.x0), 1800 + d],
      north: (t, d) => [box.x0 + t * (box.x1 - box.x0), -1800 - d],
      west: (t, d) => [-1800 - d, box.z0 + t * (box.z1 - box.z0)],
    }[side];
    for (let k = 1; k < 1500; k++) {
      const [inner, outer] = [-1e-5, 1e-5].map(d => terrainHeight(...at(k / 1500, d)));
      assert.ok(Math.abs(inner - outer) < 0.01, `${land.id}: a step of ${Math.abs(inner - outer)} m`);
      assert.equal(farLandAt(...at(k / 1500, 1)), land);
      assert.equal(farLandAt(...at(k / 1500, -1)), null);
    }
  }
});

test('out past the border and away from the far lands everything is as it was', () => {
  for (const [x, z] of [
    [1850, 200],
    [1900, 1000],
    [-1900, 320],
    [140, 1900],
  ]) {
    assert.equal(farLandAt(x, z), null);
    assert.ok(Number.isFinite(terrainHeight(x, z)));
    assert.ok(!isDriveable(x, z));
  }
  // The sea goes on past the edge of the ground.
  assert.ok(waterLevel(1850, 200) > -Infinity);
});

test("a land's bridge has its deck straight from bank to bank, and the ground under it left as it lies", () => {
  // A level land with a stream 3 m deep and 20 m wide across the middle of its track.
  const ground = x => 10 - (Math.abs(x) < 10 ? 3 : 0);
  const land = layLand({
    id: 'test',
    side: 'south',
    x: 0,
    z: 2300,
    half: { x: 300, z: 300 },
    box: { x0: -600, x1: 600, z0: 1800, z1: 2800 },
    road: [
      [-200, 1700],
      [-200, 1900],
      [-200, 2100],
      [-200, 2300],
    ],
    keys: [[-200, 1900, 10]],
    ways: [
      {
        id: 'over',
        kind: 'track',
        points: [
          [-200, 2300],
          [0, 2300],
          [200, 2300],
        ],
      },
    ],
    spans: [{ id: 'plank', style: 'trestle', way: 'over', from: 186, to: 214, width: 5 }],
    ground,
    ring: () => 0,
    water: () => -Infinity,
  });
  const over = land.ways[1];
  for (let s = 0; s < over.path.length; s += 2)
    assert.ok(Math.abs(land.levelOn(over, s) - 10) < 0.05, `the track at ${s} m`);
  assert.ok(Math.abs(land.laid(0, 2300, ground(0)) - 7) < 0.01, 'the stream runs on under the bridge');
  assert.ok(Math.abs(land.laid(-16, 2300, ground(-16)) - 10) < 0.05, 'and the bank comes up to its end');
});

test('every road out leaves a road or a track, and goes from fence to fence with none across it', () => {
  for (const { id, road } of FAR_LANDS) {
    const [first] = road.samples;
    assert.ok(
      [...GRAVEL, ...TRACKS.map(track => track.path)].some(path => path.isNear(first.x, first.z, 3)),
      `${id}'s road starts on another`,
    );
    for (const p of road.samples) {
      for (const side of [-6, 0, 6]) {
        const q = road.offset(p.s, side);
        assert.ok(insideFence(q.x, q.z, 1), `${id} ${p.s.toFixed(0)} m along`);
      }
      if (p.s > 8)
        assert.ok(['gravel', 'packed', 'track'].includes(surfaceUnder(p.x, p.z)), `${id}: ${surfaceUnder(p.x, p.z)}`);
    }
  }
});

test('no fence of the lands they leave is drawn across the roads out', () => {
  const { posts, rails } = fencesRound();
  assert.ok(posts.length > 1000 && rails.length > posts.length);
  for (const { id, road } of FAR_LANDS) {
    for (const { matrix } of [...posts, ...rails]) {
      const { elements: e } = matrix;
      // A rail is a stick as long as its third axis, with its middle at its place.
      for (const t of [-0.5, 0, 0.5]) {
        const [x, z] = [e[12] + e[8] * t, e[14] + e[10] * t];
        assert.ok(!road.isNear(x, z, 4), `${id}: at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      }
    }
  }
});

test('the fence holds either side of the roads out, on this side of the border', () => {
  for (const { id, road, neck, border } of FAR_LANDS) {
    for (let s = 0; s < border; s += 4) {
      for (const side of [-1, 1]) {
        const p = road.offset(s, side * (neck.width + 1));
        if (!insideNearFence(p.x, p.z)) assert.ok(!isDriveable(p.x, p.z), `${id} ${s} m along`);
      }
    }
  }
});

test('a tap on each far land on the map puts the car on its road, just inside its fence, facing in', () => {
  for (const land of FAR_LANDS) {
    const place = MAP_PLACES.find(({ id }) => id === land.id);
    assert.ok(place && PLACES.some(({ id }) => id === land.id));
    const { x, z, heading } = arrivalAt(place);
    assert.ok(land.outside(x, z) < -15 && land.outside(x, z) > -60, land.id);
    assert.ok(land.road.nearest(x, z).distance < 0.5);
    const ahead = land.road.nearest(x - Math.sin(heading) * 10, z - Math.cos(heading) * 10);
    assert.ok(ahead.s > land.road.nearest(x, z).s + 8 && ahead.distance < 1);
  }
});

test('a far land is built as the camera comes, let go of when it has gone, and there again when it is back', () => {
  const page = new THREE.Scene();
  let solid = 0;
  const lands = createFarLands(page, {
    built: (_root, added) => (solid += added.length),
    left: (_root, added) => (solid -= added.length),
  });
  const camera = new THREE.PerspectiveCamera();
  const { maps } = createShadowMaps(new THREE.DirectionalLight());
  const look = (x, z) => {
    camera.position.set(x, 60, z);
    camera.updateMatrixWorld();
    lands.near(x, z);
    lands.update(1 / 60, camera, maps);
    return lands.getState();
  };
  assert.deepEqual(
    Object.values(look(0, 0)),
    FAR_LANDS.map(() => 'asleep'),
  );
  for (const land of FAR_LANDS) {
    const mouth = land.road.at(land.border);
    const near = land.road.at(land.border - 100);
    assert.ok(farFrom(land, near.x, near.z) < THERE);
    assert.equal(look(near.x, near.z)[land.id], 'awake');
    const group = page.children.find(child => child.name === `far ${land.id}`);
    assert.ok(group, `${land.id} shows through the gap in the mountains`);
    const count = solid;
    // Seen from well to one side inside the border, the mountains hide it.
    look(near.x + (near.x - mouth.x) - mouth.dz * 400, near.z + (near.z - mouth.z) + mouth.dx * 400);
    assert.ok(!page.children.includes(group), `${land.id} is hidden from beside the gap`);
    let [disposed, drawn] = [0, 0];
    group.traverse(object => {
      if (!object.isMesh) return;
      drawn++;
      object.geometry.addEventListener('dispose', () => disposed++);
    });
    look(0, 0);
    // Off the graphics card a little every frame.
    while (lands.leaving()) look(0, 0);
    assert.ok(farFrom(land, camera.position.x, camera.position.z) > GONE);
    assert.equal(lands.getState()[land.id], 'asleep');
    assert.ok(drawn > 5 && disposed >= drawn, `${disposed} of ${drawn} let go of`);
    assert.equal(group.children.length, 0);
    assert.equal(solid, 0, 'nothing solid is left of it');
    assert.equal(look(land.x, land.z)[land.id], 'awake');
    assert.ok(page.children.includes(group));
    assert.equal(solid, count, 'and all of it is there again');
    look(0, 0);
  }
});

test('what stands near by in a far land hears the horn and may sound it again, and in one that was left nothing does', t => {
  const filled = FILLED.swamp;
  t.after(() => (FILLED.swamp = filled));
  const land = FAR_LANDS.find(({ id }) => id === 'swamp');
  const p = land.road.at(land.entry + 30);
  const heard = [];
  FILLED.swamp = function* (kit) {
    const at = (x, z) => root => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
      post.position.set(x, 0, z);
      root.add(post);
      return {
        hearHorn(hx, hz, say) {
          heard.push([x, hx, hz]);
          say(x, z);
        },
      };
    };
    yield* kit.stand('near', at(p.x + 20, p.z), { sight: 100 });
    yield* kit.stand('far', at(p.x, p.z + 300), { sight: 100 });
    // One that has no ears, and one that gives nothing back.
    yield* kit.stand('deaf', () => ({ update() {} }));
    yield* kit.stand('still', () => {});
  };
  const lands = createFarLands(new THREE.Scene());
  const said = [];
  const honk = () => lands.hearHorn(p.x, p.z, (x, z) => said.push([x, z]));
  honk();
  assert.deepEqual(heard, [], 'the land is not there yet');
  lands.near(p.x, p.z);
  assert.equal(lands.getState().swamp, 'awake');
  honk();
  assert.deepEqual(heard, [[p.x + 20, p.x, p.z]]);
  assert.deepEqual(said, [[p.x + 20, p.z]]);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(land.x, 60, land.z - 4000);
  lands.update(1 / 60, camera, null);
  assert.equal(lands.getState().swamp, 'asleep');
  honk();
  assert.equal(heard.length, 1, 'nor once it is let go of');
});

test('a far land that breaks while it is built is built again, and is not waited for for ever', () => {
  const [land] = FAR_LANDS;
  const { x, z } = land.road.at(land.border);
  const lost = [];
  let breaking = 1;
  const sender = {
    *sending() {
      if (breaking-- > 0) throw new Error('lost');
    },
    forget() {},
    full: () => false,
  };
  const lands = createFarLands(new THREE.Scene(), { sender, failed: id => lost.push(id) });
  lands.near(x, z);
  assert.deepEqual([lost.length, lands.getState()[land.id]], [1, 'asleep']);
  lands.near(x, z);
  assert.equal(lands.getState()[land.id], 'awake');
  // One that breaks every time is given up, so that nothing else waits for it, until the camera has been away.
  breaking = Infinity;
  const other = createFarLands(new THREE.Scene(), { sender, failed: id => lost.push(id) });
  for (let i = 0; i < 5; i++) other.near(x, z);
  assert.equal(lost.length, 3);
  assert.equal(other.room(x, z), Infinity);
});

test('a far land shows from all along the road to it, and not from the frozen sea, where the mountains hide its gap', () => {
  const page = new THREE.Scene();
  const lands = createFarLands(page);
  const camera = new THREE.PerspectiveCamera();
  const { maps } = createShadowMaps(new THREE.DirectionalLight());
  const shown = (land, { x, z }, up) => {
    camera.position.set(x, drivingHeight(x, z) + up, z);
    camera.updateMatrixWorld();
    lands.update(1 / 60, camera, maps);
    return page.children.some(child => child.name === `far ${land.id}`);
  };
  for (const land of FAR_LANDS) {
    const { road, border } = land;
    lands.near(road.at(border).x, road.at(border).z);
    for (let s = Math.max(0, border - 700); s < border; s += 20)
      for (const up of [2, 6, 20]) assert.ok(shown(land, road.at(s), up), `${land.id} from ${s.toFixed(0)} m along`);
  }
  const land = FAR_LANDS.find(({ id }) => id === 'northwoods');
  const { quay, lookout, loop, iceWay } = FROZENSEA.north;
  lands.near(land.road.at(land.border).x, land.road.at(land.border).z);
  for (const spot of [quay, lookout, iceWay.at(80), ...[0, 100, 200, 300, 400, 500].map(s => loop.at(s))])
    for (const up of [6, 40]) assert.ok(!shown(land, spot, up), `from ${spot.x.toFixed(0)}, ${spot.z.toFixed(0)}`);
});

test('every vehicle drives every road out on cruise and back again', () => {
  const lands = createFarLands(new THREE.Scene(), { built: (_root, added) => obstacles.push(...added) });
  for (const { road, border } of FAR_LANDS) lands.near(road.at(border).x, road.at(border).z);
  const solid = createObstacleIndex(obstacles);
  for (const land of FAR_LANDS)
    everyVehicleDrives(stretch(land.road, 0, land.road.length - 4), solid, `the road to the ${land.id}`, {
      both: true,
    });
});

test('every land is in every list a land has to be in', () => {
  for (const [file, list] of [
    ['world/farbuild.js', 'FILLED'],
    ['world/passes.js', 'PLANS'],
    ['world/landmarks/passes.js', 'GROWS'],
    ['world/landmarks/farways.js', 'PICTURES'],
    ['ui/mapart.js', 'PLACE_ICONS'],
  ]) {
    const text = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
    const [, entries] = new RegExp(`const ${list} = \\{([\\s\\S]*?)\\};`).exec(text);
    for (const { id } of FAR_LANDS) assert.match(entries, new RegExp(`\\b${id}'?:`), `${list} in ${file} has no ${id}`);
  }
  for (const { id } of FAR_LANDS) {
    assert.ok(PLACES.some(place => place.id === id) && MAP_PLACES.some(place => place.id === id), `${id} on the map`);
  }
});
