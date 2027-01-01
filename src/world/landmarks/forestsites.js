// The forest's sites: the hunting lodge in its yard, a tall house of logs over an arcade, with antlers over its door,
// firewood along the end that faces the track, the forester's pickup in the yard and his dog before the door; the timber
// lookout tower on its knoll, which stands over the trees; the hunters' high seat at the edge of the deer's meadow, with a
// hay rack and salt licks out in it; the ruin of the old glassworks among the trees; the charcoal burner's mound smoking
// gently in its clearing; the boardwalk out over the bog to a small lookout of logs; the hikers' waymarks along the hard
// trail, and a big spruce fallen beside it that the trail goes round. The buildings and what stands about them are modelled
// (see models/): this sets them down.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { smoothstep } from '../../core/math.js';
import { FOREST, TRACKS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { FOREST_RAILS } from '../forest.js';
import { PartsBuilder, createSmoke } from '../build.js';
import { animalKit, createFlock } from '../animals.js';
import { createVehicle } from '../../vehicles/traffic.js';
import { traveller } from '../../vehicles/modelledtraveller.js';
import { buildLog, layLog, logCircles } from '../fallentree.js';
import { rockOf } from '../critterparts.js';
import { rockBase } from '../critterplaces.js';
import { rockMaterial } from '../rocks.js';
import { POSES } from '../people.js';
import { framer } from './frame.js';
import { person, place } from './footfolk.js';
import { layTrunk } from './forestkit.js';
import { building } from './homes.js';
import { lying, setDown, standing, stretched } from './setdown.js';

const trackPath = id => TRACKS.find(track => track.id === id).path;

/** The point `r` metres from the lodge's yard's middle at `degrees` round from due east. */
const inYard = (degrees, r) => {
  const angle = (degrees * Math.PI) / 180;
  return { x: FOREST.lodge.x + Math.cos(angle) * r, z: FOREST.lodge.z + Math.sin(angle) * r };
};

/** A solid box in the frame `frame`, its middle at (x, z) there and its front the frame's. */
const block = (frame, x, z, halfX, halfZ) => ({
  ...frame.local(x, z),
  halfX,
  halfZ,
  rotation: frame.rotation,
  radius: 0,
});

/** The forester's pickup: dark green, with a load of firewood in its bed. */
function foresterPickup() {
  return traveller('pickup', { paint: '#3f5a44' });
}

/**
 * The lodge (see forestlodge.py), in metres to the right of the middle of its roof and out of its front: how far out from
 * the middle of the yard it stands, half its width and depth with its arcade and gallery, the stairs up its right end, the
 * top of its stack, the firewood along its left end, the bench under its arcade and the dog before its door.
 */
const LODGE = {
  out: 15.5,
  solid: { x: 0, z: -0.1, halfX: 5.75, halfZ: 3.7 },
  stairs: { x: 6.2, z: 0.7, halfX: 0.6, halfZ: 2.9 },
  chimney: [-2.5, 11, -1.25],
  wood: { x: -6.1, z: -1.4, apart: 1.86, halfX: 0.45, halfZ: 1.85 },
  bench: [-2.1, 0.1, 1.35],
  dog: { x: 0.9, z: 4.5 },
};

/** The forester's lodge, its yard, the pickup and the dog. Returns what moves. */
function lodge(group, obstacles) {
  const parts = new PartsBuilder();
  const centre = { x: FOREST.lodge.x, z: FOREST.lodge.z };
  const spot = inYard(320, LODGE.out);
  const floor = terrainHeight(centre.x, centre.z);
  const frame = framer({ ...spot, rotation: Math.atan2(centre.x - spot.x, centre.z - spot.z) }, floor);
  const { at } = frame;
  building('forestlodge').add(parts, at(0, 0, 0));
  // Two stacks of firewood along the end that the track comes past, and a bench under the arcade.
  const { solid, stairs, wood, bench } = LODGE;
  for (const side of [-0.5, 0.5]) {
    const stack = frame.local(wood.x, wood.z + side * wood.apart);
    const faces = frame.rotation - Math.PI / 2;
    setDown(parts, building('logpile'), lying(stack.x, stack.z, faces, { halfX: 0.8, halfZ: 0.3 }));
  }
  building('parkbench').add(parts, at(...bench));
  group.add(parts.mesh());
  const [cx, cy, cz] = LODGE.chimney;
  const pot = frame.local(cx, cz);
  const smoke = createSmoke(group, new THREE.Vector3(pot.x, floor + cy, pot.z), { rise: 7, size: 0.45, rate: 0.08 });
  for (const { x, z, halfX, halfZ } of [solid, stairs, wood]) obstacles.push(block(frame, x, z, halfX, halfZ));

  // The dog stands before the door, looking about now and then.
  const dogAt = frame.local(LODGE.dog.x, LODGE.dog.z);
  const dog = createFlock(group, animalKit('dog'), 1, { seed: 7173 });
  const pose = {
    ...dogAt,
    heading: Math.atan2(-Math.cos(frame.rotation), Math.sin(frame.rotation)) + 0.5,
    scale: 0.7,
    coat: new THREE.Color('#6b4a2e'),
    look: 0,
    steady: true,
  };
  const standDog = (dt, player) => {
    dog.begin(player);
    dog.place(0, pose, dt);
    dog.end();
  };
  standDog(0.001, dogAt);
  obstacles.push({ ...dogAt, radius: 0.5 });

  // The pickup, parked round the yard's edge between the trail and the easy track.
  const pickup = createVehicle(foresterPickup());
  const parked = inYard(150, 10.6);
  const heading = (150 * Math.PI) / 180;
  // Along the edge of the yard: its nose round the circle, and tipped to stand on all four wheels.
  const yaw = Math.atan2(-Math.sin(heading), Math.cos(heading)) + Math.PI;
  const under = (x, z) =>
    terrainHeight(parked.x + x * Math.cos(yaw) + z * Math.sin(yaw), parked.z - x * Math.sin(yaw) + z * Math.cos(yaw));
  const [frontLeft, frontRight, backLeft, backRight] = [
    [-1, -1.55],
    [1, -1.55],
    [-1, 1.6],
    [1, 1.6],
  ].map(([x, z]) => under(x, z));
  pickup.root.position.set(parked.x, (frontLeft + frontRight + backLeft + backRight) / 4 - 0.02, parked.z);
  pickup.root.rotation.set(
    Math.atan2((frontLeft + frontRight - backLeft - backRight) / 2, 3.15),
    yaw,
    Math.atan2((frontRight + backRight - frontLeft - backLeft) / 2, 2),
    'YXZ',
  );
  group.add(pickup.root);
  for (const along of pickup.along)
    obstacles.push({ x: parked.x - Math.sin(yaw) * along, z: parked.z - Math.cos(yaw) * along, radius: 1.2 });

  return {
    /** What the player is near to moves; `time` is the game's clock. */
    update(time, dt, player) {
      smoke.update(time);
      // A slow look one way, a rest, and a look the other.
      pose.look = 0.5 * Math.sin(time * 0.21) * smoothstep(Math.abs(Math.sin(time * 0.07)), 0.3, 0.8);
      standDog(dt, player);
    },
  };
}

/** How far the tower's middle stands off its track, and how far round it the stones under its legs reach. */
const TOWER = { off: 9.6, feet: 3.7 };

/** The timber lookout tower on its knoll, over the trees, the foot of its stairs towards the track that passes it. */
export const buildForestTower = (group, obstacles) => runToEnd(forestTowerSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* forestTowerSlices(group, obstacles) {
  const parts = new PartsBuilder();
  const path = trackPath('forest-tower');
  const { s, side } = path.nearest(FOREST.tower.x, FOREST.tower.z);
  const spot = path.offset(s, (side >= 0 ? 1 : -1) * TOWER.off);
  const way = path.at(s);
  const frame = framer({ x: spot.x, z: spot.z, rotation: Math.atan2(way.x - spot.x, way.z - spot.z) });
  building('foresttower').add(parts, frame.at(0, 0, 0));
  yield 'forest';
  group.add(parts.mesh());
  obstacles.push({ x: spot.x, z: spot.z, radius: TOWER.feet });
}

/** The hunters' high seat at the meadow's edge, the hay rack and the salt licks out in it. */
function meadow(parts, obstacles) {
  const { seat, meadow: field } = FOREST;
  const toward = Math.atan2(field.x - seat.x, field.z - seat.z);
  // Who sits in it looks out over the back of the box at the meadow; the ladder comes up from behind.
  const { at, local } = framer({ ...seat, rotation: toward + Math.PI });
  building('highseat').add(parts, at(0, 0, 0));
  obstacles.push({ x: seat.x, z: seat.z, radius: 1.5 }, { ...local(-0.1, 1.7), radius: 0.6 });

  const rackAt = { x: field.x + 16, z: field.z + 20 };
  const turned = toward + 0.4;
  setDown(parts, building('hayrack'), lying(rackAt.x, rackAt.z, turned, { halfX: 1.2, halfZ: 0.8 }));
  obstacles.push({ ...rackAt, halfX: 1.6, halfZ: 1, rotation: turned, radius: 0 });
  for (const [dx, dz] of [
    [-10, -6],
    [12, -14],
  ]) {
    const [x, z] = [field.x + dx, field.z + dz];
    building('saltlick').add(parts, { x, y: terrainHeight(x, z), z, ry: dx });
    obstacles.push({ x, z, radius: 0.3 });
  }
}

/**
 * The ruin of the old glassworks (see glassruin.py), laid out on its slope with the trail before its front: each piece,
 * where it stands, how far round it is turned, and what of it is solid, from one end of each wall to the other.
 */
const RUIN = [
  {
    name: 'corner',
    at: [5.6, -3.2],
    turned: -Math.PI / 2,
    walls: [
      [0, 0, 4.1, 0],
      [0, 0, 0, 2.8],
    ],
  },
  { name: 'run', at: [-1.6, -3.3], turned: 0.05, walls: [[-1.5, 0, 1.6, 0]] },
  { name: 'run', at: [2.2, 3.5], turned: 3.05, walls: [[-1.5, 0, 1.6, 0]] },
  {
    name: 'end',
    at: [-5.4, 3.3],
    turned: Math.PI,
    walls: [
      [0, 0, -2.3, 0],
      [0, 0, 0, 2],
    ],
  },
  { name: 'furnace', at: [-0.4, 0.2], turned: 0.15, walls: [[0, 0, 0.1, 0]], thick: 1.9 },
];

function glassworks(parts, obstacles) {
  const { glassworks: middle } = FOREST;
  const way = trackPath('forest-trail').nearest(middle.x, middle.z).sample;
  const frame = framer({ ...middle, rotation: Math.atan2(way.x - middle.x, way.z - middle.z) });
  const ruin = building('glassruin');
  for (const { name, at, turned, walls, thick = 0.65 } of RUIN) {
    const piece = framer({ ...frame.local(...at), rotation: frame.rotation + turned });
    ruin.add(parts, piece.at(0, 0, 0), [name]);
    for (const [ax, az, bx, bz] of walls) {
      const [a, b] = [piece.local(ax, az), piece.local(bx, bz)];
      obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: thick });
    }
  }
}

