// The sun's shadows, drawn and looked up the way the graphics chip does it best. Three.js keeps how
// far things are from the sun as colours, 16 MB of them written every frame, and to soften a
// shadow's edge reads seventeen of them for every dot of the picture. Here the depths alone are
// kept, in 16 bits, and the chip itself compares four of them at a time with the depth asked
// about: four such reads make as soft an edge, and a smoother one.
import * as THREE from 'three';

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
