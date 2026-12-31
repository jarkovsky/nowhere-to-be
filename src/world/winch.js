// The winch: the strapped trees a stuck car can winch itself to, the rings that show which to
// tap, the rope and the hook. What happens is worked out in core/winch.js; this builds the trees
// and the rings and moves the rope.
import * as THREE from 'three';
import { mayTouch, penetration } from '../core/collision.js';
import { DEFAULT_BODY } from '../core/driving.js';
import { damp, smoothstep } from '../core/math.js';
import { STRAP, createWinch, isWinching, pressWinch, stepWinch, tapsAnchor } from '../core/winch.js';
import { PartsBuilder, vertexColorMaterial } from './build.js';
import { foliageMaterial } from './detail.js';
import { pulled } from './dots.js';
import { WINCH_ANCHORS } from './layout.js';
import { bodyOf, createRope } from './mudhole.js';
import { pathOf, stallZoneAt } from './stall.js';
import { terrainHeight } from './terrain.js';
import { coniferGeometry } from './trees.js';

/** How many anchors the one mesh can draw. */
const CAPACITY = 64;
/** The trunk's radius at its foot, and what a car bumps into. */
const TRUNK = 0.58;
const SOLID = 0.58;
/** How far past the edge of ground that stalls a car it is drawn before it counts as clear of it. */
const CLEAR = 2;
/** How far from the stalling ground the car still turns to the way of its track. */
const COURSE = 40;
const BARK = '#6b563c';
/** The needles' green, for leaves that are painted pale. */
const NEEDLES = '#3f6b3c';
const STRAP_ORANGE = '#ff6a10';
const STEEL = '#b4bcc2';
const HEMP = '#e4cd92';
/** The rings: warm yellow-white with an orange edge, which shows on grass, rock, sand and snow. */
const RING_INNER = '#fff3b0';
const RING_EDGE = '#ff9a1c';
/** The ring on the ground, and the one round the trunk. */
const GROUND_RING = { from: 1.9, to: 2.55, edge: 2.85 };
const TRUNK_RING = { from: 2.1, to: 2.7, edge: 2.98, height: 2.6 };
const SEGMENTS = 56;
/** How high above the ground the ring lies, and how sunk the car is in the bog and how fast its wheels spin there. */
const LIFT = 0.18;
const SINK = 0.22;
const SPIN = 7;
/** How high above the ground the end of a rope that has let go hangs while it falls and lies. */
const LIE = 0.1;
/** Where a thing stands that isn't there: no size at all. */
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * The foot of a tree to winch to, stout enough for it: its trunk up into the boughs, a bright orange
 * strap round it at about 1.2 m and a steel shackle on the strap, on the side facing +Z. The rest
 * of it is a spruce like the woods' own (see coniferGeometry in trees.js).
 */
export function anchorTreeGeometry() {
  const parts = new PartsBuilder();
  parts.add(new THREE.CylinderGeometry(0.34, TRUNK, 4.4, 9), BARK, { y: 2.2 });
  addStrap(parts);
  return parts.geometry();
}

/** The strap and its shackle on their own, for a tree that its land grows itself. */
function strapGeometry() {
  const parts = new PartsBuilder();
  addStrap(parts);
  return parts.geometry();
}

function addStrap(parts) {
  parts.add(new THREE.CylinderGeometry(0.63, 0.63, 0.42, 12), STRAP_ORANGE, { y: STRAP });
  // The shackle: a steel loop through an eye on the strap.
  parts.box(0.26, 0.24, 0.16, STEEL, { y: STRAP, z: 0.63 });
  parts.box(0.09, 0.42, 0.09, STEEL, { x: -0.16, y: STRAP - 0.24, z: 0.72 });
  parts.box(0.09, 0.42, 0.09, STEEL, { x: 0.16, y: STRAP - 0.24, z: 0.72 });
  parts.box(0.41, 0.09, 0.09, STEEL, { y: STRAP - 0.46, z: 0.72 });
}

/**
 * A flat ring in the XY plane or lying on the ground (`ground`: following the ground round the
 * point (x, z)): a pale band with a thin orange edge outside it.
 */
