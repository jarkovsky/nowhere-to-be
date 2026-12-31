// The island's volcano, awake (see ISLAND in layout.js, and islandGround in heightfield.js for the
// cone): a lake of lava in the crater's floor, its dark crust cracked into glowing seams that drift
// slowly across it, a plate now and then sinking and showing the bright lava under it; the crater's
// inner walls lit warm from below; a slow plume of steam and grey smoke rising from the lake, warm
// underneath; and, down the cone's north-west flank where no track goes, a tongue of lava creeping
// from a vent just under the rim between banks of its own dark crust, and further round a glowing
// fissure along a ridge of spatter, both facing the town and the harbour across the water. It all
// glows by itself, faintly by day and brightly at night, with no light of its own, and shows
// through the haze a little more than the land does. A bank of spatter closes the one stretch of
// the rim the island's rails leave open, and the tongue's banks, its vent and the fissure's ridge
// are solid, so no car comes near the lava. The walls are one mesh, the lava with its rocks
// another and the plume a third.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { ISLAND } from '../layout.js';
import { AXIS, GRID, heights, terrainHeight } from '../terrain.js';
import { compiled } from '../compiled.js';
import { gridNormal } from '../groundcolor.js';
import { PartsBuilder } from '../build.js';
import { pulled } from '../dots.js';
import { groundMaterial } from '../detail.js';

const { cone } = ISLAND;

/** A point `r` out from the middle of the cone at `bearing` degrees (0 east, 90 south). */
const onCone = (bearing, r) => {
  const a = (bearing * Math.PI) / 180;
  return { x: cone.x + Math.cos(a) * r, z: cone.z + Math.sin(a) * r };
};

/**
 * The lava lake: its middle, the level of its surface a little above the lowest of the crater's
 * floor, and how far out its sheet is drawn, a couple of metres past its shore all round, where
 * the crater's walls rise over its edge.
 */
export const LAVA_LAKE = (() => {
  const [x, z] = [cone.x, cone.z + 2];
  const level = terrainHeight(x, z) + 2.6;
  let shore = 0;
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2;
    let r = 0;
    while (r < 24 && terrainHeight(x + Math.cos(a) * r, z + Math.sin(a) * r) < level + 0.3) r += 0.25;
    shore = Math.max(shore, r);
  }
  return { x, z, level, reach: shore + 2 };
})();

/** The vent the tongue of lava pours from, just outside the rim on the north-west, and the tongue's middle line down the flank. */
export const TONGUE = (() => {
  const line = [
    [-140, 31.5],
    [-140.5, 35],
    [-142, 40],
    [-144, 46],
    [-145, 52],
    [-144, 58],
    [-145.5, 64],
    [-147.5, 70],
    [-148, 76],
    [-147, 81],
  ].map(([bearing, r]) => onCone(bearing, r));
  // Evenly spaced points along it, each with how far along it is and how wide its lava is there.
  const points = [];
  let s = 0;
  for (let k = 0; k + 1 < line.length; k++) {
    const [a, b] = [line[k], line[k + 1]];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(length / 1.25);
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      points.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), s: s + length * t });
    }
    s += length;
  }
  points.push({ ...line.at(-1), s });
  for (const p of points) {
    const f = p.s / s;
    // Narrow at the vent, widening as it goes, and rounding off to its snout at the end.
    p.half = lerp(0.7, 1.8, smoothstep(f, 0, 0.8)) * Math.sqrt(Math.max(0, 1 - smoothstep(p.s, s - 3.2, s + 0.2)));
  }
  return { vent: line[0], points, length: s, bank: 0.9 };
})();

/** The fissure: a ridge of spatter running down the west flank, glowing along a crack in its crest. */
export const FISSURE = [
  [-168, 46],
  [-169, 51],
  [-171, 56],
  [-170.5, 61],
  [-172, 66],
].map(([bearing, r]) => onCone(bearing, r));

/** The bank of spatter along the rim where the island's rails leave it open, from one rail's end to the other's. */
export const RAMPART = [-152.5, -148, -143.5, -139, -134.5, -130.5, -126.8].map((bearing, k, all) =>
  onCone(bearing, lerp(30.25, 29.35, k / (all.length - 1))),
);

// --- The materials -----------------------------------------------------------------------------

/** Shared by the lava, the walls and the plume: the lake's middle and level, the time, and how warm the glow on what is around it is. */
const UNIFORMS = {
  lavaLake: { value: new THREE.Vector4(LAVA_LAKE.x, LAVA_LAKE.level, LAVA_LAKE.z, 0) },
  lavaWarmth: { value: 0.2 },
  lavaBreath: { value: 1 },
};

