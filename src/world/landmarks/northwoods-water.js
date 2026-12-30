// The northwoods' water, all in one mesh: the still lakes, which mirror the sky and the white range
// beyond the land, and the river, streaked by its current, spread thin over its gravel and white over
// its rapids. Nothing is drawn twice for the mirror: the range is looked up in a small picture of the
// skyline (see northwoods-range.js), where the line back off the water would meet it.
import * as THREE from 'three';
import { clamp, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { SWAY, detailMap } from '../detail.js';
import { NORTHWOODS, NORTHWOODS_LIE } from '../northwoods.js';
import { HAZE } from '../sky.js';
import { terrainHeight } from '../terrain.js';
import { ROUND, SKYLINE, skylineSlices } from './northwoods-range.js';

/** The side of the squares it is laid in, in metres. */
const CELL = 7;

const BED = new THREE.Color('#8b8a7f');
const RIVER = new THREE.Color('#6d9395');
const SHALLOW = new THREE.Color('#6f7f72');
const DEEP = new THREE.Color('#28495a');

const PARS = /* glsl */ `
  attribute vec4 current;
  varying vec4 vCurrent;
  varying vec3 vWater;
`;

const FRAGMENT = /* glsl */ `
  #ifdef USE_FOG
  {
    float time = swayTime;
    float still = 1.0 - smoothstep( 0.0, 0.3, vCurrent.z );
    vec3 toEye = cameraPosition - vWater;
    float away = length( toEye );
    toEye /= away;
    float up = max( toEye.y, 0.0 );

    // The river's current: long streaks carried along it, broken into white over the rapids.
    vec2 down = vec2( vCurrent.x - time * vCurrent.z * 1.7, vCurrent.y );
    float streaks = texture2D( groundDetail, down / vec2( 23.0, 9.0 ) ).r;
    float riffle = texture2D( groundDetail, down / vec2( 7.0, 3.1 ) + 0.4 ).g;
    float near = 1.0 - smoothstep( 40.0, 220.0, away );
    float moving = 1.0 - still;
    outgoingLight *= 1.0 + moving * ( ( streaks - 0.5 ) * 0.5 + ( riffle - 0.5 ) * 0.35 * near );
    float white = vCurrent.w * smoothstep( 0.6 - vCurrent.w * 0.18, 0.74 - vCurrent.w * 0.1, riffle * 0.6 + streaks * 0.4 );

    // The way back off the water, stirred a little by the wind: more across the picture's height than its width.
    float stir = texture2D( groundDetail, vWater.xz / vec2( 9.0, 5.0 ) + time * vec2( 0.011, 0.017 ) ).r - 0.5;
    float weather = smoothstep( 0.0026, 0.0046, fogDensity );
    vec3 back = vec3( - toEye.x, up + stir * ( 0.02 + 0.05 * weather + 0.09 * moving ) * ( 0.35 + up * 2.0 ), - toEye.z );
    back.y = abs( back.y );
    float fresnel = 0.02 + 0.98 * pow( 1.0 - up, 5.0 );
    vec3 sky = mix( hazeColor( normalize( back ) ), hazeZenith, skyRise( back.y ) );

    // Where that way would meet the range, as if all of it stood the same distance from the middle of the land.
    vec2 from = vWater.xz - skylineAt.xy;
    vec2 flat2 = normalize( back.xz );
    float along = dot( from, flat2 );
    float reach = - along + sqrt( along * along + skylineAt.z * skylineAt.z - dot( from, from ) );
    vec2 there = from + flat2 * reach;
    float high = reach * back.y / max( length( back.xz ), 0.1 );
    vec4 range = texture2D( skyline, vec2( atan( there.y, there.x ) / 6.2831853, high / skylineAt.w ) );
    // In the light the water itself stands in, and as deep in the haze as the range is.
    vec3 lit = range.rgb * dot( outgoingLight, vec3( 0.3333 ) ) / max( dot( diffuseColor.rgb, vec3( 0.3333 ) ), 0.02 );
    lit = mix( lit * vec3( 0.8, 0.78, 0.76 ), sky, 0.16 + 0.6 * weather );
    vec3 mirrored = mix( sky, lit, range.a * smoothstep( - 0.02, 0.03, high / skylineAt.w ) );
    // The woods and the banks on the far shore, a dark band at the foot of it.
    float woods = texture2D( groundDetail, vec2( atan( there.y, there.x ) * 5.0, 0.3 ) ).a;
    float shore = 1.0 - smoothstep( - 0.012, 0.012, back.y - 0.03 - woods * 0.05 );
    mirrored = mix( mirrored, dot( mirrored, vec3( 0.3333 ) ) * vec3( 0.52, 0.55, 0.42 ), shore * 0.62 * still );
    mirrored *= mix( vec3( 0.8 ), vec3( 0.86, 0.9, 0.93 ), still );

    float mirror = clamp( fresnel * mix( 0.5, 1.12, still ) + 0.1 * still, 0.0, 0.9 );
    outgoingLight = mix( outgoingLight, mirrored, mirror * ( 1.0 - white ) );
    outgoingLight = mix( outgoingLight, ( hazeColor( vec3( 0.0, 1.0, 0.0 ) ) + 0.12 ) * 0.92, white * 0.8 );
  }
  #endif
  #include <opaque_fragment>
`;

function waterMaterial(skyline) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'northwoods water' });
  const detail = detailMap();
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      groundDetail: detail,
      swayTime: SWAY.time,
      hazeZenith: { value: HAZE.zenith },
      skyline: { value: skyline },
      skylineAt: { value: new THREE.Vector4(ROUND.x, ROUND.z, SKYLINE.at, SKYLINE.top) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCurrent = current;\nvWater = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D groundDetail;
        uniform sampler2D skyline;
        uniform vec4 skylineAt;
        uniform float swayTime;
        uniform vec3 hazeZenith;
        varying vec4 vCurrent;
        varying vec3 vWater;`,
      )
      .replace('#include <opaque_fragment>', FRAGMENT);
  };
  return material;
}

/** What the water is like at a corner: how high it stands, its colour, and its current as [along, across, speed, white]. */
function cornerAt(x, z) {
  const { lakes, lakeAt, riverAt, rapids, floorHalf, brook } = NORTHWOODS_LIE;
  const bed = terrainHeight(x, z);
  const { lake, out } = lakeAt(x, z);
  const color = new THREE.Color();
  // Below the beavers' dam its pond does not reach.
  const below = lake === lakes.beavers && brook.path.isNear(x, z, 16) && brook.path.nearest(x, z).s > brook.dam;
  if (below) return null;
  if (lake && out < 12) {
    const depth = lake.level - bed;
    color
      .copy(BED)
      .lerp(SHALLOW, smoothstep(depth, -0.1, 0.5))
      .lerp(DEEP, smoothstep(depth, 0.3, 1.7));
    // The dredge's own pond is milky with silt.
    if (lake === lakes.dredge) color.lerp(RIVER, 0.45);
    return { y: lake.level, bed, color, current: [0, 0, 0, 0] };
  }
  const river = riverAt(x, z);
  if (river.distance > floorHalf(river.x) + 9) return null;
  const depth = river.level - bed;
  color
    .copy(BED)
    .lerp(RIVER, smoothstep(depth, -0.05, 0.4))
    .lerp(DEEP, smoothstep(depth, 0.7, 2.6) * 0.45);
  const [from, to] = [rapids.to - 14, rapids.from + 6];
  const white = smoothstep(river.x, from, rapids.to + 4) * (1 - smoothstep(river.x, rapids.from - 4, to));
  const fast = lerp(1.1, 2.6, white) * lerp(1, 0.9, river.wide);
  // A riffle where each bed runs thinnest.
  const thin = river.wide * smoothstep(valueNoise(x / 15, z / 15, 7541), 0.55, 0.85) * 0.45;
  return { y: river.level, bed, color, current: [river.s, river.across, fast, clamp(white + thin, 0, 1)] };
}

/** Lays the water of the whole land. */
export function* waterSlices(group) {
  const skyline = yield* skylineSlices(NORTHWOODS_LIE.lakes.mirror.level);
  const { box } = NORTHWOODS;
  const positions = [];
  const colors = [];
  const currents = [];
  const indices = [];
  const corners = new Map();
  const columns = Math.floor((box.x1 - box.x0) / CELL);
  const rows = Math.floor((-2280 - box.z0) / CELL);
  const corner = (i, j) => {
    const key = j * (columns + 1) + i;
    if (!corners.has(key)) {
      const [x, z] = [box.x0 + i * CELL, box.z0 + j * CELL];
      const found = cornerAt(x, z);
      if (found) Object.assign(found, { x, z, index: -1 });
      corners.set(key, found);
    }
    return corners.get(key);
  };
  yield 'water';
  const lay = at => {
    if (at.index >= 0) return at.index;
    at.index = positions.length / 3;
    positions.push(at.x, at.y, at.z);
    colors.push(at.color.r, at.color.g, at.color.b);
    currents.push(...at.current);
    return at.index;
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const quad = [corner(i, j), corner(i, j + 1), corner(i + 1, j + 1), corner(i + 1, j)];
      if (quad.some(at => !at)) continue;
      const wet =
        quad.some(at => at.bed < at.y + 0.02) ||
        terrainHeight(box.x0 + (i + 0.5) * CELL, box.z0 + (j + 0.5) * CELL) < quad[0].y;
      // A lake and the river beside it stand at heights of their own.
      const stands = quad.map(at => at.y);
      if (!wet || Math.max(...stands) - Math.min(...stands) > 1) continue;
      const [a, b, c, d] = quad.map(lay);
      indices.push(a, b, c, a, c, d);
    }
    if (j % 5 === 4) yield 'water';
    yield 'water';
  }
  // The last of the pond, up to the dam's foot.
  const { level, x: px, z: pz } = NORTHWOODS_LIE.lakes.beavers;
  for (const s of [0.5, 13.4, 14.8]) {
    for (const side of [-1, 1]) {
      const p = NORTHWOODS_LIE.brook.path.offset(s, side * 7.4);
      const first = positions.length / 3;
      positions.push(p.x, level - 0.015, p.z);
      const tone = s < 1 ? DEEP : DEEP.clone().lerp(SHALLOW, 0.5);
      colors.push(tone.r, tone.g, tone.b);
      currents.push(px, pz, 0, 0);
      if (s > 1 && side > 0) indices.push(first - 3, first - 2, first - 1, first - 1, first - 2, first);
    }
  }
  // The brook from the beavers' dam down to the river, thin and quick, and shallow along its edges.
  const { brook } = NORTHWOODS_LIE;
  const thin = RIVER.clone().lerp(BED, 0.35);
  for (let s = brook.dam; s < brook.path.length - 3; s += 2.5) {
    const first = positions.length / 3;
    [-1, -0.55, 0.55, 1].forEach((across, k) => {
      const wide = across * (2.1 + 0.9 * valueNoise(s / 5, across, 7547));
      const p = brook.path.offset(s, wide);
      const edge = k % 3 === 0;
      positions.push(p.x, brook.level(s) - (edge ? 0.1 : 0), p.z);
      const tone = edge ? BED : thin;
      colors.push(tone.r, tone.g, tone.b);
      currents.push(s, wide, 1.3, edge ? 0 : 0.3);
      if (k && s > brook.dam)
        indices.push(first + k - 5, first + k - 4, first + k - 1, first + k - 1, first + k - 4, first + k);
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('current', new THREE.Float32BufferAttribute(currents, 4));
  const up = new Float32Array(positions.length);
  for (let i = 1; i < up.length; i += 3) up[i] = 1;
  geometry.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, waterMaterial(skyline));
  mesh.name = 'water';
  mesh.userData.textures = [skyline];
  mesh.receiveShadow = true;
  group.add(mesh);
  yield 'water';
}
