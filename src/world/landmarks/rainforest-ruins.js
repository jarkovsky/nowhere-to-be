// The ruins in the middle of the rainforest: a walled court that the track runs through, and on one side
// of it a stepped temple with a great calm stone face looking out over whoever drives in, all of it
// moss-grown, its walls broken down here and there, and a tree standing on its top with its roots down
// over the steps. Everything is built round the court's middle, `x` the way the track runs and `z`
// across it (see COURT in rainforest.js).
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { localFrame, triangleGeometry } from '../build.js';
import { rockMaterial, softenRockSlices } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { Craft, oldStone, toneOf } from './rainforest-craft.js';

/** The gates the track goes through are this wide between their pillars. */
const GATE = 10;
/** The temple's front, how far back it goes and how far it reaches to either side. */
const TEMPLE = { front: 14.5, back: 33, half: 13.5 };
/** Where the wall across the track from the temple has fallen in, a car's way out into the trees: from and to along it. */
const BREACH = [6, 14.5];
/** The temple's steps, each `TALL` high and `DEEP` back from the one below, and the ground they start from, below the court's. */
const [TIERS, TALL, DEEP] = [5, 2.15, 1.9];
/** The stairs cut into it on either side of the face, up to its third step: from and to across. */
const STAIR = [5.2, 7.3];

/** The colour of the ruins' stone at a point of them, `y` over the court. */
const stoneAt = (out, x, y, z, ny) => oldStone(out, x, y, z, ny, y + 0.2);
/** The same for a stem, whose colour is asked for with the whole of the way it faces. */
const stoneStem = (out, x, y, z, normal) => stoneAt(out, x, y, z, normal[1]);
/** And of what is never lit: the joints behind the blocks and the dark of a doorway. */
const joint = out => out.copy(toneOf('#4a4638'));
const night = out => out.copy(toneOf('#17150f'));

export function* ruinsSlices(kit) {
  const { court } = kit.land;
  const rotation = Math.atan2(-court.dz, court.dx);
  yield* kit.stand(
    'ruins',
    function* (group, obstacles) {
      group.position.set(court.x, terrainHeight(court.x, court.z), court.z);
      group.rotation.y = rotation;
      group.updateMatrixWorld(true);
      const world = localFrame(0, 0, rotation);
      const out = (x, z) => {
        const p = world(x, z);
        return { x: court.x + p.x, z: court.z + p.z };
      };
      const floor = (x, z) => {
        const p = out(x, z);
        return terrainHeight(p.x, p.z) - group.position.y;
      };
      const wall = (ax, az, bx, bz, radius) => {
        const [a, b] = [out(ax, az), out(bx, bz)];
        obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius });
      };
      const block = (x, z, halfX, halfZ) => obstacles.push({ ...out(x, z), halfX, halfZ, rotation, radius: 0 });
      const random = createRandom(8209);
      const craft = new Craft();
      yield* walls(craft, { random, floor, wall, court });
      yield 'ruins';
      yield* temple(craft, { random, floor });
      block(0, (TEMPLE.front + TEMPLE.back) / 2, TEMPLE.half, (TEMPLE.back - TEMPLE.front) / 2);
      yield 'ruins';
      yield* craft.takeSlices(
        yield* stoneFace(),
        new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 1.5, TEMPLE.front + 1.1),
      );
      block(0, TEMPLE.front - 0.5, 4.7, 1.6);
      yield 'ruins';
      pavement(craft, { random, floor });
      yield 'ruins';
      const mesh = new THREE.Mesh(yield* craft.geometrySlices(), rockMaterial);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    },
    { sight: 420 },
  );
}

/**
 * A wall of blocks from (ax, az) to (bx, bz), `thick` through, as high as `high(t)` has it along the way: a
 * broad course at its foot, courses of uneven height over it, none of whose joints meet, and a coping
 * where it still stands to its full height. Moss lies over the top of it and hangs down both sides.
 */
