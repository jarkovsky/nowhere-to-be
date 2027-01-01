// People on the rock: three climbers on one tower of the town beside a side lane (one near the top,
// one below on the rope, one at the foot holding it, well clear of the track), who move a little: the
// climber gains a metre and rests. And a rope bridge of planks between two tower tops high over the
// street. The people are the modelled ones (see ../people.js), in helmets, each with a small sack.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { smoothstep } from '../../core/math.js';
import { ROCKTOWN } from '../layout.js';
import { LANES, ROCK_PIECES, STREET, TOWER_HEIGHT, TOWER_RADIUS, ropeBridgeTowers } from '../rockplan.js';
import { PartsBuilder } from '../build.js';
import { POSES, otherWay } from '../people.js';
import { handsOfPerson, inPlace, person } from './footfolk.js';
import { terrainHeight } from '../terrain.js';
import { building } from './homes.js';
import { faceOf } from './rocktowers.js';
import { setDown, standing, stretched } from './setdown.js';

const LOOP = ROCKTOWN.paths.loop;
/** How long the rope bridge is made. */
const BRIDGE = 16.13;
const ROPE = '#d6c397';

const towerTop = piece => terrainHeight(piece.x, piece.z) + TOWER_HEIGHT[piece.shape] * piece.sy;
const towerRadius = piece => TOWER_RADIUS[piece.shape] * piece.sxz;

/** What every one of them wears on the rock: a helmet, a harness's belt and a small sack for the day. */
const ROPED = { role: 'climber', belt: true, rucksack: '#7d5a3c' };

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
    const face = faceOf(piece, foot.dx, foot.dz);
    const yaw = Math.atan2(-foot.dx, -foot.dz);
    const wallAt = (y, out) => new THREE.Vector3(piece.x + foot.dx * out, y, piece.z + foot.dz * out);
    /** How far out a climber hangs with their feet at `y`: clear of whatever stands out furthest before their body. */
    const hang = y => Math.max(...[0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1].map(up => face(y + up))) + 0.24;
    const climber = (call, fraction, rise, phase) => {
      const mesh = person({ ...ROPED, ...call }).mesh();
      const y = ground + height * fraction;
      // The way up follows the face, a step in the rock at a time.
      const way = [0, 0.25, 0.5, 0.75, 1].map(t => wallAt(y + rise * t, hang(y + rise * t)));
      mesh.position.copy(way[0]);
      mesh.rotation.y = yaw;
      group.add(mesh);
      climbers.push({ mesh, way, phase });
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
    const holder = person({ ...holding, pose: POSES.belay }).mesh();
    holder.position.set(stood.x, stood.y, stood.z);
    holder.rotation.y = stood.ry;
    group.add(holder);
    // The rope: from a bolt near the top down to the hands of the one at the foot, over whatever stands out of the face on its way.
    const rope = new PartsBuilder();
    const hand = handsOfPerson({ ...holding, pose: POSES.belay }).l;
    const held = hand.y
      ? inPlace(hand, stood)
      : { x: foot.x - foot.dx * 0.15, y: stood.y + 1.25, z: foot.z - foot.dz * 0.15 };
    const hands = { out: (held.x - piece.x) * foot.dx + (held.z - piece.z) * foot.dz, y: held.y };
    const over = [];
    for (let y = chosen.top - height * 0.06; y > hands.y; y -= 0.4) over.push({ out: face(y) + 0.06, y });
    const line = [over[0]];
    for (const p of [...over.slice(1), hands]) {
      // A point the rope passes clear of, from the one before it to this one, is none that holds it out.
      while (line.length > 1) {
        const [a, b] = line.slice(-2);
        if (b.out - a.out > ((p.out - a.out) * (a.y - b.y)) / (a.y - p.y)) break;
        line.pop();
      }
      line.push(p);
    }
    for (let k = 1; k < line.length; k++) {
      const to = line[k] === hands ? new THREE.Vector3(held.x, held.y, held.z) : wallAt(line[k].y, line[k].out);
      rope.beam(wallAt(line[k - 1].y, line[k - 1].out), to, 0.05, ROPE);
    }
    group.add(rope.mesh());
  }

  // The rope bridge: between the tops of two towers, one either side of the street, near its middle.
  const [a, b] = ropeBridgeTowers();
  yield 'rockfolk';
  if (a) {
    const y = Math.min(towerTop(a), towerTop(b)) - 2.3;
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const [ux, uz] = [Math.sin(yaw), Math.cos(yaw)];
    /** How far out of a tower's axis an end of the bridge is: a little way into the rock there. */
    const ending = (piece, way) => {
      const face = faceOf(piece, ux * way, uz * way);
      return Math.min(...[-0.5, 0, 0.5, 1].map(up => face(y + up))) - 0.08;
    };
    const [from, to] = [ending(a, 1), ending(b, -1)];
    const start = { x: a.x + ux * from, z: a.z + uz * from };
    const end = { x: b.x - ux * to, z: b.z - uz * to };
    const length = Math.hypot(end.x - start.x, end.z - start.z);
    // Made in Blender for two towers this far apart (models/ropebridge.py), and stretched a hair to fit.
    const middle = { x: (start.x + end.x) / 2, y: y + 0.035, z: (start.z + end.z) / 2, ry: yaw };
    const bridge = new PartsBuilder();
    setDown(bridge, building('ropebridge'), standing(middle).multiply(stretched(1, 1, length / BRIDGE)));
    group.add(bridge.mesh());
  }

  return {
    update(time) {
      for (const { mesh, way, phase } of climbers) {
        // Gains a metre over eight seconds, rests, is lowered a little at a time, rests again.
        const t = ((time + phase) % 28) / 28;
        const lift = smoothstep(t, 0, 0.3) - smoothstep(t, 0.5, 0.95);
        const at = lift * (way.length - 1);
        const k = Math.min(Math.floor(at), way.length - 2);
        mesh.position.lerpVectors(way[k], way[k + 1], at - k);
      }
    },
  };
}
