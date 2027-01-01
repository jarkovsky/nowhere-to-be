// The forest's shyer animals, each within sight of a track and each moving off calmly before a car
// could come near: a lynx on its mossy boulder above the gorge track, which watches the car and
// slips away; a black stork wading in the gorge's pools, which flies on down the river; two otters
// in a pool below the log bridge, which dive when the car stops near; a capercaillie displaying
// on a fallen trunk, which flies off low into the trees; a black woodpecker on each of two dead
// spruces, which works its way round to the far side; and an owl on a dead spruce near the yard
// at night. Built like the others (see critters.js), from blocks with their edges bevelled.
import * as THREE from 'three';
import { ANIMAL_BEVEL, PartsBuilder } from './build.js';
import { FOREST, RIVERS } from './layout.js';
import { terrainHeight, waterLevel } from './terrain.js';
import { smoothstep } from '../core/math.js';
import { critterMaterial, lynxSitting, lynxWalking, rockTop } from './critterparts.js';
import { rockBase } from './critterplaces.js';
import { layTrunk } from './landmarks/forestkit.js';
import { createKinds } from './wildkinds.js';

/** A kind further than this from the player isn't moved or drawn. */
const DRAW_DISTANCE = 240;

const parts = () => new PartsBuilder({ bevel: ANIMAL_BEVEL });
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

const dummy = new THREE.Object3D();
dummy.rotation.order = 'YXZ';
function setInstance(mesh, i, x, y, z, yaw, scale = 1, pitch = 0, roll = 0) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(roll, yaw, pitch);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

const near = (player, place, range = DRAW_DISTANCE) => Math.hypot(player.x - place.x, player.z - place.z) < range;
const angleBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** The yaw that faces a model (built facing +X) from (x, z) towards (tx, tz). */
const facing = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);

// --- What they look like ---------------------------------------------------------------------

const STORK_BLACK = '#232524';
const STORK_SHEEN = '#2f3b33';
const STORK_WHITE = '#ece8dc';
const STORK_RED = '#c8402c';

/** A black stork standing: glossy black above with a white belly, and a red bill and legs. */
function blackStorkStanding() {
  const p = parts()
    .box(0.8, 0.38, 0.4, STORK_BLACK, { y: 1.0, rz: 0.1 })
    .box(0.5, 0.18, 0.36, STORK_WHITE, { x: 0.05, y: 0.86, rz: 0.1 })
    .box(0.55, 0.14, 0.42, STORK_SHEEN, { x: -0.14, y: 1.17, rz: 0.1 })
    .box(0.28, 0.08, 0.24, STORK_BLACK, { x: -0.52, y: 1.07, rz: 0.1 })
    .box(0.14, 0.52, 0.14, STORK_BLACK, { x: 0.42, y: 1.34, rz: -0.18 })
    .box(0.22, 0.16, 0.16, STORK_BLACK, { x: 0.5, y: 1.64 })
    .box(0.56, 0.07, 0.07, STORK_RED, { x: 0.88, y: 1.6, rz: -0.06 });
  for (const z of [-0.1, 0.1]) {
    p.box(0.06, 0.78, 0.06, STORK_RED, { x: 0.02, y: 0.39, z });
    p.box(0.2, 0.05, 0.08, STORK_RED, { x: 0.1, y: 0.03, z });
  }
  return p.geometry();
}

/** A black stork flying, its neck and bill stretched out and its legs trailing; the wings are separate. */
function blackStorkFlying() {
  const p = parts()
    .box(0.9, 0.28, 0.32, STORK_BLACK)
    .box(0.5, 0.12, 0.28, STORK_WHITE, { x: 0.05, y: -0.12 })
    .box(0.42, 0.13, 0.12, STORK_BLACK, { x: 0.68, y: 0.02 })
    .box(0.52, 0.07, 0.07, STORK_RED, { x: 1.12, y: 0.02 });
  for (const z of [-0.07, 0.07]) p.box(0.66, 0.05, 0.05, STORK_RED, { x: -0.9, y: -0.03, z });
  return p.geometry();
}

/** One wing, spread out along +Z from its root. */
function blackStorkWing() {
  return parts()
    .box(0.7, 0.05, 0.6, STORK_BLACK, { x: 0.05, z: 0.3 })
    .box(0.55, 0.04, 0.55, STORK_SHEEN, { x: -0.02, z: 0.85, rx: -0.08 })
    .geometry();
}

const OTTER = '#5a4330';
const OTTER_PALE = '#a68b6a';

/** An otter swimming, all but its head and the line of its back under the water. */
function otterSwimming() {
  return parts()
    .box(0.75, 0.2, 0.26, OTTER, { y: 0 })
    .box(0.24, 0.2, 0.22, OTTER, { x: 0.45, y: 0.06 })
    .box(0.12, 0.1, 0.16, OTTER_PALE, { x: 0.58, y: 0.02 })
    .box(0.05, 0.04, 0.05, '#1c1915', { x: 0.65, y: 0.07 })
    .box(0.5, 0.08, 0.1, OTTER, { x: -0.6, y: -0.03 })
    .geometry();
}

