// The mountains' own pieces (see MOUNTAINS in layout.js): the walls of snow the plough has left
// either side of the road's climb, the tall poles that mark the way across the plateau, up the
// valley and round the cirque, the short orange-topped posts along the hard trail, the frozen
// lake's ice, the frozen waterfall on the cirque's wall and the wooden rails along the edges
// (MOUNTAIN_RAILS in mountains.js). Only the walls of snow and the rails are solid.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { MOUNTAINS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { createFences, fenceLengths, sectorOf } from '../fences.js';
// The light as the whole game works it out, which the wall's own copy below starts from.
import '../shading.js';
import { MOUNTAIN_RAILS } from '../mountains.js';

const SNOW = new THREE.Color('#eef4fb');
/** The faint bands of the snow as it fell, one winter's storm on another, where the plough cut through them. */
const LAYER = new THREE.Color('#dde7f3');

/** The cross product (b - a) × (c - a) of three [x, y, z] points: the way a triangle wound a, b, c faces, as long as twice its area. */
const faceOf = (a, b, c) => {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
};

/**
 * Triangles with a colour at every corner, flat-shaded unless given a normal for each corner
 * (`given`, in the order of the corners): `quad` takes its corners in strip order.
 */
function createFaces() {
  const positions = [];
  const colors = [];
  const normals = [];
  const triangle = (a, b, c, color, given = null) => {
    const flat = given ? null : new THREE.Vector3(...faceOf(a, b, c)).normalize();
    [a, b, c].forEach((p, k) => {
      positions.push(p[0], p[1], p[2]);
      const tone = typeof color === 'function' ? color(p) : color;
      colors.push(tone.r, tone.g, tone.b);
      if (given) normals.push(...given[k]);
      else normals.push(flat.x, flat.y, flat.z);
    });
  };
  return {
    triangle,
    quad(a, b, c, d, color, given = null) {
      triangle(a, c, b, color, given && [given[0], given[2], given[1]]);
      triangle(b, c, d, color, given && [given[1], given[2], given[3]]);
    },
    mesh(material = vertexColorMaterial) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    },
  };
}

/**
 * The cross-section of a wall of snow, as [metres out from its line, away from the road, its share
 * of the wall's height, and whether it lies in a band of older snow]: a sheer face the plough cut on
 * the road's side, banded faintly where one snowfall lies on another, a soft rounded top that leans
 * out a little over the face, and a long slope down the far side, where the snow was thrown.
 */
const WALL = [
  [-0.93, -0.4, 0],
  [-0.92, 0.12, 0],
  [-0.925, 0.2, 1],
  [-0.92, 0.38, 1],
  [-0.93, 0.46, 0],
  [-0.925, 0.62, 0],
  [-0.93, 0.68, 1],
  [-0.94, 0.8, 1],
  [-0.99, 0.88, 0],
  [-0.97, 0.95, 0],
  [-0.86, 1, 0],
  [-0.6, 1.04, 0],
  [-0.2, 1.03, 0],
  [0.3, 0.95, 0],
  [0.9, 0.7, 0],
  [1.6, 0.32, 0],
  [2.3, -0.35, 0],
];

/** A material for snow standing up out of the ground, lit as if it faced the sky, so that it is as white as the snow it stands in. */
const snowBankMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });

/**
 * How much of the sun the sunlit snow round a wall throws back onto a face of it turned away from
 * the sky. A face turned from the sun is in the wall's own shadow, with only the sky's light on it,
 * and in the snow that is a deep blue: lit by the snow round it as well, it is a soft blue-grey.
 */
const SNOW_BOUNCE = 1.0;

/**
 * The sun's light on a face of the wall, as it is worked out for every material, but none of it on
 * a face whose own slope is turned from the sun, whichever way its normal has been tipped. Such a
 * face is in the wall's own shadow, and its tipped normal would otherwise have the sun's shadow
 * tested on it at a glancing angle, which leaves fine stripes across it. Which way the face's own
 * slope looks (`vWallNormal`) runs smoothly round a bend in the wall, as its light does, so where
 * the wall bends from the sun the light fades round the bend rather than stopping in a line.
 */
