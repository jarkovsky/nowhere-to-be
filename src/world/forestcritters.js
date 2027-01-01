// The forest's shyer animals, each within sight of a track and each moving off calmly before a car
// could come near: a lynx on its mossy boulder above the gorge track, which watches the car and
// slips away; a black stork wading in the gorge's pools, which flies on down the river; two otters
// in a pool below the log bridge, which dive when the car stops near; a capercaillie displaying
// on a fallen trunk, which flies off low into the trees; a black woodpecker on each of two dead
// spruces, which works its way round to the far side; and an owl on a dead spruce near the yard
// at night. They are models made in Blender (see creatures.js).
import * as THREE from 'three';
import { FOREST, RIVERS } from './layout.js';
import { terrainHeight, waterLevel } from './terrain.js';
import { smoothstep } from '../core/math.js';
import { critterMaterial, lynxSitting, lynxWalking, rockTop } from './critterparts.js';
import { rockBase } from './critterplaces.js';
import { layTrunk } from './landmarks/forestkit.js';
import { GONE, createCreatures, spread } from './creatures.js';
import { createBlackStork } from './waders.js';
import { createKinds } from './wildkinds.js';

/** A kind further than this from the player isn't moved or drawn. */
const DRAW_DISTANCE = 240;

const RIVER = RIVERS.find(river => river.id === 'forest-river');

function makeMesh(group, geometry, count) {
  const mesh = count
    ? new THREE.InstancedMesh(geometry, critterMaterial(geometry), count)
    : new THREE.Mesh(geometry, critterMaterial(geometry));
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  group.add(mesh);
  return mesh;
}

/** Puts a mesh at (x, y, z), turned `yaw` about the vertical (a model faces +X), tipped `pitch`, `scale` times as big. */
function setObject(object, x, y, z, yaw, scale = 1, pitch = 0) {
  object.position.set(x, y, z);
  object.rotation.set(0, yaw, pitch, 'YXZ');
  object.scale.setScalar(scale);
}

const near = (player, place, range = DRAW_DISTANCE) => Math.hypot(player.x - place.x, player.z - place.z) < range;
const angleBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** The yaw that faces a model (built facing +X) from (x, z) towards (tx, tz). */
const facing = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);

// --- What they do ----------------------------------------------------------------------------

/** The lynx on its boulder above the gorge track: it watches the car, and slips off down the far side. */
function createLynx(group) {
  const place = FOREST.wild.lynx;
  const SCALE = 1.35;
  const sitting = makeMesh(group, lynxSitting());
  const walking = makeMesh(group, lynxWalking());
  const top = rockBase(place) + rockTop(place.seed, place.size, { moss: 0.5 });
  const state = { mode: 'sit', yaw: 2.5, x: place.x, z: place.z, away: 0, time: 0 };
  const position = new THREE.Vector3();
  const leave = (x, z) => Object.assign(state, { mode: 'leave', away: facing(x, z, place.x, place.z), time: 0 });
  return {
    hearHorn(x, z) {
      if (state.mode === 'sit' && Math.hypot(place.x - x, place.z - z) < 45) leave(x, z);
    },
    update(dt, player) {
      sitting.visible = walking.visible = false;
      if (!near(player, place, 260)) {
        Object.assign(state, { mode: 'sit', x: place.x, z: place.z });
        return;
      }
      state.time += dt;
      const d = Math.hypot(place.x - player.x, place.z - player.z);
      const moving = Math.abs(player.speed ?? 0) > 1;
      if (state.mode === 'sit') {
        state.yaw +=
          angleBetween(state.yaw, d < 90 ? facing(place.x, place.z, player.x, player.z) : state.yaw) *
          Math.min(1, dt * 0.8);
        if ((d < 24 && moving) || d < 12) leave(player.x, player.z);
        setObject(sitting, place.x, top - 0.05, place.z, state.yaw, SCALE);
        sitting.visible = true;
        position.set(place.x, top, place.z);
      } else if (state.mode === 'leave') {
        // Down off the boulder and away, low, as a cat goes, keeping out of the water.
        state.yaw += angleBetween(state.yaw, state.away) * Math.min(1, dt * 3);
        const step = Math.min(3, 0.8 + state.time * 2) * dt;
        const x = state.x + Math.cos(state.yaw) * step;
        const z = state.z - Math.sin(state.yaw) * step;
        if (waterLevel(x, z) < terrainHeight(x, z)) [state.x, state.z] = [x, z];
        const ground = terrainHeight(state.x, state.z);
        const lift = Math.max(0, top - 0.05 - ground - state.time * 2);
        setObject(
          walking,
          state.x,
          ground + lift + Math.abs(Math.sin(state.time * 6)) * 0.04,
          state.z,
          state.yaw,
          SCALE,
        );
        walking.visible = true;
        position.set(state.x, ground, state.z);
        if (state.time > 10) Object.assign(state, { mode: 'gone', time: 0 });
      } else {
        // Out of sight until the car has been gone a good while, then back on its boulder.
        state.time = d > 90 ? state.time + dt : 0;
        if (state.time > 40) Object.assign(state, { mode: 'sit', x: place.x, z: place.z, time: 0 });
      }
    },
    getState: () => ({ mode: state.mode, position: position.clone() }),
  };
}