/** The charcoal burner's clearing, its front towards the easy track: where his things stand about the mound in the middle. */
const BURNER = {
  mound: 4.1,
  gangway: [-5.5, -4],
  hut: { x: 5.1, z: -4.1, radius: 2.2, turned: 0.25 },
  heap: { x: -3.4, z: 4.5, radius: 1.3 },
  wood: { x: 5.3, z: 1.6, halfX: 0.95, halfZ: 0.4, turned: -1.15 },
  man: { x: 1.9, z: 4.9 },
};

/** The charcoal burner's mound smoking gently, his hut, a stack of billets, the charcoal of the last one and himself. */
function charcoal(parts, group, obstacles) {
  const { charcoal: c } = FOREST;
  const near = FOREST.loop.nearest(c.x, c.z).sample;
  const frame = framer({ ...c, rotation: Math.atan2(near.x - c.x, near.z - c.z) });
  const { at, local, ground, rotation } = frame;
  const base = terrainHeight(c.x, c.z);
  const mound = building('charcoalmound');
  mound.add(parts, at(0, 0, 0), ['mound']);
  const top = at(0, 3.05, 0);
  const smoke = createSmoke(group, new THREE.Vector3(top.x, top.y, top.z), {
    count: 5,
    rate: 0.05,
    rise: 6,
    size: 0.4,
  });
  const { gangway, hut, heap, wood, man } = BURNER;
  const [foot, head] = [local(gangway[0], 0), local(gangway[1], 0)];
  obstacles.push(
    { x: c.x, z: c.z, radius: BURNER.mound },
    { ax: foot.x, az: foot.z, bx: head.x, bz: head.z, radius: 0.45 },
  );
  const stand = ({ x, z, turned = 0 }) => ({ ...at(x, ground(x, z) - base, z), ry: rotation + turned });
  building('burnerhut').add(parts, stand(hut));
  const drawn = local(heap.x, heap.z);
  setDown(parts, mound, lying(drawn.x, drawn.z, rotation, { halfX: 1.3, halfZ: 1.1 }), ['heap']);
  const pile = local(wood.x, wood.z);
  setDown(parts, building('logpile'), lying(pile.x, pile.z, rotation + wood.turned, wood));
  place(
    parts,
    person({
      jacket: '#5b4f43',
      shirt: true,
      sleeves: 'short',
      apron: '#3a332c',
      trousers: '#3a3632',
      boots: '#2a2622',
      hat: '#3b332c',
      beard: true,
      pose: POSES.ease,
    }),
    stand({ ...man, turned: Math.PI + 0.5 }),
  );
  obstacles.push(
    { ...local(hut.x, hut.z), radius: hut.radius },
    { ...drawn, radius: heap.radius },
    { ...pile, halfX: wood.halfX, halfZ: wood.halfZ, rotation: rotation + wood.turned, radius: 0 },
    { ...local(man.x, man.z), radius: 0.45 },
  );
  return time => smoke.update(time);
}