const CAPER = '#2e2e30';
const CAPER_BROWN = '#5b4a36';
const CAPER_GREEN = '#2f4a3c';

/** A capercaillie cock displaying: his tail fanned up behind, his head up with its beard out, wings drooped. */
function capercaillieDisplaying() {
  const p = parts()
    .box(0.62, 0.36, 0.34, CAPER, { y: 0.42, rz: 0.15 })
    .box(0.24, 0.24, 0.3, CAPER_GREEN, { x: 0.24, y: 0.5 })
    .box(0.16, 0.36, 0.16, CAPER, { x: 0.3, y: 0.78, rz: -0.3 })
    .box(0.2, 0.17, 0.16, CAPER, { x: 0.4, y: 0.98 })
    .box(0.1, 0.12, 0.1, CAPER, { x: 0.42, y: 0.86 })
    .box(0.1, 0.07, 0.08, '#d9d1b8', { x: 0.53, y: 0.96 })
    .box(0.08, 0.04, 0.18, '#c4382a', { x: 0.44, y: 1.05 });
  for (const z of [-0.18, 0.18]) p.box(0.5, 0.2, 0.06, CAPER_BROWN, { x: -0.02, y: 0.3, z, rz: 0.35 });
  for (let k = 0; k < 9; k++) {
    const turn = -1.15 + (k / 8) * 2.3;
    p.box(0.07, 0.62, 0.12, k % 2 ? CAPER : '#3a3836', {
      x: -0.38 - Math.cos(turn) * 0.05,
      y: 0.62 + Math.cos(turn) * 0.25,
      z: Math.sin(turn) * 0.3,
      rx: -turn,
      rz: 0.25,
    });
  }
  for (const z of [-0.08, 0.08]) p.box(0.06, 0.24, 0.06, '#57524a', { x: 0.04, y: 0.12, z });
  return p.geometry();
}

/** A capercaillie flying low, wings spread and tail closed. */
function capercaillieFlying() {
  const p = parts()
    .box(0.6, 0.3, 0.32, CAPER, { y: 0 })
    .box(0.24, 0.2, 0.18, CAPER, { x: 0.4, y: 0.04 })
    .box(0.36, 0.06, 0.3, CAPER, { x: -0.46, y: 0.02 });
  for (const side of [-1, 1]) {
    p.box(0.42, 0.05, 0.5, CAPER_BROWN, { x: 0.02, y: 0.06, z: side * 0.4 });
    p.box(0.3, 0.04, 0.32, CAPER, { x: -0.04, y: 0.08, z: side * 0.78 });
  }
  return p.geometry();
}

/** A black woodpecker clinging to a trunk: built with its back to -X, its belly against the trunk at +X, head up. */
function woodpecker() {
  return parts()
    .box(0.14, 0.36, 0.16, '#1e1d1c', { y: 0 })
    .box(0.14, 0.14, 0.14, '#1e1d1c', { y: 0.24, x: 0.02 })
    .box(0.1, 0.08, 0.12, '#b8332a', { y: 0.32, x: 0.0 })
    .box(0.12, 0.04, 0.04, '#cfc7a8', { y: 0.24, x: 0.13 })
    .box(0.05, 0.26, 0.1, '#1e1d1c', { y: -0.26, x: -0.04, rz: 0.25 })
    .geometry();
}

