// People on the rock: three climbers on one tower of the town beside a side lane (one near the top,
// one below on the rope, one at the foot holding it, well clear of the track), who move a little: the
// climber gains a metre and rests. And a rope bridge of planks between two tower tops high over the
// street. The people are the modelled ones (see ../people.js), in helmets, each with a small sack.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { smoothstep } from '../../core/math.js';
import { ROCKTOWN } from '../layout.js';
import { LANES, ROCK_PIECES, STREET, TOWER_HEIGHT, TOWER_RADIUS } from '../rockplan.js';
import { PartsBuilder } from '../build.js';
import { POSES, otherWay } from '../people.js';
import { handsOfPerson, inPlace, nearAndFar, person } from './footfolk.js';
import { terrainHeight } from '../terrain.js';

const LOOP = ROCKTOWN.paths.loop;
const TIMBER = '#8a6540';
const PLANK = '#a8875f';
const ROPE = '#d6c397';

const towerTop = piece => terrainHeight(piece.x, piece.z) + TOWER_HEIGHT[piece.shape] * piece.sy;
const towerRadius = piece => TOWER_RADIUS[piece.shape] * piece.sxz;

/** What every one of them wears on the rock: a helmet, a harness's belt and a small sack for the day. */
const ROPED = { role: 'climber', belt: true, rucksack: '#7d5a3c' };

/** One of them as an object of their own, the far shape taking over from far off: `call` is what `person` in footfolk.js takes. */
function figure(call) {
  const mesh = person(call).mesh();
  mesh.castShadow = true;
  return nearAndFar(mesh, call);
}

export const buildRockFolk = group => runToEnd(rockFolkSlices(group));

