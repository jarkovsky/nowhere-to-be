// Masarykova chata: the mountain hut on the shoulder of Šerlich, built in
// 1924-25 to a design by Bohuslav Fuchs. It rises in tiers like a stack of
// boxes: a mint-green ground floor, two salmon-pink floors above it, a green
// skirt roof between each tier and a tall green hipped roof with red brick
// chimneys on top. A stone pillar on the terrace carries a bust of Masaryk.
// The track up to it is waymarked with red-white-red stripes.
import * as THREE from 'three';
import { CHATA, TRACKS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, localFrame, hipRoof, createSmoke } from '../build.js';
import { Faces, WINDOWS, addDoor, addFooting, addWallLamp, addWindow, blockGeometry, shadeByHeight } from './house.js';

const MINT = '#b8e2cd';
const SALMON = '#d6a190';
const ROOF = '#4f8466';
const SURROUND = '#a5574a';
const BRICK = '#b04a3a';
const STONE = '#8f8b80';
const FRAME = '#f1ede2';

/** The three storeys, each set back from the one below. `wall` is where the wall shows above the skirt roof below it. */
const TIERS = [
  { length: 18, depth: 12, base: 0.3, wall: 0.3, height: 3.4, color: MINT },
  { length: 16.2, depth: 10.2, base: 4.6, wall: 5.2, height: 3, color: SALMON },
  { length: 14.6, depth: 8.6, base: 8.5, wall: 9.1, height: 3, color: SALMON },
];
const middle = tier => (tier.wall + tier.base + tier.height) / 2;

/** Red-white-red waymarks, Czech style, on posts beside a track. */
function addWaymarks(parts, path) {
  for (let s = 8; s < path.length - 4; s += 24) {
    const p = path.offset(s, (Math.round(s / 24) % 2 ? 1 : -1) * 3);
    const y = terrainHeight(p.x, p.z);
    parts.box(0.22, 1.5, 0.22, '#7d6a4f', { x: p.x, y: y + 0.55, z: p.z });
    const marks = [
      [1.06, FRAME],
      [0.98, '#c8302a'],
      [0.9, FRAME],
    ];
    for (const [h, color] of marks) parts.box(0.24, 0.08, 0.24, color, { x: p.x, y: y + h, z: p.z });
  }
}

/** The flag: white over red, with a blue triangle at the hoist. Thin boxes, so it shows from both sides. */
function czechFlag(parts, x, y, z, rotation) {
  const local = localFrame(x, z, rotation);
  const width = 1.8;
  const height = 1.2;
  for (const [lx, color] of [
    [width / 2, FRAME],
    [width / 2, '#c8302a'],
  ]) {
    const p = local(lx, 0);
    const top = color === FRAME;
    parts.box(width, height / 2, 0.03, color, {
      x: p.x,
      y: y + (top ? height / 4 : -height / 4),
      z: p.z,
      ry: rotation,
    });
  }
  const wedge = new THREE.BufferGeometry();
  const t = 0.02;
  // A triangular prism: hoist edge to the middle of the flag, on both faces, closed round its edges.
  const [a, b, c] = [
    [0, height / 2, t],
    [0, -height / 2, t],
    [width / 2, 0, t],
  ];
  const [d, e, f] = [
    [0, -height / 2, -t],
    [0, height / 2, -t],
    [width / 2, 0, -t],
  ];
  const tri = [a, b, c, d, e, f, a, e, b, e, d, b, a, c, e, c, f, e, b, d, c, d, f, c];
  wedge.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3));
  wedge.computeVertexNormals();
  const hoist = local(0, 0);
  parts.add(wedge, '#2b5a9c', { x: hoist.x, y, z: hoist.z, ry: rotation });
}

