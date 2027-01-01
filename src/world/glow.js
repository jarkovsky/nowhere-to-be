// The soft glow round a small light in the dark: a lamp's halo in the haze, a firefly. Each is a
// point drawn as a round spot that fades out from its middle and is added to what is behind it, so
// it lights nothing and costs next to nothing; every glow in the game is drawn by the one shader.
//
// A lamp shines one way, and its glow is seen only from in front of it. The thicker the air, the
// wider the glow spreads, and far off it is lost in the haze as everything else is.
import * as THREE from 'three';
import { DOT_SHARE } from './dots.js';
import { addHearths, windowHearths } from './hearths.js';

/**
 * What every glow shares: `air` is how thick the air is, which the atmosphere sets (the haze's
 * density), and `height` how many dots high the picture being drawn is, which sizes the points.
 */
export const GLOW = { air: { value: 0.0015 }, height: { value: 800 } };

/** The widest a glow is drawn, in dots: a point much larger is costly, and some devices draw none larger. */
const WIDEST = 256;

const vertexShader = /* glsl */ `
  uniform float lit;
  uniform float air;
  uniform float height;
  attribute vec3 facing;
  attribute float size;
  varying float vShown;
  void main() {
    vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
    float away = max( - mvPosition.z, 0.01 );
    // It is judged a little nearer than it is, so that the wall or the bodywork the lamp is on, seen
    // at an angle, does not cut the glow in two.
    vec4 nearer = projectionMatrix * ( mvPosition + vec4( 0.0, 0.0, min( size * 0.3, away * 0.5 ), 0.0 ) );
    gl_Position.z = nearer.z / nearer.w * gl_Position.w;
    // A lamp is seen from in front; a light with no facing, from all round.
    float faced = 1.0;
    if ( dot( facing, facing ) > 0.0 ) {
      faced = smoothstep( - 0.15, 0.45, dot( normalize( normalMatrix * facing ), normalize( - mvPosition.xyz ) ) );
    }
    // A point is dropped whole as its middle leaves the picture, so it fades out before it gets there.
    vec2 across = abs( gl_Position.xy ) / max( gl_Position.w, 0.0001 );
    float inside = 1.0 - smoothstep( 0.86, 1.0, max( across.x, across.y ) );
    float thick = clamp( ( air - 0.0026 ) / 0.0024, 0.0, 1.0 );
    vShown = lit * faced * inside * exp( - air * away * 1.3 );
    gl_PointSize = min( size * ( 1.0 + 0.8 * thick ) * projectionMatrix[ 1 ][ 1 ] * height * 0.5 / away, ${WIDEST}.0 );
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 glowColor;
  uniform float heart;
  varying float vShown;
  void main() {
    float from = min( 1.0, length( gl_PointCoord - 0.5 ) * 2.0 );
    // A small bright heart in a wide, faint skirt that is gone at the edge.
    float glow = heart * exp( - from * from * 22.0 ) + 0.35 * ( 1.0 - from ) * ( 1.0 - from );
    // Added to the picture as it is, leaving alone how solid the picture is there.
    gl_FragColor = vec4( glowColor * glow * ( 1.0 - from * from * from ) * vShown, 0.0 );
  }
`;

/**
 * A glow of the colour given, as it shows on the screen, out until it is lit (see setGlow); one
 * material can draw any number of sets of points. `heart` is how bright its middle is over the rest.
 */
export function glowMaterial(color, heart = 0.65) {
  return new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(color).convertLinearToSRGB() },
      lit: { value: 0 },
      heart: { value: heart },
      air: GLOW.air,
      height: GLOW.height,
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    premultipliedAlpha: true,
    depthWrite: false,
    toneMapped: false,
    visible: false,
  });
}

/** Sets how bright a glow is, from 0 to 1; one that is out is not drawn at all. */
export function setGlow(material, lit) {
  material.uniforms.lit.value = lit;
  material.visible = lit > 0.004;
}

const picture = new THREE.Vector2();
/** Before each is drawn: how high the picture is, on the screen or in whatever else is being drawn to. */
function fit(renderer) {
  GLOW.height.value = renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(picture).y * DOT_SHARE.value;
}

/**
 * Glows at the `spots` given, each `{ at: [x, y, z], size, facing }`: `size` is how many metres
 * across it is in clear air, and `facing` the way a lamp shines (left out for a light seen from
 * all round).
 */
