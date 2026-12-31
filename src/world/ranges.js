// The far ranges: mountains standing round the whole world, out beyond its last ground, one range
// behind another, too far off ever to be reached. They go round the square everything else lies in
// and round the far lands beyond it, and stop at the sea in the east. Each is a long ridge with
// summits, shoulders and saddles of its own, with woods at its foot, rock above and snow on the
// highest. Round the valley each stands a little over the skyline of the valley's own mountains,
// which end at the edge of the ground, so its summits show over them and in the gaps between them
// and its saddles do not; round a far land, which looks at it from close by, it stays low.
//
// They are one shape, drawn after the sky and in front of it. The sky is a dome a little short of
// the end of the camera's view, and the ranges are mostly far beyond both, so each corner of them
// is given a depth of its own: its true one close by, and further off a depth that goes on growing
// with the distance but never reaches the dome, so the ground hides the ranges, each hides the
// ones behind it and none is cut off. The haze takes them a range at a time, as if each stood a
// few hundred metres behind the last, and wholly at their feet, and the sky shows through each a
// little more than through the one before, so a range rises out of the haze and the next stands
// paler behind it in any light. In rain and snow they fade into the sky and are left out.
import * as THREE from 'three';
import { clamp, createRandom, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { FAR_LANDS, SETTLED } from './farlands.js';
import { BORDER } from './landsite.js';
import { coastAt } from './layout.js';
import { softenRock } from './rocks.js';
import { haze } from './sight.js';
import { terrainHeight } from './terrain.js';

/** The northwoods' own range stands inside this circle (see ROUND in landmarks/northwoods-range.js), which the ranges go round too. */
export const NORTH_RANGE = { x: 800, z: -2560, radius: 1230 };

/**
 * Each range, from the nearest: how far `out` from the land its crest runs, give or take `wander`;
 * how far apart its corners are along it (`step`) and its summits (`apart`, least and most); and
 * how high it stands. Round the valley and its lands a range stands over their own skyline as that
 * is seen from the middle of the valley: `lift` times as steep a look up, and `add` more (a rise
 * over a run). Round a far land, which is low and looks out at it from close by, it stands `base`
 * metres and `high` times the height of that land's edge. Either is evened out over `even` metres
 * along the range, is reached by its highest summits, and its lowest saddles come to `low` of it,
 * out of sight behind what stands before them. It is no wider from crest to foot than `wide`, so
 * each keeps clear of the one before it, and snow lies on the `snowy` share of it that is highest.
 * Against the sky it `shows` this much of itself, the sky behind making up the rest.
 */
export const RANGES = [
  {
    out: 520,
    wander: 150,
    step: 58,
    apart: [420, 1000],
    lift: 1.08,
    add: 0.045,
    base: 0,
    high: 1.6,
    low: 0.72,
    even: 300,
    wide: 600,
    snowy: 0.06,
    shows: 0.78,
    seed: 9311,
  },
  {
    out: 2300,
    wander: 400,
    step: 95,
    apart: [650, 1600],
    lift: 1.08,
    add: 0.125,
    base: 100,
    high: 2.8,
    low: 0.7,
    even: 600,
    wide: 1000,
    snowy: 0.2,
    shows: 0.6,
    seed: 9323,
  },
  {
    out: 4600,
    wander: 700,
    step: 150,
    apart: [950, 2400],
    lift: 1.08,
    add: 0.18,
    base: 200,
    high: 4.4,
    low: 0.7,
    even: 1000,
    wide: 1300,
    snowy: 0.4,
    shows: 0.45,
    seed: 9337,
  },
];

/** The ranges are left out in haze this thick or thicker: rain and snow, which hide them anyway. */
const HIDDEN = 0.0026;

/** Every range goes on down into the haze as far as this, well under any ground. */
const FOOT = -160;

/**
 * A point's depth is its own out to KEPT metres from the camera, and from there on grows towards
 * SKY, just short of the sky's dome (see DOME_RADIUS in sky.js), which hides whatever is deeper.
 */
const KEPT = 1500;
const SKY = 1820;

const SNOW = new THREE.Color('#f1f4f8');
const ROCK = [new THREE.Color('#5f667c'), new THREE.Color('#757789')];
const WOODS = new THREE.Color('#44564b');

/** The snow begins this much lower for every metre further north, and higher further south. */
const SNOW_TILT = 0.06;
/** But however far north, never lower than this. */
const SNOW_LOWEST = 310;

/** The valley's middle looks out from this high, about its floor. */
const EYE = 60;

/** Just inside the square's edge, where its ground is read. */
const INSIDE = BORDER - 3;

/**
 * The pieces of land the ranges stand round: the square, each far land's own ground and the
 * northwoods' range. Each gives how high its ground stands at a point of its edge.
 */
function pieces() {
  const within = v => clamp(v, -INSIDE, INSIDE);
  return [
    { x0: -BORDER, x1: BORDER, z0: -BORDER, z1: BORDER, height: (x, z) => terrainHeight(within(x), within(z)) },
    ...FAR_LANDS.map(land => ({ ...land.box, height: (x, z) => land.lie(x, z) })),
    { ...NORTH_RANGE, height: () => 240 },
  ];
}

/** The point of a piece of land nearest (x, z), and how far off it is: nothing, on the piece. */
function nearestOf(piece, x, z) {
  if (piece.radius) {
    const d = Math.hypot(x - piece.x, z - piece.z) || 1;
    const k = Math.min(1, piece.radius / d);
    return {
      piece,
      distance: Math.max(0, d - piece.radius),
      x: piece.x + (x - piece.x) * k,
      z: piece.z + (z - piece.z) * k,
    };
  }
  const [nx, nz] = [clamp(x, piece.x0, piece.x1), clamp(z, piece.z0, piece.z1)];
  return { piece, distance: Math.hypot(x - nx, z - nz), x: nx, z: nz };
}

/** The point of all the land nearest (x, z). */
function nearestLand(x, z, land) {
  let best = null;
  for (const piece of land) {
    const near = nearestOf(piece, x, z);
    if (!best || near.distance < best.distance) best = near;
  }
  return best;
}

/**
 * How steeply the valley's middle looks up at the skyline of its own ground, as a rise over a run,
 * by the direction (dx, dz) looked in: the highest of the ground out to the square's edge, evened
 * out over a dozen degrees either way so that a range does not copy every notch of it.
 */
function skylineFromMiddle() {
  const AROUND = 360;
  const SPREAD = 12;
  const raw = Array.from({ length: AROUND }, (_, i) => {
    const a = (i / AROUND) * Math.PI * 2;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    let most = 0;
    for (let r = 500; Math.max(Math.abs(dx), Math.abs(dz)) * r < INSIDE; r += 25) {
      most = Math.max(most, (terrainHeight(dx * r, dz * r) - EYE) / r);
    }
    return most;
  });
  const even = raw.map((_, i) => {
    let [sum, weights] = [0, 0];
    for (let k = -SPREAD; k <= SPREAD; k++) {
      const weight = 1 - Math.abs(k) / (SPREAD + 1);
      sum += raw[(i + k + AROUND) % AROUND] * weight;
      weights += weight;
    }
    return sum / weights;
  });
  return (dx, dz) => {
    const at = ((Math.atan2(dz, dx) / (Math.PI * 2)) * AROUND + AROUND) % AROUND;
    const i = Math.floor(at);
    return lerp(even[i % AROUND], even[(i + 1) % AROUND], at - i);
  };
}

/** Where a range bends in close by a land that is looked out from towards it, it stands no higher than this. */
const LOW = 205;

/**
 * How much lower and more broken a range is at a point than it would be, from 0 to 1. Round the lands that
 * were there first it is as it always was; round those opened since it bends in close by them, and is looked at along
 * its crest from there, so that an even slope either side of it would be a pyramid on the skyline.
 */
function broken(x, z) {
  let nearest = Infinity;
  for (const { box, ...land } of FAR_LANDS)
    if (!SETTLED.some(({ id }) => id === land.id)) nearest = Math.min(nearest, nearestOf(box, x, z).distance);
  return 1 - smoothstep(nearest, 700, 1300);
}

let known = null;

/** How far a point is outside all the land the ranges stand round: nothing, on any of it. */
export function beyondLand(x, z) {
  known ??= pieces();
  return nearestLand(x, z, known).distance;
}

/**
 * The line a range's crest runs along: round the land at its distance from it, from the sea's
 * shore in the north round by the west to the shore in the south, a point every `step` metres,
 * its corners rounded off.
 */
function crestLine({ out, wander, step, seed }, land) {
  const AROUND = 720;
  const found = [];
  for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const want = out + wander * (fractalNoise(dx * 1.9 + 3.1, dz * 1.9 + 7.7, 3, seed) - 0.5) * 2;
    // From far out, inwards to where the land is that near.
    let r = 9600;
    while (r > 0 && nearestLand(dx * r, dz * r, land).distance > want) r -= 400;
    let [near, far] = [r, r + 400];
    for (let k = 0; k < 10; k++) {
      const middle = (near + far) / 2;
      if (nearestLand(dx * middle, dz * middle, land).distance > want) far = middle;
      else near = middle;
    }
    found.push({ x: dx * near, z: dz * near });
  }
  // The sea lies due east, where the angles begin and end: the line is what is left between.
  const ashore = found.filter(p => p.x < coastAt(p.z) - 40);
  // Laid out again at even steps along itself.
  const even = [ashore[0]];
  let left = step;
  for (let k = 0; k + 1 < ashore.length; k++) {
    const [p, q] = [ashore[k], ashore[k + 1]];
    const length = Math.hypot(q.x - p.x, q.z - p.z);
    let at = left;
    for (; at <= length; at += step) even.push({ x: lerp(p.x, q.x, at / length), z: lerp(p.z, q.z, at / length) });
    left = at - length;
  }
  let line = even;
  for (let pass = 0; pass < 2; pass++) {
    line = line.map((_, k) => {
      const some = line.slice(Math.max(0, k - 3), k + 4);
      return {
        x: some.reduce((sum, p) => sum + p.x, 0) / some.length,
        z: some.reduce((sum, p) => sum + p.z, 0) / some.length,
      };
    });
  }
  return line;
}