/** The black stork in the gorge: it wades at the edge of one pool, and flies on to another when the car comes. */
function createStork(group) {
  // Each pool's edge: a little in from the bank, on the side away from the track.
  const perches = FOREST.wild.stork.map(s => {
    const track = FOREST.tracks.gorge;
    const middle = RIVER.path.at(s);
    const [p] = [-1, 1]
      .map(side => RIVER.path.offset(s, side * (RIVER.halfWidth(s) - 0.9)))
      .sort((a, b) => track.nearest(b.x, b.z).distance - track.nearest(a.x, a.z).distance);
    return { x: p.x, z: p.z, yaw: facing(p.x, p.z, middle.x, middle.z) };
  });
  // In no more water than comes up its legs.
  const ground = ({ x, z }) => Math.max(terrainHeight(x, z), waterLevel(x, z) - 0.25);
  return createBlackStork(group, perches, { ground });
}

/** How far up its model an otter's water line is. */
const OTTER_LINE = 0.5;

/** Two otters in a pool below the log bridge, swimming round slowly and diving; with a car stopped near, they stay under. */
function createOtters(group) {
  const s0 = FOREST.wild.otters;
  const room = Math.max(0.6, RIVER.halfWidth(s0) - 1.1);
  const centre = RIVER.path.at(s0);
  const middle = { x: centre.x, y: waterLevel(centre.x, centre.z), z: centre.z };
  const otters = createCreatures(group, 'otter', 2, { middle, reach: 14, high: OTTER_LINE });
  otters.mesh.castShadow = false;
  const state = { time: 0, shy: 0 };
  const positions = [new THREE.Vector3(), new THREE.Vector3()];
  return {
    update(dt, player) {
      otters.show(false);
      if (!near(player, centre, 200)) return;
      state.time += dt;
      const d = Math.hypot(centre.x - player.x, centre.z - player.z);
      // A car close by keeps them under, and they come up again only a while after it has gone.
      state.shy = d < 26 ? 1 : Math.max(0, state.shy - dt / 20);
      let shown = 0;
      for (let i = 0; i < 2; i++) {
        const t = state.time * 0.11 + i * 2.1;
        const along = Math.sin(t) * 9;
        const across = Math.cos(t * 1.3 + i) * room;
        const p = RIVER.path.offset(s0 + along, across);
        const q = RIVER.path.offset(s0 + Math.sin(t + 0.05) * 9, Math.cos((t + 0.05) * 1.3 + i) * room);
        const level = waterLevel(p.x, p.z);
        // Every so often one goes under for a few seconds, sliding down out of sight.
        const cycle = (state.time + i * 7) % 16;
        const under = Math.max(smoothstep(cycle, 11, 12.5) * (1 - smoothstep(cycle, 14.5, 16)), state.shy);
        positions[i].set(p.x, level, p.z);
        if (under >= 0.99) {
          otters.hide(i);
          continue;
        }
        shown++;
        // Its back awash, it bends from side to side as it goes, and dives head first, its tail last.
        const { head, hips, tail } = otters.all[i];
        const going = state.time * 4.2 + i * 2;
        head.turn.set(0, 0.25 * Math.sin(state.time * 0.7 + i * 3), -0.5 * under);
        hips.turn.set(0, 0.12 * Math.sin(going), 0.12 * Math.sin(going * 0.5) + 0.5 * under);
        tail.turn.set(0, 0.3 * Math.sin(going - 0.8), 0.25 * under);
        const yaw = facing(p.x, p.z, q.x, q.z);
        otters.put(i, { x: p.x, y: level - 0.03 - under * 0.5, z: p.z, yaw, size: 0.9, pitch: -0.35 * under });
      }
      otters.pose();
      otters.show(shown > 0);
    },
    getState: () => ({ positions: positions.map(p => p.clone()), shy: state.shy }),
  };
}

/** How far up his model a capercaillie's middle is, and how far his feet are under that. */
const CAPERCAILLIE = { middle: 0.48, feet: 0.475 };

