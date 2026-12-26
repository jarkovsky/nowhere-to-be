import test from 'node:test';
import assert from 'node:assert/strict';
import './dom.js';
import * as THREE from 'three';
import { segmentDistance } from '../src/core/math.js';
import { CRAG_KINDS, cragShapes } from '../src/world/crags.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { CAMP_TRAIL, GRAVEL, PAVED, RAILWAY, ROAD, ROUGH, TRACKS, VALLEY_RADIUS } from '../src/world/layout.js';
import { buildScenery } from '../src/world/scenery.js';
import { isDriveable } from '../src/world/terrain.js';

const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
buildLandmarks(scene, obstacles);
const { crags } = scenery;

/** How far (x, z) is from the edge of a solid outline: less than nothing inside it. */
const outside = (o, x, z) => segmentDistance(x, z, o.ax, o.az, o.bx, o.bz).distance - o.radius;

/** How far apart the edges of an outline of a crag and anything solid are, by points along the outline's line. */
function gapBetween(outline, o) {
  let gap = Infinity;
  for (let t = 0; t <= 1; t += 0.125) {
    const [x, z] = [outline.ax + (outline.bx - outline.ax) * t, outline.az + (outline.bz - outline.az) * t];
    let d;
    if (o.ax !== undefined) d = outside(o, x, z);
    else if (o.halfX !== undefined) {
      const [dx, dz] = [x - o.x, z - o.z];
      const [cos, sin] = [Math.cos(o.rotation), Math.sin(o.rotation)];
      const [lx, lz] = [dx * cos - dz * sin, dx * sin + dz * cos];
      d = Math.hypot(Math.max(0, Math.abs(lx) - o.halfX), Math.max(0, Math.abs(lz) - o.halfZ)) - o.radius;
    } else d = Math.hypot(x - o.x, z - o.z) - o.radius;
    gap = Math.min(gap, d - outline.radius);
  }
  return gap;
}

test('there are four kinds of crag, each with two shapes, a plain one for far off and the same under snow', () => {
  assert.deepEqual(CRAG_KINDS, ['tor', 'slab', 'band', 'pile']);
  for (const kind of CRAG_KINDS) {
    for (const snow of [false, true]) {
      const { near, far } = cragShapes(kind, snow);
      assert.equal(near.length, 2);
      for (const shape of near) {
        const triangles = shape.geometry.attributes.position.count / 3;
        assert.ok(triangles >= 200 && triangles <= 640, `${kind}: ${triangles} triangles`);
        assert.ok(shape.high > 2.5 && shape.high < 6.5, `${kind} stands ${shape.high.toFixed(1)} m high`);
        assert.ok(shape.solid.length >= 2 && shape.solid.length <= 9, `${kind}: ${shape.solid.length} outlines`);
      }
      assert.ok(far.geometry.attributes.position.count / 3 <= 280, `${kind} from far off`);
      // Snow on the tops of the snowy ones, and none on the others.
      const color = near[0].geometry.attributes.color;
      let white = 0;
      for (let i = 0; i < color.count; i++) {
        if (snow && Math.min(color.getX(i), color.getY(i), color.getZ(i)) > 0.8) white++;
        if (!snow && Math.min(color.getX(i), color.getY(i), color.getZ(i)) > 1.25) white++;
      }
      assert.ok(snow ? white > color.count * 0.08 : white === 0, `${kind}${snow ? ' under snow' : ''}: ${white}`);
    }
  }
});