/** The same, a slice at a time (see core/slices.js). */
export function* rockFolkSlices(group) {
  const towers = ROCK_PIECES.filter(piece => piece.district === 'town' && piece.kind === 'tower');
  const nearStreet = piece => LOOP.nearest(piece.x, piece.z);

  // The climbing tower: the tallest of those at the mouth of a lane.
  const climbers = [];
  let chosen = null;
  for (const lane of LANES) {
    const mouth = LOOP.offset(lane.at, lane.side * (STREET.half + 9));
    for (const piece of towers) {
      const reach = Math.hypot(piece.x - mouth.x, piece.z - mouth.z);
      const foot = (() => {
        const [dx, dz] = [mouth.x - piece.x, mouth.z - piece.z];
        const length = Math.hypot(dx, dz);
        return {
          x: piece.x + (dx / length) * (towerRadius(piece) + 1.1),
          z: piece.z + (dz / length) * (towerRadius(piece) + 1.1),
          dx: dx / length,
          dz: dz / length,
        };
      })();
      if (reach > 15 || towerTop(piece) - terrainHeight(piece.x, piece.z) < 14) continue;
      // The foot of the rope, where the one holding it stands, 7 m or more from the track.
      if (nearStreet(foot).distance < 7.5) continue;
      if (!chosen || towerTop(piece) > chosen.top) chosen = { piece, top: towerTop(piece), foot };
    }
  }
  if (chosen) {
    const { piece, foot } = chosen;
    const ground = terrainHeight(piece.x, piece.z);
    const height = chosen.top - ground;
    const wall = towerRadius(piece) + 0.1;
    const yaw = Math.atan2(-foot.dx, -foot.dz);
    const wallAt = (y, push = 0) =>
      new THREE.Vector3(piece.x + foot.dx * (wall + push), y, piece.z + foot.dz * (wall + push));
    const climber = (call, fraction, rise, phase) => {
      const mesh = figure({ ...ROPED, ...call });
      const base = wallAt(ground + height * fraction, 0.3);
      mesh.position.copy(base);
      mesh.rotation.y = yaw;
      group.add(mesh);
      climbers.push({ mesh, base: base.y, rise, phase });
    };
    yield 'rockfolk';
    climber({ jacket: '#d2492f', hat: '#f0c030', trousers: '#4a4f45', pose: POSES.climb }, 0.84, 1, 0);
    climber(
      {
        jacket: '#2f6fb0',
        hat: '#e8e4d8',
        build: 'woman',
        shorts: true,
        trousers: '#33373d',
        pose: otherWay(POSES.climb),
      },
      0.46,
      1,
      7,
    );
    // The one at the foot wears a jacket: standing still is cold work.
    const holding = { ...ROPED, jacket: '#3f8f5a', hat: '#d2492f', shirt: false, sleeves: 'long', beard: true };
    const stood = { x: foot.x, y: terrainHeight(foot.x, foot.z), z: foot.z, ry: yaw + Math.PI };
    const holder = figure({ ...holding, pose: POSES.belay });
    holder.position.set(stood.x, stood.y, stood.z);
    holder.rotation.y = stood.ry;
    group.add(holder);
    // The rope: from a bolt near the top down the face to the hands of the one at the foot.
    const rope = new PartsBuilder();
    const hand = handsOfPerson({ ...holding, pose: POSES.belay }).l;
    const held = hand.y
      ? inPlace(hand, stood)
      : { x: foot.x - foot.dx * 0.15, y: stood.y + 1.25, z: foot.z - foot.dz * 0.15 };
    const [from, to] = [wallAt(ground + height * 0.9, 0.45), new THREE.Vector3(held.x, held.y, held.z)];
    rope.beam(from, to, 0.05, ROPE);
    group.add(rope.mesh());
  }

  // The rope bridge: between the tops of two towers, one either side of the street, near its middle.
  let best = null;
  for (const a of towers) {
    for (const b of towers) {
      if (a === b || nearStreet(a).side < 0 || nearStreet(b).side > 0) continue;
      const apart = Math.hypot(a.x - b.x, a.z - b.z);
      const along = Math.abs(nearStreet(a).s - nearStreet(b).s);
      const [ta, tb] = [towerTop(a), towerTop(b)];
      if (apart < 15 || apart > 24 || along > 5 || Math.min(ta, tb) < terrainHeight(a.x, a.z) + 15) continue;
      const score = Math.min(ta, tb) - Math.abs(ta - tb) * 2 - apart * 0.3;
      if (!best || score > best.score) best = { a, b, score };
    }
    yield 'rockfolk';
  }
  if (best) {
    const { a, b } = best;
    const y = Math.min(towerTop(a), towerTop(b)) - 2.3;
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const [ux, uz] = [Math.sin(yaw), Math.cos(yaw)];
    const start = { x: a.x + ux * (towerRadius(a) * 0.82), z: a.z + uz * (towerRadius(a) * 0.82) };
    const end = { x: b.x - ux * (towerRadius(b) * 0.82), z: b.z - uz * (towerRadius(b) * 0.82) };
    const length = Math.hypot(end.x - start.x, end.z - start.z);
    const sag = 0.9;
    const pointAt = (t, lift = 0) => ({
      x: start.x + (end.x - start.x) * t,
      y: y - sag * 4 * t * (1 - t) + lift,
      z: start.z + (end.z - start.z) * t,
    });
    const timber = new PartsBuilder({ bevel: 0.03 });
    const planks = Math.round(length / 0.62);
    for (let k = 0; k < planks; k++) {
      const p = pointAt((k + 0.5) / planks);
      timber.box(1.15, 0.07, 0.44, k % 3 ? PLANK : '#97764f', { ...p, ry: yaw });
    }
    const side = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    for (const across of [-0.62, 0.62]) {
      const line = (t, lift) => {
        const p = pointAt(t, lift);
        return { x: p.x + side.x * across, y: p.y, z: p.z + side.z * across };
      };
      for (const lift of [-0.05, 1.0]) {
        for (let k = 0; k < 14; k++) timber.beam(line(k / 14, lift), line((k + 1) / 14, lift), 0.045, ROPE);
      }
      for (const t of [0, 0.25, 0.5, 0.75, 1]) timber.beam(line(t, 0), line(t, 1), 0.04, ROPE);
      yield 'rockfolk';
    }
    for (const at of [start, end]) timber.box(1.9, 0.4, 0.56, TIMBER, { x: at.x, y: y + 0.02, z: at.z, ry: yaw });
    group.add(timber.mesh());
  }

  return {
    update(time) {
      for (const { mesh, base, rise, phase } of climbers) {
        // Gains a metre over eight seconds, rests, is lowered a little at a time, rests again.
        const t = ((time + phase) % 28) / 28;
        const lift = smoothstep(t, 0, 0.3) - smoothstep(t, 0.5, 0.95);
        mesh.position.y = base + rise * lift;
      }
    },
  };
}
