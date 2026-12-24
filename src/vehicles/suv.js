// The big family SUV that the police and the rapid-response crews drive (see `police` and `rv` in
// car.js): its body, glass, lamps and grille, without the livery. The body is a shell of flat
// faces, given once for the right-hand side and mirrored, in named patches. Whatever lies on it (the
// windows, the grille, the lamps, the seams, the blocks of a livery) is a polygon drawn as seen
// from the side, the front, the back or above, and laid over the patch it is on, so it follows
// the body's creases and stops at its edges.
import * as THREE from 'three';
import { prism } from '../world/build.js';
import { LAYER, block, createPatches, createShell, mirrored, strips } from './shell.js';

const DARK = '#2a2e33';
const RUBBER = '#303a35';
const GLASS = '#4f6f73';
const CHROME = '#c9cdc6';

/** The wheels, their arches' reach, squared off a little (see archway), and the foot of the body's sides. */
const WHEEL_Z = 1.42;
const RADIUS = 0.41;
const ARCH = 0.5;
const SQUARE = 2.7;
const SILL = 0.45;

/**
 * The lower body, as rings round it from its foot up to its waist, each from the middle of the
 * front, round the corner, along the side and round to the middle of the back. The fourth ring is
 * the sharp shoulder line, which runs from the headlamps through the door handles to the tail lamps.
 */
const RINGS = [
  // The foot of the bumpers and the doors.
  [
    [0, 0.45, -2.31],
    [0.6, 0.45, -2.27],
    [0.78, 0.45, -2.18],
    [0.88, 0.45, -2.04],
    [0.925, 0.45, -1.93],
    [0.945, 0.45, -WHEEL_Z],
    [0.935, 0.45, -0.9],
    [0.93, 0.45, 0.25],
    [0.935, 0.45, 0.9],
    [0.945, 0.45, WHEEL_Z],
    [0.93, 0.45, 1.98],
    [0.86, 0.49, 2.18],
    [0.7, 0.5, 2.26],
    [0, 0.5, 2.3],
  ],
  // The bumpers at their furthest out.
  [
    [0, 0.57, -2.4],
    [0.6, 0.57, -2.36],
    [0.82, 0.57, -2.25],
    [0.925, 0.57, -2.08],
    [0.96, 0.57, -1.93],
    [0.975, 0.57, -WHEEL_Z],
    [0.962, 0.57, -0.9],
    [0.955, 0.57, 0.25],
    [0.962, 0.57, 0.9],
    [0.975, 0.57, WHEEL_Z],
    [0.96, 0.62, 1.98],
    [0.9, 0.63, 2.25],
    [0.72, 0.64, 2.36],
    [0, 0.64, 2.4],
  ],
  // The foot of the grille, and the hollow along the doors.
  [
    [0, 0.77, -2.4],
    [0.6, 0.77, -2.36],
    [0.825, 0.77, -2.24],
    [0.93, 0.77, -2.07],
    [0.965, 0.78, -1.93],
    [0.978, 0.8, -WHEEL_Z],
    [0.955, 0.8, -0.9],
    [0.948, 0.8, 0.25],
    [0.955, 0.8, 0.9],
    [0.978, 0.8, WHEEL_Z],
    [0.962, 0.8, 1.98],
    [0.9, 0.8, 2.24],
    [0.72, 0.8, 2.35],
    [0, 0.8, 2.385],
  ],
  // The shoulder line.
  [
    [0, 0.94, -2.385],
    [0.6, 0.94, -2.34],
    [0.82, 0.95, -2.21],
    [0.925, 0.97, -2.04],
    [0.965, 1.0, -1.93],
    [0.985, 1.05, -WHEEL_Z],
    [0.98, 1.075, -0.9],
    [0.975, 1.09, 0.25],
    [0.98, 1.1, 0.9],
    [0.988, 1.105, WHEEL_Z],
    [0.965, 1.105, 1.98],
    [0.9, 1.1, 2.2],
    [0.72, 1.09, 2.32],
    [0, 1.09, 2.36],
  ],
  // The waist: the front edge and the sides of the bonnet, the foot of the windows, the back window's sill.
  [
    [0, 1.04, -2.33],
    [0.58, 1.04, -2.285],
    [0.78, 1.06, -2.15],
    [0.885, 1.075, -2.0],
    [0.92, 1.1, -1.88],
    [0.94, 1.17, -WHEEL_Z],
    [0.935, 1.215, -0.98],
    [0.925, 1.24, 0.25],
    [0.928, 1.25, 0.9],
    [0.932, 1.26, WHEEL_Z],
    [0.905, 1.262, 1.98],
    [0.84, 1.25, 2.15],
    [0.7, 1.225, 2.26],
    [0, 1.225, 2.3],
  ],
];
/** Where the rings turn from the front onto the side, and from the side onto the back. */
const [CORNER, REAR] = [3, 11];

