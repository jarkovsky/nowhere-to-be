// The glacier where it ends: its broken front along the lagoon, the back of it where the ground does not come up
// to it, and the cave the track goes into. The shapes are in highlands-ice.js, and where it all lies in
// ../highlands.js. The cave's ice shines of itself, as much as the day outside it does, as light comes through it from everywhere.
import * as THREE from 'three';
import { lerp, smoothstep } from '../../core/math.js';
import { vertexColorMaterial } from '../build.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../highlands.js';
import { roofAlong } from '../roofs.js';
import { terrainHeight } from '../terrain.js';
import { Faces } from './highlands-faces.js';
import { layCave, layFront, layIceTop, layMouth } from './highlands-ice.js';

const { front, behindFront, iceTop, plain, lagoon, outOfLagoon, brink } = HIGHLANDS_LIE;
const WAY = HIGHLANDS.ways.find(({ id }) => id === 'highlands-cave');

/** How far along its way the cave begins, and how far round the way's end its last chamber reaches. */
const MOUTH = WAY.path.samples.find(p => behindFront(p.x, p.z) > -3).s;
const ROOM = 13.5;
const LONG = WAY.path.length - MOUTH + ROOM - 0.5;
/** How wide the passage is from its middle, and how high. */
const PASSAGE = { half: 5, high: 5.4 };

/** A place on the middle of the cave's floor `s` metres in from its mouth: past the end of the way it goes straight on. */
function caveAt(s) {
  const along = MOUTH + s;
  const p = WAY.path.at(along);
  const past = Math.max(0, along - WAY.path.length);
  const level = HIGHLANDS.levelOn(WAY, Math.min(along, WAY.path.length));
  return { x: p.x + p.dx * past, y: level, z: p.z + p.dz * past, dx: p.dx, dz: p.dz };
}
/** How far into its last chamber a place is, 0 at its edge and 1 in the middle. */
const inRoom = s => Math.sqrt(Math.max(0, 1 - ((MOUTH + s - WAY.path.length) / ROOM) ** 2));
const caveHalf = s => {
  const opens = 1.8 * (1 - smoothstep(s, 0, 11));
  const room = ROOM * inRoom(s);
  return MOUTH + s > WAY.path.length ? room : Math.max(PASSAGE.half + opens, room);
};
const caveHigh = s => {
  const opens = 1.7 * (1 - smoothstep(s, 0, 12));
  const near = smoothstep(MOUTH + s, WAY.path.length - ROOM - 5, WAY.path.length - 5);
  return MOUTH + s > WAY.path.length
    ? 9.6 * Math.max(0.25, inRoom(s))
    : PASSAGE.high + opens + (9.6 - PASSAGE.high) * near;
};
/** How much daylight comes through its roof: where the ice is thin near the mouth, in the middle of the passage, and most of all over the last chamber. */
const caveThin = s =>
  Math.max(
    1 - smoothstep(s, 2, 22),
    0.75 * Math.exp(-(((s - 40) / 9) ** 2)),
    smoothstep(MOUTH + s, WAY.path.length - ROOM - 4, WAY.path.length - 3),
  );
const cave = { length: LONG, at: caveAt, half: caveHalf, high: caveHigh, thin: caveThin, seed: 11 };

/** Whether a place is where the mouth of the cave is, which has a front of its own, or in the way of it. */
const atMouth = (x, z) => {
  const { s, distance } = WAY.path.nearest(x, z);
  return distance < 13.5 && s > MOUTH - 40;
};

/** The ice of the cave: its own colours lit by the day coming through it, and by the car's lamps as anything is. One for every visit. */
const daylight = { value: 1 };
const caveMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide, name: 'cave ice' });
caveMaterial.onBeforeCompile = shader => {
  shader.uniforms.caveDaylight = daylight;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float caveDaylight;')
    .replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * caveDaylight;',
    );
};