/** The haze thins over what glows, so the lava shows through it from across the water: lowers the fog by `pierce`. */
const piercingFog = pierce =>
  THREE.ShaderChunk.fog_fragment.replace(
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, hazeAt',
    `fogFactor *= 1.0 - ${pierce};\n    gl_FragColor.rgb = mix( gl_FragColor.rgb, hazeAt`,
  );

const LAVA_PARS = /* glsl */ `
  uniform vec4 lavaLake;
  uniform float lavaWarmth;
  uniform float lavaBreath;
  varying vec3 vFlow;
  varying vec2 vGlow;
  vec2 lavaHash( vec2 p ) {
    vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) );
    q += dot( q, q.yzx + 33.33 );
    return fract( ( q.xx + q.yz ) * q.zy );
  }
  // The crust's plates, each wobbling slowly about its place: how far a point is from the crack
  // round its plate, and the plate's own random number.
  vec2 lavaPlates( vec2 p, float time ) {
    vec2 n = floor( p );
    vec2 f = p - n;
    float d1 = 9.0;
    float d2 = 9.0;
    float id = 0.0;
    for ( int j = - 1; j <= 1; j ++ ) {
      for ( int i = - 1; i <= 1; i ++ ) {
        vec2 g = vec2( float( i ), float( j ) );
        vec2 h = lavaHash( n + g );
        vec2 r = g + 0.5 + 0.36 * sin( time * 0.06 + 6.2831 * h ) - f;
        float d = dot( r, r );
        if ( d < d1 ) {
          d2 = d1;
          d1 = d;
          id = h.x;
        } else if ( d < d2 ) {
          d2 = d;
        }
      }
    }
    return vec2( sqrt( d2 ) - sqrt( d1 ), id );
  }
`;

/**
 * The lava's material, for the molten lava and the rocks round it alike. Each vertex has `flow`
 * (how far along and across the lava it is, in metres, and how fast the crust moves along it) and
 * `glow` (1 where it is molten; and how hot its edge is there, or on a rock how warmly the lava
 * lights it). Molten lava is a dark crust cracked into plates, the cracks glowing orange to yellow,
 * all drifting along at its pace, with a plate now and then glowing through as it sinks.
 */