/** The cabin: the ring at the foot of its glass, the one along the top of it, and the edge of the roof. */
const CABIN = {
  foot: [
    [0.865, 1.225, -0.98],
    [0.88, 1.255, 0.25],
    [0.88, 1.272, WHEEL_Z],
    [0.86, 1.275, 1.95],
    [0.8, 1.262, 2.12],
    [0.69, 1.24, 2.225],
    [0, 1.24, 2.265],
  ],
  head: [
    [0.7, 1.665, -0.22],
    [0.74, 1.68, 0.25],
    [0.73, 1.672, WHEEL_Z],
    [0.705, 1.65, 1.84],
    [0.68, 1.642, 1.93],
    [0.63, 1.638, 1.98],
    [0, 1.662, 2.03],
  ],
  roof: [
    [0.7, 1.665, -0.22],
    [0.645, 1.752, 0.25],
    [0.635, 1.746, WHEEL_Z],
    [0.61, 1.71, 1.86],
    [0.6, 1.7, 1.93],
    [0.58, 1.69, 1.965],
    [0, 1.715, 2.01],
  ],
  cowl: [0, 1.238, -1.07],
  screen: [0, 1.683, -0.25],
  ridge: [
    [0, 1.782, 0.25],
    [0, 1.776, WHEEL_Z],
  ],
};

/** The bonnet's folds, right-hand half: along its middle and along the crease either side of it, front to back. */
const BONNET = {
  middle: [
    [0, 1.122, -2.13],
    [0, 1.202, -WHEEL_Z],
  ],
  crease: [
    [0.36, 1.118, -2.1],
    [0.5, 1.198, -WHEEL_Z],
    [0.62, 1.236, -1.04],
  ],
};

/**
 * Which way whatever is laid over the shell stands out from it at the corners where the front
 * meets the side and the side the back: both ways at once, so a lamp that wraps round one has no
 * slit in it there. Everywhere else it is the way the patch faces.
 */
const CORNERS = new Map(
  RINGS.flatMap(ring => [
    [ring[CORNER], [1, 0, -1]],
    [ring[REAR], [1, 0, 1]],
  ]),
);

