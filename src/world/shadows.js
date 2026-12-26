// The sun's shadows, drawn and looked up the way the graphics chip does it best. Three.js keeps how
// far things are from the sun as colours, 16 MB of them written every frame, and to soften a
// shadow's edge reads seventeen of them for every dot of the picture. Here the depths alone are
// kept, in 16 bits, and the chip itself compares four of them at a time with the depth asked
// about: four such reads make as soft an edge, and a smoother one.
import * as THREE from 'three';
import { SHADOW_LAYER } from './scatter.js';

/** How far from the middle the four reads are, in dots of the shadow map, for an edge as soft as the seventeen gave. */
const SPREAD = 0.6;

THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment
  .replace('uniform sampler2D directionalShadowMap', 'uniform sampler2DShadow directionalShadowMap')
  .replace(
    'float getShadow( sampler2D',
    /* glsl */ `
	float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		vec3 at = shadowCoord.xyz / shadowCoord.w;
		at.z += shadowBias;
		if ( any( lessThan( at.xy, vec2( 0.0 ) ) ) || any( greaterThan( at, vec3( 1.0 ) ) ) ) return 1.0;
		vec3 aside = vec3( vec2( ${SPREAD.toFixed(2)} ) / shadowMapSize, 0.0 );
		float lit = texture( shadowMap, at + aside.xyz ) + texture( shadowMap, at - aside.xyz ) +
			texture( shadowMap, at + vec3( aside.x, - aside.y, 0.0 ) ) + texture( shadowMap, at + vec3( - aside.x, aside.y, 0.0 ) );
		return mix( 1.0, lit * 0.25, shadowIntensity );
	}

	float getShadow( sampler2D`,
  );

/** Gives `light`, a directional one, a shadow map of its own of `size` dots a side that holds depths only. */
export function giveDepthShadows(renderer, light, size) {
  const depths = new THREE.DepthTexture(size, size, THREE.UnsignedShortType);
  depths.compareFunction = THREE.LessEqualCompare;
  depths.minFilter = depths.magFilter = THREE.LinearFilter;
  const map = new THREE.WebGLRenderTarget(size, size, { depthTexture: depths, format: THREE.RedFormat });
  renderer.initRenderTarget(map);
  // Three.js always gives it colours to draw in too. Taken away, they are neither written nor kept.
  const gl = renderer.getContext();
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(map);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
  renderer.setRenderTarget(before);
  map.textures[0].dispose();
  // What the shaders are given to read is the first of its textures.
  map.textures[0] = depths;
  light.shadow.mapSize.set(size, size);
  light.shadow.map = map;
  // Three.js does this when it makes a map of its own.
  light.shadow.camera.updateProjectionMatrix();
}

/** How far below the middle of the shadows' box, in metres, the ground may still catch a shadow. */
const DROP = 120;

const viewProjection = new THREE.Matrix4();
const down = new THREE.Vector3();
const sphere = new THREE.Sphere();

/**
 * Whether the shadow of what lies in `sphere` may be seen: whether the sphere, going `length` metres
 * along `way`, the way the light goes, may come between `planes`, the sides of the camera's view.
 */
export function shadowSeen({ center, radius }, way, length, planes) {
  for (const { normal, constant } of planes) {
    // How far inside this side of the view it starts or ends, whichever is further in.
    const inside = normal.dot(center) + constant + Math.max(0, normal.dot(way) * length);
    if (inside < -radius) return false;
  }
  return true;
}

/**
 * The box of the sun's shadows, as three.js asks it whether to draw a thing into the shadow map: not
 * only whether the thing is in the box, but whether its shadow may fall into the picture. The box
 * reaches as far behind the camera and to its sides as ahead, and most of what is in it needn't be drawn.
 */
class ShadowBox extends THREE.Frustum {
  constructor(sun) {
    super();
    this.sun = sun;
    this.view = new THREE.Frustum();
  }

  /** Called with the camera the picture is seen from before its shadows are drawn. */
  lookFrom(camera) {
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.view.setFromProjectionMatrix(viewProjection, camera.coordinateSystem, camera.reversedDepth);
  }

  intersectsObject(object) {
    const { sun } = this;
    if (!super.intersectsObject(object)) return false;
    sphere.copy(object.boundingSphere ?? object.geometry.boundingSphere).applyMatrix4(object.matrixWorld);
    down.subVectors(sun.target.position, sun.position).normalize();
    const length = (sphere.center.y + sphere.radius - sun.target.position.y + DROP) / Math.max(0.05, -down.y);
    return shadowSeen(sphere, down, length, this.view.planes);
  }
}

/**
 * The material of a shape that only casts a shadow: a vehicle's far shape, standing in for the
 * whole of it in the shadow map. It writes neither colour nor depth, and where castIntoView has
 * been called it is left out of the picture altogether and drawn into the shadow map alone.
 */
export const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/**
 * Has only those things drawn into the shadow map of `sun` whose shadow may fall into the picture,
 * and with them what only casts a shadow: the scattered scenery's shadow shapes, which the camera
 * doesn't otherwise see, and whatever is made of shadowOnly.
 */
export function castIntoView(renderer, sun) {
  const { shadow } = sun;
  const { shadowMap } = renderer;
  const box = new ShadowBox(sun);
  // Worked out by three.js, from where the sun is, in the frustum it asks for here.
  shadow._frustum = box;
  const draw = shadowMap.render;
  // Three.js lists what goes into the picture before it draws the shadows, and asks the material both times.
  shadowOnly.visible = false;
  shadowMap.render = function (lights, scene, camera) {
    box.lookFrom(camera);
    // Three.js draws into the shadow map only what the camera of the picture is shown.
    const shown = camera.layers.mask;
    camera.layers.enable(SHADOW_LAYER);
    shadowOnly.visible = true;
    try {
      return draw.call(this, lights, scene, camera);
    } finally {
      camera.layers.mask = shown;
      shadowOnly.visible = false;
    }
  };
}
