import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './dom.js';
import { faultsEverywhere } from '../scripts/faults.mjs';

const baseline = JSON.parse(readFileSync(new URL('./geometry-baseline.json', import.meta.url), 'utf8'));

test('every geometry fault in the world is one recorded in the baseline, and every one recorded is still there', async () => {
  const unexpected = [];
  const gone = [];
  const results = await faultsEverywhere();
  for (const id of Object.keys(baseline)) if (!(id in results)) gone.push(`${id}: no such landmark or model`);
  for (const [id, issues] of Object.entries(results)) {
    const known = baseline[id] ?? {};
    const keys = new Set();
    for (const { key, kind, message } of issues) {
      keys.add(key);
      if (!(key in known)) unexpected.push(`${id}: ${kind} ${message}`);
    }
    for (const key of Object.keys(known)) if (!keys.has(key)) gone.push(`${id}: ${key}`);
  }
  // Look at new ones with `npm run check -- <id>` or in the object viewer (npm run dev, then
  // /viewer.html). Once fixed, or if they really are fine, `npm run geometry` records the new list.
  assert.deepEqual(unexpected, [], 'new faults');
  assert.deepEqual(gone, [], 'faults in the baseline that are no longer there: record the list again');
});

test('every place in the object viewer has a landmark the checks can build, and a builder that puts nothing up is refused', async () => {
  const { checkLandmark } = await import('../src/dev/checks.js');
  const { LANDMARKS } = await import('../src/dev/landmarks.js');
  const { PLACES } = await import('../src/dev/places.js');
  assert.ok(PLACES.length > 200, `${PLACES.length} places`);
  assert.deepEqual(
    PLACES.filter(place => typeof LANDMARKS[place.landmark] !== 'function').map(
      place => `${place.id}: ${place.landmark}`,
    ),
    [],
    'places whose landmark has no builder in src/dev/landmarks.js, so that `npm run check` cannot build them',
  );
  // A landmark the game builds a slice at a time is to be built at once there: handed back unrun, it is empty.
  try {
    LANDMARKS['a-test-in-slices'] = function* () {};
    LANDMARKS['a-test-of-nothing'] = () => {};
    assert.throws(() => checkLandmark('a-test-in-slices'), /slices that are never run/);
    assert.throws(() => checkLandmark('a-test-of-nothing'), /puts nothing up/);
  } finally {
    delete LANDMARKS['a-test-in-slices'];
    delete LANDMARKS['a-test-of-nothing'];
  }
});

test('every model has an id of its own', async () => {
  const { MODELS } = await import('../src/dev/models.js');
  const ids = MODELS.map(model => model.id);
  assert.deepEqual(
    ids.filter((id, i) => ids.indexOf(id) !== i),
    [],
  );
});

test('every model made in Blender is among those checked, as its file has it and far off, its points left out', async () => {
  const { MODELS } = await import('../src/dev/models.js');
  const { partsOf } = await import('../src/dev/inspect.js');
  const { model } = await import('../src/world/models.js');
  const manifest = JSON.parse(readFileSync(new URL('../models/manifest.json', import.meta.url), 'utf8'));
  const entries = new Map(MODELS.map(entry => [entry.id, entry]));
  for (const [name, row] of Object.entries(manifest.models)) {
    assert.ok(entries.has(`file.${name}`), name);
    assert.equal(entries.has(`file.${name}.far`), row.far > 0, `${name}, far off`);
    // The marks on its points are no part of what is checked.
    const shown = entries.get(`file.${name}`).create();
    for (const point of model(name).points) assert.ok(shown.getObjectByName(point.name).children.length, point.name);
    assert.equal(
      partsOf(shown).reduce((sum, part) => sum + part.triangles, 0),
      row.triangles,
    );
  }
});

