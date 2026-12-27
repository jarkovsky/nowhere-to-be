// The garage's racing coupe and its dune buggy, and the wheels they stand on. Each builder describes
// its vehicle as those in car.js do (see VEHICLE_BUILDERS there). The silver coupe wears its colour
// in stripes and edges: its body goes into a `coat` of its own, with a sheen like the paint's.
import * as THREE from 'three';
import { PartsBuilder, prism, profile } from '../world/build.js';
import { BEVEL, loft, plan, wipers } from './car.js';
import { LAYER, block, createPatches, createShell, mirrored, strips } from './shell.js';

const DARK = '#2a2e33';
const CARBON = '#33383d';
const RUBBER = '#2c3230';
const GLASS = '#4f6f73';
const CHROME = '#c9cdc6';
const METAL = '#8b938f';
const CREAM = '#efe8d6';
const SILVER = '#8f979c';
const MIRROR = '#b9cfd0';
const LAMP = '#3d4a50';
const PAINT = '#ffffff';

const at = (x, y, z) => ({ x, y, z });
const SIDES = [-1, 1];

/**
 * A racing wheel, built along Y into `parts`: a round-shouldered tyre with a coloured `band` round
 * its wall, if it has one, and inside it a rim of colour `rim`, standing out round a dark well with
 * `spokes` spokes of colour `spoke` over it, `broad` wide, and a nut in the middle. With `crossed`
 * the spokes are a wire wheel's, laced across each other. `lip` is how far out the rim reaches, as
 * a share of the radius.
 */
export function racingWheel(
  parts,
  radius,
  width,
  {
    rim = '#3b4046',
    spoke = '#565d63',
    spokes = 7,
    broad = 0.045,
    crossed = false,
    band = null,
    lip = 0.64,
    nut = CHROME,
  },
) {
  const half = width / 2;
  const well = half - Math.min(0.05, width * 0.25);
  // From the middle of one side out over the well, the rim and the wall of the tyre to its shoulder.
  const face = [
    [0, well],
    [lip - 0.09, well],
    [lip - 0.09, half - 0.008],
    [lip + 0.02, half - 0.008],
    ...(band ? [0.78, 0.86] : []).map(share => [share, half]),
    [0.93, half],
    [1, half - Math.min(0.05, width / 5)],
  ];
  const line = [...face.map(([share, y]) => [share, -y]), ...face.reverse()];
  const colorAt = (x, y, z) => {
    const share = Math.hypot(x, z) / radius;
    if (share > lip + 0.02) return band && share > 0.78 && share < 0.86 && Math.abs(y) > half - 0.002 ? band : RUBBER;
    return Math.abs(y) > well + 0.001 ? rim : DARK;
  };
  parts.add(
    new THREE.LatheGeometry(
      line.map(([share, y]) => new THREE.Vector2(share * radius, y)),
      18,
    ),
    colorAt,
  );
  const reach = radius * (lip - 0.05);
  for (const side of SIDES) {
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      // A wire spoke leaves the hub to one side and meets the rim to the other, every other one a
      // hair further in, so that none flicker where they cross.
      const skew = crossed ? (i % 2 ? 1 : -1) * 0.35 : 0;
      parts.add(new THREE.BoxGeometry(reach * 0.94, 0.016, broad), spoke, {
        x: Math.cos(a) * reach * 0.53,
        y: side * (half - (crossed && i % 2 ? 0.027 : 0.022)),
        z: Math.sin(a) * reach * 0.53,
        ry: -a + skew,
      });
    }
  }
  parts.add(new THREE.CylinderGeometry(radius * 0.15, radius * 0.15, width + 0.01, 8), spoke);
  parts.add(new THREE.CylinderGeometry(radius * 0.08, radius * 0.08, width + 0.04, 6), nut);
}

/** The corners across a body for loft, from its right-hand ones given from the bottom up. */
const section = right => [...right, ...right.map(([x, y]) => [-x, y]).reverse()];

/**
 * A wing across the car from its left tip to its right, through `stations` from the middle out:
 * each [x, front z, front y, back z, back y], `thick` thick.
 */
function wing(parts, color, stations, thick = 0.025) {
  const slice = ([x, z0, y0, z1, y1]) => [
    x,
    [
      [-z0, y0],
      [-z0, y0 + thick],
      [-z1, y1 + thick],
      [-z1, y1],
    ],
  ];
  const all = [
    ...stations
      .filter(([x]) => x > 0)
      .map(([x, ...rest]) => [-x, ...rest])
      .reverse(),
    ...stations,
  ];
  // Lofted along Z and turned to lie across the car.
  parts.add(loft(all.map(slice)).rotateY(Math.PI / 2), color);
}