/** The capercaillie displaying on his fallen trunk; a car coming sends him off low into the trees, and he comes back later. */
function createCapercaillie(group) {
  const place = FOREST.wild.capercaillie;
  // Where on the trunk he stands: a little way from its middle towards its butt, on its top.
  const trunk = new THREE.Object3D();
  const heading = layTrunk(trunk, place);
  const spot = { x: place.x + Math.sin(heading) * 1.2, z: place.z + Math.cos(heading) * 1.2 };
  const top = trunk.position.y + 0.54 + 0.47 - Math.tan(trunk.rotation.x) * 1.2;
  const cocks = createCreatures(group, 'capercaillie', 1, {
    middle: { x: spot.x, y: top, z: spot.z },
    reach: 48,
    high: CAPERCAILLIE.middle,
  });
  cocks.mesh.castShadow = false;
  const [cock] = cocks.all;
  /** His wings and tail as he flies with them, or his fan raised and his wings drooped. */
  const stance = aloft => {
    for (const part of ['wing.l', 'wing.r', 'tail']) cock[part].size.setScalar(aloft ? 1 : GONE);
    for (const part of ['fan', 'fold', 'feet']) cock[part].size.setScalar(aloft ? GONE : 1);
  };
  const state = { mode: 'display', time: 0, flight: null };
  const position = new THREE.Vector3();
  const along = facing(0, 0, Math.sin(heading), Math.cos(heading));
  return {
    hearHorn(x, z) {
      if (state.mode === 'display' && Math.hypot(place.x - x, place.z - z) < 50)
        Object.assign(state, { mode: 'fly', time: 0, from: { x, z } });
    },
    update(dt, player) {
      cocks.show(false);
      if (!near(player, place, 230)) {
        state.mode = 'display';
        return;
      }
      state.time += dt;
      const d = Math.hypot(place.x - player.x, place.z - player.z);
      const moving = Math.abs(player.speed ?? 0) > 1;
      if (state.mode === 'display') {
        if ((d < 22 && moving) || d < 11)
          Object.assign(state, { mode: 'fly', time: 0, from: { x: player.x, z: player.z } });
        // He turns slowly one way along the trunk and back, bobbing as he struts.
        const yaw = along + 0.8 * Math.sin(state.time * 0.18);
        const bob = Math.abs(Math.sin(state.time * 1.4)) * 0.02;
        // His head is thrown back further and further as he calls, and shaken at the end of it; the fan trembles then.
        const call = smoothstep((state.time % 7) / 7, 0.3, 0.8) * (1 - smoothstep((state.time % 7) / 7, 0.9, 1));
        stance(false);
        cock.neck.turn.set(
          0,
          0.35 * Math.sin(state.time * 0.5) * (1 - call),
          0.3 * call + 0.03 * call * Math.sin(state.time * 23),
        );
        cock.fan.turn.z = 0.05 * Math.sin(state.time * 0.9) + 0.02 * call * Math.sin(state.time * 31);
        cocks.put(0, { x: spot.x, y: top + CAPERCAILLIE.feet + bob, z: spot.z, yaw });
        cocks.show(true);
        cocks.pose();
        position.set(spot.x, top, spot.z);
      } else if (state.mode === 'fly') {
        const away = facing(state.from.x, state.from.z, spot.x, spot.z);
        const t = state.time;
        const reach = t * 6;
        const x = spot.x + Math.cos(away) * reach;
        const z = spot.z - Math.sin(away) * reach;
        const y = Math.max(terrainHeight(x, z) + 1.5, top + Math.min(2.5, t * 1.5) - Math.max(0, t - 2) * 0.4);
        // Off with a clatter of quick beats, his neck stretched out before him, and then a glide between a few more.
        const beat = t * 17;
        const work = t < 2.5 ? 1 : smoothstep(Math.sin(t * 2.4), -0.2, 0.3);
        stance(true);
        cock.neck.turn.set(0, 0, -1.05);
        spread(cock, 0.1 + 0.62 * work * Math.sin(beat), -0.08 + 0.42 * work * Math.sin(beat - 0.9));
        cocks.put(0, { x, y, z, yaw: away, pitch: 0.12 * (1 - smoothstep(t, 1, 2.5)) });
        cocks.show(true);
        cocks.pose();
        position.set(x, y, z);
        if (t > 7) Object.assign(state, { mode: 'gone', time: 0 });
      } else {
        state.time = d > 90 ? state.time : 0;
        if (state.time > 50) Object.assign(state, { mode: 'display', time: 0 });
      }
    },
    getState: () => ({ mode: state.mode, position: position.clone() }),
  };
}

/** How far a woodpecker's middle is from the bark it holds on to. */
const WOODPECKER_FEET = 0.14;
/** How far up it faces as it holds on, in radians: along the trunk and a little back from it, its tail against the bark. */
const LEAN = 1.85;