/**
 * The boardwalk: how long a piece of it is, every how many there is a trestle, and how high over the ground it is where it
 * begins, out over the bog and where it ends. It ends at the foot of the stairs of the lookout (see boglookout.py), so
 * far from its middle; the stones under that one's legs reach `feet` round it.
 */
const WALK = { piece: 0.6, trestle: 3, first: 0.22, over: 0.42, last: 0.16, stairs: 5.75, feet: 3.1 };

/** The boardwalk out over the bog on stilts, to a small lookout tower of logs at the edge of the pool. */
function boardwalk(parts, obstacles) {
  const { path, halfWidth, platform } = FOREST.boardwalk;
  let deck = terrainHeight(platform.x, platform.z) + WALK.over;
  for (const p of path.samples) deck = Math.max(deck, terrainHeight(p.x, p.z) + WALK.over);
  const walk = building('bogwalk');
  const end = path.at(path.length);
  const reach = path.length + Math.hypot(platform.x - end.x, platform.z - end.z) - WALK.stairs;
  // It comes up off the bank over the first few metres, is level from there, and comes down to the foot of the stairs.
  const height = s => {
    const p = path.at(Math.max(0, Math.min(path.length, s)));
    const ground = terrainHeight(p.x, p.z);
    return Math.min(deck, ground + WALK.first + (s / path.length) * 4, ground + WALK.last + (reach - s) * 0.12);
  };
  const count = Math.ceil(reach / WALK.piece);
  for (let k = 0; k < count; k++) {
    const s = reach - (count - 1 - k + 0.5) * WALK.piece;
    const p = path.at(Math.max(0, s));
    const y = height(s);
    const climb = new THREE.Matrix4().makeRotationX(
      -Math.atan2(height(s + WALK.piece / 2) - height(s - WALK.piece / 2), WALK.piece),
    );
    const turn = Math.atan2(p.dx, p.dz);
    setDown(parts, walk, standing({ x: p.x, y, z: p.z, ry: turn }).multiply(climb), ['walk']);
    if (k % WALK.trestle === 1) walk.add(parts, { x: p.x, y: y - 0.004, z: p.z, ry: turn }, ['trestle']);
  }
  const foot = path.at(reach);
  const tower = framer({ ...platform, rotation: Math.atan2(foot.x - platform.x, foot.z - platform.z) });
  building('boglookout').add(parts, tower.at(0, 0, 0));
  for (let s = 0; s < path.length - 0.1; s += 3) {
    const [a, b] = [path.at(s), path.at(Math.min(path.length, s + 3))];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: halfWidth + 0.2 });
  }
  obstacles.push({ x: platform.x, z: platform.z, radius: WALK.feet });
}

