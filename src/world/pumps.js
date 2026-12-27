// The petrol pumps where a car is filled up (see PUMPS in layout.js): the ring painted on the
// ground, the arrow over it, and the pump's own lamps, wheel, nozzle and hose, which come alive
// while a car stands in the ring. What happens when is worked out in core/refuel.js; this draws it
// and holds the car by changing what it is driven with.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { damp } from '../core/math.js';
import { LAMPS, createRefuel, fillerOf, guided, holding, lampLevels, stepRefuel } from '../core/refuel.js';
import { PartsBuilder, flatMaterial } from './build.js';
import { PUMPS } from './layout.js';
import { terrainHeight } from './terrain.js';
import { fileOf } from '../vehicles/modelled.js';
import { raise } from './landmarks/raised.js';

const RED = '#c8402f';
const GREY = '#9aa0a2';
const DARK = '#2c2c2a';
const PAINT = '#e0891a';
/** The lamps: dark when they are out, bright when they are lit; the last turns green. */
const LAMP_OFF = ['#4a3a24', '#27402c'];
const LAMP_ON = ['#ffb02e', '#46e07a'];
/** How far the pump's lamps and the ring are drawn from. */
const SEEN = 160;
/** The arrow shows while the car is within this of the bay and the pump has not filled it. */
const ASKING = 40;
/** The hose: its segments, how long its parts are, and how it falls. */
const SEGMENTS = 8;
const GRAVITY = 9;
const NOZZLE = 0.42;
/** The pumps their places still build in code: the rest are the model in models/fuelpump.py, where there is one. */
const BUILT_IN_CODE = new Set(['harbour garage']);
/** A model looks along -Z, and the nozzle here along +Z. */
const ABOUT = new THREE.Matrix4().makeRotationY(Math.PI);

/** The model of the pump `entry` stands at, or null for one built in code. */
const pumpModel = entry => (BUILT_IN_CODE.has(entry.id) ? null : fileOf('fuelpump'));

/**
 * Adds a pump as a model to the `parts` of its place, on the ground at `place`, and with `hung` a
 * nozzle and hose on the face no car stops at (the other's are drawn here, and move). False if there is no model.
 */
export function standPump(parts, place, { hung = true } = {}) {
  const found = fileOf('fuelpump');
  if (!found) return false;
  raise(found, { parts }, place, { only: hung ? ['pump', 'hung'] : ['pump'] });
  return true;
}

/** The bay in the world, for the logic in core/refuel.js: { x, z, rotation, halfLength, halfWidth, pump: { x, z } }. */
export function bayOf({ frame, pump, bay }) {
  const cos = Math.cos(frame.rotation);
  const sin = Math.sin(frame.rotation);
  const at = (lx, lz) => ({ x: frame.x + lx * cos + lz * sin, z: frame.z - lx * sin + lz * cos });
  return {
    ...at(bay.x, bay.z),
    rotation: frame.rotation,
    halfLength: bay.halfLength,
    halfWidth: bay.halfWidth,
    pump: at(pump.x, pump.z),
  };
}