function run(craft, { random, floor }, [ax, az], [bx, bz], thick, high) {
  const length = Math.hypot(bx - ax, bz - az);
  const turn = Math.atan2(-(bz - az), bx - ax);
  const across = [(bz - az) / length, 0, -(bx - ax) / length];
  const spot = t => [lerp(ax, bx, t), lerp(az, bz, t)];
  const courses = [0.66, 1.08, 0.94, 1.1, 0.42];
  let under = -0.3;
  courses.forEach((tall, row) => {
    const deep = thick + [0.4, 0, 0, 0, 0.36][row];
    let at = row % 2 ? -0.7 : 0;
    while (at < length - 0.3) {
      const long = (row === 0 ? 1.9 : 1.3) + random() * 1.5;
      const [from, to] = [Math.max(0, at), Math.min(length, at + long)];
      at += long;
      const t = (from + to) / 2 / length;
      if (high(t) < under + tall * 0.6 || to - from < 0.35) continue;
      const [x, z] = spot(t);
      const y = floor(x, z) + under;
      // Loose where nothing holds it down any more.
      const bare = high(t) < under + tall + courses[Math.min(4, row + 1)] * 0.6;
      const loose = bare && row > 1 ? 1 : 0.25;
      const slip = (random() - 0.5) * 0.14 * (1 + loose);
      const w = to - from - 0.03;
      craft.block(
        {
          x: x + across[0] * slip,
          y: y + tall / 2,
          z: z + across[2] * slip,
          ry: turn + (random() - 0.5) * 0.09 * loose,
          rz: (random() - 0.5) * 0.07 * loose,
        },
        w,
        tall - 0.025,
        deep + (random() - 0.5) * 0.1,
        stoneAt,
        random,
        { worn: bare ? 0.17 : 0.1, skip: ['-y'] },
      );
      if (!bare || random() < 0.2) continue;
      const share = 0.5 / length;
      const [start, end] = [spot(from / length + share * 0.4), spot(to / length - share * 0.4)];
      const top = y + tall - 0.02;
      const face = random() < 0.5 ? 1 : -1;
      const edge = ([px, pz]) => [px + across[0] * (deep / 2) * face, top, pz + across[2] * (deep / 2) * face];
      craft.drape(edge(start), edge(end), [across[0] * face, 0, across[2] * face], {
        back: deep * 0.94,
        hang: 0.3 + random() * 0.6,
        far: 0.25 + random() * 0.6,
        random,
      });
      if (random() < 0.24) craft.fern([x, top, z], 0.6 + random() * 0.5, random, { count: 6, pairs: 4 });
      else if (random() < 0.3 && under > 1)
        craft.creeper(edge(start), edge(end), [across[0] * face, 0, across[2] * face], { hang: under + 0.4, random });
    }
    under += tall;
  });
}

/** The walls round the court, with a gate at either end of it, a breach across from the temple, and the pillars at the gates. */
function* walls(craft, look) {
  const { random, floor, wall, court } = look;
  const { halfAlong, halfAcross } = court;
  const broken = seed => t => 0.9 + 3.4 * smoothstep(valueNoise(t * 5 + seed, seed, 8219), 0.2, 0.7);
  const lay = (a, b, seed) => {
    run(craft, look, a, b, 1.25, broken(seed));
    wall(...a, ...b, 0.75);
  };
  const [w, d] = [halfAlong, halfAcross];
  for (const side of [-1, 1]) {
    lay([side * w, side * GATE * 0.5 + side * 0.6], [side * w, side * d], 3 + side);
    yield 'ruins';
    lay([side * w, -side * GATE * 0.5 - side * 0.6], [side * w, -side * d], 8 + side);
    yield 'ruins';
    lay([side * w, d], [side * TEMPLE.half, d], 13 + side);
    yield 'ruins';
  }
  lay([-w, -d], [BREACH[0], -d], 21);
  yield 'ruins';
  lay([BREACH[1], -d], [w, -d], 23);
  yield 'ruins';
  // The pillars, one of them broken off short, each other one with a stone cat sitting on it.
  let k = 0;
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const [x, z] = [end * w, side * (GATE / 2 + 0.75)];
      const y = floor(x, z) - 0.3;
      const whole = k !== 2;
      craft.block({ x, y: y + 0.32, z }, 2.05, 0.64, 2.05, stoneAt, random, { worn: 0.12, skip: ['-y'] });
      craft.block({ x, y: y + 0.8, z }, 1.72, 0.34, 1.72, stoneAt, random, { worn: 0.12, skip: ['-y'] });
      let top = y + 0.96;
      for (const tall of whole ? [1.3, 1.02, 1.34, 1.02] : [1.05, 0.95]) {
        craft.block(
          { x, y: top + tall / 2, z, ry: (random() - 0.5) * 0.07 },
          1.42,
          tall - 0.03,
          1.42,
          stoneAt,
          random,
          {
            worn: 0.13,
          },
        );
        top += tall;
      }
      const drape = (half, high, hang) => {
        for (const [ox, oz] of [
          [-end, 0],
          [0, -side],
        ]) {
          const at = by => [x + ox * half + Math.abs(oz) * by * half, high, z + oz * half + Math.abs(ox) * by * half];
          craft.drape(at(-0.85), at(0.8), [ox, 0, oz], { back: 0.7, hang: hang * (0.7 + random() * 0.6), random });
        }
      };
      if (whole) {
        craft.block({ x, y: top + 0.14, z }, 1.72, 0.28, 1.72, stoneAt, random, { worn: 0.1 });
        craft.block({ x, y: top + 0.44, z }, 2.08, 0.36, 2.08, stoneAt, random, { worn: 0.12 });
        drape(1.04, top + 0.6, 0.7);
        yield 'ruins';
        cat(craft, x, top + 0.6, z, end * (Math.PI / 2));
        yield 'ruins';
        if (k)
          craft.creeper([x - end * 0.8, top + 0.1, z - 0.7], [x - end * 0.8, top + 0.1, z + 0.7], [-end, 0, 0], {
            hang: 3.4,
            random,
          });
      } else {
        craft.block({ x: x + 0.1, y: top + 0.3, z, rz: 0.13, ry: 0.2 }, 1.36, 0.75, 1.4, stoneAt, random, {
          worn: 0.3,
        });
        drape(0.72, top + 0.62, 0.8);
        craft.fern([x, top + 0.62, z], 1, random, { count: 8 });
      }
      wall(x, z, x, z + side * 0.1, 1);
      k++;
    }
  }
  // What has come down off them, lying up against the foot of the wall.
  for (let i = 0; i < 9; i++) {
    const [x, z] = [lerp(-w + 3, BREACH[0] - 2, random()), -d + 1.1 + random() * 0.5];
    const size = 0.8 + random() * 0.6;
    const y = floor(x, z) + 0.2;
    craft.block(
      { x, y, z, ry: random() * 3, rx: (random() - 0.5) * 0.7, rz: (random() - 0.5) * 0.5 },
      size,
      0.72,
      0.85,
      stoneAt,
      random,
      { worn: 0.17 },
    );
    if (i % 2) craft.fern([x + 0.5, y - 0.25, z + 0.4], 0.8, random, { count: 6, pairs: 4 });
  }
}