/** The patches of the shell's right-hand half, each its triangles and the way it is looked at. */
const PATCHES = (() => {
  const { patches, face, quad } = createPatches({
    nose: 'front',
    side: 'side',
    tail: 'back',
    bonnet: 'top',
    sill: 'top',
    cabin: 'side',
    screen: 'front',
    window: 'back',
    roof: 'top',
  });
  for (let ring = 1; ring < RINGS.length; ring++) {
    const [low, high] = [RINGS[ring - 1], RINGS[ring]];
    for (let i = 1; i < low.length; i++) {
      const name = i <= CORNER ? 'nose' : i <= REAR ? 'side' : 'tail';
      quad(name, low[i - 1], low[i], high[i], high[i - 1]);
    }
  }
  // The bonnet, from its front edge back to the windscreen.
  const waist = RINGS.at(-1);
  const { middle, crease } = BONNET;
  const { foot, head, roof, cowl, screen, ridge } = CABIN;
  quad('bonnet', waist[0], waist[1], crease[0], middle[0]);
  face('bonnet', waist[1], waist[2], crease[0]);
  face('bonnet', waist[2], waist[3], crease[0]);
  face('bonnet', waist[3], waist[4], crease[0]);
  quad('bonnet', waist[4], waist[5], crease[1], crease[0]);
  quad('bonnet', middle[0], crease[0], crease[1], middle[1]);
  quad('bonnet', middle[1], crease[1], crease[2], cowl);
  quad('bonnet', crease[1], waist[5], waist[6], crease[2]);
  face('bonnet', crease[2], waist[6], foot[0]);
  // The ledge between the waist and the foot of the glass, all the way round.
  waist.slice(6).forEach((outer, i, ledge) => {
    if (!i) return;
    // The foot of the glass has no corner of its own by the ring's at the start of the back arch.
    const at = k => foot[k < 2 ? k : k - 1];
    if (i === 2) quad('sill', ledge[1], outer, foot[2], foot[1]);
    else if (i === 3) face('sill', ledge[2], outer, foot[2]);
    else quad('sill', ledge[i - 1], outer, at(i), at(i - 1));
  });
  // The windscreen, the sides of the cabin and the back window.
  quad('screen', cowl, crease[2], head[0], screen);
  face('screen', crease[2], foot[0], head[0]);
  for (let i = 1; i < foot.length; i++) {
    const name = i <= 4 ? 'cabin' : 'window';
    quad(name, foot[i - 1], foot[i], head[i], head[i - 1]);
    quad(i <= 4 ? 'cabin' : 'window', head[i - 1], head[i], roof[i], roof[i - 1]);
  }
  quad('roof', screen, head[0], roof[1], ridge[0]);
  quad('roof', ridge[0], roof[1], roof[2], ridge[1]);
  quad('roof', ridge[1], roof[2], roof[3], roof[6]);
  face('roof', roof[3], roof[4], roof[6]);
  face('roof', roof[4], roof[5], roof[6]);
  return patches;
})();

const shell = createShell(PATCHES, CORNERS);

/** Polygons laid over the body, on both sides, as one geometry (see createShell). */
export const onSuv = shell.on;

/** How far out to the side the body reaches at [z, y]. */
export const suvSide = shell.sideAt;

/**
 * The line of a wheel arch from behind the wheel at `z` over it to in front, `reach` out from the
 * wheel's middle and down to `low`: a circle squared off a little, as this car's are.
 */
export function archway(z, reach, low, steps = 10) {
  const middle = RADIUS + 0.06;
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI;
    const bend = value => Math.sign(value) * Math.abs(value) ** (2 / SQUARE);
    points.push([z + bend(Math.cos(a)) * reach, middle + bend(Math.sin(a)) * reach]);
  }
  return [[z + reach, low], ...points, [z - reach, low]];
}

/** How far out the walls at the back of the arches are. */
const DEPTH = 0.6;

/** The right-hand half of the shell, closed but for the middle (see createShell). */
const SHELL = shell.closed({
  ring: RINGS[0],
  corner: CORNER,
  arches: [-WHEEL_Z, WHEEL_Z].map(z => archway(z, ARCH, SILL)),
  sill: SILL,
  depth: DEPTH,
});

/** The wheels' places, for the vehicle's description. */
export const SUV_WHEELS = [-0.86, 0.86].flatMap(x =>
  [-WHEEL_Z, WHEEL_Z].map(z => ({ x, z, radius: RADIUS, width: 0.28 })),
);

/**
 * The lamps, as polygons laid over the body. The headlamps are split: a slim angular one with a
 * bright line along its top beside the grille, and a small one under it. The tail lamps are a
 * bright C lying on its back towards the middle, with the white reversing lamp inside it.
 */