test('faces of one colour that differ only a little in the shade baked into a model do not count as flickering', async () => {
  const THREE = await import('three');
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder, smoothColorMaterial } = await import('../src/world/build.js');
  // Two blocks of one colour running flush along their tops, the second as a model's part with this shade baked in.
  const kinds = (shade, color = '#ffffff') => {
    const block = new PartsBuilder().box(1, 1, 1, color).geometry();
    block.userData.shade = new Float32Array(block.attributes.position.count).fill(shade);
    const colours = block.attributes.color.array;
    colours.forEach((value, i) => (colours[i] = value * shade));
    const mesh = new PartsBuilder()
      .box(1, 1, 1, '#ffffff', { y: 0.5 })
      .add(block, null, { x: 0.5, y: 0.5, z: 0.3 })
      .mesh();
    assert.equal(mesh.material, smoothColorMaterial);
    return inspect(new THREE.Group().add(mesh), { ground: () => 0 }).map(i => i.kind);
  };
  assert.deepEqual(kinds(1), []);
  assert.deepEqual(kinds(0.97), []);
  assert.deepEqual(kinds(0.93), ['flicker']);
  assert.deepEqual(kinds(0.8), ['flicker']);
  // A different colour flickers whatever its shade.
  assert.deepEqual(kinds(1, '#ff0000'), ['flicker']);
  assert.deepEqual(kinds(0.95, '#eeeeee'), ['flicker']);
});

test('the checks find a floating part, an open plane, two faces that flicker and a floor the car sinks into', async () => {
  const THREE = await import('three');
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder } = await import('../src/world/build.js');
  const kinds = build =>
    inspect(build(new PartsBuilder()).mesh(), { ground: () => 0, drivable: () => 0 }).map(i => i.kind);
  assert.deepEqual(
    kinds(p => p.box(1, 1, 1, '#fff', { y: 0.5 })),
    [],
  );
  assert.deepEqual(
    kinds(p => p.box(1, 1, 1, '#fff', { y: 2 })),
    ['floating'],
  );
  assert.deepEqual(
    kinds(p => p.add(new THREE.PlaneGeometry(1, 1), '#fff', { y: 0.5 })),
    ['one-sided'],
  );
  assert.deepEqual(
    kinds(p => p.box(1, 1, 1, '#fff', { y: 0.5 }).box(0.5, 1, 0.5, '#f00', { y: 0.5, x: 0.25, z: 0.1 })),
    ['flicker'],
  );
  assert.deepEqual(
    kinds(p => p.box(3, 0.4, 3, '#fff', { y: 0.2 })),
    ['sinks'],
  );
});

test('faces flicker only where they lie within 2 mm of each other, however the planes fall', async () => {
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder } = await import('../src/world/build.js');
  // A red plate on the front of a white box, its face `out` in front of the box's.
  const kinds = (front, out) =>
    inspect(
      new PartsBuilder()
        .box(1, 1, 1, '#fff', { y: 0.5, z: front - 0.5 })
        .box(0.5, 0.5, 0.1, '#f00', { y: 0.5, z: front + out - 0.05 })
        .mesh(),
      { ground: () => 0 },
    ).map(i => i.kind);
  assert.deepEqual(kinds(0.3, 0), ['flicker']);
  // Half a millimetre apart, either side of the middle of a centimetre, and 4 mm apart.
  assert.deepEqual(kinds(0.0048, 0.0005), ['flicker']);
  assert.deepEqual(kinds(0.3, 0.004), []);
});

test('a gap under a corner counts only where nothing else holds that corner up', async () => {
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder } = await import('../src/world/build.js');
  // Ground sloping down to the left, and a level plank resting on it at its right end.
  const ground = x => x * 0.2;
  const kinds = build => inspect(build(new PartsBuilder()).mesh(), { ground }).map(i => i.kind);
  const plank = p => p.box(2, 0.1, 0.5, '#fff', { y: 0.25 });
  assert.deepEqual(kinds(plank), ['gap-under']);
  // A block under its left end, standing on the ground.
  assert.deepEqual(
    kinds(p => plank(p).box(0.4, 0.4, 0.5, '#888', { x: -0.9 })),
    [],
  );
});