export function* glacierSlices(kit) {
  const { obstacles } = kit;
  const foot = (x, z) =>
    outOfLagoon(x, z) < 6 ? Math.max(lagoon.level - 0.4, terrainHeight(x, z)) : terrainHeight(x, z);
  yield* kit.stand('glacier', function* (group) {
    const faces = new Faces();
    // The ground before a place on the front: the cave's way is cut deep into the ice, so nothing is measured from in there.
    const before = (x, z) => Math.min(foot(x, z), plain + 5);
    const blocks = yield* layFront(
      {
        path: front,
        foot: before,
        top: (x, z) => iceTop(x, z, Math.max(0, behindFront(x, z))),
        skip: (x, z) => atMouth(x, z) || HIGHLANDS.outside(x, z) > 46,
        seed: 3,
      },
      faces,
      { plain },
    );
    layMouth(cave, faces, { wide: 14.5, high: brink - 4, seed: 5 });
    yield 'glacier';
    // The back of it, in squares along its front and over the cave.
    const over = (x, z) => iceTop(x, z, Math.max(0, behindFront(x, z)));
    const box = { x0: -1160, z0: -3100, step: 6, across: 62, along: 80 };
    yield* layIceTop(
      {
        ...box,
        spot: (i, j) => ({ x: box.x0 + i * box.step, z: box.z0 + j * box.step }),
        top: over,
        ground: terrainHeight,
        rough: (x, z) => 1 - 0.7 * smoothstep(behindFront(x, z), 12, 40),
        // Further back the ground is the ice, but where the cave's way is cut into it.
        wanted: (x, z) => {
          const behind = behindFront(x, z);
          return (
            behind > (atMouth(x, z) ? 2 : 8.5) &&
            (behind < 30 || WAY.path.isNear(x, z, 46)) &&
            HIGHLANDS.outside(x, z) < 60
          );
        },
        seed: 41,
      },
      faces,
    );
    const mesh = new THREE.Mesh(faces.geometry(24), vertexColorMaterial);
    mesh.name = 'ice front';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    // Nothing drives into the ice, nor over the larger blocks that lie on dry ground.
    let last = null;
    for (let s = 0; s <= front.length; s += 6) {
      const p = front.at(s);
      if (atMouth(p.x, p.z) || HIGHLANDS.outside(p.x, p.z) > 12) {
        last = null;
        continue;
      }
      if (last) obstacles.push({ ax: last.x, az: last.z, bx: p.x, bz: p.z, radius: 3.4 });
      last = p;
    }
    obstacles.push(...blocks.filter(({ x, z, radius }) => radius > 1 && HIGHLANDS.outside(x, z) < 0));
    return { occluders: [mesh] };
  });
  yield* kit.stand(
    'ice cave',
    function* (group) {
      const faces = new Faces();
      yield* layCave(cave, faces, { step: 0.95, round: 20 });
      yield 'cave';
      const mesh = new THREE.Mesh(faces.geometry(46), caveMaterial);
      mesh.name = 'cave';
      mesh.castShadow = true;
      group.add(mesh);
      // Its walls, both sides of the passage and round the chamber.
      for (const side of [-1, 1]) {
        let from = null;
        for (let s = -1; s <= LONG; s += 3) {
          const p = caveAt(Math.max(0, s));
          const out = side * (caveHalf(Math.max(0, s)) + 0.9);
          const to = { x: p.x - p.dz * out, z: p.z + p.dx * out };
          if (from) obstacles.push({ ax: from.x, az: from.z, bx: to.x, bz: to.z, radius: 0.8 });
          from = to;
        }
      }
      const path = { ...WAY.path, at: WAY.path.at };
      return {
        occluders: [mesh],
        roofs: [
          roofAlong(path, {
            from: MOUTH + 1,
            to: WAY.path.length - ROOM + 2,
            half: PASSAGE.half,
            floor: s => HIGHLANDS.levelOn(WAY, s),
            height: across => PASSAGE.high - 0.5 - Math.max(0, across - 1.2) * 0.62,
          }),
          roofAlong(path, {
            from: WAY.path.length - ROOM + 2,
            to: WAY.path.length + ROOM - 3,
            half: ROOM - 2,
            floor: () => HIGHLANDS.levelOn(WAY, WAY.path.length),
            height: across => 8 - Math.max(0, Math.abs(across) - 2) * 0.55,
          }),
        ],
        update(_dt, night) {
          daylight.value = lerp(0.78, 0.05, night);
        },
      };
    },
    { sight: 320 },
  );
  yield 'glacier';
}