function lavaMaterial() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'lava' });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, UNIFORMS);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 flow;\nattribute vec2 glow;\nvarying vec3 vFlow;\nvarying vec2 vGlow;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = flow;\nvGlow = glow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LAVA_PARS}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec3 lavaGlow = vec3( 0.0 );
        float molten = vGlow.x;
        if ( molten > 0.01 ) {
          float time = lavaLake.w;
          vec2 p = vec2( vFlow.x - time * vFlow.z, vFlow.y ) / 2.2;
          // A little wobble, so the cracks wander rather than run straight.
          p += 0.13 * vec2( sin( p.y * 3.1 + time * 0.05 ), sin( p.x * 2.7 - time * 0.04 ) );
          vec2 plates = lavaPlates( p, time );
          // Thin cracks up close; seen from far off they thicken and dim to the glow they average to.
          float blur = fwidth( plates.x );
          float crack = ( 1.0 - smoothstep( 0.0, 0.05 + blur * 1.5, plates.x ) ) * ( 0.05 / ( 0.05 + blur ) );
          float warm = 1.0 - smoothstep( 0.0, 0.2 + blur, plates.x );
          float sinking = smoothstep( 0.93, 0.998, sin( time * 0.13 + plates.y * 41.0 ) );
          float edge = vGlow.y;
          float hot = clamp( max( crack, edge ), 0.0, 1.0 );
          vec3 ramp = mix( vec3( 1.5, 0.27, 0.03 ), vec3( 2.4, 1.0, 0.18 ), smoothstep( 0.5, 1.0, hot ) );
          lavaGlow = ramp * hot;
          // Near the cracks the crust is red hot; a plate sinking glows through orange.
          lavaGlow += vec3( 0.3, 0.035, 0.004 ) * warm * warm + vec3( 1.1, 0.2, 0.02 ) * sinking * ( 0.3 + 0.5 * warm );
          lavaGlow *= molten * lavaBreath;
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.03, 0.024, 0.022 ) * ( 0.7 + 0.6 * plates.y ), molten );
        }
        lavaGlow += ( 1.0 - molten ) * vec3( 1.0, 0.3, 0.06 ) * vGlow.y * lavaWarmth;`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lavaGlow;')
      .replace('#include <fog_fragment>', piercingFog('clamp( dot( lavaGlow, vec3( 0.25, 0.5, 0.1 ) ), 0.0, 0.7 )'));
  };
  material.customProgramCacheKey = () => 'lava';
  return material;
}

/**
 * The crater's inner walls: the ground's own material (see groundMaterial), on a copy of the
 * ground's own triangles there lifted a hair above it, with the warm light of the lake on them,
 * strongest just above it and dying away up the walls, and fading out a few metres short of the
 * rim (see GLOWING). Each vertex's `craterGlow` is 0 round the copy's edge, so it meets the ground
 * there without a seam.
 */
function wallMaterial() {
  const ground = groundMaterial();
  const material = pulled(
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      name: 'crater',
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
  );
  material.onBeforeCompile = shader => {
    ground.onBeforeCompile(shader);
    Object.assign(shader.uniforms, UNIFORMS, { craterMiddle: { value: new THREE.Vector3(cone.x, cone.z, GLOWING) } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float craterGlow;\nvarying float vCraterGlow;')
      // Lifted more from further off, where the ground is drawn with fewer triangles and its
      // hollows bulge up between them.
      .replace(
        '#include <project_vertex>',
        'vCraterGlow = craterGlow;\ntransformed.y += 0.06 + 0.004 * max( 0.0, distance( position, cameraPosition ) - 250.0 );\n#include <project_vertex>',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec4 lavaLake;\nuniform float lavaWarmth;\nuniform vec3 craterMiddle;\nvarying float vCraterGlow;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        float above = max( vGround.y - lavaLake.y, 0.0 );
        float inside = 1.0 - smoothstep( craterMiddle.z - 4.5, craterMiddle.z, distance( vGround.xz, craterMiddle.xy ) );
        float shimmer = 0.88 + 0.12 * sin( lavaLake.w * 0.5 + vGround.x * 0.21 + vGround.z * 0.17 );
        vec3 lavaGlow = vec3( 1.0, 0.28, 0.05 ) * vCraterGlow * inside * exp( - above / 2.4 ) * lavaWarmth * shimmer * 0.75;
        totalEmissiveRadiance += lavaGlow;`,
      )
      .replace('#include <fog_fragment>', piercingFog('clamp( dot( lavaGlow, vec3( 0.25, 0.5, 0.1 ) ), 0.0, 0.7 )'));
  };
  material.customProgramCacheKey = () => 'crater-walls';
  return material;
}

/**
 * The plume's material: pale steam low down turning to grey smoke higher up, lit from below by the
 * lava where it is low, more so underneath. Each puff's `puff` is how warm it is and how smoky.
 */