test('a surface built in two meshes that meet along their open edges is closed', async () => {
  const THREE = await import('three');
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder } = await import('../src/world/build.js');
  // A box's faces, three in each half.
  const corners = new THREE.BoxGeometry(1, 1, 1).toNonIndexed().attributes.position.array;
  const half = (from, to, color) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.slice(from, to), 3));
    return new PartsBuilder().add(geometry, color, { y: 0.5 }).mesh();
  };
  const root = new THREE.Group();
  root.add(half(0, 54, '#fff'));
  assert.deepEqual(
    inspect(root, { ground: () => 0 }).map(i => i.kind),
    ['one-sided'],
  );
  root.add(half(54, 108, '#888'));
  assert.deepEqual(inspect(root, { ground: () => 0 }), []);
});

test('a part only counts as held up where its surface meets another, not where their boxes overlap', async () => {
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder } = await import('../src/world/build.js');
  const kinds = build => inspect(build(new PartsBuilder()).mesh(), { ground: () => 0 }).map(i => i.kind);
  // Two diagonal beams side by side, their boxes overlapping either way, the second either just
  // beside the first or well clear of it.
  const beams = (p, apart) =>
    p
      .beam({ x: 0, y: 0, z: 0 }, { x: 0, y: 3, z: 3 }, 0.2, '#fff')
      .beam({ x: apart, y: 1, z: 1 }, { x: apart, y: 2.5, z: 2.5 }, 0.2, '#fff');
  assert.deepEqual(
    kinds(p => beams(p, 0.6)),
    ['floating'],
  );
  assert.deepEqual(
    kinds(p => beams(p, 0.25)),
    [],
  );
  // Faces lying in the same plane don't make parts touch from afar.
  assert.deepEqual(
    kinds(p => p.box(1, 1, 1, '#fff', { y: 0.5 }).box(1, 1, 1, '#fff', { x: 1.5, y: 1.2 })),
    ['floating'],
  );
});

test('a roof standing clear of the walls under it is found, a roof resting on them is not', async () => {
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder, hipRoof } = await import('../src/world/build.js');
  const house = lift =>
    new PartsBuilder()
      .box(6, 3, 6, '#fff', { y: 1.5 })
      // A pyramid roof whose eaves reach out 0.6 m past the walls; its slope crosses the wall line 0.4 m up.
      .add(hipRoof(7.2, 7.2, 3 + lift - 0.4, 0, 0, 5 + lift), '#a33', {})
      .mesh();
  const gaps = lift => inspect(house(lift), { ground: () => 0 }).filter(i => i.kind === 'roof-gap');
  assert.deepEqual(gaps(0), []);
  const found = gaps(0.5);
  assert.ok(found.length > 0);
  assert.ok(Math.abs(found[0].gap - 0.5) < 0.02, `gap ${found[0].gap}`);
});

test('hidden parts are left out, and a surface made to be seen from both sides is not see-through', async () => {
  const THREE = await import('three');
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder, bothSides } = await import('../src/world/build.js');
  const root = new THREE.Group();
  root.add(new PartsBuilder().box(1, 1, 1, '#fff', { y: 0.5 }).mesh());
  const hidden = new THREE.Group();
  hidden.visible = false;
  hidden.add(new PartsBuilder().box(1, 1, 1, '#fff', { y: 3 }).mesh());
  root.add(hidden);
  assert.deepEqual(inspect(root, { ground: () => 0 }), []);
  const sheet = new PartsBuilder().add(bothSides(new THREE.PlaneGeometry(1, 1)), '#fff', { y: 0.5 }).mesh();
  assert.deepEqual(
    inspect(sheet, { ground: () => 0 }).map(i => i.kind),
    [],
  );
});

test('a thin film laid close over a surface facing the same way is not see-through, and one standing clear of it is', async () => {
  const THREE = await import('three');
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder } = await import('../src/world/build.js');
  // A sticker `out` in front of the front of a box, moved `aside` across it.
  const kinds = (out, aside = 0) =>
    inspect(
      new PartsBuilder()
        .box(2, 2, 1, '#fff', { y: 1 })
        .add(new THREE.PlaneGeometry(0.6, 0.6, 3, 3), '#f00', { x: aside, y: 1, z: 0.5 + out })
        .mesh(),
      { ground: () => 0 },
    )
      .map(i => i.kind)
      .filter(kind => kind === 'one-sided');
  assert.deepEqual(kinds(0.005), []);
  assert.deepEqual(kinds(0.08), ['one-sided']);
  assert.deepEqual(kinds(0.005, 1), ['one-sided'], 'half of it past the edge of the box');
});