/** An owl sitting up, round-headed and mottled brown, facing +X. */
function owlSitting() {
  return parts()
    .box(0.32, 0.42, 0.3, '#6f5a43', { y: 0.24 })
    .box(0.2, 0.3, 0.26, '#9a8466', { x: 0.08, y: 0.2 })
    .box(0.3, 0.26, 0.3, '#6f5a43', { y: 0.56 })
    .box(0.08, 0.2, 0.24, '#b5a283', { x: 0.13, y: 0.56 })
    .box(0.04, 0.06, 0.06, '#1b1815', { x: 0.17, y: 0.6, z: -0.06 })
    .box(0.04, 0.06, 0.06, '#1b1815', { x: 0.17, y: 0.6, z: 0.06 })
    .box(0.05, 0.05, 0.04, '#d6c48c', { x: 0.17, y: 0.52 })
    .box(0.1, 0.18, 0.2, '#5d4a36', { x: -0.16, y: 0.02, rz: 0.3 })
    .geometry();
}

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
  const SCALE = 1.1;
  const standing = makeMesh(group, blackStorkStanding());
  const flying = makeMesh(group, blackStorkFlying());
  const wings = makeMesh(group, blackStorkWing(), 2);
  // Each pool's edge: a little in from the bank, on the side away from the track.
  const perches = FOREST.wild.stork.map(s => {
    const track = FOREST.tracks.gorge;
    const middle = RIVER.path.at(s);
    const [p] = [-1, 1]
      .map(side => RIVER.path.offset(s, side * (RIVER.halfWidth(s) - 0.9)))
      .sort((a, b) => track.nearest(b.x, b.z).distance - track.nearest(a.x, a.z).distance);
    return { x: p.x, z: p.z, yaw: facing(p.x, p.z, middle.x, middle.z) };
  });
  const root = new THREE.Object3D();
  root.rotation.order = 'YXZ';
  const hinge = new THREE.Object3D();
  root.add(hinge);
  const state = { at: 1, flight: null, cool: 0, time: 0, dip: -1, nextDip: 7 };
  const position = new THREE.Vector3();
  const standY = perch => Math.max(terrainHeight(perch.x, perch.z), waterLevel(perch.x, perch.z) - 0.25);
  const lift = player => {
    let [best, far] = [-1, 0];
    perches.forEach((perch, i) => {
      const d = Math.hypot(perch.x - player.x, perch.z - player.z);
      if (i !== state.at && d > far) [best, far] = [i, d];
    });
    const [from, to] = [perches[state.at], perches[best]];
    state.flight = { from, to, t: 0, duration: Math.max(6, Math.hypot(to.x - from.x, to.z - from.z) / 5), next: best };
  };
  return {
    hearHorn(x, z) {
      const here = perches[state.at];
      if (!state.flight && Math.hypot(x - here.x, z - here.z) < 60) lift({ x, z });
    },
    update(dt, player) {
      standing.visible = flying.visible = wings.visible = false;
      if (!near(player, perches[1], 280)) return;
      state.time += dt;
      state.cool = Math.max(0, state.cool - dt);
      if (!state.flight) {
        const here = perches[state.at];
        const gap = Math.hypot(player.x - here.x, player.z - here.z);
        if (state.cool === 0 && gap < 30 && (Math.abs(player.speed ?? 0) > 0.8 || gap < 12)) lift(player);
      }
      if (state.flight) {
        const flight = state.flight;
        flight.t += dt / flight.duration;
        const t = Math.min(1, flight.t);
        const ease = t * t * (3 - 2 * t);
        const x = flight.from.x + (flight.to.x - flight.from.x) * ease;
        const z = flight.from.z + (flight.to.z - flight.from.z) * ease;
        const y =
          standY(flight.from) + (standY(flight.to) - standY(flight.from)) * ease + 0.5 + Math.sin(t * Math.PI) * 5;
        const yaw = facing(flight.from.x, flight.from.z, flight.to.x, flight.to.z);
        const flap = Math.sin(state.time * 6) * 0.5 + 0.1;
        setObject(flying, x, y, z, yaw, SCALE);
        root.position.set(x, y, z);
        root.rotation.set(0, yaw, 0);
        root.scale.setScalar(SCALE);
        for (const side of [-1, 1]) {
          hinge.position.set(0, 0.08, side * 0.14);
          hinge.rotation.set(side > 0 ? -flap : Math.PI + flap, 0, 0);
          root.updateMatrixWorld(true);
          wings.setMatrixAt(side > 0 ? 1 : 0, hinge.matrixWorld);
        }
        wings.instanceMatrix.needsUpdate = true;
        flying.visible = wings.visible = true;
        position.set(x, y, z);
        if (flight.t >= 1) Object.assign(state, { at: flight.next, flight: null, cool: 15 });
        return;
      }
      const here = perches[state.at];
      state.nextDip -= dt;
      if (state.nextDip <= 0 && state.dip < 0) state.dip = 0;
      let dip = 0;
      if (state.dip >= 0) {
        state.dip += dt / 1.2;
        dip = Math.sin(Math.min(1, state.dip) * Math.PI);
        if (state.dip >= 1) Object.assign(state, { dip: -1, nextDip: 8 + ((state.time * 11) % 8) });
      }
      const y = standY(here);
      setObject(standing, here.x, y, here.z, here.yaw + Math.sin(state.time * 0.15) * 0.6, SCALE, -dip * 0.7);
      standing.visible = true;
      position.set(here.x, y, here.z);
    },
    getState: () => ({ flying: !!state.flight, perch: state.at, position: position.clone() }),
  };
}

