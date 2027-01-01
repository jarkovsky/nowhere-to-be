// The light that lit windows, lamps and fires throw round them in the dark: a warm pool on the grass
// before a house, on the trees by a camp fire and on a car that stops there. A light of three.js's own
// for each would have every shader made anew and be paid for all day; here every lit material works out
// the few that are nearest, only near the camera and only once it is dark.
import * as THREE from 'three';
import './sky.js';
import { smoothstep } from '../core/math.js';

/** How many throw their light at once, and how many metres it reaches. */
export const HEARTHS = 4;
const REACH = 12;
/** They are chosen from those this near the car, and the furthest of them fade out over the last stretch. */
const [FADE, SEEN] = [100, 150];
/** Panes on one wall no further apart than this shine as one. */
const TOGETHER = 4.5;

/** What the shaders share: where each is and how bright, and their colour with how far the night has come. */
export const HEARTH_LIGHT = {
  places: new Float32Array(HEARTHS * 4),
  light: new Float32Array([4.5, 2.1, 0.65, 0]),
};

for (const shader of Object.values(THREE.ShaderLib)) {
  if (!shader.uniforms.ambientLightColor) continue;
  shader.uniforms.hearths = { value: HEARTH_LIGHT.places };
  shader.uniforms.hearthLight = { value: HEARTH_LIGHT.light };
}
THREE.ShaderChunk.lights_pars_begin += `\nuniform vec4 hearths[ ${HEARTHS} ];\nuniform vec4 hearthLight;\n`;
// `vFogOffset` is the way from the camera to the point (see sky.js).
THREE.ShaderChunk.lights_fragment_begin += /* glsl */ `
#ifdef USE_FOG
	if ( hearthLight.a > 0.0 && dot( vFogOffset, vFogOffset ) < ${(SEEN * SEEN).toFixed(1)} ) {
		vec3 hearthHere = cameraPosition + vFogOffset;
		vec4 hearthFall;
		vec3 hearthWay[ ${HEARTHS} ];
		for ( int i = 0; i < ${HEARTHS}; i ++ ) {
			hearthWay[ i ] = ( hearths[ i ].xyz - hearthHere ) * ${(1 / REACH).toFixed(5)};
			hearthFall[ i ] = dot( hearthWay[ i ], hearthWay[ i ] );
		}
		hearthFall = max( vec4( 0.0 ), 1.0 - hearthFall );
		// Most of the picture is out of reach of all of them.
		if ( dot( hearthFall, vec4( 1.0 ) ) > 0.0 ) {
			vec3 hearthFacing = ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz;
			hearthFall *= hearthFall * hearthFall;
			float hearthLit = 0.0;
			for ( int i = 0; i < ${HEARTHS}; i ++ ) {
				// Some of it falls on what is turned away too, as it is thrown back from all round.
				hearthLit += hearths[ i ].w * hearthFall[ i ] * ( 0.4 + 0.6 * clamp( dot( hearthFacing, hearthWay[ i ] ) * 4.0, 0.0, 1.0 ) );
			}
			reflectedLight.indirectDiffuse += hearthLight.rgb * ( hearthLight.a * min( hearthLit, 1.2 ) ) * BRDF_Lambert( material.diffuseColor );
		}
	}
#endif
`;

/** Everything that throws light: what it is part of, held loosely so that what is thrown away can go, and its places. */
let sources = [];

/**
 * Has `object` throw a warm light round it in the dark from each of `spots`: { at: [x, y, z], bright }
 * in its own space, `bright` from 0 to 1.
 */
export function addHearths(object, spots) {
  if (spots.length === 0) return;
  const box = new THREE.Box3().setFromPoints(spots.map(({ at }) => new THREE.Vector3(...at)));
  const round = box.getBoundingSphere(new THREE.Sphere());
  sources.push({ object: new WeakRef(object), round, spots });
}

/**
 * The places the light of lit `panes` comes from, each { at, facing, bright } with the last two of a
 * pane: a little out in front of the wall, one for those that are close together on it. None for a
 * pane above another, whose light is lost in that of the one below.
 */