/** The hikers' waymarks along the hard trail, a stake with its band of red every so often, one side then the other. */
function trailPosts(parts) {
  const path = trackPath('forest-trail');
  const stake = building('waymark');
  let side = 1;
  for (let s = 18, k = 0; s < path.length - 18; s += 34 + 14 * Math.abs(Math.sin(k++ * 2.4))) {
    const p = path.offset(s, side * 3.6);
    stake.add(parts, { x: p.x, y: terrainHeight(p.x, p.z), z: p.z, ry: s * 0.7 }, ['post']);
    side = -side;
  }
}

/** The boardwalk's rail (see bogwalk.py): how long a pole of it is, and how high the two are. */
const RAIL = { length: 2.4, high: [1.0, 0.54] };

/**
 * The rails along the steep banks beside the ways (see FOREST_RAILS): peeled posts with a pole lying on their heads and
 * another half way up, solid all the way along.
 */
function rails(parts, obstacles) {
  const kit = building('bogwalk');
  for (const line of FOREST_RAILS) {
    const ground = line.map(p => terrainHeight(p.x, p.z));
    line.forEach((p, k) => {
      kit.add(parts, { x: p.x, y: ground[k], z: p.z, ry: k * 1.3 }, ['post']);
      if (k === 0) return;
      const q = line[k - 1];
      const [dx, dy, dz] = [p.x - q.x, ground[k] - ground[k - 1], p.z - q.z];
      const length = Math.hypot(dx, dy, dz);
      RAIL.high.forEach((high, pole) => {
        // Every other pole a little higher, where two of them rest on one post.
        const lie = standing({
          x: (p.x + q.x) / 2,
          y: (ground[k] + ground[k - 1]) / 2 + high + 0.02 * (k % 2),
          z: (p.z + q.z) / 2,
          ry: Math.atan2(-dz, dx),
        });
        lie.multiply(new THREE.Matrix4().makeRotationZ(Math.asin(dy / length)));
        // And rolled a little on, so that no side of it lies in the other's.
        lie.multiply(new THREE.Matrix4().makeRotationX(0.45 * (k % 2)));
        lie.multiply(stretched(length / RAIL.length, 1 - 0.15 * pole, 1 - 0.15 * pole));
        setDown(parts, kit, lie, ['pole']);
      });
      obstacles.push({ ax: q.x, az: q.z, bx: p.x, bz: p.z, radius: 0.12 });
    });
  }
}