const HEADLAMP = [
  [
    'nose',
    [
      [0.64, 0.915],
      [0.8, 0.915],
      [0.96, 0.935],
      [0.96, 1.06],
      [0.8, 1.035],
      [0.655, 1.012],
    ],
  ],
  [
    'side',
    [
      [-2.2, 0.93],
      [-1.98, 0.965],
      [-1.79, 1.062],
      [-1.83, 1.074],
      [-2.2, 1.045],
    ],
  ],
];
const TAILLAMP = [
  [
    'tail',
    [
      [0.4, 1.082],
      [0.66, 0.955],
      [0.95, 0.93],
      [0.95, 1.17],
      [0.72, 1.145],
    ],
  ],
  [
    'side',
    [
      [2.3, 0.935],
      [2.06, 0.945],
      [1.93, 1.06],
      [1.86, 1.15],
      [2.3, 1.172],
    ],
  ],
];
const SUV_LAMPS = {
  head: () =>
    onSuv(
      [
        'nose',
        [
          [0.665, 0.985],
          [0.8, 1.004],
          [0.96, 1.03],
          [0.96, 1.05],
          [0.8, 1.026],
          [0.67, 1.005],
        ],
        LAYER * 3,
      ],
      ['nose', block(0.7, 0.935, 0.76, 0.975), LAYER * 3],
      ['nose', block(0.82, 0.945, 0.88, 0.99), LAYER * 3],
      ['nose', block(0.8, 0.805, 0.86, 0.84), LAYER * 3],
    ),
  tail: () =>
    onSuv(
      [
        'tail',
        [
          [0.45, 1.082],
          [0.72, 1.098],
          [0.95, 1.112],
          [0.95, 1.158],
          [0.72, 1.134],
        ],
        LAYER * 3,
      ],
      [
        'tail',
        [
          [0.8, 0.955],
          [0.95, 0.945],
          [0.95, 1.112],
          [0.85, 1.106],
        ],
        LAYER * 3,
      ],
      [
        'side',
        [
          [2.3, 0.95],
          [2.075, 0.96],
          [1.96, 1.06],
          [1.9, 1.138],
          [2.3, 1.158],
        ],
        LAYER * 3,
      ],
    ),
  reverse: () =>
    onSuv([
      'tail',
      [
        [0.55, 1.066],
        [0.68, 0.982],
        [0.775, 0.972],
        [0.82, 1.082],
      ],
      LAYER * 3,
    ]),
};

/**
 * Everything the police car and the rapid-response car share, in `paint` (the body) painted into
 * `painted`, and the rest into `trim`: `flat` takes the pieces too small to have bevelled edges.
 * `grille` is the colour of the frame round the grille. Returns what the lamps are made of.
 */
