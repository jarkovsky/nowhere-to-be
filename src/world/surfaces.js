// Puddles, crunchy leaves and mud, soft ruts the tyres leave in the snow and the sand, water
// sprayed off the tyres in a ford and splashed up from a puddle, and mud thrown from wheels
// spinning in it.
import * as THREE from 'three';
import { createRandom, valueNoise } from '../core/math.js';
import { ROAD, ROAD_HALF_WIDTH, SURFACES, TRACKS, surfaceAt } from './layout.js';
import { PartsBuilder } from './build.js';
import { groundMaterial } from './detail.js';
import { createPuddles } from './puddles.js';
import { stallKindAt } from './stall.js';
import { onDeck, snowCover, terrainHeight, waterDepth, waterLevel } from './terrain.js';
import { insideMountainMine } from './mineplan.js';
import { beachSand } from './beachground.js';

/** How many stretches of rut each kind of ground keeps, the oldest giving way to the newest. */
const RUT_CAPACITY = { snow: 6000, sand: 6000 };
/**
 * A rut: `width` across, its middle `depth` of the way to fully dark and its edges fading to
 * nothing, laid in stretches `every` metres long, `lift` above the ground.
 */
const RUT = { width: 0.42, every: 0.4, lift: 0.035 };
/** A wheel that moves further than this in a frame has been put somewhere else: its rut starts again. */
const RUT_JUMP = 3;

/** True inside one of `puddles` ({ x, z, r, angle }: ellipses half as long again as they are wide). */
function inPuddle(puddles, x, z) {
  return puddles.some(({ x: px, z: pz, r, angle }) => {
    const [dx, dz] = [x - px, z - pz];
    const along = dx * Math.cos(angle) - dz * Math.sin(angle);
    const across = -dx * Math.sin(angle) - dz * Math.cos(angle);
    return (along / (1.5 * r)) ** 2 + (across / r) ** 2 < 1;
  });
}

/**
 * Which effect the tyres make at a point. Puddles only count where there is water in them;
 * `cropAt` says where wheat or long meadow grass stands.
 */
function effectAt(x, z, puddles, cropAt) {
  if (onDeck(x, z)) return 'grass'; // planks: no splashes, no tracks
  if (waterDepth(x, z) > 0.12) return 'water';
  if (cropAt(x, z)) return 'crop';
  if (insideMountainMine(x, z)) return 'grass'; // dry gravel underground: no snow to leave tracks in
  if (snowCover(x, z) > 0.5) return 'snow';
  if (stallKindAt(x, z) === 'bog') return 'mud';
  const patch = surfaceAt(x, z);
  if (patch === 'puddle') return inPuddle(puddles, x, z) ? 'puddle' : 'grass';
  return patch === 'grass' && beachSand(x, z) ? 'sand' : patch;
}

/**
 * A patch of mud laid over the ground: a disc with a ragged edge, following the ground's
 * shape, with darker wet hollows here and there. Its points are about a metre apart, near
 * enough to follow the folds of the ground on a slope, so neither the ground nor a track's ruts
 * show through it. `spread` is how much wider it grows when the ground is soaked: the points
 * it has then, also on the ground, are given as `wet`, beside the geometry.
 */