/**
 * The big spruce come down beside the hard trail, where the trail swings round it: its trunk
 * lies along the outside of a bend, as the trail would have gone straight on.
 */
export const FALLEN = (() => {
  const path = trackPath('forest-trail');
  const s = FOREST.wild.fallen;
  const [before, after] = [path.at(s - 12), path.at(s + 12)];
  const bend = Math.sign(before.dx * after.dz - before.dz * after.dx) || 1;
  const length = 15;
  for (let off = 5; off < 12; off += 0.25) {
    const middle = path.offset(s, -bend * off);
    const heading = Math.atan2(path.at(s).dx, path.at(s).dz) + bend * 0.35;
    const circles = logCircles(middle.x, middle.z, heading, length);
    if (circles.every(c => path.nearest(c.x, c.z).distance > 3 + c.radius + 0.4))
      return { ...middle, heading, length, circles };
  }
  return null;
})();

/**
 * The homes of the shyer animals: the lynx's mossy boulder, the dead spruces the woodpeckers work
 * at and the owl sits on, and the fallen trunk the capercaillie displays on.
 */
function homes(parts, group, obstacles) {
  const { lynx, snags, owl, capercaillie } = FOREST.wild;
  const rock = new THREE.Mesh(rockOf(lynx.seed, lynx.size, { moss: 0.5 }), rockMaterial);
  rock.position.set(lynx.x, rockBase(lynx), lynx.z);
  rock.castShadow = true;
  group.add(rock);
  obstacles.push({ x: lynx.x, z: lynx.z, radius: Math.min(lynx.size[0], lynx.size[2]) * 0.45 });
  // The birds take a dead spruce to be as high as its `height`, from a little way down in the ground (see forestcritters.js).
  const dead = building('deadspruce');
  for (const snag of [...snags, owl]) {
    const [name, high] = snag.height > 7 ? ['tall', 9] : ['short', 6.2];
    const stand = standing({ x: snag.x, y: terrainHeight(snag.x, snag.z) - 0.3, z: snag.z, ry: snag.x });
    setDown(parts, dead, stand.multiply(stretched(1, snag.height / high, 1)), [name]);
    obstacles.push({ x: snag.x, z: snag.z, radius: 0.4 });
  }
  // The capercaillie's trunk, lying along the slope below the track.
  const log = buildLog(9);
  const heading = layTrunk(log, capercaillie);
  group.add(log);
  obstacles.push(...logCircles(capercaillie.x, capercaillie.z, heading, 9));
}

