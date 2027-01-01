// The people (see src/world/people.js): what each is from far off, and that whoever they stand with draws them so.
import test from 'node:test';
import assert from 'node:assert/strict';
import './dom.js';
import * as THREE from 'three';
import { PartsBuilder } from '../src/world/build.js';
import { FAR_LEAST } from '../src/world/farshapes.js';
import { createCrowd } from '../src/world/landmarks/crowd.js';
import { createTroupe } from '../src/world/landmarks/rainforest-troupe.js';
import { person, place } from '../src/world/landmarks/footfolk.js';
import { geometriesApart } from '../src/world/landmarks/homes.js';
import {
  APART,
  BUILDS,
  FAR,
  POSES,
  ROLES,
  farFigure,
  figure,
  kneesUp,
  legsOut,
  lookFrom,
  sitting,
  walking,
} from '../src/world/people.js';

const COLOURS = { jacket: '#b5402f', trousers: '#3b4250' };
const triangles = geometry => geometry.attributes.position.count / 3;
const SEATED = [sitting(0.45), kneesUp, legsOut(0.3)];

/** Every build and every trade, the poses shared out among them, and a few more in what is the hardest to stand for. */
const people = [
  ...Object.keys(ROLES).map((role, k) => [
    role,
    { ...COLOURS, role, hat: '#e8c23a', waistcoat: role === 'shepherd' || role === 'angler' ? '#6b5a3c' : undefined },
    Object.values(POSES)[(k + 1) % Object.keys(POSES).length],
  ]),
  ...Object.entries(POSES).map(([name, pose], k) => [
    name,
    { ...COLOURS, build: BUILDS[k % 3], headgear: k % 2 ? 'none' : 'straw', hat: '#dfbb57', shirt: k % 4 > 1 },
    pose,
  ]),
  ...SEATED.map((pose, k) => [
    `seated ${k}`,
    { ...COLOURS, build: BUILDS[k], headgear: 'none', shorts: k === 2 },
    pose,
  ]),
  ['in a skirt', { ...COLOURS, build: 'woman', headgear: 'none', skirt: true }, POSES.talk],
  ['in a skirt, sitting', { ...COLOURS, build: 'woman', headgear: 'none', skirt: true }, sitting(0.45)],
  ['climbing with a sack', { ...COLOURS, role: 'climber', rucksack: '#7d5a3c' }, POSES.climb],
  ['striding', COLOURS, walking(0.9)],
];

test('from far off everyone is a quarter of the triangles, in the same pose and the same colours', () => {
  for (const [name, call, pose] of people) {
    const look = lookFrom(call);
    const how = { grounded: !SEATED.includes(pose) };
    const [near, far] = [figure, farFigure].map(make => make(look, pose, how).geometry());
    assert.ok(triangles(far) <= 300, `${name}: ${triangles(far)} triangles from far off`);
    assert.ok(triangles(far) < triangles(near) * 0.36, `${name}: ${triangles(far)} of ${triangles(near)} triangles`);
    const { apart, outline, where } = geometriesApart(near, far);
    assert.ok(apart <= APART, `${name}: ${apart.toFixed(3)} m apart, ${where}`);
    assert.ok(outline <= 0.1, `${name}: its outline is ${outline.toFixed(3)} m apart`);
  }
  assert.ok(FAR > FAR_LEAST && FAR < 110, `people change over ${FAR.toFixed(0)} m off`);
});

test('a place draws the people set down in it from far off as their far shapes, and all else of it as it is', () => {
  const parts = new PartsBuilder().box(4, 1, 4, '#888888', { y: -0.5 });
  const call = { ...COLOURS, pose: POSES.wave };
  const pail = person(call).box(0.3, 0.3, 0.3, '#8e9ea0', { x: 0.4, y: 0.5 });
  place(parts, pail, { x: 1, z: 2, ry: 0.5 });
  place(parts, person(call), { x: -40, z: 0, s: 0.5 });
  const mesh = parts.mesh();
  const camera = new THREE.PerspectiveCamera(50, 1.5, 0.1, 2000);
  const drawn = (x, z) => {
    camera.position.set(x, 1, z);
    camera.updateMatrixWorld();
    mesh.onBeforeRender(null, null, camera);
    return [mesh.userData.drawnFar(), mesh.geometry.drawRange.count / 3];
  };
  const [near, far] = [figure, farFigure].map(make => triangles(make(lookFrom(call), POSES.wave).geometry()));
  // The ground is a dozen triangles, and the pail 44, with its edges cut off.
  assert.deepEqual(drawn(0, 10), [0, 56 + 2 * near]);
  // The one half the size changes over at half the distance.
  assert.deepEqual(drawn(20, 0), [1, 56 + near + far]);
  assert.deepEqual(drawn(0, 200), [2, 56 + 2 * far]);
});

