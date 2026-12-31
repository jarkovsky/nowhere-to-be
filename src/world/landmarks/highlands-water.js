// The highlands' water, all in one mesh: the lagoon, still and milky blue, which mirrors the sky and the wall of
// ice beside it; the river out of it, grey with ground stone, quick through its gut and thin over its bars; the beck in
// the coloured hills and the rill from under the waterfall. Nothing is drawn twice for the mirror: where the line back off the
// water would meet the ice is worked out from where that wall stands.
import * as THREE from 'three';
import { clamp, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { SWAY, detailMap } from '../detail.js';
import { farField } from '../farfields.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../highlands.js';
import { HAZE } from '../sky.js';
import { terrainHeight } from '../terrain.js';
import { LIGHTS } from './highlands-kit.js';

const { place, lagoon, outOfLagoon, behindFront, brink, river, riverAt, floorHalf, gut, pool, rill, beck } =
  HIGHLANDS_LIE;

const BED = new THREE.Color('#5d6266');
const MILK = new THREE.Color('#84918f');
const GREY = new THREE.Color('#64777b');
const SHELF = new THREE.Color('#7fb1bb');
const DEEP = new THREE.Color('#1f5f7c');

/** The wall of ice as the lagoon mirrors it: two flat pieces, each a place on it and the way it faces. */
const [WEST, NORTH] = [
  [
    [-314, -196],
    [1, 0.12],
  ],
  [
    [-230, -266],
    [0.36, 0.93],
  ],
].map(([at, [nx, nz]]) => {
  const long = Math.hypot(nx, nz);
  const [x, z] = place(at);
  return new THREE.Vector4(x, z, nx / long, nz / long);
});

const FRAGMENT = /* glsl */ `
  #ifdef USE_FOG
  {
    float time = swayTime;
    float still = 1.0 - smoothstep( 0.0, 0.3, vCurrent.z );
    float moving = 1.0 - still;
    vec3 toEye = cameraPosition - vWater;
    float away = length( toEye );
    toEye /= away;
    float up = max( toEye.y, 0.0 );

    // The current: long streaks carried along it, broken into white where it runs fast or thin.
    vec2 down = vec2( vCurrent.x - time * vCurrent.z * 1.7, vCurrent.y );
    float streaks = texture2D( groundDetail, down / vec2( 21.0, 8.0 ) ).r;
    float riffle = texture2D( groundDetail, down / vec2( 6.0, 2.7 ) + 0.4 ).g;
    float near = 1.0 - smoothstep( 50.0, 260.0, away );
    outgoingLight *= 1.0 + moving * ( ( streaks - 0.5 ) * 0.5 + ( riffle - 0.5 ) * 0.4 * near );
    float white = vCurrent.w * smoothstep( 0.62 - vCurrent.w * 0.2, 0.76 - vCurrent.w * 0.1, riffle * 0.6 + streaks * 0.4 );

    // The way back off the water, stirred by the wind: more across the picture's height than its width.
    float stir = texture2D( groundDetail, vWater.xz / vec2( 11.0, 6.0 ) + time * vec2( 0.013, 0.019 ) ).r - 0.5;
    stir += ( texture2D( groundDetail, vWater.xz / vec2( 3.1, 2.3 ) - time * vec2( 0.031, 0.022 ) ).g - 0.5 ) * 0.6 * near;
    float weather = smoothstep( 0.0026, 0.0046, fogDensity );
    vec3 back = vec3( - toEye.x, up + stir * ( 0.03 + 0.06 * weather + 0.09 * moving ) * ( 0.35 + up * 2.0 ), - toEye.z );
    back.y = abs( back.y );
    float fresnel = 0.03 + 0.97 * pow( 1.0 - up, 4.5 );
    vec3 mirrored = mix( hazeColor( normalize( back ) ), hazeZenith, skyRise( back.y ) );

    // The northern lights, drawn out down the water: the two lower curtains of aurora.js, as high as highlands-air.js hangs them, without their rays.
    if ( lightsAmount > 0.01 ) {
      float bearing = atan( back.x, - back.z ) + LIGHTS_TURN;
      float over = back.y / max( length( back.xz ), 0.1 );
      for ( int k = 0; k < 2; k ++ ) {
        vec4 hung = k == 0 ? vec4( 1.3, 3.0, 245.0, 890.0 ) : vec4( 1.9, 3.5, 335.0, 1130.0 );
        float seed = k == 0 ? 0.0 : 3.1;
        float u = ( bearing - hung.x ) / ( hung.y - hung.x );
        float v = ( over * ( k == 0 ? 1050.0 : 1300.0 ) - hung.z ) / ( hung.w - hung.z );
        float body = smoothstep( -0.1, 0.12, v ) * ( 1.0 - smoothstep( 0.25, 1.0, v ) );
        float waves = 0.5 + 0.5 * sin( u * 7.0 - lightsTime * 0.16 + seed * 1.7 );
        float bright = smoothstep( 0.1, 0.8, waves * 0.8 + 0.3 * sin( u * 3.0 + lightsTime * 0.05 ) );
        bright *= smoothstep( 0.0, 0.1, u ) * ( 1.0 - smoothstep( 0.9, 1.0, u ) );
        mirrored += mix( LIGHTS_GREEN, LIGHTS_VIOLET, smoothstep( 0.3, 0.8, v ) ) * body * bright * ${LIGHTS.strength('u', 'lightsTime')} * lightsAmount * 0.3;
      }
    }

    // Where that way would meet the wall of ice, and what is seen of it there: white over blue, in towers.
    vec2 flat2 = normalize( back.xz );
    float rising = back.y / max( length( back.xz ), 0.1 );
    for ( int k = 0; k < 2; k ++ ) {
      vec4 wall = iceWalls[ k ];
      float facing = - dot( flat2, wall.zw );
      float off = dot( vWater.xz - wall.xy, wall.zw );
      if ( facing < 0.02 || off < 0.0 ) continue;
      float reach = off / facing;
      vec2 there = vWater.xz + flat2 * reach - wall.xy;
      float along = dot( there, vec2( - wall.w, wall.z ) );
      float high = reach * rising;
      float towers = texture2D( groundDetail, vec2( along / 47.0, 0.37 ) ).a;
      float top = ICE_HIGH * ( 0.74 + 0.4 * towers );
      vec3 ice = mix( vec3( 0.34, 0.58, 0.7 ), vec3( 0.8, 0.9, 0.94 ), clamp( high / top * 0.7 + towers * 0.4, 0.0, 1.0 ) );
      // In whatever light the water itself lies.
      ice *= outgoingLight / max( diffuseColor.rgb, vec3( 0.02 ) );
      float ends = 1.0 - smoothstep( 78.0, 96.0, abs( along ) );
      mirrored = mix( mirrored, ice, ends * ( 1.0 - smoothstep( top - 6.0, top + 4.0, high ) ) * ( 0.9 - 0.5 * weather ) );
    }
    float mirror = clamp( fresnel * mix( 0.82, 1.1, still ) + 0.12 * still, 0.0, 0.92 );
    // At its edge it is a film over the wet sand, with the grains standing out of it.
    float film = smoothstep( 0.02, 0.3, shoal );
    mirror *= 0.25 + 0.75 * film;
    outgoingLight *= 0.72 + 0.28 * film;
    outgoingLight = mix( outgoingLight, mirrored * 0.93, mirror * ( 1.0 - white ) );
    outgoingLight = mix( outgoingLight, ( hazeColor( vec3( 0.0, 1.0, 0.0 ) ) + 0.12 ) * 0.92, white * 0.8 );
  }
  #endif
  #include <opaque_fragment>
`;

/** Where the water ends: along a ragged line a little in from where it would meet its bed, not where two planes happen to meet. */
const SHORE = /* glsl */ `
  #include <color_fragment>
  float shoal = vDeep;
  if ( vDeep < 0.4 ) {
    shoal += ( texture2D( groundDetail, vWater.xz / 13.0 ).a - 0.7 ) * 0.3;
    shoal += ( texture2D( groundDetail, vWater.xz / 3.3 ).a - 0.7 ) * 0.12;
    if ( shoal < 0.015 ) discard;
  }
`;

/** One for every visit to the land: its shader is not to be made again each time. */
const waterMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'highlands water' });
waterMaterial.onBeforeCompile = shader => {
  Object.assign(shader.uniforms, {
    groundDetail: detailMap(),
    swayTime: SWAY.time,
    hazeZenith: { value: HAZE.zenith },
    iceWalls: { value: [WEST, NORTH] },
    lightsAmount: LIGHTS.amount,
    lightsTime: LIGHTS.time,
  });
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nattribute vec4 current;\nattribute float deep;\nvarying vec4 vCurrent;\nvarying vec3 vWater;\nvarying float vDeep;',
    )
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvCurrent = current;\nvWater = position;\nvDeep = deep;',
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      #define ICE_HIGH ${brink.toFixed(1)}
      #define LIGHTS_TURN ${LIGHTS.turn.toFixed(2)}
      #define LIGHTS_GREEN vec3( ${LIGHTS.green} )
      #define LIGHTS_VIOLET vec3( ${LIGHTS.violet} )
      uniform float lightsAmount;
      uniform float lightsTime;
      uniform sampler2D groundDetail;
      uniform vec4 iceWalls[ 2 ];
      uniform float swayTime;
      uniform vec3 hazeZenith;
      varying vec4 vCurrent;
      varying vec3 vWater;
      varying float vDeep;`,
    )
    .replace('#include <color_fragment>', SHORE)
    .replace('#include <opaque_fragment>', FRAGMENT);
};

/** What the water is like at a corner: how high it stands, its colour, and its current as [along, across, speed, white]; or null where there is none. */
function cornerAt(x, z) {
  const bed = terrainHeight(x, z);
  const color = new THREE.Color();
  const out = outOfLagoon(x, z);
  // Under the ice as well, for the towers of its front to stand in it.
  if (out < 11 || (out < 40 && behindFront(x, z) > -9 && behindFront(x, z) < 14)) {
    if (behindFront(x, z) > 14) return null;
    const depth = lagoon.level - bed;
    color
      .copy(BED)
      .lerp(SHELF, smoothstep(depth, -0.1, 0.7))
      .lerp(DEEP, smoothstep(depth, 0.5, 3.2));
    return { y: lagoon.level, bed, color, current: [0, 0, 0, 0] };
  }
  const { x0, x1, z0, z1 } = river.box;
  if (x < x0 - 74 || x > x1 + 74 || z < z0 - 74 || z > z1 + 74) return null;
  const { s, side, distance, level, wide } = riverAt(x, z);
  if (distance > floorHalf(s) + 9) return null;
  const depth = level - bed;
  color
    .copy(BED)
    .lerp(MILK, smoothstep(depth, -0.05, 0.35))
    .lerp(GREY, smoothstep(depth, 0.5, 1.8));
  const within = smoothstep(s, gut.from - 14, gut.from + 4) * (1 - smoothstep(s, gut.to - 6, gut.to + 24));
  // White where it drops into the gut and out of it, and a riffle here and there where a bed runs thinnest.
  const drops = within * (0.35 + 0.65 * smoothstep(valueNoise(s / 13, 3, 7541), 0.45, 0.8));
  const thin = wide * smoothstep(valueNoise(x / 15, z / 15, 7543), 0.55, 0.85) * 0.5;
  return { y: level, bed, color, current: [s, side, lerp(1.2, 3, within), clamp(drops + thin, 0, 1)] };
}

/** Lays the water of the whole land. */
export function* waterSlices(group) {
  const [positions, colors, currents, depths, indices] = [[], [], [], [], []];
  const put = (x, y, z, color, current, deep) => {
    depths.push(deep);
    positions.push(x, y, z);
    colors.push(color.r, color.g, color.b);
    currents.push(...current);
    return positions.length / 3 - 1;
  };
  // It is laid along the lines of the ground's own grid, each square split as the ground's is: so how deep it is comes
  // out right all over, and it frays wherever it meets the ground.
  const { xs, zs } = farField(HIGHLANDS).grid();
  const [x0, z0] = place([-330, -300]);
  const [i0, j0] = [xs.findIndex(x => x >= x0), zs.findIndex(z => z >= z0)];
  const [i1, j1] = [xs.findIndex(x => x >= x0 + 900 || x === xs.at(-1)), zs.findIndex(z => z >= z0 + 400)];
  const corners = new Map();
  const corner = (i, j) => {
    const key = j * xs.length + i;
    if (!corners.has(key)) {
      const [x, z] = [xs[i], zs[j]];
      const found = cornerAt(x, z);
      if (found) Object.assign(found, { x, z, index: -1 });
      corners.set(key, found);
    }
    return corners.get(key);
  };
  yield 'water';
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      const quad = [corner(i, j), corner(i, j + 1), corner(i + 1, j + 1), corner(i + 1, j)];
      if (quad.some(at => !at)) continue;
      if (!quad.some(at => at.bed < at.y + 0.02)) continue;
      const [a, b, c, d] = quad.map(at => {
        if (at.index < 0) at.index = put(at.x, at.y, at.z, at.color, at.current, at.y - at.bed);
        return at.index;
      });
      indices.push(a, b, d, d, b, c);
    }
    if (j % 3 === 2) yield 'water';
  }
  // The pool under the fall, round, and white where the water comes down into it.
  const middle = put(pool.x, pool.level, pool.z, DEEP.clone().lerp(GREY, 0.5), [0, 0, 0.5, 0.2], 1);
  for (let k = 0; k <= 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const churned = smoothstep(Math.cos(a), 0.2, 0.9);
    for (const [r, tone] of [
      [0.6, GREY],
      [1.08, BED],
    ])
      put(
        pool.x + Math.cos(a) * pool.radius * r,
        pool.level,
        pool.z + Math.sin(a) * pool.radius * r,
        tone,
        [r * 8, a * 9, 0.8, churned * 0.9],
        r < 1 ? 0.8 : 0.02,
      );
    if (!k) continue;
    const at = middle + 1 + k * 2;
    indices.push(middle, at, at - 2, at - 2, at, at - 1, at - 1, at, at + 1);
  }
  yield 'water';
  // The two becks, along their beds: thin and quick, and shallow along their edges.
  for (const [stream, half, from] of [
    [rill, 2.6, 0],
    [beck, beck.half - 0.6, 6],
  ]) {
    const { path, level } = stream;
    for (let s = from; s < path.length - 2; s += 3) {
      const slow = stream === beck ? 1 - smoothstep(Math.abs(s - beck.dip), 9, 16) : 0;
      const first = positions.length / 3;
      [-1, -0.5, 0.5, 1].forEach((across, k) => {
        const wide = across * half * (0.9 + 0.35 * valueNoise(s / 7, across, 7547));
        const p = path.offset(s, wide);
        const edge = k % 3 === 0;
        put(
          p.x,
          level(s) - (edge ? 0.06 : 0),
          p.z,
          edge ? BED : MILK.clone().lerp(GREY, 0.4 + 0.5 * slow),
          [s, wide, lerp(2.1, 0.7, slow), edge ? 0.2 : 0.55 * (1 - slow)],
          edge ? 0.03 : 0.42,
        );
        if (k && s > from)
          indices.push(first + k - 5, first + k - 4, first + k - 1, first + k - 1, first + k - 4, first + k);
      });
    }
    yield 'water';
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('current', new THREE.Float32BufferAttribute(currents, 4));
  geometry.setAttribute('deep', new THREE.Float32BufferAttribute(depths, 1));
  const upwards = new Float32Array(positions.length);
  for (let i = 1; i < upwards.length; i += 3) upwards[i] = 1;
  geometry.setAttribute('normal', new THREE.BufferAttribute(upwards, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, waterMaterial);
  mesh.name = 'water';
  mesh.receiveShadow = true;
  group.add(mesh);
  yield 'water';
}