const SUN_ON_FACES = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  /* glsl */ `getDirectionalLightInfo( directionalLight, directLight );
		directLight.color *= smoothstep( 0.0, 0.2, dot( normalize( vWallNormal ), directLight.direction ) );`,
);

// A face of the wall takes the sky's light as the ground does (none of the sky's darker blue from
// below), and the light the sunlit snow throws back, more the further it is turned from the sky
// and the higher the sun.
snowBankMaterial.onBeforeCompile = shader => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 wallNormal;\nvarying vec3 vWallNormal;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWallNormal = normalMatrix * wallNormal;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWallNormal;')
    .replace('#include <lights_fragment_begin>', SUN_ON_FACES)
    .replace(
      '#include <lights_fragment_end>',
      /* glsl */ `
    #if NUM_HEMI_LIGHTS > 0
      {
        HemisphereLight hemi = hemisphereLights[ 0 ];
        float facing = 0.5 + 0.5 * dot( geometryNormal, hemi.direction );
        irradiance += ( 1.0 - facing ) * ( hemi.skyColor - hemi.groundColor );
        #if NUM_DIR_LIGHTS > 0
          float high = max( dot( directionalLights[ 0 ].direction, hemi.direction ), 0.0 );
          irradiance += directionalLights[ 0 ].color * high * ${SNOW_BOUNCE.toFixed(2)} * ( 1.0 - dot( geometryNormal, hemi.direction ) );
        #endif
      }
    #endif
    #include <lights_fragment_end>`,
    );
};

/**
 * Tips the normals of `mesh` towards the sky, by `lift` of straight up: a face of snow standing
 * up out of the ground is lit much as the ground round it, rather than in the sky's blue shade.
 */
function litLikeTheGround(mesh, lift = 1.1) {
  const normals = mesh.geometry.attributes.normal;
  const n = new THREE.Vector3();
  for (let i = 0; i < normals.count; i++) {
    n.fromBufferAttribute(normals, i);
    n.y += lift * (1 - Math.max(0, n.y));
    n.normalize();
    normals.setXYZ(i, n.x, n.y, n.z);
  }
  normals.needsUpdate = true;
  return mesh;
}

/** The most a wall of snow turns from one ring of it to the next, in radians: a sharper bend is drawn with more. */
const WALL_TURN = 0.09;

/**
 * The points of a run of a wall of snow, with more put in where the road bends sharply between two
 * of them, each as far out from the road as those either side of it, so that the wall is drawn round
 * the bend rather than in a corner.
 */
function roundBends(road, points) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [p, q] = [points[i - 1], points[i]];
    const [a, b] = [road.at(p.s), road.at(q.s)];
    const turn = Math.abs(Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz));
    const pieces = Math.ceil(turn / WALL_TURN);
    const across = ({ x, z }, c) => (x - c.x) * -c.dz + (z - c.z) * c.dx;
    const [from, to] = [across(p, a), across(q, b)];
    for (let k = 1; k < pieces; k++) {
      const t = k / pieces;
      const s = lerp(p.s, q.s, t);
      out.push({ ...road.offset(s, lerp(from, to, t)), s, height: lerp(p.height, q.height, t) });
    }
    out.push(q);
  }
  return out;
}

/** Builds it all at once (see snowWallSlices). */
export const buildSnowWalls = (group, obstacles) => runToEnd(snowWallSlices(group, obstacles));

/**
 * The walls of snow along the climb (MOUNTAINS.snowWalls), drawn from their lines, and solid.
 * It yields between its parts, so the game can build it a slice at a time (see core/slices.js).
 */
