// The lighthouse on the headland at the beach's north end (see BEACH in layout.js): a white tower with
// one broad blue band, its lamp turning slowly from dusk on with a soft beam; the keeper's low cottage
// against the fence, its windows lit then; a bench looking out over the whole length of the sand; and
// the rail fence along the top of the cliffs.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { smoothstep } from '../../core/math.js';
import { BEACH } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { createFences } from '../fences.js';
import { terrainHeight } from '../terrain.js';
import { framer } from './frame.js';
import { WINDOWS, addChimney, addDoor, addWallLamp, addWaterButt, addWindow, gabledHouse, wallsOf } from './house.js';
import { sweep } from './timber.js';

const WHITE = '#efeadd';
const BLUE = '#4d7288';
const DARK = '#3d4144';
const HEIGHT = 17;

const STONE = '#a39c8d';
const PALE_STONE = '#b5ae9e';
/** How many faces round everything of the tower's is, few enough to be cheap and enough to read as round. */
const ROUND = 18;

/** Something round and upright about (x, z): `rows` of [height, radius], from the ground up. */
const turned = ({ x, z }, rows, color, more = {}) =>
  sweep(
    rows.map(([y]) => [x, y, z]),
    { radius: rows.map(([, r]) => r), sides: ROUND, color, worn: 0.03, crease: 40, ...more },
  );

/** The tower, from its stone foot to its cap; its lamp and the lantern's glass go in `lit`. Returns the lamp's height. */
function tower(parts, lit, spot, y) {
  const { x, z } = spot;
  const base = y + 1;
  // The foot: two steps of stone, the lower one sunk in the turf.
  parts.add(
    turned(
      spot,
      [
        [y - 0.8, 3.35],
        [y + 0.42, 3.3],
        [y + 0.5, 3.22],
      ],
      STONE,
      { worn: 0.09 },
    ),
  );
  parts.add(
    turned(
      spot,
      [
        [y + 0.45, 2.98],
        [y + 0.94, 2.94],
        [base + 0.04, 2.84],
      ],
      PALE_STONE,
      { worn: 0.07 },
    ),
  );
  // It is drawn in quickly at first and then less, and spreads again under the gallery.
  const at = t => 1.5 + 0.98 * (1 - t) ** 1.45;
  const rows = (from, to, steps) =>
    Array.from({ length: steps + 1 }, (_, k) => {
      const t = from + ((to - from) * k) / steps;
      return [base + HEIGHT * t, at(t)];
    });
  for (const [from, to, color] of [
    [0, 0.42, WHITE],
    [0.42, 0.66, BLUE],
    [0.66, 0.965, WHITE],
  ])
    parts.add(turned(spot, rows(from, to, 4), color, { seed: from + 1 }));
  // A plain course of stone where the paint changes, and the corbel that carries the gallery.
  for (const t of [0.42, 0.66])
    parts.add(
      turned(
        spot,
        [
          [base + HEIGHT * t - 0.09, at(t) + 0.02],
          [base + HEIGHT * t - 0.06, at(t) + 0.07],
          [base + HEIGHT * t + 0.06, at(t) + 0.07],
          [base + HEIGHT * t + 0.09, at(t) + 0.02],
        ],
        '#dcd5c5',
        {},
      ),
    );
  const top = base + HEIGHT;
  parts.add(
    turned(
      spot,
      [
        [top - 0.62, 1.52],
        [top - 0.5, 1.64],
        [top - 0.3, 1.68],
        [top - 0.12, 2.05],
      ],
      '#dcd5c5',
    ),
  );
  // Deep windows up the side to the land, each with its reveal and a sill, and the door in a stone frame.
  const out = framer({ x, z, rotation: -Math.PI / 2 }, y);
  for (const t of [0.2, 0.52, 0.82]) {
    const [up, r] = [1 + HEIGHT * t, at(t)];
    parts.box(0.72, 1.16, 0.2, t === 0.52 ? '#5f8297' : '#e0d9c9', out.at(0, up, r - 0.03));
    parts.box(0.46, 0.88, 0.2, DARK, out.at(0, up, r + 0.02));
    parts.box(0.05, 0.88, 0.22, WHITE, out.at(0, up, r + 0.02));
    parts.box(0.46, 0.05, 0.22, WHITE, out.at(0, up + 0.06, r + 0.02));
    parts.box(0.86, 0.1, 0.34, PALE_STONE, out.at(0, up - 0.6, r + 0.02));
  }
  // The door looks a little to the south of west, where the path comes up to it.
  const way = framer({ x, z, rotation: -Math.PI / 2 + 0.28 }, base);
  addDoor(
    parts,
    { ...way.local(0, 2.42), y: base, ry: way.rotation },
    { width: 1.0, height: 2.05, color: BLUE, frame: PALE_STONE, step: null, pane: true },
  );
  parts.box(1.9, 0.2, 0.5, PALE_STONE, way.at(0, 2.38, 2.5));
  parts.box(1.9, 0.34, 0.75, STONE, way.at(0, -0.2, 3.0));
  parts.box(1.9, 0.34, 0.7, PALE_STONE, way.at(0, -0.52, 3.5));
  // The gallery on its brackets: a floor, posts, and two rails round.
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2;
    const reach = (r, up) => [x + Math.cos(a) * r, top + up, z + Math.sin(a) * r];
    parts.add(
      sweep([reach(1.6, -0.75), reach(1.95, -0.3), reach(2.3, -0.1)], {
        radius: 0.055,
        sides: 4,
        color: DARK,
      }),
    );
    parts.add(sweep([reach(2.28, 0), reach(2.28, 1.12)], { radius: 0.03, sides: 5, color: WHITE }));
  }
  parts.add(
    turned(
      spot,
      [
        [top - 0.12, 2.4],
        [top + 0.06, 2.42],
      ],
      DARK,
    ),
  );
  for (const [up, thick] of [
    [1.12, 0.045],
    [0.62, 0.025],
    [0.32, 0.025],
  ])
    parts.add(new THREE.TorusGeometry(2.28, thick, 5, ROUND).rotateX(Math.PI / 2), WHITE, { x, y: top + up, z });
  // The lantern: a low wall, the glass between slanting bars, and a domed cap with a ball and a vane.
  parts.add(
    turned(
      spot,
      [
        [top, 1.28],
        [top + 0.5, 1.26],
        [top + 0.56, 1.34],
        [top + 0.62, 1.34],
      ],
      WHITE,
    ),
  );
  lit.add(new THREE.CylinderGeometry(1.06, 1.06, 1.75, 16), '#f4dd96', { x, y: top + 1.45, z });
  for (let k = 0; k < 8; k++) {
    for (const lean of [-1, 1]) {
      const reach = (turn, up) => [x + Math.cos(turn) * 1.12, top + up, z + Math.sin(turn) * 1.12];
      const a = (k / 8) * Math.PI * 2;
      const half = (lean * Math.PI) / 8;
      parts.add(
        sweep([reach(a - half, 0.6), reach(a, 1.45), reach(a + half, 2.3)], {
          radius: 0.03,
          sides: 4,
          color: DARK,
        }),
      );
    }
  }
  parts.add(
    turned(
      spot,
      [
        [top + 2.24, 1.2],
        [top + 2.3, 1.5],
        [top + 2.4, 1.5],
        [top + 2.62, 1.32],
        [top + 3.0, 0.86],
        [top + 3.3, 0.4],
        [top + 3.42, 0.2],
      ],
      BLUE,
      { crease: 46 },
    ),
  );
  parts.add(new THREE.SphereGeometry(0.24, 10, 7), DARK, { x, y: top + 3.55, z });
  parts.add(
    sweep(
      [
        [x, top + 3.6, z],
        [x, top + 4.7, z],
      ],
      { radius: 0.03, sides: 5, color: DARK },
    ),
  );
  parts.box(0.95, 0.05, 0.04, DARK, { x, y: top + 4.35, z, ry: 0.5 });
  parts.add(new THREE.ConeGeometry(0.13, 0.3, 4), DARK, {
    x: x + Math.cos(0.5) * 0.55,
    y: top + 4.35,
    z: z - Math.sin(0.5) * 0.55,
    rz: -Math.PI / 2,
    ry: 0.5,
  });
  return top + 1.4;
}