test('what is solid of a crag is what is drawn of it, to within half a metre', () => {
  const caster = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  for (const kind of CRAG_KINDS) {
    for (const shape of cragShapes(kind).near) {
      const mesh = new THREE.Mesh(shape.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      mesh.updateMatrixWorld(true);
      const edge = (x, z) => Math.min(...shape.solid.map(o => outside(o, x, z)));
      const span = shape.reach + 2;
      for (let x = -span; x <= span; x += 0.5) {
        for (let z = -span; z <= span; z += 0.5) {
          caster.set(new THREE.Vector3(x, 30, z), down);
          const top = caster.intersectObject(mesh)[0]?.point.y ?? -Infinity;
          const from = edge(x, z);
          // Rock a car would hit, out past the outlines; and outlines with no rock in them.
          if (top > 1) assert.ok(from < 0.5, `${kind}: rock ${top.toFixed(1)} m high ${from.toFixed(2)} m outside`);
          if (top < 0.3) assert.ok(from > -1, `${kind}: nothing drawn ${(-from).toFixed(2)} m inside an outline`);
        }
      }
      // The whole of it is within its reach.
      const position = shape.geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) < 0.3) continue;
        const r = Math.hypot(position.getX(i), position.getZ(i));
        assert.ok(r < shape.reach + 0.6, `${kind}: a corner ${r.toFixed(1)} m out, past ${shape.reach.toFixed(1)}`);
      }
    }
  }
});

test('a few dozen crags stand in the valley and its uplands, of every kind, well apart', () => {
  assert.ok(crags.length >= 36 && crags.length <= 60, `${crags.length} crags`);
  for (const kind of CRAG_KINDS) {
    assert.ok(crags.filter(crag => crag.kind === kind).length >= 3, `too few of the kind ${kind}`);
  }
  for (const crag of crags) {
    assert.ok(crag.scale >= 1 && crag.scale <= 1.4 && crag.solid.length >= 2);
    assert.ok(Math.hypot(crag.x, crag.z) < VALLEY_RADIUS - 25, `a crag by the fence at ${crag.x}, ${crag.z}`);
    assert.ok(isDriveable(crag.x, crag.z));
    for (const other of crags) {
      if (other !== crag) assert.ok(Math.hypot(other.x - crag.x, other.z - crag.z) >= 70, 'two crags together');
    }
    // Every one of its outlines is in the obstacles, and they hang together.
    for (const outline of crag.solid) {
      assert.ok(scenery.obstacles.includes(outline), `an outline left out at ${crag.x}, ${crag.z}`);
      assert.equal(outline.climb, undefined);
      const nearest = Math.min(...crag.solid.filter(o => o !== outline).map(o => gapBetween(outline, o)));
      assert.ok(nearest < 1, `a block of the ${crag.kind} stands ${nearest.toFixed(1)} m off the rest`);
    }
  }
});

test('no crag stands near a way, where it could come between the camera and the car', () => {
  const ways = [...PAVED, ...GRAVEL, ROAD, CAMP_TRAIL, RAILWAY, ROUGH.path, ...TRACKS.map(track => track.path)];
  for (const crag of crags) {
    for (const way of ways) {
      if (!way.isNear(crag.x, crag.z, 60)) continue;
      const clear = way.nearest(crag.x, crag.z).distance - crag.reach;
      assert.ok(clear >= 9, `the ${crag.kind} at ${crag.x.toFixed(0)}, ${crag.z.toFixed(0)}: ${clear.toFixed(1)} m`);
    }
  }
});

test('no gap of 1 to 5.5 m is left between a crag and anything else that is solid', () => {
  for (const crag of crags) {
    for (const o of obstacles) {
      if (crag.solid.includes(o) || o.climb !== undefined) continue;
      const [x, z] = o.ax === undefined ? [o.x, o.z] : [(o.ax + o.bx) / 2, (o.az + o.bz) / 2];
      if (Math.hypot(x - crag.x, z - crag.z) > 90) continue;
      const gap = Math.min(...crag.solid.map(outline => gapBetween(outline, o)));
      assert.ok(
        gap < 1 || gap > 5.5,
        `a gap of ${gap.toFixed(1)} m by the ${crag.kind} at ${crag.x.toFixed(0)}, ${crag.z.toFixed(0)}`,
      );
    }
  }
});