function mudGeometry(patch, seed, spread) {
  const size = Math.max(patch.rx, patch.rz) * spread;
  const RINGS = Math.max(5, Math.ceil(size / 0.9));
  const SIDES = Math.max(20, Math.ceil((Math.PI * 2 * size) / 1.2));
  const positions = [];
  const wet = [];
  const colors = [];
  const color = new THREE.Color();
  const dark = new THREE.Color('#342a20');
  const at = (a, f) => {
    const x = patch.x + Math.cos(a) * patch.rx * f;
    const z = patch.z + Math.sin(a) * patch.rz * f;
    return [x, terrainHeight(x, z) + 0.08, z];
  };
  const point = (ring, side) => {
    const a = (side / SIDES) * Math.PI * 2;
    const edge = 0.75 + valueNoise(Math.cos(a) * 2 + seed, Math.sin(a) * 2, 23) * 0.35;
    const f = (ring / RINGS) * edge;
    const position = at(a, f);
    const hollow = valueNoise(position[0] / 1.8, position[2] / 1.8, 31 + seed);
    color.set('#5b4b3a').lerp(dark, Math.max(0, hollow - 0.45) * 1.6);
    return { position, wet: at(a, f * spread), color: color.toArray() };
  };
  const rings = Array.from({ length: RINGS + 1 }, (_, ring) =>
    Array.from({ length: SIDES }, (_, side) => point(ring, side)),
  );
  for (let ring = 0; ring < RINGS; ring++) {
    for (let side = 0; side < SIDES; side++) {
      const next = (side + 1) % SIDES;
      const quad = [rings[ring][side], rings[ring + 1][side], rings[ring + 1][next], rings[ring][next]];
      for (const k of [0, 2, 1, 0, 3, 2]) {
        positions.push(...quad[k].position);
        wet.push(...quad[k].wet);
        colors.push(...quad[k].color);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  // Bounded as it is when it has spread, then laid as it is when dry.
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(wet, 3));
  geometry.computeBoundingSphere();
  geometry.attributes.position.array.set(positions);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return { geometry, wet: new Float32Array(wet) };
}

/**
 * Ruts pressed into soft ground, `capacity` stretches of them at most, darkened towards `color`
 * by `depth` in the middle and fading out to either edge, so they lie soft on the ground. Each
 * wheel lays one long strip: each stretch starts where the last one ended, across the way the
 * wheel went, and every point of it lies on the ground. A strip fades in where it starts and
 * out where it ends.
 */
function createRuts(scene, color, depth, capacity) {
  const ROW = 3;
  const positions = new Float32Array(capacity * 2 * ROW * 3);
  const colors = new Float32Array(capacity * 2 * ROW * 4);
  const [r, g, b] = new THREE.Color(color).toArray();
  for (let i = 0; i < capacity * 2 * ROW; i++) colors.set([r, g, b, 0], i * 4);
  const index = [];
  for (let k = 0; k < capacity; k++) {
    const o = k * 2 * ROW;
    // Two rows of three, edge, middle and edge: four triangles.
    index.push(o, o + 1, o + 3, o + 1, o + 4, o + 3, o + 1, o + 2, o + 4, o + 2, o + 5, o + 4);
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  const tint = new THREE.BufferAttribute(colors, 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', tint);
  geometry.setIndex(index);
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(positions.length).fill(0), 3));
  const normals = geometry.attributes.normal;
  for (let i = 0; i < normals.count; i++) normals.setY(i, 1);
  geometry.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);

  let cursor = 0;
  let laid = 0;
  /** The stretches written this frame, first and last, for uploading just them. */
  let first = -1;
  let last = -1;

  /** A row across the rut at (x, z), the way (dx, dz) runs: three points on the ground. */
  const rowAt = (x, z, dx, dz) => {
    const half = RUT.width / 2;
    return [-half, 0, half].map(side => {
      const px = x - dz * side;
      const pz = z + dx * side;
      return [px, terrainHeight(px, pz) + RUT.lift, pz];
    });
  };
  const writeRow = (k, offset, row, strength) => {
    for (let i = 0; i < ROW; i++) {
      const v = k * 2 * ROW + offset + i;
      positions.set(row[i], v * 3);
      colors[v * 4 + 3] = i === 1 ? strength * depth : 0;
    }
  };
  const touched = k => {
    if (first < 0) first = k;
    last = k;
  };

  return {
    mesh,
    get count() {
      return laid;
    },
    /** A new strip for a wheel, starting at (x, z). */
    start: (x, z) => ({ x, z, row: null, dx: 0, dz: 0, stretch: -1 }),
    /**
     * Lays the strip `strip` on to (x, z) once it has gone far enough, and returns whether it did.
     */
    reach(strip, x, z) {
      const dx = x - strip.x;
      const dz = z - strip.z;
      const length = Math.hypot(dx, dz);
      if (length < RUT.every) return false;
      const ux = dx / length;
      const uz = dz / length;
      const k = cursor++ % capacity;
      laid = Math.min(cursor, capacity);
      // It starts faint, and from the next stretch on carries straight on from the last.
      const fresh = !strip.row;
      writeRow(k, 0, strip.row ?? rowAt(strip.x, strip.z, ux, uz), fresh ? 0 : 1);
      const row = rowAt(x, z, ux, uz);
      writeRow(k, ROW, row, 1);
      touched(k);
      Object.assign(strip, { x, z, row, dx: ux, dz: uz, stretch: k });
      return true;
    },
    /** Ends the strip `strip`: its last stretch fades out. */
    end(strip) {
      if (strip.stretch < 0) return;
      for (let i = 0; i < ROW; i++) colors[(strip.stretch * 2 * ROW + ROW + i) * 4 + 3] = 0;
      touched(strip.stretch);
    },
    /** Sends what changed this frame to be drawn. */
    upload() {
      if (first < 0) return;
      geometry.setDrawRange(0, laid * 4 * 3);
      for (const attribute of [position, tint]) {
        attribute.clearUpdateRanges();
        const size = attribute.itemSize * 2 * ROW;
        if (last >= first) attribute.addUpdateRange(first * size, (last - first + 1) * size);
        else {
          attribute.addUpdateRange(first * size, (capacity - first) * size);
          attribute.addUpdateRange(0, (last + 1) * size);
        }
        attribute.needsUpdate = true;
      }
      first = -1;
      last = -1;
    },
  };
}

/** How the water, the puddles and the mud leave the tyres. */
/**
 * How the water, the puddles and the mud leave the tyres: a drop from each tyre every `every`
 * seconds (at cruising speed), each lasting about `life` seconds, thrown `out` to the side and
 * `up` (m/s, between the two), carried on with the car at `carry` of its speed from the front
 * and the back tyres, and `size` times a drop's size.
 */
const DROPS = {
  // A low spray off each tyre in a ford, out to the sides.
  water: {
    color: '#e8f7f6',
    every: 0.012,
    life: 0.45,
    out: [0.8, 1.9],
    up: [0.8, 1.6],
    carry: [0.55, 0.2],
    size: [0.8, 1.5],
  },
  // A little splash from a puddle, lower and fewer.
  puddle: {
    color: '#dcf1f2',
    every: 0.04,
    life: 0.3,
    out: [0.5, 1.1],
    up: [0.5, 1.1],
    carry: [0.4, 0.1],
    size: [0.7, 1.1],
  },
  // Mud thrown back from wheels spinning in it, small, dark and close to them.
  mud: { color: '#4f3b29', every: 0.05, life: 0.4, out: [0, 0.3], up: [1.3, 2.1], carry: [0, 0], size: [1.2, 1.7] },
};
/** Drops alive at once, of all kinds. */
const DROP_COUNT = 260;

export function createSurfaces(scene, sound, { cropAt = () => false, groundAt = () => 'grass' } = {}) {
  const random = createRandom(441);
  const dummy = new THREE.Object3D();

  // Shallow puddles on the trail.
  const puddleMaterial = new THREE.MeshLambertMaterial({
    color: '#8dbbbe',
    emissive: '#2d5a5f',
    emissiveIntensity: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const puddles = [];
  const puddleParts = new PartsBuilder();
  for (const patch of SURFACES.filter(p => p.id === 'puddle')) {
    for (let i = 0; i < 4; i++) {
      const x = patch.x + (random() - 0.5) * patch.rx * 1.2;
      const z = patch.z + (random() - 0.5) * patch.rz * 1.2;
      const r = 1.2 + random() * 1.4;
      const angle = random() * 3;
      puddleParts.add(new THREE.CircleGeometry(r, 9), '#8dbbbe', {
        x,
        y: terrainHeight(x, z) + 0.1,
        z,
        rx: -Math.PI / 2,
        rz: angle,
        sx: 1.5,
      });
      puddles.push({ x, z, r, angle });
    }
  }
  scene.add(puddleParts.mesh({ material: puddleMaterial, castShadow: false, receiveShadow: false }));

  // Fallen leaves scattered across the autumn grove, under copper-coloured trees.
  const grove = SURFACES.find(p => p.id === 'leaves');
  const leaves = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.3, 5),
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
    380,
  );
  const leafColor = new THREE.Color();
  for (let i = 0; i < leaves.count; i++) {
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * 0.95;
    const x = grove.x + Math.cos(angle) * r * grove.rx;
    const z = grove.z + Math.sin(angle) * r * grove.rz;
    dummy.position.set(x, terrainHeight(x, z) + 0.12, z);
    dummy.rotation.set(-Math.PI / 2, 0, random() * 6);
    dummy.scale.set(1, 0.5 + random(), 1);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    leaves.setColorAt(i, leafColor.set(['#cd8c3c', '#a64d32', '#e2b85b'][i % 3]));
  }
  scene.add(leaves);
  // Copper-coloured trees ring the grove, but never stand on the trail or a track.
  const trees = new PartsBuilder();
  const obstacles = [];
  for (let i = 0, placed = 0; i < 16 && placed < 8; i++) {
    const angle = (i / 16) * Math.PI * 2 + 0.3;
    const x = grove.x + Math.cos(angle) * (grove.rx + 3);
    const z = grove.z + Math.sin(angle) * (grove.rz + 3);
    if (ROAD.nearest(x, z).distance < ROAD_HALF_WIDTH + 7) continue;
    if (TRACKS.some(track => track.path.nearest(x, z).distance < 6)) continue;
    const y = terrainHeight(x, z);
    trees.add(new THREE.CylinderGeometry(0.3, 0.5, 5, 6), '#7e6a50', { x, y: y + 2.3, z });
    trees.add(new THREE.IcosahedronGeometry(3.6 + random(), 1), ['#bb773d', '#c99a50', '#a66135'][placed % 3], {
      x,
      y: y + 6,
      z,
    });
    obstacles.push({ x, z, radius: 0.5 });
    placed++;
  }
  scene.add(trees.mesh({ receiveShadow: false }));

  // Mud across the side tracks, with the same grain as the ground around it. When the ground is wet it spreads.
  const mudMaterial = groundMaterial({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  /** Mud spreads by up to this much of its width when the ground is soaked. */
  const MUD_SPREAD = 0.2;
  const muds = SURFACES.filter(p => p.id === 'mud').map((patch, i) => {
    const { geometry, wet } = mudGeometry(patch, i * 5, 1 + MUD_SPREAD);
    const mud = new THREE.Mesh(geometry, mudMaterial);
    mud.receiveShadow = true;
    scene.add(mud);
    return { mud, dry: geometry.attributes.position.array.slice(), wet, spread: 0 };
  });
  // The puddles the rain leaves along the tracks.
  const rainPuddles = createPuddles(scene);

  // Ruts in the snow, a cool shadow blue, and in the desert's sand and the beach's, a darker sand.
  const ruts = {
    snow: createRuts(scene, '#7f97bd', 0.42, RUT_CAPACITY.snow),
    sand: createRuts(scene, '#a47a48', 0.4, RUT_CAPACITY.sand),
  };
  /** The strip each back wheel is laying, left and right, and the kind of ground it is in. */
  const strips = [null, null];

  // Drops of water and mud, one instanced mesh for each kind, so all of a kind are drawn at once.
  const dropGeometry = new THREE.IcosahedronGeometry(0.055, 0);
  const dropMeshes = {};
  for (const [kind, { color }] of Object.entries(DROPS)) {
    // Water is a little see-through, so drops close together read as a sheet of it, and glows
    // as faintly as the foam of the wake (see wake.js).
    const material =
      kind === 'mud'
        ? new THREE.MeshLambertMaterial({ color })
        : new THREE.MeshLambertMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.2,
            transparent: true,
            opacity: 0.8,
            depthWrite: false,
          });
    const mesh = new THREE.InstancedMesh(dropGeometry, material, DROP_COUNT);
    mesh.name = `${kind} drops`;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    dropMeshes[kind] = mesh;
  }
  /** Each drop's kind, where it is, how fast it is going, how long it has left of `span`, and its size. */
  const drops = Array.from({ length: DROP_COUNT }, () => ({
    kind: 'water',
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    span: 1,
    size: 1,
  }));
  let cursor = 0;
  let owed = 0;
  let current = 'grass';
  // The ground last heard under the tyres, and where that was.
  const heard = { x: Infinity, z: Infinity, ground: 'grass' };

  /** What the ground under the car sounds like, asked again once it has gone half a metre. */
  function groundUnder(x, z) {
    if ((x - heard.x) ** 2 + (z - heard.z) ** 2 > 0.25) Object.assign(heard, { x, z, ground: groundAt(x, z) });
    return heard.ground;
  }

  /**
   * Throws a drop of `kind` from a tyre at (x, y, z), `side` -1 on the left, for a car facing (fx,
   * fz): `carry` m/s of the car's own speed goes with it, and wheels spinning (`spin`) throw mud back.
   */
  function throwDrop(kind, x, y, z, side, fx, fz, carry, spin) {
    const how = DROPS[kind];
    const p = drops[cursor++ % drops.length];
    const between = ([a, b]) => a + random() * (b - a);
    // Out to the side, along with the car a little, and up.
    const out = between(how.out) * side;
    const along = carry + (random() - 0.5) * 0.4 - (kind === 'mud' ? Math.sign(spin) * between([0.9, 1.8]) : 0);
    Object.assign(p, {
      kind,
      x,
      y,
      z,
      vx: fx * along - fz * out,
      vz: fz * along + fx * out,
      vy: between(how.up),
      life: how.life * (0.8 + random() * 0.4),
      size: between(how.size),
    });
    p.span = p.life;
  }

  return {
    /** The grove's tree trunks, for collisions. */
    obstacles,
    getState: () => ({
      surface: current,
      rainPuddles: rainPuddles.getState(),
      tracks: ruts.snow.count,
      sandTracks: ruts.sand.count,
      particles: drops.filter(p => p.life > 0).length,
    }),
    /**
     * `spin` is how much faster than the car its wheels are turning, when they spin in the mud.
     * `quiet` keeps the tyres silent. `wetness` is how wet the ground is, from 0 to 1.
     */
    update(dt, car, running, spin = 0, quiet = false, wetness = 0) {
      rainPuddles.update(wetness);
      // The mud spreads over the ground as it gets wetter, every point of it staying on the ground.
      for (const entry of muds) {
        if (Math.abs(wetness - entry.spread) < 0.01 && (wetness > 0 || entry.spread === 0)) continue;
        entry.spread = wetness;
        const { position } = entry.mud.geometry.attributes;
        const { dry, wet } = entry;
        for (let i = 0; i < dry.length; i++) position.array[i] = dry[i] + (wet[i] - dry[i]) * wetness;
        position.needsUpdate = true;
      }
      if (!running) return;
      current = effectAt(car.x, car.z, puddles, cropAt);
      // A puddle the rain has left splashes but makes no splash sound: the sound is told the tyres
      // are on the track.
      sound.surface(
        current,
        quiet ? 0 : Math.abs(car.speed) + Math.abs(spin),
        current === 'grass' ? groundUnder(car.x, car.z) : 'grass',
      );
      const sin = Math.sin(car.heading);
      const cos = Math.cos(car.heading);
      // The way the car faces, and its wheels: how far apart across and how far back the back ones are.
      const fx = -sin;
      const fz = -cos;
      const half = (car.handling?.track ?? 2.16) / 2;
      const rear = car.handling?.rear ?? 1.24;
      const front = car.handling?.front ?? 1.2;
      /** A point `out` metres outside the wheel on `side` (-1 left), `along` metres ahead of the car's middle. */
      const wheel = (side, along, out = 0) => ({
        x: car.x + cos * side * (half + out) + fx * along,
        z: car.z - sin * side * (half + out) + fz * along,
      });
      const speed = Math.abs(car.speed);
      const spinning = Math.abs(spin) > 1;

      // Ruts behind each back wheel, in the snow and the sand, while the wheels are on the ground.
      const rutting = current === 'snow' || current === 'sand' || strips.some(Boolean);
      [-1, 1].forEach((side, i) => {
        if (!rutting) return;
        const { x, z } = wheel(side, -rear);
        const kind = car.flying ? null : effectAt(x, z, puddles, cropAt);
        const trail = ruts[kind];
        let strip = strips[i];
        const jumped = strip && Math.hypot(x - strip.x, z - strip.z) > RUT_JUMP;
        if (strip && (strip.kind !== kind || jumped)) {
          ruts[strip.kind].end(strip);
          strip = strips[i] = null;
        }
        if (!trail) return;
        if (!strip) strip = strips[i] = Object.assign(trail.start(x, z), { kind });
        trail.reach(strip, x, z);
      });
      for (const trail of Object.values(ruts)) trail.upload();

      // Water off the tyres in a ford or a puddle, and mud from wheels spinning in it.
      // In a ford all the tyres throw water; in a puddle, those in it; in mud, only wheels spinning.
      const ford = current === 'water';
      const puddled = !ford && (current === 'puddle' || (current === 'grass' && wetness > 0));
      const kind = ford ? 'water' : current === 'mud' && spinning ? 'mud' : puddled ? 'puddle' : null;
      const inWater = at => kind !== 'puddle' || inPuddle(puddles, at.x, at.z) || rainPuddles.at(at.x, at.z) > 0;
      const moving = speed > 0.6 || spinning;
      if (kind && moving) {
        const how = DROPS[kind];
        // More of it the faster the car goes, up to cruising speed.
        const pace = kind === 'mud' ? 1 : Math.min(1, speed / 6);
        owed += (dt / how.every) * pace;
        // From the outside of the front tyres, pushing the water on and aside, and of the back
        // ones, which leave it behind; mud only from behind the back ones, off their treads.
        const ends =
          kind === 'mud'
            ? [[-rear - 0.45, 0, -0.05, 0.25]]
            : [
                [front, how.carry[0], 0.15, 0.15],
                [-rear, how.carry[1], 0.15, 0.15],
              ];
        while (owed >= 1) {
          owed -= 1;
          for (const [along, carry, out, high] of ends) {
            for (const side of [-1, 1]) {
              const at = wheel(side, along, out);
              if (!inWater(wheel(side, along))) continue;
              const level = waterLevel(at.x, at.z);
              const y = kind === 'water' && level > -Infinity ? level + 0.05 : terrainHeight(at.x, at.z) + high;
              throwDrop(kind, at.x, y, at.z, side, fx, fz, carry * car.speed, spin);
            }
          }
        }
      } else owed = 0;

      for (const mesh of Object.values(dropMeshes)) mesh.count = 0;
      for (const p of drops) {
        if (p.life <= 0) continue;
        p.life -= dt;
        p.vy -= 9.8 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        // Drawn until it runs out or falls back to the water or the ground, shrinking as it goes.
        const floor = Math.max(terrainHeight(p.x, p.z), waterLevel(p.x, p.z));
        if (p.life <= 0 || p.y < floor) {
          p.life = 0;
          continue;
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        const left = Math.min(1, (p.life / p.span) * 2);
        dummy.scale.set(p.size * left, p.size * left * 1.4, p.size * left);
        dummy.updateMatrix();
        const mesh = dropMeshes[p.kind];
        mesh.setMatrixAt(mesh.count++, dummy.matrix);
      }
      for (const mesh of Object.values(dropMeshes)) {
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