function ringGeometry({ from, to, edge }, ground) {
  const positions = [];
  const colors = [];
  const inner = new THREE.Color(RING_INNER);
  const outer = new THREE.Color(RING_EDGE);
  const point = (radius, a) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    if (!ground) return [c * radius, s * radius, 0];
    return [c * radius, terrainHeight(ground.x + c * radius, ground.z + s * radius) - ground.y + LIFT, s * radius];
  };
  const band = (r0, r1, color) => {
    for (let i = 0; i < SEGMENTS; i++) {
      const a = (i / SEGMENTS) * Math.PI * 2;
      const b = ((i + 1) / SEGMENTS) * Math.PI * 2;
      const [p0, p1, p2, p3] = [point(r0, a), point(r1, a), point(r1, b), point(r0, b)];
      for (const corner of [p0, p1, p2, p0, p2, p3]) {
        positions.push(...corner);
        colors.push(color.r, color.g, color.b);
      }
    }
  };
  band(from, to, inner);
  band(to, edge, outer);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Bright, unlit, drawn over whatever is behind it, and not dimmed by the fog or the tone mapping. */
function ringMaterial(overGround) {
  return pulled(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
      depthWrite: false,
      depthTest: overGround,
      polygonOffset: overGround,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );
}

/**
 * Which way the track of the stalling ground near (x, z) runs, as a car facing `heading` would drive
 * along it, or null where there is none.
 */
export function courseFor(x, z, heading) {
  const zone = stallZoneAt(x, z, COURSE);
  if (!zone) return null;
  const { sample } = pathOf(zone).nearest(x, z);
  const forwards = -Math.sin(heading) * sample.dx - Math.cos(heading) * sample.dz >= 0;
  return Math.atan2(forwards ? -sample.dx : sample.dx, forwards ? -sample.dz : sample.dz);
}

/**
 * What the car would bump into at (x, z) facing `heading`, as the winch asks it: deeper than a
 * graze, and deeper than it is in it where it stands, so that something already against it that
 * it is being drawn away from, as a friend who has pulled up close behind, doesn't stop the pull.
 */
export function blockedFor(state, world) {
  return (x, z, heading) => {
    const { radius, offsets, reach } = state.body ?? DEFAULT_BODY;
    const climb = state.handling?.climb ?? 0;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const [sinNow, cosNow] = [Math.sin(state.heading), Math.cos(state.heading)];
    for (const along of offsets) {
      const cx = x - sin * along;
      const cz = z - cos * along;
      const found = [...world.obstacles.near(cx, cz, radius + 2, state.y)];
      for (const obstacle of world.dynamic ?? []) if (mayTouch(obstacle, cx, cz, radius + 2)) found.push(obstacle);
      for (const obstacle of found) {
        if (obstacle.climb !== undefined && obstacle.climb <= climb) continue;
        const depth = penetration(cx, cz, radius, obstacle)?.depth ?? 0;
        if (depth <= 0.15) continue;
        const now = penetration(state.x - sinNow * along, state.z - cosNow * along, radius, obstacle)?.depth ?? 0;
        if (depth > now + 0.001) return true;
      }
    }
    return !(world.isDriveable?.(x - sin * reach, z - cos * reach) ?? true);
  };
}

/**
 * `camera` is the one the rings face. The trees are those listed in WINCH_ANCHORS, and more can
 * be added (`addAnchor`) while the game runs. An anchor that is `own` stands on a tree of its land's
 * own, and gets only the strap.
 */
