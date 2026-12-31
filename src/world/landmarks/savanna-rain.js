// A shower that walks over the plain by itself: a dark cloud with the rain hanging from it in grey veils, coming in over
// the river and going slowly east while the sun shines on all the rest. Whoever has it opposite the sun sees a
// rainbow stand in front of it, and for a while after it has gone by. It is always over there: it thins out and is gone
// before anybody gets under it.
import * as THREE from 'three';
import { clamp, createRandom, damp, lerp, smoothstep } from '../../core/math.js';
import { haze } from '../sight.js';
import { terrainHeight } from '../terrain.js';

/** The way it goes, from its beginning to its end, how fast in m/s, and how long the sky stays clear after it. */
const WALK = { from: [-3010, -190], to: [-2130, -262], pace: 4.2, rests: 150 };
/** How wide it is, and how high its cloud hangs. */
const WIDE = 170;
const HIGH = 118;
/** The way the light goes over the ground, from the sun's side to the other, and how high the middle of the bow is, as a slope. */
const FROM_SUN = new THREE.Vector2(0.54, 0.84).normalize();
const DOWN = -0.2;
/** How far off the bow is drawn. */
const OFF = 210;

const shared = { time: { value: 0 }, light: { value: 1 }, there: { value: 0 } };

/** The veils: streaks that come down, thicker here and thinner there, and gone at the edges. */
const veil = new THREE.ShaderMaterial({
  name: 'savanna rain',
  uniforms: shared,
  vertexShader: /* glsl */ `
    varying vec2 at;
    varying float layer;
    void main() {
      at = uv;
      layer = position.z > 0.0 ? 1.0 : 0.0;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float time;
    uniform float light;
    uniform float there;
    varying vec2 at;
    varying float layer;
    float hash( float n ) { return fract( sin( n * 91.17 ) * 4731.7 ); }
    float wave( float x ) { float i = floor( x ); float f = fract( x ); return mix( hash( i ), hash( i + 1.0 ), f * f * ( 3.0 - 2.0 * f ) ); }
    void main() {
      float x = ( at.x + layer * 0.37 ) * 40.0 + at.y * 5.0;
      float bands = 0.55 * wave( x * 0.22 + time * 0.05 ) + 0.45 * wave( x * 0.9 + 7.0 );
      float fine = wave( x * 5.0 + 3.0 ) * ( 0.75 + 0.25 * wave( at.y * 9.0 + time * 1.6 + hash( floor( x * 5.0 ) ) * 30.0 ) );
      // It ends nowhere sharply: thinner and thinner to its sides, and lost in the cloud and over the ground.
      float ragged = 0.12 * wave( at.y * 3.0 + layer * 9.0 );
      float edge = smoothstep( 0.02, 0.45 + ragged, at.x ) * smoothstep( 0.98, 0.55 - ragged, at.x );
      float thick = edge * ( 0.3 + 0.55 * bands + 0.28 * fine ) * smoothstep( 0.0, 0.16, at.y ) * smoothstep( 1.0, 0.86, at.y ) * mix( 0.72, 1.0, at.y );
      gl_FragColor = vec4( mix( vec3( 0.72, 0.75, 0.78 ), vec3( 0.5, 0.55, 0.61 ), at.y ) * light, thick * there * 0.5 );
    }
  `,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
});
/** The cloud: round and soft, darker under than over. */
const cloudy = new THREE.ShaderMaterial({
  name: 'savanna shower cloud',
  uniforms: shared,
  vertexShader: /* glsl */ `
    varying vec3 out_;
    varying vec3 seen;
    varying float up;
    void main() {
      vec4 mv = modelViewMatrix * vec4( position, 1.0 );
      out_ = normalMatrix * normal;
      seen = - mv.xyz;
      up = normal.y;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float light;
    uniform float there;
    varying vec3 out_;
    varying vec3 seen;
    varying float up;
    void main() {
      float thick = abs( dot( normalize( out_ ), normalize( seen ) ) );
      vec3 tone = mix( vec3( 0.47, 0.51, 0.57 ), vec3( 0.88, 0.88, 0.87 ), smoothstep( -0.5, 0.9, up ) );
      gl_FragColor = vec4( tone * light, thick * thick * there * 0.8 );
    }
  `,
  transparent: true,
  depthWrite: false,
});
const bowMaterial = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0,
  side: THREE.DoubleSide,
  depthWrite: false,
  fog: false,
  name: 'savanna rainbow',
});