/** A helmeted head at (0, y, z) facing ahead, in `color` with a dark visor and a `stripe` over the top. */
function helmet(parts, y, z, color, stripe) {
  parts.add(new THREE.SphereGeometry(0.15, 10, 8), color, { y, z, sz: 1.12 });
  // The visor: a flat ball inside the helmet that shows only at its front.
  parts.add(new THREE.SphereGeometry(0.146, 10, 6), DARK, { y: y + 0.012, z: z - 0.034, sy: 0.42 });
  stripe.add(new THREE.CylinderGeometry(0.158, 0.158, 0.06, 12, 1, false), PAINT, {
    y,
    z: z + 0.006,
    rz: Math.PI / 2,
    sz: 1.1,
  });
}

/** The grand tourer's wheels, their arches and the foot of its sides. */
const TOURER = { front: -1.4, rear: 1.28, radius: 0.38, reach: 0.47, sill: 0.2 };
/** Where the rings round its body turn from the front onto the side, and from the side onto the back. */
const [CORNER, TAIL] = [3, 12];

/**
 * The grand tourer's shell. Four rings go round its lower body, each from the middle of the front,
 * round the corner, over the front wheel, in behind it along the door, out over the back wheel and
 * round to the middle of the tail: the foot, the bulge of the bumpers and arches, the line under the
 * lamps, and the crest of the wings. The bonnet, with its raised middle, the cabin set far back and
 * the tail are built inside the last.
 */
const buildTourer = () => {
  const rings = [
    [
      [0, 0.2, -2.38],
      [0.5, 0.2, -2.35],
      [0.78, 0.2, -2.24],
      [0.93, 0.2, -2.05],
      [0.965, 0.2, -1.9],
      [0.985, 0.2, TOURER.front],
      [0.965, 0.2, -0.9],
      [0.925, 0.2, -0.7],
      [0.92, 0.2, 0],
      [0.945, 0.2, 0.68],
      [0.985, 0.2, TOURER.rear],
      [0.965, 0.2, 1.82],
      [0.9, 0.34, 2.06],
      [0.74, 0.4, 2.14],
      [0, 0.4, 2.18],
    ],
    [
      [0, 0.48, -2.46],
      [0.5, 0.48, -2.42],
      [0.8, 0.48, -2.3],
      [0.955, 0.48, -2.08],
      [0.985, 0.48, -1.92],
      [1.005, 0.48, TOURER.front],
      [0.985, 0.48, -0.9],
      [0.92, 0.48, -0.7],
      [0.905, 0.48, 0],
      [0.94, 0.48, 0.68],
      [1.01, 0.48, TOURER.rear],
      [0.985, 0.5, 1.82],
      [0.93, 0.52, 2.1],
      [0.75, 0.53, 2.2],
      [0, 0.53, 2.24],
    ],
    [
      [0, 0.7, -2.42],
      [0.48, 0.69, -2.36],
      [0.76, 0.68, -2.2],
      [0.94, 0.69, -1.98],
      [0.98, 0.72, -1.84],
      [1.0, 0.76, TOURER.front],
      [0.97, 0.76, -0.9],
      [0.915, 0.74, -0.7],
      [0.9, 0.74, 0],
      [0.935, 0.76, 0.68],
      [1.01, 0.78, TOURER.rear],
      [0.98, 0.8, 1.82],
      [0.92, 0.8, 2.1],
      [0.74, 0.8, 2.21],
      [0, 0.8, 2.25],
    ],
    [
      [0, 0.79, -2.31],
      [0.44, 0.785, -2.25],
      [0.68, 0.8, -2.06],
      [0.85, 0.85, -1.88],
      [0.885, 0.895, -1.72],
      [0.905, 0.955, TOURER.front],
      [0.895, 0.94, -0.9],
      [0.875, 0.925, -0.7],
      [0.865, 0.915, 0],
      [0.89, 0.95, 0.68],
      [0.925, 1.0, TOURER.rear],
      [0.9, 0.985, 1.82],
      [0.86, 0.97, 2.06],
      [0.7, 0.985, 2.19],
      [0, 1.0, 2.23],
    ],
  ];
  const { patches, face, quad } = createPatches({
    nose: 'front',
    side: 'side',
    tail: 'back',
    bonnet: 'top',
    deck: 'top',
    cabin: 'side',
    screen: 'front',
    roof: 'top',
  });
  for (let ring = 1; ring < rings.length; ring++) {
    const [low, high] = [rings[ring - 1], rings[ring]];
    for (let i = 1; i < low.length; i++) {
      const name = i <= CORNER ? 'nose' : i <= TAIL ? 'side' : 'tail';
      quad(name, low[i - 1], low[i], high[i], high[i - 1]);
    }
  }
  const crest = rings.at(-1);
  // The bonnet, in rows across it from the front back to the windscreen: its middle, the edge of
  // the raised part, and the hollow inside the wing.
  const rows = [
    [
      [0, 0.875, -1.84],
      [0.34, 0.868, -1.84],
      [0.6, 0.845, -1.82],
    ],
    [
      [0, 0.935, TOURER.front],
      [0.38, 0.925, TOURER.front],
      [0.63, 0.89, TOURER.front],
    ],
    [
      [0, 0.968, -0.9],
      [0.4, 0.955, -0.9],
      [0.66, 0.915, -0.9],
    ],
    [
      [0, 0.978, -0.56],
      [0.42, 0.966, -0.48],
      [0.7, 0.932, -0.26],
    ],
  ];
  const [first, , , last] = rows;
  quad('bonnet', crest[0], crest[1], first[1], first[0]);
  quad('bonnet', crest[1], crest[2], first[2], first[1]);
  face('bonnet', crest[2], crest[3], first[2]);
  face('bonnet', crest[3], crest[4], first[2]);
  rows.slice(1).forEach((back, i) => {
    const front = rows[i];
    quad('bonnet', front[0], front[1], back[1], back[0]);
    quad('bonnet', front[1], front[2], back[2], back[1]);
    quad('bonnet', front[2], crest[i + 4], crest[i + 5], back[2]);
  });
  // The cabin: the foot of its glass on the right, the top of it, and the middle of the roof.
  const foot = [last[2], [0.745, 0.93, 0.1], [0.755, 0.96, 0.68], [0.7, 1.012, TOURER.rear], [0.58, 1.015, 1.78]];
  const head = [
    [0.52, 1.215, 0.26],
    [0.56, 1.238, 0.5],
    [0.535, 1.215, 0.92],
    [0.49, 1.12, 1.4],
  ];
  const ridge = [
    [0, 1.262, 0.2],
    [0, 1.292, 0.5],
    [0, 1.272, 0.92],
    [0, 1.165, 1.44],
    [0, 1.07, 1.84],
  ];
  quad('deck', last[2], crest[7], crest[8], foot[1]);
  quad('deck', foot[1], crest[8], crest[9], foot[2]);
  quad('deck', foot[2], crest[9], crest[10], foot[3]);
  quad('deck', foot[3], crest[10], crest[11], foot[4]);
  face('deck', foot[4], crest[11], crest[12]);
  face('deck', foot[4], crest[12], crest[13]);
  quad('deck', ridge[4], foot[4], crest[13], crest[14]);
  quad('screen', last[0], last[1], head[0], ridge[0]);
  face('screen', last[1], last[2], head[0]);
  for (let i = 1; i < 4; i++) {
    quad('cabin', foot[i - 1], foot[i], head[i], head[i - 1]);
    quad('roof', ridge[i - 1], head[i - 1], head[i], ridge[i]);
  }
  face('cabin', foot[3], foot[4], head[3]);
  quad('roof', ridge[3], head[3], foot[4], ridge[4]);

  // Whatever wraps round the corners stands out both ways there.
  const ways = new Map(
    rings.flatMap(ring => [
      [ring[CORNER], [1, 0, -1]],
      [ring[TAIL], [1, 0, 1]],
    ]),
  );
  const shell = createShell(patches, ways);
  const solid = shell.closed({
    ring: rings[0],
    corner: CORNER,
    arches: [TOURER.front, TOURER.rear].map(z => tourerArch(z, TOURER.reach)),
    sill: TOURER.sill,
    depth: 0.62,
  });
  return { shell, body: prism(mirrored(solid.body)), inside: prism(mirrored(solid.inside)) };
};
/** The line of one of its wheel arches, from behind the wheel at `z` over it to in front, `reach` out from the wheel's middle. */
function tourerArch(z, reach, low = TOURER.sill, steps = 10) {
  const middle = TOURER.radius + 0.06;
  const arc = Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * Math.PI;
    return [z + Math.cos(a) * reach, middle + Math.sin(a) * reach];
  });
  return [[z + reach, low], ...arc, [z - reach, low]];
}
let tourer = null;