/** Builds the forest's sites into `group`, pushing what is solid to `obstacles`. */
export const buildForestSites = (group, obstacles) => runToEnd(forestSitesSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* forestSitesSlices(group, obstacles) {
  const yard = lodge(group, obstacles);
  yield 'forest';
  // Each site is a mesh of its own, so that one far behind the trees takes nothing with it.
  const site = function* (build) {
    const parts = new PartsBuilder();
    const moving = build(parts);
    yield 'forest';
    group.add(parts.mesh());
    yield 'forest';
    return moving;
  };
  yield* site(parts => meadow(parts, obstacles));
  yield* site(parts => glassworks(parts, obstacles));
  const smoking = yield* site(parts => charcoal(parts, group, obstacles));
  yield* site(parts => boardwalk(parts, obstacles));
  yield* site(parts => rails(parts, obstacles));
  yield* site(parts => homes(parts, group, obstacles));
  yield* site(trailPosts);
  if (FALLEN) {
    const log = buildLog(FALLEN.length);
    layLog(log, FALLEN.x, FALLEN.z, FALLEN.heading, FALLEN.length);
    group.add(log);
    obstacles.push(...FALLEN.circles);
  }
  return {
    update(time, night, dt, player) {
      yard.update(time, dt, player);
      smoking(time);
    },
  };
}