test('only the limbs of a crowd that are on show are drawn', () => {
  const crowd = createCrowd([lookFrom(COLOURS), lookFrom(COLOURS)]);
  const [person] = crowd.people;
  const [near, far] = [person, person.far].map(limbs =>
    Object.keys(person.joints).reduce((sum, name) => {
      const { index, attributes } = limbs[name];
      return sum + (index ?? attributes.position).count;
    }, 0),
  );
  const standing = new THREE.Matrix4();
  const { geometry } = crowd.mesh;
  const drawn = (...away) => {
    away.forEach((x, k) => crowd.put(k, standing, null, { x, z: 0 }));
    crowd.flush();
    const { start, count } = geometry.drawRange;
    const corners = geometry.index.array.subarray(start, start + count);
    assert.equal(new Set(corners).size, count, 'a corner is drawn twice');
    assert.equal(crowd.mesh.userData.asItStands().drawRange.count, count);
    return count;
  };
  assert.equal(drawn(0, 0), near * 2);
  assert.equal(drawn(0, FAR + 20), near + far);
  assert.equal(drawn(FAR + 20, FAR + 20), far * 2);
  assert.equal(drawn(FAR + 20, 0), near + far);
  assert.ok(far < near / 3);
});

test('a crowd that moves sends where its joints are and nothing else, and only when it is drawn', () => {
  const crowd = createCrowd([lookFrom(COLOURS), lookFrom(COLOURS)]);
  const { mesh } = crowd;
  const { joints } = mesh.userData;
  const buffers = [...Object.values(mesh.geometry.attributes)];
  let asked = 0;
  const frame = (x, lift) => {
    const before = joints.version;
    for (const k of [0, 1]) crowd.put(k, new THREE.Matrix4(), () => (asked++, { armR: { rz: lift } }), { x, z: 0 });
    crowd.flush();
    return () => {
      mesh.onBeforeRender();
      return joints.version > before;
    };
  };
  assert.ok(frame(0, 0)());
  const [versions, index] = [buffers.map(one => one.version), mesh.geometry.index.version];
  asked = 0;
  const draw = frame(0, 1);
  assert.equal(asked, 0, 'turned before it is drawn');
  assert.ok(draw());
  assert.equal(asked, 2);
  assert.ok(!frame(0, 1)(), 'sent though nothing moved');
  assert.deepEqual(
    buffers.map(one => one.version),
    versions,
  );
  assert.equal(mesh.geometry.index.version, index);
  assert.ok(joints.image.data.byteLength <= 500 * 2, `${joints.image.data.byteLength} bytes`);
  // Too far off for anyone to be seen to move, once they are in their far shapes.
  assert.ok(frame(1000, 2)());
  assert.ok(!frame(1000, 3)());
  assert.ok(frame(5, 4)());
});

test('whoever is far off in a crowd is drawn with the limbs of their far shape, turned as their own are', () => {
  const crowd = createCrowd([lookFrom(COLOURS)]);
  const standing = new THREE.Matrix4();
  const boxFrom = z => {
    crowd.put(0, standing, () => ({ armR: { rz: 2.6 } }), { x: 0, z });
    crowd.flush();
    crowd.settle();
    return crowd.mesh.geometry.boundingBox.clone();
  };
  const near = boxFrom(5);
  assert.equal(crowd.people[0].shown, 'near');
  const far = boxFrom(FAR + 20);
  assert.equal(crowd.people[0].shown, 'far');
  for (const end of ['min', 'max'])
    assert.ok(near[end].distanceTo(far[end]) < 0.15, `${end}: ${near[end].toArray()} and ${far[end].toArray()}`);
  assert.ok(far.max.y > 1.85, `the raised hand is ${far.max.y.toFixed(2)} m up from far off`);
});

test('what is too far off to be seen to move is not sent again until it has moved by a dot of the picture', () => {
  const group = new THREE.Group();
  const troupe = createTroupe(group, { x: 0, y: 0, z: 0 });
  const body = troupe.add(null, [0, 0, 0], new PartsBuilder().box(1, 1, 1, '#808080').geometry());
  const head = troupe.add(body, [0, 1, 0], new PartsBuilder().box(0.2, 0.2, 0.2, '#808080').geometry());
  const mesh = troupe.done(2);
  const { joints } = mesh.userData;
  const camera = new THREE.PerspectiveCamera(50, 1.5, 0.1, 4000);
  const sent = (away, move) => {
    camera.position.z = away;
    camera.updateMatrixWorld();
    move();
    troupe.pose();
    const before = joints.version;
    mesh.onBeforeRender(null, null, camera);
    return joints.version > before;
  };
  assert.ok(
    sent(1000, () => {}),
    'never sent',
  );
  // At a kilometre a dot is most of a metre wide.
  assert.ok(!sent(1000, () => (head.turn.y = 0.8)));
  assert.ok(
    sent(20, () => {}),
    'left as it was from near',
  );
  assert.ok(!sent(20, () => {}));
  // What moves slowly is let go by no more than a dot.
  let steps = 0;
  for (let k = 1; k <= 40; k++) if (sent(1000, () => (body.at.x = k * 0.1))) steps++;
  assert.ok(steps >= 3 && steps <= 6, `${steps} steps for four metres`);
});