/**
 * A racing coupe as in grand tourer racing: silver, long in the bonnet and wide over its wheels,
 * the cabin set far back, a great grille of upright bars, a splitter, a wing on swan's necks and a
 * diffuser, with stripes and edges in the garage's paint.
 */
export function gt(painted, trim) {
  const { shell, body, inside } = (tourer ??= buildTourer());
  const flat = new PartsBuilder();
  const coat = new PartsBuilder({ bevel: BEVEL });
  const lay = (parts, color, ...pieces) => parts.add(shell.on(...pieces), color);
  const [low, over, top] = [LAYER, LAYER * 2, LAYER * 3];
  const wheels = [TOURER.front, TOURER.rear].flatMap(z =>
    SIDES.map(side => ({
      x: side * 0.83,
      z,
      radius: TOURER.radius,
      width: 0.32,
      face: { rim: '#3f454b', spoke: '#5a6168', spokes: 10, broad: 0.036, lip: 0.72 },
    })),
  );
  coat.add(body, SILVER);
  trim.add(inside, DARK);

  // The paint: a broad stripe with a thin one beside it from the grille over the roof to the tail,
  // and a sweep along the foot of each side rising over the back wheel.
  for (const patch of ['bonnet', 'roof', 'deck'])
    lay(painted, PAINT, [patch, block(0, -3, 0.19, 3), low], [patch, block(0.235, -3, 0.265, 3), low]);
  lay(painted, PAINT, ['nose', block(0, 0.67, 0.19, 1), low], ['nose', block(0.235, 0.67, 0.265, 1), low]);
  lay(painted, PAINT, ['tail', block(0, 0.93, 0.19, 1.2), low], ['tail', block(0.235, 0.93, 0.265, 1.2), low]);
  lay(
    painted,
    PAINT,
    [
      'side',
      [
        [-0.6, 0.2],
        [-0.52, 0.36],
        [0.1, 0.5],
        [0.72, 0.8],
        [0.84, 0.86],
        [0.81, 0.4],
        [0.81, 0.2],
      ],
      low,
    ],
    [
      'side',
      [
        [1.78, 0.62],
        [1.72, 0.72],
        [2.3, 0.74],
        [2.3, 0.62],
      ],
      low,
    ],
  );

  // The glass: the windscreen under a dark band, the side windows with the pillar between them, and
  // the back window. The windscreen leans back so far that what lies on it is lifted further.
  lay(trim, GLASS, [
    'screen',
    [
      [0, 0.99],
      [0.42, 0.98],
      [0.64, 0.965],
      [0.49, 1.2],
      [0, 1.24],
    ],
    LAYER * 3,
  ]);
  lay(trim, DARK, [
    'screen',
    [
      [0, 1.205],
      [0.51, 1.165],
      [0.49, 1.205],
      [0, 1.245],
    ],
    LAYER * 6,
  ]);
  lay(
    trim,
    GLASS,
    [
      'cabin',
      [
        [-0.12, 0.955],
        [0.25, 1.19],
        [0.5, 1.212],
        [0.72, 1.204],
        [0.66, 0.985],
        [0.1, 0.955],
      ],
      low,
    ],
    [
      'cabin',
      [
        [0.73, 0.99],
        [0.79, 1.2],
        [0.95, 1.185],
        [1.3, 1.095],
        [1.16, 1.03],
      ],
      low,
    ],
    [
      'roof',
      [
        [0, 1.06],
        [0.42, 1.03],
        [0.45, 1.4],
        [0.43, 1.68],
        [0, 1.76],
      ],
      over,
    ],
  );
  wipers(flat, { width: 0.9, height: 0.4, depth: 0.01, y: 1.115, z: -0.14, rx: 1.2 });

  // The face: the great grille, wider at its foot, in an edge of paint with bright upright bars,
  // the ducts beside it and the long lamps sweeping up over the wings.
  const mouth = grow => [
    [0, 0.665 + grow],
    [0.28, 0.655 + grow],
    [0.45, 0.61 + grow],
    [0.585 + grow, 0.5 + grow * 0.5],
    [0.64 + grow, 0.4],
    [0.6 + grow, 0.29 - grow * 0.5],
    [0.5, 0.255 - grow],
    [0, 0.255 - grow],
  ];
  lay(painted, PAINT, ['nose', mouth(0.018), over]);
  lay(trim, '#1f2327', ['nose', mouth(0), top]);
  for (let i = 0; i < 7; i++) {
    const x = 0.042 + i * 0.084;
    const head = [0.645, 0.645, 0.64, 0.61, 0.56, 0.485, 0.41][i];
    lay(flat, CHROME, ['nose', block(x - 0.012, 0.27, x + 0.012, head), LAYER * 4]);
  }
  lay(trim, DARK, [
    'nose',
    [
      [0.72, 0.24],
      [0.9, 0.26],
      [0.92, 0.44],
      [0.76, 0.46],
    ],
    low,
  ]);
  lay(
    trim,
    LAMP,
    [
      'nose',
      [
        [0.55, 0.705],
        [0.76, 0.69],
        [0.96, 0.7],
        [0.96, 0.87],
        [0.82, 0.832],
        [0.68, 0.79],
      ],
      over,
    ],
    [
      'side',
      [
        [-2.1, 0.7],
        [-1.98, 0.7],
        [-1.72, 0.86],
        [-1.75, 0.885],
        [-1.9, 0.865],
        [-2.1, 0.83],
      ],
      over,
    ],
  );
  const head = shell.on(
    [
      'nose',
      [
        [0.6, 0.735],
        [0.7, 0.755],
        [0.84, 0.803],
        [0.95, 0.838],
        [0.95, 0.858],
        [0.82, 0.822],
        [0.68, 0.778],
      ],
      top,
    ],
    ['nose', block(0.72, 0.703, 0.78, 0.742), top],
    ['nose', block(0.82, 0.712, 0.88, 0.76), top],
  );

  // The bonnet's outlets and the louvres over the front wheels, and a hollow where the air comes
  // out behind each of them, standing open to the door.
  lay(trim, DARK, [
    'bonnet',
    [
      [0.3, -1.16],
      [0.56, -1.2],
      [0.6, -0.96],
      [0.33, -0.95],
    ],
    over,
  ]);
  for (let i = 0; i < 6; i++) {
    const z = -1.72 + i * 0.105;
    lay(flat, DARK, [
      'bonnet',
      [
        [0.69, z],
        [0.84, z + 0.05],
        [0.84, z + 0.105],
        [0.69, z + 0.055],
      ],
      over,
    ]);
  }
  lay(trim, DARK, [
    'side',
    [
      [-0.9, 0.26],
      [-0.7, 0.26],
      [-0.6, 0.44],
      [-0.5, 0.72],
      [-0.66, 0.76],
      [-0.88, 0.7],
    ],
    over,
  ]);
  // The exhaust in the sill, among its louvres, and the seams and handles of the doors.
  for (let i = 0; i < 4; i++) {
    const z = -0.4 + i * 0.13;
    lay(flat, DARK, [
      'side',
      [
        [z, 0.27],
        [z + 0.07, 0.27],
        [z + 0.13, 0.36],
        [z + 0.06, 0.36],
      ],
      over,
    ]);
  }
  for (const side of SIDES) {
    trim.add(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10), METAL, {
      x: side * 0.915,
      y: 0.32,
      z: 0.27,
      rz: Math.PI / 2,
      sz: 1.5,
    });
    flat.add(new THREE.CylinderGeometry(0.04, 0.04, 0.066, 10), DARK, {
      x: side * 0.915,
      y: 0.32,
      z: 0.27,
      rz: Math.PI / 2,
      sz: 1.5,
    });
  }
  const seam = points => strips(points, 0.01).map(strip => ['side', strip, over]);
  lay(
    flat,
    '#3a4044',
    ...seam([
      [-0.42, 0.4],
      [-0.4, 0.93],
    ]),
    ...seam([
      [0.6, 0.76],
      [0.68, 0.96],
    ]),
  );
  for (const side of SIDES)
    flat.box(0.02, 0.028, 0.16, DARK, { x: side * (shell.sideAt(0.48, 0.84) + 0.008), y: 0.84, z: 0.48 });

  // The splitter, wide and thin under the nose, with an edge of paint, and two fins at each corner.
  const lip = [
    [0.55, -2.6],
    [0.84, -2.48],
    [1.0, -2.26],
    [1.03, -1.9],
  ];
  const flatPlan = grow => {
    const right = lip.map(([x, z]) => [x + grow, z - grow]);
    return [[0.0001, -2.64 - grow], ...right, ...right.map(([x, z]) => [-x, z]).reverse()];
  };
  trim.add(plan(flatPlan(0), 0.15, 0.19), CARBON);
  painted.add(plan(flatPlan(0.012), 0.162, 0.177), PAINT);
  for (const side of SIDES) {
    trim.beam(at(side * 0.32, 0.18, -2.5), at(side * 0.32, 0.3, -2.44), 0.02, CARBON, 0.03);
    for (const [y, out] of [
      [0.36, 1.02],
      [0.53, 1.03],
    ])
      trim.box(0.13, 0.018, 0.26, CARBON, { x: side * out, y, z: -2.02, rx: -0.28, ry: side * -0.1 });
    // Skirts along the sills, flicking up ahead of the back wheels.
    trim.box(0.12, 0.05, 1.62, CARBON, { x: side * 0.96, y: 0.205, z: -0.07 });
    trim.beam(at(side * 0.985, 0.22, 0.58), at(side * 0.985, 0.42, 0.76), 0.03, CARBON, 0.1);
  }

  // The mirrors, low on the doors.
  for (const side of SIDES) {
    trim.beam(at(side * 0.78, 0.93, -0.12), at(side * 0.92, 1.0, -0.14), 0.03, DARK);
    painted.box(0.2, 0.1, 0.13, PAINT, { x: side * 0.96, y: 1.02, z: -0.16 });
    flat.box(0.16, 0.07, 0.01, MIRROR, { x: side * 0.96, y: 1.02, z: -0.09 });
  }

  // The tail: slim lamps in dark surrounds reaching round the corners, outlets behind the back
  // wheels, a dark panel, and the diffuser with its fins.
  lay(
    trim,
    '#5a1f1b',
    [
      'tail',
      [
        [0.36, 0.85],
        [0.6, 0.828],
        [1, 0.822],
        [1, 0.918],
        [0.6, 0.918],
        [0.38, 0.898],
      ],
      over,
    ],
    [
      'side',
      [
        [2.3, 0.822],
        [2.0, 0.826],
        [1.88, 0.88],
        [1.92, 0.912],
        [2.3, 0.918],
      ],
      over,
    ],
  );
  const tail = shell.on(
    [
      'tail',
      [
        [0.42, 0.862],
        [0.62, 0.846],
        [1, 0.842],
        [1, 0.898],
        [0.62, 0.898],
        [0.43, 0.888],
      ],
      top,
    ],
    ['side', block(2.0, 0.842, 2.3, 0.898), top],
  );
  const reverse = shell.on(['tail', block(0.5, 0.75, 0.64, 0.79), top]);
  lay(
    trim,
    DARK,
    ['tail', block(0, 0.36, 0.66, 0.66), over],
    [
      'tail',
      [
        [0.76, 0.48],
        [0.9, 0.5],
        [0.9, 0.74],
        [0.78, 0.72],
      ],
      over,
    ],
  );
  painted.box(1.34, 0.03, 0.12, PAINT, { y: 1.005, z: 2.17, rx: 0.32 }); // the lip on the tail
  for (const side of SIDES) {
    trim.beam(at(side * 0.4, 0.2, 1.86), at(side * 0.4, 0.38, 2.36), 0.78, CARBON, 0.03);
    for (const x of [0.12, 0.36, 0.6, 0.79])
      trim.add(
        profile(
          [
            [1.9, 0.16],
            [1.9, 0.22],
            [2.36, 0.38],
            [2.38, 0.18],
            [2.2, 0.155],
          ],
          0.022,
        ),
        CARBON,
        { x: side * x },
      );
  }

  // The wing, hanging from two necks that rise from the tail and curl over onto the top of it, with
  // deep end plates in paint.
  wing(
    trim,
    CARBON,
    [
      [0, 2.06, 1.3, 2.36, 1.35],
      [0.93, 2.06, 1.3, 2.36, 1.35],
    ],
    0.035,
  );
  wing(trim, CARBON, [
    [0, 2.33, 1.37, 2.42, 1.44],
    [0.93, 2.33, 1.37, 2.42, 1.44],
  ]);
  for (const side of SIDES) {
    painted.add(
      profile(
        [
          [2.0, 1.36],
          [2.08, 1.46],
          [2.44, 1.48],
          [2.44, 1.2],
          [2.16, 1.18],
        ],
        0.025,
      ),
      PAINT,
      { x: side * 0.94 },
    );
    const neck = [
      [1.88, 1.0],
      [1.9, 1.22],
      [1.98, 1.38],
      [2.1, 1.425],
      [2.22, 1.36],
    ];
    neck.slice(1).forEach(([z, y], i) => {
      const [z0, y0] = neck[i];
      trim.beam(at(side * 0.4, y0, z0), at(side * 0.4, y, z), 0.026, CARBON, 0.07);
    });
  }
  trim.parts.push(...flat.parts);

  return {
    plates: false,
    coat,
    wheels,
    headlamps: { x: 0.72, y: 0.77, z: -2.3, shape: head },
    brakeLights: { x: 0.7, y: 0.87, z: 2.22, shape: tail },
    reverseLights: { x: 0.57, y: 0.77, z: 2.24, shape: reverse },
    mounts: {
      flag: [0.72, 1.45, 2.38],
      teddy: [-0.28, 1.28, 0.5],
      winch: [0, 0.31, -2.68],
      hitch: [0, 0.34, 2.56],
    },
    tent: [0, 1.31, 0.42, 1.5, 1.04],
    voice: { engine: 0.98, set: 'sports' },
  };
}