export function* snowWallSlices(group, obstacles) {
  const { road, snowWalls } = MOUNTAINS;
  const faces = createFaces();
  const tone = new THREE.Color();
  for (const run of snowWalls.runs) {
    const { side } = run;
    yield 'walls';
    const points = roundBends(road, run.points);
    const rings = points.map(({ x, z, s, height }) => {
      const p = road.at(s);
      const [ox, oz] = [-p.dz * side, p.dx * side];
      const base = terrainHeight(p.x, p.z);
      // Higher and lower in places, as the plough left it.
      const tall = height * (0.92 + 0.16 * valueNoise(s / 9, side * 3.1, 811));
      return WALL.map(([out, up, band]) => {
        const [vx, vz] = [x + ox * out, z + oz * out];
        const ground = terrainHeight(vx, vz);
        const y = up < 0 ? ground + up : Math.max(base, ground) + up * tall;
        return [vx, y, vz, out, band];
      });
    });
    yield 'walls';
    // White all over, with the cut face's older bands a shade greyer.
    const paint = ([, , , , band]) => tone.copy(SNOW).lerp(LAYER, band).clone();
    // Which way each face looks, out of the wall (the cross-section is mirrored on the road's right),
    // and at each ring the way the faces either side of it look, blended: the light runs smoothly
    // along the wall and round its bends, while the faces across it, the cut face and the rounded
    // top, keep their edges.
    const facing = rings.slice(1).map((ring, i) =>
      WALL.slice(1).map((_, k) => {
        const [a, b, c, d] = [rings[i][k], rings[i][k + 1], rings[i + 1][k], rings[i + 1][k + 1]];
        const [p, q] = [faceOf(a, c, b), faceOf(b, c, d)];
        return new THREE.Vector3(p[0] + q[0], p[1] + q[1], p[2] + q[2]).multiplyScalar(-side).normalize();
      }),
    );
    const along = (i, k) => {
      const blend = new THREE.Vector3();
      if (i > 0) blend.add(facing[i - 1][k]);
      if (i < facing.length) blend.add(facing[i][k]);
      return blend.normalize().toArray();
    };
    yield 'walls';
    // Wound so that every face looks out of the wall: the cross-section is mirrored on the road's
    // right, so the faces' corners go round the other way there.
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let k = 0; k + 1 < WALL.length; k++) {
        const [a, b, c, d] = [rings[i][k], rings[i][k + 1], rings[i + 1][k], rings[i + 1][k + 1]];
        const [here, next] = [along(i, k), along(i + 1, k)];
        if (side > 0) faces.quad(a, c, b, d, paint, [here, next, here, next]);
        else faces.quad(a, b, c, d, paint, [here, here, next, next]);
      }
      if (i % 50 === 49) yield 'walls';
    }
    // Rounded off at each end, the ends' faces looking out along the wall.
    for (const [ring, next] of [
      [rings[0], rings[1]],
      [rings.at(-1), rings.at(-2)],
    ]) {
      const middle = ring
        .reduce((sum, p) => [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]], [0, 0, 0])
        .map(v => v / ring.length);
      const [ax, az] = [ring[0][0] - next[0][0], ring[0][2] - next[0][2]];
      for (let k = 0; k < ring.length; k++) {
        const [p, q] = [ring[k], ring[(k + 1) % ring.length]];
        // Which way the triangle (p, q, middle) looks along the ground: flipped if back into the wall.
        const [ux, uy, uz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const [vx, vy, vz] = [middle[0] - p[0], middle[1] - p[1], middle[2] - p[2]];
        const along = (uy * vz - uz * vy) * ax + (ux * vy - uy * vx) * az;
        if (along >= 0) faces.triangle(p, q, middle, SNOW);
        else faces.triangle(q, p, middle, SNOW);
      }
    }
    yield 'walls';
  }
  yield 'walls';
  const walls = faces.mesh(snowBankMaterial);
  yield 'walls';
  // Which way the faces look before they are tipped to the sky, for the sun (see SUN_ON_FACES).
  walls.geometry.setAttribute('wallNormal', walls.geometry.attributes.normal.clone());
  yield 'walls';
  const mesh = litLikeTheGround(walls);
  mesh.name = 'mountains-snow-walls';
  group.add(mesh);
  obstacles.push(...snowWalls.solids);
}