/**
 * How high a range stands along its crest, from 0 in its lowest saddles to 1 on its highest summit,
 * by the distance along it: summits at uneven distances, each with a long side and a short one,
 * some with a shoulder, and higher in some stretches of the range than in others.
 */
function skyline(length, [least, most], random, seed) {
  const summits = [];
  const reach = (least + most) / 2;
  for (let s = random() * least; s < length + most; s += least + random() * (most - least)) {
    const height = 0.55 + 0.45 * random() ** 1.3;
    summits.push({
      s,
      height,
      before: reach * (0.35 + random() * 0.75),
      after: reach * (0.35 + random() * 0.75),
      power: 0.75 + random() * 0.8,
    });
    // A shoulder part of the way down one side.
    if (random() < 0.55) {
      const side = random() < 0.5 ? -1 : 1;
      summits.push({
        s: s + side * reach * (0.28 + random() * 0.2),
        height: height * (0.55 + random() * 0.22),
        before: reach * (0.22 + random() * 0.2),
        after: reach * (0.22 + random() * 0.2),
        power: 0.9 + random() * 0.6,
      });
    }
  }
  return s => {
    let high = 0;
    for (const summit of summits) {
      const t = 1 - Math.abs(s - summit.s) / (s < summit.s ? summit.before : summit.after);
      if (t > 0) high = Math.max(high, summit.height * t ** summit.power);
    }
    const massif = 0.7 + 0.3 * smoothstep(fractalNoise(s / (most * 2.2), 3.7, 2, seed), 0.3, 0.7);
    // Small teeth and notches along the crest, more of them the higher it stands.
    const teeth = (fractalNoise(s / (least * 0.36), 9.1, 2, seed + 7) - 0.5) * 0.34 * high;
    return clamp(high * massif + teeth, 0, 1);
  };
}