test('a wall that stands out past the obstacles round it is found', async () => {
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder } = await import('../src/world/build.js');
  const { createObstacleIndex } = await import('../src/core/collision.js');
  const house = new PartsBuilder().box(8, 3, 5, '#fff', { y: 1.5 }).mesh();
  const found = obstacles =>
    inspect(house, { ground: () => 0, obstacles: createObstacleIndex(obstacles) }).filter(i => i.kind === 'drive-in');
  // A circle round its middle leaves the corners out; a box round its walls doesn't.
  assert.equal(found([{ x: 0, z: 0, radius: 4 }]).length, 1);
  assert.deepEqual(found([{ x: 0, z: 0, halfX: 4.1, halfZ: 2.6, rotation: 0, radius: 0 }]), []);
});

test('a quay whose car is held by its edge, a stone in deep water and a wall with the ground level behind it are no faults', async () => {
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder } = await import('../src/world/build.js');
  const { createObstacleIndex } = await import('../src/core/collision.js');
  const kinds = (build, { obstacles = [], ...how }) =>
    inspect(build(new PartsBuilder()).mesh(), { obstacles: createObstacleIndex(obstacles), ...how }).map(i => i.kind);
  // Ice on water 10 m deep: a car would sink to the bed, but is never let out there.
  const floe = parts => parts.box(6, 1, 6, '#fff', { y: 0 });
  const water = { ground: () => 0, drivable: () => -10 };
  assert.deepEqual(kinds(floe, water), ['sinks']);
  assert.deepEqual(kinds(floe, { ...water, allowed: () => false }), []);
  // The kerb of a quay 4 m up, on the line that holds a car on the quay and not a boat under it.
  const kerb = parts => parts.box(6, 4, 6, '#fff', { y: 2 }).box(4, 0.3, 0.4, '#888', { y: 4.15 });
  const quay = { ground: () => 4, drivable: () => 4 };
  const edge = { ax: -3, az: 0, bx: 3, bz: 0, radius: 0.3, base: 2 };
  assert.deepEqual(kinds(kerb, quay), ['sinks']);
  assert.deepEqual(kinds(kerb, { ...quay, obstacles: [edge] }), []);
  // A wall: met from the low ground, from nowhere, and not where the ground is level with its top.
  const wall = parts => parts.box(8, 3, 3, '#fff', { y: 1.5 });
  assert.deepEqual(kinds(wall, { ground: () => 0 }), ['drive-in']);
  assert.deepEqual(kinds(wall, { ground: () => 0, allowed: () => false }), []);
  const rail = { ax: -5, az: 1.5, bx: 5, bz: 1.5, radius: 0.3 };
  assert.deepEqual(kinds(wall, { ground: (x, z) => (z < 1.4 ? 3 : 0), obstacles: [rail] }), []);
});

test('the back of a surface is a fault only where somebody can see it', async () => {
  const THREE = await import('three');
  const { inspect } = await import('../src/dev/inspect.js');
  const { PartsBuilder } = await import('../src/world/build.js');
  // A crate of sheets that run past each other at the corners and share no edge; without `lid`, one can look in.
  const crate = lid => {
    const parts = new PartsBuilder();
    const sheet = (wide, high, place) => parts.add(new THREE.PlaneGeometry(wide, high), '#a53', place);
    for (const k of [0, 1, 2, 3]) {
      const turn = (k * Math.PI) / 2;
      sheet(2.1, 2.1, { x: Math.sin(turn), y: 1, z: Math.cos(turn), ry: turn });
    }
    if (lid) sheet(2.06, 2.06, { y: 1.98, rx: -Math.PI / 2 });
    return inspect(parts.mesh(), { ground: () => 0 }).filter(i => i.kind === 'one-sided').length;
  };
  assert.equal(crate(true), 0);
  assert.equal(crate(false), 4);
});