/** A black woodpecker on each of the dead spruces: it taps, hitches up the trunk, and keeps to the side away from the car. */
function createWoodpeckers(group) {
  const snags = FOREST.wild.snags.map(snag => ({ ...snag, ground: terrainHeight(snag.x, snag.z) - 0.3 }));
  const middle = { x: 0, y: 0, z: 0 };
  for (const { x, ground, height, z } of snags) {
    middle.x += x / snags.length;
    middle.y += (ground + height * 0.6) / snags.length;
    middle.z += z / snags.length;
  }
  const reach = 6 + Math.max(...snags.map(({ x, z }) => Math.hypot(x - middle.x, z - middle.z)));
  const birds = createCreatures(group, 'woodpecker', snags.length, { middle, reach, high: 0.3 });
  birds.mesh.castShadow = false;
  const state = snags.map((_, i) => ({ round: i * 2, climb: 0.5, tap: 0, time: i * 3 }));
  const positions = snags.map(() => new THREE.Vector3());
  return {
    update(dt, player) {
      birds.show(false);
      if (!snags.some(snag => near(player, snag, 160))) return;
      snags.forEach((snag, i) => {
        const bird = state[i];
        bird.time += dt;
        // Round to the far side from the car, a little at a time.
        const hide = Math.atan2(snag.z - player.z, snag.x - player.x);
        const close = Math.hypot(snag.x - player.x, snag.z - player.z) < 40;
        const target = close ? hide : bird.round + 0.1 * Math.sin(bird.time * 0.2);
        bird.round += angleBetween(bird.round, target) * Math.min(1, dt * 0.6);
        // Up the trunk in little hitches, and down again to start over.
        const way = bird.time * 0.5;
        const hitch = Math.floor(way) + smoothstep(way % 1, 0, 0.25);
        bird.climb = 0.45 + 0.3 * ((hitch * 0.024) % 1);
        const y = snag.ground + snag.height * bird.climb;
        const radius = 0.3 - 0.17 * bird.climb + WOODPECKER_FEET;
        const [cx, cz] = [Math.cos(bird.round), Math.sin(bird.round)];
        // It hangs on the trunk head up, leaning back on its tail; only its head hammers, drawn back before each blow.
        const working = smoothstep(Math.sin(bird.time * 0.5), 0.6, 0.9);
        const look = 0.5 * Math.sin(bird.time * 0.9) * (1 - working);
        birds.all[i].head.turn.set(0, look, -0.65 + working * (0.02 - 0.36 * Math.sin(bird.time * 9)));
        birds.put(i, { x: snag.x + cx * radius, y, z: snag.z + cz * radius, yaw: Math.atan2(cz, -cx), pitch: LEAN });
        positions[i].set(snag.x + cx * radius, y, snag.z + cz * radius);
      });
      birds.pose();
      birds.show(true);
    },
    getState: () => ({ positions: positions.map(p => p.clone()) }),
  };
}

/** The owl on the dead spruce near the yard, there from dusk to dawn, turning its head slowly. */
function createOwl(group) {
  const place = FOREST.wild.owl;
  const top = terrainHeight(place.x, place.z) - 0.3 + place.height + 0.2;
  const owls = createCreatures(group, 'tawnyowl', 1, { middle: { x: place.x, y: top, z: place.z }, reach: 2 });
  owls.mesh.castShadow = false;
  const state = { here: false, time: 0 };
  return {
    update(dt, player, night = 0) {
      owls.show(false);
      // It comes and goes only while the car is well away, so it is never seen to.
      const away = Math.hypot(place.x - player.x, place.z - player.z);
      if (away > 70) state.here = night > 0.55 || (state.here && night > 0.35);
      if (away > 200 || !state.here) return;
      state.time += dt;
      const look = facing(place.x, place.z, player.x, player.z);
      // It sits still and turns its head, far round and a good while each way: to the car, and away over the yard.
      const turned = Math.max(-1, Math.min(1, Math.sin(state.time * 0.23) * 3));
      owls.all[0].head.turn.set(0.12 * Math.sin(state.time * 0.31), 0.9 + turned * 0.9, 0);
      owls.put(0, { ...place, y: top, yaw: look - 0.9 });
      owls.show(true);
      owls.pose();
    },
    getState: () => ({ here: state.here }),
  };
}

const { wild } = FOREST;

/** Every kind of them, by name: where it is to be met, and what makes it (see wildkinds.js). */
export const FOREST_KINDS = {
  lynx: { at: [wild.lynx], make: createLynx },
  stork: { at: wild.stork.map(s => RIVER.path.at(s)), make: createStork },
  otters: { at: [RIVER.path.at(wild.otters)], make: createOtters },
  capercaillie: { at: [wild.capercaillie], make: createCapercaillie },
  woodpeckers: { at: wild.snags, make: createWoodpeckers },
  owl: { at: [wild.owl], make: createOwl },
};

/** The forest's shyer animals, for critters.js. */
export function createForestCritters(scene) {
  const group = new THREE.Group();
  group.name = 'forest-critters';
  scene.add(group);
  return createKinds(group, FOREST_KINDS);
}