/**
 * Builds the ranges into `scene`. Gives back `update()`, to be called every frame, and what was
 * built, for the tests: `crests`, each range's crest from the nearest range as points ({ x, y, z }),
 * and the `mesh`.
 */
export function buildRanges(scene) {
  const land = pieces();
  const looksUp = skylineFromMiddle();
  const positions = [];
  const colors = [];
  const rises = [];
  const shown = [];
  const [ab, ac, normal] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const tone = new THREE.Color();
  /**
   * A triangle, turned to face up and towards the land (`inward`). `chance` is its own share of
   * luck, between 0 and 1: which rock it is, how dark, and how low the snow comes on it, which
   * begins about `snow` metres up.
   */
  const face = (a, b, c, inward, chance, snow, shows) => {
    ab.set(b.x - a.x, b.y - a.y, b.z - a.z);
    ac.set(c.x - a.x, c.y - a.y, c.z - a.z);
    normal.crossVectors(ab, ac);
    if (normal.lengthSq() < 1) return;
    normal.normalize();
    if (normal.x * inward.x + normal.y * 0.4 + normal.z * inward.z < 0) {
      [b, c] = [c, b];
      normal.negate();
    }
    const y = (a.y + b.y + c.y) / 3;
    const rise = (a.rise + b.rise + c.rise) / 3;
    // Woods at the foot, rock above, and snow on what stands high and is not too steep.
    const line = Math.max(SNOW_LOWEST, snow + ((a.z + b.z + c.z) / 3) * SNOW_TILT + (chance - 0.5) * 0.16 * snow);
    tone
      .copy(WOODS)
      .lerp(ROCK[chance > 0.5 ? 1 : 0], smoothstep(rise, 0.1, 0.5))
      .multiplyScalar(0.92 + chance * 0.16)
      .lerp(SNOW, smoothstep(y, line, line + 0.09 * snow) * smoothstep(normal.y, 0.22, 0.48));
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z);
      colors.push(tone.r, tone.g, tone.b);
      rises.push(p.rise);
      shown.push(shows * p.fade);
    }
  };

  const built = RANGES.map(range => {
    const random = createRandom(range.seed);
    const line = crestLine(range, land);
    const count = line.length;
    const high = skyline(count * range.step, range.apart, random, range.seed);
    const nearest = line.map(p => nearestLand(p.x, p.z, land));
    // How high it would stand at each corner: over the valley's own skyline, or by a far land's edge.
    const stands = line.map((p, k) => {
      const near = nearest[k];
      if (near.piece !== land[0]) return range.base + range.high * clamp(near.piece.height(near.x, near.z), 60, 600);
      const reach = Math.hypot(p.x, p.z);
      return EYE + reach * (looksUp(p.x / reach, p.z / reach) * range.lift + range.add);
    });
    const window = Math.round(range.even / range.step);
    return line.map((p, k) => {
      const near = nearest[k];
      const inward = { x: (near.x - p.x) / near.distance, z: (near.z - p.z) / near.distance };
      const s = k * range.step;
      const some = stands.slice(Math.max(0, k - window), k + window + 1);
      const even = some.reduce((sum, one) => sum + one, 0) / some.length;
      // Down into the sea at the shore, and down to nothing at either end.
      const ends = smoothstep(Math.min(k, count - 1 - k) * range.step, 0, 900);
      const shore = smoothstep(coastAt(p.z) - p.x, 40, 950) * ends;
      const rough = broken(p.x, p.z);
      const stand = lerp(even, Math.min(even, LOW), rough);
      const jag = (from, across) => (valueNoise(s / from, across, range.seed + 17) - 0.5) * rough;
      const top = stand * shore * lerp(range.low, 1, high(s)) * (1 + jag(75, 1.5) * 0.34 + jag(190, 4.5) * 0.5);
      const wide = Math.min(top * lerp(0.9, 2, rough), range.wide, near.distance - 40);
      // Spurs and gullies down the side, and its corners a little out of line.
      const spur = j => valueNoise(s / (range.apart[0] * 0.3), j * 0.31, range.seed + 5) - 0.5;
      const shift = () => (random() - 0.5) * 0.07;
      // By the sea it fades away as it comes down, or its end would stand cut off against the sky.
      const fade = smoothstep(coastAt(p.z) - p.x, 80, 1900) * ends;
      const at = (over, y, rise) => ({ x: p.x + inward.x * over, y, z: p.z + inward.z * over, rise, fade });
      return {
        inward,
        top,
        rows: [
          at(0, top, 1),
          at(
            wide * (0.3 + spur(2) * 0.16 + shift() + jag(95, 7.5) * 0.3),
            top * (0.8 + spur(2) * 0.1 + jag(80, 10.5) * 0.24),
            0.8,
          ),
          at(
            wide * (0.64 + spur(3) * 0.2 + shift() + jag(95, 13.5) * 0.4),
            top * (0.6 + spur(3) * 0.12 + jag(80, 16.5) * 0.3),
            0.42,
          ),
          at(wide, top * 0.42, 0),
          at(wide, FOOT, 0),
        ],
      };
    });
  });

  // The nearest first: each hides what is behind it, so nothing of a range is drawn through another.
  for (const [nth, columns] of built.entries()) {
    const { seed, snowy, shows } = RANGES[nth];
    const random = createRandom(seed + 1);
    // Snow lies on the highest share of the range: from this high, where the range is halfway north.
    const tops = columns.map(column => column.top).sort((a, b) => a - b);
    const snow = tops[Math.floor((tops.length - 1) * (1 - snowy))];
    for (let k = 0; k + 1 < columns.length; k++) {
      const [left, right] = [columns[k], columns[k + 1]];
      // Where nothing of it shows, by the sea and at its ends, it is left out.
      if (left.rows[0].fade + right.rows[0].fade === 0) continue;
      for (let j = 0; j + 1 < left.rows.length; j++) {
        const [a, b, c, d] = [left.rows[j], left.rows[j + 1], right.rows[j], right.rows[j + 1]];
        const chance = valueNoise(k * 0.9, j * 1.3, seed + 11) * 0.6 + random() * 0.4;
        if ((k + j) % 2) {
          face(a, b, c, left.inward, chance, snow, shows);
          face(c, b, d, left.inward, chance, snow, shows);
        } else {
          face(a, b, d, left.inward, chance, snow, shows);
          face(a, d, c, left.inward, chance, snow, shows);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('rise', new THREE.Float32BufferAttribute(rises, 1));
  geometry.setAttribute('shows', new THREE.Float32BufferAttribute(shown, 1));
  softenRock(geometry, 40);
  geometry.computeBoundingSphere();
  // Drawn twice, after the sky, which is laid over whatever is left bare: first only for how deep
  // each dot of them is, then in colour where they are no deeper than that. So the sky shows
  // through the nearest of them at each dot and through nothing behind it.
  const [depths, mesh] = [farAir(false), farAir(true)].map((material, nth) => {
    const drawn = new THREE.Mesh(geometry, material);
    drawn.renderOrder = 1001 + nth;
    // All of it is always somewhere in view or just out of it, and it is one mesh either way.
    drawn.frustumCulled = false;
    scene.add(drawn);
    return drawn;
  });
  mesh.name = 'ranges';
  return {
    crests: built.map(columns => columns.map(({ rows }) => rows[0])),
    mesh,
    update() {
      mesh.visible = depths.visible = haze.density < HIDDEN;
    },
  };
}

/**
 * The ranges' material. The haze is given a distance of its own to work from: the true one close
 * by, a few hundred metres more for each range further off, as mountains stand out of the haze in
 * the clear air high up, and at a range's foot and low on the horizon so far that nothing of it
 * is left. Each range shows only so much of itself against the sky (see `shows` in RANGES), and
 * as the air thickens to rain or snow they all fade into it. The depth is worked out at each corner
 * (see KEPT and SKY) and not for each dot, which would have the graphics chip work out all of them,
 * the many behind the hills too. `coloured` is for the mesh that is seen, and not for the one that only says
 * how deep each dot is.
 */
function farAir(coloured) {
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    name: 'ranges',
    // Blended like this while not sorted among the see-through things, which are drawn later.
    blending: THREE.CustomBlending,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    colorWrite: coloured,
    depthWrite: !coloured,
  });
  material.onBeforeCompile = airShader;
  return material;
}

/** Both of the ranges' materials are the one program, so each dot is as deep in one as in the other. */
function airShader(shader) {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      /* glsl */ `
        #include <common>
        attribute float rise;
        attribute float shows;
        varying float vRangeShows;
        `,
    )
    .replace(
      '#include <fog_vertex>',
      /* glsl */ `
        #include <fog_vertex>
        #ifdef USE_FOG
          float rangeAway = length( mvPosition.xyz );
          float rangeClear = rise * rise * ( 3.0 - 2.0 * rise ) * smoothstep( 0.012, 0.06, vFogOffset.y / rangeAway );
          float rangeAir = min( rangeAway, 420.0 + 1150.0 * ( 1.0 - exp( - rangeAway / 3200.0 ) ) );
          vFogDepth = mix( rangeAir, 2600.0, pow( 1.0 - rangeClear, 1.5 ) * smoothstep( 700.0, 1800.0, rangeAway ) );
        #endif
        vRangeShows = shows;
        // As deep as if it stood no further off than the sky, so it is never cut off at the end of the view.
        float rangeFar = length( mvPosition.xyz );
        float rangePast = max( rangeFar - ${KEPT.toFixed(1)}, 0.0 );
        float rangeNear = min( rangeFar, ${KEPT.toFixed(1)} ) + ${(SKY - KEPT).toFixed(1)} * rangePast / ( rangePast + 700.0 );
        gl_Position.z = - projectionMatrix[2][2] * gl_Position.w + projectionMatrix[3][2] * rangeFar / rangeNear;
        `,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      /* glsl */ `
        #include <common>
        varying float vRangeShows;
        `,
    )
    .replace(
      '#include <fog_fragment>',
      /* glsl */ `
        #include <fog_fragment>
        gl_FragColor.a = vRangeShows;
        #ifdef FOG_EXP2
          gl_FragColor.a *= 1.0 - smoothstep( 0.0016, ${HIDDEN.toFixed(4)}, fogDensity );
        #endif
        `,
    );
}