/** A cat sitting bolt upright, cut from one block and worn round by the rain, looking the way `turn` says. */
function cat(craft, x, y, z, turn) {
  const at = localFrame(x, z, turn);
  const spot = (lx, ly, lz) => {
    const p = at(lx, lz);
    return [p.x, y + ly, p.z];
  };
  const lump = (place, radii, rx = 0, detail = 1) =>
    craft.egg(spot(...place), radii, stoneAt, { turn: [rx, turn, 0], detail });
  // The block it was cut from, its haunches, its back and its chest.
  craft.block({ x, y: y + 0.12, z, ry: turn }, 1.05, 0.26, 1.45, stoneAt, createRandom(8263), {
    worn: 0.09,
    skip: ['-y'],
  });
  lump([0, 0.68, -0.28], [0.46, 0.46, 0.44]);
  lump([0, 0.98, -0.02], [0.37, 0.62, 0.36], -0.28, 2);
  for (const side of [-1, 1]) {
    lump([side * 0.34, 0.5, -0.14], [0.2, 0.3, 0.38]);
    const leg = [
      [0.95, 0.26, 0.16],
      [0.6, 0.38, 0.13],
      [0.3, 0.44, 0.13],
    ].map(([ly, lz, r]) => [...spot(side * 0.19, ly, lz), r]);
    craft.tube(leg, 6, stoneStem);
    lump([side * 0.19, 0.3, 0.54], [0.14, 0.09, 0.19]);
    // Its ears, up and a little out.
    craft.tube(
      [
        [...spot(side * 0.22, 1.98, 0.14), 0.14],
        [...spot(side * 0.28, 2.32, 0.12), 0.02],
      ],
      4,
      stoneStem,
      { squash: 0.6 },
    );
  }
  lump([0, 1.72, 0.18], [0.41, 0.36, 0.38], 0, 2);
  lump([0, 1.6, 0.5], [0.22, 0.16, 0.18]);
}

/**
 * The temple: five steps, each on a broad foot and under a cornice that stands out, with stairs cut into them on
 * either side of the face, a shrine with a dark doorway on the top one, and a tree grown over it all.
 */