export function windowHearths(panes) {
  const groups = [];
  // A lamp that shines all round faces nowhere: it comes last, and adds to the light of whatever window is beside it.
  const allRound = ({ facing }) => facing.lengthSq() === 0;
  for (const pane of [...panes.filter(p => !allRound(p)), ...panes.filter(allRound)]) {
    if (Math.abs(pane.facing.y) > 0.5) continue;
    const beside = ({ at, facing }) =>
      (allRound(pane) || facing.dot(pane.facing) > 0.9) &&
      at.distanceTo(pane.at) < TOGETHER &&
      Math.abs(at.y - pane.at.y) < 1.2;
    const group = groups.find(({ first }) => beside(first));
    if (group) group.panes.push(pane);
    else groups.push({ first: pane, panes: [pane] });
  }
  const spots = groups.map(({ first, panes: all }) => {
    const at = new THREE.Vector3();
    for (const pane of all) at.addScaledVector(pane.at, 1 / all.length);
    return {
      at: at.addScaledVector(first.facing, 1.6),
      facing: first.facing,
      bright: Math.min(1, 0.55 + all.length * 0.15),
    };
  });
  const above = (a, b) =>
    a.at.y - b.at.y > 1.8 && a.facing.dot(b.facing) > 0.9 && Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z) < TOGETHER;
  return spots
    .filter(spot => !spots.some(other => above(spot, other)))
    .map(({ at, bright }) => ({ at: at.toArray(), bright }));
}

const centre = new THREE.Vector3();

/** Has `mesh`, the glowing parts of the lamps of a street or a square, throw light from each of them. Returns it. */
export function lampHearths(mesh, bright = 0.7) {
  const { position } = mesh.geometry.attributes;
  const lamps = [];
  for (let i = 0; i < position.count; i++) {
    centre.fromBufferAttribute(position, i);
    const lamp = lamps.find(({ box }) => box.distanceToPoint(centre) < 0.8);
    if (lamp) lamp.box.expandByPoint(centre);
    else lamps.push({ box: new THREE.Box3(centre.clone(), centre.clone()) });
  }
  addHearths(
    mesh,
    lamps.map(({ box }) => ({ at: box.getCenter(new THREE.Vector3()).toArray(), bright })),
  );
  return mesh;
}

/** Whether `object` is in a scene and nothing it is part of is hidden. */
function shown(object) {
  let top = object;
  for (; top.parent; top = top.parent) if (!top.visible) return false;
  return top.isScene === true;
}

/** The lights within reach of (x, z), looked for again only now and then: [{ x, y, z, bright, away, rank }]. */
let near = [];
let wait = 0;
function lookRound(x, z) {
  near = [];
  sources = sources.filter(({ object }) => object.deref());
  for (const { object: held, round, spots } of sources) {
    const object = held.deref();
    centre.copy(round.center).applyMatrix4(object.matrixWorld);
    if (Math.hypot(centre.x - x, centre.z - z) > SEEN + 20 + round.radius * object.matrixWorld.getMaxScaleOnAxis())
      continue;
    if (!shown(object)) continue;
    for (const { at, bright } of spots) {
      centre.fromArray(at).applyMatrix4(object.matrixWorld);
      near.push({ x: centre.x, y: centre.y, z: centre.z, bright, away: 0, rank: 0 });
    }
  }
}

/** Lights the nearest of them for a car at (x, z), `night` being how far the night has come, from 0 to 1. */
export function updateHearths(dt, night, x, z) {
  const { places, light } = HEARTH_LIGHT;
  light[3] = smoothstep(night, 0.45, 0.85);
  if (light[3] === 0) {
    wait = 0;
    return;
  }
  wait -= dt;
  if (wait <= 0) {
    wait = 0.5;
    lookRound(x, z);
  }
  // A bright one, a fire, goes before a window that is a little nearer.
  for (const spot of near) {
    spot.away = Math.hypot(spot.x - x, spot.z - z);
    spot.rank = spot.away / spot.bright ** 2;
  }
  near.sort((a, b) => a.rank - b.rank);
  // One is out by the time it ranks with the first that is left out, so that none ever goes out at once.
  const last = near[HEARTHS]?.rank ?? Infinity;
  let any = false;
  for (let i = 0; i < HEARTHS; i++) {
    const spot = near[i];
    const chosen = spot && last < Infinity ? 1 - smoothstep(spot.rank, last * 0.65, last) : 1;
    places[i * 4 + 3] = spot ? spot.bright * chosen * (1 - smoothstep(spot.away, FADE, SEEN)) : 0;
    any ||= places[i * 4 + 3] > 0;
    if (spot) [places[i * 4], places[i * 4 + 1], places[i * 4 + 2]] = [spot.x, spot.y, spot.z];
  }
  if (!any) light[3] = 0;
}