export function glowPoints(spots, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      spots.flatMap(spot => spot.at),
      3,
    ),
  );
  geometry.setAttribute(
    'facing',
    new THREE.Float32BufferAttribute(
      spots.flatMap(spot => spot.facing ?? [0, 0, 0]),
      3,
    ),
  );
  geometry.setAttribute(
    'size',
    new THREE.Float32BufferAttribute(
      spots.map(spot => spot.size),
      1,
    ),
  );
  const points = new THREE.Points(geometry, material);
  points.onBeforeRender = fit;
  return points;
}

/**
 * The glow round a pair of lamps, `x` either side of a vehicle's middle at `y` and `z`, shining
 * along z the `way` given (-1 ahead, 1 behind), each `size` metres across.
 */
export function lampGlow({ x, y, z }, way, material, size = 2) {
  return glowPoints(
    [-x, x].map(side => ({ at: [side, y, z + way * 0.1], facing: [0, 0, way], size })),
    material,
  );
}

/** The glow round every lit window (see windowlight.js): only the soft skirt, as the pane is its own bright middle. */
export const WINDOW_GLOW = glowMaterial('#ff9c3c', 0.05);

const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

/** How near two lit triangles are, in metres, that are of one light, and how many lights back one may have begun. */
const ONE_LIGHT = { apart: 0.05, back: 40 };

/**
 * The lights in `geometry`: the lit triangles that touch and come on in the same turn are one, whichever way each of
 * them faces and in whatever order they come, so a pane counts once with its edges, and so does a lamp's glass with all
 * its sides. Each has the `box` round it, and the way it faces: none for one that shines all round.
 */
function lightsIn({ attributes: { position, glow }, userData }) {
  const lights = [];
  // The far shapes at the end of a shape (see farshapes.js) have the same panes over again.
  const count = userData.near ?? position.count;
  for (let i = 0; i < count; i += 3) {
    const lit = glow.getX(i);
    if (lit <= 0) continue;
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    let light = {
      turn: Math.floor(lit),
      box: new THREE.Box3().setFromPoints([a, b, c]),
      // As long as it is large, so that a pane's face outweighs its edges.
      facing: new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)),
      area: 0,
    };
    light.area = light.facing.length();
    // It may be what joins two that were apart until now.
    const near = light.box.clone().expandByScalar(ONE_LIGHT.apart);
    for (let k = lights.length - 1, first = Math.max(0, lights.length - ONE_LIGHT.back); k >= first; k--) {
      const other = lights[k];
      if (other.turn !== light.turn || !near.intersectsBox(other.box)) continue;
      other.box.union(light.box);
      other.facing.add(light.facing);
      other.area += light.area;
      light = other;
      lights.splice(k, 1);
    }
    lights.push(light);
  }
  for (const light of lights) {
    if (light.facing.length() < light.area * 0.3) light.facing.set(0, 0, 0);
    else light.facing.normalize();
  }
  return lights;
}

/** The lit panes of `shape` alone, once for every one of `matrices`, as one shape: what the glow round them is worked out from. */
export function litPanesOf(shape, matrices) {
  const { position, glow } = shape.attributes;
  const lit = [];
  for (let i = 0; i < position.count; i++) if (glow.array[i] > 0) lit.push(i);
  const corner = new THREE.Vector3();
  const positions = matrices.flatMap(matrix =>
    lit.flatMap(i => corner.fromBufferAttribute(position, i).applyMatrix4(matrix).toArray()),
  );
  const panes = new THREE.BufferGeometry();
  panes.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const lights = matrices.flatMap(() => lit.map(i => glow.array[i]));
  panes.setAttribute('glow', new THREE.Float32BufferAttribute(lights, 1));
  return panes;
}

/** The glows of the lit panes in `geometry`, each in front of its pane and a good deal wider. */
export function windowGlow(geometry) {
  const panes = lightsIn(geometry);
  const spots = panes.map(({ facing, box }) => ({
    at: box.getCenter(new THREE.Vector3()).addScaledVector(facing, 0.12).toArray(),
    facing: facing.toArray(),
    size: 1.2 + box.getSize(new THREE.Vector3()).length() * 1.3,
  }));
  const points = glowPoints(spots, WINDOW_GLOW);
  // And the light they throw on what is round the house.
  addHearths(
    points,
    windowHearths(panes.map(({ facing, box }) => ({ at: box.getCenter(new THREE.Vector3()), facing }))),
  );
  return points;
}