function* temple(craft, { random, floor }) {
  const y0 = floor(0, TEMPLE.front) - 0.5;
  const frontAt = k => TEMPLE.front + k * DEEP;
  const out = { front: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0] };
  for (let k = 0; k < TIERS; k++) {
    const half = TEMPLE.half - k * 2.1;
    const [front, back] = [frontAt(k), TEMPLE.back - k * 1.6];
    const y = y0 + k * TALL;
    // Behind the blocks, dark in the joints, and open where the stairs go through.
    const stairs = k < 3;
    const spans = stairs
      ? [
          [-half + 0.3, -STAIR[1]],
          [-STAIR[0], STAIR[0]],
          [STAIR[1], half - 0.3],
        ]
      : [[-half + 0.3, half - 0.3]];
    for (const [from, to] of spans)
      craft.block(
        { x: (from + to) / 2, y: y + TALL / 2, z: (front + back) / 2 + 0.1 },
        to - from,
        TALL - 0.06,
        back - front - 0.5,
        k < TIERS - 1 ? joint : stoneAt,
        random,
        { worn: 0.02, skip: ['-y', '+z'] },
      );
    // The terrace over it, paved.
    if (k < TIERS)
      craft.block(
        { x: 0, y: y + TALL - 0.07, z: (front + back) / 2 + 0.5 },
        stairs ? STAIR[0] * 2 : half * 2 - 1,
        0.12,
        back - front - 1.2,
        stoneAt,
        random,
        { worn: 0.02, skip: ['-y', '-z', '+z', '-x', '+x'] },
      );
    const rows = [
      { from: 0, tall: 0.5, deep: 1.12, stands: 0.16, long: 1.7 },
      { from: 0.5, tall: 1.12, deep: 0.9, stands: 0, long: 1.6 },
      { from: 1.62, tall: 0.53, deep: 1.2, stands: 0.24, long: 1.9 },
    ];
    rows.forEach(({ from: low, tall, deep, stands, long: usual }, row) => {
      const lay = (ax, az, bx, bz, turn, [ox, , oz]) => {
        const length = Math.hypot(bx - ax, bz - az);
        for (let at = row % 2 ? -0.6 : 0; at < length - 0.2; ) {
          const long = usual * (0.75 + random() * 0.7);
          const [from, to] = [Math.max(0, at), Math.min(length, at + long)];
          at += long;
          // Here and there one has dropped out.
          if (to - from < 0.3 || (row && random() < 0.045)) continue;
          const t = (from + to) / 2 / length;
          const [x, z] = [lerp(ax, bx, t), lerp(az, bz, t)];
          const slip = (random() - 0.5) * 0.08 + stands + 0.45 - deep / 2;
          craft.block(
            { x: x + ox * slip, y: y + low + tall / 2, z: z + oz * slip, ry: turn + (random() - 0.5) * 0.03 },
            to - from - 0.03,
            tall - 0.025,
            deep,
            stoneAt,
            random,
            { worn: row === 2 ? 0.14 : 0.1, skip: ['-y', '+z'].slice(row === 2 ? 1 : 0, turn ? 1 : 2) },
          );
        }
      };
      const edge = front + 0.45;
      if (stairs) {
        lay(-half, edge, -STAIR[1], edge, 0, out.front);
        lay(-STAIR[0], edge, STAIR[0], edge, 0, out.front);
        lay(STAIR[1], edge, half, edge, 0, out.front);
      } else lay(-half, edge, half, edge, 0, out.front);
      lay(-half + 0.45, front + 0.5, -half + 0.45, back, Math.PI / 2, out.left);
      lay(half - 0.45, front + 0.5, half - 0.45, back, Math.PI / 2, out.right);
    });
    yield 'ruins';
    // Moss over the edge of every step, and ferns and creepers where there is more of it.
    const top = y + TALL - 0.02;
    for (let x = -half; x < half - 0.6; ) {
      const long = 0.9 + random() * 2.2;
      const to = Math.min(half, x + long);
      const middle = Math.abs((x + to) / 2);
      const open = stairs && middle > STAIR[0] - 0.5 && middle < STAIR[1] + 0.5;
      if (!open && random() < 0.7) {
        const [from, end] = [x, to].map(at => [at, top, front - 0.24]);
        craft.drape(from, end, out.front, {
          back: 0.9 + random() * 0.8,
          hang: 0.35 + random() * 0.75,
          random,
          thick: 0.13,
        });
        if (random() < 0.4)
          craft.fern([middle * Math.sign(x + to), top, front + 0.3], 0.8 + random() * 0.6, random, {
            count: 7,
            pairs: 4,
            lean: [0, -0.5],
          });
        yield 'ruins';
        if (random() < 0.34) craft.creeper(from, end, out.front, { hang: 1.9, random, size: 0.27, every: 0.38 });
      }
      x = to + random() * 0.5;
    }
    for (const side of [-1, 1])
      for (let z = front; z < back - 3; z += 2.4 + random() * 2.5)
        craft.drape([side * (half + 0.24), top, z], [side * (half + 0.24), top, z + 1.4 + random()], [side, 0, 0], {
          back: 1,
          hang: 0.4 + random() * 0.7,
          random,
        });
    yield 'ruins';
  }
  // The stairs, worn hollow, each tread running back under the next.
  const count = 18;
  for (const side of [-1, 1])
    for (let i = 0; i < count; i++) {
      const rise = (TALL * 3) / count;
      const middle = ((STAIR[0] + STAIR[1]) / 2) * side;
      if (random() < 0.06) continue;
      const z = TEMPLE.front - 0.15 + ((i * rise) / TALL) * DEEP;
      craft.block(
        { x: middle + (random() - 0.5) * 0.06, y: y0 + (i + 0.5) * rise, z: z + 0.7, ry: (random() - 0.5) * 0.03 },
        STAIR[1] - STAIR[0] - 0.06,
        rise,
        1.4,
        stoneAt,
        random,
        { worn: 0.1, skip: ['-y', '+z', '-x', '+x'] },
      );
      if (i % 5 === 2)
        craft.drape(
          [middle - 0.9, y0 + (i + 1) * rise, z],
          [middle + random() * 0.8, y0 + (i + 1) * rise, z],
          out.front,
          { back: 0.35, hang: 0.25, random },
        );
    }
  // The blocks the face stands on.
  for (const [x, long] of [
    [-3.2, 2.9],
    [-0.15, 3.15],
    [3.1, 3],
  ])
    craft.block({ x, y: y0 + 0.95, z: TEMPLE.front - 0.5 }, long, 1.35, 3, stoneAt, random, {
      worn: 0.16,
      skip: ['-y'],
    });
  yield 'ruins';

  // The shrine on the top step, with a doorway into the dark.
  const top = y0 + TIERS * TALL;
  const z = TEMPLE.front + TIERS * DEEP + 1.6;
  craft.block({ x: 0, y: top + 1.5, z: z + 0.9 }, 5.1, 3, 3.6, joint, random, { worn: 0.05, skip: ['-y'] });
  for (const side of [-1, 1]) {
    for (let row = 0; row < 4; row++) {
      const long = 1.55 + (row % 2) * 0.22;
      craft.block(
        { x: side * (2.8 - long / 2), y: top + row * 0.72 + 0.36, z: z - 0.9 },
        long,
        0.7,
        0.8,
        stoneAt,
        random,
        { skip: ['-y'] },
      );
      for (const back of [0.4, 2])
        craft.block(
          { x: side * 2.6, y: top + row * 0.72 + 0.36, z: z + back + (row % 2) * 0.2 },
          0.8,
          0.7,
          1.55,
          stoneAt,
          random,
          { skip: ['-y'] },
        );
    }
    craft.block({ x: side * 1.15, y: top + 1.1, z: z - 1.45 }, 0.5, 2.2, 0.55, stoneAt, random, {
      worn: 0.1,
      skip: ['-y'],
    });
  }
  craft.block({ x: 0, y: top + 1.05, z: z - 1.02 }, 1.9, 2.1, 0.2, night, random, { worn: 0.02 });
  craft.block({ x: 0, y: top + 2.45, z: z - 1.4 }, 3.2, 0.5, 0.75, stoneAt, random, { worn: 0.12 });
  craft.block({ x: 0, y: top + 3.05, z: z + 0.6 }, 6.4, 0.42, 4.7, stoneAt, random, { worn: 0.14 });
  craft.block({ x: 0.1, y: top + 3.45, z: z + 0.7 }, 5.2, 0.42, 3.7, stoneAt, random, { worn: 0.16 });
  for (let x = -3.2; x < 2.4; x += 1.7)
    craft.drape([x, top + 3.26, z - 1.75], [x + 1.4 + random(), top + 3.26, z - 1.75], out.front, {
      back: 0.8,
      hang: 0.6 + random() * 0.6,
      random,
    });
  yield 'ruins';
  yield* roots(craft, { random, y0, top, z });
}