/** A dune buggy: a frame of painted tubes round two seats on fat tyres, its engine out in the open at the back. */
export function dunebuggy(painted, trim) {
  const flat = new PartsBuilder();
  const [FRONT, REAR] = [-1.3, 1.12];
  const wheels = SIDES.flatMap(side => [
    { x: side * 0.82, z: FRONT, radius: 0.42, width: 0.26, hub: '#d9dbd6', lugs: 12 },
    { x: side * 0.84, z: REAR, radius: 0.52, width: 0.46, hub: '#d9dbd6', lugs: 14 },
  ]);
  const tube = (from, to, thick = 0.06) => painted.beam(at(...from), at(...to), thick, PAINT);
  const both = (from, to, thick) => {
    for (const side of SIDES) tube([side * from[0], from[1], from[2]], [side * to[0], to[1], to[2]], thick);
  };

  // The belly pan and the floor, and the panels along the sides and over the nose.
  trim.box(1.0, 0.05, 2.1, DARK, { y: 0.47, z: -0.2 });
  for (const side of SIDES) {
    painted.add(
      profile(
        [
          [-0.94, 0.56],
          [-0.9, 0.77],
          [0.62, 0.84],
          [0.72, 0.48],
          [-0.86, 0.47],
        ],
        0.035,
      ),
      PAINT,
      { x: side * 0.55 },
    );
    flat.box(0.012, 0.07, 1.36, CREAM, { x: side * 0.572, y: 0.66, z: -0.16, rx: -0.03 });
  }
  painted.add(
    loft([
      [
        -1.72,
        section([
          [0.2, 0.53],
          [0.22, 0.6],
          [0.16, 0.63],
        ]),
      ],
      [
        -1.1,
        section([
          [0.38, 0.5],
          [0.44, 0.74],
          [0.34, 0.81],
        ]),
      ],
      [
        -0.72,
        section([
          [0.5, 0.48],
          [0.555, 0.82],
          [0.46, 0.93],
        ]),
      ],
    ]),
    PAINT,
  );
  flat.box(0.98, 0.3, 0.02, DARK, { y: 0.7, z: -0.705 }); // the dashboard
  for (const x of [-0.34, -0.2])
    flat.add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10), CREAM, { x, y: 0.78, z: -0.69, rx: Math.PI / 2 });

  // The frame: rails along the foot and the waist, the cage over the seats, and the braces back
  // over the engine.
  both([0.55, 0.48, -0.9], [0.55, 0.48, 0.76]);
  both([0.565, 0.8, -0.92], [0.56, 0.86, 0.74]);
  both([0.555, 0.8, -0.76], [0.5, 1.64, -0.12]);
  both([0.5, 1.64, -0.12], [0.5, 1.68, 0.6]);
  both([0.5, 1.68, 0.6], [0.56, 0.48, 0.74]);
  both([0.5, 1.68, 0.6], [0.42, 0.98, 1.72]);
  both([0.56, 0.48, 0.74], [0.42, 0.56, 1.72]);
  both([0.42, 0.98, 1.72], [0.42, 0.56, 1.72]);
  both([0.53, 1.2, 0.66], [0.55, 0.84, 0.2], 0.045);
  tube([-0.5, 1.64, -0.12], [0.5, 1.64, -0.12]);
  tube([-0.5, 1.68, 0.6], [0.5, 1.68, 0.6]);
  tube([-0.42, 0.98, 1.72], [0.42, 0.98, 1.72]);
  tube([-0.42, 0.56, 1.72], [0.42, 0.56, 1.72]);
  tube([-0.5, 1.64, 0.6], [0.52, 0.9, 0.68], 0.045);
  // The front: a hoop round the nose, over the beam the front wheels hang from.
  both([0.4, 0.8, -1.1], [0.26, 0.76, -1.84], 0.045);
  both([0.26, 0.76, -1.84], [0.24, 0.5, -1.84], 0.045);
  both([0.24, 0.5, -1.84], [0.44, 0.48, -1.0], 0.045);
  tube([-0.26, 0.76, -1.84], [0.26, 0.76, -1.84], 0.045);
  tube([-0.24, 0.5, -1.84], [0.24, 0.5, -1.84], 0.045);

  // The seats with their harnesses, the steering wheel and the gear lever.
  for (const side of SIDES) {
    const x = side * 0.26;
    trim.box(0.42, 0.12, 0.46, '#3d4247', { x, y: 0.57, z: 0.22 });
    trim.box(0.42, 0.7, 0.11, '#3d4247', { x, y: 0.94, z: 0.5, rx: 0.2 });
    trim.box(0.24, 0.16, 0.1, '#3d4247', { x, y: 1.36, z: 0.585, rx: 0.2 });
    for (const dx of [-0.09, 0.09]) flat.box(0.045, 0.56, 0.02, '#c9a24a', { x: x + dx, y: 0.94, z: 0.432, rx: 0.2 });
  }
  trim.add(new THREE.TorusGeometry(0.15, 0.018, 4, 14), DARK, { x: -0.26, y: 0.95, z: -0.42, rx: -0.5 });
  trim.beam(at(-0.26, 0.95, -0.42), at(-0.26, 0.86, -0.7), 0.035, DARK);
  for (const turn of [0, Math.PI / 2])
    flat.box(0.28, 0.025, 0.012, METAL, { x: -0.26, y: 0.95, z: -0.42, rx: -0.5, rz: turn });
  flat.beam(at(0, 0.5, -0.2), at(0, 0.78, -0.12), 0.022, METAL);
  flat.add(new THREE.IcosahedronGeometry(0.035, 0), DARK, { y: 0.79, z: -0.12 });

  // The engine: a flat four with finned barrels out to either side, the fan in its round housing,
  // two carburettors with their air filters, and four pipes gathered into one that sweeps up behind.
  trim.box(0.46, 0.3, 0.56, '#7d8583', { y: 0.68, z: 1.36 });
  trim.box(0.3, 0.26, 0.3, '#6d7573', { y: 0.62, z: 0.95 }); // the gearbox
  for (const side of SIDES) {
    for (const z of [1.22, 1.48]) {
      for (let i = 0; i < 3; i++) flat.box(0.026, 0.19, 0.2, '#a9b0ae', { x: side * (0.27 + i * 0.046), y: 0.66, z });
      trim.box(0.08, 0.15, 0.17, CHROME, { x: side * 0.42, y: 0.66, z });
    }
    trim.beam(at(side * 0.23, 0.82, 1.3), at(side * 0.23, 0.95, 1.28), 0.07, METAL);
    trim.add(new THREE.CylinderGeometry(0.09, 0.09, 0.11, 12), CHROME, { x: side * 0.23, y: 1.0, z: 1.28 });
    flat.add(new THREE.CylinderGeometry(0.094, 0.094, 0.05, 12), '#c9782f', { x: side * 0.23, y: 1.0, z: 1.28 });
    // Pipes from the barrels back to the middle.
    for (const z of [1.24, 1.5]) trim.beam(at(side * 0.4, 0.58, z), at(side * 0.06, 0.6, 1.76), 0.045, METAL);
  }
  trim.add(new THREE.CylinderGeometry(0.19, 0.19, 0.16, 14), CREAM, { y: 0.93, z: 1.5, rx: Math.PI / 2 });
  flat.add(new THREE.CylinderGeometry(0.14, 0.14, 0.17, 10), DARK, { y: 0.93, z: 1.502, rx: Math.PI / 2 });
  flat.add(new THREE.CylinderGeometry(0.05, 0.05, 0.19, 8), CHROME, { y: 0.93, z: 1.502, rx: Math.PI / 2 });
  trim.beam(at(0, 0.6, 1.74), at(0, 0.92, 1.9), 0.09, METAL);
  trim.beam(at(0, 0.9, 1.885), at(0, 1.22, 2.18), 0.12, CHROME);
  flat.beam(at(0, 1.2, 2.162), at(0, 1.226, 2.186), 0.09, DARK);

  // The arms and springs: a beam and trailing arms at the front, and long arms at the back.
  for (const { x, z, radius } of wheels) {
    const side = Math.sign(x);
    const hub = side * 0.66;
    const y = radius + 0.06;
    if (z < 0) {
      for (const lift of [0.07, 0.24])
        trim.beam(at(side * 0.2, 0.44 + lift, z - 0.2), at(side * 0.58, 0.44 + lift, z - 0.2), 0.055, DARK);
      for (const lift of [0.07, 0.24])
        trim.beam(at(side * 0.57, 0.44 + lift, z - 0.21), at(hub, y + lift - 0.15, z), 0.05, DARK);
    } else {
      trim.beam(at(side * 0.45, 0.5, z - 0.5), at(hub * 0.92, y, z), 0.07, DARK);
      trim.beam(at(side * 0.18, 0.64, z - 0.15), at(hub, y, z), 0.05, METAL);
    }
    // A coil spring round its damper, up to the frame.
    const top = z < 0 ? [side * 0.5, 0.94, z + 0.22] : [side * 0.47, 1.24, z + 0.16];
    const foot = [hub * 0.9, y + 0.05, z];
    trim.beam(at(...foot), at(...top), 0.035, CHROME);
    const part = t => foot.map((v, k) => v + (top[k] - v) * t);
    trim.beam(at(...part(0.25)), at(...part(0.85)), 0.085, '#c9782f');
    trim.add(new THREE.CylinderGeometry(0.1, 0.1, 0.11, 10), METAL, { x: hub, y, z, rz: Math.PI / 2 });
  }
  both([0.5, 0.86, -0.86], [0.5, 0.95, -1.08], 0.045);

  // Round lamps on the front hoop, a bar of four over the cage, and the lamps at the back.
  for (const side of SIDES) {
    trim.add(new THREE.CylinderGeometry(0.115, 0.08, 0.13, 12), CHROME, {
      x: side * 0.34,
      y: 0.86,
      z: -1.6,
      rx: -Math.PI / 2,
    });
    trim.beam(at(side * 0.34, 0.86, -1.58), at(side * 0.3, 0.77, -1.56), 0.03, DARK);
    trim.box(0.05, 0.05, 0.12, DARK, { x: side * 0.42, y: 0.86, z: 1.76 });
    trim.beam(at(side * 0.56, 1.0, -0.6), at(side * 0.72, 1.06, -0.58), 0.02, DARK);
    trim.box(0.13, 0.1, 0.04, DARK, { x: side * 0.76, y: 1.08, z: -0.58 });
    flat.box(0.11, 0.08, 0.01, MIRROR, { x: side * 0.76, y: 1.08, z: -0.557 });
  }
  trim.box(0.86, 0.04, 0.04, DARK, { y: 1.7, z: -0.13 });
  for (const x of [-0.33, -0.11, 0.11, 0.33]) {
    flat.add(new THREE.CylinderGeometry(0.075, 0.06, 0.07, 10), DARK, { x, y: 1.77, z: -0.14, rx: -Math.PI / 2 });
    flat.add(new THREE.CylinderGeometry(0.062, 0.062, 0.02, 10), '#fff3ce', { x, y: 1.77, z: -0.175, rx: Math.PI / 2 });
  }
  trim.parts.push(...flat.parts);

  return {
    plates: false,
    wheels,
    headlamps: { x: 0.34, y: 0.86, z: -1.66, radius: 0.1 },
    brakeLights: { x: 0.42, y: 0.87, z: 1.81, radius: 0.055 },
    reverseLights: { x: 0.27, y: 0.98, z: 1.76, size: [0.09, 0.05] },
    mounts: {
      flag: [-0.42, 1.0, 1.7],
      teddy: [0.26, 0.64, 0.2],
      winch: [0, 0.57, -1.93],
      hitch: [0, 0.6, 1.98],
    },
    tent: [0, 1.76, 0.24, 0.66],
    openTop: true,
    voice: { engine: 1.14, set: 'petrol' },
  };
}