/**
 * The tall poles across the plateau, up the valley and round the cirque (MOUNTAINS.poles):
 * wooden, taller than a car, with a red band and a white tip at the top, to be seen in snow and
 * cloud. Not solid: they bend.
 */
export function buildPoles(group) {
  const random = createRandom(8123);
  const parts = new PartsBuilder({ bevel: 0.02 });
  parts.box(0.13, 4.2, 0.13, '#6e5640', { y: 2.0 });
  parts.box(0.15, 0.5, 0.15, '#c8402c', { y: 3.75 });
  parts.box(0.15, 0.3, 0.15, '#f2f2ec', { y: 4.15 });
  const geometry = parts.geometry();
  const mesh = new THREE.InstancedMesh(geometry, vertexColorMaterial, MOUNTAINS.poles.length);
  const dummy = new THREE.Object3D();
  MOUNTAINS.poles.forEach(({ x, z }, i) => {
    dummy.position.set(x, terrainHeight(x, z) - 0.3, z);
    dummy.rotation.set((random() - 0.5) * 0.06, random() * Math.PI, (random() - 0.5) * 0.06);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'mountains-poles';
  group.add(mesh);

  // The short posts with orange tops along the hard trail, capped with snow.
  const post = new PartsBuilder({ bevel: 0.02 });
  post.box(0.15, 1.05, 0.15, '#7c5d3f', { y: 0.5 });
  post.box(0.2, 0.24, 0.2, '#ff7a1c', { y: 1.07 });
  post.box(0.22, 0.06, 0.22, '#f2f6fc', { y: 1.22 });
  const posts = MOUNTAINS.trail.posts;
  const markers = new THREE.InstancedMesh(post.geometry(), vertexColorMaterial, posts.length);
  posts.forEach(({ x, z, yaw }, i) => {
    dummy.position.set(x, terrainHeight(x, z) - 0.08, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    markers.setMatrixAt(i, dummy.matrix);
  });
  markers.castShadow = markers.receiveShadow = true;
  markers.name = 'mountains-trail-posts';
  group.add(markers);
}

const ICE = new THREE.MeshLambertMaterial({
  color: '#ffffff',
  vertexColors: true,
  emissive: '#7f9fd0',
  emissiveIntensity: 0.2,
  flatShading: true,
});

/** Builds it all at once (see iceSlices). */
export const buildIce = (group, obstacles = []) => runToEnd(iceSlices(group, obstacles));

/**
 * The frozen lake in the cirque (MOUNTAINS.lake): a sheet of ice on its level floor, dusted with
 * snow in drifts and clear and dark where the wind has swept it, with a white rim along the shore.
 * The car drives on the ground under it, which is level at the ice. And the frozen waterfall
 * (MOUNTAINS.icefall): columns of blue ice down the cirque's wall, over a heap of it at the foot,
 * which is solid and runs back into the wall, so nothing is left between them to be caught in.
 * It yields between its parts, so the game can build it a slice at a time (see core/slices.js).
 */
export function* iceSlices(group, obstacles = []) {
  const { lake, spot, icefall } = MOUNTAINS;
  const faces = createFaces();
  const clear = new THREE.Color('#7fa4c9');
  const glass = new THREE.Color('#a9c6e2');
  const dusted = new THREE.Color('#e6eef8');
  const rim = new THREE.Color('#f4f8fd');
  const tone = new THREE.Color();
  const RINGS = 14;
  const SIDES = 64;
  const y = lake.level + 0.05;
  const at = (k, j) => {
    const t = k / RINGS;
    const angle = (j / SIDES) * Math.PI * 2;
    const p = spot(lake.a + Math.sin(angle) * lake.across * t, lake.c + Math.cos(angle) * lake.along * t);
    return [p.x, y, p.z, t];
  };
  const paint = ([x, , z, t]) => {
    // Swept glassy by the wind, darker where it is clearest, with drifts of snow lying across it in
    // long streaks, and white along the shore.
    const dark = smoothstep(valueNoise(x / 23, z / 17, 823), 0.5, 0.75);
    const drift = smoothstep(Math.sin(x / 4.1 + z / 9.3 + valueNoise(x / 11, z / 11, 829) * 5), 0.55, 0.95);
    tone
      .copy(glass)
      .lerp(clear, dark * 0.8)
      .lerp(dusted, drift * 0.75);
    return tone.lerp(rim, smoothstep(t, 0.82, 1)).clone();
  };
  for (let k = 0; k < RINGS; k++) {
    for (let j = 0; j < SIDES; j++) {
      const [a, b, c, d] = [at(k, j), at(k, j + 1), at(k + 1, j), at(k + 1, j + 1)];
      if (k === 0) faces.triangle(a, d, c, paint);
      else faces.quad(a, b, c, d, paint);
    }
    yield 'walls';
  }
  yield 'lake';
  const sheet = faces.mesh(ICE);
  sheet.castShadow = false;
  sheet.name = 'mountains-lake-ice';
  group.add(sheet);
  yield 'lake';

  // The frozen waterfall: the wall's line straight up from where it stands, away from the lake.
  const random = createRandom(8147);
  const parts = new PartsBuilder();
  const [ux, uz] = [-Math.sin(icefall.rotation), -Math.cos(icefall.rotation)];
  const [rx, rz] = [-uz, ux];
  const wall = across => {
    const line = [];
    for (let back = -8; back <= 24; back += 1.5) {
      const [x, z] = [icefall.x + ux * back + rx * across, icefall.z + uz * back + rz * across];
      line.push([x, terrainHeight(x, z), z]);
    }
    return line;
  };
  const blue = ['#b9d6f0', '#a7c9ea', '#cfe3f6', '#93bbe2'];
  for (let across = -6; across <= 6; across += 0.9) {
    const line = wall(across);
    const top = 0.55 + 0.45 * Math.cos((across / 6) * (Math.PI / 2));
    const stop = Math.floor(line.length * (0.55 + 0.45 * top * random()));
    const radius = 0.35 + random() * 0.45 * top;
    for (let i = 0; i + 1 < stop; i++) {
      const [p, q] = [line[i], line[i + 1]];
      // Standing a little off the rock, the columns thicker where the water ran most.
      const [px, py, pz] = [p[0] - ux * radius * 0.6, p[1] + radius * 0.4, p[2] - uz * radius * 0.6];
      const [qx, qy, qz] = [q[0] - ux * radius * 0.6, q[1] + radius * 0.4, q[2] - uz * radius * 0.6];
      const length = Math.hypot(qx - px, qy - py, qz - pz);
      const piece = new THREE.CylinderGeometry(radius * (0.8 + random() * 0.3), radius, length + 0.3, 6);
      const mid = new THREE.Vector3((px + qx) / 2, (py + qy) / 2, (pz + qz) / 2);
      const up = new THREE.Vector3(qx - px, qy - py, qz - pz).normalize();
      const matrix = new THREE.Matrix4().compose(
        mid,
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up),
        new THREE.Vector3(1, 1, 1),
      );
      parts.add(piece, blue[Math.floor(random() * blue.length)], matrix);
    }
    yield 'icefall';
  }
  // The heap of ice at the foot, where the spray froze, against the wall.
  const heap = (across, back) => [icefall.x + ux * back + rx * across, icefall.z + uz * back + rz * across];
  for (let k = 0; k < 11; k++) {
    const [x, z] = heap((random() - 0.5) * 10, -7.5 + random() * 3.5);
    const size = 0.9 + random() * 0.6;
    parts.add(new THREE.IcosahedronGeometry(size, 0), blue[k % blue.length], {
      x,
      y: terrainHeight(x, z) + size * 0.2,
      z,
      sy: 0.7,
      ry: random() * 6,
    });
  }
  const [[ax, az], [bx, bz]] = [heap(-5.5, -6), heap(5.5, -6)];
  obstacles.push({ ax, az, bx, bz, radius: 3, height: 2 });
  // The foot of the columns behind the heap, up to where the wall is too steep to climb, so no car
  // is caught between the heap and the wall with no room to turn.
  const [[fx, fz], [gx, gz]] = [heap(-5.5, -0.5), heap(5.5, -0.5)];
  obstacles.push({ ax: fx, az: fz, bx: gx, bz: gz, radius: 3, height: 2 });
  const fall = parts.mesh({ material: ICE });
  fall.name = 'mountains-icefall';
  group.add(fall);
  yield 'icefall';

  // The fall above the columns, from the top of the wall: a ribbon of ice lying on the rock,
  // narrowing and wandering a little as it goes up, bulging in the middle where it is thickest.
  const ribbon = createFaces();
  const ROWS = 52;
  const ACROSS = 6;
  const lineTop = 128;
  const rows = [];
  for (let i = 0; i <= ROWS; i++) {
    const t = i / ROWS;
    const back = lerp(-2, lineTop, t);
    const half = lerp(5.2, 1.4, Math.sqrt(t)) * (0.8 + 0.4 * valueNoise(back / 11, 0.5, 851));
    const wander = (valueNoise(back / 31, 3.5, 857) - 0.5) * 9 * t;
    const row = [];
    for (let k = 0; k <= ACROSS; k++) {
      const u = k / ACROSS;
      const across = wander + (u - 0.5) * 2 * half;
      const [x, z] = [icefall.x + ux * back + rx * across, icefall.z + uz * back + rz * across];
      yield 'icefall';
      const lift = 0.5 + Math.sin(u * Math.PI) * (0.5 + 0.6 * (1 - t));
      row.push([x - ux * lift * 0.6, terrainHeight(x, z) + lift, z - uz * lift * 0.6, u, back]);
    }
    rows.push(row);
  }
  const pale = new THREE.Color('#d6e6f6');
  const paintFall = ([, , , u, back]) => {
    const streak = valueNoise(u * 5.3, back / 13, 863);
    const crust = smoothstep(valueNoise(u * 3.1 + 7, back / 6, 867), 0.62, 0.8);
    return tone
      .set(blue[Math.floor(streak * 3.99)])
      .lerp(pale, crust * 0.8)
      .clone();
  };
  // Both ways round, as it stands off the rock and can be seen from the side.
  for (let i = 0; i < ROWS; i++) {
    for (let k = 0; k < ACROSS; k++) {
      ribbon.quad(rows[i][k + 1], rows[i][k], rows[i + 1][k + 1], rows[i + 1][k], paintFall);
      yield 'icefall';
      ribbon.quad(rows[i][k + 1], rows[i + 1][k + 1], rows[i][k], rows[i + 1][k], paintFall);
    }
  }
  yield 'ribbon';
  const sheetFall = ribbon.mesh(ICE);
  sheetFall.castShadow = false;
  sheetFall.name = 'mountains-icefall-ribbon';
  group.add(sheetFall);
}

/** The land is cut into this many sectors round its middle, each with the rails that lie in it, so that those far off or behind the camera are not drawn. */
export const MOUNTAIN_RAIL_SECTORS = 6;

/** The wooden rails along the edges in one sector (see MOUNTAIN_RAILS), and solid. */
export const buildMountainRails = sector => (group, obstacles) => {
  const fences = createFences();
  for (const line of fenceLengths(MOUNTAIN_RAILS)) {
    if (sectorOf(line, MOUNTAINS, MOUNTAIN_RAIL_SECTORS) !== sector) continue;
    fences.add(line.map(({ x, z }) => ({ x, y: terrainHeight(x, z), z })));
  }
  group.add(fences.mesh());
  obstacles.push(...fences.obstacles);
};