/** The cloud's puffs as one shape, its middle over (0, 0). */
function cloudGeometry() {
  const random = createRandom(8801);
  const positions = [];
  const normals = [];
  for (let k = 0; k < 22; k++) {
    const along = (random() * 2 - 1) * 0.62;
    const r = (0.21 + random() * 0.12) * WIDE * (1 - Math.abs(along) * 0.6);
    const ball = new THREE.SphereGeometry(1, 14, 9).toNonIndexed();
    const [x, y, z] = [along * WIDE, HIGH + 6 + r * 0.3 + random() * 9, (random() * 2 - 1) * WIDE * 0.22];
    const at = ball.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const [nx, ny, nz] = [at.getX(i), at.getY(i), at.getZ(i)];
      positions.push(x + nx * r, y + ny * r * (ny < 0 ? 0.34 : 0.62), z + nz * r * 0.8);
      normals.push(nx, ny, nz);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** Two veils, one behind the other, that lean back a little the way it came. */
function veilGeometry() {
  const positions = [];
  const uvs = [];
  for (const [z, wide] of [
    [-14, 1],
    [16, 0.8],
  ]) {
    const half = (WIDE * wide) / 2;
    const corner = (u, v) => {
      positions.push((u * 2 - 1) * half + (v - 1) * 16, v * (HIGH + 26) - 6, z);
      uvs.push(u, v);
    };
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) corner(u, v); // prettier-ignore
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

/** A ring of the colours of a rainbow, red outermost, a metre from its middle, faint inside it. */
function bowGeometry() {
  const BANDS = ['#8f6ac8', '#5a7fe0', '#57b88a', '#e6dc62', '#eda24e', '#e0604e'].map(tone => new THREE.Color(tone));
  const positions = [];
  const colors = [];
  const steps = 64;
  const corner = (i, k) => {
    const a = (i / steps) * Math.PI;
    const r = 0.955 + (k / (BANDS.length - 1)) * 0.062;
    const alpha = k === 0 || k === BANDS.length - 1 ? 0 : 1;
    positions.push(Math.cos(a) * r, Math.sin(a) * r, 0);
    colors.push(BANDS[k].r, BANDS[k].g, BANDS[k].b, alpha);
  };
  for (let i = 0; i < steps; i++)
    for (let k = 0; k + 1 < BANDS.length; k++)
      for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) corner(i + a, k + b); // prettier-ignore
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  return geometry;
}

export function buildRain(group) {
  const shower = new THREE.Group();
  const cloud = new THREE.Mesh(cloudGeometry(), cloudy);
  const veils = new THREE.Mesh(veilGeometry(), veil);
  const bow = new THREE.Mesh(bowGeometry(), bowMaterial);
  cloud.name = 'shower cloud';
  veils.name = 'shower';
  bow.name = 'rainbow';
  veils.renderOrder = 3;
  cloud.renderOrder = 4;
  bow.renderOrder = 5;
  shower.add(cloud, veils);
  group.add(shower, bow);
  const [ax, az] = WALK.from;
  const [bx, bz] = WALK.to;
  const lasts = Math.hypot(bx - ax, bz - az) / WALK.pace;
  // Whoever comes in through the gap sees it over the far side of the plain.
  let clock = lasts * 0.22;
  let shown = 0;
  let after = 0;
  return {
    /** For pictures and tests: how far it has gone on its way, from 0 to 1. */
    begin(share) {
      clock = share * lasts;
      after = 1;
    },
    shower,
    bow,
    update(dt, night, player) {
      clock = (clock + dt) % (lasts + WALK.rests);
      shared.time.value += dt;
      const t = clamp(clock / lasts, 0, 1);
      const [x, z] = [lerp(ax, bx, t), lerp(az, bz, t)];
      const eye = player ?? haze.eye;
      const off = Math.hypot(eye.x - x, eye.z - z);
      // Thick air hides it, and so does the dark.
      const clear = (1 - smoothstep(haze.density, 0.0016, 0.0026)) * (1 - smoothstep(night, 0.35, 0.75));
      const comes = smoothstep(t, 0, 0.08) * (1 - smoothstep(t, 0.9, 1)) * (clock < lasts ? 1 : 0);
      shown = damp(shown, comes * clear * smoothstep(off, 95, 170), 0.8, dt);
      shared.there.value = shown;
      shared.light.value = 1 - night * 0.8;
      shower.visible = shown > 0.01;
      shower.position.set(x, terrainHeight(x, z), z);
      // Its broad side is to whoever looks.
      shower.rotation.y = Math.atan2(eye.x - x, eye.z - z);
      // The bow stands opposite the sun, for whoever has the rain that way, and goes a while after the rain does.
      const facing = ((x - eye.x) * FROM_SUN.x + (z - eye.z) * FROM_SUN.y) / Math.max(1, off);
      after = damp(after, comes * smoothstep(facing, 0.45, 0.85) * smoothstep(off, 95, 170), 0.09, dt);
      const strong = after * clear * (1 - smoothstep(night, 0.05, 0.3));
      bowMaterial.opacity = 0.34 * strong;
      bow.visible = strong > 0.02;
      if (!bow.visible) return;
      const { x: ex, y: ey, z: ez } = haze.eye;
      bow.position.set(ex + FROM_SUN.x * OFF, ey + DOWN * OFF, ez + FROM_SUN.y * OFF);
      bow.scale.setScalar(OFF * Math.hypot(1, DOWN) * Math.tan((41 * Math.PI) / 180));
      bow.lookAt(ex, ey, ez);
    },
  };
}
