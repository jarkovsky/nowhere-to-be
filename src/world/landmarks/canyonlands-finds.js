// The small finds in the canyonlands: the ledges of the hard trail, each wheel's work to climb, and the cairns that show
// where it goes; the spiral in the slot that a blade of light crosses while the sun stands highest; the round bowl
// at the slot's end, which gives a horn back three times; and a tumbleweed that the wind takes over the flat.
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep } from '../../core/math.js';
import { CANYONLANDS, CANYONLANDS_LIE } from '../canyonlands.js';
import { rockMaterial } from '../rocks.js';
import { HAZE } from '../sky.js';
import { terrainHeight } from '../terrain.js';
import { rayOnto } from './canyonlands-laid.js';
import { spiralGeometry } from './canyonlands-paintings.js';
import { fromMiddle, lies, slotMaterial } from './canyonlands-walls.js';

const { middle, bowl } = CANYONLANDS_LIE;
const trail = CANYONLANDS.ways.find(({ id }) => id === 'canyonlands-slickrock').path;
const TONES = ['#c97b4c', '#d48a58', '#bd6f45', '#c4794a'].map(tone => new THREE.Color(tone));

// --- The hard trail's ledges and cairns ---------------------------------------------------------------

/**
 * A flat stone with `sides` uneven corners, [long, high, broad] in size about its middle and its corners worn off by `worn`:
 * put into `out`, { positions, colors, index }, where `at` puts it.
 */