export function buildSuv({ painted, trim, flat }, { paint, grille = CHROME, rails = DARK, mirrors = paint }) {
  const lay = (parts, color, ...pieces) => parts.add(onSuv(...pieces), color);
  painted.add(prism(mirrored(SHELL.body)), paint);
  painted.add(prism(mirrored(SHELL.inside)), DARK);

  // Dark plastic round the arches, along the sills and along the foot of the bumpers.
  for (const z of [-WHEEL_Z, WHEEL_Z]) {
    const [outer, inner] = [archway(z, ARCH + 0.06, SILL), archway(z, ARCH - 0.02, SILL)];
    lay(trim, DARK, ...outer.slice(1).map((p, i) => ['side', [outer[i], p, inner[i + 1], inner[i]], LAYER * 2]));
  }
  lay(trim, DARK, ['side', block(-WHEEL_Z + ARCH + 0.05, SILL - 0.01, WHEEL_Z - ARCH - 0.05, 0.56), LAYER * 2]);
  lay(
    trim,
    DARK,
    ['side', block(WHEEL_Z + ARCH + 0.05, SILL - 0.01, 3, 0.57), LAYER * 2],
    ['tail', block(-1, 0.4, 1, 0.575), LAYER * 2],
  );
  lay(
    trim,
    DARK,
    ['side', block(-3, SILL - 0.01, -WHEEL_Z - ARCH - 0.05, 0.505), LAYER * 2],
    ['nose', block(-1, 0.4, 1, 0.505), LAYER * 2],
  );

  // The glass: the windscreen, the band of side windows with its black pillars, and the back window.
  lay(trim, GLASS, [
    'screen',
    [
      [-1, 1.262],
      [0.8, 1.262],
      [0.665, 1.632],
      [0, 1.672],
      [-1, 1.672],
    ],
  ]);
  const glass = [
    [-0.8, 1.285],
    [-0.16, 1.632],
    [0.25, 1.65],
    [1.42, 1.642],
    [1.56, 1.628],
    [1.84, 1.36],
    [1.82, 1.315],
    [1.42, 1.302],
    [0.25, 1.285],
  ];
  lay(trim, GLASS, ['cabin', glass]);
  const pillar = (z0, z1, lean, width) => [
    [z0, 1.28],
    [z0 + width, 1.28],
    [z1 + width + lean, 1.66],
    [z1 + lean, 1.66],
  ];
  lay(
    flat,
    DARK,
    ['cabin', pillar(0.1, 0.1, 0.07, 0.16), LAYER * 2],
    ['cabin', pillar(1.07, 1.07, -0.1, 0.09), LAYER * 2],
  );
  // A thin upright in the back door's window, and the dark triangle the mirror stands on.
  lay(
    flat,
    DARK,
    ['cabin', pillar(0.92, 0.92, -0.04, 0.022), LAYER * 2],
    [
      'cabin',
      [
        [-0.8, 1.285],
        [-0.6, 1.285],
        [-0.6, 1.393],
      ],
      LAYER * 2,
    ],
  );
  lay(trim, DARK, [
    'window',
    [
      [-1, 1.25],
      [0.665, 1.25],
      [0.6, 1.72],
      [-1, 1.72],
    ],
  ]);
  lay(trim, GLASS, [
    'window',
    [
      [-1, 1.275],
      [0.62, 1.275],
      [0.55, 1.585],
      [-1, 1.6],
    ],
    LAYER * 2,
  ]);
  // A wiper at the foot of the back window, and the spoiler over it.
  flat.box(0.3, 0.025, 0.02, RUBBER, { x: 0.1, y: 1.3, z: 2.268, rx: -0.55 });
  painted.box(1.2, 0.035, 0.2, paint, { y: 1.712, z: 2.04, rx: 0.06 });
  for (const side of [-1, 1]) trim.box(0.05, 0.12, 0.2, DARK, { x: side * 0.6, y: 1.655, z: 2.045, rx: 0.06 });

  // The face: the wide grille in its frame, eight-cornered and narrower at its foot, with upright
  // ribs in pairs; the lamps at its ends; and the intake across the bumper.
  const frame = (grow, low) => [
    [0, 1.012 + grow * 0.6],
    [0.13, 1.012 + grow * 0.6],
    [0.2, 1.018 + grow * 0.6],
    [0.6, 1.018 + grow * 0.6],
    [0.635 + grow, 0.965],
    [0.52 + grow, 0.8 - grow * 0.4],
    [0.44 + grow * 0.4, low - grow],
    [0, low - grow],
  ];
  lay(trim, grille, ['nose', frame(0.022, 0.775), LAYER * 2]);
  lay(trim, '#1f2327', ['nose', frame(0, 0.775), LAYER * 3]);
  for (let i = 0; i < 8; i++) {
    const x = 0.075 + i * 0.065;
    const foot = Math.max(0.8, 0.8 + (x - 0.5) * 1.3);
    lay(flat, '#767d80', ['nose', block(x, foot, x + 0.02, 0.998), LAYER * 4]);
  }
  for (const piece of HEADLAMP) lay(trim, '#3d4a50', [...piece, LAYER * 2]);
  lay(trim, '#3d4a50', [
    'nose',
    [
      [0.735, 0.79],
      [0.9, 0.785],
      [0.93, 0.86],
      [0.76, 0.87],
    ],
    LAYER * 2,
  ]);
  lay(trim, DARK, [
    'nose',
    [
      [0, 0.545],
      [0.62, 0.55],
      [0.8, 0.575],
      [0.9, 0.6],
      [0.9, 0.735],
      [0.8, 0.728],
      [0.68, 0.66],
      [0.4, 0.64],
      [0, 0.635],
    ],
    LAYER * 2,
  ]);

  // The back: the tail lamps, a dark strip across the tailgate between long red reflectors, and
  // the bright line under the bumper with a dark mouth at each end of it.
  for (const piece of TAILLAMP) lay(trim, '#74231c', [...piece, LAYER * 2]);
  lay(trim, DARK, ['tail', block(0, 0.672, 0.66, 0.712), LAYER * 2]);
  lay(
    trim,
    '#a8331f',
    [
      'tail',
      [
        [0.66, 0.672],
        [1, 0.66],
        [1, 0.738],
        [0.66, 0.712],
      ],
      LAYER * 2,
    ],
    [
      'side',
      [
        [2.06, 0.7],
        [2.4, 0.662],
        [2.4, 0.738],
        [2.1, 0.735],
      ],
      LAYER * 2,
    ],
  );
  lay(flat, grille, [
    'tail',
    [
      [0, 0.545],
      [0.5, 0.545],
      [0.56, 0.515],
      [0.78, 0.53],
      [0.8, 0.566],
      [0, 0.566],
    ],
    LAYER * 3,
  ]);

  // The seams of the doors, the tailgate and the bonnet.
  const seam = '#23282a';
  const seams = [
    ...strips(
      [
        [-0.86, 0.56],
        [-0.92, 0.8],
        [-0.9, 1.215],
      ],
      LAYER * 2,
    ),
    ...strips(
      [
        [0.18, 0.56],
        [0.18, 1.24],
      ],
      LAYER * 2,
    ),
    ...strips(
      [
        [0.84, 0.57],
        [0.845, 0.96],
        [0.94, 1.055],
        [1.1, 1.12],
        [1.12, 1.255],
      ],
      LAYER * 2,
    ),
  ].map(strip => ['side', strip, LAYER * 2]);
  const gate = strips(
    [
      [0.685, 1.225],
      [0.7, 1.09],
      [0.655, 0.71],
    ],
    LAYER * 2,
  ).map(strip => ['tail', strip, LAYER * 2]);
  lay(flat, seam, ...seams, ...gate);
  for (const [z, y] of [
    [-0.02, 1.075],
    [0.92, 1.085],
  ]) {
    for (const side of [-1, 1]) flat.box(0.024, 0.032, 0.19, paint, { x: side * (suvSide(z, y) + 0.012), y, z });
  }

  // The mirrors on the doors, with the glass facing back, and the rails along the roof.
  for (const side of [-1, 1]) {
    trim.beam({ x: side * 0.85, y: 1.285, z: -0.68 }, { x: side * 0.97, y: 1.29, z: -0.7 }, 0.05, DARK, 0.04);
    painted.box(0.2, 0.15, 0.13, mirrors, { x: side * 1.02, y: 1.34, z: -0.72 });
    flat.box(0.17, 0.11, 0.01, '#b9cfd0', { x: side * 1.02, y: 1.34, z: -0.65 });
    const rail = [
      [-0.02, 1.735],
      [0.24, 1.802],
      [1.42, 1.8],
      [1.82, 1.725],
    ];
    rail.slice(1).forEach(([z, y], i) => {
      const [z0, y0] = rail[i];
      trim.beam({ x: side * 0.655, y: y0, z: z0 }, { x: side * 0.655, y, z }, 0.04, rails, 0.035);
    });
  }
  return { head: SUV_LAMPS.head(), tail: SUV_LAMPS.tail(), reverse: SUV_LAMPS.reverse() };
}