/** The roots of the tree on the temple, poured down over its steps and into the ground, dividing as they go. */
function* roots(craft, { random, y0, top, z }) {
  const bark = (out, x, y, pz, normal, i, turn) => {
    const ridge = Math.abs(Math.sin(turn * Math.PI * 4 + i * 0.35));
    out.copy(toneOf('#a2927a')).lerp(toneOf('#6f6250'), ridge * 0.35 + valueNoise(x * 2, y * 1.4, 8269) * 0.4);
    return out.lerp(toneOf('#6d8a3c'), smoothstep(normal[1], 0.55, 0.95) * 0.75);
  };
  const lay = (points, thick, thin, sides = 7) => {
    const path = new THREE.CatmullRomCurve3(
      points.map(p => new THREE.Vector3(...p)),
      false,
      'centripetal',
    );
    const steps = points.length * 3;
    const along = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      return [
        ...path.getPoint(t).toArray(),
        lerp(thick, thin, t ** 0.8) * (0.86 + valueNoise(i * 0.8, thick * 40, 8273) * 0.3),
      ];
    });
    craft.tube(along, sides, bark, { swell: (i, turn) => 0.13 * Math.sin(turn * Math.PI * 6 + i * 0.4) });
  };
  for (const [side, spread, reach, thick] of [
    [-1, 1.7, 5, 0.46],
    [-1, 3.6, 5, 0.36],
    [-1, 6.4, 4, 0.42],
    [1, 2.2, 5, 0.4],
    [1, 4.9, 5, 0.5],
    [1, 7.4, 4, 0.36],
    [1, 9.6, 5, 0.3],
  ]) {
    const points = [
      [1.5 + side * 0.3, top + 4.1, z + 1.4],
      [1.5 + side * (0.8 + spread * 0.12), top + 3.75, z - 0.6],
      [1.5 + side * (1 + spread * 0.18), top + 3.3, z - 2],
      [1.5 + side * (1.2 + spread * 0.2), top + 1.4, z - 1.95],
      [1.5 + side * (1.3 + spread * 0.24), top + 0.25, z - 2.2],
    ];
    const splits = [];
    for (let k = TIERS; k > TIERS - reach; k--) {
      const t = (TIERS - k + 1) / reach;
      const x = 1.5 + side * lerp(1.4, spread + 1.2, t ** 0.9) + (random() - 0.5) * 0.9;
      const edge = TEMPLE.front + (k - 1) * DEEP - 0.3;
      const high = y0 + k * TALL;
      points.push([x - side * 0.3, high + 0.12, edge + 0.9], [x, high - 0.02, edge - 0.05]);
      points.push(
        [x + (random() - 0.5) * 0.3, high - TALL * 0.5, edge - 0.08],
        [x + side * 0.12, high - TALL + 0.3, edge - 0.12],
      );
      splits.push([
        [x, high + 0.02, edge + 0.3],
        [x - side * 0.5, high - 0.1, edge - 0.03],
        [x - side * (0.7 + random() * 0.6), high - TALL * 0.6, edge],
        [x - side * (0.8 + random() * 0.9), high - TALL + 0.05, edge - 0.15],
      ]);
    }
    const last = points.at(-1);
    points.push([last[0], last[1] - 0.8, last[2] - 0.25]);
    lay(points, thick, thick * 0.55);
    yield 'ruins';
    for (const split of splits.slice(1)) if (random() < 0.7) lay(split, thick * 0.42, 0.07, 5);
  }
}