export function buildHut(scene, obstacles) {
  const parts = new PartsBuilder();
  const { x, z, rotation } = CHATA;
  const y = terrainHeight(x, z);
  const local = localFrame(x, z, rotation);
  const at = (lx, ly, lz, extra = {}) => ({ ...local(lx, lz), y: y + ly, ry: rotation, ...extra });
  const [ground, first, top] = TIERS;

  const frame = { at, local, rotation };
  addFooting(parts, frame, {
    width: ground.length,
    depth: ground.depth,
    height: 0.4,
    out: 0.3,
    sink: 0.4,
    color: STONE,
  });
  // A green skirt roof round the top of each of the lower two storeys, from eaves a metre out
  // past its walls up to the walls of the storey above; and the main roof, which flares out at
  // the eaves before rising steeply to a short ridge.
  const eave = top.base + top.height - 0.1;
  const roofs = [
    { below: ground, out: 1, rim: [first.length, first.depth], rise: first.wall },
    { below: first, out: 1, rim: [top.length, top.depth], rise: top.wall },
    { below: top, out: 1.1, rim: [top.length - 0.6, top.depth - 0.6], rise: eave + 1 },
  ];
  for (const { below, out, rim, rise } of roofs) {
    const low = below.base + below.height - 0.1;
    // Each storey's walls go up to where its roof crosses them, `out` in from the eaves: a wall
    // stopping at the eaves would leave a gap under the roof all round.
    const wall = low + ((rise - low) * out) / ((below.length + out * 2 - rim[0]) / 2);
    // They are darker under the eaves, and the ground floor towards the ground; each roof is lighter higher up.
    const shading = { ground: below === ground, under: 0.9 };
    parts.add(blockGeometry(below.length, below.depth, below.base, wall, shading), below.color, at(0, 0, 0));
    const skirt = hipRoof(below.length + out * 2, below.depth + out * 2, low, ...rim, rise);
    parts.add(
      shadeByHeight(skirt, [
        [low, 0.84],
        [rise, 1.04],
      ]),
      ROOF,
      at(0, 0, 0),
    );
  }
  const main = hipRoof(top.length - 0.6, top.depth - 0.6, eave + 1, 6.4, 0.4, eave + 6.2);
  parts.add(
    shadeByHeight(main, [
      [eave + 1, 0.88],
      [eave + 6.2, 1.06],
    ]),
    ROOF,
    at(0, 0, 0),
  );
  parts.box(6.6, 0.22, 0.5, '#44735a', at(0, eave + 6.25, 0)); // ridge

  // Windows: tall white ones on the ground floor, small ones with red-brown surrounds above.
  // Each is given 3 cm out from its wall, and faces away from the middle of the hut. The glass is
  // dark by day, and about half of them are lit at night.
  const style = { ...WINDOWS.farmhouse, frame: FRAME, border: 0.08, sill: null };
  const window = (lx, ly, lz, { w = 0.9, h = 0.9, surround = SURROUND, end = false } = {}) => {
    const out = Math.sign(end ? lx : lz);
    const place = end
      ? at(lx - out * 0.03, ly, lz, { ry: rotation + (out * Math.PI) / 2 })
      : at(lx, ly, lz - out * 0.03, { ry: rotation + (out < 0 ? Math.PI : 0) });
    if (surround) {
      const board = new Faces().box(
        [-w / 2 - 0.25, -h / 2 - 0.25, -0.03],
        [w / 2 + 0.25, h / 2 + 0.25, 0.03],
        surround,
      );
      parts.add(board.geometry(), null, place);
    }
    // On its surround, where there is one.
    const on = surround
      ? { ...place, x: place.x + Math.sin(place.ry) * 0.03, z: place.z + Math.cos(place.ry) * 0.03 }
      : place;
    addWindow(parts, on, { width: w, height: h, style, share: 0.5 });
  };
  for (const side of [1, -1]) {
    const front = side * (ground.depth / 2 + 0.03);
    for (const lx of [-7, -4.6, -2.2, 0.2, 2.6]) window(lx, 2.2, front, { w: 1.2, h: 1.4, surround: null });
    for (const lx of [-6, -3.6, -1.2, 1.2, 3.6, 6]) window(lx, middle(first), side * (first.depth / 2 + 0.03));
    // The middle of the top floor carries the name board instead of a window.
    for (const lx of [-5.2, -2.8, 2.8, 5.2]) window(lx, middle(top), side * (top.depth / 2 + 0.03));
    for (const lz of [-3, 0, 3]) window(side * (first.length / 2 + 0.03), middle(first), lz, { end: true });
    for (const lz of [-1.6, 1.6]) window(side * (top.length / 2 + 0.03), middle(top), lz, { end: true });
  }
  for (const lz of [-3.5, 0, 3.5])
    window(ground.length / 2 + 0.03, 2.2, lz, { w: 1.2, h: 1.4, surround: null, end: true });

  // The front door, under a little green canopy.
  const door = ground.depth / 2;
  addDoor(parts, at(5.6, 0.44, door), {
    width: 1.4,
    height: 2.2,
    color: '#3f5f50',
    frame: FRAME,
    step: null,
    pane: true,
  });
  addWallLamp(parts, at(4.4, 2.7, door));
  parts.box(2.4, 0.14, 1.3, ROOF, at(5.6, 2.95, door + 0.6, { rx: 0.2 }));
  parts.box(3.2, 0.24, 2.2, '#a39f92', at(5.6, 0.32, door + 1.1)); // step

  // A lower wing at the west end.
  const wing = { x: -ground.length / 2 - 3, length: 6, depth: 8 };
  addFooting(parts, frame, {
    x: wing.x,
    z: -0.5,
    width: wing.length,
    depth: wing.depth,
    height: 0.4,
    out: 0.2,
    sink: 0.4,
    color: STONE,
  });
  // Its roof rises 2 m over the 3.8 m from its eaves to the ridge, and its walls go up to meet it, 0.8 m in.
  const wingWall = 3.3 + (2 * 0.8) / 3.8;
  parts.add(blockGeometry(wing.length, wing.depth, 0.3, wingWall, { under: 0.9 }), MINT, at(wing.x, 0, -0.5));
  const wingRoof = hipRoof(wing.length + 1.6, wing.depth + 1.6, 3.3, 0, wing.depth - wing.length, 5.3);
  parts.add(
    shadeByHeight(wingRoof, [
      [3.3, 0.84],
      [5.3, 1.04],
    ]),
    ROOF,
    at(wing.x, 0, -0.5),
  );
  for (const lz of [-2.6, 1.6])
    window(wing.x - wing.length / 2 - 0.03, 2, lz, { w: 1.1, h: 1.2, surround: null, end: true });
  window(wing.x, 2, wing.depth / 2 - 0.47, { w: 1.1, h: 1.2, surround: null });

  // Red brick chimneys through the main roof.
  const chimneys = [
    [-3, -1.6, 2],
    [3.6, 1.2, 2.3],
  ];
  for (const [lx, lz, above] of chimneys) {
    parts.box(0.9, 4, 0.9, BRICK, at(lx, eave + 4.2 + above - 2, lz));
    parts.box(1.1, 0.2, 1.1, '#8c3a2e', at(lx, eave + 4.2 + above, lz));
  }

  // The stone pillar with Masaryk's bust, on the terrace in front.
  const bust = { lx: -5.5, lz: door + 3 };
  parts.box(1.1, 2.4, 1.1, STONE, at(bust.lx, 1.2, bust.lz));
  parts.box(0.8, 0.35, 0.45, '#5b6457', at(bust.lx, 2.6, bust.lz));
  parts.add(new THREE.IcosahedronGeometry(0.27, 1), '#5b6457', at(bust.lx, 3.02, bust.lz));

  // Benches and tables out front.
  for (const lx of [-1, 4.6]) {
    // Out here the ground starts to slope away from the level pad, so each set stands on its own spot.
    const spot = local(lx, door + 5.1);
    const rise = terrainHeight(spot.x, spot.z) - y - 0.05;
    parts.box(2.4, 0.12, 0.5, '#8a6446', at(lx, rise + 0.62, door + 4.2));
    parts.box(2.4, 0.1, 1, '#8a6446', at(lx, rise + 1.02, door + 5.1));
    parts.box(2.4, 0.12, 0.5, '#8a6446', at(lx, rise + 0.62, door + 6));
    for (const side of [-1, 1]) {
      parts.box(0.12, 1.2, 0.8, '#5f4532', at(lx + side, rise + 0.4, door + 5.1));
      // A runner along each end under both benches, carrying them.
      parts.box(0.12, 0.1, 2.3, '#5f4532', at(lx + side, rise + 0.51, door + 5.1));
    }
  }

  // Flagpole beside the hut.
  const pole = local(wing.x - 1, door + 3);
  const poleY = terrainHeight(pole.x, pole.z);
  parts.add(new THREE.CylinderGeometry(0.07, 0.09, 8, 6), '#d9d6cc', { x: pole.x, y: poleY + 4, z: pole.z });
  czechFlag(parts, pole.x, poleY + 7.3, pole.z, rotation + 0.4);

  addWaymarks(parts, TRACKS.find(track => track.id === 'chata').path);
  scene.add(parts.mesh());

  // The walls of the hut and of its wing, round their plinths.
  obstacles.push(
    {
      ...local(0, 0),
      halfX: ground.length / 2 + 0.3,
      halfZ: ground.depth / 2 + 0.3,
      rotation,
      radius: 0,
      tall: eave + 6,
    },
    {
      ...local(wing.x, -0.5),
      halfX: wing.length / 2 + 0.2,
      halfZ: wing.depth / 2 + 0.2,
      rotation,
      radius: 0,
      tall: 5.3,
    },
    // The step stands up out of the slope in front of the door.
    { ...local(5.6, door + 1.1), halfX: 1.6, halfZ: 1.1, rotation, radius: 0 },
  );
  obstacles.push({ ...local(bust.lx, bust.lz), radius: 0.8 }, { ...pole, radius: 0.3 });
  for (const lx of [-1, 4.6]) obstacles.push({ ...local(lx, door + 5.1), radius: 1.3 });

  const [lx, lz, above] = chimneys[1];
  const smoke = createSmoke(scene, at(lx, eave + 4.6 + above, lz), { count: 7, rate: 0.1, rise: 9, size: 0.6 });
  return {
    /** Where the name board goes: in the middle of the top floor, facing out. */
    nameBoard: { ...at(0, middle(top), top.depth / 2 + 0.1), yaw: rotation },
    update: smoke.update,
  };
}