/** The ring painted on the ground, as one flat strip following the ground, in world coordinates. */
function ringGeometry(bay) {
  const cos = Math.cos(bay.rotation);
  const sin = Math.sin(bay.rotation);
  const around = 72;
  const width = 0.5;
  const positions = [];
  const indices = [];
  for (let i = 0; i <= around; i++) {
    const angle = (i / around) * Math.PI * 2;
    for (const inset of [0, width]) {
      const lx = Math.cos(angle) * (bay.halfLength - inset);
      const lz = Math.sin(angle) * (bay.halfWidth - inset);
      const x = bay.x + lx * cos + lz * sin;
      const z = bay.z - lx * sin + lz * cos;
      positions.push(x, terrainHeight(x, z) + 0.17, z);
    }
    if (i < around) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** The arrow over the ring, as the ferry's: a cone on a block, point down. */
function arrowGeometry() {
  const parts = new PartsBuilder();
  parts.add(new THREE.ConeGeometry(0.62, 0.85, 4).rotateX(Math.PI), '#f08a3c', { y: 0.42 });
  parts.box(0.42, 0.7, 0.42, '#f08a3c', { y: 1.15 });
  return parts.geometry();
}

/** The nozzle, its spout along +Z from its grip. */
function nozzleModel(found) {
  const parts = new PartsBuilder();
  if (found) return parts.add(found.nodes.get('nozzle').geometry, null, ABOUT).mesh();
  parts.box(0.09, 0.22, 0.09, DARK, { y: 0.02, z: -0.04 });
  parts.box(0.1, 0.07, 0.16, RED, { y: 0.14, z: 0 });
  parts.box(0.05, 0.05, NOZZLE, GREY, { y: 0.14, z: NOZZLE / 2 });
  parts.box(0.07, 0.07, 0.06, DARK, { y: 0.14, z: NOZZLE });
  return parts.mesh();
}

/** One pump: its ring and arrow in the world, and the pump's lamps, wheel, nozzle and hose in the frame it stands in. */
function createPump(scene, entry) {
  const { frame, pump } = entry;
  const bay = bayOf(entry);
  const refuel = createRefuel();
  const root = new THREE.Group();
  const y0 = terrainHeight(frame.x, frame.z);
  root.position.set(frame.x, y0, frame.z);
  root.rotation.y = frame.rotation;
  scene.add(root);

  const s = pump.side;
  const face = pump.z + s * 0.25;
  const [px, pz] = [pump.x, pump.z];

  // --- The pump's lamps, wheel and holster ---------------------------------------------------
  // The model has the window, the display and the holster on it already.
  const found = pumpModel(entry);
  const fixed = new PartsBuilder();
  // A column of lamps on each end of the pump, so they are seen from either way it is driven in.
  for (const end of [-1, 1]) {
    fixed.box(0.07, 1.4, 0.46, DARK, { x: px + end * 0.42, y: 0.93, z: pz });
  }
  // The wheel's window and the display, and the holster on the face towards the bay.
  fixed.box(0.34, 0.34, 0.04, DARK, { x: px - 0.2, y: 1.12, z: face + s * 0.02 });
  fixed.box(0.34, 0.18, 0.04, '#33454a', { x: px - 0.2, y: 1.42, z: face + s * 0.02 });
  fixed.box(0.17, 0.4, 0.1, DARK, { x: px + 0.2, y: 0.82, z: face + s * 0.05 });
  if (!found) root.add(fixed.mesh());

  const lampMaterials = Array.from(
    { length: LAMPS },
    (_, k) => new THREE.MeshBasicMaterial({ color: LAMP_OFF[+(k === LAMPS - 1)] }),
  );
  // The two of a height are always lit together, so they are one mesh.
  const lampPair = mergeGeometries(
    [-1, 1].map(end => new THREE.BoxGeometry(0.1, 0.18, 0.36).translate(end * 0.47, 0, 0)),
  );
  lampMaterials.forEach((material, k) => {
    const lamps = new THREE.Mesh(lampPair, material);
    lamps.position.set(px, 0.46 + k * 0.21, pz);
    root.add(lamps);
  });

  // The wheel turns in its window: a disc with spokes.
  const wheelParts = new PartsBuilder();
  wheelParts.box(0.24, 0.045, 0.02, '#e9e4d6', {});
  wheelParts.box(0.045, 0.24, 0.02, '#e9e4d6', {});
  wheelParts.box(0.06, 0.06, 0.03, RED, {});
  const wheel = wheelParts.mesh({ castShadow: false });
  wheel.position.set(px - 0.2, 1.12, face + s * 0.05);
  root.add(wheel);

  // --- The nozzle and the hose ---------------------------------------------------------------
  const nozzle = nozzleModel(found);
  nozzle.scale.setScalar(1.35);
  root.add(nozzle);
  const hoseMaterial = flatMaterial(DARK);
  const segmentGeometry = new THREE.CylinderGeometry(0.04, 0.04, 1, 6);
  const segments = Array.from({ length: SEGMENTS }, () => {
    const segment = new THREE.Mesh(segmentGeometry, hoseMaterial);
    segment.castShadow = true;
    root.add(segment);
    return segment;
  });
  const anchor = new THREE.Vector3(px + 0.3, 1.3, face + s * 0.03);
  const rest = {
    pivot: new THREE.Vector3(px + 0.2, 1.05, face + s * 0.2),
    direction: new THREE.Vector3(0, -1, s * 0.12).normalize(),
  };
  const chain = Array.from({ length: SEGMENTS + 1 }, () => ({ at: new THREE.Vector3(), was: new THREE.Vector3() }));
  let chainDt = 0;
  const pivot = rest.pivot.clone();
  const direction = rest.direction.clone();
  const end = new THREE.Vector3();
  const spare = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const along = new THREE.Vector3(0, 0, 1);
  const moved = new THREE.Vector3();
  const reset = () => {
    pivot.copy(rest.pivot);
    direction.copy(rest.direction);
    end.copy(pivot).addScaledVector(direction, -0.1);
    for (const [i, node] of chain.entries()) {
      node.at.lerpVectors(anchor, end, i / SEGMENTS);
      node.was.copy(node.at);
    }
  };
  reset();

  // --- The ring and the arrow ----------------------------------------------------------------
  const paint = new THREE.Mesh(
    ringGeometry(bay),
    new THREE.MeshBasicMaterial({
      color: PAINT,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  paint.frustumCulled = false;
  const rippleMaterial = new THREE.MeshBasicMaterial({
    color: '#ffd37a',
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), rippleMaterial);
  const glowMaterial = new THREE.MeshBasicMaterial({
    color: '#ffd37a',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), glowMaterial);
  const arrow = new THREE.Mesh(arrowGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true }));
  const arrowY = terrainHeight(bay.x, bay.z);
  scene.add(paint, floor, ripple, arrow);
  let cue = 0;

  /** Where a point in the car's own frame is in the pump's, the car at (x, z) heading `heading` in it. */
  const place = (out, [cx, cz, heading], lx, ly, lz) => {
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    return out.set(cx + lx * cos + lz * sin, ly, cz - lx * sin + lz * cos);
  };

  /** Keeps a point of the hose out of the pump, the car and the ground. */
  function clear(point, car) {
    point.y = Math.max(point.y, 0.06);
    if (Math.abs(point.x - px) < 0.45 && point.y < 1.95 && (point.z - face) * s < 0) point.z = face + s * 0.05;
    if (!car) return;
    const cos = Math.cos(car.heading);
    const sin = Math.sin(car.heading);
    const [dx, dz] = [point.x - car.x, point.z - car.z];
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const { half, front, back, top } = car.size;
    if (Math.abs(lx) < half + 0.04 && lz > -front - 0.04 && lz < back + 0.04 && point.y < top) {
      const out = (car.sideOfPump >= 0 ? 1 : -1) * (half + 0.04);
      point.x += (out - lx) * cos;
      point.z += (out - lx) * -sin;
    }
  }

  /** Lets the hose hang from the pump to the nozzle, `dt` seconds on, as a chain of segments. */
  function hang(dt, car) {
    chainDt += dt;
    const STEP = 1 / 60;
    const chord = anchor.distanceTo(end);
    const length = (chord * 1.12 + 0.3) / SEGMENTS;
    for (let n = 0; chainDt >= STEP && n < 4; n++, chainDt -= STEP) {
      for (const node of chain) {
        spare.copy(node.at);
        node.at.addScaledVector(moved.copy(node.at).sub(node.was), 0.94);
        node.at.y -= GRAVITY * STEP * STEP;
        node.was.copy(spare);
      }
      for (let pass = 0; pass < 8; pass++) {
        chain[0].at.copy(anchor);
        chain[SEGMENTS].at.copy(end);
        for (let i = 0; i < SEGMENTS; i++) {
          const [a, b] = [chain[i].at, chain[i + 1].at];
          spare.copy(b).sub(a);
          const gap = spare.length() || 1e-6;
          const push = ((gap - length) / gap) * 0.5;
          if (i > 0) a.addScaledVector(spare, push);
          if (i + 1 < SEGMENTS) b.addScaledVector(spare, -push);
        }
        for (const node of chain) clear(node.at, car);
      }
      chain[0].at.copy(anchor);
      chain[SEGMENTS].at.copy(end);
    }
    chainDt = Math.min(chainDt, STEP);
    for (let i = 0; i < SEGMENTS; i++) {
      const [a, b] = [chain[i].at, chain[i + 1].at];
      spare.copy(b).sub(a);
      const gap = spare.length() || 1e-6;
      segments[i].position.copy(a).addScaledVector(spare, 0.5);
      segments[i].quaternion.setFromUnitVectors(up, spare.multiplyScalar(1 / gap));
      segments[i].scale.set(1, gap, 1);
    }
  }

  const frameCar = new THREE.Vector3();
  const reach = new THREE.Vector3();
  const sideOut = new THREE.Vector3();
  let seen = false;

  return {
    refuel,
    bay,
    /**
     * Moves the pump on by `dt` seconds. `player` is the car's driving state or null, `drawn` where
     * its model stands ({ x, z, heading }), `vehicle` its model (for its size and wheels), `time`
     * the clock and `eye` where the camera is.
     */
    update(dt, { player, drawn, vehicle, time, eye }) {
      stepRefuel(refuel, dt, { car: player, bay });
      const near = Boolean(eye) && Math.hypot(eye.x - bay.x, eye.z - bay.z) < SEEN;
      root.visible = paint.visible = near;
      if (!near) {
        floor.visible = ripple.visible = arrow.visible = false;
        seen = false;
        return;
      }
      if (!seen) {
        reset();
        seen = true;
      }

      // The lamps and the wheel.
      lampLevels(refuel).forEach((level, k) => {
        const last = +(k === LAMPS - 1);
        lampMaterials[k].color.set(level > 0.5 ? LAMP_ON[last] : LAMP_OFF[last]);
      });
      wheel.rotation.z = refuel.wheel;

      // The nozzle goes to the car's filler as far as it has reached, and the hose follows it.
      let carView = null;
      if (player && drawn && (refuel.phase === 'filling' || refuel.reach > 0.001)) {
        const turned = drawn.heading - frame.rotation;
        const cos = Math.cos(frame.rotation);
        const sin = Math.sin(frame.rotation);
        const [dx, dz] = [drawn.x - frame.x, drawn.z - frame.z];
        const pose = [dx * cos - dz * sin, dx * sin + dz * cos, turned];
        const { size } = vehicle;
        const mark = fillerOf(size, vehicle.spec.wheels, refuel.side);
        place(frameCar, pose, mark.x, mark.y, mark.z);
        // The way into the car: across from the pump, level.
        sideOut.set(-refuel.side * Math.cos(turned), 0, refuel.side * Math.sin(turned));
        reach.copy(frameCar).addScaledVector(sideOut, -NOZZLE * 1.35 * 0.65);
        carView = {
          x: pose[0],
          z: pose[1],
          heading: turned,
          size: { ...size, top: mark.y * 1.5 + 0.2 },
          sideOfPump: refuel.side,
        };
        const e = refuel.reach;
        pivot.lerpVectors(rest.pivot, reach, e);
        pivot.y += Math.sin(e * Math.PI) * 0.45;
        direction.lerpVectors(rest.direction, sideOut, e).normalize();
      } else {
        pivot.copy(rest.pivot);
        direction.copy(rest.direction);
      }
      nozzle.position.copy(pivot);
      nozzle.quaternion.setFromUnitVectors(along, direction);
      end.copy(pivot).addScaledVector(direction, -0.1);
      end.y += 0.1;
      hang(dt, carView);

      // The arrow over the ring while the car is near and has not been filled; the ring ripples with it.
      const away = player ? Math.hypot(player.x - bay.x, player.z - bay.z) : Infinity;
      const asking = refuel.phase === 'idle' && away < ASKING;
      cue = damp(cue, asking ? 1 : 0, 4, dt);
      arrow.visible = ripple.visible = floor.visible = cue > 0.02;
      if (arrow.visible) {
        floor.position.set(bay.x, arrowY + 0.14, bay.z);
        floor.rotation.y = bay.rotation;
        floor.scale.set(bay.halfLength, 1, bay.halfWidth);
        glowMaterial.opacity = 0.3 * cue;
        arrow.position.set(bay.x, arrowY + 3.4 + Math.sin(time * 2.6) * 0.3, bay.z);
        arrow.rotation.y = time * 1.1;
        arrow.scale.setScalar(1.6 * cue);
        const spread = 1 + ((time / 2.2) % 1) * 0.12;
        ripple.position.set(bay.x, arrowY + 0.19, bay.z);
        ripple.rotation.y = bay.rotation;
        ripple.scale.set(bay.halfLength * spread, 1, bay.halfWidth * spread);
        rippleMaterial.opacity = 0.6 * cue * (1 - ((time / 2.2) % 1)) ** 1.5;
      }
    },
  };
}

/** All the pumps in PUMPS. */
export function createPumps(scene, entries = PUMPS) {
  const pumps = entries.map(entry => createPump(scene, entry));
  return {
    pumps,
    update(dt, view) {
      for (const pump of pumps) pump.update(dt, view);
    },
    /** What the car is driven with: held at a pump, the brake on and the pedals doing nothing; on cruise heading for a bay, slowed to stop in it. */
    guide(input, player, { eased = true } = {}) {
      let driven = input;
      for (const { refuel, bay } of pumps) driven = guided(refuel, driven, player, bay, eased);
      return driven;
    },
    /** True while a pump has the car. */
    holding: () => pumps.some(({ refuel }) => holding(refuel)),
    getState: () =>
      pumps.map(({ refuel }) => ({ phase: refuel.phase, time: refuel.time, reach: refuel.reach, lamps: refuel.lamps })),
  };
}