/** Where the tree on the temple's top stands in the world, for it to be drawn with the rest. */
export function templeTree(land) {
  const { court } = land;
  const { x, z } = localFrame(court.x, court.z, Math.atan2(-court.dz, court.dx))(1.5, TEMPLE.front + 11.6);
  return { x, z, y: terrainHeight(court.x, court.z) - 0.5 + TIERS * TALL + 3.1 };
}

/** The court's floor, but for the way through it: flagstones of all shapes, worn round at their edges and a good few of them gone. */
function pavement(craft, { random, floor }) {
  const STEP = 1.75;
  const corner = (i, j) => {
    const [x, z] = [i * STEP, j * STEP];
    return [
      x + (valueNoise(i * 7.3, j * 3.1, 8231) - 0.5) * 1.05,
      z + (valueNoise(i * 3.7, j * 5.9, 8233) - 0.5) * 1.05,
    ];
  };
  for (let i = -13; i < 13; i++) {
    for (let j = -11; j < 7; j++) {
      const [x, z] = [(i + 0.5) * STEP, (j + 0.5) * STEP];
      const patch = valueNoise(x / 6 + 3, z / 6, 8231);
      if (
        Math.abs(x) > 22.4 ||
        Math.abs(z) < 3.7 ||
        z > TEMPLE.front - 2.6 ||
        z < -19.4 ||
        patch + smoothstep(Math.abs(x), 12, 24) * 0.1 > 0.56 ||
        random() < 0.2
      )
        continue;
      const ring = [corner(i, j), corner(i, j + 1), corner(i + 1, j + 1), corner(i + 1, j)];
      const middle = [0, 1].map(k => (ring[0][k] + ring[1][k] + ring[2][k] + ring[3][k]) / 4);
      const [lift, tilt, lean] = [0.05 + random() * 0.05, (random() - 0.5) * 0.04, (random() - 0.5) * 0.04];
      const tone = 0.74 + random() * 0.2;
      const point = (k, inset, high) => {
        const [px, pz] = [0, 1].map(c => lerp(ring[k % 4][c], middle[c], inset));
        const y = floor(px, pz) + high + (px - middle[0]) * tilt + (pz - middle[1]) * lean;
        const own = oldStone(new THREE.Color(), px * 1.3, y, pz, 0.2, 2, { moss: 1.1, seed: 11 }).multiplyScalar(tone);
        // Moss comes in from the joints.
        own.lerp(toneOf('#6f8a3e'), clamp((high < 0.02 ? 0.8 : 0.16) + smoothstep(patch, 0.4, 0.6) * 0.4, 0, 0.9));
        const [ox, oz] = [px - middle[0], pz - middle[1]];
        const flat = high < 0.02 ? 1.1 : 0.12;
        const long = Math.hypot(ox * flat, 1, oz * flat);
        return { at: [px, y, pz], out: [(ox * flat) / long, 1 / long, (oz * flat) / long], tone: own };
      };
      const [top, foot] = [0, 1, 2, 3].reduce(
        ([a, b], k) => [
          [...a, point(k, 0.13 + ((((k * 7 + i * 3 + j * 5) % 4) + 4) % 4) * 0.04, lift)],
          [...b, point(k, 0.05, -0.02)],
        ],
        [[], []],
      );
      craft.corners(top[0], top[1], top[2]);
      craft.corners(top[0], top[2], top[3]);
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        craft.corners(top[k], foot[k], top[n]);
        craft.corners(top[n], foot[k], foot[n]);
      }
      if (random() < 0.07)
        craft.fern([ring[0][0], floor(...ring[0]), ring[0][1]], 0.4 + random() * 0.3, random, { count: 6, pairs: 3 });
    }
  }
}

