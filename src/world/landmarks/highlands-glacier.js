// The glacier where it ends: its broken front along the lagoon, the back of it where the ground does not come up
// to it, and the cave the track goes into. The shapes are in highlands-ice.js, and where it all lies in
// ../highlands.js. The cave's ice shines of itself, as much as the day outside it does, as light comes through it from everywhere.
import * as THREE from 'three';
import { lerp, smoothstep } from '../../core/math.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../highlands.js';
import { roofAlong } from '../roofs.js';
import { haze } from '../sight.js';
import { terrainHeight } from '../terrain.js';
import { Faces } from './highlands-faces.js';
import { layCave, layFront, layIceTop, layLip, layMouth } from './highlands-ice.js';
import { softDisc } from './highlands-kit.js';

const { front, behindFront, iceTop, plain, lagoon, outOfLagoon, brink } = HIGHLANDS_LIE;
const WAY = HIGHLANDS.ways.find(({ id }) => id === 'highlands-cave');

/** How far along its way the cave begins, and how far round the way's end its last chamber reaches. */
const MOUTH = WAY.path.samples.find(p => behindFront(p.x, p.z) > -3).s;
const MOUTH_SEED = 5;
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

/** Ice that shines in its own colours by as much as `through` says, as the day comes through it, and is lit by the car's lamps as anything is. */
function litThrough(name, through) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide, name });
  material.onBeforeCompile = shader => {
    shader.uniforms.iceDaylight = through;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float iceDaylight;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * iceDaylight;',
      );
  };
  return material;
}
/** One of each for every visit: the ice of the cave, and that of the front, which stands with the sun behind it for most of the day. */
const daylight = { value: 1 };
const caveMaterial = litThrough('cave ice', daylight);
// No sun comes in under the foot of its walls.
caveMaterial.shadowSide = THREE.DoubleSide;
const sunThrough = { value: 0.3 };
const frontMaterial = litThrough('front ice', sunThrough);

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
    const slabs = layMouth(cave, faces, { wide: 14.5, high: brink - 4, seed: MOUTH_SEED, plain });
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
    const mesh = new THREE.Mesh(yield* faces.geometrySlices(24), frontMaterial);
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
    obstacles.push(...slabs, ...blocks.filter(({ x, z, radius }) => radius > 1 && HIGHLANDS.outside(x, z) < 0));
    return {
      occluders: [mesh],
      update(_dt, night) {
        sunThrough.value = lerp(0.3, 0.02, night) * (1 - 0.4 * smoothstep(haze.density, 0.0018, 0.0036));
      },
    };
  });
  yield* kit.stand(
    'ice cave',
    function* (group) {
      const faces = new Faces();
      yield* layCave(cave, faces, { step: 0.95, round: 20 });
      layLip(cave, faces, { seed: MOUTH_SEED });
      yield 'cave';
      const mesh = new THREE.Mesh(yield* faces.geometrySlices(46), caveMaterial);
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
      // Daylight lies on the floor in pale patches where the ice over it is thin, and there it drips.
      const lit = new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: '#9fdcf2',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const patches = [
        [9, 5.2],
        [40, 4.6],
        [LONG - ROOM, 9],
      ].map(([s, wide], k) => {
        const { x, z } = caveAt(s);
        // It lies on the floor as that goes up and down.
        const disc = softDisc(14)
          .scale(wide, wide, 1)
          .rotateX(-Math.PI / 2);
        const { position } = disc.attributes;
        for (let i = 0; i < position.count; i++)
          position.setY(i, terrainHeight(x + position.getX(i), z + position.getZ(i)) + 0.09 + k * 0.004);
        const patch = new THREE.Mesh(disc, lit);
        patch.position.set(x, 0, z);
        group.add(patch);
        return patch;
      });
      const DRIPS = 9;
      const drops = new THREE.InstancedMesh(
        new THREE.OctahedronGeometry(0.05, 0),
        new THREE.MeshBasicMaterial({ color: '#d5f0fa' }),
        DRIPS,
      );
      const drips = Array.from({ length: DRIPS }, (_, k) => {
        const s = [6, 15, 38, 42, LONG - 20, LONG - 15, LONG - 13, LONG - 11, LONG - 7][k];
        const p = caveAt(s);
        const off = Math.sin(k * 2.7) * caveHalf(s) * 0.5;
        return {
          x: p.x - p.dz * off,
          y: p.y,
          z: p.z + p.dx * off,
          high: caveHigh(s) * 0.9,
          every: 1.7 + ((k * 0.73) % 1.9),
        };
      });
      drops.boundingSphere =
        mesh.geometry.boundingSphere ?? (mesh.geometry.computeBoundingSphere(), mesh.geometry.boundingSphere);
      group.add(drops);
      const dummy = new THREE.Object3D();
      // The horn comes back from the far end, twice, fainter from further in.
      const echo = [
        { after: 0.34, at: caveAt(LONG - 3), due: -1 },
        { after: 0.78, at: caveAt(LONG + 34), due: -1 },
      ];
      let again = null;
      let time = 0;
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
        hearHorn(x, z, say) {
          if (!WAY.path.isNear(x, z, ROOM) || behindFront(x, z) < -6) return;
          again = say;
          for (const one of echo) one.due = one.after;
        },
        update(dt, night) {
          time += dt;
          daylight.value = lerp(0.78, 0.05, night);
          lit.opacity = lerp(0.34, 0.02, night);
          for (const patch of patches) patch.visible = lit.opacity > 0.03;
          for (const one of echo) {
            if (one.due < 0) continue;
            one.due -= dt;
            if (one.due < 0) again(one.at.x, one.at.z);
          }
          for (let k = 0; k < DRIPS; k++) {
            const { x, y, z, high, every } = drips[k];
            const t = (time + k * 0.61) % every;
            const down = high - 4.9 * t * t;
            dummy.position.set(x, y + Math.max(0, down), z);
            dummy.scale.set(1, 2.2, 1).multiplyScalar(down > 0 ? 1 : 0.001);
            dummy.updateMatrix();
            drops.setMatrixAt(k, dummy.matrix);
          }
          drops.instanceMatrix.needsUpdate = true;
        },
      };
    },
    { sight: 320 },
  );
  yield 'glacier';
}