/** The keeper's cottage: low and white under a slate roof, its door and two windows to the turning place. */
function cottage(parts, obstacles) {
  const spot = { x: 1402, z: 880.6, rotation: 0 };
  const frame = framer(spot);
  const { at } = frame;
  const [width, depth, eave, ridge] = [6.4, 4.2, 2.85, 4.6];
  gabledHouse(parts, frame, {
    width,
    depth,
    base: 0.3,
    eave,
    ridge,
    overhang: 0.25,
    ridgeAlong: 'x',
    walls: WHITE,
    roof: '#5c6266',
    trim: '#d9d2c2',
    tiles: { courses: 8, pieces: 12, ridgeTiles: 12, tones: ['#5c6266', '#666c70', '#545a5f', '#61666b'] },
    footing: { height: 0.34, color: STONE },
  });
  const on = wallsOf(frame, { width, depth });
  const style = { ...WINDOWS.village, frame: BLUE, sill: PALE_STONE };
  for (const side of [-1, 1]) {
    addWindow(parts, on.front(side * 1.95, 1.75), { width: 0.9, height: 1.0, style, shutters: BLUE, lit: true });
    addChimney(parts, at(side * 2.55, ridge - 0.35, 0), {
      top: 1.0,
      size: 0.68,
      color: PALE_STONE,
      collar: true,
    });
    addWindow(parts, on[side < 0 ? 'left' : 'right'](0, 1.75), { width: 0.75, height: 0.85, style, lit: side > 0 });
  }
  addDoor(parts, on.front(0, 0.34), {
    width: 0.95,
    height: 1.95,
    color: BLUE,
    frame: '#d9d2c2',
    step: STONE,
    rise: 0.34,
    pane: true,
  });
  addWallLamp(parts, on.front(0.85, 2.3));
  addWaterButt(parts, on.right(-1.6, 0));
  obstacles.push({ x: spot.x, z: spot.z, halfX: 3.3, halfZ: 2.3, rotation: 0, radius: 0.1 });
}