/**
 * The stone face, 8 m wide and 9 m high, looking along +z: closed eyes under a broad brow, a flat
 * nose and a wide mouth at rest, a band of beads over its forehead and long ears, cut as a sheet that
 * stands out as far as each of them does. It was cut from a wall of blocks, whose joints run through it.
 */
function* stoneFace() {
  const COLUMNS = 44;
  const ROWS = 54;
  /** A block of it is this many rows high and columns wide. */
  const [TALL_ROWS, WIDE_COLUMNS] = [13, 17];
  const [WIDE, HIGH] = [8.2, 9.4];
  const bump = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
  const ridge = (d, w) => Math.exp(-((d / w) ** 2));
  const depth = (x, y) => {
    const a = Math.abs(x);
    // The head itself, round to its sides, with its jaw drawn in.
    const jaw = lerp(2.55, 3.15, smoothstep(y, 0.3, 3.6));
    let d = 2.5 * Math.sqrt(Math.max(0, 1 - (a / (jaw + 0.35)) ** 2.6)) * smoothstep(y, -0.4, 1.1);
    // The brow, in one line over both eyes and down into the nose.
    const brow = 5.75 + 0.35 * Math.sin(Math.min(1, a / 2.6) * Math.PI) - 0.1 * a;
    d += 0.5 * ridge(y - brow, 0.27) * smoothstep(3, a, 2.2);
    d -= 0.85 * bump(a, y, 1.42, 4.85, 1.05, 0.62);
    // Lids closed over full eyes.
    d += 1.05 * bump(a, y, 1.42, 4.8, 0.8, 0.44);
    // The nose, broad at its foot.
    const nose = lerp(0.85, 0.34, smoothstep(y, 3.1, 5.4));
    d +=
      lerp(1.05, 0.35, smoothstep(y, 3.1, 5.6)) *
      ridge(x, nose) *
      smoothstep(y, 2.75, 3.15) *
      (1 - smoothstep(y, 5.4, 6));
    d += 0.35 * bump(a, y, 0.72, 3.25, 0.32, 0.3);
    // The mouth: full lips, turned up a little at the corners.
    const lips = 1.95 + 0.09 * a * a;
    const wide = 1 - smoothstep(a, 1.35, 1.9);
    d += 0.62 * ridge(y - lips - 0.3, 0.24) * wide + 0.6 * ridge(y - lips + 0.32, 0.27) * wide;
    d -= 0.36 * ridge(y - lips, 0.1) * wide;
    d += 0.4 * bump(x, y, 0, 0.75, 1, 0.45) + 0.25 * bump(a, y, 2, 3.1, 0.8, 0.8);
    // The band round its head, and what stands over it.
    const band = smoothstep(y, 6.5, 6.62) * (1 - smoothstep(y, 7.25, 7.37));
    d += band * (0.5 + 0.22 * Math.abs(Math.sin(x * 2.6)));
    d += smoothstep(y, 7.37, 7.5) * (0.25 + 0.2 * Math.abs(Math.cos(x * 1.5)));
    // Long ears at its sides.
    if (a > 3) d = Math.max(d, 0.95 * (1 - smoothstep(Math.abs(y - 4.2), 1.6, 2)) * (1 - smoothstep(a, 3.75, 3.95)));
    // And the block behind it, that it was cut from.
    return Math.max(d, 0.25);
  };
  /** The lines cut into it: where the lids meet, round the eyes, under the brow and between the lips. */
  const cutLine = (x, y) => {
    const a = Math.abs(x);
    const eye = 1 - smoothstep(Math.abs(a - 1.42), 0.8, 1.05);
    const bow = 0.16 * (a - 1.42) ** 2;
    return Math.max(
      ridge(y - 4.55 - bow, 0.12) * eye,
      0.8 * ridge(y - 5.32 + bow * 1.6, 0.14) * eye,
      ridge(y - 1.95 - 0.09 * a * a, 0.13) * (1 - smoothstep(a, 1.5, 1.9)),
      0.7 * ridge(y - 6.5, 0.1),
    );
  };
  const joints = new Set();
  const grid = [];
  for (let j = 0; j <= ROWS; j++) {
    grid.push(
      Array.from({ length: COLUMNS + 1 }, (_, i) => {
        const [x, y] = [(i / COLUMNS - 0.5) * WIDE, (j / ROWS) * HIGH];
        const rim = i === 0 || i === COLUMNS || j === ROWS;
        const course = Math.floor(j / TALL_ROWS);
        const cut = j % TALL_ROWS === 0 || (i + (course % 2) * 8) % WIDE_COLUMNS === 0;
        const block = Math.floor((i + (course % 2) * 8) / WIDE_COLUMNS);
        const slip = (valueNoise(block * 3.1 + 0.5, course * 5.3 + 0.5, 8239) - 0.5) * 0.1 - (cut ? 0.06 : 0);
        joints.add(cut && !rim ? `${i} ${j}` : '');
        const worn = (valueNoise(x * 1.7 + 5, y * 1.7, 8237) - 0.5) * 0.16;
        return [x, y - 0.8, rim ? -1.5 : depth(x, y) + worn + slip];
      }),
    );
    if (j % 8 === 0) yield 'face';
  }
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  const [shade, moss] = [toneOf('#5a5342'), toneOf('#728e3e')];
  const [e, f] = [new THREE.Vector3(), new THREE.Vector3()];
  const triangle = (a, b, c) => {
    e.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    f.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    e.cross(f).normalize();
    for (const [x, y, z] of [a, b, c]) {
      // Darker the deeper it is cut, streaked where the rain runs down, and moss on whatever faces up.
      const high = y + 0.8;
      const around = (depth(x + 0.5, high) + depth(x - 0.5, high) + depth(x, high + 0.5) + depth(x, high - 0.5)) / 4;
      const cut = clamp((around - z) * 1.5, 0, 0.7);
      oldStone(color, x * 1.2, y, 3, 0, high + 1.2, { moss: 0.25, seed: 31 });
      const joint = joints.has(`${Math.round((x / WIDE + 0.5) * COLUMNS)} ${Math.round((high / HIGH) * ROWS)}`);
      color.lerp(shade, Math.max(cut, cutLine(x, high) * 0.95, joint ? 0.4 : 0));
      const patch = valueNoise(x * 0.9 + 7, y * 0.8, 8251);
      const grown = smoothstep(e.y + patch * 0.5, 0.95, 1.2) * 0.8 + smoothstep(high + patch * 1.6, 9, 9.9) * 0.85;
      color.lerp(moss, clamp(grown, 0, 0.9));
      colors.push(color.r, color.g, color.b);
    }
    positions.push(...a, ...b, ...c);
  };
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLUMNS; i++) {
      const [a, b, c, d] = [grid[j][i], grid[j][i + 1], grid[j + 1][i], grid[j + 1][i + 1]];
      triangle(a, b, c);
      triangle(c, b, d);
    }
    yield 'face';
    if (j % 8 === 0) yield 'face';
  }
  return yield* softenRockSlices(triangleGeometry(positions, colors), 48);
}