/** Two otters in a pool below the log bridge, swimming round slowly and diving; with a car stopped near, they stay under. */
function createOtters(group) {
  const mesh = makeMesh(group, otterSwimming(), 2);
  const s0 = FOREST.wild.otters;
  const room = Math.max(0.6, RIVER.halfWidth(s0) - 1.1);
  const centre = RIVER.path.at(s0);
  const state = { time: 0, shy: 0 };
  const positions = [new THREE.Vector3(), new THREE.Vector3()];
  return {
    update(dt, player) {
      mesh.visible = false;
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
        setInstance(mesh, i, p.x, level - 0.08 - under * 0.5, p.z, facing(p.x, p.z, q.x, q.z), 1, -0.05);
        positions[i].set(p.x, level, p.z);
        if (under < 0.99) shown++;
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = shown > 0;
    },
    getState: () => ({ positions: positions.map(p => p.clone()), shy: state.shy }),
  };
}

/** The capercaillie displaying on his fallen trunk; a car coming sends him off low into the trees, and he comes back later. */
function createCapercaillie(group) {
  const place = FOREST.wild.capercaillie;
  const displaying = makeMesh(group, capercaillieDisplaying());
  const flying = makeMesh(group, capercaillieFlying());
  // Where on the trunk he stands: a little way from its middle towards its butt, on its top.
  const trunk = new THREE.Object3D();
  const heading = layTrunk(trunk, place);
  const spot = { x: place.x + Math.sin(heading) * 1.2, z: place.z + Math.cos(heading) * 1.2 };
  const top = trunk.position.y + 0.54 + 0.47 - Math.tan(trunk.rotation.x) * 1.2;
  const state = { mode: 'display', time: 0, flight: null };
  const position = new THREE.Vector3();
  const along = facing(0, 0, Math.sin(heading), Math.cos(heading));
  return {
    hearHorn(x, z) {
      if (state.mode === 'display' && Math.hypot(place.x - x, place.z - z) < 50)
        Object.assign(state, { mode: 'fly', time: 0, from: { x, z } });
    },
    update(dt, player) {
      displaying.visible = flying.visible = false;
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
        setObject(displaying, spot.x, top + bob, spot.z, yaw, 1.15);
        displaying.visible = true;
        position.set(spot.x, top, spot.z);
      } else if (state.mode === 'fly') {
        const away = facing(state.from.x, state.from.z, spot.x, spot.z);
        const t = state.time;
        const reach = t * 6;
        const x = spot.x + Math.cos(away) * reach;
        const z = spot.z - Math.sin(away) * reach;
        const y = Math.max(terrainHeight(x, z) + 1.5, top + Math.min(2.5, t * 1.5) - Math.max(0, t - 2) * 0.4);
        setObject(flying, x, y, z, away, 1.15, 0.05 * Math.sin(t * 9));
        flying.visible = true;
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

/** A black woodpecker on each of the dead spruces: it taps, hitches up the trunk, and keeps to the side away from the car. */
function createWoodpeckers(group) {
  const mesh = makeMesh(group, woodpecker(), 2);
  const snags = FOREST.wild.snags.map(snag => ({ ...snag, ground: terrainHeight(snag.x, snag.z) - 0.3 }));
  const state = snags.map((_, i) => ({ round: i * 2, climb: 0.5, tap: 0, time: i * 3 }));
  const positions = snags.map(() => new THREE.Vector3());
  return {
    update(dt, player) {
      mesh.visible = false;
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
        bird.climb = 0.45 + 0.3 * ((bird.time * 0.012) % 1);
        const y = snag.ground + snag.height * bird.climb;
        const radius = 0.3 - 0.17 * bird.climb + 0.07;
        const [cx, cz] = [Math.cos(bird.round), Math.sin(bird.round)];
        const tap = Math.max(0, Math.sin(bird.time * 9)) * smoothstep(Math.sin(bird.time * 0.5), 0.6, 0.9);
        // Built with its belly at +X: turned so that faces the trunk.
        setInstance(mesh, i, snag.x + cx * radius, y, snag.z + cz * radius, Math.atan2(cz, -cx), 1.1, -tap * 0.18);
        positions[i].set(snag.x + cx * radius, y, snag.z + cz * radius);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = true;
    },
    getState: () => ({ positions: positions.map(p => p.clone()) }),
  };
}

/** The owl on the dead spruce near the yard, there from dusk to dawn, turning its head slowly. */
function createOwl(group) {
  const place = FOREST.wild.owl;
  const mesh = makeMesh(group, owlSitting());
  const top = terrainHeight(place.x, place.z) - 0.3 + place.height + 0.2;
  const state = { here: false, time: 0 };
  return {
    update(dt, player, night = 0) {
      mesh.visible = false;
      // It comes and goes only while the car is well away, so it is never seen to.
      const away = Math.hypot(place.x - player.x, place.z - player.z);
      if (away > 70) state.here = night > 0.55 || (state.here && night > 0.35);
      if (away > 200 || !state.here) return;
      state.time += dt;
      const look = facing(place.x, place.z, player.x, player.z);
      setObject(mesh, place.x, top, place.z, look + 0.7 * Math.sin(state.time * 0.13), 1);
      mesh.visible = true;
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