function flag(out, at, [long, high, broad], { sides = 9, worn = 0.12, tone, random }) {
  const reach = Array.from({ length: sides }, () => 0.88 + random() * 0.16);
  const spot = new THREE.Vector3();
  // Its foot, its shoulder, its top, and the middle of that.
  const rows = [
    [1.02, -0.5, 0.72],
    [1, 0.5 - worn, 0.86],
    [1 - worn * 0.9, 0.5, 1.02],
  ];
  // Broken straight along its sides, its corners knocked off: they lie evenly along the edge of it, not by the angle.
  const edge = Array.from({ length: sides }, (_, k) => {
    let along = (((k + 0.5 + (random() - 0.5) * 0.5) / sides) % 1) * 2 * (long + broad);
    let place;
    if (along < long) place = [along - long / 2, -broad / 2];
    else if ((along -= long) < broad) place = [long / 2, along - broad / 2];
    else if ((along -= broad) < long) place = [long / 2 - along, broad / 2];
    else place = [-long / 2, broad / 2 - (along - long)];
    return place;
  });
  const corner = (k, row) => {
    const [out1, up, bright] = rows[row];
    const [x, z] = edge[k % sides];
    // Its worn edge is as broad at its ends as along it.
    const by = reach[k % sides];
    const less = (1 - out1) * Math.min(long, broad);
    const within = v => v * by - Math.sign(v) * Math.min(less, Math.abs(v * by));
    return [[within(x), up * high, within(z)], bright];
  };
  const face = corners => {
    for (const [place, bright] of corners) {
      spot.fromArray(place).applyMatrix4(at);
      out.index.push(out.positions.length / 3);
      out.positions.push(spot.x, spot.y, spot.z);
      out.colors.push(tone.r * bright, tone.g * bright, tone.b * bright);
    }
  };
  for (let k = 0; k < sides; k++) {
    for (const row of [0, 1]) {
      face([corner(k, row), corner(k, row + 1), corner(k + 1, row)]);
      face([corner(k + 1, row), corner(k, row + 1), corner(k + 1, row + 1)]);
    }
    face([corner(k, 2), [[0, 0.5 * high, 0], 1.02], corner(k + 1, 2)]);
  }
}
const begun = () => ({ positions: [], colors: [], index: [] });
function shapeOf({ positions, colors, index }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
const stone = geometry => {
  const mesh = new THREE.Mesh(geometry, rockMaterial);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

/** Where the trail goes up over ledges, as shares of its length, and how many there are at each. */
const FLIGHTS = [
  [0.11, 3],
  [0.23, 2],
  [0.54, 3],
  [0.68, 3],
  [0.84, 2],
];
/** How far apart the ledges of a flight are and how much of each shows, in metres. */
const TREAD = 2.7;

/** The ledges, which every wheel feels. */
export function* ledgesSlices(group, kit) {
  const random = createRandom(6521);
  const at = new THREE.Matrix4();
  const turned = new THREE.Matrix4();
  const [side, up, on] = [0, 0, 0].map(() => new THREE.Vector3());
  // Drawn together: there is little to them.
  const middleOf = trail.at(0.5 * trail.length);
  const all = begun();
  for (const [share, count] of FLIGHTS) {
    for (let k = 0; k < count; k++) {
      const s = share * trail.length + (k - (count - 1) / 2) * TREAD;
      const p = trail.offset(s, (random() - 0.5) * 0.3);
      const { dx, dz } = trail.at(s);
      const h = (along, aside) => terrainHeight(p.x + dx * along - dz * aside, p.z + dz * along + dx * aside);
      // It lies as the rock under it does.
      side.set(-dz * 3, h(0, 1.5) - h(0, -1.5), dx * 3).normalize();
      on.set(dx * 1.2, h(0.6, 0) - h(-0.6, 0), dz * 1.2).normalize();
      up.crossVectors(on, side).normalize();
      if (up.y < 0) up.negate();
      on.crossVectors(side, up).normalize();
      // Two or three of them side by side, as one bed of rock broken across, each its own size and set its own way.
      const parts = random() < 0.5 ? 2 : 3;
      let from = -2.3 - random() * 0.3;
      for (let n = 0; n < parts; n++) {
        const long = (4.8 / parts) * (0.86 + random() * 0.28);
        const size = [long, 0.5, 1.3 + random() * 0.9];
        const shows = 0.07 + random() * 0.05;
        const [aside, along] = [from + long / 2, (random() - 0.5) * 0.7];
        from += long + 0.04;
        const [px, pz] = [p.x + dx * along - dz * aside, p.z + dz * along + dx * aside];
        at.makeBasis(side, up, on).multiply(turned.makeRotationY((random() - 0.5) * 0.5));
        at.setPosition(px, terrainHeight(px, pz) + shows - size[1] / 2, pz);
        const tone = TONES[Math.floor(random() * TONES.length)];
        const seed = 6529 + Math.floor(random() * 1e5);
        const one = begun();
        flag(one, new THREE.Matrix4(), size, { sides: 9, worn: 0.1, tone, random: createRandom(seed) });
        kit.placeBoulder(shapeOf(one), at.elements);
        flag(all, at, size, { sides: 9, worn: 0.1, tone, random: createRandom(seed) });
      }
    }
    yield 'ledges';
  }
  const mesh = stone(shapeOf(all).translate(-middleOf.x, 0, -middleOf.z));
  mesh.position.set(middleOf.x, 0, middleOf.z);
  group.add(mesh);
}

/** Where the cairns stand: metres along the trail as a share of it, and which side of it. */
const CAIRNS = [
  [0.05, 1],
  [0.16, -1],
  [0.3, 1],
  [0.47, -1],
  [0.61, 1],
  [0.76, -1],
  [0.91, 1],
];
export function* cairnsSlices(group, obstacles) {
  const random = createRandom(6547);
  const at = new THREE.Matrix4();
  const all = begun();
  for (const [share, side] of CAIRNS) {
    const { x, z } = trail.offset(share * trail.length, side * 3.9);
    let y = terrainHeight(x, z) - 0.08;
    let wide = 0.85 + random() * 0.2;
    const count = 4 + Math.floor(random() * 3);
    for (let k = 0; k < count; k++) {
      const high = 0.15 + random() * 0.1;
      const aside = k ? 0.05 : 0;
      at.makeRotationFromEuler(new THREE.Euler((random() - 0.5) * 0.12, random() * 6.3, (random() - 0.5) * 0.12));
      at.setPosition(x + (random() - 0.5) * aside * 2, y + high / 2, z + (random() - 0.5) * aside * 2);
      const tone = TONES[Math.floor(random() * TONES.length)];
      flag(all, at, [wide, high, wide * (0.7 + random() * 0.25)], { sides: 7, worn: 0.16, tone, random });
      y += high * 0.94;
      wide *= 0.74 + random() * 0.12;
    }
    obstacles.push({ x, z, radius: 0.4 });
  }
  yield 'cairns';
  group.add(stone(shapeOf(all)));
}

// --- The spiral and the blade of light ----------------------------------------------------------------

/** Light on the rock, or in the dust of the air: `into` says how bright by `vAt`, where in it a point is. */
const SHINE = { value: 0 };
const SWEEP = { value: 0 };
const GONE = { value: 0 };
function light(color, into) {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { shine: SHINE, sweep: SWEEP, gone: GONE });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 spot;\nvarying vec2 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = spot;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vAt;\nuniform float shine;\nuniform float sweep;\nuniform float gone;',
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${into}`);
  };
  // The blade and the beam are changed by the same words, but not to the same end.
  material.customProgramCacheKey = () => into;
  return material;
}
/** The line of light down the rock: bright and thin, drawn to a point under the spiral, and soft all round. */
const bladeMaterial = light(
  '#ffdf9f',
  /* glsl */ `
    float fallen = smoothstep( -1.9, 2.5, vAt.y );
    float off = abs( vAt.x - sweep - vAt.y * 0.07 );
    float half_ = mix( 0.03, 0.13, fallen );
    float line = exp( - off * off / ( half_ * half_ ) );
    float round_ = exp( - off * off * 3.2 );
    float ends = smoothstep( -2.3, -1.2, vAt.y ) * ( 1.0 - smoothstep( 1.4, 2.8, vAt.y ) );
    diffuseColor.a = shine * ends * ( line * 0.5 + round_ * 0.12 );
  `,
);
/** The shaft it comes down in, with dust turning in it. */
const beamMaterial = light(
  '#ffd2a0',
  /* glsl */ `
    float soft = exp( - vAt.x * vAt.x * 5.5 );
    float along_ = smoothstep( 0.0, 0.08, vAt.y ) * ( 1.0 - smoothstep( 0.45, 1.0, vAt.y ) );
    float drift = 0.8 + 0.2 * sin( vAt.x * 7.0 + vAt.y * 26.0 + gone * 0.5 ) * sin( vAt.x * 4.0 - vAt.y * 17.0 - gone * 0.31 );
    vec2 cell = vec2( vAt.x * 11.0, vAt.y * 74.0 + gone * 0.22 );
    float kept = fract( sin( dot( floor( cell ), vec2( 12.99, 78.23 ) ) ) * 43758.5 );
    float mote = step( 0.955, kept ) * ( 1.0 - smoothstep( 0.05, 0.24, length( fract( cell ) - 0.5 ) ) );
    diffuseColor.a = shine * soft * along_ * ( 0.055 * drift + 0.3 * mote );
  `,
);

/** Where it is looked for from, on the slot's floor, and which way: at the rock ahead where the slot bends. */
const SPIRAL = { from: [-259.5, -209], to: [-254, -238], up: 4.2, scale: 3.1 };

/** The spiral on the slot's rock, `slot` being the group that has it, and the light over it. Gives back what moves it. */
export function* bladeSlices(group, slot) {
  const own = fromMiddle(group);
  const { from, to, up, scale } = SPIRAL;
  const away = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [fx, fz] = [(to[0] - from[0]) / away, (to[1] - from[1]) / away];
  const base = lies(...from);
  const hits = rayOnto(slot, [to[0], base + up, to[1]], 14);
  yield 'spiral';
  // The rock as a net of points, `u` metres to the right and `v` up from the spiral's middle.
  const [WIDE, TALL, STEP] = [1.9, 2.9, 0.38];
  const [across, rows] = [Math.round((WIDE * 2) / STEP) + 1, Math.round((TALL * 2) / STEP) + 1];
  const net = [];
  let last = away;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < across; i++) {
      const [u, v] = [i * STEP - WIDE, j * STEP - TALL];
      const start = [from[0] - fz * u, base + up + v, from[1] + fx * u];
      last = hits(start, [fx, 0, fz], 60) ?? last;
      net.push([start[0] + fx * last, start[1], start[2] + fz * last]);
    }
    if (j % 4 === 3) yield 'spiral';
  }
  const onto = (u, v) => {
    const i = clamp((u + WIDE) / STEP, 0, across - 1.001);
    const j = clamp((v + TALL) / STEP, 0, rows - 1.001);
    const [i0, j0] = [Math.floor(i), Math.floor(j)];
    const [s, t] = [i - i0, j - j0];
    const [a, b, c, d] = [0, 1, across, across + 1].map(more => net[j0 * across + i0 + more]);
    return [0, 1, 2].map(n => lerp(lerp(a[n], b[n], s), lerp(c[n], d[n], s), t));
  };
  /** A hand's breadth out of the rock, for what is laid on it to stay clear of its faces. */
  const clear = (place, by) => [place[0] - fx * by, place[1], place[2] - fz * by];
  const pecked = spiralGeometry((u, v) => clear(onto(u * scale, v * scale), 0.05), '#b4553a');
  // It is lit as the rock is that it is pecked into.
  const { count } = pecked.attributes.position;
  pecked.setAttribute('inside', new THREE.BufferAttribute(new Float32Array(count).fill(1), 1));
  const spiral = new THREE.Mesh(pecked, slotMaterial);
  yield 'spiral';
  const blade = new THREE.BufferGeometry();
  const spots = [];
  const index = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < across; i++) {
      spots.push(i * STEP - WIDE, j * STEP - TALL);
      if (j && i) {
        const k = j * across + i;
        index.push(k - across - 1, k - across, k - 1, k - 1, k - across, k);
      }
    }
  blade.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      net.flatMap(p => clear(p, 0.1)),
      3,
    ),
  );
  blade.setAttribute('spot', new THREE.Float32BufferAttribute(spots, 2));
  blade.setIndex(index);
  const shone = new THREE.Mesh(blade, bladeMaterial);
  // The shaft comes down the slot from the gap over it: the steepest way from the spiral up to the sky that nothing stands in.
  const foot = clear(onto(0, 0.4), 0.2);
  const above = rayOnto(slot, [foot[0] - fx * 4, foot[1] + 11, foot[2] - fz * 4], 17);
  yield 'spiral';
  let best = null;
  for (let k = 0; k < 60; k++) {
    const [lean, turn] = [0.1 + Math.floor(k / 12) * 0.13, ((k % 12) - 5.5) * 0.24];
    const [side, on] = [Math.sin(turn) * lean, -Math.cos(turn) * lean];
    const up = new THREE.Vector3(fx * on - fz * side, 1, fz * on + fx * side).normalize();
    const free = above([foot[0] - fx * 0.3, foot[1] + 0.3, foot[2] - fz * 0.3], up.toArray(), 40) ?? 40;
    if (!best || free > best.free + 1) best = { free, up };
    if (free === 40) break;
    if (k % 12 === 11) yield 'spiral';
  }
  const long = Math.min(best.free, 24);
  const beam = new THREE.BufferGeometry();
  const [corners, shares, faces] = [[], [], []];
  for (let k = 0; k < 3; k++) {
    // Three sheets through one line, so that it is as broad from wherever it is seen.
    const across = new THREE.Vector3(-fz, 0, fx).applyAxisAngle(best.up, (k * Math.PI) / 3);
    const first = corners.length / 3;
    for (const [end, wide] of [
      [0, 0.55],
      [1, 1.25],
    ])
      for (const side of [-1, 1]) {
        corners.push(
          ...foot.map((v, n) => v + best.up.getComponent(n) * long * end + across.getComponent(n) * side * wide),
        );
        shares.push(side, end);
      }
    faces.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }
  beam.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  beam.setAttribute('spot', new THREE.Float32BufferAttribute(shares, 2));
  beam.setIndex(faces);
  const dust = new THREE.Mesh(beam, beamMaterial);
  shone.renderOrder = 3;
  dust.renderOrder = 4;
  own.add(spiral, shone, dust);
  let time = 0;
  const show = () => {
    shone.visible = dust.visible = SHINE.value > 0.01;
  };
  show();
  return {
    at: [...foot],
    update(dt) {
      time = (time + dt) % 1000;
      // Only while the sun is at its highest and no cloud is before it.
      const high = smoothstep(HAZE.sunDirection[1], 0.41, 0.43) * smoothstep(HAZE.glow[0], 0.35, 0.5);
      SHINE.value += clamp(high - SHINE.value, -dt / 5, dt / 5);
      // It crosses the spiral from one side to the other and back, as slowly as a shadow goes.
      SWEEP.value = Math.sin(time / 26) * 0.75;
      dust.position.set(-fz * SWEEP.value, 0, fx * SWEEP.value);
      GONE.value = time;
      show();
    },
  };
}

// --- The echo ------------------------------------------------------------------------------------------

/** What comes back: how long after the horn, from how far off and which way round. Each is longer in coming, and from further. */
const ANSWERS = [
  { after: 0.95, away: 32, turn: -1.9 },
  { after: 2.05, away: 48, turn: 0.4 },
  { after: 3.35, away: 66, turn: 2.3 },
];
/** The least time between two of them, however late the first came. */
const BETWEEN = 0.8;

/** The horn is given back in the round bowl and only there. */
export function buildEcho() {
  const [x, z] = [bowl[0] + middle.x, bowl[1] + middle.z];
  const reach = bowl[2] + 3;
  const heard = { next: ANSWERS.length, since: 0, last: -Infinity, x: 0, z: 0, say: null };
  return {
    hearHorn(px, pz, say) {
      if (Math.hypot(px - x, pz - z) > reach) return;
      // One sounded while others are still to come begins it all again.
      Object.assign(heard, { next: 0, since: 0, last: -Infinity, x: px, z: pz, say });
    },
    update(dt) {
      if (heard.next >= ANSWERS.length) return;
      heard.since += dt;
      const { after, away, turn } = ANSWERS[heard.next];
      if (heard.since < after || heard.since - heard.last < BETWEEN) return;
      heard.next++;
      heard.last = heard.since;
      heard.say(heard.x + Math.cos(turn) * away, heard.z + Math.sin(turn) * away);
    },
  };
}

// --- The tumbleweed -----------------------------------------------------------------------------------

/** Where the wind takes it from and to, and how large it is. */
const ROLL = { from: [-4, 238], to: [118, 148], radius: 0.62 };

/** A ball of dry twigs, each a thin bent blade seen from both sides. */
function tumbleweedGeometry() {
  const random = createRandom(6553);
  const [positions, colors] = [[], []];
  const [dark, pale] = ['#8a6a43', '#cdab74'].map(tone => new THREE.Color(tone));
  const [a, b, c, side] = [0, 0, 0, 0].map(() => new THREE.Vector3());
  const tone = new THREE.Color();
  const way = () => {
    const [up, turn] = [random() * 2 - 1, random() * Math.PI * 2];
    const r = Math.sqrt(1 - up * up);
    return [Math.cos(turn) * r, up, Math.sin(turn) * r];
  };
  for (let k = 0; k < 150; k++) {
    // From somewhere inside it out to its skin, and on round along that.
    a.fromArray(way()).multiplyScalar(0.15 + random() * 0.5);
    b.fromArray(way())
      .lerp(a, 0.45)
      .normalize()
      .multiplyScalar(0.82 + random() * 0.14);
    c.fromArray(way())
      .lerp(b, 0.6)
      .normalize()
      .multiplyScalar(0.9 + random() * 0.12);
    side
      .subVectors(b, a)
      .cross(c.clone().sub(b))
      .normalize()
      .multiplyScalar(0.018 + random() * 0.012);
    tone.copy(dark).lerp(pale, random());
    for (const [one, other, w0, w1] of [
      [a, b, 1, 1],
      [b, c, 1, 0.3],
    ]) {
      const p = [one, one, other, other].map((v, n) =>
        v.clone().addScaledVector(side, (n % 2 ? 1 : -1) * (n < 2 ? w0 : w1)),
      );
      for (const i of [0, 1, 2, 2, 1, 3]) {
        positions.push(...p[i].toArray());
        colors.push(tone.r, tone.g, tone.b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  // Lit as the ball it is.
  const normals = new Float32Array(positions);
  const n = new THREE.Vector3();
  for (let i = 0; i < normals.length; i += 3) n.fromArray(normals, i).normalize().toArray(normals, i);
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return geometry;
}
const twigMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

export function buildTumbleweed(group) {
  const weed = new THREE.Mesh(tumbleweedGeometry(), twigMaterial);
  weed.scale.setScalar(ROLL.radius);
  weed.castShadow = true;
  group.add(weed);
  const { from, to, radius } = ROLL;
  const away = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [dx, dz] = [(to[0] - from[0]) / away, (to[1] - from[1]) / away];
  const state = { along: 0, speed: 0, time: 0, rested: 0, x: 0, z: 0, y: 0 };
  // It rolls about the level line across its way.
  const axle = new THREE.Vector3(dz, 0, -dx);
  const turn = new THREE.Quaternion();
  const update = (dt, night, player) => {
    state.time = (state.time + dt) % 1000;
    const near = player ? Math.hypot(player.x - state.x, player.z - state.z) : Infinity;
    if (state.along >= away) {
      // It has caught on something. It sets out again from the other side once nobody is by to see.
      state.rested += dt;
      if (state.rested > 20 && near > 150) Object.assign(state, { along: 0, speed: 0, rested: 0 });
    } else {
      // The wind comes in gusts, and between them it lies still a moment.
      const gust = smoothstep(Math.sin(state.time * 0.42) + 0.5 * Math.sin(state.time * 1.07), -0.1, 1.1);
      const ahead = player && (player.x - state.x) * dx + (player.z - state.z) * dz > -1;
      const wanted = near < 5 && ahead ? 0 : gust * 3.4;
      state.speed += (wanted - state.speed) * (1 - Math.exp(-dt * (wanted ? 1.1 : 4)));
      const step = Math.min(away - state.along, state.speed * dt);
      state.along += step;
      weed.quaternion.premultiply(turn.setFromAxisAngle(axle, step / radius));
    }
    const wander = Math.sin(state.along / 17) * 3.4;
    state.x = middle.x + from[0] + dx * state.along - dz * wander;
    state.z = middle.z + from[1] + dz * state.along + dx * wander;
    // Uneven as it is, it hops a little as it goes.
    const hop = Math.abs(Math.sin(state.along * 1.15)) * 0.22 * clamp(state.speed / 3, 0, 1);
    state.y = terrainHeight(state.x, state.z) + radius * 0.9 + hop;
    weed.position.set(state.x, state.y, state.z);
  };
  update(0, 0, null);
  return { weed: state, update };
}