function plumeMaterial() {
  const material = new THREE.MeshLambertMaterial({
    color: '#f2f1ec',
    emissive: '#a9adab',
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    name: 'plume',
  });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, UNIFORMS);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 puff;\nvarying vec2 vPuff;\nvarying float vUnder;',
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `#include <beginnormal_vertex>
        vPuff = puff;
        vUnder = smoothstep( 0.3, - 0.8, normalize( mat3( modelMatrix ) * mat3( instanceMatrix ) * objectNormal ).y );`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float lavaWarmth;\nvarying vec2 vPuff;\nvarying float vUnder;',
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.5, 0.5, 0.52 ), vPuff.y );',
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance *= 1.0 - 0.45 * vPuff.y;
        vec3 lavaGlow = vec3( 1.0, 0.32, 0.06 ) * vPuff.x * ( 0.35 + 0.65 * vUnder ) * lavaWarmth * 3.2;
        totalEmissiveRadiance += lavaGlow;`,
      )
      .replace('#include <fog_fragment>', piercingFog('clamp( dot( lavaGlow, vec3( 0.25, 0.5, 0.1 ) ), 0.0, 0.6 )'));
  };
  material.customProgramCacheKey = () => 'plume';
  return material;
}

// --- The lava and its rocks --------------------------------------------------------------------

/** Colours of the crust and spatter: near black, a little red. */
const SPATTER = ['#2b2321', '#332925', '#3a2c27', '#271f1d'];

/**
 * Collects triangles for the lava's mesh: each corner with its colour, its `flow` and its `glow`
 * (see lavaMaterial).
 */
class LavaBuilder {
  constructor() {
    this.position = [];
    this.color = [];
    this.flow = [];
    this.glow = [];
    this.pieces = [];
  }

  /** A corner: { x, y, z, color, flow: [along, across, pace], glow: [molten, heat] }. */
  corner({ x, y, z, color, flow = [0, 0, 0], glow = [0, 0] }) {
    this.position.push(x, y, z);
    this.color.push(color.r, color.g, color.b);
    this.flow.push(...flow);
    this.glow.push(...glow);
  }

  triangle(a, b, c) {
    for (const p of [a, b, c]) this.corner(p);
  }

  quad(a, b, c, d) {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }

  /** Rocks from a PartsBuilder, each corner lit by the lava as much as `heat(x, y, z)` says. */
  *rocks(parts, heat) {
    if (parts.isEmpty) return;
    const geometry = yield* parts.geometrySlices();
    const { position } = geometry.attributes;
    const flow = new Float32Array(position.count * 3);
    const glow = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      if (i % 1500 === 1499) yield 'rocks';
      glow[i * 2 + 1] = heat(position.getX(i), position.getY(i), position.getZ(i));
    }
    geometry.setAttribute('flow', new THREE.BufferAttribute(flow, 3));
    geometry.setAttribute('glow', new THREE.BufferAttribute(glow, 2));
    this.pieces.push(geometry);
  }

  geometry() {
    const own = new THREE.BufferGeometry();
    own.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    own.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    own.setAttribute('flow', new THREE.Float32BufferAttribute(this.flow, 3));
    own.setAttribute('glow', new THREE.Float32BufferAttribute(this.glow, 2));
    own.computeVertexNormals();
    const merged = mergeGeometries([own, ...this.pieces]);
    merged.computeBoundingSphere();
    return merged;
  }
}

const CRUST = new THREE.Color('#2a211f');
const BANK = new THREE.Color('#302522');

/**
 * The lake's sheet of lava: rings round its middle out past its shore. Its crust drifts slowly
 * north, away from where it wells up on the south side, which glows brighter, as does the edge
 * all round where the crust breaks against the shore.
 */
function lake(lava) {
  const { x, z, level, reach } = LAVA_LAKE;
  const source = { x: x + 1, z: z + reach * 0.45 };
  const rings = Math.ceil(reach / 1.3);
  const sides = 72;
  const at = (ring, side) => {
    const r = (reach * ring) / rings;
    const a = (side / sides) * Math.PI * 2;
    const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
    const depth = level - terrainHeight(px, pz);
    const shore = 1 - smoothstep(depth, 0.05, 0.6);
    const welling = Math.exp(-((px - source.x) ** 2 + (pz - source.z) ** 2) / 18) * 0.55;
    return {
      x: px,
      y: level,
      z: pz,
      color: CRUST,
      // Along runs north, across east.
      flow: [z - pz, px - x, 0.11],
      glow: [1, Math.min(1, Math.max(shore * 0.85, welling))],
    };
  };
  for (let ring = 0; ring < rings; ring++) {
    for (let side = 0; side < sides; side++) {
      const [a, b, c, d] = [at(ring, side), at(ring + 1, side), at(ring + 1, side + 1), at(ring, side + 1)];
      if (ring === 0) lava.triangle(a, c, b);
      else lava.quad(a, d, c, b);
    }
  }
}

/**
 * The tongue: a channel of molten lava between banks of its own crust, raised a little off the
 * flank, from the vent down to a rounded snout. The crust creeps down it; its edges, against the
 * banks, glow brightest, and so does the lava fresh from the vent.
 */
function tongue(lava, parts, random) {
  const { points, bank } = TONGUE;
  const frames = points.map((p, k) => {
    const [a, b] = [points[Math.max(0, k - 1)], points[Math.min(points.length - 1, k + 1)]];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const d = Math.hypot(dx, dz);
    return { ...p, ax: -dz / d, az: dx / d };
  });
  // Across each point: the outer foot of the left bank, its crest, the lava's edge, its middle, and so on to the right.
  const across = p => {
    const offsets = [-(p.half + bank), -(p.half + 0.2), -p.half, 0, p.half, p.half + 0.2, p.half + bank];
    const lifts = [-0.12, 0.5, 0.32, 0.34, 0.32, 0.5, -0.12];
    return offsets.map((o, k) => {
      const [x, z] = [p.x + p.ax * o, p.z + p.az * o];
      const molten = k >= 2 && k <= 4;
      const fresh = 1 - smoothstep(p.s, 2, 12);
      return {
        x,
        y: terrainHeight(x, z) + lifts[k],
        z,
        color: molten ? CRUST : BANK,
        flow: [p.s, o, 0.16],
        glow: molten ? [1, Math.min(1, (k === 3 ? 0 : 0.7) + fresh * 0.5)] : [0, k === 0 || k === 6 ? 0.08 : 0.75],
      };
    });
  };
  const rows = frames.map(across);
  for (let k = 0; k + 1 < rows.length; k++) {
    const [r0, r1] = [rows[k], rows[k + 1]];
    for (let i = 0; i + 1 < r0.length; i++) {
      // The banks are separate faces from the lava between them, so the lava's glow stops at its edge.
      if (i === 1 || i === 4) {
        const [a, b, c, d] = [r0[i], r1[i], r1[i + 1], r0[i + 1]];
        const banked = p => ({ ...p, color: BANK, glow: [0, 0.85] });
        lava.quad(banked(a), banked(d), banked(c), banked(b));
      } else lava.quad(r0[i], r0[i + 1], r1[i + 1], r1[i]);
    }
  }
  // Lumps of crust along the banks, and blocks of it piled round the snout.
  const rock = new THREE.DodecahedronGeometry(1, 0);
  for (const p of frames) {
    if (random() < 0.45) continue;
    const side = random() < 0.5 ? -1 : 1;
    const o = side * (p.half + bank * (0.35 + random() * 0.4));
    const [x, z] = [p.x + p.ax * o, p.z + p.az * o];
    const size = 0.35 + random() * 0.35;
    parts.add(rock, SPATTER[Math.floor(random() * SPATTER.length)], {
      x,
      y: terrainHeight(x, z) + 0.3,
      z,
      sx: size,
      sy: size * 0.7,
      sz: size * 0.9,
      ry: random() * 3,
      rx: random() * 0.5,
    });
  }
  const end = frames.at(-1);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const [x, z] = [end.x + Math.cos(a) * 1.9 + (random() - 0.5), end.z + Math.sin(a) * 1.9 + (random() - 0.5)];
    const size = 0.5 + random() * 0.4;
    parts.add(rock, SPATTER[k % SPATTER.length], {
      x,
      y: terrainHeight(x, z) + 0.25,
      z,
      sx: size,
      sy: size * 0.65,
      sz: size * 0.85,
      ry: random() * 3,
    });
  }
}

/**
 * The vent the tongue pours from: a little cone of spatter just outside the rim, open on its
 * downhill side, with lava welling in its mouth.
 */
function vent(lava, parts, random) {
  const { vent: at, points } = TONGUE;
  const ground = terrainHeight(at.x, at.z);
  const down = { x: points[3].x - at.x, z: points[3].z - at.z };
  const away = Math.atan2(down.z, down.x);
  const rock = new THREE.DodecahedronGeometry(1, 0);
  for (let k = 0; k < 11; k++) {
    const a = away + 0.9 + (k / 10) * (Math.PI * 2 - 1.8);
    const r = 1.35 + random() * 0.3;
    const size = 0.75 + random() * 0.35;
    parts.add(rock, SPATTER[k % SPATTER.length], {
      x: at.x + Math.cos(a) * r,
      y: ground + 0.5 + random() * 0.3,
      z: at.z + Math.sin(a) * r,
      sx: size,
      sy: size * 1.1,
      sz: size,
      ry: random() * 3,
    });
  }
  for (let k = 0; k < 5; k++) {
    const a = away + Math.PI + (k - 2) * 0.55;
    parts.add(rock, SPATTER[(k + 1) % SPATTER.length], {
      x: at.x + Math.cos(a) * 0.9,
      y: ground + 1.35,
      z: at.z + Math.sin(a) * 0.9,
      sx: 0.55,
      sy: 0.5,
      sz: 0.5,
      ry: random() * 3,
    });
  }
  // The mouth: a pool of lava, brightest in the middle, spilling into the head of the channel.
  const centre = { x: at.x, y: ground + 0.5, z: at.z, color: CRUST, flow: [0, 0, 0.05], glow: [1, 1] };
  const sides = 12;
  for (let k = 0; k < sides; k++) {
    const rim = j => {
      const a = (j / sides) * Math.PI * 2;
      const [x, z] = [at.x + Math.cos(a) * 1.25, at.z + Math.sin(a) * 1.25];
      return {
        x,
        y: ground + 0.42,
        z,
        color: CRUST,
        flow: [Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0.05],
        glow: [1, 0.7],
      };
    };
    lava.triangle(centre, rim(k + 1), rim(k));
  }
}

/** The fissure's ridge of spatter, and the crack along its crest. */
function fissure(lava, parts, random) {
  const rock = new THREE.DodecahedronGeometry(1, 0);
  let s = 0;
  for (let k = 0; k + 1 < FISSURE.length; k++) {
    const [a, b] = [FISSURE[k], FISSURE[k + 1]];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const [ax, az] = [-(b.z - a.z) / length, (b.x - a.x) / length];
    const steps = Math.ceil(length / 0.9);
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const [x, z] = [lerp(a.x, b.x, t), lerp(a.z, b.z, t)];
      for (const side of [-1, 1]) {
        if (random() < 0.15) continue;
        const o = side * (0.55 + random() * 0.25);
        const size = 0.5 + random() * 0.3;
        parts.add(rock, SPATTER[Math.floor(random() * SPATTER.length)], {
          x: x + ax * o,
          y: terrainHeight(x + ax * o, z + az * o) + 0.35,
          z: z + az * o,
          sx: size,
          sy: size * 0.9,
          sz: size,
          ry: random() * 3,
        });
      }
    }
    // The crack: a narrow strip of lava along the crest, between the two rows of spatter.
    const strip = (t, side) => {
      const [x, z] = [lerp(a.x, b.x, t) + ax * side * 0.32, lerp(a.z, b.z, t) + az * side * 0.32];
      return {
        x,
        y: terrainHeight(x, z) + 0.55,
        z,
        color: CRUST,
        flow: [s + length * t, side * 0.32, 0.03],
        glow: [1, 0.85],
      };
    };
    lava.quad(strip(0, -1), strip(0, 1), strip(1, 1), strip(1, -1));
    s += length;
  }
}

/** Boulders of crust stranded round the lake's shore, half sunk in the lava, so its edge is not one clean line. */
function shoreRocks(parts, random) {
  const { x, z, level } = LAVA_LAKE;
  const rock = new THREE.DodecahedronGeometry(1, 0);
  for (let k = 0; k < 34; k++) {
    const a = (k / 34) * Math.PI * 2 + (random() - 0.5) * 0.12;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    // Out from the middle to where the crater's floor rises out of the lava.
    let r = 4;
    while (r < 22 && terrainHeight(x + cos * r, z + sin * r) < level) r += 0.25;
    r += (random() - 0.6) * 1.4;
    const size = 0.45 + random() * 0.85;
    if (random() < 0.2) continue;
    parts.add(rock, SPATTER[Math.floor(random() * SPATTER.length)], {
      x: x + cos * r,
      y: level - size * 0.2,
      z: z + sin * r,
      sx: size * 1.25,
      sy: size * 0.65,
      sz: size,
      ry: random() * 3,
      rx: (random() - 0.5) * 0.3,
    });
  }
}

/** The bank of spatter along the open stretch of the rim: chunks of dark rock about a metre high. */
function rampart(parts, random) {
  const rock = new THREE.DodecahedronGeometry(1, 0);
  for (let k = 0; k + 1 < RAMPART.length; k++) {
    const [a, b] = [RAMPART[k], RAMPART[k + 1]];
    for (let i = 0; i < 3; i++) {
      const t = (i + random() * 0.5) / 3;
      const [x, z] = [lerp(a.x, b.x, t), lerp(a.z, b.z, t)];
      const size = 0.75 + random() * 0.3;
      parts.add(rock, SPATTER[Math.floor(random() * SPATTER.length)], {
        x,
        y: terrainHeight(x, z) + 0.35,
        z,
        sx: size * 1.1,
        sy: size,
        sz: size,
        ry: random() * 3,
        rx: (random() - 0.5) * 0.4,
      });
    }
  }
}

/** How warmly the lava lights a rock's corner at (x, y, z): from the lake below it, the tongue, the vent or the fissure beside it. */
function heatAt(x, y, z) {
  const fromLake =
    Math.max(0, y - LAVA_LAKE.level) * 2 + Math.max(0, Math.hypot(x - LAVA_LAKE.x, z - LAVA_LAKE.z) - 16);
  let near = Infinity;
  for (const p of TONGUE.points) near = Math.min(near, Math.hypot(x - p.x, z - p.z) - p.half);
  for (const p of FISSURE) near = Math.min(near, Math.hypot(x - p.x, z - p.z));
  near = Math.min(near, Math.hypot(x - TONGUE.vent.x, z - TONGUE.vent.z) - 1);
  return Math.min(1, 0.6 * Math.exp(-fromLake / 3) + 0.9 * Math.exp(-Math.max(0, near) / 0.9));
}

// --- The walls ---------------------------------------------------------------------------------

/** How far out from the middle of the cone the copy of the ground over the crater's walls reaches. */
const WALLS = 26;
/**
 * How far out the lava's light on the walls reaches, fading over its last few metres: short of
 * the copy's last row of cells, so the light never shows where the copy meets the ground.
 */
const GLOWING = WALLS - 7;

/**
 * A copy of the ground's triangles over the crater's inner walls (see wallMaterial), with the
 * ground's own heights, normals and colours, but for those under the lava.
 */
function walls() {
  const lines = (from, to) => {
    const list = [];
    for (let i = 0; i < GRID; i++) if (AXIS[i] >= from && AXIS[i] <= to) list.push(i);
    return list;
  };
  const xs = lines(cone.x - WALLS - 5, cone.x + WALLS + 5);
  const zs = lines(cone.z - WALLS - 5, cone.z + WALLS + 5);
  const height = (ix, iz) => heights[iz * GRID + ix];
  const within = (ix, iz) => Math.hypot(AXIS[ix] - cone.x, AXIS[iz] - cone.z) < WALLS;
  const cellIn = (ix, iz) => within(ix, iz) && within(ix + 1, iz) && within(ix, iz + 1) && within(ix + 1, iz + 1);
  const shades = compiled?.ground.colors ?? null;
  const fallback = new THREE.Color('#5a3a2e');
  const normal = new THREE.Vector3();
  const index = new Map();
  const positions = [];
  const normals = [];
  const colors = [];
  const glow = [];
  const triangles = [];
  const vertex = (ix, iz) => {
    const key = iz * GRID + ix;
    if (index.has(key)) return index.get(key);
    positions.push(AXIS[ix], height(ix, iz), AXIS[iz]);
    gridNormal(ix, iz, normal);
    normals.push(normal.x, normal.y, normal.z);
    if (shades) for (let k = 0; k < 4; k++) colors.push(shades[key * 4 + k] / 255);
    else colors.push(fallback.r, fallback.g, fallback.b, 0);
    // Lit only where every cell round the point is part of the copy, so its edge is the ground's own colour.
    const inner = cellIn(ix - 1, iz - 1) && cellIn(ix, iz - 1) && cellIn(ix - 1, iz) && cellIn(ix, iz);
    glow.push(inner ? 1 : 0);
    index.set(key, positions.length / 3 - 1);
    return index.get(key);
  };
  for (const iz of zs) {
    for (const ix of xs) {
      if (!cellIn(ix, iz)) continue;
      const corners = [height(ix, iz), height(ix + 1, iz), height(ix, iz + 1), height(ix + 1, iz + 1)];
      if (Math.max(...corners) < LAVA_LAKE.level - 0.4) continue;
      // Split along the same diagonal as the ground (see corners in ground.js).
      triangles.push(vertex(ix, iz), vertex(ix, iz + 1), vertex(ix + 1, iz));
      triangles.push(vertex(ix + 1, iz), vertex(ix, iz + 1), vertex(ix + 1, iz + 1));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setAttribute('craterGlow', new THREE.Float32BufferAttribute(glow, 1));
  geometry.setIndex(triangles);
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, wallMaterial());
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

// --- The plume ---------------------------------------------------------------------------------

/** Which way the island's steam leans in the wind (as the vents' in islandwild.js). */
const WIND = { x: 0.894, z: -0.447 };

/**
 * The columns the plume is made of: three rising from the lake, broad and tall, and wisps from the
 * vent at the head of the tongue and from the fissure. Each: where it rises from, how many puffs,
 * how quickly each rises (the share of its way it goes in a second), how high and how far
 * downwind it goes, how big a puff is, and how warm and how smoky it is.
 */
const COLUMNS = [
  ...[
    [-2, 5],
    [3, 3],
    [0, 8],
  ].map(([dx, dz], k) => ({
    x: LAVA_LAKE.x + dx,
    y: LAVA_LAKE.level + 0.5,
    z: LAVA_LAKE.z + dz,
    puffs: 14,
    rate: 0.011 + k * 0.0015,
    rise: 66 - k * 7,
    drift: 24,
    size: 2.4,
    warm: 1,
    smoke: 1,
  })),
  {
    ...TONGUE.vent,
    y: terrainHeight(TONGUE.vent.x, TONGUE.vent.z) + 1.4,
    puffs: 6,
    rate: 0.05,
    rise: 10,
    drift: 3,
    size: 0.75,
    warm: 0.8,
    smoke: 0.15,
  },
  ...[1, 3].map(k => ({
    ...FISSURE[k],
    y: terrainHeight(FISSURE[k].x, FISSURE[k].z) + 0.8,
    puffs: 5,
    rate: 0.045,
    rise: 7,
    drift: 2,
    size: 0.6,
    warm: 0.6,
    smoke: 0,
  })),
];

const PLUME_DAY = new THREE.Color('#f2f1ec');
const PLUME_NIGHT = new THREE.Color('#5d6066');

function plume(group) {
  const count = COLUMNS.reduce((sum, column) => sum + column.puffs, 0);
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const puff = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  puff.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('puff', puff);
  const mesh = new THREE.InstancedMesh(geometry, plumeMaterial(), count);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const box = new THREE.Box3();
  for (const c of COLUMNS) {
    box.expandByPoint(new THREE.Vector3(c.x, c.y - 2, c.z));
    box.expandByPoint(new THREE.Vector3(c.x + WIND.x * c.drift, c.y + c.rise + c.size * 5, c.z + WIND.z * c.drift));
  }
  box.expandByScalar(12);
  mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  group.add(mesh);
  const dummy = new THREE.Object3D();
  return {
    mesh,
    update(time) {
      let n = 0;
      COLUMNS.forEach((c, k) => {
        for (let i = 0; i < c.puffs; i++, n++) {
          const t = (time * c.rate + i / c.puffs + k * 0.37) % 1;
          // Each puff wanders off the column's line a little as it rises, so the plume spreads.
          const spread = Math.sin(i * 2.7 + k * 1.3) * c.size * 1.6 * t;
          const sway = Math.sin(time * 0.3 + i * 1.9 + k) * 0.5 * c.size * t;
          const downwind = c.drift * t ** 1.4;
          dummy.position.set(
            c.x + WIND.x * downwind - WIND.z * spread + sway,
            c.y + c.rise * t,
            c.z + WIND.z * downwind + WIND.x * spread + sway * 0.5,
          );
          dummy.scale.setScalar(c.size * (0.7 + t * 3.4) * Math.min(1, t * 9, (1 - t) * 3.5));
          dummy.updateMatrix();
          mesh.setMatrixAt(n, dummy.matrix);
          puff.setXY(n, c.warm * (1 - smoothstep(t, 0.1, 0.85)), c.smoke * smoothstep(t, 0.15, 0.7));
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      puff.needsUpdate = true;
    },
  };
}

// --- Solids ------------------------------------------------------------------------------------

/** Capsules between each point of `line` and the next, `radius` round. */
const capsules = (line, radius) =>
  line.slice(1).map((b, k) => ({ ax: line[k].x, az: line[k].z, bx: b.x, bz: b.z, radius: radius(k) }));

/** Everything solid of the volcano: the rampart on the rim, the vent, the tongue between its banks, and the fissure's ridge. */
export function volcanoSolids() {
  const tongue = TONGUE.points.filter((_, k) => k % 3 === 0 || k === TONGUE.points.length - 1);
  return [
    ...capsules(RAMPART, () => 0.9),
    { x: TONGUE.vent.x, z: TONGUE.vent.z, radius: 2.1 },
    ...capsules(tongue, k => Math.max(tongue[k].half, tongue[k + 1].half, 0.6) + TONGUE.bank),
    ...capsules(FISSURE, () => 1.1),
  ];
}

// --- Building it -------------------------------------------------------------------------------

export const buildVolcano = (group, obstacles) => runToEnd(volcanoSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* volcanoSlices(group, obstacles) {
  const random = createRandom(7311);
  const lava = new LavaBuilder();
  const parts = new PartsBuilder({ bevel: 0.04 });
  lake(lava);
  yield 'volcano';
  shoreRocks(parts, random);
  yield 'volcano';
  tongue(lava, parts, random);
  yield 'volcano';
  vent(lava, parts, random);
  yield 'volcano';
  fissure(lava, parts, random);
  rampart(parts, random);
  yield 'volcano';
  yield* lava.rocks(parts, heatAt);
  yield 'volcano';
  const mesh = new THREE.Mesh(lava.geometry(), lavaMaterial());
  yield 'volcano';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);
  group.add(walls());
  const smoke = plume(group);
  obstacles.push(...volcanoSolids());

  /** `night` from 0 by day to 1 at night. */
  function update(time, night = 0) {
    UNIFORMS.lavaLake.value.w = time % 10000;
    // The glow on the walls, the rocks and the plume shows only faintly in daylight.
    const breath = 0.93 + 0.07 * Math.sin(time * 0.35);
    UNIFORMS.lavaWarmth.value = (0.12 + 0.88 * smoothstep(night, 0.3, 1)) * breath;
    UNIFORMS.lavaBreath.value = breath;
    // By day the plume is pale with the light in it; at night only the lava lights it, from below.
    const dark = smoothstep(night, 0.3, 1);
    smoke.mesh.material.emissive.setScalar(0.62 * (1 - 0.9 * dark));
    smoke.mesh.material.color.copy(PLUME_DAY).lerp(PLUME_NIGHT, dark);
    smoke.update(time);
  }
  update(0);
  return { update };
}