/** The bench on the brow, of split logs: a slab with its round side down on two stout blocks, and a rail to lean on. */
function brow(parts, spot) {
  const frame = framer(spot);
  const world = (lx, ly, lz) => {
    const p = frame.at(lx, ly, lz);
    return [p.x, p.y, p.z];
  };
  for (const lz of [0.13, -0.09])
    parts.add(
      sweep([world(-0.95, 0.46, lz), world(0.95, 0.46, lz)], {
        radius: () => [0.1, 0.045],
        sides: 4,
        color: '#a08a6a',
        end: '#c7b48f',
        worn: 0.12,
        seed: lz * 9,
      }),
    );
  parts.add(
    sweep([world(-0.97, 0.82, -0.27), world(0.97, 0.82, -0.27)], {
      radius: () => [0.035, 0.12],
      sides: 4,
      color: '#a08a6a',
      end: '#c7b48f',
      worn: 0.12,
    }),
  );
  for (const side of [-0.72, 0.72]) {
    parts.add(
      sweep([world(side, -0.2, 0.02), world(side, 0.42, 0.02)], {
        radius: () => [0.07, 0.19],
        sides: 4,
        color: '#6e6252',
        worn: 0.15,
        up: [Math.sin(spot.rotation), 0, Math.cos(spot.rotation)],
      }),
    );
    parts.add(
      sweep([world(side, 0, -0.17), world(side, 0.94, -0.33)], {
        radius: 0.045,
        sides: 4,
        color: '#6e6252',
        worn: 0.15,
      }),
    );
  }
}

export const buildBeachLight = (group, obstacles) => runToEnd(beachLightSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* beachLightSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  const lit = new PartsBuilder();
  const { lighthouse } = BEACH.finds;
  const lampY = tower(parts, lit, lighthouse, terrainHeight(lighthouse.x, lighthouse.z));
  yield 'beachlight';
  obstacles.push({ x: lighthouse.x, z: lighthouse.z, radius: 3.4 });
  cottage(parts, obstacles);
  yield 'beachlight';
  // The bench, on the brow above the sand, facing down the length of it.
  {
    const spot = { x: 1383, z: 907, rotation: 0.25 };
    brow(parts, spot);
    obstacles.push({ x: spot.x, z: spot.z, halfX: 0.95, halfZ: 0.3, rotation: spot.rotation, radius: 0.1 });
  }

  // The fence along the cliffs, from the shoulder of the ridge round to the brow over the beach.
  const rim = [
    [1318, 884],
    [1326, 879],
    [1338, 876.5],
    ...Array.from({ length: 23 }, (_, k) => [1341 + k * 3, 876.5]),
    [1410, 877],
    [1414, 878.2],
    [1418, 880.2],
    [1421.4, 883],
    [1424, 886.4],
    [1425.4, 890],
    [1425.8, 893.6],
    [1425.2, 897.2],
    [1423.4, 900.6],
  ];
  const fences = createFences();
  fences.add(rim.map(([x, z]) => ({ x, y: terrainHeight(x, z), z })));
  group.add(fences.mesh());
  obstacles.push(...fences.obstacles);
  group.add(parts.mesh());

  const lamps = new THREE.MeshLambertMaterial({ color: '#56636a', emissive: '#ffd890', emissiveIntensity: 0 });
  group.add(lit.mesh({ material: lamps, castShadow: false }));
  const { beam, material } = createBeam();
  beam.position.set(lighthouse.x, lampY, lighthouse.z);
  group.add(beam);
  let time = 0;
  return {
    update(dt, night = 0) {
      time += dt;
      // Lit from early dusk, before the sky is dark.
      const lamp = smoothstep(night, 0.12, 0.5);
      lamps.emissiveIntensity = lamp * 1.4;
      beam.visible = night > 0.2;
      material.opacity = Math.max(0, night - 0.2) * 0.13;
      beam.rotation.y = time * 0.4;
    },
  };
}

/** Two long soft cones of light opposite each other, each fading out along its length, to turn about the lamp. */
function createBeam() {
  const material = new THREE.MeshBasicMaterial({
    color: '#fff1c8',
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const reach = 75;
  const cone = new THREE.ConeGeometry(4.5, reach, 16, 4, true).translate(0, -reach / 2, 0).rotateZ(Math.PI / 2);
  const { position } = cone.attributes;
  const fade = [];
  for (let i = 0; i < position.count; i++) {
    const t = Math.max(0, 1 - position.getX(i) / reach) ** 1.6;
    fade.push(t, t, t);
  }
  cone.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3));
  const beam = new THREE.Group();
  for (const turn of [0, Math.PI]) {
    const mesh = new THREE.Mesh(cone, material);
    mesh.rotation.y = turn;
    mesh.castShadow = false;
    beam.add(mesh);
  }
  beam.visible = false;
  return { beam, material };
}