export function createWinchWorld(scene, { camera }) {
  const winch = createWinch({ anchors: WINCH_ANCHORS });
  const colliders = [];
  const trees = new THREE.InstancedMesh(anchorTreeGeometry(), vertexColorMaterial, CAPACITY);
  trees.castShadow = true;
  trees.receiveShadow = true;
  trees.frustumCulled = false;
  trees.count = 0;
  const crowns = new THREE.InstancedMesh(coniferGeometry('spruce'), foliageMaterial('boughs'), CAPACITY);
  crowns.castShadow = true;
  crowns.receiveShadow = true;
  crowns.frustumCulled = false;
  for (let i = 0; i < CAPACITY; i++) crowns.setColorAt(i, new THREE.Color(NEEDLES));
  const straps = new THREE.InstancedMesh(strapGeometry(), vertexColorMaterial, CAPACITY);
  straps.castShadow = true;
  scene.add(trees, crowns, straps);

  const groundRing = new THREE.Mesh(new THREE.BufferGeometry(), ringMaterial(true));
  const trunkRing = new THREE.Mesh(ringGeometry(TRUNK_RING), ringMaterial(false));
  for (const ring of [groundRing, trunkRing]) {
    ring.visible = false;
    ring.frustumCulled = false;
    ring.renderOrder = 10;
    scene.add(ring);
  }
  const rope = createRope(scene, HEMP, 0.26);
  const hook = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.24, 0.45),
    new THREE.MeshLambertMaterial({ color: STEEL, flatShading: true }),
  );
  hook.castShadow = true;
  hook.visible = false;
  scene.add(hook);

  const dummy = new THREE.Object3D();
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const strap = new THREE.Vector3();
  let time = 0;
  let sink = 0;
  let slip = 0;
  let mired = false;
  let ringed = null;
  const planted = new WeakSet();

  /** Stands a tree at `anchor`, turned so that its shackle faces (`facing.x`, `facing.z`) if given. */
  function plant(index, anchor, facing) {
    const yaw = facing ? Math.atan2(facing.x - anchor.x, facing.z - anchor.z) : (index * 2.4) % (Math.PI * 2);
    dummy.position.set(anchor.x, terrainHeight(anchor.x, anchor.z) - 0.15, anchor.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    // Where one of the two stands, the other has nothing.
    for (const mesh of [straps, trees]) {
      mesh.setMatrixAt(index, (mesh === straps) === Boolean(anchor.own) ? dummy.matrix : NOWHERE);
      mesh.instanceMatrix.needsUpdate = true;
    }
    // The crown stays as it is while the strap round its trunk turns.
    if (planted.has(anchor)) return;
    crowns.setMatrixAt(index, anchor.own ? NOWHERE : dummy.matrix);
    crowns.instanceMatrix.needsUpdate = true;
  }

  function addAnchor(anchor) {
    if (!WINCH_ANCHORS.includes(anchor)) WINCH_ANCHORS.push(anchor);
    sync();
    return anchor;
  }

  /** Takes an anchor out again, once the land whose tree it is on is let go of. */
  function removeAnchor(anchor) {
    const at = WINCH_ANCHORS.indexOf(anchor);
    if (at < 0) return;
    WINCH_ANCHORS.splice(at, 1);
    // Those after it move up one in the meshes, so they are planted again there.
    for (const later of [anchor, ...WINCH_ANCHORS.slice(at)]) planted.delete(later);
    sync();
  }

  /** Plants a tree and a collider for every anchor in the list. */
  function sync() {
    trees.count = Math.min(CAPACITY, WINCH_ANCHORS.length);
    trees.visible = trees.count > 0;
    straps.count = crowns.count = trees.count;
    crowns.visible = trees.visible;
    const own = WINCH_ANCHORS.filter(anchor => anchor.own);
    straps.visible = own.length > 0;
    straps.boundingSphere = new THREE.Sphere().setFromPoints(
      own.map(({ x, z }) => new THREE.Vector3(x, terrainHeight(x, z), z)),
    );
    straps.boundingSphere.radius += 3;
    colliders.length = 0;
    WINCH_ANCHORS.slice(0, CAPACITY).forEach((anchor, i) => {
      if (!planted.has(anchor)) {
        plant(i, anchor);
        planted.add(anchor);
      }
      colliders.push({ x: anchor.x, z: anchor.z, radius: SOLID });
    });
  }
  sync();

  /** Rings the tree on the ground: the ring lies along the ground there, which it is built from once. */
  function ring(anchor) {
    if (ringed === anchor) return;
    ringed = anchor;
    groundRing.geometry.dispose();
    const y = terrainHeight(anchor.x, anchor.z);
    groundRing.geometry = ringGeometry(GROUND_RING, { x: anchor.x, y, z: anchor.z });
    groundRing.position.set(anchor.x, y, anchor.z);
    trunkRing.position.set(anchor.x, y + TRUNK_RING.height, anchor.z);
  }

  /** The strap's near side as seen from (x, z), where the rope goes on. */
  function strapPoint(anchor, x, z, into) {
    const length = Math.hypot(x - anchor.x, z - anchor.z) || 1;
    const k = (TRUNK + 0.14) / length;
    return into.set(
      anchor.x + (x - anchor.x) * k,
      terrainHeight(anchor.x, anchor.z) + STRAP,
      anchor.z + (z - anchor.z) * k,
    );
  }

  /** Where the rope leaves the car, in its own frame: the winch if it has one, else the middle of its front. */
  function mountOf(car, front) {
    const mount = car.spec.mounts?.winch ?? car.mounts?.winch;
    return mount ? from.set(mount[0], mount[1], mount[2]) : from.set(0, 0.55, -front);
  }

  return {
    /** Circles round the trees, for collisions. */
    colliders,
    addAnchor,
    removeAnchor,
    /** How far the car has sunk into the bog, and how much faster than it goes its wheels turn. */
    get sink() {
      return sink;
    },
    get slip() {
      return slip;
    },
    /** True while the car is in the bog (its tyres are then silent, as in the mud hole). */
    mired: () => mired,
    /** True while the car is on the rope: it goes where it is drawn and the pedals do nothing. */
    holding: () => isWinching(winch),
    /** The key: starts the winch if a tree is offered and lets go if it is out. */
    press: () => pressWinch(winch),
    /** A tap along `ray` (a THREE.Ray): on the tree, it starts the winch or lets go. Returns whether it was. */
    tap(ray) {
      const { anchor, phase } = winch;
      if (!anchor || !['offered', 'throwing', 'pulling'].includes(phase)) return false;
      if (!tapsAnchor(ray, anchor, terrainHeight(anchor.x, anchor.z))) return false;
      return pressWinch(winch);
    },
    getState: () => ({
      phase: winch.phase,
      time: +winch.time.toFixed(2),
      anchor: winch.anchor,
      anchors: WINCH_ANCHORS.length,
      rope: winch.rope.shown,
      speed: +winch.speed.toFixed(2),
      sink: +sink.toFixed(3),
      slip: +slip.toFixed(2),
      mired,
    }),
    /**
     * Moves the winch on after the car has been driven for the step: `state` is the car's driving
     * state, which it moves while it draws the car along; `car` the car (for its size) and
     * `world` what it bumps into (see createDrivingWorld). `busy` says something else has hold of it,
     * and `trailer` is the state of the trailer the car pulls, if it has one.
     */
    update(dt, state, input, car, world, busy = false, trailer = null) {
      time += dt;
      const body = bodyOf(trailer ? car : { spec: car.spec }, trailer);
      const mount = car.spec.mounts?.winch ?? car.mounts?.winch;
      body.ahead = mount ? -mount[2] : body.front;
      stepWinch(winch, state, input, dt, {
        body,
        busy,
        blocked: blockedFor(state, world),
        inZone: (x, z) => stallZoneAt(x, z, CLEAR) !== null,
        course: courseFor,
      });
      for (const event of winch.events) {
        // The tree turns to show its shackle to the car.
        if (event === 'offer') plant(WINCH_ANCHORS.indexOf(winch.anchor), winch.anchor, state);
      }
      mired = stallZoneAt(state.x, state.z)?.kind === 'bog' && !state.flying;
      const asking = !input.brake && (input.forward || input.backward || input.cruise);
      const spinning = mired && asking && !isWinching(winch) && Math.abs(state.speed) < 1;
      slip = damp(slip, spinning ? (input.backward ? -SPIN : SPIN) : 0, 6, dt);
      sink = damp(sink, mired ? SINK : 0, 2.5, dt);
    },
    /** Draws the rings and the rope, once the car has been put where it is. */
    draw(car, state) {
      const { anchor, phase, rope: line } = winch;
      const offered = anchor && phase !== 'idle' && phase !== 'releasing';
      const pulse = 0.5 + 0.5 * Math.sin(time * Math.PI * 2);
      for (const mesh of [groundRing, trunkRing]) {
        mesh.visible = Boolean(offered);
        if (!offered) continue;
        mesh.scale.setScalar(1 + 0.07 * pulse);
        mesh.material.color.setScalar(0.78 + 0.22 * pulse);
      }
      if (offered) {
        ring(anchor);
        trunkRing.quaternion.copy(camera.quaternion);
      }
      rope.mesh.visible = hook.visible = line.shown;
      if (!line.shown || !anchor) return;
      car.root.updateMatrixWorld();
      car.root.localToWorld(mountOf(car, bodyOf({ spec: car.spec }).front));
      strapPoint(anchor, state.x, state.z, strap);
      if (phase === 'releasing') {
        // The hook comes off, falls to the foot of the tree and is reeled in along the ground.
        const ground = terrainHeight(anchor.x, anchor.z) + LIE;
        const fall = smoothstep(line.fall, 0, 0.25);
        const reel = smoothstep(line.fall, 0.25, 1);
        to.lerpVectors(strap, from, reel);
        to.y = THREE.MathUtils.lerp(strap.y, Math.max(ground, terrainHeight(to.x, to.z) + LIE), Math.max(fall, reel));
        rope.lay(from, to, from.distanceTo(to) * 1.12);
      } else {
        // Flying out, the hook leads in an arc; drawn on, the slack comes out of the rope.
        const span = from.distanceTo(strap);
        to.lerpVectors(from, strap, line.thrown);
        to.y += Math.sin(line.thrown * Math.PI) * 1.2;
        rope.lay(from, to, line.thrown < 1 ? from.distanceTo(to) * 1.04 : span * (1 + 0.1 * line.slack));
      }
      hook.position.copy(to);
      hook.lookAt(from);
    },
  };
}
